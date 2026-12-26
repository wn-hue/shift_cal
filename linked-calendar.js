(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const panel=document.querySelector('[data-settings-panel=linked]');
  const calendars=new Map(), colors=['#2977ea','#008b89','#8954de','#de485b','#c67708','#5759c6'];
  let display=false, allDay=true, requested='', byDay=new Map(), timer, currentWorker, generation=0;
  panel.innerHTML='<section class="linked-block"><label><strong>일정 파일 보기</strong><input id="external-enabled" type="checkbox" role="switch"></label><p>휴대폰의 캘린더는 앱에서 연결할 수 있어요. 웹에서는 .ics 파일을 열어 근무표와 함께 봐요.</p></section><div id="linked-files" hidden><div class="linked-block"><strong>표시할 캘린더</strong><div id="external-rows"></div><label class="linked-file">＋ 일정 파일 열기<input id="external-file" type="file" accept=".ics,text/calendar"></label><p id="external-status" role="status"></p></div><section class="linked-block"><label><strong>종일 일정 보기</strong><input id="external-day" type="checkbox" role="switch" checked></label></section></div><p>일정은 이 탭에서만 보여요. 새로고침하면 다시 열어 주세요. 수정과 알림은 원래 캘린더에서 관리해요.</p><details class="linked-block"><summary>일정이 안 보이나요?</summary><p>Google이나 Mac 캘린더에서 내보낸 .ics 파일을 선택해 주세요. 압축 파일은 먼저 풀어 주세요. 원본이 바뀌면 같은 이름의 파일을 다시 열어 주세요.</p></details><button id="external-done" type="button">캘린더에서 확인</button>';
  const status=message=>{ $('external-status').textContent=message; };
  const node=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el;};
  const monthKey=()=>toDateKey(currentCalDate.getFullYear(),currentCalDate.getMonth(),1).slice(0,7);
  const note=document.createElement('section');
  note.id='external-list'; note.className='design-extra'; note.hidden=true;
  $('work-panel').append(note);
  function detail(day) {
    const entries=byDay.get(day)||[];
    note.replaceChildren();note.hidden=!entries.length;
    if(!entries.length)return;
    note.append(node('h3','외부 일정'));
    for(const event of entries){
      const item=node('details',''), title=node('summary',event.text);
      title.style.borderColor=event.color;
      item.append(title,node('p',[event.time,event.location,event.calendar].filter(Boolean).join(' · ')));
      note.append(item);
    }
    note.append(node('small','수정과 알림은 원래 캘린더에서 관리해 주세요.'));
  }
  function draw(){
    $('linked-files').hidden=!display;
    $('external-enabled').checked=display; $('external-day').checked=allDay;
    const rows=$('external-rows'); rows.replaceChildren();
    let count=0;
    for(const [name,source] of calendars){
      const line=node('div',''), label=node('label',''), check=node('input',''), select=node('select',''), remove=node('button','지우기');
      const title=source.title||name;
      check.type='checkbox';check.checked=source.enabled;
      if(source.enabled)count++;
      check.onchange=()=>{source.enabled=check.checked;refresh();};
      label.append(check,node('span',title));
      remove.type='button'; remove.setAttribute('aria-label',title+' 파일 닫기');
      remove.onclick=()=>{calendars.delete(name);refresh();};
      select.setAttribute('aria-label',title+' 색상');
      ['파랑','청록','보라','빨강','주황','남색'].forEach((text,i)=>select.add(new Option(text,i)));
      select.value=source.tint; select.style.color=colors[source.tint];
      select.onchange=()=>{source.tint=Number(select.value);refresh();};
      line.append(label,select,remove); rows.append(line);
    }
    $('linked-count').textContent=display?count+'개 표시':'꺼짐';
  }
  function stop(){
    generation++; clearTimeout(timer);
    if(currentWorker){currentWorker.cancel();currentWorker=null;}
  }
  function parse(text,month){
    return new Promise((resolve,reject)=>{
      const worker=new Worker('./linked-calendar-worker.js',{type:'module'});
      const timeout=setTimeout(()=>finish(null),8000);
      function finish(value){
        clearTimeout(timeout);worker.terminate();
        if(currentWorker?.worker===worker)currentWorker=null;
        if(value && !value.error)resolve(value);else reject(Error());
      }
      currentWorker={worker,cancel:()=>finish(null)};
      worker.onmessage=e=>finish(e.data);
      worker.onerror=()=>finish(null);
      worker.postMessage({text,month});
    });
  }
  async function project(month,token){
    const next=new Map(), seen=new Set();
    let error=false;
    for(const [name,source] of calendars){
      if(!source.enabled)continue;
      if(!source.cache.has(month)){
        try{
          const data=await parse(source.text,month);
          if(generation!==token)return;
          if(source.cache.size>=3) source.cache.delete(source.cache.keys().next().value);
          source.cache.set(month,data.entries);
        }catch{
          if(generation!==token)return;
          error=true;continue;
        }
      }
      for(const entry of source.cache.get(month)){
        if((!allDay && entry.allDay)||seen.has(entry.date+entry.id)) continue;
        seen.add(entry.date+entry.id);
        if(!next.has(entry.date))next.set(entry.date,[]);
        next.get(entry.date).push({...entry,calendar:source.title||name,color:colors[source.tint],scheduled:true});
      }
    }
    if(token!==generation||monthKey()!==month)return;
    for(const entries of next.values())entries.sort((a,b)=>b.allDay-a.allDay || a.start-b.start);
    byDay=next;
    status(error?'일부 일정을 읽지 못했어요. 파일을 확인해 주세요.':calendars.size?'이번 달에 '+seen.size+'개 표시':'');
    renderCalendar();detail(selectedDateStr);
  }
  function refresh(){
    stop();draw();byDay.clear();note.replaceChildren();note.hidden=true;status('');
    requested=monthKey();renderCalendar();
    if(display)project(requested,generation);
  }
  function monthChanged(month){
    if(!display || month===requested)return;
    stop();byDay.clear();requested=month;
    const token=generation;
    timer=setTimeout(()=>project(month,token),130);
  }
  $('external-enabled').onchange=e=>{display=e.target.checked;refresh();};
  $('external-day').onchange=e=>{allDay=e.target.checked;refresh();};
  $('external-file').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';if(!file)return;
    if(!/\.ics$/i.test(file.name)||file.size>4000000 || (calendars.size>=8&&!calendars.has(file.name))){
      status('4MB 이하의 .ics 파일을 최대 8개까지 열 수 있어요.');return;
    }
    stop();const token=generation;
    status('일정을 확인하고 있어요.');
    try{
      const text=await file.text(),month=monthKey(); if(token!==generation)return;
      const data=await parse(text,month);if(token!==generation)return;
      const prev=calendars.get(file.name);
      calendars.set(file.name,{text,title:data.title,enabled:true,tint:prev?.tint??(calendars.size%6),cache:new Map([[month,data.entries]])});
      refresh();
    }catch{ if(generation===token)status('파일을 읽지 못했어요. 캘린더에서 내보낸 .ics 파일인지 확인해 주세요.'); }
  };
  $('external-done').onclick=()=>{window.SettingsPage.toCalendar();};
  function clear(){
    if(display || calendars.size || currentWorker) {
      display=false;allDay=true;calendars.clear();refresh();
    }
  }
  window.addEventListener('shift-account-changed',clear);
  window.addEventListener('pagehide',clear);
  window.addEventListener('storage',e=>{if(!e.key || e.key==='shift_account_owner_v1')clear();});
  window.LinkedCalendarView={monthChanged,detail,forDay:day=>byDay.get(day)||[]};
  draw();
})();
