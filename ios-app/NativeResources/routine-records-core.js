(function (root) {
    'use strict';
    const key = 'shift_small_routines_v1';
    const protocolVersion = 1;
    const maxCloudDocumentBytes = 750000;
    const invalid = () => { throw Error('작은 루틴 기록의 형식을 확인해 주세요.'); };
    const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
    const isRevision = value => Number.isSafeInteger(value) && value >= 0;
    const isDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
        && Number.isFinite(Date.parse(value + 'T00:00:00Z')) && new Date(value + 'T00:00:00Z').toISOString().slice(0, 10) === value;
    const isUUID = value => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value);
    const isTime = value => Number.isFinite(value) && Math.abs(value) <= 253402300799;
    const isMinute = value => Number.isInteger(value) && value >= 0 && value < 1440;
    const schedules = ['daily', 'workdays', 'dayShifts', 'nightShifts', 'offDays', 'weekdays', 'weekly'];
    // Each sync schedule version adds repeat rules that older apps cannot read.
    const scheduleVersions = {offDays: 2, weekdays: 3, weekly: 3};
    const scheduleLevel = value => value === true ? 2 : Number.isInteger(value) && value > 1 ? value : 1;
    const readableAt = (entry, level) => (scheduleVersions[entry?.routine?.schedule] ?? 1) <= level;
    function validateDefinition(id, value) {
        const fields = ['id', 'name', 'purpose', 'schedule', 'cue', 'reminderMinutes', 'nightReminderMinutes', 'startDate', 'emoji', 'fasting', 'weekdays', 'timesPerWeek'];
        if (!isObject(value) || Object.keys(value).some(field => !fields.includes(field))
            || typeof value.id !== 'string' || value.id.toLowerCase() !== id
            || typeof value.name !== 'string' || !value.name.trim() || value.name.length > 1024
            || !['remember', 'habit'].includes(value.purpose)
            || !schedules.includes(value.schedule)
            || (value.schedule === 'weekdays') !== (value.weekdays !== undefined)
            || value.weekdays !== undefined && (!Array.isArray(value.weekdays) || !value.weekdays.length || value.weekdays.length > 7
                || value.weekdays.some((day, index) => !Number.isInteger(day) || day < 1 || day > 7 || index && day <= value.weekdays[index - 1]))
            || (value.schedule === 'weekly') !== (value.timesPerWeek !== undefined)
            || value.timesPerWeek !== undefined && (!Number.isInteger(value.timesPerWeek) || value.timesPerWeek < 1 || value.timesPerWeek > 6)
            || !['anytime', 'beforeWork', 'afterWork', 'beforeLeaving', 'beforeBed', 'duringBreak', 'afterMeal'].includes(value.cue)
            || !isTime(value.startDate)
            || value.emoji !== undefined && (typeof value.emoji !== 'string' || value.emoji.length > 128)
            || value.reminderMinutes !== undefined && !isMinute(value.reminderMinutes)
            || value.nightReminderMinutes !== undefined && !isMinute(value.nightReminderMinutes)) invalid();
        const fasting = value.fasting;
        if (fasting !== undefined && (!isObject(fasting) || Object.keys(fasting).some(field => !['plan', 'notifiesOnEnd'].includes(field))
            || !Number.isInteger(fasting.plan) || fasting.plan < 1 || fasting.plan > 23 || typeof fasting.notifiesOnEnd !== 'boolean')) invalid();
    }
    function normalize(input) {
        if (input === null || input === undefined) return null;
        if (!isObject(input)) invalid();
        const output = {};
        for (const [id, entry] of Object.entries(input)) {
            if (!isUUID(id) || !isObject(entry)) invalid();
            if (entry.deleted === true && Object.keys(entry).length === 1) {
                output[id] = {deleted: true};
                continue;
            }
            const allowed = ['routine', 'created', 'revision', 'days', 'localFastingStart'];
            if (Object.keys(entry).some(field => !allowed.includes(field)) || !isRevision(entry.created) || !isRevision(entry.revision) || !isObject(entry.days)) invalid();
            validateDefinition(id, entry.routine);
            if (entry.localFastingStart !== undefined && (!entry.routine.fasting || !isTime(entry.localFastingStart))) invalid();
            for (const [date, change] of Object.entries(entry.days)) {
                if (!isDate(date) || !Array.isArray(change) || change.length !== 2 || !isRevision(change[0])
                    || ![0, 1, 2].includes(change[1])) invalid();
            }
            output[id] = entry;
        }
        return output;
    }
    function cloudOnly(input) {
        const valid = normalize(input);
        if (!valid) return null;
        return Object.fromEntries(Object.entries(valid).map(([id, entry]) => {
            const {localFastingStart, ...record} = entry;
            return [id, record];
        }));
    }
    function restoreLocalFasts(remote, local) {
        if (remote == null) return null;
        return Object.fromEntries(Object.entries(remote).map(([id, entry]) => {
            const previous = local?.[id];
            const samePlan = entry.routine?.fasting?.plan === previous?.routine?.fasting?.plan;
            return [id, samePlan && previous?.localFastingStart !== undefined
                ? {...entry, localFastingStart: previous.localFastingStart} : entry];
        }));
    }
    function stable(value) {
        if (isObject(value)) return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + stable(value[key])).join(',') + '}';
        return JSON.stringify(value);
    }
    function same(a, b) { return stable(a) === stable(b); }
    function merge(left, right) {
        const records = {...left};
        for (const [id, incoming] of Object.entries(right || {})) {
            const current = records[id];
            if (!current || incoming.deleted) { records[id] = incoming; continue; }
            if (current.deleted) continue;
            const latest = current.revision > incoming.revision
                || current.revision === incoming.revision && stable(current.routine) >= stable(incoming.routine) ? current : incoming;
            const days = {...current.days};
            for (const [day, candidate] of Object.entries(incoming.days)) {
                const previous = days[day];
                // After an equal clock time, explicit undo takes precedence over
                // skipping, which in turn takes precedence over marking complete.
                const order = [2, 0, 1];
                if (!previous || candidate[0] > previous[0]
                    || candidate[0] === previous[0] && order[candidate[1]] > order[previous[1]]) days[day] = candidate;
            }
            records[id] = {routine: latest.routine, created: Math.min(current.created, incoming.created), revision: latest.revision, days};
        }
        return left == null && right == null ? null : records;
    }
    // `scheduleVersion` is the client's routineScheduleVersion; `true` keeps meaning version 2.
    function visibleRoutines(routines, scheduleVersion) {
        const level = scheduleLevel(scheduleVersion);
        if (routines == null || level >= 3) return routines ?? null;
        return Object.fromEntries(Object.entries(routines).filter(([, entry]) => entry.deleted || readableAt(entry, level)));
    }
    function mergeFromClient(stored, incoming, scheduleVersion) {
        const level = scheduleLevel(scheduleVersion);
        if (!incoming || level >= 3) return merge(stored, incoming);
        // A stale device may send edits or deletions for a routine whose repeat rule it cannot read.
        const visible = Object.fromEntries(Object.entries(incoming).filter(([, entry]) => !entry.routine || readableAt(entry, level)));
        const editable = Object.fromEntries(Object.entries(visible).filter(([id]) => !stored?.[id]?.routine || readableAt(stored[id], level)));
        return merge(stored, editable);
    }
    function publicVersion(version, includesRoutines, scheduleVersion = 1) {
        const {routines, ...rest} = version;
        return includesRoutines ? {...rest, routines: visibleRoutines(routines, scheduleVersion)} : rest;
    }
    const api = {key, protocolVersion, maxCloudDocumentBytes, normalize, cloudOnly, restoreLocalFasts, same, merge, mergeFromClient, publicVersion};
    root.RoutineRecordsCore = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
