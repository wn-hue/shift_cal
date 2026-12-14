'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const {handlerFor}=require('../api/lost-found')._test;
const now=Date.parse('2026-12-13T08:00:00+09:00'),origin='https://app.test';
let board, ver=0;
const store={async read(){return board?{...structuredClone(board),_etag:String(ver)}:null}, async write(_,next,etag){
 assert.equal(etag,board?String(ver):undefined);board=structuredClone(next);ver++;
}};
const h=handlerFor(store,{secret:'test-secret',origin,now:()=>now,session:r=>r.testUser});
const usr=(id,provider='google')=>({provider,sub:id,email:id+'@gmail.com',csrf:'csrf-'+id});
const a=usr('reviewa'),b=usr('reviewb'),ordinary=usr('ordinary');
async function api(user,body,queue=false,headers={}){
 const res={setHeader(){},end(data){this.data=JSON.parse(data)}};
 await h({method:body?'POST':'GET',testUser:user,url:'/api/lost-found'+(queue?'?moderation=1':''),
   headers:{origin,'content-type':'application/json','x-shift-csrf':user?.csrf,...headers},body},res);
 return res;
}
(async()=>{
 delete process.env.LOST_FOUND_MODERATORS;
 assert.equal((await api(a,null,true)).statusCode,403);
 process.env.LOST_FOUND_MODERATORS='ReviewA@gmail.com, reviewb@gmail.com';
 const id=crypto.randomUUID();
 assert.equal((await api(ordinary,{action:'create',id,type:'습득',place:'휴게실',itemType:'열쇠',storage:'현장'})).statusCode,200);
 const read=async u=>(await api(u,null,true)).data.items;
 const apply=async(item,decision,u=a,headers)=>api(u,{action:'moderate',id,revision:item.revision,decision},false,headers);
 assert.equal((await read(a)).length,0);
 assert.equal((await api(null,null,true)).statusCode,401);
 assert.equal((await api(a)).data.canModerate,true);
 assert.equal((await api(b)).data.canModerate,true);
 const report=async name=>api(usr(name),{action:'report',reason:'개인정보 노출',id});
 await report('guest1');
 const item=(await read(a))[0];
 assert.equal(item.pendingCount,1);
 assert.deepEqual(item.reportReasons,['개인정보 노출']);
 for(const field of ['owner','reports','email','csrf'])assert.equal(field in item,false);
 for(const u of [ordinary,usr('reviewa','apple'),usr('reviewb','trial'),{...a,sub:''},{...a,csrf:''},usr('reviewaa')]){
  assert.equal((await api(u,null,true)).statusCode,403);
  assert.equal((await apply(item,'hide',u)).statusCode,403);
 }
 assert.equal((await apply(item,'hide',a,{origin:'https://different.test'})).statusCode,403);
 assert.equal((await apply(item,'hide',a,{'x-shift-csrf':''})).statusCode,403);
 await report('guest2');
 assert.equal((await apply(item,'delete')).statusCode,409);
 const latest=(await read(b))[0];
 assert.equal(latest.pendingCount,2);
 assert.equal((await apply(latest,'hide',b)).statusCode,200);
 assert.equal((await api(null)).data.items.length,0);
 assert.equal((await apply(latest,'delete')).statusCode,409);
 assert.equal((await apply((await read(a))[0],'restore')).statusCode,200);
 assert.equal((await read(b)).length,0);
 assert.equal((await api(null)).data.items.length,1);
 await report('guest3');
 assert.equal((await apply((await read(a))[0],'resolve')).statusCode,200);
 assert.equal((await read(a)).length,0);
 await report('guest4');
 assert.equal((await apply((await read(b))[0],'delete')).statusCode,200);
 assert.equal((await api(null)).data.items.length,0);
 assert.equal(board.deleted[id].at,now);
 console.log('PASS moderation access, stale queue, hide/restore/resolve/delete and privacy');
})().catch(err=>{console.error(err);process.exitCode=1});
