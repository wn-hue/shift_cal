(function () {
    'use strict';
    const $ = id => document.getElementById(id);
    function openMenu(section) {
        switchView('all');
        const settings = $('menu-' + section + '-settings');
        const disclosure = settings.closest?.('details');
        if (disclosure) disclosure.open = true;
        settings.scrollIntoView({block:'nearest'});
        (section === 'group' ? $('menu-group-open') : section === 'salary' ? $('payroll-sms-open') : $('menu-leave-settings').querySelector('button')).focus();
    }
    function openGroup() {
        const current = $('group-select').value;
        if (window.SettingsOptions.openGroup) {
            window.SettingsOptions.openGroup(current, (value, day) => setGroup(value, day), $('menu-group-open'));
            return;
        }
        window.SettingsOptions.open('내 근무조',['A','B','C'].map(value=>({value,label:value+'조'})),current,value=>setGroup(value));
    }
    function closeGroup() { $('settings-options').close(); }
    let leaveOpener;
    function openLeave() {
        leaveOpener = document.activeElement;
        updateLeaveStats();
        $('leave-settings-dialog').showModal();
    }
    document.getElementById('menu-leave-wage')?.addEventListener('click', event => {
        event.preventDefault();
        openLeave();
    });
    document.querySelectorAll?.('[data-wage-target]')?.forEach(button => button.addEventListener('click', () => {
        window.PayrollEstimate.open();
        const target = $(button.dataset.wageTarget);
        if (!target.matches('input')) target.setAttribute('tabindex', '-1');
        target.scrollIntoView({block:'center'});
        target.focus({preventScroll:true});
        $('payroll-sms-dialog').addEventListener('close', () => {
            updateLeaveStats();
            button.focus();
        }, {once:true});
    }));
    function syncGroup(group) {
        const selected = ['A','B','C'].includes(group) ? group : '';
        $('group-select').value = selected;
        $('menu-group-current').textContent = selected ? selected+'조 · 3조 2교대' : '근무조 선택';
        $('menu-group-open').setAttribute('data-needs-selection',String(!selected));
        $('group-selection-status').textContent = selected ? selected + '조 근무표가 표시돼요. 근무조는 자동으로 저장돼요.' : '내 근무조를 골라 주세요.';
        const alarmGuide = $('iphone-alarm-guide-link');
        if (alarmGuide) alarmGuide.setAttribute('href', './iphone-alarms.html' + (selected ? '?group=' + selected : ''));
    }
    function refresh({loaded=true,group,hireDate,baseHourly,ordinaryHourly,year,total,used,remain}) {
        syncGroup(group);
        $('menu-leave-year').textContent = year + '년';
        for (const [key,value] of Object.entries({total,used,remain})) $('menu-leave-' + key).textContent = value + '일';
        const needsGroup = !['A','B','C'].includes(group);
        const needsHire = !hireDate, needsPay = !(baseHourly > 0 && ordinaryHourly > 0);
        const missing = [needsGroup && '근무조', needsHire && '정규직 전환일', needsPay && '시급'].filter(Boolean);
        // Theme/calendar rendering can run before loadConfig reads saved settings.
        $('first-use-guide').hidden = !loaded || missing.length === 0;
        $('first-use-copy').textContent = missing.length
            ? '전체 메뉴에서 다음 항목을 설정해 주세요. ' + missing.join(' · ')
            : '내 근무표와 연차, 예상 급여를 볼 수 있어요.';
        const buttons = $('first-use-guide').querySelectorAll('button');
        buttons[0].hidden = true; buttons[1].hidden = !needsHire; buttons[2].hidden = !needsPay;
        if (window.ShiftOnboarding) window.ShiftOnboarding.refresh();
    }
    $('leave-settings-dialog').addEventListener('close', () => (leaveOpener?.isConnected ? leaveOpener : $('menu-leave-wage')).focus());
    window.SettingsUI = {openMenu,openGroup,closeGroup,openLeave,refresh,syncGroup};
})();
