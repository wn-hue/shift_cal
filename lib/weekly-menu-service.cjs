'use strict';

// One versioned record for both sources. Store the parsed meal rows only.
// Per-date HR precedence is applied inside the conditional write as well as on read.
const {createHash, randomUUID} = require('node:crypto');
const {menuDate, extractSchedule, SOURCE_URL} = require('./today-menu.cjs');
const {validSnapshot, isDate, PUBLISHED_PATH:KEY, publishedResponse} = require('./prepared-meal.cjs');
const {storage, update} = require('./parking-store');
const erasure = require('./account-erasure');
const {trusted} = require('./app-origins');
const HR_AGE = 5 * 60000, DAY = 86400000, PDF_LIMIT = 3 * 1024 * 1024;
const meals = ['조식','중식','석식','야식'];
const reject = (code, message) => { throw Object.assign(new Error(message), {mealCode:code}); };
const shift = (date, days) => new Date(Date.parse(date) + days * DAY).toISOString().slice(0,10);
const monday = date => shift(date, -((new Date(date).getUTCDay()+6)%7));
const digest = rows => createHash('sha256').update(JSON.stringify(rows)).digest('hex');
const emptyDay = date => ({status:'not_published', date, source:'missing', meals:[], sourceUrl:SOURCE_URL,
    message:'이 날짜에 확인된 식단이 없어요.'});
