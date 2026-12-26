/* Each tool keeps its own screen and editor history. The dock occupies one entry above the main tab. */
(() => {
    'use strict';
    const byId = id => document.getElementById(id);
    const entry = byId('bnav-life');
    const dock = byId('life-dock');
    const alarm = byId('life-alarms');
    const tools = new Map([...dock.querySelectorAll('[data-life]')].map(button => [button.dataset.life, button]));
    const mainViews = ['calendar','groups','payroll','menu','all'];
    let previousTool = null;
    let nextAfterResults = null;

    const tabLabels = new Map([...tools.values()].map(button => [button, button.querySelector('span').textContent]));
    let dockLanguage;
    function localizeDock() {
        // The translator refreshes data-ui-language after any DOM edit.
        if (dockLanguage === document.body.dataset.uiLanguage && dockLanguage !== undefined) return;
        dockLanguage = document.body.dataset.uiLanguage;
        const t = value => window.AppI18n?.t(value) || value;
        dock.setAttribute('aria-label', t('생활편의'));
        dock.querySelector('.life-return').setAttribute('aria-label', t('이전 탭으로 돌아가기'));
        for (const [button, label] of tabLabels) button.querySelector('span').textContent = t(label);
    }
    localizeDock();
    new MutationObserver(localizeDock).observe(document.body, {attributes:true, attributeFilter:['data-ui-language']});

    function applyState() {
        window.dispatchEvent(new Event('work:life-route'));
        sync();
    }

    function choose(tool) {
        if (!tools.has(tool) || history.state?.lifeTool === tool) return;
        const old = history.state || {};
        if (old.lifeTool === 'bus' && old.shiftBusResults) {
            nextAfterResults = tool;
            history.back();
            return;
        }
        const state = {...old, lifeTool:tool, lifeOrigin:old.lifeOrigin || document.body.dataset.view || 'calendar'};
        for (const key of ['smallRoutine','shiftUpcoming','shiftAgendaEditor','shiftCommute','shiftBusSearch','shiftBusResults','workAlarmGuide']) delete state[key];
        if (tool === 'routines') state.smallRoutine = {view:'home',source:entry.id};
        if (tool === 'agenda') state.shiftUpcoming = true;
        if (tool === 'bus') state.shiftCommute = true;
        if (tool === 'alarms') state.workAlarmGuide = true;
        if (old.lifeTool) history.replaceState(state, '', '#life/'+tool);
        else history.pushState(state, '', '#life/'+tool);
        applyState();
    }

    function leave() {
        history.go(history.state?.lifeTool === 'bus' && history.state.shiftBusResults ? -2 : -1);
    }

    function sync() {
        const state = history.state || {};
        const tool = tools.has(state.lifeTool) ? state.lifeTool : null;
        if (state.workAlarmGuide) {
            byId('life-shortcut-guide').href = byId('iphone-alarm-guide-link')?.href || './iphone-alarms.html';
            if (!alarm.open) { alarm.showModal(); byId('life-alarm-title').focus({preventScroll:true}); }
        } else if (alarm.open) alarm.close();
        entry.setAttribute('aria-expanded', String(!!tool));
        document.body.toggleAttribute('data-life-open', !!tool);
        if (tool) {
            const host = byId(tools.get(tool).getAttribute('aria-controls'));
            dock.hidden = false;
            if (dock.parentNode !== host) host.append(dock);
            for (const [key,button] of tools) button.setAttribute('aria-current', key === tool ? 'page' : 'false');
            if (!previousTool) animateDock(false);
        } else {
            dock.hidden = true;
            if (dock.parentNode !== document.body) document.body.append(dock);
            if (previousTool) { animateDock(true); entry.focus({preventScroll:true}); }
        }
        previousTool = tool;
    }

    function animateDock(closing) {
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const capsule = closing ? document.querySelector('.bottom-nav .nav-capsule') : dock.querySelector('.life-tabs');
        capsule.animate?.([{opacity:0.35,transform:'translateX(10px) scaleX(.94)'},{opacity:1,transform:'none'}],
            {duration:280,easing:'cubic-bezier(.2,.8,.2,1)'});
        if (!closing) dock.firstElementChild.animate?.([{opacity:0,transform:'translateX(18px)'},{opacity:1,transform:'none'}],{duration:300});
    }

    entry.addEventListener('click', () => choose('routines'));
    dock.querySelector('.life-return').addEventListener('click', leave);
    dock.addEventListener('click', event => {
        const button = event.target.closest('[data-life]');
        if (button) choose(button.dataset.life);
    });
    alarm.querySelector('.life-alarm-back').onclick = () => history.back();
    alarm.addEventListener('cancel', event => { event.preventDefault(); history.back(); });
    document.addEventListener('click', event => {
        const link = event.target.closest('#iphone-alarm-guide-link');
        if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        history.pushState({...history.state,workAlarmGuide:true}, '', '#work-alarms');
        sync();
    });
    window.addEventListener('popstate', () => {
        if (nextAfterResults) {
            const tool = nextAfterResults;
            nextAfterResults = null;
            if (history.state?.lifeTool === 'bus' && !history.state.shiftBusResults) { choose(tool); return; }
        }
        sync();
    });
    function restore() {
        const state = history.state || {};
        if (tools.has(state.lifeTool)) {
            if (mainViews.includes(state.lifeOrigin) && document.body.dataset.view !== state.lifeOrigin) switchView(state.lifeOrigin);
            applyState();
            return;
        }
        const tool = location.hash.replace(/^#life\//, '');
        if (tools.has(tool)) {
            history.replaceState(state, '', location.pathname+location.search);
            choose(tool);
        } else sync();
    }
    if (document.readyState === 'complete') restore();
    else window.addEventListener('load', restore, {once:true});
})();
