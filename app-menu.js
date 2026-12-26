function openAppPreferences(){window.SettingsPage.open();}
(() => {
    for (const name of ['adjacent','holidays','memos','shape','theme']) {
        const input = document.getElementById('pref-'+name), key = 'shift_display_'+name;
        if (name === 'theme') input.value = 'current';
        if (name === 'shape') input.value = 'circle';
        try {
            if (name === 'theme') {
                const old = localStorage.getItem('shift_display_mode');
                if (old === 'dark' || old === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches) localStorage.setItem(key,'dark');
                localStorage.removeItem('shift_display_mode');
            }
            const saved = localStorage.getItem(key);
            if (saved !== null) {
                if (name === 'theme') {
                    const aliases = new Map([['standard','current'], ['gray','gpt'], ['apple','test3'],
                        ['test1','toss'], ['kakao','current'], ['test4','current'], ['routine','test'], ['google','test']]);
                    const theme = aliases.get(saved) ?? saved;
                    // Archived themes retain their styles but are unavailable until re-enabled.
                    const available = [...input.options].some(option => option.value === theme && !option.hidden && !option.disabled);
                    input.value = available ? theme : 'current';
                    if (input.value !== saved) localStorage.setItem(key,input.value);
                } else if (name === 'shape') input.value = saved === 'circle' ? 'circle' : 'square';
                else input.checked = saved !== 'false';
            }
        } catch {}
        const apply = () => {
            const value = name === 'shape' || name === 'theme' ? input.value : String(input.checked);
            // Keep the preview on Beige's palette and behavior; its shapes are opt-in.
            document.body.setAttribute('data-pref-'+name,name === 'theme' && value === 'beige-round' ? 'test' : value);
            if (name === 'theme') {
                document.body.toggleAttribute('data-beige-round',value === 'beige-round');
                document.body.removeAttribute('data-pref-mode');
                document.documentElement.style.colorScheme = value === 'clean-card' ? 'light dark' : value === 'dark' ? 'dark' : 'light';
                document.querySelector('meta[name="theme-color"]')?.setAttribute('content',({'clean-card':window.matchMedia('(prefers-color-scheme: dark)').matches?'#101318':'#f2f4f6','beige-round':'#f5f3f2',dark:'#111820',test:'#eeeae4',test1:'#f2f4f6',test3:'#f5f5f7'})[value] || '#ffffff');
            }
            return value;
        };
        apply();
        input.addEventListener('change',() => {
            const value = apply();
            try { localStorage.setItem(key,value); } catch {}
            if ((name === 'theme' || name === 'adjacent' && document.body.dataset.prefTheme === 'pastel-ribbon')
                && typeof renderCalendar === 'function') renderCalendar();
        });
    }
})();

document.addEventListener('DOMContentLoaded', () => {
    const byID = id => document.getElementById(id);
    const content = byID('account-management-dialog');
    if (!content) return;
    const makeCard = (title, ids) => {
        const section = document.createElement('section');
        section.className = 'life-section menu-services app-menu-card';
        const heading = document.createElement('h2');
        heading.textContent = title;
        section.append(heading);
        for (const id of ids) {
            const entry = byID(id);
            if (entry) section.append(entry);
        }
        return section;
    };

    const work = content.querySelector('.all-settings-section');
    const shortcuts = content.querySelector('.all-shortcuts');
    const oldLifeSection = content.querySelector('.life-section');
    const settings = makeCard('앱 설정', ['menu-widget-preview', 'onboarding-reopen']);
    const schedule = makeCard('일정과 알람', ['small-routines-open', 'upcoming-agenda-menu', 'menu-linked-calendar']);
    const alarms = document.createElement('a');
    alarms.id = 'iphone-alarm-guide-link';
    alarms.href = './iphone-alarms.html?group=' + currentGroup;
    alarms.className = 'life-entry';
    alarms.innerHTML = '<span class="menu-service-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="13" r="7"/><path d="M12 10v3h-3m-5-7 3-3m10 0 3 3M8 19l-2 2m10-2 2 2"/></svg></span><span class="menu-service-copy"><strong>근무 알람</strong><small>알람 미리보기</small></span>';
    schedule.querySelector('h2').after(alarms);

    const commute = makeCard('출퇴근과 생활', ['lost-found-open', 'commute-open', 'shift-life-guide-open']);
    const food = makeCard('식단과 맛집', ['meal-keywords-open', 'local-food-open']);
    work.classList.add('life-section', 'menu-services', 'app-menu-card');
    byID('yearly-work-recap-open').before(shortcuts);
    work.before(schedule);
    work.after(commute, food, settings);
    oldLifeSection?.remove();

    // The calendar header is the main entry point; keep the old button for existing scripts.
    const groups = byID('bnav-groups');
    if (byID('calendar-groups-toggle') && groups) groups.hidden = true;
    window.AppI18n?.refresh();
});

