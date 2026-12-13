const assert=require('node:assert/strict');
const C=require('../account-data-core.js');
const D=require('../lib/account-drive.js');
const R=require('../ios-app/NativeResources/routine-records-core.js');
const handler=require('../api/google-calendar.js');
const crypto=require('node:crypto');
const revision=()=>crypto.randomUUID().replace(/-/g,'');
const blank=C.normalize({});
const data=memos=>C.normalize({shift_day_memos:memos});
assert.throws(()=>C.normalize({oauth_token:'secret'}));
assert.throws(()=>C.normalize({shift_day_memos:{'2026-02-30':'bad'}}));
assert.throws(()=>C.normalize({shift_salary_config_master:{unknown:1}}));
assert.throws(()=>C.normalize({shift_payroll_sms_reference_v1:{gross:100,total:101}}));
for(const type of ['DAY','NIGHT','OFF'])assert.equal(C.normalize({shift_overrides_C:{'2026-10-01':type}}).shift_overrides_C['2026-10-01'],type);
assert.throws(()=>C.normalize({shift_overrides_C:{'2026-10-01':'INVALID'}}));
assert.throws(()=>C.normalize({shift_day_memos:{'2026-10-01':'x'.repeat(16001)}}));
assert.throws(()=>C.normalize(JSON.parse('{"__proto__":{"polluted":true}}')));
assert.equal(C.normalize({shift_overrides_C:{'2026-10-01':'HALF_LEAVE'}}).shift_overrides_C['2026-10-01'],'HALF_POST');
assert.ok(C.meaningful(C.normalize({shift_salary_config_master:{leaveByYear:{2026:12}}})));
assert.equal(C.meaningful(C.normalize({shift_salary_config_master:{baseHours:209,baseHourly:0}})),false);
const allowanceParts={qualification:10000,job:20000,family:0,duty:0,legacy:5000};
assert.deepEqual(C.normalize({shift_salary_config_master:{dutyPay:35000,fixedAllowances:allowanceParts}}).shift_salary_config_master.fixedAllowances,allowanceParts);
for(const bad of [{...allowanceParts,job:-1},{...allowanceParts,other:1},{...allowanceParts,legacy:0},{...allowanceParts,qualification:0.5}])assert.throws(()=>C.normalize({shift_salary_config_master:{dutyPay:35000,fixedAllowances:bad}}));
let merged=C.merge(blank,data({'2026-10-01':'a'}),data({'2026-10-02':'b'}));
assert.deepEqual(merged.conflicts,[]);assert.deepEqual(merged.data.shift_day_memos,{'2026-10-01':'a','2026-10-02':'b'});
assert.equal(C.merge(data({'2026-10-01':'base'}),data({'2026-10-01':'local'}),data({'2026-10-01':'remote'})).conflicts.length,1);
assert.deepEqual(C.merge(data({'2026-10-01':'a','2026-10-02':'b'}),data({'2026-10-02':'b'}),data({'2026-10-01':'a','2026-10-02':'c'})).data.shift_day_memos,{'2026-10-02':'c'});

// Independently changed allowances cannot produce a breakdown inconsistent with its total.
const salary=parts=>C.normalize({shift_salary_config_master:{dutyPay:Object.values(parts).reduce((a,b)=>a+b,0),fixedAllowances:parts}});
const initial=salary({qualification:0,job:0,family:0,duty:0,legacy:0}),left=salary({...allowanceParts,legacy:0}),right=salary({...allowanceParts,qualification:0,job:0,family:30000,legacy:0});
const salaryMerge=C.merge(initial,left,right);assert.equal(salaryMerge.conflicts.length,1);assert.deepEqual(C.normalize(salaryMerge.data).shift_salary_config_master,left.shift_salary_config_master);
const onlyDate=JSON.parse(JSON.stringify(initial));onlyDate.shift_salary_config_master.hireDate='2020-01-01';
const disjoint=C.merge(initial,left,onlyDate);assert.equal(disjoint.conflicts.length,0);assert.equal(C.normalize(disjoint.data).shift_salary_config_master.hireDate,'2020-01-01');

