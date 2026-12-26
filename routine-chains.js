// A chain is local to the current account and device. Times are epoch milliseconds, grouped by Korean date.
(function (root) {
    'use strict';
    const keyFor = owner => 'workroutine.chains.v1:' + (owner ? 'account:' + owner : 'guest');
    const day = now => new Date(now + 9 * 3600000).toISOString().slice(0, 10);
    const stamp = now => new Date(now + 9 * 3600000).toISOString().slice(5, 16).replace('T',' ').replace('-','/');
    const letter = i => 'ABCDEF'[i];
    const minute=60000;
    const validMinutes=n=>Number.isInteger(n)&&n>=1&&n<=1440;
    function valid(c) {
        return Array.isArray(c.steps)&&c.steps.length>=1&&c.steps.length<=6&&c.steps.every(v=>typeof v==='string'&&v.trim()&&v.length<=40)&&
            Array.isArray(c.gaps)&&c.gaps.length===c.steps.length-1&&c.gaps.every(validMinutes)&&
            Array.isArray(c.done)&&c.done.length<=c.steps.length&&c.done.every(Number.isFinite)&&
            (c.every==null ? c.steps.length>1 : validMinutes(c.every)&&c.every>c.gaps.reduce((a,b)=>a+b,0));
    }
    function status(c, now) {
        const index=c.done.length, finished=index===c.steps.length;
        const expired=!!c.end&&day(now)>c.end;
        const rounds=c.rounds||[], last=rounds.at(-1);
        let due=null;
        if(index&&!finished)due=c.done.at(-1)+c.gaps[index-1]*minute;
        else if(!index&&c.every&&!c.startNow&&last){
            // Retain the final interval when a late completion would rush the next round.
            due=Math.max(last[0]+c.every*minute,last.at(-1)+(c.gaps.at(-1)||0)*minute);
        }
        if(due!=null)due+=c.offset||0;
        const wait=due==null?0:Math.max(0,due-(c.paused??now));
        const beyond=due!=null&&!!c.end&&day(due)>c.end;
        const ready=!expired&&!finished&&c.paused==null&&!wait&&!beyond;
        const canUndo=c.paused==null&&(index>0||!!(c.every&&last));
        const alerts=expired||beyond||c.paused!=null||due==null?[]:
            (c.every&&c.again?[0,5,10]:[0]).map(n=>due+n*minute).filter(ms=>!c.end||day(ms)<=c.end);
        const consumed=alerts.filter(ms=>ms<=now).length;
        const alerted=c.alerted??(c.notified?1:0);
        return {index,expired,finished,due,wait,beyond,ready,canUndo,alerts,consumed,
            notify:consumed>alerted,nextAlert:alerts[Math.max(consumed,alerted)]};
    }
    function transition(c, action, now) {
        if(!valid(c))return null;
        const s=status(c,now);
        const next={...c,done:c.done.slice(),rounds:(c.rounds||[]).slice(),offset:0,paused:null,notified:false,alerted:0,startNow:false};
        function closeRound(){
            next.last=next.done.at(-1);
            next.rounds=next.rounds.filter(r=>r.at(-1)>=now-172800000);
            next.rounds.push(next.done);
            next.done=[];
        }
        if(action==='complete'&&s.ready){
            next.done.push(now);
            if(c.every&&next.done.length===c.steps.length)closeRound();
        }else if(action==='undo'&&s.canUndo){
            if(!next.done.length){
                next.done=next.rounds.pop().slice();
                next.last=next.rounds.at(-1)?.at(-1);
            }
            next.done.pop();
            next.alerted=status(next,now).consumed;
        }else if(action==='restart'&&s.finished&&!s.expired)closeRound();
        else if(action==='pause'&&!s.expired&&!s.finished&&c.paused==null)return {...c,paused:now};
        else if(action==='resume'&&c.paused!=null&&!s.expired){
            if(!s.index&&(s.due??0)<=now)return {...next,startNow:true};
            return {...c,paused:null,offset:(c.offset||0)+(s.index?Math.max(0,now-c.paused):0)};
        }else return null;
        return next;
    }
    function moveGuest(storage,owner) {
        const from=keyFor(null),to=keyFor(owner);
        if(!owner||storage.getItem('shift_account_owner_v1')!==owner)return;
        const source=storage.getItem(from);
        if(!source)return;
        const guest=JSON.parse(source),saved=JSON.parse(storage.getItem(to)||'[]');
        if(!Array.isArray(guest)||!Array.isArray(saved)||!guest.length||!guest.every(c=>c.id&&valid(c)))return;
        const ids=new Map(saved.map(c=>[c.id,c]));
        // Leave both versions intact on an ID conflict or failed storage write.
        if(guest.some(c=>ids.has(c.id)&&JSON.stringify(ids.get(c.id))!==JSON.stringify(c)))return;
        const merged=JSON.stringify(saved.concat(guest.filter(c=>!ids.has(c.id))));
        storage.setItem(to,merged);
        if(storage.getItem(to)===merged&&storage.getItem(from)===source)storage.removeItem(from);
    }
    if (typeof module==='object' && module.exports) {
        module.exports = {status,transition,day,keyFor,valid,moveGuest}; return;
    }
    const node=(tag,cls,text)=>{
        const n=document.createElement(tag);
        if(cls)n.className=cls;
        if(text!=null)n.textContent=text;
        return n;
    };
    const btn=(title,action,cls='rc-link')=>{
        const b=node('button',cls,title); b.type='button'; b.onclick=action; return b;
    };
    function connect({dialog,refresh,edit,report,clock=Date.now}) {
        const owner=()=>localStorage.getItem('shift_account_owner_v1');
        const key=()=>keyFor(owner());
        const read=()=>JSON.parse(localStorage.getItem(key())||'[]');
        const banner=node('aside','sr-reminder-banner rc-alert');
        banner.hidden=true; banner.setAttribute('role','alert');
        let timer;
        const safe=fn=>{try {return fn();}catch{report('이 브라우저에 저장할 수 없어요.');return false;}};
        function commit(original, updated, scope) {
            if(scope!==key()){report('계정이 바뀌었어요. 다시 열어 주세요.');return false;}
            const all=read(), ix=all.findIndex(c=>c.id===original?.id);
            if(original && (ix<0 || all[ix].rev!==original.rev)){
                refresh();report('다른 화면에서 바뀌었어요. 다시 확인해 주세요.');return false;
            }
            if(updated) {
                // A reminder can arrive while the editor is open. Preserve its receipt
                // if this is still the same step in the same round.
                if(original&&updated.done.length===original.done.length&&updated.last===original.last&&
                    status(updated,clock()).due===status(original,clock()).due){
                    updated.alerted=Math.max(updated.alerted||0,all[ix].alerted??(all[ix].notified?1:0));
                }
                updated.rev=crypto.randomUUID();
                if (!updated.notified) delete updated.notified;
                if(original)all[ix]=updated;else all.push(updated);
            } else if(ix>=0)all.splice(ix,1);
            localStorage.setItem(scope,JSON.stringify(all));
            if(banner.dataset.id===original?.id)banner.hidden=true;
            tick();return true;
        }
        function perform(c,action,scope) {
            safe(()=>{
                const changed=transition(c,action,clock());
                if(changed && commit(c,changed,scope))refresh();
            });
        }
        function tick() {
            clearTimeout(timer);
            if(document.hidden)return;
            safe(()=>{
                const now=clock(), scope=key(), all=read();
                let next=Infinity;
                const due=[];
                for(const c of all) {
                    const s=status(c,now);
                    if(s.expired||s.finished)continue;
                    if(c.every)next=Math.min(next,Date.parse(day(now)+'T00:00:00+09:00')+86400000);
                    if(c.end)next=Math.min(next,Date.parse(c.end+'T00:00:00+09:00')+86400000);
                    if(s.wait&&s.alerts.length)next=Math.min(next,s.due);
                    if(s.nextAlert!=null)next=Math.min(next,s.nextAlert);
                    if(s.notify){c.alerted=s.consumed;c.notified=true;due.push(c);}
                }
                if(next<Infinity)timer=setTimeout(()=>{tick();refresh();},Math.max(30,Math.min(2147483647,next-now+15)));
                if(!banner.hidden && !all.some(c=>c.id===banner.dataset.id && c.rev===banner.dataset.rev && status(c,now).ready))banner.hidden=true;
                if(!due.length)return;
                localStorage.setItem(scope,JSON.stringify(all));
                const c=due[0];
                banner.dataset.id=c.id;
                banner.dataset.rev=c.rev;
                banner.replaceChildren(node('strong','', '이어서 하기'),
                    node('span','sr-name',due.map(row=>row.steps[row.done.length]).join(' · ')),
                    btn('닫기',()=>banner.hidden=true));
                if(due.length===1)banner.append(btn('완료',()=>perform(c,'complete',scope),'rc-finish'));
                (dialog.open?dialog:document.body).append(banner);
                banner.hidden=false;
            });
        }
        function cards(host) {
            safe(()=>{
                const scope=key(), now=clock();
                const when=ms=>day(ms)===day(now)?stamp(ms).slice(-5):stamp(ms);
                for(const c of read()) {
                    const s=status(c,now), i=s.index;
                    const card=node('section','rc-card sr-card');
                    const head=node('div','rc-line');
                    const state=s.expired?'기간 종료':s.finished?'완료':c.paused?'일시 중지':c.steps.length>1?i+'/'+c.steps.length:'';
                    head.append(node('h2','',c.title||(c.steps.length===1?c.steps[0]:'이어서 하기')),node('span','rc-count',state),btn('편집',()=>edit(c.id)));
                    card.append(head);
                    if(c.every){
                        const count=(c.rounds||[]).filter(r=>day(r.at(-1))===day(now)).length;
                        const interval=c.every%60?c.every+'분마다':c.every/60+'시간마다';
                        card.append(node('small','',interval+' · 오늘 '+count+'번'+(c.last?' · 마지막 '+when(c.last):'')));
                    }
                    c.steps.forEach((name,j)=>{
                        const current=j===i&&!s.expired, active=current&&!c.paused&&!s.beyond;
                        const row=node('div','rc-line rc-step'+(active?' rc-current':''));
                        const detail=j<i?when(c.done[j])+' 완료':
                            current?(c.paused?'일시 중지':s.beyond?'종료일 이후':s.wait?when(s.due)+' 알림':'지금 할 일'):
                            s.expired?'':letter(j-1)+' 완료 '+c.gaps[j-1]+'분 뒤';
                        row.append(node('b','rc-dot'+(j<i?' rc-done':active?' rc-active':''),j<i?'✓':letter(j)),
                            node('span','rc-name',name),node('small','',detail));
                        card.append(row);
                    });
                    if(c.last&&!i&&!c.every)card.append(node('small','','지난 회차 완료 · '+stamp(c.last)));
                    if(!s.expired&&s.beyond)card.append(node('small','','종료일이 지나면 알림을 보내지 않아요.'));
                    const act=(title,op,cls)=>btn(title,()=>perform(c,op,scope),cls);
                    if(!s.expired){
                        if(s.finished)card.append(act('새 회차 시작','restart','rc-cta'));
                        else if(c.paused)card.append(act('이어서 진행','resume','rc-cta'));
                        else if(s.ready)card.append(act(c.steps[i]+' 완료','complete','rc-cta'));
                    }
                    const tools=node('div','rc-tools');
                    if(s.canUndo&&!s.expired&&!s.finished)tools.append(act('일시 중지','pause'));
                    if(s.canUndo)tools.append(act('마지막 완료 취소','undo'));
                    if(tools.childElementCount)card.append(tools);
                    if(s.nextAlert!=null)card.append(node('small','','웹을 열어 보고 있을 때 알려드려요.'));
                    host.append(card);
                }
            });
        }
        function editor(host,id,close) {
            const scope=key(), old=id?safe(()=>read().find(c=>c.id===id)):null;
            if(id&&!old){report('이 루틴을 찾을 수 없어요.');return;}
            const form=node('form','rc-editor');
            form.noValidate=true;
            const box=node('section','rc-card sr-card');
            const field=(name,label,value,placeholder='',type='text')=>{
                const f=node('input');
                f.setAttribute('aria-label',label);f.type=type;f.name=name;f.maxLength=40;
                f.placeholder=placeholder;f.value=value??'';return f;
            };
            const heading=node('div','rc-line');
            heading.append(node('h2','','어떤 순서로 할까요?'));
            const tip=node('p','rc-tip','하나를 마치면 정한 시간 뒤에 다음 할 일을 알려드려요.');
            form.append(heading,tip,box);
            const steps=[],gaps=[];
            const rounds=node('section','rc-card sr-card rc-rounds');
            const reminder=node('label','rc-line rc-reminder');
            const again=node('input');
            again.type='checkbox';again.name='again';again.checked=!!old?.again;
            const hint=node('small','','첫 할 일을 완료한 시각부터 세어 다시 알려드려요.');
            const copy=node('span','','완료할 때까지 다시 알림');
            copy.append(node('small','','5분 뒤와 10분 뒤에 한 번씩 더 알려드려요.'));
            reminder.append(copy,again);
            rounds.append(node('strong','','반복'));
            function interval(j,initial){
                const repeating=j==null;
                const presets=repeating?[0,10,30,60]:[5,10,30];
                const wrap=node('div',repeating?'rc-repeat':'rc-gap');
                wrap.setAttribute('role','group');
                const label=repeating?'반복 간격':letter(j)+' 완료 후 알림 간격';
                wrap.setAttribute('aria-label',label);
                if(!repeating)wrap.append(node('span','rc-after','완료 후'));
                let preset,enabled=false;
                const gap=field(repeating?'every':'gap'+(j+1),label+' 직접 입력 (분)','','직접');
                gap.inputMode='numeric';gap.autocomplete='off';
                const custom=node('label','rc-direct');
                custom.append(gap,node('span','','분'));
                function paint(){
                    buttons.forEach((button,k)=>button.setAttribute('aria-pressed',String(presets[k]===preset)));
                    custom.classList.toggle('selected',preset==null);
                    custom.classList.toggle('filled',!!gap.value);
                    custom.style.setProperty('--rc-width',(gap.value.length+.3)+'ch');
                    if(repeating){
                        if(!enabled&&preset!==0)again.checked=true;
                        enabled=preset!==0;
                        hint.hidden=reminder.hidden=!enabled;
                    }
                }
                function choose(n){
                    preset=presets.includes(n)?n:null;
                    gap.value=preset!=null?'':String(n);
                    paint();
                }
                const buttons=presets.map(n=>btn(n===0?'안 함':n===60?'1시간':n+'분',()=>{
                    choose(n);error.textContent='';
                },repeating?'rc-frequency':'rc-preset'));
                wrap.append(...buttons,custom);
                gap.onfocus=()=>gap.select();
                gap.oninput=()=>{preset=repeating&&!gap.value?0:null;paint();};
                choose(initial);
                (repeating?rounds:box).append(wrap);
                return {choose,field:gap,value:()=>preset??(/^[0-9]{1,4}$/.test(gap.value)?Number(gap.value):NaN)};
            }
            const every=interval(null,old?.every??0);
            again.checked=!!old?.again;
            rounds.append(hint,reminder);
            const footer=node('div','rc-line rc-more');
            const add=btn('할 일 추가',()=>{addStep();steps.at(-1).focus();});
            footer.append(node('small','','쓰지 않는 칸은 비워 두세요.'),add);
            function addStep(value='',gap=5){
                const i=steps.length;
                if(i>=6)return;
                if(i)gaps.push(interval(i-1,gap));
                const label=['첫','두','세','네','다섯','여섯'][i]+' 번째 할 일';
                const f=field('step'+i,label,value,label);
                if(i)steps[i-1].enterKeyHint='next';
                f.enterKeyHint='done';
                f.onkeydown=e=>{
                    if(steps[i+1]&&e.key==='Enter'&&!e.isComposing){e.preventDefault();steps[i+1].focus();}
                };
                const wrap=node('label','rc-task');
                wrap.append(node('span','rc-dot',letter(i)),f);
                box.append(wrap,footer);steps.push(f);
                add.hidden=steps.length===6;
            }
            (old?.steps||['','','']).forEach((value,i)=>addStep(value,old?.gaps[i-1]));
            const details=node('details','rc-options');
            const summary=node('summary','rc-line');
            const summaryText=node('small');
            summary.append(node('strong','','이름과 종료일'),summaryText);
            const title=field('title','루틴 이름',old?.title,'루틴 이름 (선택)');
            const end=field('end','종료일',old?.end,'','date');
            end.min=day(clock());
            const endWrap=node('label','rc-end');
            endWrap.append(node('span','','종료일 (선택)'),end);
            details.append(summary,title,endWrap);
            const update=()=>summaryText.textContent=[title.value.trim(),end.value].filter(Boolean).join(' · ')||'선택';
            title.oninput=end.onchange=update;update();
            if(!old){
                const examples=node('div','rc-examples');
                function fill(drops){
                    if(([title,...steps].some(f=>f.value.trim())||gaps.some(g=>g.value()!==5)||every.value()!==0)&&
                        !confirm('입력한 내용을 예시로 바꿀까요?'))return;
                    box.replaceChildren();steps.length=0;gaps.length=0;
                    title.value=drops?'안약 넣기':'아침 운동';
                    const names=drops?['첫 번째 안약','두 번째 안약']:['준비 운동','근력 운동','스트레칭'];
                    names.forEach((name,i)=>addStep(name,i===2?2:5));
                    every.choose(drops?60:0);again.checked=drops;
                    update();error.textContent='';
                }
                examples.append(btn('아침 운동',()=>fill(false),'rc-link rc-example'),
                    btn('안약 2개 · 1시간마다',()=>fill(true),'rc-link rc-example'));
                box.before(examples);
            }
            const error=node('div','rc-error');
            error.setAttribute('role','alert');
            form.addEventListener('input',()=>{error.textContent='';});
            const save=node('button','rc-cta',old?'변경 저장':'루틴 만들기');save.type='submit';
            form.append(rounds,details,error,save,node('small','rc-foot',old?'간격을 바꾸면 마지막 완료 시각부터 다시 계산해요.':'이 기기에 저장돼요. 웹을 보고 있을 때만 알려드려요.'));
            if(old)form.append(btn('루틴 삭제',()=>{if(confirm('루틴과 알림을 삭제할까요?')&&safe(()=>commit(old,null,scope)))close();},'rc-delete'));
            form.onsubmit=e=>{
                e.preventDefault();
                const fail=(msg,f)=>{error.textContent=msg;f.focus();};
                const durations=[],names=[];
                for(let i=0;i<steps.length;i++){
                    const name=steps[i].value.trim();
                    if(!name)continue;
                    if(names.length){
                        const gap=gaps[i-1];
                        if(!validMinutes(gap.value()))return fail('간격은 1~1,440분으로 입력해 주세요.',gap.field);
                        durations.push(gap.value());
                    }
                    names.push(name);
                }
                if(!names.length)return fail('할 일을 적어 주세요.',steps[0]);
                const frequency=every.value();
                if(frequency!==0&&!validMinutes(frequency))return fail('반복 간격은 1~1,440분으로 입력해 주세요.',every.field);
                if(frequency&&frequency<=durations.reduce((a,b)=>a+b,0))
                    return fail('반복 간격은 할 일 사이 시간을 모두 더한 것보다 길어야 해요.',every.field);
                if(!frequency&&names.length===1)return fail('할 일을 하나 더 적거나 반복을 골라 주세요.',every.field);
                if(!end.validity.valid || (end.value&&end.value<day(clock()))){details.open=true;return fail('종료일을 오늘이나 그 이후로 바꿔 주세요.',end);}
                const val={...(old||{id:crypto.randomUUID(),done:[],rounds:[],offset:0,paused:null}),
                    title:title.value.trim(),steps:names,gaps:durations,end:end.value,
                    every:frequency||null,again:!!frequency&&again.checked};
                if(old&&(names.length!==old.steps.length||!!frequency!==!!old.every)){
                    if((old.done.length||old.rounds?.length)&&!confirm('단계 수나 반복 여부가 바뀌면 완료 기록이 초기화돼요. 처음부터 시작할까요?'))return;
                    Object.assign(val,{done:[],rounds:[],paused:null,offset:0,last:null,startNow:false,notified:false,alerted:0});
                }
                if(old&&status(old,clock()).due!==status(val,clock()).due){val.notified=false;val.alerted=0;}
                if(!valid(val))return fail('할 일은 40자 이내로 적어 주세요.',steps[0]);
                if(safe(()=>commit(old,val,scope)))close();
            };
            host.append(form);
        }
        function reset(){banner.hidden=true;tick();refresh();}
        document.addEventListener('visibilitychange',tick);
        window.addEventListener('storage',e=>{if(!e.key||e.key===key()||e.key==='shift_account_owner_v1')reset();});
        // The sign-in event precedes account-sync's synchronous owner assignment.
        window.addEventListener('shift-account-changed',event=>{
            const guest=!owner(),incoming=event.detail?.owner;
            banner.hidden=true;
            queueMicrotask(()=>{
                if(guest&&incoming)safe(()=>moveGuest(localStorage,incoming));
                reset();
            });
        });
        tick();
        return {cards,editor,tick};
    }
    root.RoutineChains={connect,keyFor};
})(globalThis);
