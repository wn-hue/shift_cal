/* Opt-in planning and sharing tools. All previews leave the original data untouched. */
(()=>{'use strict';const C=ShiftPlannerCore,$=id=>document.getElementById(id);let pending,latestAuth,liveBusy=false,liveAgain=false,liveTimer,shareGeneration=0;
function shiftAt(k,changes={}){const original=overrides;try{overrides={...original,...changes};for(const[k,v]of Object.entries(changes))if(v===null)delete overrides[k];return getActualShift(C.date(k),currentGroup);}finally{overrides=original;}}
function payChange(changes) {
 const ends = new Set(Object.keys(changes).map(day => C.period(day).end));
 let difference = 0;
 for (const end of ends) {
  const days = C.wageDays(config, C.period(end).start, end);
  const regular = overrides => C.datedPaymentDetails(days.map(day => ({...shiftAt(day.key, overrides), ...day})), config, end).payments;
  const before = regular(), after = regular(changes);
  difference += after.regular + after.bonus - before.regular - before.bonus;
 }
 return difference;
}
window.ShiftTools={payChange,shiftAt,pending:()=>pending&&({...pending}),discard:()=>{pending=undefined;},commit:()=>{if(!pending)return true;if(pending.date!==selectedDateStr)return false;const result=applyOverride(pending.type,{close:false});if(result)pending=undefined;return !!result;},canLeave:()=>window.DayEditorDesigns?DayEditorDesigns.flush():!pending||window.ShiftTools.commit()};
const applyButton=document.createElement('button');applyButton.type='button';applyButton.className='btn-save';applyButton.id='apply-preview';applyButton.textContent='닫기';$('work-panel').append(applyButton);
const options=[...document.querySelectorAll('#modal-override .opt-btn')];
for(const button of options){const match=button.getAttribute('onclick').match(/setDayOverride\((?:'([^']+)'|(null))\)/);button.dataset.override=match?.[1]||'';button.setAttribute('aria-pressed','false');const check=document.createElement('span');check.className='selection-check';check.setAttribute('aria-hidden','true');check.innerHTML='<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m4 8 3 3 5-6"/></svg>';button.append(check);}
function markSelection(type){const selected=type||shiftAt(selectedDateStr,{[selectedDateStr]:null}).type;for(const button of options)button.setAttribute('aria-pressed',String(button.classList.contains('reset')?type===null:button.dataset.override===selected));}
const applyOverride=setDayOverride;
setDayOverride=function(type){
 if(!selectedDateStr)return;
 const reason=validateDayOverride(selectedDateStr,type);
 if(reason){alert(reason);return;}
 pending={date:selectedDateStr,type};markSelection(type);
};
const openEditor=openOverrideModal;
openOverrideModal=function(...args){pending=undefined;openEditor(...args);markSelection(overrides[selectedDateStr]||null);};
const legacyOwner=localStorage.getItem('shift_account_owner_v1');
function allLinks(){try{return JSON.parse(localStorage.getItem('shift_live_links_v2')||'{}')}catch{return{}}}
function records(user=latestAuth){if(!user?.connected)return{};const all=allLinks(),owner=user.user.id;if(!all[owner]&&legacyOwner===owner){try{const old=JSON.parse(localStorage.getItem('shift_live_links')||'{}');if(Object.keys(old).length){all[owner]=old;localStorage.setItem('shift_live_links_v2',JSON.stringify(all));}}catch{}}return all[owner]||{};}
function saveLinks(value,user=latestAuth){if(!user?.connected)return;const all=allLinks();all[user.user.id]=value;localStorage.setItem('shift_live_links_v2',JSON.stringify(all));}
function snapshot(month=currentCalDate){
 const saved=currentCalDate;
 try{
  currentCalDate=month;
  const days=sharedMonthDays(),group=myGroupOn(days[0].key);
  const mixed=days.some(d=>myGroupOn(d.key)!==group);
  return {group,month:C.key(month).slice(0,7),days:days.map(d=>mixed?{type:d.shift.type,group:myGroupOn(d.key)}:{type:d.shift.type})};
 }finally{currentCalDate=saved;}
}
// Scope a live link to the assignments that the owner actually chose to share.
// A later reassignment must never start publishing another team's edits to that link.
function linkKey(s){
 const positions=s.days.map(day=>day.group||'').join('');
 return s.group+'/'+s.month+(positions?'/'+positions:'');
}
async function auth(){const r=await fetch('/api/account?action=status',{cache:'no-store'});latestAuth=await r.json().catch(()=>{throw Error('서버 연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.');});if(!latestAuth.connected)throw Error('Google이나 Apple 계정으로 로그인하면 쓸 수 있어요.');return latestAuth;}
async function request(method,id,payload,user){user=user||await auth();const r=await fetch('/api/live-schedule'+(id?'?id='+id:''),{method,headers:{'Content-Type':'application/json','X-Shift-CSRF':user.csrf},...(payload?{body:JSON.stringify(payload)}:{})});const data=await r.json().catch(()=>{throw Error('서버 연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.');});if(!r.ok){const error=Error(data.message||'공유하지 못했어요. 다시 시도해 주세요.');error.status=r.status;throw error;}return data;}
const share=$('modal-schedule-share').querySelector('.share-sheet')||$('modal-schedule-share').querySelector('.modal-content');const live=document.createElement('div');live.className='live-share-tools';live.innerHTML='<button type="button" class="share-row" id="create-live-link"><span aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2"/></svg></span><strong>링크로 보내기<small>근무 변경이 같은 링크에 반영돼요</small></strong><span aria-hidden="true">›</span></button><p>선택한 조·월의 근무만 공유합니다. 링크를 가진 사람은 볼 수 있으며 급여와 메모는 포함하지 않습니다.</p><input id="live-link-result" readonly aria-label="실시간 공유 링크" hidden><button type="button" id="stop-live-link">이 달 공유 끄기</button><p id="live-share-status" role="status"></p>';share.insertBefore(live,share.querySelector('.share-row'));
$('create-live-link').onclick=async()=>{const status=$('live-share-status'),button=$('create-live-link');button.disabled=true;const generation=shareGeneration;try{const s=snapshot(),user=await auth(),links=records(user),key=linkKey(s);let result;try{result=await request('POST',links[key],s,user);}catch(e){if(!links[key]||![403,404].includes(e.status))throw e;delete links[key];saveLinks(links,user);result=await request('POST',null,s,user);}links[key]=result.id;saveLinks(links,user);if(generation!==shareGeneration)return;const url=new URL('shared-schedule.html',location.href);url.hash='live='+result.id;$('live-link-result').value=url.href;$('live-link-result').hidden=false;try{if(navigator.share){await navigator.share({title:'근무 루틴 근무표',url:url.href});status.textContent='공유했습니다. 근무 변경이 같은 링크에 반영됩니다.';}else{await navigator.clipboard.writeText(url.href);status.textContent='링크를 복사했습니다. 근무 변경이 같은 링크에 반영됩니다.';}}catch{status.textContent='아래 링크를 복사해 보내 주세요.';}}catch(e){status.textContent=e.message;}finally{button.disabled=false;}};
$('stop-live-link').onclick=async()=>{
 const status=$('live-share-status');
 try{
  const s=snapshot(),user=await auth(),links=records(user);
  const keys=Object.keys(links).filter(key=>key.split('/')[1]===s.month);
  if(!keys.length){status.textContent='이 달은 공유 중이 아닙니다.';return;}
  if((keys.length!==1||keys[0]!==linkKey(s))&&!confirm(s.month+'에 공유한 이전 근무조의 링크까지 모두 끌까요?'))return;
  for(const key of keys){
   try{await request('DELETE',links[key],null,user);}catch(e){if(e.status!==404)throw e;}
   delete links[key];saveLinks(links,user);
  }
  $('live-link-result').hidden=true;$('live-link-result').value='';
  status.textContent='공유를 종료했습니다. 이전 링크는 사용할 수 없습니다.';
 }catch(e){status.textContent=e.message;}
};
async function publishActive(){
 if(liveBusy){liveAgain=true;return;}
 liveBusy=true;
 const generation=shareGeneration;
 try{
  const user=await auth(),links=records(user);
  let paused=false;
  for(const [key,id] of Object.entries(links)){
   if(generation!==shareGeneration)return;
   const month=key.split('/')[1];
   if(!/^20\d\d-(0[1-9]|1[0-2])$/.test(month))continue;
   const data=snapshot(C.date(month+'-01'));
   if(key!==linkKey(data)){paused=true;continue;}
   try{await request('POST',id,data,user);}
   catch(e){
    if([403,404].includes(e.status)){delete links[key];saveLinks(links,user);continue;}
    throw e;
   }
  }
  $('live-share-status').textContent=paused?'조가 바뀐 달의 이전 링크는 갱신하지 않아요. 새 근무표는 다시 공유해 주세요.':'공유 근무표를 최신 상태로 갱신했습니다.';
 }catch(e){$('live-share-status').textContent='공유 갱신 실패: '+e.message;}
 finally{liveBusy=false;if(liveAgain){liveAgain=false;liveTimer=setTimeout(publishActive,100);}}
}
function hasLinks(){return Object.values(allLinks()).some(x=>Object.keys(x||{}).length)||!!localStorage.getItem('shift_live_links');}
function queuePublish(){clearTimeout(liveTimer);if(hasLinks())liveTimer=setTimeout(publishActive,800);}
const save=saveOverrides;saveOverrides=function(){save();queuePublish();};window.addEventListener('focus',queuePublish);window.addEventListener('online',queuePublish);
window.addEventListener('shift-account-changed',()=>{++shareGeneration;latestAuth=null;$('live-link-result').hidden=true;$('live-link-result').value='';$('live-share-status').textContent='';clearTimeout(liveTimer);});
const openShare=openScheduleShare;openScheduleShare=function(...args){++shareGeneration;$('live-link-result').hidden=true;$('live-link-result').value='';$('live-share-status').textContent='';openShare(...args);};
const requestedView=new URLSearchParams(location.search).get('view');if(['leave','all','payroll'].includes(requestedView))switchView(requestedView,document.getElementById(requestedView==='leave'?'bnav-leave':requestedView==='all'?'bnav-all':'bnav-pay'));
})();
