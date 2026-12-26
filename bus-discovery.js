/* Location selection and distance ranking share one controller; search UI lives in the unified screen. */
(()=>{'use strict';
 const C=window.BusLocationCore,states={in:{point:null,label:'',radius:500},out:{point:null,label:'',radius:500}};
 const el=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;if(text!==undefined)n.textContent=text;return n;};
 const meters=n=>n<1000?Math.round(n/10)*10+'m':(n/1000).toFixed(1)+'km';
 function create({direction,period,changed,onStatus=()=>{}}){
  const state=states[direction];let serial=0,pending=null,matches=new Map(),selection=state.selection||null,manualRadius=null,recommendation=null;
  function cancel(){++serial;pending?.(false);pending=null;onStatus('',false);}
  function setPlace(point,label){if(!C.valid(point))return;cancel();state.deviceLocation=false;state.point={lat:point.lat,lon:point.lon};state.label=String(label||'선택한 장소').slice(0,150);selection=state.selection=point.source?{source:point.source}:null;manualRadius=null;changed('place');}
  function requestGPS(){
   cancel();
   if (!window.confirm('가까운 정류장을 찾을까요?\n이번 검색에만 위치를 사용하고 거리는 기기에서 계산해요. 현재 좌표를 서버에 보내지 않아요. 취소하면 주소로 검색할 수 있어요.\n만 14세 이상이며 위치 사용에 동의하면 확인을 눌러 주세요.')) {onStatus('장소나 주소를 입력해 주세요.',false);return Promise.resolve(false);}
   if(!navigator.geolocation){onStatus('현재 위치를 사용할 수 없어요. 장소나 주소로 찾아보세요.',false);return Promise.resolve(false);}
   const current=++serial;onStatus('현재 위치를 확인하고 있어요.',true);
   return new Promise(resolve=>{pending=resolve;
    const fail=message=>{if(current!==serial)return;pending=null;onStatus(message,false);resolve(false);};
    navigator.geolocation.getCurrentPosition(p=>{
     if(current!==serial)return;const point={lat:p.coords.latitude,lon:p.coords.longitude};
     if(!C.valid(point)){fail('현재 위치를 확인하지 못했어요. 장소나 주소로 찾아보세요.');return;}
     if(p.coords.accuracy>3000){fail('위치 오차가 커서 현재 위치를 사용할 수 없어요. 장소나 주소로 찾아보세요.');return;}
     pending=null;state.deviceLocation=true;state.point=point;state.label='현재 위치';selection=state.selection=null;manualRadius=null;onStatus(p.coords.accuracy>300?'현재 위치가 정확하지 않을 수 있어요. 장소나 주소로 찾아도 돼요.':'',false);changed('place');resolve(true);
    },e=>fail(e.code===1?'위치 권한이 꺼져 있어요. 장소나 주소로 찾아보세요.':'현재 위치를 확인하지 못했어요. 다시 시도하거나 장소나 주소로 찾아보세요.'),{enableHighAccuracy:false,timeout:12000,maximumAge:60000});
   });
  }
  return {
   cancel,requestGPS,setPlace,
   clear(){cancel();state.deviceLocation=false;state.point=null;state.label='';selection=state.selection=null;manualRadius=null;changed('clear');},
   get active(){return !!state.point;},get label(){return state.label;},get radius(){return recommendation?.radius||state.radius;},get recommendation(){return recommendation;},get point(){return state.point?{...state.point}:null;},
   setRadius(radius){if([500,1000,2000].includes(radius)){manualRadius=radius;state.radius=radius;changed('radius');}},
   filter(routes){matches=new Map();recommendation=null;if(!state.point)return routes;recommendation=C.recommend(routes,period,state.point,window.BusStopLocations.points,{selectedPlace:selection,radius:manualRadius});if(recommendation.radius)state.radius=recommendation.radius;for(const item of recommendation.items)matches.set(item.route.id,item);return recommendation.items.map(item=>item.route);},
   nearest(route){const n=matches.get(route.id)?.nearest;return n?{name:n.stop.name,distance:n.distance}:null;},
   boardingTime(route){return matches.get(route.id)?.nearest.stop.time||null;},
   decorate(box,route){
    const item=matches.get(route.id);if(!item)return;const n=item.nearest,info=el('div','bus-nearby-result');
    info.append(el('strong','',(direction==='in'?'가까운 승차 지점 · ':'추천 하차 지점 · ')+n.stop.name));if(direction==='in'&&n.stop.time)info.append(el('span','bus-boarding-time',n.stop.time+' 승차'));
    info.append(el('span','',meters(n.distance)+' · '+(direction==='in'?'출발 위치에서':'목적지까지')+' 직선거리'),el('small','',(n.place.precision==='shared-pin'?'공유 정류장 핀: ':'주변 기준점: ')+n.place.name));
    const from=direction==='in'?state.point:n.place,to=direction==='in'?n.place:state.point,fromName=direction==='in'?state.label:n.stop.name,toName=direction==='in'?n.stop.name:state.label,walk=state.deviceLocation?null:C.walkingLinks(from,to,fromName,toName,location.origin,/Android/i.test(navigator.userAgent));
    if(state.deviceLocation){
     const link=el('a','bus-walk-link','정류장 지도 보기');
     link.href='https://map.kakao.com/link/map/'+encodeURIComponent(n.stop.name)+','+n.place.lat+','+n.place.lon;
     link.target='_blank';link.rel='noopener noreferrer';info.append(link);
    }
    if(walk){const links=el('div','bus-walk-links');for(const[key,text]of[['naver','네이버 도보 길찾기'],['kakao','카카오 도보 길찾기']]){const a=el('a','bus-walk-link',text);a.href=walk[key];if(key==='kakao'){a.target='_blank';a.rel='noopener noreferrer';}links.append(a);}info.append(links);}
    if(n.place.precision==='shared-pin'||n.place.provider==='kakao'||n.place.mapSource){const link=el('a','bus-pin-link','정류장 위치 확인 ↗');link.href=n.place.mapSource||n.place.source;link.target='_blank';link.rel='noopener';info.append(link);}box.append(info);
   },
   highlight(row,route,stop){if(matches.get(route.id)?.nearest.stop===stop)row.classList.add('bus-stop-nearby');}
  };
 }
 function forgetCurrentLocation(){
  for(const state of Object.values(states)){
   if(state.deviceLocation)Object.assign(state,{point:null,label:'',deviceLocation:false,selection:null,radius:500});
  }
 }
 window.BusDiscovery={create,forgetCurrentLocation};
})();