const fetchOriginal=global.fetch, stores=new Map();let calls=[],gate=null,disabled=false,paginated=false,grantDrive=false;
function store(token){if(!stores.has(token))stores.set(token,[]);return stores.get(token);}
const response=(data,status=200)=>new Response(JSON.stringify(data),{status});
global.fetch=async(url,options={})=>{
    const u=new URL(url);calls.push({url:u,options});
    if(u.hostname==='oauth2.googleapis.com'){
        const params=new URLSearchParams(options.body);
        if(params.get('grant_type')==='authorization_code')return response({access_token:'A',refresh_token:'A',scope:'openid email https://www.googleapis.com/auth/calendar.app.created https://www.googleapis.com/auth/calendar.calendarlist.readonly'+(grantDrive?' https://www.googleapis.com/auth/drive.appdata':'')});
        return response({access_token:params.get('refresh_token')});
    }
    if(u.hostname==='openidconnect.googleapis.com')return response({sub:'account-A',email:'fixture@example.com',email_verified:true});
    assert.equal(u.hostname,'www.googleapis.com');
    const token=options.headers.Authorization.replace('Bearer ','');
    if(disabled)return response({error:{errors:[{reason:'accessNotConfigured'}]}},403);
    const files=store(token);
    if(options.method==='POST') {
        const parts=options.body.split(/\r\n\r\n/);
        const metadata=JSON.parse(parts[1].split('\r\n')[0]),doc=JSON.parse(parts[2].split('\r\n')[0]);
        assert.deepEqual(metadata.parents,['appDataFolder']);
        const file={id:'file_'+revision(),size:Buffer.byteLength(JSON.stringify(doc)),appProperties:metadata.appProperties,doc};
        files.unshift(file);return response({id:file.id});
    }
    if(u.pathname==='/drive/v3/files') {
        assert.equal(u.searchParams.get('spaces'),'appDataFolder');
        const snapshot=files.map(({doc,...f})=>f);
        if(gate)await gate();
        if(paginated && !u.searchParams.get('pageToken'))return response({files:snapshot.slice(0,1),nextPageToken:'second'});
        return response({files:paginated?snapshot.slice(1):snapshot});
    }
    const file=files.find(f=>u.pathname.endsWith('/'+f.id));assert.ok(file);return response(file.doc);
};
class Res {
    headers={};statusCode=200;setHeader(k,v){this.headers[k]=v;}getHeader(k){return this.headers[k];}
    end(body=''){this.body=body;this.result=body?JSON.parse(body):null;}
}
const keys=['GOOGLE_CALENDAR_CLIENT_ID','GOOGLE_CALENDAR_CLIENT_SECRET','GOOGLE_CALENDAR_SESSION_SECRET','APP_URL'];
const oldEnv=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
const secret='synthetic-test-secret-abcdefghijklmnopqrstuvwxyz';
async function invoke(action,{drive=true,origin='https://shift.example',csrf='csrf',cookie=true,method='POST',body={},query=''}={}) {
    const sealed=handler._test.seal({sub:'account-A',email:'fixture@example.com',refresh:'A',drive,csrf:'csrf',exp:Date.now()+60000},secret);
    const res=new Res();await handler({url:'/api/google-calendar?action='+action+query,method,body,headers:{origin,'x-shift-csrf':csrf,cookie:cookie?'__Host-shiftcal-google='+sealed:''}},res);return res;
}
async function run(){try{
    // A pre-transfer app may edit wages, but it must not drop a future transfer.
    const groupToken='group-compat', crewKey='shift_salary_config_master';
    const datedGroups={initial:'C','2027-01-01':'B'};
    const modern=C.normalize({shift_active_group:'C',[crewKey]:{datedGroups,baseHourly:11111}});
    const firstCrew=revision(),nextCrew=revision();
    await D.write(groupToken,{revision:firstCrew,parents:[],data:modern});
    const older=C.normalize({shift_active_group:'C',[crewKey]:{baseHourly:12121}});
    const saved={revision:nextCrew,parents:[firstCrew],data:older};
    await D.write(groupToken,saved,{supportsGroupHistory:false});
    await D.write(groupToken,saved,{supportsGroupHistory:false}); // retry
    assert.deepEqual((await D.read(groupToken)).versions[0].data[crewKey],{datedGroups,baseHourly:12121});
    await assert.rejects(D.write(groupToken,{revision:revision(),parents:[nextCrew],data:{...older,shift_active_group:'A'}},
        {supportsGroupHistory:false}),e=>e.code==='GROUP_HISTORY_CONFLICT');
    assert.equal((await D.read(groupToken)).versions[0].revision,nextCrew);
    assert.deepEqual(await D.read('A'),{versions:[]});
    const r0=revision();await D.write('A',{revision:r0,parents:[],data:blank});
    const r1=revision(),r2=revision();
    // Both devices observe the same parent before either finishes uploading.
    let release;const barrier=new Promise(resolve=>release=resolve);let arrived=0;
    gate=async()=>{if(++arrived===2)release();await barrier;};
    await Promise.all([D.write('A',{revision:r1,parents:[r0],data:data({'2026-10-01':'device1'})}),D.write('A',{revision:r2,parents:[r0],data:data({'2026-10-02':'device2'})})]);
    gate=null;assert.equal((await D.read('A')).versions.length,2,'Concurrent writes retain both snapshots');
    await assert.rejects(D.write('A',{revision:revision(),parents:[r0],data:blank}),e=>e.status===412);
    const joined=revision();await D.write('A',{revision:joined,parents:[r1,r2],data:merged.data});
    assert.equal((await D.read('A')).versions[0].revision,joined);
    const count=store('A').length;await D.write('A',{revision:joined,parents:[r1,r2],data:merged.data});assert.equal(store('A').length,count);
    await assert.rejects(D.write('A',{revision:joined,parents:[r1,r2],data:blank}),e=>e.code==='CLOUD_REVISION');
    assert.equal((await D.read('B')).versions.length,0,'Accounts are isolated by OAuth token');
    paginated=true;assert.equal((await D.read('A')).versions[0].revision,joined);paginated=false;
    disabled=true;await assert.rejects(D.read('A'),e=>e.code==='DRIVE_SETUP');disabled=false;
    // Two offline phones can check different dates, and the record still
    // reaches a native phone after an older client saves its calendar.
    const id='aabbccdd-1234-4321-8765-123456789abc';
    const routine={id,name:'fixture',purpose:'habit',schedule:'daily',cue:'anytime',startDate:456,fasting:{plan:12,notifiesOnEnd:true}};
    const ledger=days=>({[id]:{routine,created:10,revision:10,days,localFastingStart:456}});
    assert.throws(()=>R.normalize(ledger({'2026-02-30':[11,1]})));
    const left=R.cloudOnly(ledger({'2026-11-09':[11,1],'2026-11-10':[13,0]}));
    const right=R.cloudOnly(ledger({'2026-11-10':[12,1],'2026-11-11':[15,2]}));
    assert.deepEqual(R.merge(left,right)[id].days,{'2026-11-09':[11,1],'2026-11-10':[13,0],'2026-11-11':[15,2]});
    assert.deepEqual(R.merge(left,right),R.merge(right,left));
    assert.deepEqual(R.merge(left,{[id]:{deleted:true}}),{[id]:{deleted:true}});
    assert.equal(R.restoreLocalFasts(left,right)[id].localFastingStart,undefined);
    assert.equal(R.restoreLocalFasts(left,ledger({}))[id].localFastingStart,456);
    const routineRev=revision();
    await D.write('R',{revision:routineRev,parents:[],data:blank,routines:ledger({'2026-11-09':[11,1]})},{includeSmallRoutines:true});
    let nativeRoutines=await D.read('R',null,true);
    assert.equal(nativeRoutines.routineSyncVersion,1);
    assert.equal(nativeRoutines.versions[0].routines[id].localFastingStart,undefined);
    assert.deepEqual(nativeRoutines.versions[0].routines[id].days,{'2026-11-09':[11,1]});
    assert.equal((await D.read('R')).versions[0].routines,undefined);
    const legacyRev=revision();
    await D.write('R',{revision:legacyRev,parents:[routineRev],data:data({'2026-11-09':'legacy calendar update'})});
    nativeRoutines=await D.read('R',null,true);
    assert.deepEqual(nativeRoutines.versions[0].routines[id].days,{'2026-11-09':[11,1]});
    assert.equal(nativeRoutines.versions[0].data.shift_day_memos['2026-11-09'],'legacy calendar update');
    const offDayLedger=R.cloudOnly({[id]:{...left[id],routine:{...routine,schedule:'offDays'}}});
    const firstOff=revision();
    const v2={includeSmallRoutines:true,supportsOffDays:true};
    await D.write('OFF',{revision:firstOff,parents:[],data:blank,routines:offDayLedger},v2);
    assert.deepEqual((await D.read('OFF',null,true)).versions[0].routines,{});
    assert.deepEqual((await D.read('OFF',null,true,true)).versions[0].routines,offDayLedger);
    const oldPhoneEdit={revision:revision(),parents:[firstOff],data:blank,routines:{[id]:{deleted:true}}};
    await D.write('OFF',oldPhoneEdit,{includeSmallRoutines:true});
    await D.write('OFF',oldPhoneEdit,{includeSmallRoutines:true});
    assert.deepEqual((await D.read('OFF',null,true,true)).versions[0].routines,offDayLedger);
    const removalRev=revision();
    await D.write('R',{revision:removalRev,parents:[legacyRev],data:blank,routines:{[id]:{deleted:true}}},{includeSmallRoutines:true});
    const staleRev=revision();
    await D.write('R',{revision:staleRev,parents:[removalRev],data:blank,routines:left},{includeSmallRoutines:true});
    assert.deepEqual((await D.read('R',null,true)).versions[0].routines,{[id]:{deleted:true}});
    process.env.GOOGLE_CALENDAR_CLIENT_ID='fixture';process.env.GOOGLE_CALENDAR_CLIENT_SECRET='fixture';
    process.env.GOOGLE_CALENDAR_SESSION_SECRET=secret;process.env.APP_URL='https://shift.example';
    calls=[];
    assert.equal((await invoke('cloud-read',{drive:false})).statusCode,403);
    assert.equal((await invoke('cloud-read',{csrf:'forged'})).statusCode,403);
    assert.equal((await invoke('cloud-read',{origin:'https://evil.example'})).statusCode,403);
    assert.equal((await invoke('cloud-read',{cookie:false})).statusCode,401);
    assert.equal(calls.length,0,'Unauthorized requests never reach Drive');
    const read=await invoke('cloud-read',{body:{userId:'account-B'}});
    assert.equal(read.result.versions[0].revision,joined,'Client-provided account ID has no authority');
    assert.ok(!read.body.includes('refresh'));
    assert.equal((await invoke('status',{method:'GET'})).result.cloudConnected,true);
    const login=await invoke('login',{method:'GET',query:'&storage=1'});
    const params=new URL(login.headers.Location).searchParams;
    assert.ok(params.get('scope').includes('https://www.googleapis.com/auth/drive.appdata'));
    assert.equal(params.get('include_granted_scopes'),'false');
    const flow=handler._test.unseal(login.headers['Set-Cookie'][0].split(';')[0].split('=')[1],secret);
    assert.equal(flow.storage,true);assert.equal(flow.state,params.get('state'));
    const callbackReq={url:'/api/google-calendar?action=callback&code=fixture&state='+params.get('state'),method:'GET',headers:{cookie:login.headers['Set-Cookie'][0].split(';')[0]}};
    let callback=new Res();await handler(callbackReq,callback);assert.match(callback.headers.Location,/reason=DRIVE_PERMISSION/);
    grantDrive=true;callback=new Res();await handler(callbackReq,callback);
    assert.equal(callback.headers.Location,'https://shift.example/?cloud=connected');
    const sessionCookie=callback.headers['Set-Cookie'].find(c=>c.startsWith('__Host-shiftcal-google='));
    assert.equal(handler._test.unseal(sessionCookie.split(';')[0].split('=')[1],secret).drive,true);
    console.log('PASS: account schema/privacy, merge/deletion, immutable race retention, stale rejection, fork resolution, idempotency, pagination, account isolation, Drive setup errors, OAuth storage scope and CSRF enforcement.');
}finally{global.fetch=fetchOriginal;for(const k of keys){if(oldEnv[k]===undefined)delete process.env[k];else process.env[k]=oldEnv[k];}}}
run().catch(e=>{console.error(e);process.exit(1);});

