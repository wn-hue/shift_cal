(function (root) {
    'use strict';
    const commonJS = typeof module !== 'undefined' && module.exports;
    const planner = commonJS ? require('./planner-core.js') : root.ShiftPlannerCore;
    const holidayPay = commonJS ? require('./holiday-work-pay-core.js') : root.HolidayWorkPayCore;
    const groups = commonJS ? require('./group-history.js') : root.WorkGroups;
    const seoulDate = date => new Date(date.getTime() + 9 * 3_600_000);

    function annualRecapYear(payrollMonth, today) {
        const korea = seoulDate(today);
        const month = korea.getUTCMonth();
        if (month !== 11 && month !== 0) return null;
        const year = korea.getUTCFullYear() - (month === 0 ? 1 : 0);
        const selectedYear = payrollMonth.getFullYear(), selectedMonth = payrollMonth.getMonth();
        const december = selectedMonth === 11 && selectedYear === year;
        const january = selectedMonth === 0 && selectedYear === year + 1;
        return december || january ? year : null;
    }

    function estimate(year, config, group, holidays, shiftAt, januaryLeavePay = 0) {
        const hireDate = planner.date(config.hireDate || '');
        const holidayConfig = groups.holidayConfig(config, group);
        const months = Array.from({ length: 12 }, (_, index) => {
            const monthStart = new Date(year, index, 1, 12);
            const end = new Date(year, index + 1, 0, 12);
            const start = hireDate > monthStart ? hireDate : monthStart;
            if (start > end) return { month: index + 1, gross: 0, specialDays: 0, specialPay: 0 };

            const lastDay = end.getDate();
            const fraction = (lastDay - start.getDate() + 1) / lastDay;
            const endKey = planner.key(end);
            // Match the native estimate: only fixed monthly amounts are prorated.
            const monthlyConfig = fraction === 1 ? config : {
                ...config,
                baseHours: (config.baseHours || 209) * fraction,
                dutyPay: Math.trunc((config.dutyPay || 0) * fraction),
                seniorityPayOverride: Math.trunc(planner.resolveSeniorityPay(config, endKey) * fraction)
            };
            const shifts = planner.wageDays(monthlyConfig, planner.key(start), endKey).map(day => ({...shiftAt(planner.date(day.key)), ...day}));
            const {payments:pay, counts, breakdown} = planner.datedPaymentDetails(shifts, monthlyConfig, endKey);
            const specialDays = counts.spDay + counts.spNight;
            const specialPay = breakdown.special + breakdown.specialOvertime + breakdown.specialNight;
            const festivalPay = holidayPay.totalBetween(holidayConfig, group, start, end, holidays, shiftAt);
            const gross = pay.regular + pay.bonus + Math.trunc(pay.support * fraction) + festivalPay
                + (index === 0 ? januaryLeavePay : 0);
            return { month: index + 1, gross, specialDays, specialPay };
        });
        const total = key => months.reduce((sum, month) => sum + month[key], 0);
        return { months, specialDays: total('specialDays'), specialPay: total('specialPay'), gross: total('gross') };
    }

    if (commonJS) {
        module.exports = { annualRecapYear, estimate };
        return;
    }

    const hideKey = 'shift_display_annualPayrollRecap';
    const el = id => document.getElementById('payroll-recap-' + id);
    const button = el('open'), dialog = el('dialog');
    const money = amount => amount.toLocaleString('ko-KR') + '원';

    function visibleYear(now = new Date()) {
        try { if (localStorage.getItem(hideKey) === 'false') return null; } catch {}
        return annualRecapYear(currentPayDate, now);
    }

    const special = id => document.getElementById('payroll-special-' + id);
    const element = (tag, text) => {
        const node = document.createElement(tag);
        node.textContent = text;
        return node;
    };

    const tabs = [el('pay-tab'), el('special-tab')];
    const panels = [el('pay-panel'), special('panel')];
    function selectTab(index) {
        tabs.forEach((tab, i) => {
            const selected = i === index;
            tab.setAttribute('aria-selected', String(selected));
            tab.tabIndex = selected ? 0 : -1;
            panels[i].hidden = !selected;
        });
        dialog.setAttribute('aria-labelledby', index === 0 ? 'payroll-recap-title' : 'payroll-special-heading');
        el('hide').hidden = index === 1;
        el('save-error').hidden = true;
        dialog.querySelector('.info-sheet-content').scrollTop = 0;
    }

    tabs.forEach((tab, index) => {
        tab.addEventListener('click', () => selectTab(index));
        tab.addEventListener('keydown', event => {
            const next = { ArrowLeft: 1 - index, ArrowRight: 1 - index, Home: 0, End: 1 }[event.key];
            if (next === undefined) return;
            event.preventDefault();
            selectTab(next);
            tabs[next].focus({preventScroll: true});
        });
    });

    function renderSpecialYear(year, result) {
        special('year').textContent = year + '년 특근';
        special('year-days').textContent = result.specialDays + '일';
        special('year-total').textContent = money(result.specialPay);
        special('months').replaceChildren(...result.months.map(({month, specialDays, specialPay}) => {
            const row = document.createElement('tr');
            const label = element('th', month + '월');
            label.scope = 'row';
            row.append(label, element('td', specialDays + '일'), element('td', money(specialPay)));
            return row;
        }));
    }

    // Outside the recap period, annual overtime is still available. In January
    // the recap belongs to last year, while the shortcut is for this year.
    function showSelectedYearOvertime() {
        const year = currentPayDate.getFullYear();
        renderSpecialYear(year, estimate(year, config, currentGroup, HOLIDAYS, date => getActualShift(date, currentGroup)));
    }

    special('open').addEventListener('click', () => {
        el('tabs').hidden = true;
        showSelectedYearOvertime();
        selectTab(1);
        root.AppI18n?.refresh();
    });

    function refresh() {
        const year = visibleYear();
        special('open').hidden = year === currentPayDate.getFullYear();
        button.hidden = year === null;
        if (year !== null && button.dataset.year !== String(year)) {
            button.dataset.year = String(year);
            el('open-title').textContent = year + '년 급여 결산 보기';
        }
        if (!dialog.open) return;
        if (el('tabs').hidden) showSelectedYearOvertime();
        else if (year === null) dialog.close();
    }

    function previousYearLeavePay(year) {
        const end = year + '-12-31';
        const nextJan1 = (year + 1) + '-01-01';
        const automatic = calculateFiscalYearLeave(config.hireDate, year, end);
        const used = getUsedLeave(year);
        const remaining = Math.max(0, getGrantedLeave(year, automatic) - used);
        const carried = automatic.anniversary && nextJan1 < automatic.anniversary
            ? Math.max(0, automatic.monthlyGenerated - used) : 0;
        return Math.trunc(Math.max(0, remaining - carried) * (config.ordinaryHourly || 0) * 8);
    }

    function renderChart(months) {
        const highest = Math.max(...months.map(month => month.gross)) / 10_000;
        const unit = Math.pow(10, Math.floor(Math.log10(Math.max(1, highest))));
        const top = Math.max(2, Math.ceil(highest / unit) * unit);
        const ticks = [top, top / 2, 0].map(value => {
            const label = document.createElement('span');
            label.textContent = value.toLocaleString('ko-KR');
            return label;
        });
        el('scale').replaceChildren(...ticks);
        const items = months.map(({ month, gross }) => {
            const item = document.createElement('li');
            const track = document.createElement('div');
            const bar = document.createElement('span');
            const label = document.createElement('span');
            const amount = document.createElement('span');
            track.className = 'payroll-recap-track';
            track.setAttribute('aria-hidden', 'true');
            bar.style.height = (gross / 10_000 / top * 100) + '%';
            track.append(bar);
            label.className = 'payroll-recap-month';
            label.textContent = month + '월';
            amount.className = 'payroll-recap-month-amount';
            amount.textContent = money(gross);
            item.append(track, label, amount);
            return item;
        });
        el('months').replaceChildren(...items);
    }

    button.addEventListener('click', event => {
        const now = new Date(), year = visibleYear(now);
        if (year === null) {
            event.stopPropagation();
            refresh();
            return;
        }
        const summary = estimate(year, config, currentGroup, HOLIDAYS, date => getActualShift(date, currentGroup), previousYearLeavePay(year - 1));
        const isCurrentYear = year === seoulDate(now).getUTCFullYear();
        el('title').textContent = year + '년 급여 결산';
        el('tabs').hidden = false;
        renderSpecialYear(year, summary);
        selectTab(0);
        el('year-tag').textContent = isCurrentYear ? '올해' : '지난해';
        el('gross').textContent = money(summary.gross);
        el('period').textContent = year + '. 1. 1.–12. 31.';
        el('forecast').hidden = !isCurrentYear;
        renderChart(summary.months);
        root.AppI18n?.refresh();
    });

    el('hide').addEventListener('click', () => {
        try { localStorage.setItem(hideKey, 'false'); }
        catch { el('save-error').hidden = false; return; }
        refresh();
    });
    dialog.addEventListener('close', () => {
        if (!el('tabs').hidden && button.hidden && document.body.dataset.view === 'payroll') {
            document.getElementById('pay-month-title').closest('button')?.focus({ preventScroll: true });
        }
    });
    function resetPreference() {
        try { localStorage.removeItem(hideKey); } catch {}
        refresh();
    }
    root.PayrollRecap = { refresh, resetPreference };

    let dateTimer;
    function refreshClock() {
        clearTimeout(dateTimer);
        if (document.hidden) return;
        refresh();
        const korea = seoulDate(new Date());
        const nextDay = Date.UTC(korea.getUTCFullYear(), korea.getUTCMonth(), korea.getUTCDate() + 1);
        dateTimer = setTimeout(refreshClock, nextDay - korea.getTime() + 100);
    }
    window.addEventListener('pageshow', refreshClock);
    window.addEventListener('focus', refreshClock);
    window.addEventListener('storage', event => { if (event.key === hideKey || event.key === null) refresh(); });
    document.addEventListener('visibilitychange', refreshClock);
    refreshClock();
})(typeof globalThis !== 'undefined' ? globalThis : this);