function valid(rows) {
    return validSnapshot({schema:1, checkedAt:new Date(0).toISOString(), etag:null, lastModified:null, menus:rows}) &&
        rows.every(row=>row.meals.every((meal,i)=>meal.name===meals[i] && meal.groups.length && meal.groups.length<=12 &&
            meal.groups.every(group=>group.items.length && group.items.every(s=>s.trim() && !/[<>]/.test(s))))) &&
        Buffer.byteLength(JSON.stringify(rows)) < 175000;
}
function weekRows(doc, start) {
    return Array.from({length:7}, (_,i)=>{
        const date=shift(start,i);
        return doc?.menus?.find(m=>m.date===date) || emptyDay(date);
    });
}
function merge(old, rows, source, now) {
    const today=menuDate(new Date(now));
    const earliest=shift(today,-31), latest=shift(today,31);
    const byDate=new Map((old?.menus||[]).map(m=>[m.date,m]));
    for(const m of rows) {
        if(source==='manual' && byDate.get(m.date)?.source==='hr') continue;
        byDate.set(m.date,{...m,source});
    }
    const menus=Array.from(byDate.values()).filter(m=>m.date>=earliest && m.date<=latest)
        .sort((a,b)=>a.date.localeCompare(b.date));
    if (Buffer.byteLength(JSON.stringify(menus))>700000) reject(413,'저장할 식단이 너무 커요.');
    const revision=digest(menus);
    return {...old, menus, revision, changedAt:revision===old?.revision?old.changedAt:now};
}
function googleUser(req, secret) {
    if(!secret)return null;
    const {unseal,validGoogleSession,readGoogleSession}=require('../api/google-calendar')._test;
    let session;
    if(req.headers.authorization) {
        const token = /^Bearer ([A-Za-z0-9_-]+)$/.exec(req.headers.authorization);
        if(!token)return null;
        const wrapper=unseal(token[1], secret,'native-bearer',{allowLegacy:true});
        if(!wrapper || wrapper.provider!=='google' || typeof wrapper.session!=='string' ||
           Object.keys(wrapper).some(k=>!['session','provider','exp'].includes(k)))return null;
        session=unseal(wrapper.session,secret,'google-session',{allowLegacy:true});
    } else {
        session=readGoogleSession(req,secret);
    }
    if(!validGoogleSession(session)||typeof session.email!=='string'||session.session!==undefined)return null;
    const email=session.email.trim().toLowerCase();
    const permitted=(process.env.MEAL_MENU_ADMINS||'').split(',').map(s=>s.trim().toLowerCase());
    if(!/^[a-z0-9.]+@gmail\.com$/.test(email)||!permitted.includes(email))return null;
    return {...session,provider:'google'};
}
function createWeeklyMenus({store=storage, clock=Date.now, loadHR, parsePdf, requireActive=erasure.requireActive}){
    let pending, nextRetry = 0;
    async function sync(force=false) {
        if(pending)return pending;
        pending=(async()=>{
            const before=await store.read(KEY);
            const now=clock();
            if(!force && before?.hrCheckedAt && now-before.hrCheckedAt<HR_AGE)return before;
            let rows;
            try {
                rows=await loadHR();
                if(!valid(rows))throw Error('MENU_LAYOUT');
            }catch(error) {
                // A network outage or an incomplete file never clears a published meal.
                if(!force && before?.menus?.length)return before;
                throw error;
            }
            return update(store,KEY,old=>{
                if(old?.hrCheckedAt && old.hrCheckedAt>=now)return null;
                const doc=merge(old,rows,'hr',now);
                doc.hrCheckedAt=now;
                return doc;
            });
        })().finally(()=>{pending=null;});
        return pending;
    }
    async function read() {
        const doc=await store.read(KEY);
        if(!doc?.menus?.length)return sync();
        // Keep serving the last known meals while recovering a missed scheduled check.
        if (clock()-(doc.hrCheckedAt||0)>HR_AGE+30000 && clock()>=nextRetry && !pending) {
            nextRetry=clock()+60000;
            require('@vercel/functions').waitUntil(sync().catch(()=>{}));
        }
        return doc;
    }
    async function admin(req,res){
        const {action,date}=req.query;
        const status=action==='status' && req.method==='GET';
        if(!status && !(req.method==='POST' && ['preview','publish'].includes(action)))
            reject(405,'지원하지 않는 요청이에요.');
        const secret=process.env.GOOGLE_CALENDAR_SESSION_SECRET;
        const user=googleUser(req, secret);
        if(!user){
            if(status)return res.status(200).json({canManage:false});
            reject(403,'식단 관리 권한이 없어요.');
        }
        if(!status && (((!req.headers.authorization || req.headers.origin) && !trusted(req.headers.origin)) ||
            !/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||'') ||
            !req.headers['x-shift-csrf'] || req.headers['x-shift-csrf']!==user.csrf))
            reject(403,'관리자 계정을 다시 확인해 주세요.');
        await requireActive(user,secret);
        if(!isDate(date))reject(400,'식단 날짜를 확인해 주세요.');
        const start=monday(date), current=monday(menuDate(new Date(clock())));
        if(start!==current && start!==shift(current,7)) {
            if(status)return res.status(200).json({canManage:false});
            reject(400,'이번 주 또는 다음 주 식단표를 선택해 주세요.');
        }
        const describe=(doc,additional={})=>{
            const menus=weekRows(doc,start);
            return res.status(200).json({canManage:true,csrf:user.csrf,weekStart:start,weekEnd:shift(start,6),
                menus,count:menus.filter(m=>m.source!=='hr').length,revision:doc?.revision||'',...additional});
        };
        if(status)return describe(await read().catch(()=>store.read(KEY)));
        let body=req.body;
        if(typeof body==='string'){try{body=JSON.parse(body);}catch{reject(400,'요청 내용을 확인해 주세요.');}}
        const {seal,unseal}=require('../api/google-calendar')._test;
        if(action==='preview'){
            const input=body?.pdf;
            if(typeof input!=='string'||!input)reject(400,'식단표 PDF를 선택해 주세요.');
            if(input.length>PDF_LIMIT*4/3)reject(413,'3MB 이하 PDF를 선택해 주세요.');
            const bytes=Buffer.from(input,'base64');
            if(bytes.length>PDF_LIMIT||bytes.toString('base64')!==input||bytes.subarray(0,5).toString()!=='%PDF-')
                reject(400,'PDF 파일을 확인해 주세요.');
            let rows;
            try{
                const data=await parsePdf(bytes);
                rows=extractSchedule(data,new Date(clock())).filter(m=>m.date>=start&&m.date<=shift(start,6));
            }catch {reject(422,'날짜와 끼니를 구분할 수 없어요. 회사 양식의 식단표를 선택해 주세요.');}
            if(rows.length!==7||rows.some((r,i)=>r.date!==shift(start,i))||!valid(rows))
                reject(422,'선택한 주의 월요일부터 일요일까지 네 끼가 있는 PDF를 선택해 주세요.');
            const doc=await store.read(KEY), existing=weekRows(doc,start);
            if(existing.every(m=>m.source==='hr'))reject(409,'해당 주는 회사 식단이 모두 등록돼 있어요.');
            // Stateless, purpose-bound preview. No file or drafts are persisted.
            const previewId=seal({sub:user.sub,week:start,base:digest(existing),rows,
                nonce:randomUUID(),exp:clock()+15*60000},secret,'meal-preview');
            return describe(merge(doc,rows,'manual',clock()),{previewId});
        }
        const token=body?.previewId;
        const draft=typeof token==='string'&&token.length<=260000&&unseal(token,secret,'meal-preview');
        if(!draft||draft.sub!==user.sub||draft.exp<=clock()||draft.week!==start||!valid(draft.rows))
            reject(409,'식단표를 다시 미리 본 후 등록해 주세요.');
        const guarded={read:path=>store.read(path),write:async(...args)=>{
            await requireActive(user,secret);
            return store.write(...args);
        }};
        const published=await update(guarded,KEY,doc=>{
            const existing=weekRows(doc,start);
            if(digest(existing)!==draft.base||existing.every(m=>m.source==='hr'))
                reject(409,'새 식단이 먼저 등록됐어요. 다시 확인해 주세요.');
            return merge(doc,draft.rows,'manual',clock());
        });
        const today=published.menus.find(m=>m.date===menuDate(new Date(clock())));
        if(today && store===storage) await require('./meal-weekly').saveMenu(today,store).catch(()=>{});
        return describe(published);
    }
    async function handle(req,res){
        const feature=req.query?.feature;
        try {
            if(feature==='admin')return await admin(req,res);
            if(feature==='hr-refresh'){
                const key=process.env.MEAL_KEYWORDS_CRON_SECRET;
                if(!key||req.method!=='POST'||req.headers.authorization!=='Bearer '+key)reject(403,'허용되지 않은 요청이에요.');
                const doc=await sync(true);
                const today=doc.menus.find(m=>m.date===menuDate(new Date(clock())));
                if(today && store===storage) await require('./meal-weekly').saveMenu(today,store).catch(()=>{});
                return res.status(200).json({revision:doc.revision,checkedAt:new Date(doc.hrCheckedAt).toISOString()});
            }
            if(req.method!=='GET')reject(405,'지원하지 않는 요청이에요.');
            const doc=await read();
            if(feature==='revision')return res.status(200).json({revision:doc.revision});
            const date=req.query?.date||menuDate(new Date(clock()));
            const menu=publishedResponse(doc,date);
            if(date===menuDate(new Date(clock()))&&menu.status==='ok')
                require('@vercel/functions').waitUntil(require('./meal-weekly').saveMenu(menu,store).catch(()=>{}));
            return res.status(200).json(menu);
        }catch(err){
            const code=err.mealCode||(err.code==='ACCOUNT_ERASED'?401:503);
            return res.status(code).json({status:'error',message:err.mealCode?err.message:'식단을 확인하지 못했어요. 잠시 후 다시 시도해 주세요.'});
        }
    }
    return {handle,sync,read};
}
module.exports={KEY,createWeeklyMenus,merge,weekRows};