function setupYearlyWorkRecap() {
    const dialog = document.getElementById('yearly-work-recap');
    const button = document.getElementById('yearly-work-recap-open');
    if (!dialog || !button) return;
    const currentYear = Number(new Intl.DateTimeFormat('en', {year:'numeric',timeZone:'Asia/Seoul'}).format(new Date()));
    const yearInput = document.getElementById('yearly-work-recap-year');
    const metrics = document.getElementById('yearly-work-recap-metrics');
    const values = new Intl.NumberFormat(document.documentElement.lang || 'ko', {maximumFractionDigits:1});
    document.getElementById('yearly-work-recap-caption').textContent = currentYear + '년 돌아보기';
    for (let year = currentYear; year >= Math.min(2025, currentYear); year--) {
        yearInput.add(new Option(year + '년', year));
    }

    function render() {
        const year = Number(yearInput.value);
        const dates = ShiftPlannerCore.range(year + '-01-01', year + '-12-31');
        const counts = {day:0, night:0, extra:0, off:0, leave:0};
        for (const key of dates) {
            const shift = getActualShift(ShiftPlannerCore.date(key), currentGroup);
            const {type, origType} = shift;
            if (type === 'NIGHT' || type === 'DAY' || type === 'NO_OT') {
                counts[type === 'NIGHT' || type === 'NO_OT' && origType === 'NIGHT' ? 'night' : 'day']++;
            } else if (type.startsWith('SPECIAL_')) counts.extra++;
            else if (['OFF','FORCED_OFF','UNPAID_OFF'].includes(type)) counts.off++;
            else if (type === 'LEAVE') counts.leave++;
            else if (type.includes('HALF')) {
                counts[origType === 'NIGHT' ? 'night' : 'day'] += .5;
                counts[type.startsWith('UNPAID') ? 'off' : 'leave'] += .5;
            }
        }

        const rows = [['총 근무일', counts.day + counts.night + counts.extra], ['주간 근무', counts.day],
            ['야간 근무', counts.night], ['특근', counts.extra], ['휴무', counts.off], ['연차', counts.leave]];
        const today = window.SmallRoutinesCore?.today();
        const records = today && window.SmallRoutines?.reportRecords?.(dates.filter(date => date <= today));
        if (records) {
            const completions = records.reduce((total, row) => total + row.days.filter(day => day === 'complete').length, 0);
            rows.push(['완료한 루틴', completions, '회']);
        }
        metrics.replaceChildren();
        for (const [label, value, unit = '일'] of rows) {
            const card = document.createElement('div'), name = document.createElement('dt'), amount = document.createElement('dd');
            name.textContent = window.AppI18n?.t(label) || label;
            amount.textContent = values.format(value) + (window.AppI18n?.t(unit) || unit);
            card.append(name, amount);
            metrics.append(card);
        }
    }

    yearInput.addEventListener('change', render);
    button.addEventListener('click', () => { render(); dialog.showModal(); });
    dialog.addEventListener('close', () => button.focus({preventScroll:true}));
}
document.addEventListener('DOMContentLoaded', setupYearlyWorkRecap);
