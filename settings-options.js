/* One accessible bottom sheet for settings choices, crew previews, and reversible reset. */
(()=>{'use strict';
 const dialog=document.createElement('dialog');dialog.id='settings-options';dialog.setAttribute('aria-labelledby','settings-options-title');
 dialog.innerHTML='<div class="settings-options-heading"><div><h2 id="settings-options-title" tabindex="-1"></h2></div></div><div id="settings-options-body"></div>';
 document.body.append(dialog);window.AppSheets.attach(dialog);
 // This close button supplements the shared drag handle on the crew dialog.
 dialog.querySelector('.settings-options-heading').insertAdjacentHTML('beforeend','<button class="gs-close" type="button" aria-label="닫기"><svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m10 3-5 5 5 5"/></svg></button>');
 dialog.querySelector('.gs-close').onclick=()=>dialog.close();
 const title=dialog.querySelector('h2'),body=dialog.querySelector('#settings-options-body');let trigger;
 function show(heading,launcher=document.activeElement){trigger=launcher;title.textContent=heading;body.replaceChildren();if(!dialog.open)dialog.showModal();window.AppSheets.fit();}
 function open(heading,options,selected,apply){
  delete dialog.dataset.sheetKind;
  show(heading);const group=document.createElement('div');group.setAttribute('role','radiogroup');group.setAttribute('aria-labelledby',title.id);
  for(const option of options){const label=document.createElement('label'),input=document.createElement('input'),text=document.createElement('span');label.className='settings-radio-row';input.type='radio';input.name='settings-choice';input.value=option.value;input.checked=option.value===selected;text.textContent=option.label;if(option.nativeLanguage){text.lang=option.nativeLanguage;text.setAttribute('data-no-i18n','');}input.onchange=()=>{apply(option.value);dialog.close();};label.append(input,text);group.append(label);}body.append(group);group.querySelector('input:checked')?.focus({preventScroll:true});window.AppI18n?.refresh();
 }
 function confirm(heading,message,apply){
  delete dialog.dataset.sheetKind;
  show(heading);const p=document.createElement('p'),button=document.createElement('button');p.textContent=message;p.className='settings-confirm-copy';button.textContent='초기화';button.className='settings-confirm-action';button.onclick=()=>{apply();dialog.close();};body.append(p,button);title.focus({preventScroll:true});window.AppI18n?.refresh();
 }

 const groups=['A','B','C'];
 const DOW=['일','월','화','수','목','금','토'];
 const LABELS={DAY:'주간',NIGHT:'야간',OFF:'휴무'},SHORT={DAY:'주',NIGHT:'야',OFF:'휴'};

 function groupSummary(group,start,history){
  const [year,month,day]=start.split('-').map(Number);
  // Preview exactly the history that setGroup will persist, including later reservations.
  const entryFor=offset=>{
   const date=new Date(year,month-1,day+offset,12);
   const crew=WorkGroups.at(history,group,date);
   return {dayNum:date.getDate(),month:date.getMonth()+1,dow:DOW[date.getDay()],crew,type:getBaseShift(date,crew).type};
  };
  const days=Array.from({length:7},(_,offset)=>entryFor(offset));
  const todayType=days[0].type;
  let remaining=0,next=days[0];
  while(remaining<10 && next.type===todayType) next=days[++remaining]??entryFor(remaining);
  const nextText=`${next.month}/${next.dayNum}(${next.dow}) ${LABELS[next.type]}`;
  return {
   days,todayType,range:`${days[0].month}/${days[0].dayNum} ~ ${days[6].month}/${days[6].dayNum}`,
   summary:next.type===todayType ? LABELS[todayType]+' 10일 이상' :
    `${LABELS[todayType]} ${remaining}일 남음 · ${nextText}${todayType==='OFF'?' 시작':''}`
  };
 }

 function openGroup(selected,apply,launcher){
  dialog.dataset.sheetKind='group';
  show('내 근무조',launcher);
  const active=groups.includes(selected)?selected:'';
  let history=WorkGroups.history(config.datedGroups,active);
  let start=WorkGroups.today(), choice='', editingInitial=false;
  const node=(tag,cls,text)=>{
   const el=document.createElement(tag);
   el.className=cls;
   if(text!==undefined)el.textContent=text;
   if(tag==='button')el.type='button';
   return el;
  };
  const dateCard=node('div','crew-card');
  const field=node('label','crew-date');
  field.htmlFor='group-effective-date';
  field.innerHTML='<img class="menu-row-art" src="./assets/menu-effective-date.svg" width="30" height="30" alt=""><strong>적용 시작일</strong>';
  const date=node('input','crew-input');
  date.type='date';date.required=true;date.min='1900-01-01';date.max='2100-12-31';date.value=start;date.id='group-effective-date';
  const note=node('p','gs-rhythm-sub');
  const repair=node('strong','','처음 근무조 수정');
  field.append(date);
  dateCard.append(field,repair,note);

  const card=node('div','crew-card');
  const heading=node('div','crew-line');
  const current=node('small','crew-current');
  heading.append(node('strong','',active?'변경할 근무조':'근무조 선택'),current);
  const seg=node('div','gs-seg');
  seg.setAttribute('role','tablist');seg.setAttribute('aria-label','근무조 미리보기');
  const week=node('div','crew-week');
  week.id='settings-options-crew-preview';week.setAttribute('role','tabpanel');
  const head=node('div','gs-rhythm-head');
  const label=node('strong',''),range=node('span','');
  head.append(label,range);
  const strip=node('div','gs-strip'),summary=node('p','gs-rhythm-sub');
  week.append(head,strip,summary);
  card.append(heading,seg,week);
  const cta=node('button','gs-cta');
  cta.dataset.action='confirm-group';
  const changes=node('div','crew-card');
  const foot=node('p','gs-foot');
  foot.setAttribute('role','status');
  if(active)body.append(dateCard);
  body.append(card,cta);
  if(active)body.append(changes);
  body.append(foot);

  function save(team,day){
   try{
    apply(team,day);
    if(team!==null){ dialog.close();return; }
    history=WorkGroups.change(history,active,day,null);
    choice='';
    renderHistory();
    render();
    focusTop();
   }catch{
    foot.textContent='저장하지 못했어요. 적용일과 저장 공간을 확인해 주세요.';
    foot.scrollIntoView({block:'nearest'});
   }
  }
  function focusTop(){
   dialog.scrollTop=0;
   title.focus({preventScroll:true});
  }
  function renderHistory(){
   const first=node('div','crew-line');
   first.append(node('span','','처음 근무조'),node('span','',history.initial+'조'));
   changes.replaceChildren(node('strong','','근무조 변경 내역'), first);
   const keys=Object.keys(history).filter(key=>key!=='initial').reverse();
   if(!keys.length)changes.append(node('p','gs-rhythm-sub','아직 변경한 내역이 없어요.'));
   for(const key of keys){
    const row=node('div','crew-line');
    const dateText=window.AppI18n?.calendarDate?.(key)||key;
    const localized=suffix=>(window.AppI18n?.t(key+suffix)||key+suffix).replace(key,dateText);
    const jump=node('button','crew-jump',dateText);
    if(key>WorkGroups.today())jump.append(node('small','crew-pending','예정'));
    jump.append(node('strong','',history[key]+'조'));
    jump.onclick=()=>{
     editingInitial=false;
     date.value=start=key;
     choice='';
     renderHistory();render();focusTop();
    };
    const undo=node('button','crew-undo','변경 취소');
    undo.setAttribute('aria-label',localized(' 변경 취소'));
    undo.onclick=()=>{
     if(window.confirm(localized(' 근무조 변경을 취소할까요? 다음 변경일 전까지 이전 근무조를 적용해요.')))save(null,key);
    };
    row.append(jump,undo);changes.append(row);
   }
   const toggle=node('label','crew-line crew-toggle','처음 근무조 수정');
   const check=node('input','');
   check.type='checkbox';check.setAttribute('role','switch');check.checked=editingInitial;
   check.onchange=()=>{
    editingInitial=check.checked;
    choice='';
    render();focusTop();
   };
   toggle.append(check);changes.append(toggle);
  }
  for(const group of groups){
   const btn=node('button','gs-seg-btn',group+'조');
   btn.id='settings-options-crew-'+group;btn.dataset.group=group;
   btn.setAttribute('role','tab');btn.setAttribute('aria-controls',week.id);
   btn.onclick=()=>{choice=group;render();};
   seg.append(btn);
  }
  seg.onkeydown=event=>{
   const index=groups.indexOf(event.target.dataset.group);
   const move={ArrowLeft:(index+2)%3,ArrowRight:(index+1)%3,Home:0,End:2}[event.key];
   if(move===undefined)return;
   event.preventDefault();choice=groups[move];render();
   seg.children[move].focus({preventScroll:true});
  };
  date.oninput=()=>{start=date.value;render();};

  function render(){
   const today=WorkGroups.today();
   const initial=editingInitial||!active;
   const valid=initial||date.validity.valid;
   const target=initial?'initial':valid?start:today;
   const original=initial?history.initial:WorkGroups.at(history,active,target);
   const preview=choice||original||'C';
   const draft=WorkGroups.change(history,active||preview,target,preview);
   const same=preview===original;
   field.hidden=editingInitial;
   repair.hidden=!editingInitial;
   note.textContent=editingInitial?'첫 변경일 전까지의 근무표와 예상 급여가 달라져요.':'이전 근무 기록과 급여는 그대로 유지돼요.';
   current.textContent=original?'현재 '+original+'조':'';
   for(const tab of seg.children){
    const on=tab.dataset.group===preview;
    tab.setAttribute('aria-selected',String(on));
    tab.tabIndex=on?0:-1;
   }
   week.setAttribute('aria-labelledby','settings-options-crew-'+preview);
   week.hidden=!valid;
   if(valid){
    let from=initial?today:start;
    const first=Object.keys(history).find(key=>key!=='initial');
    if(initial&&first){
     const prior=new Date(Date.parse(first)-7*86400000).toISOString().slice(0,10);
     if(prior<from)from=prior;
    }
    const info=groupSummary(preview,from,draft);
    label.textContent=preview+'조 · '+LABELS[info.todayType];
    range.textContent=info.range;
    summary.textContent=info.summary;
    strip.replaceChildren();
    for(const [i,d] of info.days.entries()){
     const col=node('div','gs-day');
     col.dataset.crew=d.crew;
     col.setAttribute('aria-label',`${d.month}월 ${d.dayNum}일 ${d.dow}요일 ${d.crew}조 ${LABELS[d.type]}`);
     if(i===0&&from===today)col.setAttribute('aria-current','date');
     const box=node('div','crew-day-box');
     box.append(node('span','gs-num',String(d.dayNum)),node('span','gs-lbl '+d.type.toLowerCase(),SHORT[d.type]));
     col.append(node('span','gs-dow',d.dow),box);
     col.dataset.day=d.dow;
     strip.append(col);
    }
   }
   cta.disabled=!valid;
   cta.classList.toggle('is-current',same);
   cta.textContent=!valid?'적용 시작일을 확인해 주세요':same?preview+'조 · 변경 없음':
    initial?preview+'조로 '+(active?'변경하기':'설정하기'):`${date.valueAsDate.getUTCMonth()+1}월 ${date.valueAsDate.getUTCDate()}일부터 ${preview}조로 변경`;
   cta.onclick=()=>{
    if(!valid)return;
    if(same){dialog.close();return;}
    if(active&&(initial||start<WorkGroups.today())&&!window.confirm('이전 근무조를 수정할까요? 해당 기간의 근무표와 연차, 예상 급여를 다시 계산해요.'))return;
    save(preview,target);
   };
   const next=Object.keys(history).find(key=>key!=='initial'&&(initial||key>start));
   foot.textContent=next?next+'부터 '+history[next]+'조로 바뀌는 내역은 유지돼요.':'각 조의 근무 기록과 메모는 그대로 보관해요.';
   window.AppSheets.fit();
   window.AppI18n?.refresh();
  }
  if(active)renderHistory();
  render();focusTop();
 }
 dialog.addEventListener('close',()=>trigger?.focus({preventScroll:true}));window.SettingsOptions={open,openGroup,confirm};
})();