assert.deepEqual(C.normalize({shift_bonus_sms_reference_v1:{gross:1000000,total:50000}}).shift_bonus_sms_reference_v1,{rate:0.05});
assert.throws(()=>C.normalize({shift_bonus_sms_reference_v1:{gross:100,total:101}}));

const manualLeave={shift_salary_config_master:{hireDate:'2026-06-16',leaveByYear:{2026:0},leaveManualYears:{2026:true}}};
assert.deepEqual(C.normalize(manualLeave).shift_salary_config_master,manualLeave.shift_salary_config_master);
for(const leaveManualYears of [{2026:false},{2026:1},{invalid:true}])assert.throws(()=>C.normalize({shift_salary_config_master:{leaveManualYears}}));

// Stickers participate in account snapshots and per-date three-way merging.
const stickers=value=>C.normalize({shift_day_stickers:value});
assert.equal(C.normalize({}).shift_day_stickers,null);
for(const id of ['soju','beer','kimchi-stew','pork-belly','chicken','gukbap'])assert.equal(stickers({'2026-10-03':id}).shift_day_stickers['2026-10-03'],id);
assert.throws(()=>stickers({'2026-02-30':'soju'}));assert.throws(()=>stickers({'2026-10-03':'<script>'}));assert.throws(()=>stickers({'2026-10-03':['beer']}));
assert.deepEqual(C.merge(stickers({}),stickers({'2026-10-03':'soju'}),stickers({'2026-10-04':'beer'})).data.shift_day_stickers,{'2026-10-03':'soju','2026-10-04':'beer'});
assert.deepEqual(C.merge(stickers({'2026-10-03':'soju'}),stickers({}),stickers({'2026-10-03':'soju','2026-10-04':'beer'})).data.shift_day_stickers,{'2026-10-04':'beer'});

for(const n of[0,70000]){const data=C.normalize({shift_salary_config_master:{seniorityPayOverride:n}});assert.equal(data.shift_salary_config_master.seniorityPayOverride,n);assert(C.meaningful(data));}
for(const n of[-1,1.5,1000000001,'70000',null])assert.throws(()=>C.normalize({shift_salary_config_master:{seniorityPayOverride:n}}));
