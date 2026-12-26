(function () {
    'use strict';
    const $=id=>document.getElementById(id);
    function showView(view) {
        document.body.dataset.view=view;
        $('cal-month-title-btn').hidden=view!=='calendar';
        $('group-month-title').hidden=view!=='groups';
        $('header-view-title').hidden=view==='calendar'||view==='groups'||view==='menu'||view==='payroll';
        $('header-view-title').textContent=view==='all'?'전체':view==='payroll'||view==='menu'?'':view==='groups'?'조별 근무':'시급 · 연차';
        $('header-calendar-actions').hidden=view!=='calendar'&&view!=='groups';
        $('calendar-settings').hidden=$('header-calendar-actions').hidden;
        const toggle = $('calendar-groups-toggle');
        if (toggle) {
            const grouped = view === 'groups';
            toggle.setAttribute('aria-pressed',String(grouped));
            toggle.setAttribute('aria-controls', grouped ? 'view-calendar' : 'view-groups');
            $('bnav-cal').setAttribute('aria-controls', grouped ? 'view-groups' : 'view-calendar');
        }
        for (const [name,id] of [['calendar','bnav-cal'],['payroll','bnav-pay'],['menu','bnav-menu'],['all','account-menu-button']]) {
            $(id).setAttribute('aria-current',(view===name || view==='groups' && name==='calendar')?'page':'false');
        }
    }
    function renderRibbon() {
        const grid=$('calendar-grid');
        const days=[...grid.querySelectorAll('.cal-day')];
        const types={
            DAY:'주간', NIGHT:'야간', OFF:'휴무', SPECIAL_DAY:'주특', SPECIAL_NIGHT:'야특', LEAVE:'연차',
            HALF_PRE:'반전', HALF_POST:'반후', UNPAID_OFF:'무급', UNPAID_HALF_PRE:'무전', UNPAID_HALF_POST:'무후'
        };
        const entries=days.map((cell,index)=>{
            cell.style.gridColumn=index%7+1;
            cell.style.gridRow=Math.floor(index/7)+1;
            if(document.body.dataset.prefAdjacent==='false'&&cell.classList.contains('other-month'))return null;
            const [year,month,day]=cell.dataset.date.split('-').map(Number);
            const shift=getActualShift(new Date(year,month-1,day),currentGroup);
            return shift.type==='NO_OT'?shift.origType:shift.type.replace(/_NO_OT$/,'');
        });
        for(let start=0;start<entries.length;){
            const type=entries[start];
            let end=start+1;
            const weekEnd=start+7-start%7;
            while(end<weekEnd&&entries[end]===type)end++;
            if(types[type]){
                const ribbon=document.createElement('span');
                ribbon.className='calendar-ribbon';
                ribbon.dataset.shift=type;
                ribbon.style.gridColumn=(start%7+1)+' / span '+(end-start);
                ribbon.style.gridRow=Math.floor(start/7)+1;
                ribbon.textContent=types[type];
                ribbon.setAttribute('aria-hidden','true');
                if(days.slice(start,end).every(day=>day.classList.contains('other-month')))ribbon.classList.add('other-month');
                grid.append(ribbon);
            }
            start=end;
        }
    }
    function rendered(group, groupLabel=group+'조') {
        const label=$('routine-calendar-group');
        if(label)label.textContent=groupLabel+' 근무표';
        $('cal-month-title-btn').setAttribute('aria-label',groupLabel+' 달력 연도와 월 선택');
        if(document.body.dataset.prefTheme==='pastel-ribbon')renderRibbon();
        if(document.body.dataset.view==='groups')window.GroupSchedule?.render();

    }
    function tap(button) {
        const visual=button.querySelector('.nav-visual');
        if (!visual?.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const active=visual.getAnimations(),from=active.length?getComputedStyle(visual).transform:'scale(.94)';
        active.forEach(animation=>animation.cancel());
        const tapColor=getComputedStyle(document.body).getPropertyValue('--nav-tap').trim()||'#ececed';
        visual.animate([
            {backgroundColor:tapColor,transform:from},
            {backgroundColor:'transparent',transform:'scale(1)'}
        ],{duration:320,easing:'cubic-bezier(.2,.7,.2,1)'});
    }
    // Move only the month surface, keeping dates, forms and navigation in place.
    const motion = new WeakMap();
    function reducedMotion() { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
    function stateFor(surface) {
        if (!motion.has(surface)) motion.set(surface,{busy:false,x:0,animation:null});
        return motion.get(surface);
    }
    function reset(surface,state) {
        state.x=0;
        surface.style.transform='';
        surface.style.willChange='';
        surface.classList.remove('month-swipe-active');
    }
    function play(surface,state,frames,duration,easing='cubic-bezier(.25,.1,.25,1)') {
        state.animation=surface.animate(frames,{duration,easing,fill:'both'});
        return state.animation.finished.catch(()=>{});
    }
    function finishMonth(surface) {
        const state=motion.get(surface);
        state?.finish?.();
        state?.cancelDrag?.();
    }
    async function slideMonth(surface,delta,change,quick=false) {
        if (!surface) { change(); return; }
        const state=stateFor(surface);
        if (quick) state.finish?.();
        if (state.busy) return;
        if (!surface.animate || reducedMotion()) { reset(surface,state); change(); return; }
        state.busy=true;
        surface.style.willChange='transform';
        surface.classList.add('month-swipe-active');
        const rect=surface.getBoundingClientRect();
        const width=rect.width;
        const direction=delta>0?-1:1;
        const startX=state.x;
        const track=document.createElement('div');
        track.className='month-swipe-track';
        track.style.height=rect.height+'px';
        const previous=surface.cloneNode(true);
        previous.removeAttribute('id');
        previous.querySelectorAll('[id]').forEach(node=>node.removeAttribute('id'));
        previous.setAttribute('aria-hidden','true');
        previous.inert=true;
        previous.classList.remove('month-swipe-active');
        previous.style.cssText='position:absolute;top:0;left:0;width:100%;height:'+rect.height+'px;min-height:0;margin:0;pointer-events:none;will-change:transform';
        let outgoing=null;
        surface.before(track);
        track.append(surface);
        // A new drag can start before the last animation's promise settles.
        const finish=()=>{
            if (state.finish!==finish) return;
            state.finish=null;
            if (outgoing) outgoing.cancel();
            if (state.animation) state.animation.cancel();
            state.animation=null;
            track.before(surface);
            track.remove();
            reset(surface,state);
            state.busy=false;
        };
        state.finish=finish;
        try {
            // Both months share one timeline. No exit/re-entry pause or acceleration restart.
            change();
            track.append(previous);
            const remaining=1-Math.abs(startX)/Math.max(1,width);
            const duration=quick?Math.max(90,Math.round(195*remaining)):Math.round(440*Math.max(.55,remaining));
            outgoing=previous.animate([
                {transform:`translate3d(${startX}px,0,0)`},
                {transform:`translate3d(${direction*width}px,0,0)`}
            ],{duration,easing:'cubic-bezier(.25,.1,.25,1)',fill:'both'});
            await play(surface,state,[
                {transform:`translate3d(${startX-direction*width}px,0,0)`},
                {transform:'translate3d(0,0,0)'}
            ],duration);
        } finally { finish(); }
    }

    function bindMonthSwipe(target,surface,change,options={}) {
        if (!target || !surface || target.dataset.monthSwipeBound) return;
        target.dataset.monthSwipeBound='true';
        if (options.decorateTarget!==false) target.classList.add('month-swipe-surface');
        const state=stateFor(surface);
        let start=null,axis='',frame=0,suppressClick=false;
        const flush=()=>{
            if (frame) cancelAnimationFrame(frame);
            frame=0;
        };
        function cancel() { flush(); start=null; axis=''; if (!state.busy) reset(surface,state); }
        let clickTimer;
        state.cancelDrag=cancel;
        function begin(event,point) {
            if (!point) { cancel(); return; }
            if (options.quick) {
                state.finish?.();
                suppressClick=false;
            }
            if ((options.enabled && !options.enabled(event)) || state.busy || (event.target.closest('input,textarea,select,button,a') && !(options.allowButtons && event.target.closest(options.allowButtons)))) { cancel(); return; }
            start={x:point.clientX,y:point.clientY,time:event.timeStamp}; axis='';
        }
        function move(event,point) {
            if (options.enabled && !options.enabled(event)) { cancel(); return; }
            if (!start || state.busy) return;
            if (!point) { cancel(); return; }
            const dx=point.clientX-start.x,dy=point.clientY-start.y;
            if (!axis && Math.max(Math.abs(dx),Math.abs(dy))>8) axis=Math.abs(dx)>Math.abs(dy)*1.2?'x':'y';
            if (axis!=='x') return;
            if (event.cancelable) event.preventDefault();
            state.x=Math.max(-surface.clientWidth*.65,Math.min(surface.clientWidth*.65,dx));
            if (reducedMotion()) return;
            if (!frame) frame=requestAnimationFrame(()=>{
                frame=0;
                surface.classList.add('month-swipe-active');
                surface.style.willChange='transform';
                surface.style.transform=`translate3d(${state.x}px,0,0)`;
            });
        }
        function end(event,point) {
            if (options.enabled && !options.enabled(event)) { cancel(); return; }
            if (!start || state.busy) return;
            const dx=point.clientX-start.x,dy=point.clientY-start.y;
            flush();
            const elapsed=event.timeStamp-start.time;
            const distance=Math.abs(dx);
            const flick=elapsed>0 && distance>=14 && distance/elapsed>=.5;
            const horizontal=axis!=='y' && distance>Math.abs(dy)*1.2 &&
                (options.quick ? distance>=36 || flick : distance>45);
            suppressClick=axis==='x' || horizontal;
            // A synthesized tap after dragging must not open a calendar day.
            if (suppressClick) {
                if (options.quick && clickTimer) clearTimeout(clickTimer);
                clickTimer=setTimeout(()=>{suppressClick=false;},400);
            }
            start=null; axis='';
            if (horizontal) slideMonth(surface,dx<0?1:-1,()=>change(dx<0?1:-1),options.quick);
            else if (surface.animate && state.x && !reducedMotion()) {
                state.busy=true;
                const finish=()=>{
                    if (state.finish!==finish) return;
                    state.finish=null;
                    state.animation.cancel(); state.animation=null; reset(surface,state); state.busy=false;
                };
                state.finish=finish;
                play(surface,state,[{transform:`translate3d(${state.x}px,0,0)`},{transform:'translate3d(0,0,0)'}],options.quick?120:160).finally(finish);
            } else reset(surface,state);
        }
        target.addEventListener('touchstart',event=>begin(event,event.touches.length===1 && event.touches[0]),{passive:true});
        target.addEventListener('touchmove',event=>move(event,event.touches.length===1 && event.touches[0]),{passive:false});
        target.addEventListener('touchend',event=>end(event,event.changedTouches[0]),{passive:true});
        if (options.quick) {
            // Capture only horizontal mouse drags so an ordinary day click still works.
            let pointer=null;
            target.addEventListener('pointerdown',event=>{
                if (event.pointerType!=='mouse' || event.button!==0) return;
                begin(event,event);
                if (start) pointer=event.pointerId;
            });
            target.addEventListener('pointermove',event=>{
                if (event.pointerId!==pointer) return;
                if (!(event.buttons&1)) { pointer=null; cancel(); return; }
                move(event,event);
                if (axis==='x' && !target.hasPointerCapture(pointer)) target.setPointerCapture(pointer);
            });
            target.addEventListener('pointerup',event=>{
                if (event.pointerId!==pointer) return;
                pointer=null;
                end(event,event);
            });
            target.addEventListener('pointercancel',event=>{
                if (event.pointerId===pointer) { pointer=null; cancel(); }
            });
        }
        target.addEventListener('touchcancel',cancel,{passive:true});
        target.addEventListener('click',event=>{
            if (options.enabled && !options.enabled(event)) return;
            if (suppressClick || state.busy) { event.preventDefault(); event.stopPropagation(); }
        },true);
    }
    window.ShiftUI={showView,rendered,tap,slideMonth,finishMonth,bindMonthSwipe};
})();

