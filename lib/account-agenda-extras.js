'use strict';

// Schedule completion marks and checklists arrived after older apps shipped.
// Those apps reject unknown event fields, so they never see the extras, and
// their saves keep the extras already stored for the same event.
const eventsKey = 'shift_day_events';
const extras = ['done', 'checklist'];

function strip(data) {
    const events = data?.[eventsKey];
    if (!events) return data;
    let changed = false;
    const next = {};
    for (const [date, day] of Object.entries(events)) {
        next[date] = {};
        for (const [id, event] of Object.entries(day)) {
            if (extras.some(field => Object.hasOwn(event, field))) {
                changed = true;
                const copy = {...event};
                for (const field of extras) delete copy[field];
                next[date][id] = copy;
            } else next[date][id] = event;
        }
    }
    return changed ? {...data, [eventsKey]: next} : data;
}

function forClient(result, supported) {
    if (supported || !result) return result;
    if (result.versions) return {...result, versions: result.versions.map(version => forClient(version, false))};
    return result.data ? {...result, data: strip(result.data)} : result;
}

function preserve(data, parents) {
    const stored = parents?.[0]?.data?.[eventsKey];
    const events = data?.[eventsKey];
    if (!stored || !events) return data;
    let changed = false;
    const next = {};
    for (const [date, day] of Object.entries(events)) {
        next[date] = {};
        for (const [id, event] of Object.entries(day)) {
            const previous = stored[date]?.[id];
            const kept = {};
            for (const field of extras) {
                if (previous && Object.hasOwn(previous, field) && !Object.hasOwn(event, field)) kept[field] = previous[field];
            }
            if (Object.keys(kept).length) changed = true;
            next[date][id] = {...event, ...kept};
        }
    }
    return changed ? {...data, [eventsKey]: next} : data;
}

module.exports = {forClient, preserve, strip};
