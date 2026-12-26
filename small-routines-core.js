/* Small routines are private to this browser. Shift dates and fasting end dates use Korean time. */
(function (root) {
    'use strict';

    const storageKey = 'workroutine.smallRoutines.v1';
    const hour = 3600000;
    const day = 24 * hour;
    const schedules = ['daily', 'workdays', 'dayShifts', 'nightShifts', 'offDays', 'weekdays', 'weekly'];
    // Chosen weekdays and weekly goals follow every day like `daily`; weeks run Monday to Sunday.
    const dailyLike = schedule => schedule === 'daily' || schedule === 'weekdays' || schedule === 'weekly';
    const cues = ['beforeLeaving', 'beforeWork', 'duringBreak', 'afterMeal', 'afterWork', 'beforeBed', 'anytime'];
    const presets = [
        { name: '사원증 확인', emoji: '🪪', purpose: 'remember', schedule: 'workdays', cue: 'beforeLeaving' },
        { name: '휴대폰 충전하기', emoji: '🔋', purpose: 'remember', schedule: 'daily', cue: 'beforeBed' },
        { name: '퇴근 후 스트레칭', emoji: '🙆', purpose: 'habit', schedule: 'nightShifts', cue: 'afterWork' },
        { name: '5분 걷기', emoji: '🚶', purpose: 'habit', schedule: 'dayShifts', cue: 'afterWork' },
        { name: '취침 전 카페인 줄이기', emoji: '☕️', purpose: 'habit', schedule: 'daily', cue: 'beforeBed' }
    ];

    const slots = {
        prep: ['beforeLeaving', 'beforeWork'],
        workMeal: ['duringBreak', 'afterMeal'],
        recovery: ['afterWork', 'beforeBed'],
        allDay: ['anytime']
    };
    const packs = [
        { id: 'night-survival', name: '야간 생존 팩', schedule: 'nightShifts', items: [
            ['출근 전 20분 낮잠', 'bed', 'beforeWork', '17:30'],
            ['휴게 시간 스트레칭', 'stretch', 'duringBreak'],
            ['선글라스 쓰고 귀가', 'sunglasses', 'afterWork']
        ] },
        { id: 'day-reset', name: '주간 리셋 팩', schedule: 'dayShifts', items: [
            ['출근 전 아침 물 1잔·햇빛', 'sun', 'beforeLeaving', '07:10'],
            ['점심 후 10분 가볍게 걷기', 'walk', 'afterMeal'],
            ['퇴근 후 어깨·허리 5분 스트레칭', 'stretch', 'afterWork', '20:50']
        ] },
        { id: 'off-recovery', name: '휴무 회복 팩', schedule: 'offDays', items: [
            ['기상 후 물 마시고 가벼운 스트레칭', 'drop', 'anytime'],
            ['낮 시간 햇빛 쬐며 20분 산책', 'herb', 'anytime'],
            ['잠들기 전 내일 출근 준비 체크', 'badge', 'beforeBed', '22:00']
        ] }
    ];
    const iconToEmoji = Object.freeze({
        sprout:'🌱', pin:'📌', badge:'🪪', battery:'🔋', stretch:'🙆', walk:'🚶', run:'🏃',
        cup:'☕️', drop:'💧', sun:'☀️', sunglasses:'🕶️', moon:'🌙', bed:'🛏️', sleep:'😴', herb:'🌿',
        bag:'🎒', books:'📚', pill:'💊', meditation:'🧘', timer:'⏳'
    });
    const icons = Object.keys(iconToEmoji);
    const conditions = ['fresh', 'ok', 'tired', 'drained'];
    const clockTime = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

    function today(now = Date.now()) {
        return new Date(Number(new Date(now)) + 9 * hour).toISOString().slice(0, 10);
    }
    function calendarDate(key) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) throw new RangeError('날짜를 확인해 주세요.');
        const date = new Date(key + 'T00:00:00Z');
        if (!Number.isFinite(+date) || date.toISOString().slice(0, 10) !== key) throw new RangeError('날짜를 확인해 주세요.');
        return date;
    }
    function addDays(key, amount) {
        return new Date(+calendarDate(key) + amount * day).toISOString().slice(0, 10);
    }
    function addMonths(key, amount) {
        const date = calendarDate(key);
        const originalDay = date.getUTCDate();
        date.setUTCDate(1);
        date.setUTCMonth(date.getUTCMonth() + amount);
        const lastDate = new Date(+date);
        lastDate.setUTCMonth(lastDate.getUTCMonth() + 1, 0);
        date.setUTCDate(Math.min(originalDay, lastDate.getUTCDate()));
        return date.toISOString().slice(0, 10);
    }
    function week(key) {
        const first = addDays(key, -calendarDate(key).getUTCDay());
        return Array.from({ length: 7 }, (_, index) => addDays(first, index));
    }
    function month(key) {
        const last = calendarDate(key);
        last.setUTCMonth(last.getUTCMonth() + 1, 0);
        const first = key.slice(0, 7) + '-01';
        return Array.from({ length: last.getUTCDate() }, (_, index) => addDays(first, index));
    }

    function shiftKind(shift) {
        if (!shift) return null;
        const type = shift.type;
        const effective = type === 'NO_OT' || type?.includes('HALF') ? shift.origType : type;
        if (['NIGHT', 'SPECIAL_NIGHT', 'SPECIAL_NIGHT_NO_OT'].includes(effective)) return 'night';
        if (['DAY', 'SPECIAL_DAY', 'SPECIAL_DAY_NO_OT'].includes(effective)) return 'day';
        if (shift.isOff || ['OFF', 'LEAVE', 'UNPAID_OFF', 'FORCED_OFF'].includes(type)) return 'off';
        return null;
    }
    function overtime(shift) {
        return shift?.hasOt ?? ['DAY', 'NIGHT', 'SPECIAL_DAY', 'SPECIAL_NIGHT', 'HALF_PRE', 'UNPAID_HALF_PRE'].includes(shift?.type);
    }
    function isoWeekday(key) { return calendarDate(key).getUTCDay() || 7; }
    function weekOf(key) {
        const monday = addDays(key, 1 - isoWeekday(key));
        return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
    }
    function scheduled(routine, key, shiftFor) {
        if (key < routine.startDate) return false;
        if (routine.schedule === 'weekdays' && !(routine.weekdays || []).includes(isoWeekday(key))) return false;
        const workCue = slots.workMeal.includes(routine.cue);
        if (dailyLike(routine.schedule) && !workCue) return true;
        const shift = shiftFor(key);
        const kind = shiftKind(shift);
        if (dailyLike(routine.schedule)) return kind === 'day' || kind === 'night';
        if (routine.schedule === 'offDays') return !workCue && (shift?.type === 'OFF' || shift?.type === 'FORCED_OFF');
        return ['day', 'night'].includes(kind) && (routine.schedule === 'workdays' || routine.schedule === kind + 'Shifts');
    }
    function emojiFor(name, purpose) {
        const recommended = presets.find(item => item.name === name);
        if (recommended) return recommended.emoji;
        if (typeof Intl.Segmenter === 'function') {
            const segments = new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(name);
            for (const { segment } of segments) {
                if (/\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u.test(segment)) return segment;
            }
        }
        return purpose === 'habit' ? '🌱' : '📌';
    }

    const goalSegments = typeof Intl !== 'undefined' && Intl.Segmenter
        ? new Intl.Segmenter('ko', { granularity: 'grapheme' }) : null;
    function goalCharacters(text) {
        const chars = [];
        for (const part of goalSegments ? goalSegments.segment(text) : text) {
            chars.push(goalSegments ? part.segment : part);
            if (chars.length === 80) break;
        }
        return chars;
    }

    function createStore({ storage, shiftFor = () => null, now = () => Date.now() }) {
        // Metadata, timers and single-day checks have separate keys so edits in other tabs are preserved.
        const metaPrefix = storageKey + ':routine:';
        const statusPrefix = id => storageKey + ':day:' + id + ':';
        const stampPrefix = id => storageKey + ':checked-at:' + id + ':';
        const timerKey = id => storageKey + ':timer:' + id;
        function keys(prefix) {
            const found = [];
            for (let i = 0, length = storage.length; i < length; i++) {
                const key = storage.key(i);
                if (key?.startsWith(prefix)) found.push(key);
            }
            return found;
        }
        function readJSON(key) {
            const raw = storage.getItem(key);
            if (!raw) return null;
            try { return JSON.parse(raw); } catch { return null; }
        }
        function timerEnd(timer) {
            return Date.parse(timer.startedAt) + timer.hours * hour;
        }
        function readRoutine(id, instant) {
            const routine = readJSON(metaPrefix + id);
            if (!routine || routine.id !== id || typeof routine.name !== 'string') return null;
            if (routine.fasting) {
                const timer = readJSON(timerKey(id));
                if (timer && timerEnd(timer) <= instant) {
                    // Write first: a quota error must leave the timer available to retry.
                    const end = timerEnd(timer), key = today(end);
                    if (storage.getItem(statusPrefix(id) + key) !== 'complete') {
                        storage.setItem(stampPrefix(id) + key, String(end));
                        storage.setItem(statusPrefix(id) + key, 'complete');
                    }
                    storage.removeItem(timerKey(id));
                } else if (timer && Number.isFinite(timerEnd(timer))) {
                    routine.fasting = { ...timer, defaultHours: routine.fasting.hours };
                }
            }
            return routine;
        }
        function list(instant = +new Date(now())) {
            return keys(metaPrefix).map(key => readRoutine(key.slice(metaPrefix.length), instant))
                .filter(Boolean).sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
        }
        function save(draft, packItemId) {
            const time = new Date(now());
            const previous = draft.id ? readRoutine(draft.id, +time) : null;
            if (draft.id && !previous) throw new Error('이미 삭제된 루틴이에요.');
            const name = Array.from(String(draft.name ?? previous?.name ?? '').trim()).slice(0, 80).join('');
            if (!name) throw new Error('루틴 이름을 입력해 주세요.');
            const purpose = (draft.purpose ?? previous?.purpose) === 'habit' ? 'habit' : 'remember';
            const schedule = draft.schedule ?? previous?.schedule ?? 'daily';
            const cue = draft.cue ?? previous?.cue ?? 'anytime';
            if (!schedules.includes(schedule) || !cues.includes(cue)) throw new Error('루틴 설정을 확인해 주세요.');
            const weekdays = schedule === 'weekdays'
                ? [...new Set(draft.weekdays ?? previous?.weekdays ?? [])].filter(d => Number.isInteger(d) && d >= 1 && d <= 7).sort() : null;
            if (weekdays && !weekdays.length) throw new Error('반복할 요일을 골라 주세요.');
            const timesPerWeek = schedule === 'weekly' ? Number(draft.timesPerWeek ?? previous?.timesPerWeek ?? 3) : null;
            if (timesPerWeek !== null && (!Number.isInteger(timesPerWeek) || timesPerWeek < 1 || timesPerWeek > 6)) throw new Error('일주일 목표는 1~6회로 정해 주세요.');
            const priorHours = previous?.fasting?.defaultHours ?? previous?.fasting?.hours;
            const hours = draft.fasting?.hours ?? priorHours;
            const goals = draft.fastingByShift === undefined ? previous?.fastingByShift : draft.fastingByShift;
            const fastingByShift = {};
            if (hours) for (const key of ['day','night','off']) {
                const goal = goals?.[key];
                if (goal == null) continue;
                if (![12,14,16].includes(goal)) throw new Error('근무별 단식 시간을 확인해 주세요.');
                fastingByShift[key] = goal;
            }
            if (hours !== undefined && (!Number.isInteger(hours) || hours < 1 || hours > 23)) {
                throw new Error('단식 시간은 1~23시간으로 설정해 주세요.');
            }
            if (previous?.fasting?.startedAt && hours !== priorHours) throw new Error('단식 중에는 시간을 바꿀 수 없어요.');
            if (hours !== undefined && list(+time).some(item => item.id !== previous?.id && (item.fasting?.defaultHours ?? item.fasting?.hours) === hours)) {
                throw new Error('이미 추가한 단식 시간이에요.');
            }
            const reminder = draft.reminder === undefined ? previous?.reminder ?? null : draft.reminder;
            if (reminder !== null && !clockTime.test(reminder)) throw new Error('알림 시간을 확인해 주세요.');
            const icon = draft.icon === undefined ? previous?.icon : draft.icon;
            const routine = {
                ...previous,
                id: previous?.id ?? packItemId ?? root.crypto.randomUUID(),
                icon: icons.includes(icon) ? icon : null, reminder,
                name, purpose, schedule, cue, weekdays, timesPerWeek,
                emoji: String(draft.emoji || previous?.emoji || (hours ? '⏳' : emojiFor(name, purpose))).slice(0, 40),
                startDate: previous?.startDate ?? today(time),
                createdAt: previous?.createdAt ?? time.toISOString(),
                fasting: hours ? { hours, startedAt: null } : null
            };
            if (hours) {
                routine.fastingByShift = fastingByShift;
                routine.fastingByShiftEnabled = draft.fastingByShiftEnabled ??
                    (draft.fastingByShift !== undefined ? Object.keys(fastingByShift).length > 0 : previous?.fastingByShiftEnabled ?? false);
            }
            storage.setItem(metaPrefix + routine.id, JSON.stringify(routine));
            return readRoutine(routine.id, +time);
        }
        function addPack(id, translate = name => name, choices = null) {
            const pack = packs.find(p => p.id === id);
            if (!pack) throw new RangeError('루틴 팩을 확인해 주세요.');
            let added = 0;
            // Stable per-pack IDs also allow retrying after a partial storage write.
            for (const [i, [name, icon, cue, reminder]] of pack.items.entries()) {
                const key = 'pack-' + id + '-' + i;
                if (storage.getItem(metaPrefix + key) !== null || (choices && !(i in choices))) continue;
                if (list().some(r => r.name === translate(name))) continue;
                const time = choices ? choices[i] : reminder;
                save({name: translate(name), icon, emoji: iconToEmoji[icon], cue, reminder: time || null, schedule: pack.schedule, purpose:'habit'}, key);
                added++;
            }
            return added;
        }
        function getGoal() {
            const value = readJSON(storageKey + ':goal');
            return value && typeof value.title === 'string' && typeof value.date === 'string' ? value : null;
        }
        function setGoal(value) {
            if (value === null) { storage.removeItem(storageKey + ':goal'); storage.removeItem(storageKey + ':goal-seen'); return; }
            const title = goalCharacters(String(value.title || '').trim()).join('');
            if (!title) throw new Error('목표 이름을 입력해 주세요.');
            calendarDate(value.date);
            const goal = { title, date:value.date, done:Boolean(value.done) };
            if (value.reminder) {
                if (!clockTime.test(value.reminder)) throw new Error('알림 시간을 확인해 주세요.');
                goal.reminder = value.reminder;
            }
            storage.setItem(storageKey + ':goal', JSON.stringify(goal));
        }
        function getCondition(date) {
            calendarDate(date);
            const value = storage.getItem(storageKey + ':condition:' + date);
            return conditions.includes(value) ? value : null;
        }
        function setCondition(date, value) {
            calendarDate(date);
            if (date > today(now()) || !conditions.includes(value)) return false;
            storage.setItem(storageKey + ':condition:' + date, value);
            return true;
        }
        function remove(id) {
            if (storage.getItem(metaPrefix + id) === null) return false;
            storage.removeItem(metaPrefix + id);
            for (const key of [...keys(statusPrefix(id)), ...keys(stampPrefix(id))]) storage.removeItem(key);
            storage.removeItem(timerKey(id));
            storage.removeItem(storageKey + ':reminder:' + id);
            return true;
        }
        function context() {
            const instant = +new Date(now());
            const shifts = new Map();
            return {
                instant, current: today(instant),
                shift(key) {
                    if (!shifts.has(key)) shifts.set(key, shiftFor(key));
                    return shifts.get(key);
                }
            };
        }
        function entry(routine, key, ctx) {
            const status = storage.getItem(statusPrefix(routine.id) + key);
            const completed = status === 'complete', skipped = status === 'skipped';
            let countsTowardProgress, weekly = null;
            if (routine.fasting) {
                const endsHere = routine.fasting.startedAt && today(timerEnd(routine.fasting)) === key;
                if (!completed && !endsHere && !(key === ctx.current && key >= routine.startDate)) return null;
                countsTowardProgress = Boolean(completed || endsHere);
            } else if (routine.schedule === 'weekly') {
                // A weekly goal is flexible: open days never count as missed, and it rests once the goal is met.
                const doneThisWeek = weekOf(key).filter(d => d !== key && storage.getItem(statusPrefix(routine.id) + d) === 'complete').length;
                if (!completed && !skipped && (doneThisWeek >= routine.timesPerWeek || !scheduled(routine, key, ctx.shift))) return null;
                countsTowardProgress = completed;
                weekly = { done: doneThisWeek + (completed ? 1 : 0), goal: routine.timesPerWeek };
            } else {
                if (!completed && !skipped && !scheduled(routine, key, ctx.shift)) return null;
                countsTowardProgress = !skipped;
            }
            const completedAt = completed ? Number(storage.getItem(stampPrefix(routine.id) + key)) || null : null;
            return { routine, date: key, completed, completedAt, skipped, countsTowardProgress, weekly, canCheck: key <= ctx.current && !skipped };
        }
        // The caller can share one list snapshot within a synchronous render.
        // Never carry a snapshot into a later action or across storage events.
        function checklist(key, routines) {
            calendarDate(key);
            const ctx = context();
            const yesterday = addDays(key, -1);
            const minutes = Math.floor((ctx.instant + 9 * hour) % day / 60000);
            return (routines ?? list(ctx.instant)).map(routine => {
                if (key === ctx.current && (!dailyLike(routine.schedule) || slots.workMeal.includes(routine.cue)) && scheduled(routine, yesterday, ctx.shift)) {
                    const shift = ctx.shift(yesterday);
                    const hasOT = overtime(shift);
                    const cutoff = ['afterWork', 'beforeBed'].includes(routine.cue) ? 720 : hasOT ? 510 : 360;
                    if (shiftKind(shift) === 'night' && minutes < cutoff) return entry(routine, yesterday, ctx);
                }
                return entry(routine, key, ctx);
            }).filter(Boolean);
        }
        function setStatus(id, key, enabled, status) {
            calendarDate(key);
            const ctx = context();
            if (key > ctx.current) return false;
            const routine = readRoutine(id, ctx.instant);
            const row = routine && entry(routine, key, ctx);
            if (!row || (status === 'complete' ? !row.canCheck : routine.fasting || row.completed)) return false;
            const field = statusPrefix(id) + key;
            const existing = storage.getItem(field);
            if (enabled && existing !== status) storage.setItem(field, status);
            else if (!enabled && existing === status) storage.removeItem(field);
            else return false;
            const stamp = stampPrefix(id) + key;
            if (enabled && status === 'complete' && (key === ctx.current || (key === addDays(ctx.current, -1) &&
                shiftKind(ctx.shift(key)) === 'night' && !dailyLike(routine.schedule) && (ctx.instant + 9 * hour) % day < 12 * hour))) {
                storage.setItem(stamp, String(ctx.instant));
            } else storage.removeItem(stamp);
            return true;
        }
        // A timer snapshots its goal. New work assignments or edits to defaults affect the next timer only.
        function fastingPlan(routine, instant = +new Date(now())) {
            const key = today(instant), prior = shiftFor(addDays(key, -1));
            const minute = Math.floor((instant + 9 * hour) % day / 60000);
            const overnight = shiftKind(prior) === 'night' && minute < (overtime(prior) ? 510 : 360);
            const kind = overnight ? 'night' : shiftKind(shiftFor(key));
            const override = routine.fastingByShiftEnabled && !routine.fasting.startedAt ? routine.fastingByShift?.[kind] : null;
            const hours = override ?? routine.fasting.hours;
            return {kind, hours, end:instant + hours * hour};
        }
        function setFastingAt(id, started, expectedStart = null, recordPast = false) {
            const instant = +new Date(now());
            if (!Number.isFinite(started) || started > instant || today(started) < addDays(today(instant), -1)) return false;
            const routine = readRoutine(id, instant);
            if (!routine?.fasting || routine.fasting.startedAt !== expectedStart) return false;
            const { hours, end } = fastingPlan(routine, started);
            if (end <= instant) {
                if (!recordPast || storage.getItem(statusPrefix(id) + today(end)) === 'complete') return false;
                storage.setItem(stampPrefix(id) + today(end), String(end));
                storage.setItem(statusPrefix(id) + today(end), 'complete');
                storage.removeItem(timerKey(id));
                return true;
            }
            if (recordPast) return false;
            storage.setItem(timerKey(id), JSON.stringify({hours, startedAt:new Date(started).toISOString()}));
            return true;
        }
        function setFasting(id, start) {
            const instant = +new Date(now());
            if (start) return setFastingAt(id, instant);
            const routine = readRoutine(id, instant);
            if (!routine?.fasting?.startedAt) return false;
            storage.removeItem(timerKey(id));
            return true;
        }
        function markFor(row, current) {
            if (!row) return 'off';
            if (row.completed) return 'complete';
            if (row.skipped) return 'skipped';
            if (!row.countsTowardProgress) return 'off';
            return row.date > current ? 'future' : 'pending';
        }
        function mark(id, key) {
            calendarDate(key);
            const ctx = context();
            const routine = readRoutine(id, ctx.instant);
            return markFor(routine && entry(routine, key, ctx), ctx.current);
        }
        function records(dates, routines) {
            dates.forEach(calendarDate);
            const ctx = context();
            return (routines ?? list(ctx.instant)).map(routine => ({
                routine, days: dates.map(key => markFor(entry(routine, key, ctx), ctx.current))
            }));
        }
        function progressDays(dates, routines) {
            const rows = records(dates, routines);
            return dates.map((date, i) => {
                let scheduled = 0, completed = 0, skipped = 0;
                for (const row of rows) {
                    const mark = row.days[i];
                    if (mark === 'complete') completed++;
                    if (mark === 'skipped') skipped++;
                    if (mark !== 'skipped' && mark !== 'off') scheduled++;
                }
                return { date, scheduled, completed, skipped };
            });
        }
        function shiftContext(key) {
            calendarDate(key);
            const ctx = context();
            const previous = addDays(key, -1);
            const minutes = Math.floor((ctx.instant + 9 * hour) % day / 60000);
            const current = key === ctx.current;
            const shift = ctx.shift(key), prior = ctx.shift(previous);
            const priorNight = shiftKind(prior) === 'night';
            const nightEnd = overtime(prior) ? 510 : 360;
            const carrying = current && priorNight && minutes < 720;
            const anchor = carrying ? previous : key;
            const kind = shiftKind(ctx.shift(anchor));
            let dayNumber = 1;
            while (kind && dayNumber < 14 && shiftKind(ctx.shift(addDays(anchor, -dayNumber))) === kind) dayNumber++;
            let activeSlot = null;
            if (current && kind === 'day') {
                activeSlot = minutes < 330 ? 'allDay' : minutes < 525 ? 'prep' : minutes < (overtime(shift) ? 1230 : 1050) ? 'workMeal' : 'recovery';
            } else if (current && kind === 'night') {
                activeSlot = carrying ? (minutes < nightEnd ? 'workMeal' : 'recovery') :
                    minutes >= 1245 ? 'workMeal' : minutes >= 1050 ? 'prep' : 'allDay';
            } else if (current && kind === 'off') activeSlot = minutes >= 1200 ? 'recovery' : 'allDay';
            let checkInDate = null;
            if (current) {
                if (shiftKind(shift) === 'day' && minutes >= (overtime(shift) ? 1230 : 1050) && !shift.type.includes('HALF')) checkInDate = key;
                else if (priorNight && !prior.type.includes('HALF') && minutes >= nightEnd &&
                    !(shiftKind(shift) === 'day' && minutes >= 510) && !(shiftKind(shift) === 'night' && minutes >= 1230)) checkInDate = previous;
            }
            return {kind, anchor, dayNumber, carrying, activeSlot, checkInDate, tomorrow:shiftKind(ctx.shift(addDays(key, 1)))};
        }
        function plannedDays(date, schedule, cue, startDate, rule = {}) {
            const ctx = context(), routine = {schedule, cue, startDate:startDate || ctx.current, weekdays:rule.weekdays};
            const days = month(date).filter(key => scheduled(routine, key, ctx.shift));
            if (schedule !== 'weekly') return days.length;
            const weeks = new Map();
            for (const key of days) weeks.set(weekOf(key)[0], (weeks.get(weekOf(key)[0]) || 0) + 1);
            return [...weeks.values()].reduce((sum, open) => sum + Math.min(open, rule.timesPerWeek || 3), 0);
        }
        function shiftReport(end) {
            const last = end > today(now()) ? today(now()) : end;
            const dates = Array.from({length:30}, (_, i) => addDays(last, i - 29));
            const result = Object.fromEntries(['day', 'night', 'off'].map(kind => [kind, {done:0, scheduled:0, conditions:[]}]));
            for (const row of progressDays(dates)) {
                const group = result[shiftKind(shiftFor(row.date))];
                if (!group) continue;
                group.done += row.completed;
                group.scheduled += row.scheduled;
                const condition = getCondition(row.date);
                if (condition) group.conditions.push(condition);
            }
            return result;
        }
        function reminderAt(routine, key, shift = shiftFor(key)) {
            if (!routine.reminder || routine.fasting) return null;
            const [hours, mins] = routine.reminder.split(':').map(Number);
            const minutes = hours * 60 + mins;
            const next = shiftKind(shift) === 'night' && (
                (!dailyLike(routine.schedule) && (slots.recovery.includes(routine.cue) || routine.cue === 'anytime') && minutes < 720) ||
                (slots.workMeal.includes(routine.cue) && minutes < (overtime(shift) ? 510 : 360)));
            return Date.parse(key + 'T00:00:00+09:00') + minutes * 60000 + (next ? day : 0);
        }
        function dueReminders() {
            const ctx = context();
            const previous = addDays(ctx.current, -1);
            const minutes = Math.floor((ctx.instant + 9 * hour) % day / 60000);
            const nowTime = String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
            const due = [];
            const goal = getGoal();
            if (goal && !goal.done && goal.date === ctx.current && goal.reminder === nowTime) {
                const stamp = goal.date + 'T' + nowTime;
                if (storage.getItem(storageKey + ':goal-seen') !== stamp) {
                    storage.setItem(storageKey + ':goal-seen', stamp);
                    due.push({ name: goal.title });
                }
            }
            for (const routine of list(ctx.instant)) {
                if (routine.reminder !== nowTime || routine.fasting) continue;
                for (const key of [previous, ctx.current]) {
                    if (!scheduled(routine, key, ctx.shift)) continue;
                    if (today(reminderAt(routine, key, ctx.shift(key))) !== ctx.current) continue;
                    const row = entry(routine, key, ctx);
                    if (!row || row.completed || row.skipped) continue;
                    const seenKey = storageKey + ':reminder:' + routine.id;
                    if (storage.getItem(seenKey) === ctx.current) break;
                    storage.setItem(seenKey, ctx.current);
                    due.push(routine);
                }
            }
            return due;
        }
        return {
            list, save, addPack, reminderAt, getGoal, setGoal, getCondition, setCondition, shiftContext, plannedDays, shiftReport, dueReminders, remove, checklist, mark, records, progressDays, setFasting, setFastingAt, fastingPlan,
            progress: date => progressDays([date])[0],
            shiftOn: shiftFor,
            setCompleted: (id, key, enabled) => setStatus(id, key, enabled, 'complete'),
            setSkipped: (id, key, enabled) => setStatus(id, key, enabled, 'skipped')
        };
    }

    const api = { createStore, goalCharacters, today, addDays, addMonths, week, weekOf, isoWeekday, month, shiftKind, emojiFor, presets, packs, slots, icons, iconToEmoji, conditions, storageKey };
    root.SmallRoutinesCore = api;
    if (typeof module !== 'undefined') module.exports = api;
})(globalThis);
