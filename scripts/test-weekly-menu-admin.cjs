'use strict';
const assert=require('node:assert/strict');
const {randomBytes}=require('node:crypto');
const {createWeeklyMenus, KEY}=require('../lib/weekly-menu-service.cjs');
const {extractSchedule}=require('../lib/today-menu.cjs');
const {seal}=require('../api/google-calendar')._test;
const fixture=require('./fixtures/menu-layout.json');
const realTime=Date.now;
async function test(data) {
    const rows=extractSchedule(data), monday=rows[7].date;
    let now=Date.parse(monday+'T10:00:00+09:00');
    Date.now=()=>now;
    const secret=process.env.GOOGLE_CALENDAR_SESSION_SECRET=randomBytes(32).toString('base64url');
    process.env.MEAL_MENU_ADMINS='first@gmail.com,second@gmail.com';
    process.env.MEAL_KEYWORDS_CRON_SECRET='test-key';
    function session(sub,native=false,provider='google'){
        const exp=now+3600000;
        const signed=seal({sub,csrf:sub+'-csrf',email:sub+'@gmail.com',exp},secret,'google-session');
        const headers={'content-type':'application/json','x-shift-csrf':sub+'-csrf'};
        if(native)headers.authorization='Bearer '+seal({session:signed,provider,exp},secret,'native-bearer');
        else Object.assign(headers,{cookie:'__Host-shiftcal-google='+signed,origin:'https://20261104.xyz'});
        return headers;
    }
    const a=session('first'), b=session('second',true), other=session('guest');
    let state=null, current=rows.slice(0,7), parses=0, writes=0, beforeWrite;
    const store={
        async read(path){assert.equal(path,KEY);return structuredClone(state);},
        async write(path,object,etag){
            assert.equal(path,KEY);
            if(beforeWrite){const fn=beforeWrite;beforeWrite=null;await fn();}
            if(state?._etag!==etag)throw Object.assign(new Error('conflict'),{name:'BlobPreconditionFailedError'});
            state={...structuredClone(object),_etag:String(++writes)};
        }
    };
    const service=createWeeklyMenus({store,requireActive:async()=>{},clock:()=>now,
        loadHR:async()=>{if(!current)throw Error('offline');return current;},
        parsePdf:async bytes=>{parses++;if(process.env.MENU_TEST_FILE)return require('../api/today-menu').parsePdf(bytes);return data;}});
    async function run(headers,action,body,code=200,date=monday,feature='admin') {
        const res={status(n){this.code=n;return this;},json(o){this.body=o;}};
        await service.handle({headers,query:{feature,action,date},method:body?'POST':'GET',body},res);
        assert.equal(res.code,code,action+' '+res.code+' '+res.body.message);
        return res.body;
    }
    const input={pdf:Buffer.from(process.env.MENU_TEST_FILE?require('fs').readFileSync(process.env.MENU_TEST_FILE):'%PDF-test').toString('base64')};
    for(const user of [{},other,session('first',true,'apple')]){
        assert.deepEqual(await run(user,'status'),{canManage:false});
        await run(user,'preview',input,403);
    }
    assert.equal(parses,0);
    for(const user of [a,b]){
        const s=await run(user,'status');
        assert.equal(s.canManage,true);assert.equal(s.count,7);assert.equal(s.csrf,user['x-shift-csrf']);
        assert.equal(s.menus[0].source,'missing');
    }
    await run({...a,origin:'https://example.com'},'preview',input,403);
    await run({...a,'x-shift-csrf':''},'preview',input,403);
    await run(a,'preview',{pdf:Buffer.from('invalid').toString('base64')},400);
    await run(a,'preview',{pdf:'A'.repeat(4194305)},413);
    const next=new Date(Date.parse(monday)+7*86400000).toISOString().slice(0,10);
    await run(a,'preview',input,422,next);
    const first=await run(a,'preview',input), second=await run(b,'preview',input);
    assert.equal(state.menus.length,7);
    assert.equal(first.menus.length,7);
    assert(first.menus.every(m=>m.meals.length===4&&m.source==='manual'));
    await run(b,'publish',{previewId:first.previewId},409);
    const published=await run(a,'publish',{previewId:first.previewId});
    assert.equal(published.count,7);
    assert.equal(state.menus.length,14);
    assert(!JSON.stringify(state).match(/@gmail|%PDF-|previewId|csrf/));
    await run(b,'publish',{previewId:second.previewId},409);
    const otherDate=rows[9].date;
    const view=await run({},null,null,200,otherDate,'');
    assert.equal(view.source,'manual');assert.equal(view.revision,published.revision);
    assert.equal((await run({},null,null,200,monday,'revision')).revision,published.revision);
    const stale=await run(b,'preview',input);
    now+=1000;current=[rows[7]];
    beforeWrite=()=>service.sync(true);
    await run(b,'publish',{previewId:stale.previewId},409);
    let mixed=await run(a,'status');
    assert.equal(mixed.count,6);assert.equal(mixed.menus[0].source,'hr');
    assert.equal(mixed.menus[1].source,'manual');
    const draft=await run(b,'preview',input);
    const updated=await run(b,'publish',{previewId:draft.previewId});
    assert.equal(updated.menus[0].source,'hr');assert.equal(updated.menus[1].source,'manual');
    now+=901000;await run(b,'publish',{previewId:draft.previewId},409);
    current=null;
    assert.equal((await service.sync()).revision,mixed.revision);
    await run({},null,{},403,monday,'hr-refresh');
    current=rows;
    const final=await run({authorization:'Bearer test-key'},null,{},200,monday,'hr-refresh');
    assert.notEqual(final.revision,mixed.revision);
    now+=1000;assert.equal((await service.sync(true)).revision,final.revision);
    assert.equal((await run(b,'status')).count,0);
    await run(a,'preview',input,409);
    console.log('PASS',monday,'Google web/native, deny by default, CSRF, preview, stale publication, CAS, outage, partial/full HR, revisions');
}
(async()=>test(process.env.MENU_TEST_FILE?await require('../api/today-menu').parsePdf(require('fs').readFileSync(process.env.MENU_TEST_FILE)):fixture))().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>Date.now=realTime);
