/* Shared meal ratings live directly on today's meal cards. */
(()=>{'use strict';
const root=document.getElementById('today-menu-cards');if(!root)return;
const names=['조식','중식','석식','야식'];
const voteLabels={up:'좋아요',down:'아쉬워요'};
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(Date.now()-3*3600000));
const node=(tag,cls,text)=>{const el=document.createElement(tag);el.className=cls;if(text!==undefined)el.textContent=text;return el;};
function heartGlyph(){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
 for(const [key,value] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.7','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(key,value);
 const path=document.createElementNS(ns,'path');
 path.setAttribute('d','M20.8 8.6c0 4.3-5.9 8.7-8.3 10.4a.9.9 0 0 1-1 0c-2.4-1.7-8.3-6.1-8.3-10.4a4.7 4.7 0 0 1 8.8-2.3 4.7 4.7 0 0 1 8.8 2.3Z');
 svg.append(path);return svg;
}
let state={date:today(),totals:null,mine:{},busy:false,error:''},lastRead=0;
function cards(){if(root.dataset.menuDate && root.dataset.menuDate!==today())return [];return [...root.querySelectorAll('.meal-card')].map(card=>({card,meal:card.dataset?.meal||card.querySelector('h2')?.textContent.trim()})).filter(x=>names.includes(x.meal));}
function paint(){for(const{card,meal}of cards()){
 let block=card.querySelector('.meal-rating');if(!block){block=node('section','meal-rating');block.setAttribute('aria-label',meal+' 식단 평가');const actions=node('div','meal-rating-actions');for(const v of Object.keys(voteLabels)){const b=node('button','meal-rating-button');b.type='button';b.dataset.vote=v;if(v==='up')b.append(heartGlyph());b.append(node('span','meal-rating-label'));b.onclick=()=>vote(meal,state.mine[meal]===v?null:v);actions.append(b);}block.append(actions,node('span','meal-rating-count'),node('p','meal-rating-status'));const retry=node('button','meal-rating-retry','평가 다시 불러오기');retry.type='button';retry.onclick=()=>request();block.append(retry);card.append(block);}
 const totals=state.totals?.[meal];for(const b of block.querySelectorAll('[data-vote]')){const v=b.dataset.vote,label=voteLabels[v];b.querySelector('.meal-rating-label').textContent=label+' '+(totals?totals[v]:'—');b.setAttribute('aria-label',meal+' '+label+(totals?' '+totals[v]+'표':''));b.setAttribute('aria-pressed',String(state.mine[meal]===v));b.disabled=state.busy||!totals;}
 block.querySelector('.meal-rating-count').textContent=totals?'총 '+(totals.up+totals.down)+'표':'';
 const status=block.querySelector('.meal-rating-status');status.setAttribute('role','status');status.textContent=state.error||(state.saving===meal?'저장 중…':state.busy&&!state.saving?'식단 평가를 불러오는 중…':state.mine[meal]?'평가를 저장했어요.':'');block.querySelector('.meal-rating-retry').hidden=!state.error;
}}
function resetVotes(){
 state={date:today(),totals:null,mine:{},busy:false,error:''};
 lastRead=0;
 weekCard.hidden=true;
 weekBody.replaceChildren();
}
async function request(body){
 const date=today();
 if(state.date!==date)resetVotes();
 if(state.busy)return;
 const current=state;
 const previous={mine:current.mine,totals:current.totals};
 current.busy=true;
 current.error='';
 if(body){
  // Reflect just this change immediately. Always reconcile with server totals.
  const {meal,vote}=body;
  const old=current.mine[meal];
  const counts={...current.totals[meal]};
  if(old==='up'||old==='down')counts[old]=Math.max(0,counts[old]-1);
  if(vote)counts[vote]++;
  current.totals={...current.totals,[meal]:counts};
  current.mine={...current.mine,[meal]:vote};
  current.saving=meal;
 }
 paint();
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12000);
 try{
  const r=await fetch('/api/meal-votes',{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',signal:controller.signal,
   ...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,date})}:{})});
  const data=await r.json().catch(()=>{throw Error('서버 연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.');});
  if(current!==state)return;
  if(!r.ok)throw Error(data.message||'식단 평가를 불러오지 못했어요.');
  if(date!==today()||data.date!==date)throw Error('식단 날짜가 바뀌었어요. 새로고침해 주세요.');
  if(!data.mine||!data.totals||!names.every(m=>Number.isSafeInteger(data.totals[m]?.up)&&Number.isSafeInteger(data.totals[m]?.down)&&data.totals[m].up>=0&&data.totals[m].down>=0))
   throw Error('식단 평가를 확인하지 못했어요. 다시 불러와 주세요.');
  current.totals=data.totals;
  current.mine=data.mine;
  lastRead=Date.now();
  renderWeekly(data.weekly);
 }catch(e){
  Object.assign(current,previous);
  current.error=e.name==='AbortError'?'식단 평가를 불러오는 데 시간이 걸려요. 다시 불러와 주세요.':e.message;
 }finally{
  clearTimeout(timeout);
  current.busy=false;
  current.saving=null;
  if(state===current)paint();
 }
}
const weekCard=node('details','meal-weekly');const weekSummary=node('summary','','지난주 식단 평가');weekCard.append(weekSummary);const weekBody=node('section','meal-weekly-body');weekCard.append(weekBody);document.querySelector('#view-menu .meal-date-card').after(weekCard);weekCard.hidden=true;
function renderWeekly(report){if(!report||!/^\d{4}-\d{2}-\d{2}$/.test(report.week)||!Array.isArray(report.mostLiked)||!Array.isArray(report.mostDisliked))return;weekCard.hidden=false;weekSummary.textContent='식단 평가 모아보기';weekBody.replaceChildren();weekBody.append(node('p','meal-rating-note','지난주 식단 평가 · '+report.start.slice(5).replace('-','.')+'~'+report.end.slice(5).replace('-','.')));const entries=[['up',report.mostLiked],['down',report.mostDisliked]];for(const[v,rows]of entries){const label=voteLabels[v];const section=node('section','meal-weekly-rank');const title=node('h3','',label+' 1위'+(rows.length>1?' · 공동 1위 '+rows.length+'개':''));if(v==='up')title.prepend(heartGlyph());section.append(title);if(!rows.length)section.append(node('p','','집계된 '+label+' 표가 없어요.'));for(const r of rows){const item=node('article','meal-weekly-item');item.append(node('strong','',r.date+' · '+r.meal),node('p','meal-weekly-menu',r.items?.length?r.items.join(' · '):'이날 식단 이름이 아직 저장되지 않았어요.'),node('p','meal-weekly-votes',voteLabels.up+' '+r.up+' · '+voteLabels.down+' '+r.down));section.append(item);}weekBody.append(section);}}
function vote(meal,vote){if(state.date!==today()){request();return;}request({meal,vote});}
function loadWhenVisible(){
 if(document.hidden||document.body.dataset.view!=='menu'||!cards().length)return;
 if(state.date!==today()||Date.now()-lastRead>=300000)request();
}
function attach(){if(!cards().length)return;paint();loadWhenVisible();}
new MutationObserver(attach).observe(root,{childList:true});
new MutationObserver(loadWhenVisible).observe(document.body,{attributes:true,attributeFilter:['data-view']});
document.addEventListener('visibilitychange',loadWhenVisible);
window.addEventListener('shift-account-changed',()=>{resetVotes();paint();loadWhenVisible();});
attach();
})();
