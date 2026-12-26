/* Quick notes and the full schedule editor share one persistence path. */
(()=>{'use strict';
 const source=document.getElementById('modal-memo-input'),overlay=document.getElementById('modal-override');
 if(!source||!overlay)return;
 const tr=text=>window.AppI18n?.t(text)||text;
 const button=document.createElement('button');button.type='button';button.id='memo-compose-open';
 button.innerHTML='<span id="memo-compose-preview" data-no-i18n></span><span aria-hidden="true">›</span>';
 source.hidden=true;overlay.dataset.unifiedMemo='true';
 const list=document.createElement('div');list.id='memo-entry-list';source.after(list);
 const add=document.createElement('button');add.type='button';add.id='memo-compose-add';add.textContent='+ 새 메모';list.after(add);
 source.previousElementSibling?.setAttribute('for','memo-compose-open');
 const status=document.createElement('p');status.id='memo-compose-status';status.setAttribute('role','status');status.hidden=true;add.after(status);
 const context=document.createElement('p');context.id='memo-day-context';
 const heading=document.createElement('div');heading.className='memo-day-heading';const label=source.previousElementSibling;source.before(heading);heading.append(label,context);
 const dialog=document.createElement('dialog');dialog.id='memo-compose-dialog';dialog.setAttribute('aria-labelledby','memo-compose-title');
 const arrow='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5m-6 6 6-6 6 6"/></svg>';
 function composerBar(inputId,saveId,optionsId,deleteId){
  const bar=document.createElement('div');bar.className='memo-chat-bar';
  bar.innerHTML=`<button type="button" class="memo-chat-plus" id="${optionsId}" aria-label="일정 옵션">+</button><textarea id="${inputId}" rows="1" maxlength="16000" placeholder="메모 입력" aria-label="메모 내용"></textarea><button type="button" class="memo-chat-delete" id="${deleteId}" hidden>삭제</button><button type="button" class="memo-chat-save" id="${saveId}" aria-label="메모 저장"><span>${arrow}</span></button>`;
  const input=bar.querySelector('textarea');
  function grow(){input.style.height='auto';const max=parseFloat(getComputedStyle(input).maxHeight);input.style.height=Math.min(input.scrollHeight,max)+'px';}
  input.addEventListener('input',grow);return {bar,input,grow,save:bar.querySelector('.memo-chat-save'),remove:bar.querySelector('.memo-chat-delete'),options:bar.querySelector('.memo-chat-plus')};
 }
 dialog.innerHTML='<button type="button" id="memo-compose-dismiss" aria-label="메모 닫기"><span aria-hidden="true"></span></button><header class="memo-compose-header"><button type="button" id="memo-compose-back" aria-label="저장하고 돌아가기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button><h2 id="memo-compose-title">메모</h2><span class="memo-header-spacer" aria-hidden="true"></span></header><p id="memo-compose-date"></p>';
 const content=document.createElement('div');content.id='memo-compose-content';dialog.append(content);
 const full=composerBar('memo-compose-input','memo-compose-save','memo-compose-options','memo-compose-delete');
 const inline=composerBar('memo-inline-input','memo-inline-save','memo-inline-options','memo-inline-delete');
 const inlineArea=document.createElement('section');inlineArea.className='memo-inline-area';
 const inlineHistory=document.createElement('div');inlineHistory.className='memo-inline-history';inlineHistory.hidden=true;
 const inlineNew=document.createElement('button');inlineNew.type='button';inlineNew.className='memo-inline-new';inlineNew.hidden=true;inlineNew.textContent='새 메모';
 const inlineSettings=document.createElement('div');inlineSettings.id='memo-inline-settings';inlineSettings.hidden=true;
 const inlineExport=document.createElement('button');inlineExport.type='button';inlineExport.className='memo-inline-export';inlineExport.hidden=true;inlineExport.textContent='휴대폰 캘린더로 내보내기';inlineSettings.append(inlineExport);
 const inlineDock=document.createElement('div');inlineDock.className='memo-inline-dock';
 const inlineSchedule=document.createElement('button');inlineSchedule.type='button';inlineSchedule.className='memo-inline-schedule';inlineSchedule.hidden=true;inlineSchedule.textContent='일정으로 설정';
 const inlineError=document.createElement('p');inlineError.className='memo-inline-error';inlineError.hidden=true;inlineError.setAttribute('role','alert');
 inlineArea.append(inlineNew,inlineHistory,inlineSettings);overlay.querySelector('.design-memo-link').replaceWith(inlineArea);
 inlineDock.append(inlineError,inlineSchedule,inline.bar);overlay.querySelector('.editor-content').after(inlineDock);
 const description=document.createElement('textarea');description.id='memo-compose-details';description.maxLength=16000;description.rows=3;description.placeholder='내용을 더 적어 주세요 (선택)';
 const descriptionLabel=document.createElement('label');descriptionLabel.htmlFor=description.id;descriptionLabel.className='memo-field-label';descriptionLabel.textContent='내용';const bodySection=document.createElement('details');bodySection.id='memo-body-section';const bodySummary=document.createElement('summary');bodySummary.innerHTML='<span>내용 더 쓰기</span><span aria-hidden="true">＋</span>';bodySection.append(bodySummary,descriptionLabel,description);content.append(bodySection);
 const alarm=document.createElement('section');alarm.id='memo-alarm';alarm.innerHTML=`
 <label class="memo-alarm-toggle" for="memo-alarm-enabled"><span><strong>일정 설정</strong><small>날짜 · 시간 · 알림 · 반복</small></span><input id="memo-alarm-enabled" type="checkbox" role="switch"></label>
 <div id="memo-alarm-fields" hidden>
 <label class="memo-all-day-row" for="memo-alarm-all-day">하루 종일 <input id="memo-alarm-all-day" type="checkbox" role="switch"></label>
 <label for="memo-alarm-start">시작</label><input id="memo-alarm-start" type="datetime-local">
 <label for="memo-alarm-end">종료</label><input id="memo-alarm-end" type="datetime-local">
 <label for="memo-alarm-location">장소</label><input id="memo-alarm-location" maxlength="300" placeholder="장소 추가 (선택)">
 <label for="memo-alarm-reminder">알림</label><select id="memo-alarm-reminder"><option value="">알림 없음</option><option value="0">일정 시작할 때</option><option value="5">5분 전</option><option value="10">10분 전</option><option value="30">30분 전</option><option value="60">1시간 전</option><option value="1440">1일 전</option></select>
 <label for="memo-alarm-repeat">반복</label><select id="memo-alarm-repeat"><option value="">반복 안 함</option><option value="daily">매일</option><option value="weekly">매주</option><option value="monthly">매월</option><option value="yearly">매년</option></select>
 <div id="memo-repeat-until-row" hidden><label for="memo-alarm-until">반복 종료 (선택)</label><input id="memo-alarm-until" type="date"><p class="memo-alarm-help">비워두면 계속 반복해요. 반복 일정의 수정·삭제는 전체 반복에 적용돼요.</p></div>
 <div id="memo-checklist"><p class="memo-checklist-title">체크리스트 <small id="memo-checklist-count"></small></p><ul id="memo-checklist-items"></ul><div class="memo-checklist-add"><input id="memo-checklist-input" maxlength="120" placeholder="준비물이나 할 일 추가" aria-label="체크리스트 항목"><button type="button" id="memo-checklist-add">추가</button></div></div>
 <p class="memo-alarm-help">앱 화면이 열려 있을 때 알려드려요. 잠금 화면 알림은 저장 후 휴대폰 캘린더로 내보내 설정해 주세요.</p>
 </div><p id="memo-compose-error" role="alert" hidden></p>`;
 content.append(alarm);dialog.append(full.bar);document.body.append(dialog);
 for(const id of ['start','end','location','reminder','repeat']){const control=dialog.querySelector('#memo-alarm-'+id),label=control.previousElementSibling,row=document.createElement('div');row.className='memo-setting-row';label.before(row);row.append(label,control);}
 bodySection.addEventListener('toggle',()=>{bodySummary.querySelector('span').textContent=tr(description.value.trim()?'상세 내용':'내용 더 쓰기');scheduleFit();});
 const field=id=>alarm.querySelector('#memo-alarm-'+id),error=dialog.querySelector('#memo-compose-error');
 function alarmUI(){
  alarm.querySelector('#memo-alarm-fields').hidden=!field('enabled').checked;dialog.dataset.alarm=String(field('enabled').checked);dialog.querySelector('#memo-compose-title').textContent=tr(field('enabled').checked?'일정':'메모');
  const allDay=field('all-day').checked;field('reminder').querySelector('[value="0"]').textContent=allDay?'당일 오전 9시':'일정 시작할 때';
  for(const [id,time]of [['start','09:00'],['end','10:00']]){const control=field(id),value=control.value,type=allDay?'date':'datetime-local';if(control.type!==type){if(allDay)control.dataset.time=value.slice(11)||time;control.type=type;control.value=allDay?value.slice(0,10):value.slice(0,10)+'T'+(control.dataset.time||time);}}
  alarm.querySelector('#memo-repeat-until-row').hidden=!field('repeat').value;scheduleFit();
 }
 field('repeat').onchange=alarmUI;
 field('enabled').onchange=()=>{(dialog.open?input:inline.input).blur();alarmUI();refreshControls();};field('all-day').onchange=alarmUI;
 field('start').onchange=()=>{if(!field('end').value||field('end').value<=field('start').value)field('end').value=field('all-day').checked?field('start').value:oneHourAfter(field('start').value);};
 function oneHourAfter(value){const d=new Date(value);if(!Number.isFinite(d.getTime()))return value;d.setHours(d.getHours()+1);return DaySchedulerCore.stamp(d)+'T'+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');}
 function scheduleValue(){if(!field('enabled').checked)return null;const allDay=field('all-day').checked;return {start:field('start').value.slice(0,allDay?10:16)+(allDay?'T00:00':''),end:field('end').value.slice(0,allDay?10:16)+(allDay?'T00:00':''),allDay,location:field('location').value.trim(),reminder:field('reminder').value===''?null:Number(field('reminder').value),checklist:draftChecklist(),...(field('repeat').value?{repeat:{frequency:field('repeat').value,until:field('until').value||null}}:{})};}
 function loadSchedule(event,day){
  field('enabled').checked=!!event;
  field('start').type=field('end').type='datetime-local';
  field('start').value=event?.start||day+'T09:00';
  field('end').value=event?.end||oneHourAfter(field('start').value);
  field('start').dataset.time=event?.start.slice(11)||'09:00';
  field('end').dataset.time=event?.end?.slice(11)||'10:00';
  field('all-day').checked=event?.allDay||false;
  field('location').value=event?.location||'';
  field('reminder').value=event?.reminder==null?'':String(event.reminder);
  field('repeat').value=event?.repeat?.frequency||'';
  field('until').value=event?.repeat?.until||'';
  alarm.querySelector('#memo-checklist-input').value='';pendingItemId=null;
  checklist=(event?.checklist||[]).map(c=>({...c}));renderChecklist();
  alarmUI();
 }
 // Checklist items live on the schedule, like a to-do list inside the event.
 let checklist=[],pendingItemId;
 function draftChecklist(){
  // Save the last typed row even when the user goes straight to Save.
  const items=checklist.map(c=>({...c}));
  const text=alarm.querySelector('#memo-checklist-input').value.trim();
  if(text&&items.length<30)items.push({id:pendingItemId??=DaySchedulerCore.checklistId(),text,done:false});
  return items;
 }
 function renderChecklist(){
  const list=alarm.querySelector('#memo-checklist-items'),done=checklist.filter(c=>c.done).length;
  alarm.querySelector('#memo-checklist-count').textContent=checklist.length?done+'/'+checklist.length:'';
  list.replaceChildren(...checklist.map(item=>{
   const row=document.createElement('li');row.className='memo-checklist-item'+(item.done?' done':'');
   const box=document.createElement('input');box.type='checkbox';box.checked=item.done;box.setAttribute('aria-label',item.text);
   box.onchange=()=>{item.done=box.checked;renderChecklist();refreshControls();};
   const text=document.createElement('span');text.textContent=item.text;
   const remove=document.createElement('button');remove.type='button';remove.className='memo-checklist-remove';remove.textContent='×';remove.setAttribute('aria-label',tr('항목 삭제')+': '+item.text);
   remove.onclick=()=>{checklist=checklist.filter(c=>c!==item);renderChecklist();refreshControls();};
   row.append(box,text,remove);return row;
  }));
  alarm.querySelector('#memo-checklist-add').disabled=checklist.length>=30;
  alarm.querySelector('#memo-checklist-input').disabled=checklist.length>=30;
 }
 function addChecklistItem(){
  const control=alarm.querySelector('#memo-checklist-input'),text=control.value.trim();
  if(!text||checklist.length>=30)return;
  checklist.push({id:pendingItemId??DaySchedulerCore.checklistId(),text,done:false});pendingItemId=null;control.value='';renderChecklist();refreshControls();
 }
 alarm.querySelector('#memo-checklist-add').onclick=addChecklistItem;
 alarm.querySelector('#memo-checklist-input').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();addChecklistItem();}});

 // Typing "내일 오후 3시 치과" offers to turn the note into a schedule at that time.
 function quickChip(editor,isNew){
  const chip=document.createElement('button');chip.type='button';chip.className='memo-quick-suggest';chip.hidden=true;
  const calendar=document.createElementNS('http://www.w3.org/2000/svg','svg');
  calendar.setAttribute('class','memo-quick-icon');
  calendar.setAttribute('viewBox','0 0 24 24');
  calendar.setAttribute('aria-hidden','true');
  calendar.innerHTML='<path fill="currentColor" fill-rule="evenodd" d="M5 3h1V2a1 1 0 0 1 2 0v1h7V2a1 1 0 0 1 2 0v1h1a3 3 0 0 1 3 3v5a8 8 0 0 0-2-.5V9H4v9a1 1 0 0 0 1 1h5.6q.2 1.1.7 2H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3ZM6 11h2v2H6Zm4 0h2v2h-2Zm-4 4h2v2H6Z"/><circle fill="currentColor" cx="18" cy="18" r="5.5"/><path stroke="white" stroke-width="1.65" stroke-linecap="round" d="M18 15.5v5m-2.5-2.5h5"/>';
  let found=null,dismissed='';
  function update(){
   const line=editor.input.value.split('\n')[0];
   found=(!field('enabled').checked||isNew())&&line!==dismissed?DaySchedulerCore.quick(line,new Date()):null;
   chip.hidden=!found;if(!found)return;
   const day=new Date(found.start.slice(0,10)+'T12:00'),lang=document.documentElement.lang||'ko';
   const dateFormat=day.getFullYear()===new Date().getFullYear()
    ? {month:'short',day:'numeric',weekday:'short'} : {year:'numeric',month:'short',day:'numeric'};
   const when=new Intl.DateTimeFormat(lang,dateFormat).format(day)+(found.allDay?' · '+tr('하루 종일'):' '+new Intl.DateTimeFormat(lang,{hour:'numeric',minute:'2-digit'}).format(new Date(found.start)));
   chip.replaceChildren(calendar,Object.assign(document.createElement('span'),{className:'memo-quick-copy',textContent:when+' · '+found.title}),Object.assign(document.createElement('strong'),{textContent:tr('일정으로')}));
  }
  chip.onclick=()=>{
   if(!found)return;
   const lines=editor.input.value.split('\n');lines[0]=found.title;editor.input.value=lines.join('\n');dismissed=found.title;
   field('enabled').checked=true;field('all-day').checked=found.allDay;
   field('start').type=field('end').type=found.allDay?'date':'datetime-local';
   field('start').value=found.allDay?found.start.slice(0,10):found.start;field('end').value=found.allDay?found.end.slice(0,10):found.end;
   field('start').dataset.time=found.allDay?'09:00':found.start.slice(11);field('end').dataset.time=found.allDay?'10:00':found.end.slice(11);
   if(field('reminder').value==='')field('reminder').value=found.allDay?'0':'30';
   alarmUI();editor.grow();chip.hidden=true;refreshControls();
   if(editor===inline)setInlineOptions(true);else setFullOptions(true);
  };
  editor.input.addEventListener('input',update);field('enabled').addEventListener('change',update);
  editor.bar.before(chip);return update;
 }
 function fullText(){return [input.value,description.value].filter(value=>value.trim()).join('\n\n');}

 const input=full.input,viewport=window.visualViewport;
 // New events reuse the personal day editor and its validated, atomic save.
 const agendaImport=window.AgendaImport?.attach({
  dialog,inlineSettings,inlineInput:inline.input,full,description,field,readState,scheduleValue,loadSchedule,
  newEvent:()=>open(null,undefined,true),refreshControls,oneHourAfter,
  discard:()=>close(false,true,'calendar')
 });
 const savedList=document.createElement('button');savedList.type='button';savedList.id='memo-compose-list';savedList.textContent='메모 목록 보기';const contextBar=document.createElement('div');contextBar.className='memo-compose-context';dialog.querySelector('.memo-compose-header').after(contextBar);contextBar.append(dialog.querySelector('#memo-compose-date'),savedList);savedList.onclick=()=>cancel(true,'list');
 let date='',initial='',initialDraft='',entrySource=null,entryVersion='',rendered='',opener=null,closing=false,drag=null,offset=0,returnAnimation=null,entrance=null,suppressClickUntil=0,frame=0,restingHeight=0,restingWidth=0,finishClose=null,closeTimer=0;
 let inlineSource=null,inlineVersion='',inlineInitial='',inlineRendered='',latestSaved='';
 const reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
 // Keep the work editor mounted while the selected day's conversation is on top.
 const room=document.createElement('dialog');
 room.id='memo-day-chat';room.setAttribute('data-fullscreen-page','');
 room.setAttribute('aria-labelledby','chat-title');
 room.innerHTML=`<header><button type="button" id="chat-back" aria-label="뒤로 가기"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m15 5-7 7 7 7"/></svg></button><h2 id="chat-title">나의 메모</h2></header>
  <div id="chat-navigation">
   <div class="chat-day-row">
    <button type="button" id="chat-prev" aria-label="이전 날짜"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button>
    <button type="button" class="chat-date-control" aria-expanded="false" aria-controls="chat-month">
     <span id="chat-date" data-no-i18n></span><span id="chat-badge" class="chat-badge" aria-hidden="true" data-no-i18n></span><span id="chat-shift"></span>
     <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>
    </button>
    <button type="button" id="chat-next" aria-label="다음 날짜"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg></button>
   </div>
   <div id="chat-month" hidden>
    <div id="chat-grid" data-no-i18n></div>
    <div class="chat-month-footer"><span>메모가 있는 날</span><button type="button" id="chat-today">오늘</button></div>
   </div>
  </div>
  <dialog id="chat-draft" data-fullscreen-page aria-labelledby="chat-draft-title">
   <strong id="chat-draft-title">작성 중인 메모를 저장하고 이동할까요?</strong>
   <div><button type="button" id="chat-stay">계속 작성</button><button type="button" id="chat-move">저장 후 이동</button></div>
  </dialog>`;
 const roomHead=room.querySelector('header');
 const launcher=document.createElement('section');
 launcher.className='chat-launcher';
 launcher.innerHTML='<button type="button" id="chat-preview" hidden data-no-i18n></button><div><button type="button" aria-label="일정 추가" id="chat-plus">+</button><button type="button" id="chat-open"><span>메모 입력</span><i>'+arrow+'</i></button></div>';
 const prompt=launcher.querySelector('#chat-open'),preview=launcher.querySelector('#chat-preview');
 // Keep the mount point used by the holiday-work compensation control.
 const anchor=document.createElement('div');anchor.className='memo-inline-area';anchor.hidden=true;
 inlineArea.replaceWith(anchor);
 inlineDock.replaceWith(launcher);
 roomHead.append(inlineNew);
 room.append(inlineArea,inlineDock);
 document.body.append(room);
 // Keep the work sheet on its original day even while browsing another conversation.
 let flight,returnTo,roomDay,roomOrigin,exiting=false;
 const memoDay=()=>room.open && roomOrigin===selectedDateStr ? roomDay : selectedDateStr;
 const dayBar=room.querySelector('.chat-day-row'),toggle=room.querySelector('.chat-date-control');
 const monthPanel=room.querySelector('#chat-month'),grid=room.querySelector('#chat-grid');
 const draftDialog=room.querySelector('#chat-draft');
 const memoLocale=()=>({ko:'ko-KR',en:'en',zh:'zh-CN',ja:'ja'}[localStorage.getItem('shift_display_language')]||'ko-KR');
 const localDay=key=>new Date(key+'T12:00:00');
 const dayKey=DaySchedulerCore.stamp;
 const todayKey=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,10);
 let monthPage=null,pendingDay=null;
 function memoBadge(node,shift){
  const short={DAY:'주',NIGHT:'야',OFF:'휴',SPECIAL_DAY:'주특',SPECIAL_NIGHT:'야특',LEAVE:'연',HALF_PRE:'반전',HALF_POST:'반후',UNPAID_OFF:'무',UNPAID_HALF_PRE:'무전',UNPAID_HALF_POST:'무후'};
  node.dataset.shift=shift.type;
  node.textContent=tr(short[shift.type]||shift.label.slice(0,2));
 }
 function drawMonth(){
  const first=new Date(monthPage.getFullYear(),monthPage.getMonth(),1-monthPage.getDay(),12);
  const count=Math.ceil((monthPage.getDay()+new Date(monthPage.getFullYear(),monthPage.getMonth()+1,0).getDate())/7)*7;
  const today=todayKey(),state=readState();
  const weekdays=new Intl.DateTimeFormat(memoLocale(),{weekday:'narrow'});
  const full=new Intl.DateTimeFormat(memoLocale(),{dateStyle:'full'});
  const cells=document.createDocumentFragment();
  const date=new Date(first);
  for(let i=0;i<7;i++){
   const title=document.createElement('span');
   title.textContent=weekdays.format(date);cells.append(title);date.setDate(date.getDate()+1);
  }
  date.setTime(first.getTime());
  for(let i=0;i<count;i++,date.setDate(date.getDate()+1)){
   const key=dayKey(date),shift=DayEditorDesigns.memoShift(key);
   const marked=Object.keys(DayEntryCore.notes(state,key)).length>0||DayScheduler.onDate(state.events,key).length>0;
   const cell=document.createElement('button');cell.type='button';cell.dataset.day=key;
   cell.classList.toggle('outside',date.getMonth()!==monthPage.getMonth());
   cell.classList.toggle('marked',marked);
   cell.classList.toggle('holiday',!!HOLIDAYS[key]);
   cell.setAttribute('aria-pressed',String(key===roomDay));
   if(key===today)cell.setAttribute('aria-current','date');
   cell.setAttribute('aria-label',[full.format(date),shift.label,...(marked?[tr('메모가 있는 날')]:[])].join(', '));
   const number=document.createElement('span'),badge=document.createElement('span');
   number.textContent=date.getDate();badge.className='chat-badge';memoBadge(badge,shift);
   cell.append(number,badge);cells.append(cell);
  }
  grid.replaceChildren(cells);grid.scrollTop=0;
 }
 function renderChatDate(){
  const expanded=!!monthPage,shift=DayEditorDesigns.memoShift(roomDay);
  const format=expanded?{year:'numeric',month:'long'}:{month:'long',day:'numeric',weekday:'long'};
  const label=new Intl.DateTimeFormat(memoLocale(),format).format(monthPage||localDay(roomDay));
  toggle.setAttribute('aria-expanded',String(expanded));
  toggle.setAttribute('aria-label',expanded?label+', '+tr('달력 접기'):label+', '+shift.label+', '+tr('날짜 선택'));
  room.querySelector('#chat-prev').setAttribute('aria-label',tr(expanded?'이전 달':'이전 날짜'));
  room.querySelector('#chat-next').setAttribute('aria-label',tr(expanded?'다음 달':'다음 날짜'));
  room.querySelector('#chat-date').textContent=label;
  room.querySelector('#chat-shift').textContent=shift.label;
  memoBadge(room.querySelector('#chat-badge'),shift);
  monthPanel.hidden=!expanded;
  if(expanded)drawMonth();
 }
 function collapseMonth(){
  if(!monthPage)return;
  monthPage=null;renderChatDate();
 }
 function moveMemo(chosen){
  if(!room.open||exiting||roomOrigin!==selectedDateStr)return;
  roomDay=chosen;monthPage=null;renderChatDate();resetInline();
  toggle.focus({preventScroll:true});requestAnimationFrame(latest);
 }
 function chooseMemo(chosen){
  if(!room.open||exiting||roomOrigin!==selectedDateStr||draftDialog.open)return;
  if(chosen===roomDay){collapseMonth();toggle.focus({preventScroll:true});return;}
  const draft=inlineDraft();
  if(draft.text&&JSON.stringify(draft)!==inlineInitial){
   pendingDay=chosen;draftDialog.showModal();return;
  }
  moveMemo(chosen);
 }
 function continueWriting(){
  draftDialog.close();pendingDay=null;collapseMonth();inline.input.focus({preventScroll:true});
 }
 room.querySelector('#chat-stay').onclick=continueWriting;
 draftDialog.addEventListener('cancel',e=>{e.preventDefault();e.stopPropagation();continueWriting();});
 room.querySelector('#chat-move').onclick=()=>{
  const target=pendingDay;
  draftDialog.close();pendingDay=null;
  if(!target||roomOrigin!==selectedDateStr)return;
  collapseMonth();
  if(saveInline())moveMemo(target);
 };
 function stepMemo(delta){
  if(monthPage){
   monthPage.setMonth(monthPage.getMonth()+delta);renderChatDate();
  }else{
   const day=localDay(roomDay);day.setDate(day.getDate()+delta);chooseMemo(dayKey(day));
  }
 }
 toggle.onclick=()=>{
  if(monthPage){collapseMonth();return;}
  inline.input.blur();monthPage=localDay(roomDay);monthPage.setDate(1);renderChatDate();
 };
 room.querySelector('#chat-prev').onclick=()=>stepMemo(-1);
 room.querySelector('#chat-next').onclick=()=>stepMemo(1);
 room.querySelector('#chat-today').onclick=()=>chooseMemo(todayKey());
 grid.onclick=e=>{const key=e.target.closest('[data-day]')?.dataset.day;if(key)chooseMemo(key);};
 inlineDock.addEventListener('focusin',collapseMonth);
 inlineDock.addEventListener('click',collapseMonth);
 let pan=null,skipTap=false;
 dayBar.addEventListener('pointerdown',e=>{
  skipTap=false;pan=e.isPrimary&&e.button===0?{id:e.pointerId,x:e.clientX,y:e.clientY}:null;
  if(pan)e.target.setPointerCapture(e.pointerId);
 });
 dayBar.addEventListener('pointercancel',()=>{pan=null;});
 dayBar.addEventListener('pointerup',e=>{
  if(!pan||pan.id!==e.pointerId)return;
  const delta=e.clientX-pan.x,dy=e.clientY-pan.y;pan=null;
  if(Math.abs(delta)>Math.max(34,Math.abs(dy)*1.4)){skipTap=true;stepMemo(delta<0?1:-1);}
 });
 dayBar.addEventListener('click',e=>{if(skipTap&&e.detail){e.preventDefault();e.stopPropagation();}skipTap=false;},true);
 const roomFit=()=>{
  if(!room.open||exiting||(viewport&&Math.abs(viewport.scale-1)>.01))return;
  const v=viewport;
  room.style.setProperty('--room-height',(v?.height||innerHeight)+'px');
  room.style.setProperty('--room-top',(v?.offsetTop||0)+'px');
  room.style.setProperty('--room-left',(v?.offsetLeft||0)+'px');
  room.style.setProperty('--room-width',(v?.width||innerWidth)+'px');
 };
 const latest=()=>inlineArea.scrollTop=inlineArea.scrollHeight;
 function syncLauncher(){
  if(room.open&&roomDay!==roomOrigin)return;
  const rows=inlineHistory.querySelectorAll('.memo-inline-value');
  const value=rows[0]?.textContent||'';
  preview.hidden=!value;
  preview.textContent=(rows.length>1?'('+rows.length+') ':'')+value.replace(/\s+/g,' ');
  prompt.firstElementChild.textContent=inline.input.value.trim()||tr('메모 입력');
  prompt.firstElementChild.toggleAttribute('data-no-i18n',!!inline.input.value.trim());
 }
 function chatMotion(opening){
  flight?.cancel();
  if(reduced()||!room.animate)return null;
  const start={transform:'translate3d(0,44px,0) scale(.965)',opacity:0};
  const end={transform:'translate3d(0,0,0) scale(1)',opacity:1};
  flight=room.animate(opening?[start,end]:[end,start],{duration:opening?310:205,easing:opening?'cubic-bezier(.2,.76,.2,1)':'cubic-bezier(.4,0,.8,.3)',fill:'both'});
  return flight;
 }
 function scheduleMode(enabled){
  field('enabled').checked=enabled;
  alarmUI();
  setInlineOptions(enabled);
  if(enabled){inline.input.blur();requestAnimationFrame(latest);}
 }
 function openChat(asSchedule=false,target=prompt){
  if(!selectedDateStr||room.open||dialog.open)return;
  roomOrigin=roomDay=selectedDateStr;monthPage=null;
  returnTo=target;
  renderChatDate();
  overlay.dataset.memoComposing='true';
  document.body.classList.add('memo-composer-open');
  refresh();
  room.showModal();roomFit();inline.grow();latest();
  if(asSchedule)scheduleMode(true);
  else inline.input.focus({preventScroll:true});
  chatMotion(true);
  requestAnimationFrame(latest);
 }
 function hideRoom(){
  flight?.cancel();flight=null;
  const moved=roomDay!==roomOrigin;
  if(draftDialog.open)draftDialog.close();
  pendingDay=monthPage=null;room.close();exiting=false;
  if(moved)resetInline();
  document.body.classList.remove('memo-composer-open');
  delete overlay.dataset.memoComposing;
  syncLauncher();
  if(overlay.classList.contains('active'))(returnTo?.hidden?prompt:returnTo)?.focus({preventScroll:true});
  window.dispatchEvent(new Event('resize'));
 }
 function closeChat(){
  if(exiting||!room.open)return;
  if(roomOrigin!==selectedDateStr){hideRoom();return;}
  if(monthPage){collapseMonth();toggle.focus({preventScroll:true});return;}
  if(!saveInline())return;
  exiting=true;document.activeElement?.blur();
  const animation=chatMotion(false);
  if(animation)animation.finished.then(hideRoom,()=>{});else hideRoom();
 }
 launcher.querySelector('#chat-plus').onclick=e=>openChat(true,e.currentTarget);
 prompt.onclick=()=>openChat();
 preview.onclick=()=>openChat(false,preview);
 room.querySelector('#chat-back').onclick=closeChat;
 room.addEventListener('cancel',e=>{e.preventDefault();closeChat();});
 room.addEventListener('keydown',e=>{
  if(!draftDialog.open&&(e.ctrlKey||e.metaKey)&&e.key==='Enter'&&!e.isComposing){e.preventDefault();inline.save.click();}
 });
 room.addEventListener('click',e=>{
  if(!e.target.closest('button,input,textarea,select,label,summary')){
   for(const row of inlineHistory.children)row.querySelector('.chat-options')?.setAttribute('hidden','');
   if(room.contains(document.activeElement))document.activeElement.blur();
  }
 });
 let edge;
 room.addEventListener('touchstart',e=>{
  const t=e.touches[0];edge=!dayBar.contains(e.target)&&e.touches.length===1&&t.clientX<28?{x:t.clientX,y:t.clientY}:null;
 },{passive:true});
 room.addEventListener('touchend',e=>{
  const t=e.changedTouches[0];if(edge&&t.clientX-edge.x>68&&Math.abs(t.clientY-edge.y)<44)closeChat();edge=null;
 },{passive:true});
 const updateRoom=()=>{
  if(!room.open)return;
  const follow=inlineArea.scrollHeight-inlineArea.clientHeight-inlineArea.scrollTop<45;
  roomFit();if(follow)latest();
 };
 viewport?.addEventListener('resize',updateRoom);
 viewport?.addEventListener('scroll',roomFit);
 window.addEventListener('resize',updateRoom);
 window.addEventListener('shift-account-changed',()=>{if(room.open){hideRoom();resetInline();}});
 new MutationObserver(()=>{if(room.open&&(!overlay.classList.contains('active')||roomOrigin!==selectedDateStr))hideRoom();}).observe(overlay,{attributes:true,attributeFilter:['class']});
 function clearDrag(){returnAnimation?.cancel();returnAnimation=null;drag=null;offset=0;dialog.style.removeProperty('--compose-drag');}
 function settle(){const from=offset;clearDrag();if(from&&!reduced())returnAnimation=dialog.animate([{transform:`translateY(${from}px)`},{transform:'translateY(0)'}],{duration:160,easing:'ease-out'});}
 // Preserve original records for edit conflict checks; plan() clones before editing.
 const memoSnapshots=new Map();
 function stored(key){
  try{
   const raw=localStorage.getItem(key),saved=memoSnapshots.get(key);
   if(saved?.raw===raw)return saved.data;
   const data=JSON.parse(raw||'{}')||{};
   memoSnapshots.set(key,{raw,data});return data;
  }catch{return {};}
 }
 function readState(){return {memos:dayMemos,items:stored(DayMemosCore.key),events:stored(DaySchedulerCore.key)};}
 function readItems(){return DayEntryCore.notes(readState(),selectedDateStr);}
 function entryKey(source){return source?[source.date,source.eventId||source.memoId].join(':'):'';}
 function entries(state){
  const day=memoDay();
  if(!day)return [];
  const items=DayEntryCore.notes(state,day),linked=new Set();
  const result=DayScheduler.onDate(state.events,day).map(event=>{
   const memoId=event.memoId&&DayEntryCore.notes(state,event.date)[event.memoId]?event.memoId:null;
   if(memoId&&event.date===day)linked.add(memoId);
   return {source:{date:event.date,memoId,eventId:event.id},value:DayEntryCore.eventText(state,event),event};
  });
  for(const [memoId,value]of Object.entries(items))if(!linked.has(memoId))result.push({source:{date:day,memoId},value});
  const order=new Map(Object.keys(items).map((id,index)=>[id,index]));
  return result.sort((left,right)=>{
   const a=entryKey(left.source),b=entryKey(right.source);
   if(a===latestSaved)return b===latestSaved?0:-1;
   if(b===latestSaved)return 1;
   const position=entry=>entry.source.date===day ? order.get(entry.source.memoId) ?? -1 : -1;
   return position(right)-position(left) || (right.event?.start||day).localeCompare(left.event?.start||day) || a.localeCompare(b);
  });
 }
 function inlineDraft(){
  return {text:inline.input.value.trim(),date:inlineSource?.date||memoDay(),schedule:scheduleValue()};
 }
 function refreshControls(){
  inlineNew.hidden=!inlineSource;
  inline.remove.hidden=!inlineSource;
  full.remove.hidden=!entrySource;
  inline.input.placeholder=tr('메모 입력');
  if(!dialog.open){
   const draft=inlineDraft();
   inline.save.disabled=JSON.stringify(draft)===inlineInitial||(!draft.text&&!inlineSource);
   inlineSchedule.hidden=!draft.schedule||!inlineSettings.hidden;
  }
  full.save.disabled=!entrySource&&!fullText().trim();
  agendaImport?.refresh(!!inlineSource);
 }
 function setFullOptions(show){
  content.hidden=!show;full.options.setAttribute('aria-expanded',String(show));
 }
 full.options.setAttribute('aria-controls',content.id);
 full.options.onclick=()=>{input.blur();setFullOptions(content.hidden);scheduleFit();};
 function dismissKeyboard(area){
  area.addEventListener('click',event=>{
   if(!event.target.closest('input,textarea,select,label,button,summary,[contenteditable]')&&area.contains(document.activeElement)&&document.activeElement.matches('textarea'))document.activeElement.blur();
  });
 }
 dismissKeyboard(dialog);dismissKeyboard(overlay);
 for(const control of [input,description,inline.input,alarm])control.addEventListener('input',refreshControls);
 alarm.addEventListener('change',refreshControls);
 function setInlineOptions(show){
  inlineSettings.hidden=!show;
  inline.options.setAttribute('aria-expanded',String(show));
  inline.options.textContent=show?'×':'+';
  refreshControls();
  if(show)inlineSettings.scrollIntoView({block:field('enabled').checked?'end':'nearest',behavior:reduced()?'auto':'smooth'});
 }
 inline.options.setAttribute('aria-controls',inlineSettings.id);
 inline.options.onclick=()=>{
  if(inlineSource?.eventId){inline.input.blur();setInlineOptions(inlineSettings.hidden);}
  else scheduleMode(inlineSettings.hidden);
 };
 inlineSchedule.onclick=()=>setInlineOptions(true);
 const quickInline=quickChip(inline,()=>!inlineSource),quickFull=quickChip(full,()=>!entrySource);
 inlineExport.onclick=()=>{
  if(!inlineSource?.eventId)return;
  const {date,eventId:id}=inlineSource,event=readState().events[date]?.[id];
  if(event)DayScheduler.exportEvent({date,id,...event});
 };
 inline.save.onclick=()=>{
  const keyboard=inline.input===document.activeElement;
  if(saveInline()){setInlineOptions(false);if(keyboard)inline.input.focus({preventScroll:true});requestAnimationFrame(latest);}
 };
 inlineNew.onclick=()=>selectInline(null);
 function configureInline(entry){
  const state=readState();
  inlineSource=entry?.source||null;
  inlineVersion=DayEntryCore.signature(state,inlineSource);
  inline.input.value=entry?.value||'';
  if(!dialog.open){
   inlineExport.before(alarm);
   const event=inlineSource?.eventId?state.events[inlineSource.date]?.[inlineSource.eventId]:null;
   inlineExport.hidden=!event;
   loadSchedule(event,memoDay()||'');
   inlineInitial=JSON.stringify(inlineDraft());
  }
  inlineError.hidden=true;
  inline.grow();
  setInlineOptions(false);
  quickInline();
  refresh();
 }
 function resetInline(){latestSaved='';configureInline(null);}
 function selectInline(entry){
  const key=entryKey(entry?.source);
  if(key!==entryKey(inlineSource)){
   if(!saveInline())return;
   configureInline(entries(readState()).find(item=>entryKey(item.source)===key));
  }
  inline.input.focus({preventScroll:true});
 }
 function saveInline(){
  if(dialog.open||!selectedDateStr)return true;
  const draft=inlineDraft();
  if(JSON.stringify(draft)===inlineInitial||(!draft.text&&!inlineSource))return true;
  if(DayEntryCore.signature(readState(),inlineSource)!==inlineVersion){
   inlineError.textContent=tr('다른 곳에서 이 메모를 바꿨어요. 지금 쓴 내용을 복사한 뒤 메모를 다시 열어 주세요.');
   inlineError.hidden=false;
   return false;
  }
  if(!draft.text)draft.schedule=null;
  const saved=persist(inlineSource,draft,{stayPane:true});
  if(!saved)return false;
  latestSaved=entryKey(saved.source);
  // After a successful save the next draft must have its own ID and schedule.
  configureInline(null);
  if(saved.source&&room.open)requestAnimationFrame(latest);
  return true;
 }
 inline.remove.onclick=()=>deleteInline(inlineSource);
 full.remove.onclick=()=>{
  if(entrySource){if(deleteLatest(entrySource)){entrySource=null;entryVersion='';initialDraft=JSON.stringify({text:'',schedule:null});input.value='';description.value='';field('enabled').checked=false;alarmUI();full.grow();refreshControls();}}
 };
 function deleteInline(source){
  if(!deleteLatest(source))return;
  if(entryKey(source)===entryKey(inlineSource))configureInline(null);
  if(entryKey(source)===latestSaved)latestSaved='';
  refresh();
 }
 function deleteLatest(source){
  if(!source)return false;
  if(source.eventId&&readState().events[source.date]?.[source.eventId]?.repeat&&!confirm(tr('반복 일정과 메모를 모두 지울까요?')))return false;
  return persist(source,{text:'',date:memoDay(),schedule:null},{stayPane:true});
 }
 function refreshInline(state){
  const history=entries(state),selection=entryKey(inlineSource);
  const version=JSON.stringify([memoDay(),history,selection,document.documentElement.lang]);
  if(version===inlineRendered)return;
  inlineRendered=version;
  inlineHistory.replaceChildren();
  inlineHistory.hidden=!history.length;
  for(const entry of history){
   const row=document.createElement('div');row.className='memo-inline-row';
   const edit=document.createElement('button');edit.type='button';edit.className='memo-inline-edit';
   const selected=entryKey(entry.source)===selection;
   edit.setAttribute('aria-pressed',String(selected));
   const icon=document.createElement('span');icon.className='memo-inline-icon';icon.setAttribute('aria-hidden','true');
   icon.innerHTML=entry.event
    ?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="4" y="6" width="16" height="14" rx="3"/><path d="M8 4v4m8-4v4M4 10h16"/></svg>'
    :'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="4" y="5" width="16" height="14" rx="3"/><path d="M8 10h8m-8 4h6"/></svg>';
   const copy=document.createElement('span');copy.className='memo-inline-copy';
   const value=document.createElement('span');value.className='memo-inline-value';value.textContent=entry.value;value.dataset.noI18n='';copy.append(value);
   if(entry.event){
    const meta=document.createElement('small');
    meta.textContent=[entry.event.allDay?tr('하루 종일'):entry.event.start.slice(11,16),entry.event.reminder!=null&&tr('알림'),entry.event.repeat&&tr('반복')].filter(Boolean).join(' · ');
    copy.append(meta);
   }
   const indicator=document.createElement('span');indicator.className='memo-inline-indicator';indicator.setAttribute('aria-hidden','true');
   indicator.textContent=selected?'✎':'›';
   let swipe,suppressClickUntil=0;
   edit.append(icon,copy,indicator);
   const menu=document.createElement('div');menu.className='chat-options';menu.hidden=true;
   const change=document.createElement('button');change.type='button';change.textContent=tr('수정');
   const showActions=show=>{
    for(const other of inlineHistory.querySelectorAll('.chat-options'))other.hidden=true;
    menu.hidden=!show;
    if(show){inline.input.blur();menu.scrollIntoView({block:'nearest'});}
   };
   change.onclick=()=>{showActions(false);selectInline(entry);};
   edit.onclick=event=>{if(!event.detail||performance.now()>=suppressClickUntil)showActions(menu.hidden);};
   row.append(edit);
   const remove=document.createElement('button');remove.type='button';remove.className='memo-inline-row-delete';remove.textContent=tr('삭제');
   remove.onclick=()=>{if(entry.event?.repeat||confirm(tr('이 메모와 알림을 지울까요?')))deleteInline(entry.source);};
   menu.append(change,remove);row.append(menu);
   edit.addEventListener('pointerdown',event=>{if(event.isPrimary)swipe={x:event.clientX,y:event.clientY};});
   edit.addEventListener('pointerup',event=>{
    if(!swipe)return;
    const x=event.clientX-swipe.x,y=event.clientY-swipe.y;swipe=null;
    if(Math.abs(x)>45&&Math.abs(x)>Math.abs(y)*1.5){
     showActions(x<0);
     suppressClickUntil=performance.now()+350;
    }
   });
   edit.addEventListener('pointercancel',()=>{swipe=null;});
   inlineHistory.append(row);
  }
 }
 function refresh(){
  const state=readState(),items=DayEntryCore.notes(state,selectedDateStr),events=DayScheduler.onDate(state.events,selectedDateStr);
  refreshInline(state);
  syncLauncher();
  refreshControls();
  const version=JSON.stringify([selectedDateStr,items,events,document.documentElement.lang]);if(version===rendered)return;rendered=version;list.replaceChildren();
  let index=0;
  function row(source,value,event){
   const wrap=document.createElement('div');wrap.className='memo-entry-row';
   const edit=index++===0?button:document.createElement('button');edit.type='button';edit.className='memo-entry-open';
   if(edit!==button)edit.innerHTML='<span class="memo-entry-preview" data-no-i18n></span><span aria-hidden="true">›</span>';
   edit.querySelector('span').textContent=value||tr('새 메모');edit.dataset.empty=String(!value);edit.setAttribute('aria-label',tr(value?'메모 수정':'새 메모'));edit.onclick=()=>open(source);
   const group=document.createElement('div');group.className='memo-entry-main';group.append(edit);
   if(event){const meta=document.createElement('small');meta.className='memo-entry-alarm';meta.textContent=(event.reminder===null?'':'알림 · ')+(event.allDay?tr('하루 종일'):event.start.slice(5).replace('T',' '))+(event.reminder===null?' · '+tr('알림 없음'):event.reminder===0?' · '+tr(event.allDay?'오전 9시 알림':'시작 알림'):' · '+(event.allDay?'오전 9시 기준 · ':'')+(event.reminder===1440?tr('1일 전 알림'):event.reminder+tr('분 전 알림')));if(event.repeat)meta.textContent+=' · '+({daily:'매일',weekly:'매주',monthly:'매월',yearly:'매년'}[event.repeat.frequency]);group.append(meta);
    const exportButton=document.createElement('button');exportButton.type='button';exportButton.className='memo-entry-export';exportButton.textContent=tr('휴대폰 캘린더로 내보내기');exportButton.onclick=()=>DayScheduler.exportEvent(event);group.append(exportButton);
   }
   wrap.append(group);
   if(source){const remove=document.createElement('button');remove.type='button';remove.className='memo-entry-delete';remove.setAttribute('aria-label',tr('메모 삭제'));remove.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6m4-6v6"/></svg>';remove.onclick=()=>removeMemo(source);wrap.append(remove);}
   list.append(wrap);
  }
  for(const [id,value]of Object.entries(items)){const found=DayEntryCore.linked(state,selectedDateStr,id),event=found?{date:selectedDateStr,id:found[0],...found[1]}:null;row({date:selectedDateStr,memoId:id,eventId:event?.id},value,event);}
  for(const event of events){if(event.date===selectedDateStr&&event.memoId&&items[event.memoId])continue;row({date:event.date,memoId:event.memoId&&DayEntryCore.notes(state,event.date)[event.memoId]?event.memoId:null,eventId:event.id},DayEntryCore.eventText(state,event),event);}
  const empty=index===0;if(empty)row(null,'',null);add.hidden=empty;add.disabled=Object.keys(items).length>=50;
  if(selectedDateStr)context.textContent=new Intl.DateTimeFormat(document.documentElement.lang||'ko',{month:'long',day:'numeric',weekday:'long'}).format(new Date(selectedDateStr+'T12:00:00'));
 }
 function persist(source,draft,options={}){
  try{const state=readState(),newId=crypto.randomUUID(),next=DayEntryCore.plan(state,source,draft,newId);
   const bundle={shift_day_memos:next.memos,shift_day_memo_items_v1:next.items,shift_day_events:next.events};
   // DayEditorDesigns.save validates the entire bundle before the first write.
   if(!window.DayEditorDesigns.save(next.memos[selectedDateStr]||'',{keepOpen:true,bundle,...options})){error.textContent=document.getElementById('design-save-error')?.textContent||tr('저장하지 못했어요. 작성한 내용은 그대로 남아 있어요. 다시 시도해 주세요.');error.hidden=false;inlineError.textContent=error.textContent;inlineError.hidden=false;return false;}
   inlineError.hidden=true;
   for(const day of new Set([...Object.keys(state.memos),...Object.keys(next.memos)]))if(day!==selectedDateStr&&state.memos[day]!==next.memos[day])window.GoogleSync?.changed(day);
   status.textContent=tr('저장했어요');status.hidden=false;refresh();
   if(source?.eventId||draft.schedule)window.dispatchEvent(new Event('work:agenda-changed'));
   if(!draft.text.trim())return {source:null};
   const date=draft.schedule?.start.slice(0,10)||draft.date;
   const items=DayEntryCore.notes(next,date),memoId=Object.hasOwn(items,newId)?newId:source?.memoId;
   return {source:{date,memoId,eventId:DayEntryCore.linked(next,date,memoId)?.[0]}};
  }catch(e){if(dialog.open){error.textContent=e.message;error.hidden=false;}else{status.textContent=e.message;status.hidden=false;inlineError.textContent=e.message;inlineError.hidden=false;}return false;}
 }
 function removeMemo(source){
  const recurring=source.eventId&&readState().events[source.date]?.[source.eventId]?.repeat;if(!confirm(tr(recurring?'반복 일정과 메모를 모두 지울까요?':'이 메모와 알림을 지울까요?')))return;
  if(persist(source,{text:'',date:selectedDateStr,schedule:null}))(add.hidden?button:add).focus({preventScroll:true});
 }

 function fit(){
  frame=0;if(!dialog.open)return;if(viewport&&Math.abs(viewport.scale-1)>.01)return;
  const values={height:viewport?.height||innerHeight,width:viewport?.width||innerWidth,top:viewport?.offsetTop||0,left:viewport?.offsetLeft||0};
  // Once released, keep the sheet geometry fixed while the keyboard retracts.
  if(closing){if(finishClose&&(values.height>=restingHeight-80||Math.abs(values.width-restingWidth)>80))finishClose();return;}
  for(const [key,value]of Object.entries(values))dialog.style.setProperty('--compose-'+key,value+'px');
  dialog.dataset.compact=String(values.height<300);
  dialog.dataset.keyboard=String(restingHeight-values.height>120);
  if(finishClose&&(values.height>=restingHeight-80||Math.abs(values.width-restingWidth)>80))finishClose();
 }
 function scheduleFit(){if(!frame)frame=requestAnimationFrame(fit);}
 // Keep the underlying day sheet and body locked until the keyboard finishes retracting.
 function afterKeyboard(callback){
  if(restingHeight-(viewport?.height||innerHeight)<=120){callback();return;}
  finishClose=()=>{const finish=finishClose;if(!finish)return;finishClose=null;clearTimeout(closeTimer);callback();};
  closeTimer=setTimeout(()=>finishClose?.(),600);
 }

 function open(source,draftText,newSchedule=false){
  if(dialog.open||!selectedDateStr)return;
  if(source===undefined){const id=Object.keys(readItems())[0];source=id?{date:selectedDateStr,memoId:id,eventId:DayEntryCore.linked(readState(),selectedDateStr,id)?.[0]}:null;}
  savedList.hidden=!Object.keys(readItems()).length&&!DayScheduler.onDate(readState().events,selectedDateStr).length;status.hidden=true;error.hidden=true;clearDrag();closing=false;date=selectedDateStr;entrySource=source;
  const state=readState(),event=source?.eventId?state.events[source.date]?.[source.eventId]:null;
  entryVersion=DayEntryCore.signature(state,source);
  initial=source?.memoId?DayEntryCore.notes(state,source.date)[source.memoId]||'':event?DayEntryCore.eventText(state,{date:source.date,...event}):'';
  const split=initial.indexOf('\n\n');input.value=split<0?initial:initial.slice(0,split);description.value=split<0?'':initial.slice(split+2);bodySection.open=!!description.value;bodySummary.querySelector('span').textContent=tr(description.value.trim()?'상세 내용':'내용 더 쓰기');input.scrollTop=0;description.scrollTop=0;content.scrollTop=0;opener=document.activeElement;restingHeight=viewport?.height||innerHeight;restingWidth=viewport?.width||innerWidth;
  content.append(alarm);loadSchedule(event,date);if(newSchedule){field('enabled').checked=true;alarmUI();}initialDraft=JSON.stringify({text:fullText().trim(),schedule:scheduleValue()});quickFull();
  dialog.dataset.design=overlay.dataset.editorDesign;const css=getComputedStyle(overlay);for(const key of ['--ed-card','--ed-text','--ed-sub','--ed-blue','--ed-line'])dialog.style.setProperty(key,css.getPropertyValue(key));
  dialog.querySelector('#memo-compose-title').textContent=tr(event||newSchedule?'일정':'메모');input.placeholder=inline.input.placeholder=tr('메모 입력');setFullOptions(newSchedule||draftText!==undefined||!!event||!!description.value);if(draftText!==undefined)input.value=draftText;
  const locale={ko:'ko-KR',en:'en',zh:'zh-CN',ja:'ja'}[localStorage.getItem('shift_display_language')]||'ko-KR';
  dialog.querySelector('#memo-compose-date').textContent=new Intl.DateTimeFormat(locale,{month:'long',day:'numeric',weekday:'long'}).format(new Date((source?.date||date)+'T12:00:00'));
  if(newSchedule)agendaImport?.begin(date);
  overlay.dataset.memoComposing='true';document.body.classList.add('memo-composer-open');dialog.showModal();dialog.scrollTop=0;fit();
  if(!reduced())entrance=dialog.animate([{translate:'0 '+(Math.max(restingHeight,innerHeight)+24)+'px'},{translate:'0 0'}],{duration:360,easing:'cubic-bezier(.22,1,.36,1)'});
  full.grow();refreshControls();
  if(newSchedule&&agendaImport)dialog.querySelector('#memo-compose-back').focus({preventScroll:true});else input.focus({preventScroll:true});
  scheduleFit();return true;
 }

 function close(animated=false,restoreFocus=true,destination='list'){if(closing)return;closing=true;dialog.dataset.closing='true';
  // Remove the underlying memo preview before dismissal, so it cannot appear as a smaller popup.
  if(destination==='calendar')overlay.classList.remove('active');
  else if(destination==='work')DayEditorDesigns.showPane('work');
 const css=getComputedStyle(dialog);offset=(css.transform==='none'?0:new DOMMatrixReadOnly(css.transform).m42)+(parseFloat(css.translate.split(/\s+/)[1])||0);entrance?.cancel();entrance=null;returnAnimation?.cancel();returnAnimation=null;dialog.style.setProperty('--compose-drag',offset+'px');dialog.querySelectorAll('input,textarea,select').forEach(el=>el.blur());
  const finish=()=>{if(animated)suppressClickUntil=performance.now()+400;dialog.close();agendaImport?.finish();clearDrag();dialog.style.removeProperty('opacity');delete dialog.dataset.closing;closing=false;delete overlay.dataset.memoComposing;document.body.classList.remove('memo-composer-open');configureInline(null);if(destination==='calendar'){input.value='';description.value='';document.querySelector('.cal-day[data-date="'+date+'"] .day-num')?.focus({preventScroll:true});}else if(destination==='work'){input.value='';description.value='';const target=inline.options;(target?.getClientRects().length?target:overlay.querySelector('#design-back'))?.focus({preventScroll:true});}else if(restoreFocus&&overlay.classList.contains('active')&&opener?.isConnected)opener.focus({preventScroll:true});else if(restoreFocus&&overlay.classList.contains('active'))button.focus({preventScroll:true});window.dispatchEvent(new Event('resize'));};
  // Start the exit now; keyboard cleanup runs alongside it, never before it.
  // Keep the invisible modal's scroll lock until both operations finish.
  let animationDone=false,keyboardDone=false,finished=false;
  const complete=()=>{if(!finished&&animationDone&&keyboardDone){finished=true;finish();}};
  if(animated&&!reduced()){
   const distance=Math.max(restingHeight,innerHeight,(viewport?.height||0)+(viewport?.offsetTop||0),offset+1);
   returnAnimation=dialog.animate([{transform:`translateY(${offset}px)`,opacity:1},{transform:`translateY(${distance}px)`,opacity:0}],{duration:240,easing:'cubic-bezier(.2,.65,.3,1)',fill:'forwards'});
   returnAnimation.finished.then(()=>{animationDone=true;complete();},()=>{animationDone=true;complete();});
  }else{dialog.style.opacity='0';animationDone=true;}
  afterKeyboard(()=>{keyboardDone=true;complete();});
 }
 function cancel(animated=true,destination='work'){
  // An import is a draft. Back, escape and swipe must never commit it.
  if(agendaImport?.active){close(animated,true,destination);return true;}
  return save(destination,animated);
 }
 function save(destination='calendar',animated=true){
  if(closing||date!==selectedDateStr)return false;
  const value=fullText().trim(),schedule=scheduleValue(),unchanged=JSON.stringify({text:value,schedule})===initialDraft;
  // Closing an untouched/empty entry still commits any pending work change, without duplicating a memo.
  if(unchanged||(!value&&!entrySource&&!schedule)){
   if(!DayEditorDesigns.flush()){error.textContent=document.getElementById('design-save-error')?.textContent||tr('저장하지 못했어요. 작성한 내용은 그대로 남아 있어요. 다시 시도해 주세요.');error.hidden=false;settle();return false;}
   close(animated,true,destination);return true;
  }
  if(DayEntryCore.signature(readState(),entrySource)!==entryVersion){error.textContent=tr('다른 곳에서 이 메모를 바꿨어요. 지금 쓴 내용을 복사한 뒤 메모를 다시 열어 주세요.');error.hidden=false;settle();return false;}
  if(!value&&schedule){error.textContent=tr('일정 내용을 입력해 주세요.');error.hidden=false;settle();return false;}
  if(agendaImport?.active&&!agendaImport.canSave())return false;
  const saved=persist(entrySource,{text:value,date:entrySource?.date||date,schedule});
  if(saved){
   if(agendaImport?.imported)agendaImport.saved(saved.source);
   close(animated,true,destination);return true;
  }
  if(agendaImport?.active)error.scrollIntoView({block:'nearest'});
  settle();return false;
 }

 add.onclick=()=>open(null);dialog.querySelector('#memo-compose-back').onclick=()=>cancel();dialog.querySelector('#memo-compose-dismiss').onclick=()=>cancel(true,'calendar');dialog.querySelector('#memo-compose-save').onclick=()=>save();
 dialog.addEventListener('cancel',e=>{e.preventDefault();cancel();});
 dialog.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key==='Enter'&&!e.isComposing){e.preventDefault();save();}});
 // Pull from the header or blank content at its top. Fields retain text selection and native scrolling.
 function canDrag(target){
  if(closing||target.closest('input,textarea,select,summary,a,label,[contenteditable=true],button:not(#memo-compose-dismiss)'))return false;
  if(target.closest('#memo-compose-dismiss,.memo-compose-header,.memo-compose-context'))return true;
  for(let node=target;node&&dialog.contains(node);node=node.parentElement){if(node.scrollTop>1&&node.scrollHeight>node.clientHeight+1)return false;if(node===dialog)break;}
  return target===dialog||content.contains(target);
 }
 function startDrag(target,x,y,id,kind){
  if(!canDrag(target))return;
  const css=getComputedStyle(dialog),from=(css.transform==='none'?0:new DOMMatrixReadOnly(css.transform).m42)+(parseFloat(css.translate.split(/\s+/)[1])||0);
  entrance?.cancel();entrance=null;clearDrag();offset=from;dialog.style.setProperty('--compose-drag',from+'px');drag={id,kind,x,y,from,moved:false};
 }
 function moveDrag(x,y,event){
  const dx=x-drag.x,dy=y-drag.y;
  if(Math.abs(dx)>8||Math.abs(dy)>8)drag.moved=true;
  if(Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)*1.3||dy< -12){suppressClickUntil=performance.now()+400;settle();return;}
  if(dy>8&&dy>Math.abs(dx)*1.3){if(event.cancelable)event.preventDefault();offset=Math.max(0,drag.from+dy);if(!reduced())dialog.style.setProperty('--compose-drag',offset+'px');}
 }
 function endDrag(x,y,event){
  const dx=x-drag.x,dy=y-drag.y,moved=drag.moved;drag=null;
  if(moved){suppressClickUntil=performance.now()+400;if(event.cancelable)event.preventDefault();}
  if(dy>=72&&dy>Math.abs(dx)*1.3){suppressClickUntil=performance.now()+600;cancel(true,'calendar');}else settle();
 }
 dialog.addEventListener('pointerdown',e=>{
  if(!e.isPrimary){if(drag)settle();return;}if(e.button!==0)return;
  startDrag(e.target,e.clientX,e.clientY,e.pointerId,'pointer');
  if(drag&&e.pointerType==='mouse')try{e.target.setPointerCapture(e.pointerId);}catch{}
 });
 dialog.addEventListener('pointermove',e=>{if(drag?.kind==='pointer'&&e.pointerId===drag.id)moveDrag(e.clientX,e.clientY,e);});
 dialog.addEventListener('pointerup',e=>{if(drag?.kind==='pointer'&&e.pointerId===drag.id)endDrag(e.clientX,e.clientY,e);});
 dialog.addEventListener('pointercancel',()=>{if(drag?.kind==='pointer'){suppressClickUntil=performance.now()+400;settle();}});
 dialog.addEventListener('lostpointercapture',()=>{if(drag?.kind==='pointer')settle();});
 // iOS can cancel a pointer sequence when native scrolling begins. A non-passive
 // touchmove owns only downward pulls on blank space, without intercepting input gestures.
 dialog.addEventListener('touchstart',e=>{if(e.touches.length!==1){if(drag)settle();return;}const t=e.touches[0];startDrag(e.target,t.clientX,t.clientY,t.identifier,'touch');},{passive:true});
 dialog.addEventListener('touchmove',e=>{if(drag?.kind!=='touch')return;if(e.touches.length!==1){settle();return;}const t=e.touches[0];moveDrag(t.clientX,t.clientY,e);},{passive:false});
 dialog.addEventListener('touchend',e=>{if(drag?.kind!=='touch')return;const t=[...e.changedTouches].find(t=>t.identifier===drag.id);if(t)endDrag(t.clientX,t.clientY,e);},{passive:false});
 dialog.addEventListener('touchcancel',()=>{if(drag?.kind==='touch'){suppressClickUntil=performance.now()+400;settle();}},{passive:true});
 dialog.addEventListener('click',e=>{if(closing||performance.now()<suppressClickUntil){e.preventDefault();e.stopImmediatePropagation();}},true);
 // A fresh pointer gesture is intentional; only the previous gesture's delayed click is fenced.
 window.addEventListener('pointerdown',()=>{if(!closing)suppressClickUntil=0;},true);
 // Consume the delayed touch click even if the dialog has already gone away.
 window.addEventListener('click',e=>{if(e.isTrusted&&performance.now()<suppressClickUntil){e.preventDefault();e.stopImmediatePropagation();}},true);
 viewport?.addEventListener('resize',scheduleFit);viewport?.addEventListener('scroll',scheduleFit);window.addEventListener('resize',scheduleFit);window.addEventListener('orientationchange',scheduleFit);window.addEventListener('pageshow',scheduleFit);input.addEventListener('focus',scheduleFit);description.addEventListener('focus',scheduleFit);
 new MutationObserver(refresh).observe(overlay,{attributes:true,attributeFilter:['class','data-editor-tab','data-design-pane']});source.addEventListener('input',refresh);
 window.MemoComposer={chat:openChat,open,newEvent:()=>open(null,undefined,true),refresh,saveInline,resetInline,saveAndClose:destination=>agendaImport?.active?cancel(true,destination):save(destination),enter:source=>{if(saveInline()){DayEditorDesigns.showPane('memo');open(source);}},openEvent:event=>open(event?{date:event.date,eventId:event.id,memoId:event.memoId&&DayEntryCore.notes(readState(),event.date)[event.memoId]?event.memoId:null}:null)};document.getElementById('memo-tab').onclick=()=>MemoComposer.enter(null);resetInline();
})();
