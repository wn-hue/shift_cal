// Phone-only features are simulated here. No scheduler, device preferences or account writes.
(() => {
    'use strict';
    const el = id => document.getElementById(id);
    const alarmPage = el('life-alarms');
    if (!alarmPage || !window.WorkGroups) return;
    const paths = {
        back:'M15 5 8 12l7 7', next:'m9 5 7 7-7 7', close:'m6 6 12 12M6 18 18 6', plus:'M12 3v18M3 12h18',
        day:'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0',
        night:'M10 3A9 9 0 1 0 21 14 9 9 0 0 1 10 3Z',
        off:'M3 8h14v4a7 6 0 0 1-14 0ZM17 9h2a3 3 0 0 1 0 6h-3M2 21h18M8 2v3m4-3v3',
        list:'M3 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M3 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0M11 7h10M11 17h10',
        alarm:'M4 13a8 8 0 1 0 16 0 8 8 0 1 0-16 0M12 8v5H9M3 6l3-3m12 0 3 3M5 21l1-2m13 2-1-2',
        date:'M3 6q0-2 2-2h14q2 0 2 2v13q0 2-2 2H5q-2 0-2-2ZM7 2v4m10-4v4M3 9h18M7 13h3m4 0h3m-10 4h3'
    };
    const icon = key => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[key]+'"/></svg>';
    const menuTile = name => '<span class="wp-icon menu-row-art" aria-hidden="true">'+
        '<svg viewBox="0 0 24 24" data-app-icon="'+name+'"><use href="./assets/app-icons.svg?v=native-133#'+name+'"/></svg></span>';
    const korea = () => new Date(Date.now()+9*3600000).toISOString();
    const weekdays = '일월화수목금토';
    const dayName = d => d.getMonth()+1+'월 '+d.getDate()+'일 ('+weekdays[d.getDay()]+')';
    const dateTitle = d => d.getMonth()+1+'월 '+d.getDate()+'일 '+weekdays[d.getDay()]+'요일';
    // Build civil dates exactly as the web calendar does, including scheduled group changes.
    function day(date) {
        const key = DaySchedulerCore.stamp(date);
        const group = myGroupOn(date);
        const shift = getActualShift(date, currentGroup);
        const {type} = shift;
        const work = type.includes('HALF') || type === 'NO_OT' ? shift.origType : type;
        const basic = ['DAY','SPECIAL_DAY','SPECIAL_DAY_NO_OT'].includes(work) ? '06:30' :
            ['NIGHT','SPECIAL_NIGHT','SPECIAL_NIGHT_NO_OT'].includes(work) ? '18:30' : null;
        const kind = type.includes('HALF') || ['LEAVE','UNPAID_OFF'].includes(type) ? 'leave'
            : type.startsWith('SPECIAL_') ? 'special' : basic === '06:30' ? 'day' : basic ? 'night' : 'off';
        const label = type.includes('HALF') ? (type.startsWith('UNPAID') ? '무반' : '반') :
            ({LEAVE:'연',UNPAID_OFF:'무'})[type] || shift.name.split(' ')[0].slice(0, kind==='special' ? 2 : 1);
        return {date,key,group,kind,basic,label,title:shift.name,type};
    }
    const range = (start, n) => Array.from({length:n}, (_,i) =>
        day(new Date(start.getFullYear(), start.getMonth(), start.getDate()+i,12)));
    const changes = new Map();
    const timeFor = d => changes.has(d.key) ? changes.get(d.key).time : d.basic;
    function sample() {
        const now = korea(), key = now.slice(0,10), today = new Date(key+'T12:00:00');
        const days = range(today,30);
        for (const [key, saved] of changes) {
            const d = days.find(row => row.key === key);
            if (!d || !d.basic || saved.group !== d.group || saved.type !== d.type || saved.basic !== d.basic) changes.delete(key);
        }
        const work = days.filter(d => d.basic);
        const next = work.find(d => timeFor(d) && d.key+'T'+timeFor(d) > now);
        return {now,today,days,work,next};
    }
    function remaining(now) {
        const core = window.DaySchedulerCore;
        try {
            const events = JSON.parse(localStorage.getItem(core.key) || '{}');
            const data = AccountDataCore.normalize({[core.key]:events})[core.key] || {};
            return core.onDate(data,now.slice(0,10)).filter(e =>
                !core.isDone(e,e.start.slice(0,10)) && (e.allDay || e.end > now.slice(0,16))).length;
        } catch { return null; }
    }
    const badge = d => '<span class="wp-badge wp-'+d.kind+'">'+d.label+'</span>';
    const first = document.createElement('section');
    first.className='wp-trigger';
    first.innerHTML='<button type="button" id="wp-open-wake" aria-haspopup="dialog">'+
        '<img class="menu-row-art" src="./assets/menu-wake-day.svg" width="30" height="30" alt="">'+
        '<span>하루만 변경</span><small>미리보기</small>'+icon('next')+'</button>'+
        '<p>근무일을 골라 기상 시간을 바꾸거나 하루만 건너뛰어 보세요. 실제 알람은 앱에서 설정해 주세요.</p>';
    const summary = document.createElement('div');
    summary.className = 'wp-alarm-summary';
    summary.innerHTML = '<div>'+menuTile('MenuAlarm')+'다음 기상 알람<small>웹 미리보기</small></div><div class="wp-summary-body" role="status"></div>';
    first.prepend(summary);
    alarmPage.querySelector('.life-alarm-content').prepend(first);
    function updateSummary() {
        if (!alarmPage.open || document.hidden || edit.open || wake.open) return;
        const body=summary.lastElementChild;
        try {
            const {next} = sample();
            body.innerHTML = next ? '<strong>'+timeFor(next)+'</strong><span>'+dayName(next.date)+' · '+next.title+'</span>' : '앞으로 30일 안에 기상 알람이 없어요.';
        } catch {
            body.innerHTML = '<span>근무표를 불러오지 못했어요.</span><button type="button">다시 확인</button>';
            body.querySelector('button').onclick = updateSummary;
        }
    }
    function dialog(id, title, content, sheet=false) {
        const node = document.createElement('dialog');
        node.id = id;
        node.className = 'wp-page'+(sheet ? ' wp-sheet':'');
        node.setAttribute('aria-labelledby',id+'-heading');
        node.setAttribute('data-fullscreen-page','');
        const back = '<button class="wp-close" type="button" aria-label="'+(sheet?'닫기':'뒤로')+'">'+icon(sheet?'close':'back')+'</button>';
        node.innerHTML='<div class="wp-frame"><header>'+(sheet?'':back)+'<h2 id="'+id+'-heading" tabindex="-1">'+title+'</h2>'+
            (sheet?back:'')+'</header>'+content+'</div>';
        document.body.append(node);
        node.querySelector('.wp-close').onclick=()=>history.back();
        node.addEventListener('cancel', e=>{e.preventDefault();history.back();});
        return node;
    }
    const widget = dialog('wp-widget','위젯 미리보기',`
        <div class="wp-picker" role="group" aria-label="위젯 종류">
        ${['오늘','7일','월간','잠금 화면'].map((s,i)=>'<button type="button" data-kind="'+i+'">'+s+'</button>').join('')}
        </div>
        <div id="wp-card" class="wp-panel"></div>
        <section class="wp-panel" id="wp-agenda">
            <label class="wp-row">${menuTile('MenuAgenda')}오늘 남은 일정 수 표시<input type="checkbox" role="switch" id="wp-count"></label>
            <p>일정 제목과 메모는 숨기고 개수만 보여요.</p>
        </section>
        <section id="wp-lock" class="wp-panel" hidden>
            <strong>잠금 화면에 표시되는 정보</strong><p>근무와 기상 시간만 보여요. 일정 제목과 메모는 표시하지 않아요.</p>
        </section>
        <section class="wp-panel wp-links">
            <button type="button" class="wp-row" id="wp-alarm">${menuTile('MenuAlarm')}기상 알람 설정${icon('next')}</button>
            <button type="button" class="wp-row" id="wp-group">${menuTile('MenuGroup')}내 근무조<small id="wp-team"></small>${icon('next')}</button>
        </section>
        <button type="button" class="wp-main" id="wp-guide">${icon('plus')}위젯 추가 방법</button>
        <p class="wp-note">앱 위젯 미리보기예요. 기상 시간은 예시이며 휴대폰 알람과 연동되지 않아요.</p>`);
    const help = dialog('wp-help','위젯 추가 방법','<div id="wp-instructions"></div>',true);
    const wake = dialog('wp-wake','하루만 변경',`
        <section class="wp-panel">
            <div class="wp-row"><span class="wp-icon wp-alarm">${icon('alarm')}</span>다음 기상 알람<small>웹 미리보기</small></div>
            <div id="wp-next"></div><p>주간 06:30 · 야간 18:30 기준이에요. 실제 알람은 예약되지 않으며 새로고침하면 초기화돼요.</p>
        </section>
        <div class="wp-row wp-dates">앞으로 30일의 근무일<label>${icon('date')}날짜 선택<input id="wp-pick" type="date" aria-label="날짜 선택"></label></div>
        <p role="status" id="wp-feedback"></p>
        <section class="wp-panel wp-links" id="wp-work"></section>`);
    const edit = dialog('wp-edit','기상 시간',`
        <p id="wp-default"></p>
        <label class="wp-row">기상 시간<input type="time" id="wp-time" required></label>
        <p role="alert" id="wp-warning"></p>
        <button class="wp-main" id="wp-save" type="button">이날만 시간 변경</button>
        <button class="wp-main wp-secondary" id="wp-skip" type="button">이날 기상 알람 건너뛰기</button>
        <button class="wp-main wp-clear" id="wp-reset" type="button">기본 시간으로 되돌리기</button>
        <p class="wp-note">미리보기에서만 바뀌어요. 실제 알람은 예약되지 않아요.</p>`,true);
    let kind=0, editing=null, timer;
    const picker = widget.querySelectorAll('[data-kind]');
    const datePicker = el('wp-pick');
    const input = el('wp-time');

    function grid(list,month,now) {
        const first = month ? 0 : list[0].date.getDay();
        const color = n => ['wp-red','','','','','','wp-blue'][n];
        return '<div class="wp-grid'+(month?' wp-month':'')+'">'+
            Array.from({length:7},(_,i)=>'<span class="'+color((first+i)%7)+'">'+weekdays[(first+i)%7]+'</span>').join('')+
            list.map((d,i)=>'<div aria-label="'+dayName(d.date)+' '+d.title+'" class="'+color(d.date.getDay())+
                (d.key===now.slice(0,10)?' wp-today':'')+'"'+(i===0&&month?' style="grid-column:'+(d.date.getDay()+1)+'"':'')+
                '>'+d.date.getDate()+badge(d)+'</div>').join('')+'</div>';
    }
    function renderWidget() {
        const {now,today,days,next} = sample();
        const current = days[0], tomorrow = days[1];
        const lock = kind===3, month = kind===2;
        const time = next ? next.date.getMonth()+1+'/'+next.date.getDate()+' '+timeFor(next) : '예정 없음';
        picker.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===kind)));
        el('wp-agenda').hidden=lock;
        el('wp-lock').hidden=!lock;
        el('wp-team').textContent=current.group+'조';
        const panel=el('wp-card');
        panel.classList.toggle('wp-lock',lock);
        const symbol=d=>['off','day','night'].includes(d.kind)?d.kind:'date';
        // Reuse payroll art, giving each SVG its own paint server in the dialog.
        const shiftIcon=(day,slot)=>{
            if(day.kind!=='day') return icon(symbol(day));
            const sun=document.querySelector('#view-payroll .app-payroll-icon[data-tone=day] svg');
            return sun ? sun.outerHTML.replaceAll('payroll-day-sun','wp-day-sun-'+slot) : icon('day');
        };
        if (lock) {
            panel.innerHTML='<span>'+dateTitle(today)+'</span><strong>'+Number(now.slice(11,13))+now.slice(13,16)+'</strong>'+
                '<div><span>'+shiftIcon(current,'lock')+'오늘 '+current.title+' · 내일 '+tomorrow.title+'</span><span>'+icon('alarm')+time+'</span></div>';
            return;
        }
        const y=today.getFullYear(), m=today.getMonth();
        const list = month ? range(new Date(y,m,1,12),new Date(y,m+1,0).getDate()) : days.slice(0,kind===1?7:2);
        const groups=list.filter((d,i)=>!i||list[i-1].group!==d.group).map(d=>d.group+'조').join(' → ');
        const title=month?y+'년 '+(m+1)+'월':kind===1?'앞으로 7일':dateTitle(today);
        const body=kind ? grid(list,month,now) : '<div class="wp-pair">'+list.map((d,i)=>
            '<div><span class="wp-symbol wp-'+d.kind+'">'+shiftIcon(d,i)+'</span><span><small>'+(i?'내일':'오늘')+'</small>'+d.title+'</span></div>').join('')+'</div>';
        const count=el('wp-count').checked ? remaining(now):null;
        const routines = !kind ? window.SmallRoutines?.todayProgress?.() : null;
        panel.innerHTML='<div class="wp-row wp-label">'+title+'<small>'+groups+'</small></div>'+body+
            '<div class="wp-row wp-strip">'+icon('alarm')+'다음 기상 알람<strong>'+time+'</strong></div>'+
            (!routines?.scheduled?'':'<div class="wp-row wp-strip">'+icon('list')+'작은 루틴<strong>'+routines.completed+' / '+routines.scheduled+'</strong></div>')+
            (count===null?'':'<div class="wp-row wp-total">'+icon('list')+'오늘 남은 일정<strong>'+count+'개</strong></div>');
    }
    function renderWake() {
        const {days,work,next}=sample();
        el('wp-next').innerHTML=next?'<strong>'+timeFor(next)+'</strong><span>'+dayName(next.date)+' · '+next.title+'</span>':'예정된 기상 알람이 없어요.';
        datePicker.min=days[0].key;
        datePicker.max=days.at(-1).key;
        const rows=work.map(d=>'<button type="button" class="wp-row" data-wake="'+d.key+'">'+badge(d)+dayName(d.date)+
            '<span class="'+(changes.has(d.key)?'wp-blue':'')+'">'+(timeFor(d)||'건너뛰기')+'</span>'+icon('next')+'</button>').join('') || '<p>변경할 근무일이 없어요.</p>';
        const list=el('wp-work');
        const focused=list.contains(document.activeElement) && document.activeElement.dataset.wake;
        if (list.innerHTML!==rows) {
            list.innerHTML=rows;
            if (focused) list.querySelector('[data-wake="'+focused+'"]')?.focus({preventScroll:true});
        }
    }
    function select(key) {
        const d=sample().work.find(x=>x.key===key);
        el('wp-feedback').textContent=d?'':'앞으로 30일 안의 근무일을 선택해 주세요.';
        if (!d) return;
        editing=d;
        navigate('edit');
    }
    function renderEditor() {
        el('wp-edit-heading').textContent=dayName(editing.date)+' · '+editing.title;
        el('wp-default').textContent='기본 '+editing.basic+' · 한국 시간';
        input.value=timeFor(editing)||editing.basic;
        el('wp-warning').textContent='';
        el('wp-reset').hidden=!changes.has(editing.key);
        el('wp-skip').hidden=changes.get(editing.key)?.time===null;
    }
    function change(value) {
        const {now,work}=sample();
        const d=work.find(x=>x.key===editing.key);
        if (!d || d.type!==editing.type || d.basic!==editing.basic || d.group!==editing.group) {
            el('wp-warning').textContent='근무표가 변경됐어요. 날짜를 다시 선택해 주세요.';
            return;
        }
        if (value && d.key+'T'+value <= now) {
            el('wp-warning').textContent='현재 시각 이후로 선택해 주세요.';
            return;
        }
        if (value===undefined || value===d.basic) changes.delete(d.key);
        else changes.set(d.key,{time:value, group:d.group, type:d.type, basic:d.basic});
        history.back();
    }
    function renderHelp() {
        const name=['근무와 알람','7일 근무표','월간 근무 달력'][kind];
        const steps=kind===3 ? ['잠금 화면을 길게 누르고 사용자화를 선택하세요.','시계 아래 위젯 영역을 누르세요.','근무 루틴의 근무표 위젯을 선택하세요.']:
            ['홈 화면의 빈 곳을 길게 누르세요.','편집 → 위젯 추가에서 근무 루틴을 검색하세요.','‘'+name+'’을 선택해 추가하세요.'];
        el('wp-instructions').innerHTML='<strong>iPhone 앱 설치 후</strong><ol>'+steps.map(s=>'<li>'+s+'</li>').join('')+'</ol>'+
            '<p>웹에서는 위젯 모양을 미리 볼 수 있어요. 실제 위젯은 휴대폰에서 추가해 주세요.</p>';
    }
    function sync() {
        const route=history.state?.workPreview;
        const showWidget=['widget','help'].includes(route) || (widget.open && history.state?.workAlarmGuide), showWake=['wake','edit'].includes(route);
        function display(node,visible,render) {
            if (!visible) { if (node.open) node.close(); return; }
            render();
            if (!node.open) {
                node.showModal();
                node.scrollTop=0;
                node.querySelector('h2').focus({preventScroll:true});
            }
        }
        if (!showWidget) el('wp-count').checked=false;
        if (showWake && !wake.open) alarmPage.dispatchEvent(new Event('work:wake-preview-hide'));
        if (edit.open && route!=='edit') edit.close();
        if (help.open && route!=='help') help.close();
        display(widget,showWidget,renderWidget);
        display(wake,showWake,renderWake);
        display(help,route==='help',renderHelp);
        display(edit,route==='edit' && !!editing,renderEditor);
        scheduleRefresh();
    }
    function scheduleRefresh() {
        clearInterval(timer);
        updateSummary();
        if (widget.open || wake.open || alarmPage.open) timer=setInterval(refreshPreview,30000);
    }
    function refreshPreview() {
        if (document.hidden) return;
        updateSummary();
        if (widget.open) renderWidget();
        if (wake.open && !edit.open) renderWake();
    }
    // Only poll while a visible preview needs a fresh time. Roster changes update immediately.
    new MutationObserver(scheduleRefresh).observe(alarmPage,{attributes:true,attributeFilter:['open']});
    window.addEventListener('storage', event => {
        if (widget.open && (event.key === null || event.key.startsWith('workroutine.smallRoutines.v1:'))) refreshPreview();
    });
    document.addEventListener('visibilitychange',refreshPreview);
    for (const event of ['pageshow','work:roster-changed','work:agenda-changed']) window.addEventListener(event,refreshPreview);
    function navigate(name) {
        history.pushState({...history.state,workPreview:name},'', '#preview-'+name);
        sync();
    }
    function open() {
        if(widget.open)return;
        kind=0;
        el('wp-count').checked=false;
        navigate('widget');
    }
    window.WorkWidgetPreview={open};
    document.addEventListener('click',e=>{
        if(e.target.closest('#menu-widget-preview')) open();
    });
    window.addEventListener('popstate',sync);
    picker.forEach((b,i)=>b.onclick=()=>{kind=i;renderWidget();});
    el('wp-count').onchange=renderWidget;
    el('wp-guide').onclick=()=>navigate('help');
    el('wp-alarm').onclick=()=>el('iphone-alarm-guide-link').click();
    el('wp-group').onclick=()=>el('menu-group-open').click();
    el('settings-options')?.addEventListener('close',()=>{if(widget.open) renderWidget();});
    el('wp-open-wake').onclick=()=>{
        el('wp-feedback').textContent='';
        navigate('wake');
    };
    el('wp-work').onclick=e=>{
        const row=e.target.closest('[data-wake]');
        if(row) select(row.dataset.wake);
    };
    datePicker.onchange=()=>{const key=datePicker.value;datePicker.value='';if(key)select(key);};
    input.oninput=()=>{el('wp-warning').textContent='';};
    el('wp-save').onclick=()=>{if(input.reportValidity())change(input.value);};
    el('wp-skip').onclick=()=>change(null);
    el('wp-reset').onclick=()=>change(undefined);
})();
