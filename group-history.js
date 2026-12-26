(function(root) {
    'use strict';
    const teams = ['A','B','C'];
    const today = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0,10);
    // Calendar dates are represented by their civil components, not a UTC instant.
    function key(day) {
        return typeof day === 'string' ? day :
            [day.getFullYear(),String(day.getMonth()+1).padStart(2,'0'),String(day.getDate()).padStart(2,'0')].join('-');
    }
    function valid(day) {
        return /^\d{4}-\d\d-\d\d$/.test(day) && Number.isFinite(Date.parse(day)) &&
            new Date(day).toISOString().slice(0,10) === day;
    }
    function history(value, fallback) {
        const result = {initial: teams.includes(value?.initial) ? value.initial : fallback};
        for (const start of Object.keys(value || {}).sort()) {
            if (valid(start) && teams.includes(value[start])) result[start] = value[start];
        }
        return result;
    }
    function at(value, fallback, day) {
        if (!value) return fallback;
        const target = key(day);
        let start = '';
        for (const k in value) {
            if (k !== 'initial' && k <= target && k > start && teams.includes(value[k])) start = k;
        }
        return start ? value[start] : teams.includes(value.initial) ? value.initial : fallback;
    }
    function change(value, fallback, day, team) {
        const next = history(value, fallback);
        if ((day !== 'initial' && !valid(day)) || (team !== null && !teams.includes(team))) throw Error('근무조와 적용일을 확인해 주세요.');
        if (team === null) {
            if (day === 'initial') throw Error('처음 선택한 조는 지울 수 없어요.');
            delete next[day];
        } else if (at(next, fallback, day) !== team || day === 'initial') {
            next[day] = team;
        }
        return history(next, fallback);
    }
    function monthLabel(value, fallback, month) {
        const prefix = key(month).slice(0,7);
        return periodLabel(value, fallback, prefix+'-01', prefix+'-31');
    }
    function periodLabel(value, fallback, first, last) {
        const list = [at(value, fallback, first)];
        for (const [start, team] of Object.entries(history(value, fallback))) {
            if (start > first && start <= last && team !== list.at(-1)) list.push(team);
        }
        return list.length > 3 ? '근무조 변경' : list.map(team => team + '조').join(' → ');
    }
    // Give the shared holiday calculator a personal view, leaving all three rosters intact.
    function holidayConfig(config, fallback) {
        if (!config.datedGroups || !config.holidayWorkPay) return config;
        const amounts = {};
        for (const [team, days] of Object.entries(config.holidayWorkPay)) {
            for (const [key, amount] of Object.entries(days || {})) {
                if (at(config.datedGroups, fallback, key) === team) amounts[key] = amount;
            }
        }
        return {...config, holidayWorkPay: {[fallback]:amounts}};
    }
    const api = {today,history,at,change,monthLabel,periodLabel,holidayConfig};
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.WorkGroups = api;
})(globalThis);
