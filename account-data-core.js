(function (root) {
    'use strict';
    const keys = ['shift_salary_config_master','shift_active_group','shift_day_memos','shift_day_memo_items_v1','shift_day_stickers','shift_day_events','shift_overrides_A','shift_overrides_B','shift_overrides_C','shift_payroll_sms_reference_v1','shift_bonus_sms_reference_v1'];
    const types = new Set(['DAY','NIGHT','OFF','SPECIAL_DAY','SPECIAL_NIGHT','SPECIAL_DAY_NO_OT','SPECIAL_NIGHT_NO_OT','LEAVE','NO_OT','HALF_PRE','HALF_POST','UNPAID_HALF_PRE','UNPAID_HALF_POST','UNPAID_OFF','FORCED_OFF']);
    const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
    function dateOK(x) { return typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && Number.isFinite(Date.parse(x+'T00:00:00Z')) && new Date(x+'T00:00:00Z').toISOString().slice(0,10) === x; }
    function normalizeWageRates(value) {
        if (!object(value) || Object.keys(value).length > 1000) return undefined;
        const rates = {};
        for (const [day, rate] of Object.entries(value)) {
            if (day !== 'initial' && !/^\d{4}-(01|04)-01$/.test(day)) continue;
            if (!object(rate) || Object.keys(rate).length !== 2) continue;
            if (!['baseHourly', 'ordinaryHourly'].every(k => Object.hasOwn(rate, k) &&
                Number.isSafeInteger(rate[k]) && rate[k] >= 0 && rate[k] <= 1000000000)) continue;
            rates[day] = {baseHourly: rate.baseHourly, ordinaryHourly: rate.ordinaryHourly};
        }
        return Object.keys(rates).length ? rates : undefined;
    }
    function normalize(input) {
        if (!object(input) || Object.keys(input).some(k => !keys.includes(k))) throw Error('저장할 데이터 형식을 확인하세요.');
        const result = Object.fromEntries(keys.map(k => [k,null]));
        for (const key of keys) {
            const value = input[key];
            if (value === null || value === undefined) continue;
            if (key === 'shift_active_group') {
                if (!['A','B','C'].includes(value)) throw Error('근무조를 확인하세요.');
                result[key] = value; continue;
            }
            if (!object(value)) throw Error('저장할 설정 형식을 확인하세요.');
            const safe = {};
            if (key === 'shift_salary_config_master') {
                const allowed = ['hireDate','employmentMonth','totalLeave','leaveByYear','leaveManualYears','baseHourly','ordinaryHourly','baseHours','dutyPay','fixedAllowances','seniorityPay','seniorityPayOverride','applyRetroPay','holidayBonus','holidayWorkPay','datedWageRates','datedGroups'];
                if (Object.keys(value).some(k => !allowed.includes(k))) throw Error('알 수 없는 급여 설정입니다.');
                for (const [k,v] of Object.entries(value)) {
                    if (k === 'employmentMonth') continue;
                    else if (k === 'hireDate') { if (v !== '' && !dateOK(v)) throw Error('입사일을 확인하세요.'); }
                    else if (k === 'applyRetroPay') { if (typeof v !== 'boolean') throw Error('수당 설정을 확인하세요.'); }
                    else if(k === 'seniorityPayOverride') { if(!Number.isSafeInteger(v)||v<0||v>1000000000)throw Error('근속수당 금액을 확인하세요.'); }
                    else if (k === 'datedGroups') {
                        if (!object(v) || !Object.hasOwn(v, 'initial') || Object.keys(v).length > 1000 ||
                            Object.entries(v).some(([day,group]) => (day !== 'initial' && !dateOK(day)) || !['A','B','C'].includes(group))) {
                            throw Error('근무조와 적용 시작일을 확인해 주세요.');
                        }
                        safe[k] = {...v};
                        continue;
                    }
                    else if (k === 'datedWageRates') {
                        const rates = normalizeWageRates(v);
                        if (rates) safe[k] = rates;
                        continue;
                    }
                    else if(k === 'holidayWorkPay') {
                        if(!object(v)||Object.keys(v).length>3||Object.keys(v).some(group=>!['A','B','C'].includes(group))||Object.values(v).some(days=>!object(days)||Object.keys(days).length>1000||Object.entries(days).some(([day,n])=>!dateOK(day)||!Number.isSafeInteger(n)||n<0||n>1000000000)))throw Error('명절근무수당의 날짜와 금액을 확인하세요.');
                    }
                    else if(k === 'fixedAllowances') {
                        const keys=['qualification','job','family','duty','legacy'];
                        if(!object(v)||Object.keys(v).length!==5||!keys.every(n=>Number.isSafeInteger(v[n])&&v[n]>=0&&v[n]<=1000000000)||Object.values(v).reduce((a,b)=>a+b,0)!==value.dutyPay)throw Error('수당 금액을 확인하세요.');
                    }
                    else if (k === 'leaveManualYears') {
                        if (!object(v) || Object.keys(v).length > 100 || Object.entries(v).some(([year,manual]) => !/^\d{4}$/.test(year) || manual !== true)) throw Error('연차 수동 설정을 확인하세요.');
                    }
                    else if (k === 'leaveByYear') {
                        if (!object(v) || Object.keys(v).length > 100 || Object.entries(v).some(([year,n]) => !/^\d{4}$/.test(year) || !Number.isFinite(n) || n < 0 || n > 366)) throw Error('연차 설정을 확인하세요.');
                    } else if (!Number.isFinite(v) || v < 0 || v > 1000000000) throw Error('급여 설정을 확인하세요.');
                    safe[k] = v;
                }
            } else if (['shift_payroll_sms_reference_v1','shift_bonus_sms_reference_v1'].includes(key)) {
                if(value.model==='monthly-insurance'){if(key!=='shift_payroll_sms_reference_v1'||Object.keys(value).length!==6||Object.keys(value).some(k=>!['rate','model','fixedInsurance','taxRate','employmentRate','otherFixed'].includes(k))||!['rate','taxRate','employmentRate'].every(k=>Number.isFinite(value[k])&&value[k]>=0&&value[k]<=1)||!['fixedInsurance','otherFixed'].every(k=>Number.isSafeInteger(value[k])&&value[k]>=0&&value[k]<=1000000000)||value.taxRate+value.employmentRate>1)throw Error('공제 기준을 확인하세요.');Object.assign(safe,value);}
                else if (Object.keys(value).length === 1 && Number.isFinite(value.rate) && value.rate >= 0 && value.rate <= 1) safe.rate=value.rate;
                else {
                    if (Object.keys(value).some(k => !['gross','total'].includes(k)) || !Number.isSafeInteger(value.gross) || value.gross <= 0 || value.gross > 1000000000 || !Number.isSafeInteger(value.total) || value.total < 0 || value.total > value.gross) throw Error('공제 기준을확인하세요.');
                    safe.rate = value.total / value.gross;
                }
            } else {
                if (Object.keys(value).length > 10000) throw Error('저장할 날짜가 너무 많습니다.');
                for (const [date,v] of Object.entries(value)) {
                    if (!dateOK(date)) throw Error('저장할 날짜를 확인하세요.');
                    if (key === 'shift_day_memos') { if (typeof v !== 'string' || v.length > 16000) throw Error('메모가 너무 깁니다.'); }
                    else if (key === 'shift_day_memo_items_v1') {
                        if (!object(v) || Object.keys(v).length > 50 || Object.entries(v).some(([id,note]) => !/^[a-z0-9-]{1,80}$/.test(id) || typeof note !== 'string' || !note.trim() || note !== note.trim()) || Object.values(v).join('\n\n').length > 16000) throw Error('메모의 개수와 길이를 확인하세요.');
                        safe[date] = {...v}; continue;
                    }
                    else if (key === 'shift_day_stickers') { if (!['soju','beer','kimchi-stew','pork-belly','chicken','gukbap','baeksuk','doenjang-stew','tteokbokki','jajangmyeon','kimchi-rice','gimbap','jjamppong'].includes(v)) throw Error('스티커를 확인하세요.'); }
                    else if (key === 'shift_day_events') {
                        if (!object(v) || Object.keys(v).length > 50) throw Error('하루에 일정을 50개까지 저장할 수 있어요.');
                        const events = {};
                        for (const [id,e] of Object.entries(v)) {
                            const fields=['title','start','end','allDay','location','notes','reminder'];
                            const timeOK=t=>typeof t==='string' && /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(t) && dateOK(t.slice(0,10));
                            if (!/^[a-z0-9-]{1,80}$/.test(id) || !object(e) || (Object.keys(e).length<fields.length || Object.keys(e).length>fields.length+4) || fields.some(k=>!Object.hasOwn(e,k)) || Object.keys(e).some(k=>!fields.includes(k)&&!['memoId','repeat','done','checklist'].includes(k)) || (Object.hasOwn(e,'memoId')&&(typeof e.memoId!=='string'||!/^[a-z0-9-]{1,80}$/.test(e.memoId))) || typeof e.title!=='string' || !e.title.trim() || e.title.length>120 || !timeOK(e.start) || !timeOK(e.end) || e.start.slice(0,10)!==date || typeof e.allDay!=='boolean' || (e.allDay ? e.end<e.start || !e.start.endsWith('T00:00') || !e.end.endsWith('T00:00') : e.end<=e.start) || typeof e.location!=='string' || e.location.length>300 || typeof e.notes!=='string' || e.notes.length>4000 || ![null,0,5,10,30,60,1440].includes(e.reminder)) throw Error('일정의 제목과 시작·종료 시간을 확인해 주세요.');
                            if(Object.hasOwn(e,'repeat')&&(!object(e.repeat)||Object.keys(e.repeat).length!==2||!['daily','weekly','monthly','yearly'].includes(e.repeat.frequency)||!Object.hasOwn(e.repeat,'until')||(e.repeat.until!==null&&(!dateOK(e.repeat.until)||e.repeat.until<e.start.slice(0,10)))))throw Error('반복 주기와 종료 날짜를 확인해 주세요.');
                            // `done` lists the finished occurrence dates; `checklist` holds small to-do items.
                            if(Object.hasOwn(e,'done')&&(!Array.isArray(e.done)||e.done.length>400||e.done.some(d=>!dateOK(d)||d<e.start.slice(0,10)||(!e.repeat&&d!==e.start.slice(0,10)))||new Set(e.done).size!==e.done.length))throw Error('일정 완료 기록을 확인해 주세요.');
                            if(Object.hasOwn(e,'checklist')&&(!Array.isArray(e.checklist)||e.checklist.length>30||e.checklist.some(c=>!object(c)||Object.keys(c).length!==3||typeof c.id!=='string'||!/^[a-z0-9-]{1,40}$/.test(c.id)||typeof c.text!=='string'||!c.text.trim()||c.text.length>120||typeof c.done!=='boolean')||new Set(e.checklist.map(c=>c.id)).size!==e.checklist.length))throw Error('일정 체크리스트를 확인해 주세요.');
                            const event={...e,title:e.title.trim()};
                            if(Object.hasOwn(e,'done')){if(e.done.length)event.done=[...e.done].sort();else delete event.done;}
                            if(Object.hasOwn(e,'checklist')){if(e.checklist.length)event.checklist=e.checklist.map(c=>({id:c.id,text:c.text.trim(),done:c.done}));else delete event.checklist;}
                            events[id]=event;
                        }
                        safe[date]=events; continue;
                    }
                    else if (!types.has(v) && !['HALF_LEAVE','UNPAID_HALF'].includes(v)) throw Error('근무 변경을 확인하세요.');
                    safe[date] = key === 'shift_day_memos' ? v : v === 'HALF_LEAVE' ? 'HALF_POST' : v === 'UNPAID_HALF' ? 'UNPAID_HALF_POST' : v;
                }
            }
            result[key] = safe;
        }
        if (JSON.stringify(result).length > 180000) throw Error('저장할 데이터가 너무 큽니다.');
        return result;
    }
    function stable(value) {
        if (object(value)) return '{'+Object.keys(value).sort().map(k => JSON.stringify(k)+':'+stable(value[k])).join(',')+'}';
        return JSON.stringify(value);
    }
    const equal = (a,b) => stable(a) === stable(b);
    function merge(base, local, remote) {
        const conflicts = [];
        // An older client has only a single group field. If it changes at the
        // same time as a transfer, neither side can infer a safe effective date.
        const schedule = data => data?.shift_salary_config_master?.datedGroups;
        const legacyChange = (first, second) =>
            !schedule(base) && !!schedule(first) && !schedule(second) &&
            second?.shift_active_group !== base?.shift_active_group &&
            second?.shift_active_group !== first?.shift_active_group;
        if (legacyChange(local, remote) || legacyChange(remote, local))
            conflicts.push('shift_salary_config_master.datedGroups');
        function visit(b,l,r,path) {
            if (equal(l,r) || equal(b,r)) return l;
            if (equal(b,l)) return r;
            if (path === 'shift_salary_config_master.datedGroups' || path.startsWith('shift_salary_config_master.datedWageRates.')) {
                conflicts.push(path);
                return l;
            }
            if ((object(b) || b == null) && object(l) && object(r)) {
                b = b || {};
                const out = {};
                // The breakdown and its total are one value when merging two devices.
                const allowanceBundle=path==='shift_salary_config_master'&&(b.fixedAllowances||l.fixedAllowances||r.fixedAllowances);
                if(allowanceBundle){
                    const pick=o=>Object.fromEntries(['dutyPay','fixedAllowances'].filter(k=>Object.hasOwn(o,k)).map(k=>[k,o[k]]));
                    const bp=pick(b),lp=pick(l),rp=pick(r);
                    if(equal(lp,rp)||equal(bp,rp))Object.assign(out,lp);
                    else if(equal(bp,lp))Object.assign(out,rp);
                    else {conflicts.push(path+'.fixedAllowances');Object.assign(out,lp);}
                }
                for (const key of new Set([...Object.keys(b),...Object.keys(l),...Object.keys(r)])) {
                    if(allowanceBundle&&['dutyPay','fixedAllowances'].includes(key))continue;
                    const v = visit(b[key],l[key],r[key],path ? path+'.'+key : key);
                    if (v !== undefined) out[key] = v;
                }
                if (path === 'shift_salary_config_master.datedWageRates' && Object.keys(out).length > 1000) {
                    conflicts.push(path);
                    return l;
                }
                return out;
            }
            conflicts.push(path); return l;
        }
        return { data:visit(base,local,remote,''), conflicts };
    }
    function meaningful(data) {
        return Object.entries(data).some(([key,v]) => {
            if (v === null || key === 'shift_active_group') return false;
            if (key === 'shift_salary_config_master') return !!v.datedGroups || !!v.datedWageRates || Object.hasOwn(v,'seniorityPayOverride') || Object.values(v.holidayWorkPay||{}).some(days=>Object.keys(days).length>0) || ['hireDate','totalLeave','baseHourly','ordinaryHourly','dutyPay','seniorityPay','holidayBonus','applyRetroPay'].some(k => !!v[k]) || Object.values(v.leaveByYear || {}).some(n => n > 0) || (v.baseHours !== undefined && v.baseHours !== 209);
            return object(v) && Object.keys(v).length > 0;
        });
    }
    const api = {keys,normalize,normalizeWageRates,equal,merge,meaningful};
    root.AccountDataCore = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
