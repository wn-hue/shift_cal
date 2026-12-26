/* Personal schedule dates use the device's local time. Calendar export uses UTC for timed events. */
(function(root){'use strict';
 const key='shift_day_events';
 const stamp=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
 function entries(data){return Object.entries(data||{}).flatMap(([date,events])=>Object.entries(events).map(([id,event])=>({date,id,...event}))).sort((a,b)=>a.start.localeCompare(b.start)||a.id.localeCompare(b.id));}
 const dayNumber=value=>{const [y,m,d]=value.slice(0,10).split('-').map(Number);return Date.UTC(y,m-1,d)/86400000;};
 const dateAt=(y,m,d)=>{const value=new Date(y,m,d,12);return value.getFullYear()===y&&value.getMonth()===m&&value.getDate()===d?stamp(value):null;};
 function occurrence(e,date){
  if(date<e.start.slice(0,10))return null;
  if(!e.repeat)return e;
  const limit=e.repeat.until&&e.repeat.until<date?e.repeat.until:date;
  if(limit<e.start.slice(0,10))return null;
  const [y,m,d]=e.start.slice(0,10).split('-').map(Number),[ty,tm]=limit.split('-').map(Number),frequency=e.repeat.frequency;
  let index=frequency==='daily'?Math.floor(dayNumber(limit)-dayNumber(e.start)):frequency==='weekly'?Math.floor((dayNumber(limit)-dayNumber(e.start))/7):frequency==='monthly'?(ty-y)*12+tm-m:ty-y;
  let candidate=null;
  // Invalid dates (31st of a short month, leap day) are skipped, never shifted into another month.
  while(index>=0){
   if(frequency==='daily'||frequency==='weekly'){const value=new Date(y,m-1,d,12);value.setDate(value.getDate()+index*(frequency==='weekly'?7:1));candidate=stamp(value);}
   else if(frequency==='monthly'){const month=m-1+index;candidate=dateAt(y+Math.floor(month/12),month%12,d);}
   else candidate=dateAt(y+index,m-1,d);
   if(candidate&&candidate<=limit)break;index--;
  }
  if(!candidate)return null;
  const end=new Date(candidate+'T12:00');end.setDate(end.getDate()+dayNumber(e.end)-dayNumber(e.start));
  return {...e,start:candidate+e.start.slice(10),end:stamp(end)+e.end.slice(10),occurrenceDate:candidate};
 }
 function onDate(data,date){if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))return [];return entries(data).map(e=>occurrence(e,date)).filter(e=>e&&(e.allDay?e.end.slice(0,10)>=date:new Date(e.end)>new Date(date+'T00:00')));}
 function due(data,now){
  const today=stamp(new Date(now)),tomorrow=new Date(today+'T12:00'),yesterday=new Date(today+'T12:00');tomorrow.setDate(tomorrow.getDate()+1);yesterday.setDate(yesterday.getDate()-1);
  const found=new Map();
  for(const e of entries(data)){for(const date of [stamp(yesterday),today,stamp(tomorrow)]){const item=occurrence(e,date);if(!item)continue;const at=alarmTime(item);if(at!==null&&at<=now&&now-at<300000)found.set(token(item),item);}}
  return [...found.values()];
 }
 function alarmTime(e){if(e.reminder===null)return null;return new Date(e.allDay?e.start.slice(0,10)+'T09:00':e.start).getTime()-e.reminder*60000;}
 function token(e){return [e.date||e.start.slice(0,10),e.id,e.start,e.allDay,e.reminder].join('|');}
 const escape=s=>String(s).replace(/\\/g,'\\\\').replace(/\r\n|\n|\r/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');
 function fold(s){let line='',size=0,out=[];for(const c of s){const n=new TextEncoder().encode(c).length;if(size+n>75){out.push(line);line=' ';size=1;}line+=c;size+=n;}out.push(line);return out.join('\r\n');}
 const utc=t=>new Date(t).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
 function ics(e,now=new Date()){
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Shift Routine//Personal Schedule//KO','CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:'+e.id+(e.date?'-'+e.date.replace(/-/g,''):'')+'@shift-routine.local','DTSTAMP:'+utc(now)];
  if(e.allDay){const end=new Date(e.end);end.setDate(end.getDate()+1);lines.push('DTSTART;VALUE=DATE:'+e.start.slice(0,10).replace(/-/g,''),'DTEND;VALUE=DATE:'+stamp(end).replace(/-/g,''));}
  // Floating recurring times retain the chosen wall-clock time through DST (RFC 5545 §3.3.10).
  else if(e.repeat)lines.push('DTSTART:'+e.start.replace(/[-:]/g,'')+'00','DTEND:'+e.end.replace(/[-:]/g,'')+'00');
  else lines.push('DTSTART:'+utc(e.start),'DTEND:'+utc(e.end));
  if(e.repeat)lines.push('RRULE:FREQ='+e.repeat.frequency.toUpperCase()+(e.repeat.until?';UNTIL='+e.repeat.until.replace(/-/g,'')+(e.allDay?'':'T235959'):''));
  lines.push('SUMMARY:'+escape(e.title),'LOCATION:'+escape(e.location),'DESCRIPTION:'+escape(e.notes));
  if(e.reminder!==null){const minutes=(e.allDay?540:0)-e.reminder;lines.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+escape(e.title),'TRIGGER:'+(minutes<0?'-':'')+'PT'+Math.abs(minutes)+'M','END:VALARM');}
  lines.push('END:VEVENT','END:VCALENDAR');return lines.map(fold).join('\r\n')+'\r\n';
 }

 // Finished occurrences are kept on the event as `done`, a list of occurrence start dates.
 function isDone(e,day){return Array.isArray(e&&e.done)&&e.done.indexOf(day)>=0;}
 function copyEvents(data){return JSON.parse(JSON.stringify(data||{}));}
 function toggleDone(data,date,id,day){
  const events=copyEvents(data),e=events[date]&&events[date][id];if(!e)return events;
  const done=(e.done||[]).filter(d=>d!==day);if(done.length===(e.done||[]).length)done.push(day);
  if(done.length)e.done=done.sort();else delete e.done;return events;
 }
 function setChecklist(data,date,id,items){
  const events=copyEvents(data),e=events[date]&&events[date][id];if(!e)return events;
  const list=(items||[]).filter(c=>c&&String(c.text||'').trim()).slice(0,30).map(c=>({id:c.id,text:String(c.text).trim().slice(0,120),done:c.done===true}));
  if(list.length)e.checklist=list;else delete e.checklist;return events;
 }
 function checklistId(){return 'c'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);}

 // "내일 오후 3시 치과" → tomorrow 15:00–16:00 titled 치과. Returns null when no date or time is found.
 const weekdayWords=[['일','sun','sunday'],['월','mon','monday'],['화','tue','tuesday'],['수','wed','wednesday'],['목','thu','thursday'],['금','fri','friday'],['토','sat','saturday']];
 // Read the year together with its month and day. Never infer a new year for an explicit date.
 function scheduleYear(text){
  if(/^\d{4}$/.test(text))return Number(text);
  const digits='영일이삼사오육칠팔구';
  const m=/^([일이삼사오육칠팔구]?)천(?:([일이삼사오육칠팔구]?)백)?(?:([일이삼사오육칠팔구]?)십)?([일이삼사오육칠팔구]?)$/.exec(text);
  if(!m)return null;
  const unit=word=>word===undefined?0:word===''?1:digits.indexOf(word);
  return unit(m[1])*1000+unit(m[2])*100+unit(m[3])*10+digits.indexOf(m[4]);
 }
 function quick(text,now){
  const base=now?new Date(now):new Date();let rest=' '+String(text||'').replace(/\s+/g,' ').trim()+' ';
  let day=null,hour=null,minute=0,found=false,invalid=false;
  const take=(re,fn)=>{const m=rest.match(re);if(!m)return false;rest=rest.slice(0,m.index)+' '+rest.slice(m.index+m[0].length);fn(m);found=true;return true;};
  const shift=n=>{const d=new Date(base.getFullYear(),base.getMonth(),base.getDate()+n,12);return d;};
  const relative={'오늘':0,'today':0,'내일':1,'tomorrow':1,'낼':1,'모레':2,'글피':3};
  take(/(?:^|\s)(오늘|내일|낼|모레|글피|today|tomorrow)(?=\s|$)/i,m=>{day=shift(relative[m[1].toLowerCase()]);});
  if(!day)take(/(?:^|\s)(?:(\d{4}|[일이삼사오육칠팔구십백천]+)(?:\s*년|[.\/-])\s*)?(\d{1,2})(?:\s*월\s*|[.\/-]\s*)(\d{1,2})\s*일?(?:에|까지)?(?=\s|$)/,m=>{
   const month=Number(m[2])-1, date=Number(m[3]);
   let year=m[1]?scheduleYear(m[1]):base.getFullYear();
   if(!m[1]&&(month<base.getMonth()||(month===base.getMonth()&&date<base.getDate())))year++;
   if(year===null||year<1000||!dateAt(year,month,date)){invalid=true;return;}
   day=new Date(year,month,date,12);
  });
  if(!day)take(/(?:^|\s)(이번\s*주|다음\s*주|담주|next\s+|this\s+)?\s*(월|화|수|목|금|토|일)요일(?:에|까지)?(?=\s|$)|(?:^|\s)(next\s+|this\s+)?(sun|mon|tue|wed|thu|fri|sat)[a-z]*(?=\s|$)/i,m=>{
   const word=(m[2]||m[4]).toLowerCase(),target=weekdayWords.findIndex(w=>w.indexOf(word)>=0),mod=(m[1]||m[3]||'').replace(/\s/g,'').toLowerCase();
   const today=base.getDay(),monday=(today+6)%7;
   if(mod==='다음주'||mod==='담주'){day=shift(7-monday+(target+6)%7);}
   else if(mod==='이번주'||mod==='this'){day=shift((target+6)%7-monday);}
   else {let ahead=(target-today+7)%7;if(mod==='next'&&ahead===0)ahead=7;day=shift(ahead);}
  });
  if(!day)take(/(?:^|\s)(\d{1,2})\s*일(?:에|까지)?(?=\s|$)/,m=>{let d=new Date(base.getFullYear(),base.getMonth(),Number(m[1]),12);if(d.getDate()!==Number(m[1])){invalid=true;return;}if(d<shift(0))d=new Date(base.getFullYear(),base.getMonth()+1,Number(m[1]),12);if(d.getDate()===Number(m[1]))day=d;else invalid=true;});
  let marker='';
  const clock=take(/(?:^|\s)(오전|오후|아침|점심|저녁|밤|새벽)?\s*(\d{1,2})\s*시\s*(?:(\d{1,2})\s*분|(반))?(?:에|부터)?(?=\s|$)/,m=>{marker=m[1]||'';hour=Number(m[2]);minute=m[4]?30:Number(m[3]||0);})
   ||take(/(?:^|\s)(오전|오후|아침|저녁|밤|새벽)?\s*(\d{1,2}):(\d{2})\s*(am|pm)?(?:에|부터)?(?=\s|$)/i,m=>{marker=m[1]||m[4]||'';hour=Number(m[2]);minute=Number(m[3]);})
   ||take(/(?:^|\s)(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)(?=\s|$)/i,m=>{marker=m[3];hour=Number(m[1]);minute=Number(m[2]||0);});
  if(clock){
   marker=marker.toLowerCase();
   if(hour>23||minute>59)return null;
   // With no day period, keep the entered hour (06:30 and 6시 반 both mean 06:30).
   if(['오후','저녁','밤','pm'].indexOf(marker)>=0&&hour<12)hour+=12;
   else if(['오전','아침','새벽','am'].indexOf(marker)>=0&&hour===12)hour=0;
   else if(marker==='점심'&&hour<6)hour+=12;
  }
  if(!found||invalid)return null;
  if(!day){day=shift(0);if(clock&&new Date(day.getFullYear(),day.getMonth(),day.getDate(),hour,minute)<=base)day=shift(1);}
  const title=rest.replace(/\s+/g,' ').trim().replace(/^(에|에는|부터)\s+/,'');
  if(!title)return null;
  const date=stamp(day),pad=n=>String(n).padStart(2,'0');
  if(!clock)return {title:title.slice(0,120),start:date+'T00:00',end:date+'T00:00',allDay:true};
  const end=new Date(day.getFullYear(),day.getMonth(),day.getDate(),hour+1,minute);
  return {title:title.slice(0,120),start:date+'T'+pad(hour)+':'+pad(minute),end:stamp(end)+'T'+pad(end.getHours())+':'+pad(end.getMinutes()),allDay:false};
 }
 const api={key,stamp,entries,onDate,occurrence,due,alarmTime,token,ics,isDone,toggleDone,setChecklist,checklistId,quick};root.DaySchedulerCore=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
