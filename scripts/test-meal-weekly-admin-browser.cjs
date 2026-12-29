'use strict';
// Run against the static app with CHECK_URL. All account and menu APIs are local fixtures.
const assert = require('node:assert/strict');
const {chromium,webkit}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const clock='2026-12-29T09:41:00+09:00';
const days=Array.from({length:7},(_,i)=>new Date(Date.UTC(2026,11,28+i)).toISOString().slice(0,10));
const csrf='csrf-test-only', previewId='preview-never-cache-this';
const fixture=Buffer.from('%PDF-1.7\n%fixture\n%%EOF');
const meal=(date,source)=>({
    date,source,checkedAt:clock,status:source==='missing'?'not_published':'ok',
    meals:source==='missing'?[]:['조식','중식','석식','야식'].map(name=>({
        name,groups:[
            {title:'한식',items:[(source==='hr'?'회사 ':'')+['돼지고기김치찌개','간장불고기','닭볶음탕','쇠고기무국'][['조식','중식','석식','야식'].indexOf(name)],'쌀밥','깍두기']},
            {title:'추가',items:[date===days[6]?'<b>추가 메뉴</b>':'누룽지죽']}
        ]
    }))
});
async function test(browser,name){
    const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,timezoneId:'Asia/Seoul'});
    await p.clock.install({time:new Date(clock)});
    p.setDefaultTimeout(5000);
    const errors=[],requests=[],l=selector=>p.locator(selector);
    const owner=id=>p.evaluate(owner=>window.dispatchEvent(new CustomEvent('shift-account-changed',{detail:{owner}})),id);
    const offer=()=>l('.wm-actions .wm-primary');
    const publish=()=>l('.wm-footer .wm-primary');
    const heading=text=>l('#wm-heading').filter({hasText:text}).waitFor();
    const upload=async(buffer=fixture)=>{
        const picker=p.waitForEvent('filechooser');
        await l('.wm-file').click();
        await (await picker).setFiles({name:'식단표.pdf',mimeType:'application/pdf',buffer});
    };
    const capture=async label=>{
        if(process.env.SCREENSHOTS_DIR) await p.waitForTimeout(400);
        assert(await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('#weekly-menu-dialog[open], .wm-strip, .wm-file')]
            .every(el=>el.scrollWidth<=el.clientWidth+1)),label+' must not scroll sideways');
        if(process.env.SCREENSHOTS_DIR) await p.screenshot({path:process.env.SCREENSHOTS_DIR+'/weekly-'+name+'-'+label+'.png'});
    };
    const setTheme=t=>p.evaluate(t=>{const el=document.querySelector('#pref-theme');el.value=t;el.dispatchEvent(new Event('change'));},t);
    p.on('pageerror',e=>errors.push(e.message));
    await p.addInitScript(()=>{
        localStorage.setItem('shift_active_group','C');
        localStorage.setItem('shift_onboarding_v1','{"status":"existing"}');
    });
    let allowed=false, revision='missing', registered=false, refuse=false, deny=false, offline=false;
    const getWeek=(preview=false)=>{
        const menus=days.map((date,i)=>meal(date,(i===0||revision==='all-hr')?'hr':preview||registered?'manual':'missing'));
        if (revision==='changed') menus[0].meals[0].groups[0].items[0]='새 회사 식단';
        return {canManage:true,csrf,weekStart:days[0],weekEnd:days[6],menus,count:menus.filter(m=>m.source!=='hr').length};
    };
    await p.route('**/api/**',async route=>{
        const req=route.request(), url=new URL(req.url());
        if(url.pathname==='/api/account' && url.searchParams.get('action')==='status')return route.fulfill({
            json:{configured:true,connected:true,cloudConnected:false,provider:'google',user:{id:'not-admin',email:'test@example.org'},csrf}
        });
        if(url.pathname==='/api/meal-votes')return route.fulfill({json:{
            date:days[1],mine:{},totals:Object.fromEntries(['조식','중식','석식','야식'].map(m=>[m,{up:0,down:0}])),
            weekly:{week:days[0],start:'2026-12-21',end:'2026-12-27',mostLiked:[{date:'2026-12-23',up:7,down:1,meal:'중식',items:['치즈돈가스']}],mostDisliked:[]}
        }});
        if(url.pathname!=='/api/today-menu')return route.fulfill({json:{configured:false}});
        const action=url.searchParams.get('action')||url.searchParams.get('feature')||'day';
        const date=url.searchParams.get('date');
        requests.push(action);
        if(action==='revision')return route.fulfill({json:{revision}});
        if(action==='day'){
            if(offline)return route.fulfill({status:500,json:{status:'error',message:'회사 식단을 확인하지 못했어요.'}});
            const menus=getWeek().menus;
            const menu=menus.find(m=>m.date===date)||meal(date,'missing');
            return route.fulfill({json:{...menu,menus:menus.filter(m=>m.status==='ok'),revision}});
        }
        if(action==='status')return route.fulfill({json:allowed?getWeek():{canManage:false}});
        assert.equal(date,days[1]);
        assert.equal(req.method(),'POST');
        assert.equal(req.headers()['x-shift-csrf'],csrf);
        assert.equal(req.headers()['origin'],url.origin);
        if(deny)return route.fulfill({status:403,json:{message:'권한이 없어요.'}});
        if(action==='preview'){
            assert.deepEqual(req.postDataJSON(),{pdf:fixture.toString('base64')});
            if(refuse)return route.fulfill({status:400,json:{message:'날짜를 다시 확인해 주세요.'}});
            return route.fulfill({json:{...getWeek(true),previewId}});
        }
        assert.equal(action,'publish');
        assert.deepEqual(req.postDataJSON(),{previewId});
        registered=true;revision='manual';
        return route.fulfill({json:getWeek()});
    });
    await p.goto(process.env.CHECK_URL||'http://127.0.0.1:8773');
    await l('#bnav-menu').click();
    await l('#today-menu-empty .wm-tray').waitFor();
    await l('.wm-favorite').filter({hasText:'치즈돈가스'}).waitFor();
    assert.equal(requests.includes('status'),true,'logged-in ordinary account checked via the server');
    assert.equal(await offer().count(),0);
    await capture('regular');
    allowed=true;
    await owner('admin');
    await offer().waitFor();
    await capture('admin');
    offline=true;
    await p.evaluate(()=>TodayMenu.load(true));
    await offer().waitFor(); // HR can be unreachable even when the admin service works.
    offline=false;
    await p.evaluate(()=>TodayMenu.load(true));
    await offer().click();
    await heading('주간 식단표 등록');
    await capture('picker');
    await upload(Buffer.from('not-a-pdf'));
    await l('.wm-notice').filter({hasText:'PDF 형식'}).waitFor();
    await upload(Buffer.alloc(3*1024*1024+1));
    await l('.wm-notice').filter({hasText:'3MB'}).waitFor();
    assert.equal(requests.includes('preview'),false);
    refuse=true;
    await upload();
    await l('.wm-notice').filter({hasText:'날짜를'}).waitFor();
    await capture('rejected');
    refuse=false;
    await upload();
    await heading('식단표 미리보기');
    assert(!requests.includes('publish'));
    assert.equal(await l('.wm-day').count(),7);
    assert.equal(await l('.wm-day[data-source=hr]').count(),1);
    assert.equal(await l('.wm-dish').count(),4);
    assert.match(await publish().textContent(),/6일치/);
    await capture('preview');
    await l('.wm-day').first().click();
    assert.match(await l('.wm-detail').textContent(),/회사 HR 유지/);
    await l('.wm-day').last().click();
    assert.match(await l('.wm-detail').textContent(),/1월 3일/);
    assert.match(await l('.wm-detail').textContent(),/<b>추가 메뉴<\/b>/);
    assert.equal(await l('.wm-dish b').count(),0);
    await p.setViewportSize({width:320,height:650});
    await setTheme('dark');
    await capture('preview-dark-320');
    await setTheme('current');
    await p.setViewportSize({width:390,height:844});
    await owner(null);
    assert.equal(await l('#weekly-menu-dialog[open]').count(),0);
    assert.equal(await offer().count(),0);
    await owner('second-admin');
    await offer().click(); await upload();
    await heading('식단표 미리보기');
    revision='changed';
    await p.clock.fastForward(15100);
    await l('.wm-notice').filter({hasText:'바뀌었어요'}).waitFor();
    assert(!requests.includes('publish'));
    await upload();
    await heading('식단표 미리보기');
    deny=true;
    await publish().click();
    await l('#weekly-menu-dialog').waitFor({state:'hidden'});
    assert(!registered);
    deny=false;await owner('reverified');
    await offer().click();await upload();
    await heading('식단표 미리보기');await publish().click();
    await l('.wm-success').waitFor();
    assert(registered);
    await capture('success');
    await publish().click();
    await l('.wm-home .wm-link').waitFor();
    assert.equal(await l('.wm-favorite').isVisible(),false);
    await l('.meal-card').first().waitFor();
    await capture('published');
    await l('.wm-home .wm-link').click();
    await heading('이번 주 식단 관리');
    await capture('manage');
    assert.match(await publish().textContent(),/교체/);
    await l('.wm-back').click();
    await l('#bnav-cal').click();
    const polls=()=>requests.filter(a=>a==='revision').length;
    const old=polls();
    revision='all-hr';
    await p.clock.fastForward(15100);
    assert.equal(polls(),old,'no background polling when away');
    await l('#bnav-menu').click();
    await l('.wm-home .wm-chip').filter({hasText:'회사 HR'}).waitFor();
    await l('.wm-home .wm-link').click();
    await heading('이번 주 식단 관리');
    assert.equal(await l('.wm-day[data-source=hr]').count(),7);
    assert.equal(await publish().count(),0,'never offer to replace a complete HR week');
    await p.setViewportSize({width:1280,height:800});
    await capture('desktop-hr');
    assert.equal(await p.evaluate(id=>JSON.stringify([localStorage,sessionStorage]).includes(id),previewId),false);
    assert.deepEqual(errors,[]);
    console.log('PASS',name,'admin ACL, invalid PDF, partial HR, preview, logout, changed revision, forbidden, publish, refresh and HR priority');
}
(async()=>{for(const engine of [chromium,webkit]){
    const browser=await engine.launch();
    try {await test(browser,engine.name());}
    finally{await browser.close();}
}})().catch(e=>{console.error(e);process.exitCode=1;});
