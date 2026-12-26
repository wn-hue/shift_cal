/* Search-first commute screen. Timetables stay available behind an explicit query or browse action. */
(()=>{'use strict';
 const data=window.ShiftBusRoutes,C=window.BusLocationCore,factories=window.BusFactoryLocations?.points||[];if(!data||!C)return;
 const KEY='shift_bus_favorites_v1';let favorites=[];try{const saved=JSON.parse(localStorage.getItem(KEY)||'[]');if(Array.isArray(saved))favorites=saved.filter(x=>data.routes.some(r=>r.id===x));}catch{}
 const SHIFT_KEY='shift_bus_my_shift_v1';let followShift=true;try{followShift=localStorage.getItem(SHIFT_KEY)!=='off';}catch{}
 let direction='in',period='day',factory='1',query='',onlyFavorites=false,submitted=false,showAll=false,routeSearch=false,activeDiscovery=null,mounted=null,resultsOpen=false,resultsActive=false,formScroll=0;
 try{const saved=localStorage.getItem('shift_bus_factory_v1');if(['1','2','4'].includes(saved))factory=saved;}catch{}
 const periods={in:[['day','주간 출근'],['night','야간 출근'],['shuttle','안산역 셔틀 · 출근 전용']],out:[['r1750','주간 퇴근 · 17:50'],['r2055','주간 퇴근 · 20:55'],['r0610','야간 퇴근 · 06:10'],['r0910','야간 퇴근 · 09:10']]};
 const el=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 const icon=(kind)=>{const n=el('span','bus-field-icon');n.setAttribute('aria-hidden','true');const paths={place:'<path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',factory:'<path d="M3 21V8l6 4V8l6 4V3h6v18H3Z"/><path d="M7 17h1m3 0h1m4 0h1"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',gps:'<circle cx="12" cy="12" r="6"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/>'};n.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+paths[kind]+'</svg>';return n;};
 function myShift(){try{const group=typeof currentGroup==='string'?currentGroup:localStorage.getItem('shift_active_group');const shift=typeof getActualShift==='function'?getActualShift(new Date(),group):null;return{group,shift};}catch{return{};}}
 function saveFollowShift(value){followShift=value;try{localStorage.setItem(SHIFT_KEY,value?'on':'off');}catch{}}
 function shiftPeriod(shift){if(!shift||shift.isOff||shift.isLeave||shift.isUnpaid)return null;const night=(shift.origType||shift.type).includes('NIGHT');return direction==='in'?(night?'night':'day'):night?(shift.hasOt===false?'r0610':'r0910'):(shift.hasOt===false?'r1750':'r2055');}
 function followDescription(){const mine=myShift();return !followShift?'탑승 시간을 직접 선택해요.':shiftPeriod(mine.shift)?mine.group+'조 · '+mine.shift.name+'에 맞춰 자동 설정':'오늘은 탑승 시간을 맞출 근무가 없어요.';}
 function syncShift(){const matched=shiftPeriod(myShift().shift);if(!matched)return false;period=matched;query='';submitted=false;showAll=false;routeSearch=false;return true;}
 function mount(root){
  const schedule=data.forDate();
  activeDiscovery?.cancel();const mine=myShift(),shiftKey=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul'}).format(new Date())+':'+mine.group+':'+mine.shift?.type+':'+mine.shift?.origType+':'+mine.shift?.hasOt;
  if(root.dataset.busShiftKey!==shiftKey){if(followShift)syncShift();root.dataset.busShiftKey=shiftKey;}
  if(mounted)window.AppMotion.cancel(mounted.results);if(!history.state?.shiftBusResults){resultsActive=false;resultsOpen=false;}root.replaceChildren();
  const top=el('div','bus-booking-heading');top.append(el('h2','','정류장 검색'));root.append(top);
  const tabs=el('div','bus-direction-tabs');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','이동 방향');for(const[k,text]of[['in','출근'],['out','퇴근']]){const b=el('button','',text);b.type='button';b.setAttribute('aria-pressed',String(direction===k));b.onclick=()=>{if(direction===k)return;direction=k;period=k==='in'?'day':'r1750';submitted=false;showAll=false;routeSearch=false;query='';onlyFavorites=false;if(followShift)syncShift();mount(root);};tabs.append(b);}root.append(tabs);
  const card=el('form','bus-booking-card');card.setAttribute('aria-label','통근버스 조회');
  const followRow=el('div','bus-follow-shift'),followCopy=el('div','bus-follow-copy'),followDetail=el('small','',followDescription());followCopy.append(el('strong','','내 근무'),followDetail);const follow=el('button','bus-shift-switch');follow.type='button';follow.setAttribute('role','switch');follow.setAttribute('aria-label','내 근무 자동 설정');follow.setAttribute('aria-checked',String(followShift));follow.onclick=()=>{const previous=period;saveFollowShift(!followShift);if(followShift)syncShift();if(previous!==period){mount(root);root.querySelector('.bus-shift-switch').focus({preventScroll:true});}else{follow.setAttribute('aria-checked',String(followShift));followDetail.textContent=followDescription();updateForm();draw();}};followDetail.id='bus-follow-description';follow.setAttribute('aria-describedby',followDetail.id);followRow.append(followCopy,follow);top.append(followRow);
  const locationRow=el('div','bus-booking-row bus-location-row'),locationButton=el('button','bus-location-open bus-search-open');locationButton.type='button';locationButton.setAttribute('aria-label','통합 검색 열기');const searchOpen=locationButton,locationCopy=el('span','bus-field-copy'),locationCaption=el('small','',direction==='in'?'출발':'도착'),locationValue=el('strong','','');locationCopy.append(locationCaption,locationValue);locationButton.append(icon('place'),locationCopy);locationRow.append(locationButton);
  const gps=el('button','bus-use-gps');gps.type='button';gps.setAttribute('aria-label','현재 위치로 찾기');gps.append(icon('gps'));locationRow.append(gps);
  // Both pickers use the same sheet gestures, keyboard focus and dismissal as the calendar.
  function choiceRow(id,caption,heading,kind,options,current,apply){
   const launch=el('button','bus-booking-row bus-select-row'),copy=el('span','bus-field-copy'),arrow=el('span','bus-field-chevron','›');
   launch.type='button';launch.id=id;launch.value=current;launch.setAttribute('aria-haspopup','dialog');
   copy.append(el('small','',caption),el('strong','',options.find(([key])=>key===current)?.[1]));
   arrow.setAttribute('aria-hidden','true');launch.append(icon(kind),copy,arrow);
   launch.onclick=()=>{
    const sheet=el('dialog','bus-choice-sheet'),header=el('header',''),back=el('button',''),title=el('h2','',heading),list=el('div','bus-choices');
    title.id='bus-choice-title';sheet.setAttribute('aria-labelledby',title.id);
    back.type='button';back.setAttribute('aria-label','뒤로가기');
    back.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
    back.onclick=()=>sheet.close();header.append(back,title);list.setAttribute('role','radiogroup');list.setAttribute('aria-labelledby',title.id);
    let picked=false;
    for(const [value,text] of options){
     const row=el('label','settings-radio-row'),radio=el('input','');
     radio.type='radio';radio.name='bus-selection';radio.value=value;radio.checked=value===current;
     // Clicking the current time is an explicit manual choice, even when it was auto-selected.
     radio.onclick=radio.onchange=()=>{
      if(picked||!radio.checked||!sheet.open||sheet.dataset.sheetClosing)return;
      picked=true;apply(value);sheet.close();
     };
     const label=kind==='factory'&&value==='1'?'본사 · 1공장':text;
     row.append(el('span','',label),radio);list.append(row);
    }
    sheet.append(header,list);document.body.append(sheet);window.AppSheets.attach(sheet);
    sheet.addEventListener('close',()=>{sheet.remove();root.querySelector('#'+id)?.focus({preventScroll:true});},{once:true});
    sheet.showModal();list.querySelector(':checked')?.focus({preventScroll:true});window.AppI18n?.refresh();
   };
   return launch;
  }
  const plantLabel=choiceRow('bus-factory',direction==='in'?'도착':'출발',direction==='in'?'도착 공장':'출발 공장','factory',
   ['1','2','4'].map(value=>[value,factories.find(p=>p.id===value)?.name||value+'공장']),factory,value=>{
    if(value===factory)return;
    factory=value;submitted=false;showAll=false;try{localStorage.setItem('shift_bus_factory_v1',factory);}catch{}mount(root);
   });
  const timeLabel=choiceRow('bus-period','탑승 시간','탑승 시간','clock',periods[direction],period,value=>{
   period=value;saveFollowShift(false);submitted=false;showAll=false;if(period==='shuttle')routeSearch=false;if(!routeSearch)query='';mount(root);
  });
  if(direction==='in')card.append(locationRow,plantLabel);else card.append(plantLabel,locationRow);card.append(timeLabel);
  const shuttleHint=el('p','bus-shuttle-hint','안산역에서 공장으로 출발하는 출근 전용 셔틀이에요.');card.append(shuttleHint);
  const status=el('p','bus-booking-status');status.setAttribute('role','status');card.append(status);const find=el('button','bus-query-button','버스 찾기');find.type='submit';card.append(find);root.append(card);
  const browse=el('button','bus-browse-all'),browseMarker=el('span','bus-browse-marker','▶'),browseLabel=el('span','','전체 노선 보기');browseMarker.setAttribute('aria-hidden','true');browse.append(browseMarker,browseLabel);browse.type='button';browse.setAttribute('aria-expanded',String(showAll));browse.setAttribute('aria-controls','bus-route-results');browse.onclick=()=>{showAll=!showAll;submitted=false;routeSearch=false;query='';onlyFavorites=false;mount(root);if(showAll){history.pushState({...history.state,shiftCommute:true,shiftBusSearch:false,shiftBusResults:true},'',location.href);mounted.sync();}};
  const results=el('section','bus-search-results');results.setAttribute('aria-label','조회 결과');const toolbar=el('div','bus-result-toolbar'),dateLabel=el('span','bus-result-date',new Intl.DateTimeFormat(document.documentElement.lang||'ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',weekday:'short'}).format(new Date())),conditions=el('button','bus-result-conditions',(periods[direction].find(([key])=>key===period)?.[1]||'')+' ⌄');conditions.type='button';conditions.setAttribute('aria-label','조회 조건 변경');conditions.onclick=()=>history.back();toolbar.append(dateLabel,conditions);results.append(toolbar);const resultHeading=el('div','bus-results-heading'),count=el('h3','bus-result-count');count.tabIndex=-1;resultHeading.append(count);const fav=el('label','bus-favorite-filter'),check=el('input','');check.type='checkbox';check.checked=onlyFavorites;fav.append(check,document.createTextNode('즐겨찾기'));resultHeading.append(fav);results.append(resultHeading);
  const searchContext=el('p','bus-route-search-context');results.append(searchContext);
  const ranges=el('div','bus-result-ranges');ranges.setAttribute('role','group');ranges.setAttribute('aria-label','직선거리 범위');for(const radius of[500,1000,2000]){const b=el('button','',radius<1000?'500m':radius/1000+'km');b.type='button';b.dataset.radius=radius;b.onclick=()=>discovery.setRadius(radius);ranges.append(b);}results.append(ranges);
  const distanceNote=el('p','bus-result-distance-note','직선거리로 가까운 순서대로 보여 드려요. 걸어서 얼마나 걸리는지는 길찾기에서 확인해 주세요.');results.append(distanceNote);
  const list=el('div','bus-route-list');list.setAttribute('aria-live','polite');results.append(list);results.id='bus-route-results';
  const guidance=el('details','bus-guidance');guidance.append(el('summary','','운행·위치 안내'),el('p','bus-tip',data.notice),el('p','bus-tip','노선표 기준 '+schedule.sourceDate+' · 회사 제공 시간표'),el('p','bus-tip','주변 건물로 표시한 위치는 실제 타는 곳과 다를 수 있어요. 길찾기를 열면 출발지와 도착지를 지도 서비스에 보내요.'));
  if(direction==='out')guidance.append(el('p','bus-tip',period==='r0610'?'06:10은 1공장 출발 시간이에요. 2공장은 10분 먼저 출발해요. 각 노선의 출발 공장도 확인해 주세요.':'퇴근 버스 시간은 1공장 출발 기준이에요. 4공장은 5분, 2공장은 10분 먼저 출발해요.'));
  const audit=el('a','','정류장 위치 확인');audit.href='./bus-stop-locations.html';audit.target='_blank';audit.rel='noopener';guidance.append(audit);const destination=factories.find(p=>p.id===factory)||factories[0];
  const factoryGuide=el('section','bus-factory-guidance');factoryGuide.setAttribute('aria-label','공장 위치 안내');
  const factoryLinks=el('div','bus-factory-guidance-links'),factoryMap=el('a','bus-factory-map','카카오맵에서 보기'),factorySource=el('a','bus-factory-source','출처: 코리아써키트 홈페이지 ↗');
  factoryMap.href=destination.mapSource;factoryMap.title=destination.name+' · '+destination.address;
  factorySource.href=destination.source;factorySource.title='공장 위치 정보 출처 · 코리아써키트 홈페이지';
  for(const link of[factoryMap,factorySource]){link.target='_blank';link.rel='noopener noreferrer';factoryLinks.append(link);}
  factoryGuide.append(el('h3','','공장 위치 안내'),factoryLinks,el('p','bus-tip','근무 루틴은 회사에서 운영하는 공식 앱이 아니에요.'));
  guidance.append(el('p','bus-tip','본사는 1공장과 같은 목적지로 안내해요.'),factoryGuide);const update=el('details','bus-schedule-update');update.dataset.version=schedule.version;update.append(el('summary','',schedule.version===data.effectiveFrom?'11월 2일 변경 노선 적용 중':'11월 2일 통근버스 변경 예정'));for(const copy of [schedule.version===data.effectiveFrom?'2026년 11월 2일 변경 노선을 적용 중이에요.':'2026년 11월 2일부터 적용해요.','주간 출근 3-1호차 신설: 선부롯데마트 07:07 → 기사촌삼거리 07:09 → 선일초 07:11 → 땟골 07:12',schedule.version===data.effectiveFrom?'선부롯데마트·기사촌·선일초·땟골은 3-1호차에 탑승하세요.':'선부롯데마트는 3호차에서, 기사촌·선일초·땟골은 4호차에서 3-1호차로 바뀝니다.','주간 출근 2호차와 6호차 모두 07:12에 안산역건너(진성고시텔)에 들러요.'])update.append(el('p','bus-tip',copy));if(schedule.version!==data.effectiveFrom)update.append(el('p','bus-tip','바뀌는 날 전까지는 기존 노선이 검색돼요.'));root.append(update,guidance,browse,results);
  let discovery;
  discovery=window.BusDiscovery.create({direction,period,changed:kind=>{if(kind!=='radius'){submitted=false;routeSearch=false;query='';}updateForm();draw();},onStatus:(message,busy)=>{status.textContent=message;gps.disabled=busy;window.BusUnifiedSearch.setStatus(message,busy);}});activeDiscovery=discovery;
  function eligibleRoutes(){return schedule.routes.filter(r=>r.period===period&&supportsFactory(r));}
  window.BusUnifiedSearch.configure({context:()=>({direction,period,factory,periodLabel:periods[direction].find(([key])=>key===period)?.[1]||'',routes:eligibleRoutes()}),cancel:()=>discovery.cancel(),onPlace:p=>{const editing=resultsActive;discovery.setPlace(p,p.name);if(editing){submitted=true;showAll=false;draw();root.scrollTop=0;}},onGPS:async()=>{const editing=resultsActive,ok=await discovery.requestGPS();if(ok&&editing){submitted=true;showAll=false;draw();root.scrollTop=0;}return ok;},onQuery:q=>{query=q;routeSearch=true;submitted=false;showAll=false;onlyFavorites=false;check.checked=false;updateForm();draw();if(resultsActive)root.scrollTop=0;}});
  const page=root.closest('#commute-dialog'),topbar=page.querySelector('.commute-topbar'),title=page.querySelector('#commute-page-title');let journey=topbar.querySelector('.bus-result-journey');if(!journey){journey=el('button','bus-result-journey');journey.type='button';journey.hidden=true;journey.setAttribute('aria-label','검색 조건 바꾸기');topbar.append(journey);}journey.onclick=()=>openSearch();
  function activateResults(){if(!history.state?.shiftBusResults)history.pushState({...history.state,shiftCommute:true,shiftBusSearch:false,shiftBusResults:true},'',location.href);syncResults();}
  function syncResults(){
   const next=!!(history.state?.shiftCommute&&history.state?.shiftBusResults);
   if(next){const entering=!resultsOpen;resultsOpen=true;if(!resultsActive){formScroll=root.scrollTop;resultsActive=true;}page.classList.add('bus-results-mode');title.hidden=true;journey.hidden=false;draw();if(entering){root.scrollTop=0;window.AppMotion.page(results,true);}}
   else if(resultsActive&&resultsOpen){resultsOpen=false;window.AppMotion.page(results,false,()=>{if(resultsOpen)return;resultsActive=false;page.classList.remove('bus-results-mode');title.hidden=false;journey.hidden=true;draw();root.scrollTop=formScroll;});}
   else if(!resultsActive){page.classList.remove('bus-results-mode');title.hidden=false;journey.hidden=true;draw();}
  }
  function openSearch(){window.BusUnifiedSearch.open(routeSearch?query:'');}
  mounted={root,results,version:schedule.version,sync:syncResults};
  searchOpen.onclick=openSearch;gps.onclick=()=>discovery.requestGPS();
  function updateForm(){const shuttle=direction==='in'&&period==='shuttle';locationCaption.textContent=routeSearch&&!shuttle?'선택한 노선':direction==='in'?'출발':'도착';locationValue.textContent=shuttle?'안산역':routeSearch?query:discovery?.label||'장소·주소·호차·방향 검색';locationValue.classList.toggle('bus-field-placeholder',!shuttle&&!routeSearch&&!discovery?.active);locationRow.hidden=false;gps.hidden=direction!=='in'||shuttle;shuttleHint.hidden=!shuttle;}

  function supportsFactory(r){if(direction==='in')return r.stops.some(s=>C.factoryPlaces(factories,s.name).some(p=>p.id===factory));if(r.notes.includes('→'))return [...r.notes.matchAll(/([124])공장/g)].some(m=>m[1]===factory);const explicit=r.notes.match(/^([124])공장 출발/);return !explicit||explicit[1]===factory;}
  function draw(){
   list.replaceChildren();results.hidden=!resultsActive;const place=direction==='in'&&period==='shuttle'?'안산역':showAll?'전체 노선':routeSearch?query:discovery.label||'전체 노선',plantName=factories.find(p=>p.id===factory)?.name||factory+'공장';journey.replaceChildren(el('span','',direction==='in'?place:plantName),el('span','bus-journey-arrow','→'),el('span','',direction==='in'?plantName:place));searchContext.hidden=!routeSearch;searchContext.textContent=(periods[direction].find(([key])=>key===period)?.[1]||'')+' · '+factory+'공장 조건에서 검색했어요.';browseLabel.textContent=showAll?'전체 노선 접기':'전체 노선 보기';browseMarker.textContent=showAll?'▼':'▶';browse.setAttribute('aria-expanded',String(showAll));
   const nearby=!showAll&&!routeSearch&&period!=='shuttle'&&discovery.active;ranges.hidden=!nearby;distanceNote.hidden=!nearby;for(const b of ranges.children)b.setAttribute('aria-pressed',String(Number(b.dataset.radius)===discovery.radius));
   if(results.hidden)return;
   const q=query.replace(/\s/g,'').toLowerCase();let found=C.searchRoutes(schedule.routes.filter(r=>r.period===period&&supportsFactory(r)&&(!onlyFavorites||favorites.includes(r.id))),query,window.BusStopLocations.points);
   if(nearby)found=discovery.filter(found);else{discovery.filter([]);const departure=r=>direction==='out'?r.depart||'99:99':r.stops[0]?.time||'99:99';found=found.slice().sort((a,b)=>departure(a).localeCompare(departure(b)));}
   const recommendation=nearby?discovery.recommendation:null,exact=recommendation?.mode==='exact';
   ranges.hidden=!nearby||exact;for(const b of ranges.children)b.setAttribute('aria-pressed',String(Number(b.dataset.radius)===discovery.radius));
   distanceNote.textContent=exact?'선택한 정류장에 서는 버스만 보여 드려요.':recommendation?.automatic&&recommendation.radius>500?(recommendation.exhausted?'2km 이내까지 찾았어요.':recommendation.radius===1000?'500m 이내 결과가 없어 1km 이내에서 찾았어요.':'1km 이내 결과가 없어 2km 이내에서 찾았어요.')+' 거리는 직선거리예요.':'직선거리 500m 안에서 가까운 순서대로 보여 드려요. 걸어서 얼마나 걸리는지는 길찾기에서 확인해 주세요.';
   if(recommendation&&!recommendation.automatic&&!exact)distanceNote.textContent=(recommendation.radius<1000?recommendation.radius+'m':recommendation.radius/1000+'km')+' 안에서 직선거리로 가까운 순서대로 보여 드려요.';
   count.textContent=found.length+'개 노선'+(exact?' · 정류장 일치':nearby?' · 가까운 순':routeSearch?' · 검색 결과':'');
   if(!found.length){list.append(el('p','bus-empty',nearby?(exact?'선택한 정류장에 서는 버스가 없어요. 공장이나 탑승 시간을 바꿔 보세요.':recommendation?.exhausted&&recommendation.automatic?'2km 이내에 탈 수 있는 버스가 없어요. 장소나 검색 조건을 바꿔 보세요.':'선택한 거리 안에 탈 수 있는 버스가 없어요. 범위를 넓혀 보세요.'):onlyFavorites?'이 조건에 맞는 즐겨찾기 노선이 없어요.':routeSearch?'검색한 노선을 찾지 못했어요. 호차, 지역, 정류장 이름을 확인하거나 공장과 탑승 시간을 바꿔 보세요.':'조건에 맞는 버스가 없어요. 공장이나 탑승 시간을 바꿔 보세요.'));return;}
   for(const r of found){const box=el('article','bus-route'),heading=el('div','bus-route-heading');heading.append(el('strong','',r.name));const star=el('button','bus-star',favorites.includes(r.id)?'★':'☆');star.type='button';star.setAttribute('aria-label',r.name+' 즐겨찾기');star.setAttribute('aria-pressed',String(favorites.includes(r.id)));star.onclick=()=>{favorites=favorites.includes(r.id)?favorites.filter(id=>id!==r.id):[...favorites,r.id];try{localStorage.setItem(KEY,JSON.stringify(favorites));}catch{status.textContent='이 기기에 즐겨찾기를 저장하지 못했어요.';}draw();};heading.append(star);box.append(heading);
    const details=el('details','bus-details'),summary=el('summary','',''),main=el('span','bus-result-main'),timeRow=el('span','bus-result-time-row'),nearest=nearby?discovery.nearest(r):null;timeRow.append(el('strong','bus-departure-time',(direction==='in'?(nearby?discovery.boardingTime(r)||r.stops[0]?.time:r.stops[0]?.time):r.depart)||'시간 정보 없음'),el('span','bus-result-time-label',direction==='out'?'1공장 기준':nearby?'승차':'첫 출발'));main.append(timeRow,el('span','bus-result-stop',direction==='out'?(nearest?.name||r.destination):nearest?.name||r.stops[0]?.name||''));if(nearest)main.append(el('span','bus-result-distance',(nearest.distance<1000?Math.round(nearest.distance/10)*10+'m':(nearest.distance/1000).toFixed(1)+'km')+' · 직선거리'));const action=el('small','bus-result-action','노선 보기');summary.append(main,action);details.append(summary);if(nearby)discovery.decorate(details,r);details.ontoggle=()=>action.textContent=details.open?'접기':'노선 보기';
    const timeline=el('ol','bus-timeline');for(const s of r.stops){const row=el('li','bus-stop');if(q&&s.name.replace(/\s/g,'').toLowerCase().includes(q))row.classList.add('bus-stop-match');row.append(el('span','bus-stop-time',s.time||'시간 정보 없음'),el('span','bus-stop-name',s.name));if(nearby)discovery.highlight(row,r,s);
     if(!/공장|본사/.test(s.name)){const links=el('span','bus-map-links'),point=C.lookup(window.BusStopLocations.points,s.name),app=el('a','','지도 앱'),web=el('a','','웹 지도'),appname=encodeURIComponent(location.origin),search=encodeURIComponent((/시화|시흥|배곧|정왕/.test(s.name)?'시흥 ':'안산 ')+s.name);app.href='nmap://search?query='+search+'&appname='+appname;web.href='https://map.naver.com/p/search/'+search;
      if(point){const params='lat='+point.lat+'&lng='+point.lon+'&name='+encodeURIComponent(s.name)+'&appname='+appname;app.href='nmap://place?'+params;web.href=point.mapSource||(point.provider==='kakao'||point.precision==='shared-pin'?point.source:'https://map.kakao.com/link/map/'+point.lat+','+point.lon);web.textContent=point.precision==='shared-pin'?'공유 위치':'등록 위치';}
      if(/Android/i.test(navigator.userAgent))app.href=app.href.replace(/^nmap:/,'intent:')+'#Intent;scheme=nmap;package=com.nhn.android.nmap;S.browser_fallback_url='+encodeURIComponent(web.href)+';end';
      web.target='_blank';web.rel='noopener noreferrer';links.append(app,web);row.append(links);}
     else{const places=C.factoryPlaces(factories,s.name),links=el('span','bus-map-links bus-factory-links');for(const place of places){const a=el('a','',place.name+' 위치 확인');a.dataset.factoryId=place.id;a.href=place.mapSource;a.title=place.address;a.target='_blank';a.rel='noopener noreferrer';links.append(a);}if(places.length)row.append(links);}
     timeline.append(row);
    }details.append(timeline);if(r.notes)details.append(el('p','bus-route-note',r.notes));box.append(details);list.append(box);
   }
  }
  card.onsubmit=e=>{e.preventDefault();if(routeSearch){activateResults();draw();return;}if(period!=='shuttle'&&!discovery.active){openSearch();return;}showAll=false;routeSearch=false;submitted=true;query='';updateForm();activateResults();draw();count.focus({preventScroll:true});};check.onchange=()=>{onlyFavorites=check.checked;draw();};updateForm();syncResults();

 }
 function refreshSchedule(){if(mounted?.root.isConnected&&!document.getElementById('commute-dialog').hidden&&mounted.version!==data.version)mount(mounted.root);}
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshSchedule();});setInterval(()=>{if(!document.hidden)refreshSchedule();},30000);
 window.ShiftBusBrowser={mount,syncHistory(){mounted?.sync();},get isResults(){return resultsActive;},dismiss(){document.querySelector(".bus-choice-sheet[open]")?.close();activeDiscovery?.cancel();window.BusDiscovery.forgetCurrentLocation();window.BusUnifiedSearch.hide();}};
})();
