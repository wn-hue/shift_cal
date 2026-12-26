/* Calendar and shift picker for the optional Clean Card theme. */
(() => {
    'use strict';
    const byId = id => document.getElementById(id);
    const enabled = () => document.body.dataset.prefTheme === 'clean-card';
    const t = text => window.AppI18n?.t(text) || text;
    const dateKey = date => toDateKey(date.getFullYear(), date.getMonth(), date.getDate());
    const format = (date, opts) => date.toLocaleDateString(document.documentElement.lang || 'ko', opts);
    const titles = {
        DAY: '오늘은 주간 근무예요', NIGHT: '오늘은 야간 근무예요', OFF: '오늘은 휴무예요',
        SPECIAL_DAY: '오늘은 주간 특근이에요', SPECIAL_NIGHT: '오늘은 야간 특근이에요',
        LEAVE: '오늘은 연차예요', UNPAID_OFF: '오늘은 무급휴무예요', HALF: '오늘은 반차 근무예요'
    };
    function category(shift) {
        if (shift.type === 'NO_OT') return shift.origType;
        if (shift.type.includes('HALF')) return 'HALF';
        return shift.type.replace(/_NO_OT$/, '');
    }
    function timeLabel(shift) {
        if (shift.type.includes('HALF')) return t(shift.name);
        if (!['DAY','NIGHT','SPECIAL_DAY','SPECIAL_NIGHT'].includes(category(shift))) return '';
        if (isNightWork(shift)) return shift.hasOt ? '20:30 – 08:30' : '20:30 – 06:00';
        return shift.hasOt ? '08:30 – 20:30' : '08:30 – 17:30';
    }
    function renderCalendar(today = new Date()) {
        for (const el of document.querySelectorAll('#view-calendar .clean-only')) el.hidden = !enabled();
        if (!enabled()) return;
        const shift = getActualShift(today, currentGroup);
        byId('clean-today-date').textContent = format(today, {month:'long', day:'numeric', weekday:'long'});
        byId('clean-today-title').textContent = t(titles[category(shift)] || shift.name);
        const info = [timeLabel(shift)].filter(Boolean);
        const next = new Date(today);
        for (let days = 1; days <= 366; days++) {
            next.setDate(next.getDate() + 1);
            const work = getActualShift(next, currentGroup);
            if (!timeLabel(work)) continue;
            const when = days === 1 ? t('내일') : format(next, {month:'short', day:'numeric'});
            info.push(when + ' ' + t(work.name));
            break;
        }
        byId('clean-today-detail').textContent = info.join(' · ');
        byId('clean-month').textContent = format(currentCalDate, {year:'numeric', month:'long'}) + ' ▾';
        const {counts} = monthWorkStats();
        byId('clean-stats').textContent = t('주간') + ' ' + counts.day + ' · ' + t('야간') + ' ' + counts.night + ' · ' + t('특근') + ' ' + counts.special + ' ›';
    }
    function openToday(notes) {
        const today = new Date();
        openOverrideModal(dateKey(today), today, getActualShift(today, currentGroup));
        if (notes) window.MemoComposer ? MemoComposer.chat() : DayEditorDesigns.showPane('memo');
    }
    byId('clean-today-edit').onclick = () => openToday(false);
    byId('clean-today-notes').onclick = () => openToday(true);
    let language = document.body.dataset.uiLanguage;
    new MutationObserver(() => {
        if (language === document.body.dataset.uiLanguage) return;
        language = document.body.dataset.uiLanguage;
        renderCalendar();
    }).observe(document.body, {attributes:true, attributeFilter:['data-ui-language']});
    const dark = matchMedia('(prefers-color-scheme: dark)');
    dark.addEventListener('change', () => {
        if (enabled()) document.querySelector('meta[name="theme-color"]').content = dark.matches ? '#101318' : '#f2f4f6';
    });
    let date = null, original = null, draft = null;
    let picker, tileGrid, variants, overtime, save, warning;
    const choices = [['DAY','주간'],['NIGHT','야간'],['OFF','휴무'],['SPECIAL','특근'],['LEAVE','연차'],['HALF','반차']];
    function begin(key) {
        date = key;
        original = overrides[key] || null;
        draft = original;
    }
    function toggleButton(label, active, action) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = t(label);
        button.setAttribute('aria-pressed', String(active));
        button.onclick = action;
        return button;
    }
    function renderEditor() {
        if (!picker) return;
        picker.hidden = !enabled();
        if (picker.hidden || !date) return;
        const focusedChoice = picker.contains(document.activeElement) && document.activeElement.dataset.choice;
        const base = getBaseShift(new Date(date + 'T12:00:00'), myGroupOn(date)).type;
        const shift = ShiftTools.shiftAt(date, {[date]: draft});
        const current = category(shift);
        const isSpecial = current.startsWith('SPECIAL_');
        const isHalf = current === 'HALF';
        const {availableToReplace: balance} = WorkEditor.attendanceBalance(date);
        const unpaid = balance < 1;
        const halfTypes = balance < 0.5 ? ['UNPAID_HALF_PRE','UNPAID_HALF_POST'] : ['HALF_PRE','HALF_POST'];
        const specialTypes = ['SPECIAL_DAY','SPECIAL_NIGHT'].filter(value => !validateDayOverride(date,value));
        const options = {
            DAY: null, NIGHT: null, OFF: base === 'OFF' ? null : 'FORCED_OFF',
            SPECIAL: isSpecial ? draft : specialTypes[0],
            LEAVE: unpaid ? 'UNPAID_OFF' : 'LEAVE', HALF: isHalf ? draft : halfTypes[1]
        };
        const active = isSpecial ? 'SPECIAL' : current === 'UNPAID_OFF' ? 'LEAVE' : current;
        const choose = value => { draft = value; renderEditor(); };
        const dateLabel = format(new Date(date + 'T12:00:00'), {month:'long',day:'numeric'});
        byId('clean-question').textContent = t('{date} 근무를 바꿀까요?').replace('{date}', HOLIDAYS[date] ? dateLabel + ' · ' + t(HOLIDAYS[date].name) : dateLabel);
        tileGrid.replaceChildren();
        for (const [key,label] of choices) {
            const candidate = options[key];
            let reason = '';
            if (['DAY','NIGHT'].includes(key) && base !== key) reason = t('기본 근무 외에는 특근을 선택해 주세요.');
            else if (key === 'SPECIAL' && !specialTypes.length && !isSpecial) reason = t('연속 근무를 고려해 선택할 수 있는 특근이 없어요.');
            else if (candidate !== undefined) reason = validateDayOverride(date, candidate);
            const tileLabel = key === 'LEAVE' && unpaid ? '무급 휴무' : key === 'HALF' && balance < 0.5 ? '무급 반차' : label;
            const button = toggleButton(tileLabel, key === active, () => choose(candidate));
            button.dataset.choice = key;
            button.disabled = Boolean(reason) || candidate === undefined;
            if (reason) button.title = t(reason);
            tileGrid.append(button);
        }
        variants.replaceChildren();
        const available = specialTypes.filter(value => value !== current);
        const values = isHalf ? halfTypes : [];
        const specials = picker.querySelector('.clean-special-choices');
        specials.replaceChildren();
        picker.querySelector('.clean-special-settings').hidden = !isSpecial;
        picker.querySelector('.clean-special-list').hidden = !available.length && !(base === 'OFF' && current === 'OFF');
        picker.querySelector('.clean-special-state').textContent = isSpecial ? t(current === 'SPECIAL_DAY' ? '주간 특근' : '야간 특근') : '';
        for (const value of available) {
            const button = toggleButton(value === 'SPECIAL_DAY' ? '주간 특근' : '야간 특근', false, () => choose(value));
            button.dataset.choice = value;
            specials.append(button);
        }
        const otParent = isSpecial ? picker.querySelector('.clean-special-settings') : picker;
        if (overtime.parentElement !== otParent) otParent.insertBefore(overtime, isSpecial ? null : save);
        for (const value of values) {
            const label = {SPECIAL_DAY:'주간 특근',SPECIAL_NIGHT:'야간 특근',HALF_PRE:'반차(전)',HALF_POST:'반차(후)',UNPAID_HALF_PRE:'무급반차(전)',UNPAID_HALF_POST:'무급반차(후)'}[value];
            const button = toggleButton(label, shift.type.replace(/_NO_OT$/,'') === value, () => choose(value));
            button.dataset.choice = value;
            button.disabled = Boolean(validateDayOverride(date, value));
            variants.append(button);
        }
        variants.hidden = values.length === 0;
        if (focusedChoice) picker.querySelector(`[data-choice="${focusedChoice}"]`)?.focus({preventScroll:true});
        warning.hidden = available.length > 0;
        overtime.hidden = !isSpecial && !(['DAY','NIGHT'].includes(current) && current === base);
        const check = overtime.querySelector('input');
        check.checked = !shift.hasOt;
        check.onchange = () => {
            const automatic = ShiftTools.shiftAt(date, {[date]:null}).type;
            choose(check.checked ? (isSpecial ? current + '_NO_OT' : 'NO_OT') : (current === automatic ? null : current));
        };
    }
    let confirmation, saveDraft, afterConfirmation;
    function confirmLeaving(proceed) {
        if (!enabled() || draft === original || date !== selectedDateStr) return false;
        if (confirmation.open) return true;
        afterConfirmation = proceed;
        confirmation.showModal();
        return true;
    }
    function attach(work, commit) {
        confirmation = document.createElement('dialog');
        confirmation.id = 'clean-save-confirmation';
        confirmation.setAttribute('aria-labelledby', 'clean-save-question');
        confirmation.innerHTML = '<h2 id="clean-save-question">변경한 근무를 저장할까요?</h2><button type="button" value="save">저장</button><button type="button" value="discard">저장 안 함</button><button type="button" value="edit" autofocus>계속 편집</button>';
        for (const button of confirmation.querySelectorAll('button')) button.onclick = () => {
            const proceed = afterConfirmation;
            afterConfirmation = null;
            confirmation.close();
            if (button.value === 'save') {
                if (!saveDraft()) return;
            } else if (button.value === 'discard') {
                draft = original;
                renderEditor();
            } else return;
            proceed?.();
        };
        confirmation.oncancel = () => { afterConfirmation = null; };
        work.closest('.override-sheet').append(confirmation);
        saveDraft = () => {
            if (date !== selectedDateStr || !commit(draft, original !== draft)) return false;
            original = draft;
            return true;
        };
        picker = document.createElement('section');
        picker.id = 'clean-picker';
        picker.hidden = true;
        picker.innerHTML = '<h2 id="clean-question"></h2><div class="clean-tiles"></div><div class="clean-variants"></div><section class="clean-special-settings"><h3>특근 설정</h3><p class="clean-special-state"></p></section><section class="clean-special-list"><h3>변경 가능한 특근</h3><div class="clean-special-choices"></div><p class="clean-warning" hidden>연속 근무를 고려해 선택할 수 있는 특근이 없어요.</p></section><label class="clean-overtime"><span>잔업 없이 8시간만 근무해요</span><input type="checkbox"></label><button type="button" class="clean-save">저장하기</button>';
        work.prepend(picker);
        tileGrid = picker.querySelector('.clean-tiles');
        variants = picker.querySelector('.clean-variants');
        overtime = picker.querySelector('.clean-overtime');
        warning = picker.querySelector('.clean-warning');
        save = picker.querySelector('.clean-save');
        save.onclick = () => {
            if (saveDraft()) closeModalDirect();
        };
    }
    window.CleanCard = {enabled, begin, confirmLeaving, renderCalendar, renderEditor, attach, reset() { draft = null; renderEditor(); }};
})();
