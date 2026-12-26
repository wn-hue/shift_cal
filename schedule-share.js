/* Share the displayed month; image notes require an explicit choice each time. */
let scheduleShareFocus;
function openScheduleShare() {
    scheduleShareFocus=document.activeElement;
    document.getElementById('share-month').textContent=`${currentCalDate.getFullYear()}년 ${currentCalDate.getMonth()+1}월 · ${myGroupLabel(currentCalDate)}`;
    document.getElementById('share-status').textContent='';
    document.getElementById('share-include-memos').checked=false;
    const groupOption=document.getElementById('share-show-group');
    if(groupOption)groupOption.checked=true;
    document.getElementById('modal-schedule-share').classList.add('active');
    document.querySelector('#modal-schedule-share .override-close').focus();
}
function closeScheduleShare(event) {
    if(event && event.target.id!=='modal-schedule-share') return;
    closeAppOverlay('modal-schedule-share',()=>scheduleShareFocus?.focus({preventScroll:true}));
}
document.addEventListener('keydown',event=>{
    const modal=document.getElementById('modal-schedule-share');
    if(!modal.classList.contains('active'))return;
    if(event.key==='Escape')closeScheduleShare();
    if(event.key==='Tab') {
        const buttons=[...modal.querySelectorAll('button:not([disabled]),input:not([hidden])')],first=buttons[0],last=buttons.at(-1);
        if(event.shiftKey && document.activeElement===first){event.preventDefault();last.focus();}
        else if(!event.shiftKey && document.activeElement===last){event.preventDefault();first.focus();}
    }
});
function sharedMonthDays() {
    const y=currentCalDate.getFullYear(),m=currentCalDate.getMonth();
    return Array.from({length:new Date(y,m+1,0).getDate()},(_,i)=>{
        const date=new Date(y,m,i+1),key=`${y}-${String(m+1).padStart(2,'0')}-${String(i+1).padStart(2,'0')}`;
        return {date,key,shift:getActualShift(date,currentGroup)};
    });
}
async function sendScheduleFile(file) {
    const status=document.getElementById('share-status');
    try {
        if(navigator.canShare?.({files:[file]})) {
            await navigator.share({files:[file],title:'근무 루틴 근무표'});
            status.textContent='';
        } else {
            const url=URL.createObjectURL(file),link=document.createElement('a');
            link.href=url;link.download=file.name;document.body.append(link);link.click();link.remove();
            setTimeout(()=>URL.revokeObjectURL(url),60000);
            status.textContent='파일을 저장했어요. 원하는 앱에서 공유해 보세요.';
        }
    } catch(error) { if(error.name!=='AbortError')status.textContent='공유하지 못했어요. 다시 시도해 주세요.'; }
}
function shareScheduleImage() {
    const days=sharedMonthDays(),offset=days[0].date.getDay(),rows=Math.ceil((offset+days.length)/7);
    const includeMemos=document.getElementById('share-include-memos').checked;
    const showGroup=document.getElementById('share-show-group')?.checked ?? true;
    const period=currentCalDate.getFullYear()+'-'+String(currentCalDate.getMonth()+1).padStart(2,'0');
    const filename='근무루틴-'+(showGroup?myGroupLabel(currentCalDate)+'-':'')+period+'.png';
    const cellHeight=includeMemos?180:150;
    const canvas=document.createElement('canvas');canvas.width=840;canvas.height=160+rows*cellHeight;
    const c=canvas.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,canvas.width,canvas.height);
    c.fillStyle='#424242';c.font='bold 30px sans-serif';c.fillText(period.replace('-','.')+(showGroup?'  '+myGroupLabel(currentCalDate):''),24,48);
    c.font='20px sans-serif';['일','월','화','수','목','금','토'].forEach((v,i)=>{c.fillStyle=i===0?'#e8687f':i===6?'#5485ee':'#737373';c.fillText(v,i*120+46,100);});
    const palette=getComputedStyle(document.body);const colorVar=(name,fallback)=>palette.getPropertyValue(name).trim()||fallback;const colors={DAY:colorVar('--shift-day','#ffd600'),NIGHT:colorVar('--shift-night','#424242'),SPECIAL_DAY:colorVar('--shift-special-day','#437c77'),SPECIAL_NIGHT:colorVar('--shift-special-night','#586f94'),SPECIAL_DAY_NO_OT:colorVar('--special-day-no-ot','#bfd9d4'),SPECIAL_NIGHT_NO_OT:colorVar('--special-night-no-ot','#c3cde0'),LEAVE:'#66717f'};
    const labels={DAY:'주',NIGHT:'야',OFF:'휴',FORCED_OFF:'휴',SPECIAL_DAY:'주특',SPECIAL_NIGHT:'야특',SPECIAL_DAY_NO_OT:'주특X',SPECIAL_NIGHT_NO_OT:'야특X',UNPAID_OFF:'무휴',HALF_PRE:'반전',HALF_POST:'반후',UNPAID_HALF_PRE:'무전',UNPAID_HALF_POST:'무후',NO_OT:'OT−'};
    days.forEach(({date,key,shift},i)=>{
        const slot=offset+i,x=slot%7*120,y=120+Math.floor(slot/7)*cellHeight;
        c.strokeStyle='#eee';c.strokeRect(x,y,120,cellHeight);c.fillStyle='#424242';c.font='20px sans-serif';c.fillText(String(date.getDate()),x+10,y+28);
        const isOff=shift.type==='OFF'||shift.type==='FORCED_OFF',color=colors[shift.type]||(shift.type==='NO_OT'?colors[shift.origType]:'#737373');
        if(!isOff){c.fillStyle=color;c.beginPath();c.roundRect(x+27,y+48,66,50,12);c.fill();}
        c.fillStyle=isOff?'#e8687f':['SPECIAL_DAY_NO_OT','SPECIAL_NIGHT_NO_OT'].includes(shift.type)?'#26343a':shift.type==='DAY'||(shift.type==='NO_OT'&&shift.origType==='DAY')?'#424242':'#fff';
        c.font='22px sans-serif';c.textAlign='center';c.fillText(labels[shift.type]||shift.name,x+60,y+80);c.textAlign='left';
        if(includeMemos&&dayMemos[key]){
            c.fillStyle='#59636e';c.font='15px sans-serif';
            scheduleMemoLines(c,dayMemos[key],100,3).forEach((line,n)=>c.fillText(line,x+10,y+120+n*18));
        }
    });
    canvas.toBlob(blob=>{
        if(!blob){document.getElementById('share-status').textContent='이미지를 만들지 못했어요. 다시 시도해 주세요.';return;}
        sendScheduleFile(new File([blob],filename,{type:'image/png'}));
    },'image/png');
}

function scheduleMemoLines(context,text,width,limit) {
    const lines=[];
    const normalized=text.trim().replace(/\r\n?/g,'\n');
    const chars=typeof Intl.Segmenter==='function'?[...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(normalized)].map(s=>s.segment):Array.from(normalized);
    let line='',truncated=false;
    for(const char of chars){
        if(char==='\n'||(line&&context.measureText(line+char).width>width)){
            lines.push(line);line='';
            if(lines.length===limit){truncated=true;break;}
            if(char==='\n')continue;
        }
        line+=char;
    }
    if(line&&lines.length<limit)lines.push(line);
    if(truncated){
        const last=Array.from(lines[limit-1]);
        while(last.length&&context.measureText(last.join('')+'…').width>width)last.pop();
        lines[limit-1]=last.join('')+'…';
    }
    return lines;
}

