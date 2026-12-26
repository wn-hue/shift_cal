// Run only on explicit file selection. No network requests for event content or external TZ URLs.
import ICAL from './assets/ical-2.2.1.min.js';
const DAY=86400000, KST=32400000;
const key=ms=>new Date(ms+KST).toISOString().slice(0,10);
const clock=ms=>new Date(ms+KST).toISOString().slice(11,16);
function instant(time, tzid) {
    if (!time.isDate && time.zone.tzid!=='floating') return time.toUnixTime()*1000;
    const local=Date.UTC(time.year,time.month-1,time.day,time.hour,time.minute,time.second);
    if (time.isDate || !tzid || tzid==='Asia/Seoul') return local-KST;
    const format=new Intl.DateTimeFormat('sv-SE',{timeZone:tzid,dateStyle:'short',timeStyle:'medium',hourCycle:'h23'});
    let guess=local;
    for(let i=0;i<3;i++) {
        const civil=Date.parse(format.format(guess).replace(' ','T')+'Z');
        if(!Number.isFinite(civil))throw Error();
        guess+=local-civil;
    }
    return guess;
}
function expand(text,month) {
    const component=new ICAL.Component(ICAL.parse(text));
    if(component.name!=='vcalendar')throw Error();
    ICAL.TimezoneService.reset();
    for(const tz of component.getAllSubcomponents('vtimezone'))ICAL.TimezoneService.register(new ICAL.Timezone(tz));
    const title=String(component.getFirstPropertyValue('x-wr-calname')||'').slice(0,100);
    const rows=component.getAllSubcomponents('vevent');
    if(!rows.length || rows.length>12000)throw Error();
    const from=Date.parse(month+'-01T00:00:00+09:00');
    const until=Date.UTC(+month.slice(0,4),+month.slice(5),1)-KST;
    const entries=[],exceptions=new Map(),seen=new Set();
    for(const row of rows) {
        if(row.hasProperty('recurrence-id')){
            const uid=row.getFirstPropertyValue('uid');
            if(!exceptions.has(uid)) exceptions.set(uid,[]);
            exceptions.get(uid).push(row);
        }
    }
    let operations=0;
    for (const row of rows) {
        const uid=row.getFirstPropertyValue('uid');
        if(row.hasProperty('recurrence-id') || !row.hasProperty('dtstart') ||
          /@workroutine$|^shift-cal-|@shift[_-]?cal/i.test(uid) || /^근무루틴[ABC]조$/.test(title.replace(/\s/g,'')) ||
          /Shift_cal v2 \|/.test(row.getFirstPropertyValue('description')) ||
          /^shiftcal:\/\/schedule-export\//i.test(row.getFirstPropertyValue('url')))continue;
        const event=new ICAL.Event(row,{exceptions:exceptions.get(uid)||[]});
        if(String(row.getFirstPropertyValue('status')).toUpperCase()==='CANCELLED')continue;
        const recurring=event.isRecurring();
        const iterator=recurring ? event.iterator() : null;
        do {
            if(++operations>60000 || entries.length>5000)throw Error();
            const next=iterator?iterator.next():event.startDate;
            if(!next || instant(next)>until+2*DAY)break;
            const block=iterator?event.getOccurrenceDetails(next):{item:event,startDate:event.startDate,endDate:event.endDate};
            const item=block.item;
            if(String(item.component.getFirstPropertyValue('status')).toUpperCase()==='CANCELLED')continue;
            const zone=prop=>item.component.getFirstProperty(prop)?.getParameter('tzid');
            const start=instant(block.startDate,zone('dtstart'));
            const end=Math.max(start+1,instant(block.endDate,zone('dtend')||zone('dtstart')));
            if(end<=from || start>=until)continue;
            const id=(uid||item.summary)+'/'+start;
            if(seen.has(id))continue;
            seen.add(id);
            const allDay=block.startDate.isDate;
            const time=allDay?'종일':(key(start)===key(end)?clock(start)+' – '+clock(end):key(start).slice(5)+' '+clock(start)+' – '+key(end).slice(5)+' '+clock(end));
            for(let d=Math.max(from,Math.floor((start+KST)/DAY)*DAY-KST);d<Math.min(end,until);d+=DAY) {
                entries.push({date:key(d),start,id,allDay,time,text:String(item.summary||'제목 없는 일정').slice(0,320),
                    location:String(item.location||'').slice(0,300)});
            }
        }while(recurring);
    }
    return {title,entries};
}
self.onmessage=({data})=>{
    try {self.postMessage(expand(data.text,data.month));}
    catch { self.postMessage({error:true}); }
};
