// Read-only comparison. Always pass the requested team's overrides, never switch the active team.
(() => {
 'use strict';
 const $=id=>document.getElementById(id), groups=['A','B','C'], weekdays='일월화수목금토';
 const frame=$('group-frame'), weeks=$('group-weeks'), summary=$('group-summary');
 const dialog=$('group-day-dialog'), detailWeek=$('group-detail-week');
 const key=d=>toDateKey(d.getFullYear(),d.getMonth(),d.getDate());
 const date=k=>{const [y,m,d]=k.split('-').map(Number);return new Date(y,m-1,d)};
 const offset=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n);
 const sameMonth=(a,b)=>a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth();
 const t=text=>window.AppI18n?.t(text)||text;
 const language=()=>window.AppI18n?.language||'ko';
 const local=(ko,en,zh,ja)=>({ko,en,zh,ja})[language()];
 const team=g=>local(g+'조',g,g+'组',g+'組');
 const weekday=d=>local(weekdays[d.getDay()],['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getDay()],'日一二三四五六'[d.getDay()],'日月火水木金土'[d.getDay()]);
 const holiday=k=>document.body.dataset.prefHolidays!=='false'?t(HOLIDAYS[k]?.name||''):'';
 const showNotes=()=>document.body.dataset.prefMemos!=='false';
 function make(tag,cls='',text=''){
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text)node.textContent=text;
  return node;
 }
 let shiftCache;
 let selected='', renderedToday='', weekStart, roster, formatDay, noteDays;
 function changes(){
  const all={};
  for(const group of groups){
   const name='shift_overrides_'+group;
   try{all[group]=AccountDataCore.normalize({[name]:JSON.parse(localStorage.getItem(name)||'null')})[name]||{}}
   catch{all[group]={}}
  }
  return all;
 }
 function shift(d,g){
  const s=getActualShift(d,g,roster[g]);
  const type=s.type==='NO_OT'?s.origType:s.type.replace(/_NO_OT$/,'');
  const cacheKey=type+':'+s.type;
  if(shiftCache.has(cacheKey))return shiftCache.get(cacheKey);
  const short={
   DAY:local('주','D','白','日'), NIGHT:local('야','N','夜','夜'), OFF:local('휴','Off','休','休'),
   SPECIAL_DAY:local('주특','D+','白加','日特'), SPECIAL_NIGHT:local('야특','N+','夜加','夜特'),
   LEAVE:local('연차','AL','年假','有休'), HALF_PRE:local('반전','AM','前半','前半'), HALF_POST:local('반후','PM','後半','後半'),
   UNPAID_OFF:local('무휴','UL','无薪','無給'), UNPAID_HALF_PRE:local('무전','U1','无前','無前'), UNPAID_HALF_POST:local('무후','U2','无后','無後')
  };
  const name=({SPECIAL_DAY:'주간 특근',SPECIAL_NIGHT:'야간 특근',HALF_PRE:'반차 전',HALF_POST:'반차 후',
   UNPAID_OFF:'무급 휴무',UNPAID_HALF_PRE:'무반 전',UNPAID_HALF_POST:'무반 후'})[type]||s.name;
  const kind=({DAY:'day',NIGHT:'night',SPECIAL_DAY:'special-day',SPECIAL_NIGHT:'special-night',OFF:'off'})[type]||'leave';
  const noOT=s.type.endsWith('NO_OT');
  const label=t(name);
  const display={type:s.type,kind,short:short[type]||s.name,label,noOT,full:noOT?label+' · '+t('잔업X'):label};
  shiftCache.set(cacheKey,display);
  return display;
 }
 function badge(s){
  const span=make('span','group-shift '+s.kind+(s.noOT?' without-ot':''),s.short);
  span.setAttribute('aria-hidden','true');
  return span;
 }
 function summaryName(s){
  if(language()==='ko')return s.label;
  if(s.kind==='special-day'||s.kind==='special-night')return t(s.kind==='special-day'?'주특':'야특');
  return s.label.length>7?s.short:s.label;
 }
 function updateSummary(){
  const d=date(selected), mine=myGroupOn(d), h=holiday(selected), count=noteDays.get(selected);
  const title=make('span','group-summary-title',local(d.getDate()+'일 ('+weekday(d)+')',weekday(d)+' '+d.getDate(),d.getDate()+'日 周'+weekday(d),d.getDate()+'日 ('+weekday(d)+')'));
  const extra=h||(selected===renderedToday?t('오늘'):count?local('일정 '+count+'개',count+' events',count+'件事项','予定'+count+'件'):'');
  if(extra)title.append(make('small',h?'holiday':'',extra));
  const crew=make('span','group-summary-shifts');
  for(const group of groups){
   const s=shift(d,group);
   const item=make('span',group===mine?'my-group':'');
   const name=summaryName(s);
   if(name.length>2 || s.noOT)crew.classList.add('stack');
   item.append(make('b','',team(group)),make('strong',s.kind,name+(s.noOT?' −':'')));
   item.setAttribute('aria-label',t(group+'조')+' '+s.full);
   crew.append(item);
  }
  summary.replaceChildren(title,crew);
 }
 function mark(root){
  for(const cell of root.querySelectorAll('[data-date]')){
   const active=cell.dataset.date===selected;
   cell.classList.toggle('selected-date',active);
   const button=cell.querySelector('.group-date');
   if(button)button.setAttribute('aria-pressed',String(active));
  }
 }
 // Each date is one keyboard stop. The entire column is also tappable, including all three shifts.
 function makeWeek(first,detail=false){
  const dates=Array.from({length:7},(_,i)=>offset(first,i));
  const teams=dates.map(myGroupOn), sameTeam=teams.every(g=>g===teams[0]);
  const table=make('table','group-week');
  const header=table.createTHead().insertRow();
  const corner=make('th','group-column');corner.scope='col';header.append(corner);
  const body=table.createTBody();
  const rows=groups.map(g=>{
   const tr=body.insertRow();tr.dataset.group=g;
   if(sameTeam && g===teams[0])tr.className='my-group';
   const label=make('th','group-column',team(g));label.scope='row';
   tr.append(label);return tr;
  });
  for(const [i,d] of dates.entries()){
   const k=key(d), adjacent=!detail&&!sameMonth(d,currentCalDate), h=holiday(k);
   const hide=adjacent&&document.body.dataset.prefAdjacent==='false';
   const createCell=(tag)=>{
    const cell=make(tag);cell.dataset.date=k;
    if(adjacent)cell.classList.add('adjacent');
    if(k===renderedToday)cell.classList.add('today');
    return cell;
   };
   const th=createCell('th');th.scope='col';
   const button=make('button','group-date');button.type='button';
   if(HOLIDAYS[k] || !d.getDay())button.classList.add('sun');
   else if(d.getDay()===6)button.classList.add('sat');
   if(h)button.classList.add('holiday');
   if(noteDays.has(k))button.classList.add('has-note');
   if(k===renderedToday)button.setAttribute('aria-current','date');
   if(detail)button.append(make('span','group-weekday',weekday(d)));
   button.append(make('strong','',String(d.getDate())));
   const description=[formatDay.format(d),h];
   rows.forEach((tr,j)=>{
    const g=groups[j],s=shift(d,g),td=createCell('td');
    td.dataset.shift=s.type;
    if(!sameTeam && teams[i]===g)td.classList.add('my-day');
    if(!hide){
     td.append(badge(s));td.setAttribute('aria-label',s.full);
     description.push(t(g+'조')+' '+s.full);
    }
    tr.append(td);
   });
   button.setAttribute('aria-label',description.filter(Boolean).join(', '));
   th.append(button);header.append(th);
  }
  return table;
 }
 function dayEvents(){
  if(!showNotes())return [];
  let items={};
  try{items=JSON.parse(localStorage.getItem('shift_day_memo_items_v1')||'{}')||{}}catch{}
  return calendarMessages({memos:dayMemos,items,events:window.DayScheduler?.begin()||{}},selected)
   .concat(window.LinkedCalendarView?.forDay(selected)||[]);
 }
 function nextChange(d,g,s){
  const family=shift=>shift.kind==='leave'?shift.type:shift.kind.replace(/^special-/,'');
  for(let n=1;n<=31;n++){
   const next=offset(d,n), other=shift(next,g);
   if(family(s)===family(other))continue;
   const day=next.getDate(),month=next.getMonth()+1;
   const from=selected===renderedToday&&n===1?t('내일'):
    local((sameMonth(next,d)?'':month+'월 ')+day+'일',month+'/'+day,month+'月'+day+'日',month+'月'+day+'日');
   return local(from+'부터 ',from+' · ',from+'起 ',from+'から ')+summaryName(other);
  }
  return '';
 }
 function picture(s){
  const tone=s.kind.includes('night')?'night':s.kind.includes('day')?'day':'off';
  const tile=make('span','group-picture '+tone);
  tile.setAttribute('aria-hidden','true');
  tile.innerHTML=tone==='off'
   ?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 7h13v5a6.5 5 0 0 1-13 0Zm13 1h2a3 3 0 0 1 0 6h-2M2 20h19M5 4h10"/></svg>'
   :'<svg viewBox="0 0 24 24"><use href="./assets/app-icons.svg?v=native-133#'+(tone==='day'?'PayDay':'PayNight')+'"/></svg>';
  return tile;
 }
 function fillDay(rebuild=false){
  const d=date(selected),mine=myGroupOn(d);
  $('group-dialog-title').textContent=local('조별 근무표','Team schedules','各组班表','グループ勤務表');
  if(rebuild)detailWeek.replaceChildren(makeWeek(weekStart,true));
  mark(detailWeek);
  $('group-day-title').textContent=formatDay.format(d);
  $('group-day-caption').textContent=holiday(selected);
  const now=new Date();
  $('group-day-when').textContent=t(selected===renderedToday?'오늘':selected===key(offset(now,1))?'내일':selected===key(offset(now,-1))?'어제':'');
  $('group-day-rows').replaceChildren(...groups.map(group=>{
   const s=shift(d,group), row=make('div','group-detail-row'+(group===mine?' my-group':''));
   const main=make('strong','group-detail-shift');
   main.append(picture(s),make('span','',s.full));
   row.append(make('b','',team(group)),main,make('small','',nextChange(d,group,s)));
   return row;
  }));
  const host=$('group-day-events'),events=dayEvents();
  host.hidden=!events.length;
  host.replaceChildren(...events.map(event=>{
   const entry=make('div',event.scheduled?'scheduled':'', [event.time,event.text].filter(Boolean).join(' '));
   if(event.color)entry.style.setProperty('--event-tint',event.color);
   return entry;
  }));
 }
 function selectDay(d,rebuild=false){
  selected=key(d);
  if(!sameMonth(d,currentCalDate)){
   currentCalDate=new Date(d.getFullYear(),d.getMonth(),1);
   currentPayDate=new Date(currentCalDate);
   renderCalendar();
   return;
  }
  mark(weeks);updateSummary();
  if(dialog.open)fillDay(rebuild);
 }
 function render(){
  if(document.body.dataset.view!=='groups')return;
  const year=currentCalDate.getFullYear(),month=currentCalDate.getMonth();
  const start=new Date(year,month,1), count=new Date(year,month+1,0).getDate();
  const rows=Math.ceil((start.getDay()+count)/7);
  renderedToday=key(new Date());
  if(!selected||!sameMonth(date(selected),start)){
   selected=sameMonth(new Date(),start)?renderedToday:key(new Date(year,month,Math.min(count,selected?date(selected).getDate():new Date().getDate())));
  }
  roster=changes();
  shiftCache=new Map();
  formatDay=new Intl.DateTimeFormat(document.documentElement.lang||'ko',{month:'long',day:'numeric',weekday:'long'});
  // Reuse the personal projection, including ongoing, recurring and linked events.
  noteDays=new Map();
  if(showNotes())for(const notes of $('calendar-grid').querySelectorAll('.day-messages')){
   noteDays.set(notes.closest('[data-date]').dataset.date,Number(notes.dataset.total));
  }
  const title=$('group-month-title-text');
  title.replaceChildren(make('span','theme-year',year+'년'),make('span','theme-month',month+1+'월'));
  $('group-month-title').setAttribute('aria-label',year+'년 '+(month+1)+'월 조별 근무 연도와 월 선택');
  frame.querySelector('.group-weekdays').replaceChildren(...Array.from(weekdays,w=>make('span','group-weekday',w)));
  const fragment=document.createDocumentFragment();
  for(let week=0;week<rows;week++)fragment.append(makeWeek(offset(start,week*7-start.getDay())));
  weeks.dataset.rows=String(rows);
  weeks.replaceChildren(fragment);mark(weeks);updateSummary();
  if(dialog.open)fillDay(true);
 }
 function moveMonth(delta){
  const old=date(selected),year=old.getFullYear(),month=old.getMonth()+delta;
  selectDay(new Date(year,month,Math.min(old.getDate(),new Date(year,month+1,0).getDate())));
 }
 function pageMonth(delta){window.ShiftUI.slideMonth(weeks,delta,()=>moveMonth(delta),true)}
 function focusToday(){
  window.scrollTo({top:0,behavior:'instant'});
 }
 function today(){
  window.ShiftUI.finishMonth(weeks);
  const now=new Date();
  currentCalDate=new Date(now.getFullYear(),now.getMonth(),1);
  currentPayDate=new Date(currentCalDate);
  selected=key(now);renderCalendar();focusToday();
 }
 function moveWeek(delta){
  weekStart=offset(weekStart,delta*7);
  const target=offset(date(selected),delta*7);
  selectDay(target,true);
 }
 function onDateClick(event){
  const cell=event.target.closest('[data-date]');
  if(!cell)return;
  const restore=event.target.closest('button')===document.activeElement;
  const target=event.currentTarget;
  selectDay(date(cell.dataset.date));
  if(restore)target.querySelector('button[aria-pressed=true]')?.focus({preventScroll:true});
 }
 weeks.addEventListener('click',onDateClick);
 detailWeek.addEventListener('click',onDateClick);
 $('group-prev').onclick=()=>pageMonth(-1);
 $('group-next').onclick=()=>pageMonth(1);
 window.ShiftUI.bindMonthSwipe(frame,weeks,moveMonth,{quick:true,allowButtons:'.group-date'});
 window.ShiftUI.bindMonthSwipe($('group-detail-frame'),detailWeek,moveWeek,{quick:true,allowButtons:'.group-date'});
 frame.addEventListener('keydown',event=>{
  if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
  event.preventDefault();pageMonth(event.key==='ArrowLeft'?-1:1);frame.focus({preventScroll:true});
 });
 summary.onclick=()=>{
  weekStart=offset(date(selected),-3);
  fillDay(true);dialog.showModal();dialog.scrollTop=0;$('group-day-close').focus({preventScroll:true});
 };
 $('group-day-close').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{
  window.ShiftUI.finishMonth(detailWeek);
  $('group-day-events').replaceChildren();
  if(document.body.dataset.view==='groups')summary.focus({preventScroll:true});
 });
 $('group-open-calendar').onclick=()=>{
  dialog.addEventListener('close',()=>{
   switchView('calendar');
   requestAnimationFrame(()=>{
    const cell=$('calendar-grid').querySelector('.cal-day[data-date="'+selected+'"]');
    (cell?.querySelector('.day-meta[role=button]')||cell)?.focus({preventScroll:true});
    cell?.scrollIntoView({block:'nearest'});
   });
  },{once:true});
  dialog.close();
 };
 let lastLanguage=language();
 new MutationObserver(()=>{
  if(lastLanguage!==language()){lastLanguage=language();render()}
 }).observe(document.body,{attributes:true,attributeFilter:['data-ui-language']});
 for(const id of ['pref-adjacent','pref-holidays','pref-memos']){
  $(id).addEventListener('change',()=>queueMicrotask(render));
 }
 window.addEventListener('storage',e=>{
  if(window.AccountSync && e.key)return;
  if(!e.key||e.key==='shift_active_group'||e.key==='shift_salary_config_master')refreshAccountData();
  else if(e.key.startsWith('shift_overrides_')){loadOverrides();renderCalendar();syncFromCalendar()}
 });
 window.addEventListener('pageshow',checkScheduledGroup);
 window.addEventListener('focus',checkScheduledGroup);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkScheduledGroup()});
 window.setInterval(checkScheduledGroup,60000);
 function refreshDate(){
  const now=key(new Date());
  if(document.hidden)return;
  const calendarChanged=$('calendar-grid').dataset.today!==now;
  if(!calendarChanged&&now===renderedToday)return;
  if(selected===renderedToday && !dialog.open && sameMonth(new Date(),currentCalDate))selected=now;
  // The main calendar also drives the theme summary and active group grid.
  if(calendarChanged)renderCalendar();else render();
 }
 window.addEventListener('pageshow',refreshDate);
 document.addEventListener('visibilitychange',refreshDate);window.addEventListener('focus',refreshDate);
 function midnight(){const now=new Date(),next=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1);setTimeout(()=>{refreshDate();midnight()},next-now+100)}
 midnight();window.GroupSchedule={render,today,focusToday};
})();
