(()=>{'use strict';const n=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls;if(text!==undefined)e.textContent=text;return e;},$=id=>document.getElementById(id);let connected=false,csrf='',items=[],next=null,busy=false,editing=null,dirty=false,requestId=crypto.randomUUID(),generation=0,searchTimer,resultsVisible=true,scrollResults=false,pageActive=false,showing=false,returnScroll=0,locked=[];
const section=n('section','life-section');section.append(n('h2','','생활 도움'));const entry=n('button','life-entry','분실물 · 습득물  ›');entry.id='lost-found-open';entry.type='button';section.append(entry);document.querySelector('#view-all .all-shortcuts').after(section);const dialog=n('section','lost-page');dialog.hidden=true;dialog.id='lost-found-dialog';dialog.setAttribute('aria-label','분실물 · 습득물');dialog.innerHTML='<div class="life-header"><h2>분실물 · 습득물</h2><button type="button" id="lost-close" aria-label="분실물 닫기">×</button></div><p id="lost-intro" class="lost-note">잃어버린 물건을 찾거나 주운 물건을 알릴 수 있어요.</p><p id="lost-auth" class="lost-note"></p><div class="lost-toolbar"><button type="button" class="lost-button" id="lost-new">새 글 등록</button><button type="button" class="lost-button" id="lost-refresh">새로고침</button><button type="button" class="lost-button" id="lost-unblock" hidden>숨긴 작성자 모두 다시 보기</button></div><form id="lost-form" class="lost-form" hidden><h3 id="lost-form-title">새 글 등록</h3><label>분류<select name="type"><option>습득</option><option>분실</option></select></label><input name="date" type="hidden"><details id="lost-date-options" class="lost-date-field" hidden><summary id="lost-date-summary">다른 날 잃어버렸어요</summary><div class="lost-date-stepper"><button type="button" class="lost-button" id="lost-date-prev" aria-label="하루 전">‹</button><strong id="lost-date-relative" aria-live="polite">오늘</strong><button type="button" class="lost-button" id="lost-date-next" aria-label="하루 뒤">›</button></div></details><label>습득장소<select name="place" aria-label="습득장소" required><option value="">선택해 주세요</option><option>휴게실</option><option>흡연장</option><option>현장</option><option>화장실</option><option>옷장</option><option>신발장</option><option>사무실</option></select></label><label>물건<select name="itemType" aria-label="물건" required><option value="">선택해 주세요</option><option>카드</option><option>지갑</option><option>사원증</option><option>열쇠</option><option>핸드폰</option><option>이어폰</option><option>기타</option></select></label><label id="lost-detail-label" hidden>기타 내용<input name="detail" aria-label="기타 내용" maxlength="80" placeholder="물건을 간단히 적어 주세요" aria-describedby="lost-detail-help"><small id="lost-detail-help" class="lost-form-note">욕설이나 음란한 표현은 글에 쓸 수 없어요.</small></label><p id="lost-form-error" class="lost-form-note" role="alert" hidden></p><label id="lost-storage-label">보관위치<select name="storage" aria-label="보관위치"><option>경비실</option><option>현장</option></select></label><p id="lost-storage-help" class="lost-form-note">경비실에 맡기면 CCTV로 물건을 건넨 사실을 확인할 수 있어요. 아직 맡기지 않았다면 현장을 선택해 주세요.</p><label id="lost-stage-label">현재 보관 상태<select name="stage"><option>현장 보관 중</option><option>경비실 보관 중</option></select></label><p class="lost-form-note">앱 이용자에게 공개돼요. 이름·사번·연락처는 적지 마세요.</p><div class="lost-toolbar"><button class="lost-button" type="submit">게시물 등록</button><button class="lost-button" type="button" id="lost-cancel">작성 취소</button></div></form><label class="lost-search-label" id="lost-search-label">물건·장소 검색<input type="search" class="lost-search" id="lost-search" placeholder="예: 지갑, 휴게실, 경비실" maxlength="80"></label><div class="lost-filters"><label>분류<select id="lost-type" aria-label="게시물 분류"><option value="">전체</option><option value="습득">주웠어요 (습득)</option><option value="분실">찾고 있어요 (분실)</option></select></label><label>상태<select id="lost-state" aria-label="상태"><option value="open">보관·찾는 중</option><option value="resolved">해결 완료</option><option value="all">전체</option></select></label><label><input type="checkbox" id="lost-mine">내 글만</label></div><p id="lost-status" class="lost-status" role="status"></p><div id="lost-items"></div><button type="button" class="lost-button" id="lost-more" hidden>더 보기</button><details id="lost-local"><summary>이 기기에 남은 테스트 글</summary><div></div></details><p class="lost-note">물건을 받으러 갈 때는 본인 물건의 특징을 설명해 주세요. 신고·차단이나 개인정보 삭제는 <a href="/ios-support.html">앱 지원</a>으로 문의해 주세요.</p>';document.body.append(dialog);
const pageHeader=dialog.querySelector('.life-header'),pageTitle=pageHeader.querySelector('h2'),back=$('lost-close'),pageBody=n('div','lost-page-body');pageHeader.className='lost-page-topbar';pageTitle.id='lost-page-title';pageTitle.tabIndex=-1;back.setAttribute('aria-label','뒤로');back.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>';pageHeader.replaceChildren(back,pageTitle);for(const child of [...dialog.children])if(child!==pageHeader)pageBody.append(child);dialog.append(pageBody);
const form=$('lost-form'),field=name=>form.elements.namedItem(name);
// Keep the original server filters as the source of truth for the new controls.
const tabs=n('div','lost-segments');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','게시물 종류');
for(const[value,label]of[['','전체'],['습득','주웠어요'],['분실','찾고 있어요']]){const b=n('button','',label);b.type='button';b.dataset.type=value;b.onclick=()=>{$('lost-type').value=value;syncBoardFilters();if(resultsVisible)load();};tabs.append(b);}
$('lost-search-label').before(tabs);
const quick=n('div','lost-quick-filters');quick.setAttribute('role','group');quick.setAttribute('aria-label','물건과 보관위치 빠른 필터');
for(const label of['이어폰','지갑','카드','사원증','열쇠','핸드폰','경비실','현장']){const b=n('button','lost-button',label==='경비실'?'경비실 보관':label);b.type='button';b.dataset.query=label;b.onclick=()=>{clearTimeout(searchTimer);$('lost-search').value=$('lost-search').value===label?'':label;syncBoardFilters();resultsVisible=true;scrollResults=false;load();};quick.append(b);}
$('lost-search-label').after(quick);
const extra=n('details','lost-extra-filters');extra.append(n('summary','','상태 · 내 글 필터'),dialog.querySelector('.lost-filters'));quick.after(extra);
const compose=n('div','lost-compose-bar');compose.append($('lost-new'));pageBody.append(compose);
function syncBoardFilters(){for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.type===$('lost-type').value));for(const b of quick.children)b.setAttribute('aria-pressed',String(b.dataset.query===$('lost-search').value));}
syncBoardFilters();
// Keep the existing API fields and board actions; give search its own card and scroll owner.
dialog.append(compose);$('lost-new').textContent='등록';pageBody.prepend(tabs);
const searchCard=n('form','lost-search-card');searchCard.id='lost-search-form';searchCard.setAttribute('aria-label','분실물 검색 조건');tabs.after(searchCard);
const searchLabel=$('lost-search-label'),searchInput=$('lost-search'),stateLabel=$('lost-state').parentElement,mineLabel=$('lost-mine').parentElement;
const icons={search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',state:'<path d="M8 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9"/><path d="m9 11 4 4L22 4"/>'};
function fieldRow(label,kind){const copy=n('span','lost-search-copy');while(label.firstChild)copy.append(label.firstChild);const icon=n('span','lost-field-icon');icon.setAttribute('aria-hidden','true');icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+icons[kind]+'</svg>';label.classList.add('lost-search-row');label.append(icon,copy);}
fieldRow(searchLabel,'search');fieldRow(stateLabel,'state');mineLabel.className='lost-mine-row';mineLabel.append($('lost-mine'));$('lost-mine').setAttribute('role','switch');searchInput.placeholder='물건이나 장소를 입력해 주세요';searchInput.enterKeyHint='search';searchInput.autocomplete='off';const searchCopy=searchLabel.querySelector('.lost-search-copy');searchCopy.replaceChildren(n('span','sr-only','물건·장소 검색'),searchInput);searchInput.placeholder='물건·장소 검색';searchCard.append(searchLabel);const query=n('button','lost-query-button','검색');query.id='lost-query';query.type='submit';searchCard.append(query);searchCard.onsubmit=e=>{e.preventDefault();clearTimeout(searchTimer);searchInput.blur();resultsVisible=true;scrollResults=false;load();};
const quickDetails=n('details','lost-search-shortcuts');quickDetails.append(n('summary','','물건별 빠른 검색'),quick);
const filterValues={itemType:'',place:'',days:''},filterBar=n('div','lost-filter-bar');searchCard.after(filterBar);
const filters=n('dialog','lost-filter-sheet');filters.id='lost-filter-sheet';filters.setAttribute('aria-labelledby','lost-filter-title');filters.append(n('h2','','필터'),stateLabel,mineLabel);filters.querySelector('h2').id='lost-filter-title';document.body.append(filters);window.AppSheets?.attach(filters);
const filterToggle=n('button','lost-filter-chip');filterToggle.type='button';filterToggle.setAttribute('aria-haspopup','dialog');filterToggle.setAttribute('aria-controls',filters.id);filterToggle.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 7h18M3 17h18"/><circle cx="8" cy="7" r="3" fill="var(--ui-card,#fff)"/><circle cx="16" cy="17" r="3" fill="var(--ui-card,#fff)"/></svg>';filterToggle.append(n('span','','필터'));filterToggle.onclick=()=>filters.showModal();filterBar.append(filterToggle);
const filterChips=[];
for(const[key,title,options]of[['itemType','물건 종류',['카드','지갑','사원증','열쇠','핸드폰','이어폰','기타']],['place','장소',['휴게실','흡연장','현장','화장실','옷장','신발장','사무실','경비실']],['days','기간',[['7','최근 7일'],['30','최근 30일'],['90','최근 90일']]]]){const b=n('button','lost-filter-chip'),label=n('span','',title);b.type='button';b.setAttribute('aria-haspopup','dialog');b.append(label,n('span','lost-chip-arrow',''));b.onclick=()=>window.SettingsOptions.open(title,[{value:'',label:'전체'},...options.map(o=>Array.isArray(o)?{value:o[0],label:o[1]}:{value:o,label:o})],filterValues[key],value=>{filterValues[key]=value;syncSearchFilters();load();});filterChips.push({key,title,options,b,label});filterBar.append(b);}
function syncSearchFilters(){for(const{key,title,options,b,label}of filterChips){const value=filterValues[key];label.textContent=value?(key==='days'?options.find(o=>o[0]===value)[1]:value):title;b.classList.toggle('is-active',!!value);}filterToggle.classList.toggle('is-active',$('lost-state').value!=='open'||$('lost-mine').checked);}
function resetFilters(){clearTimeout(searchTimer);Object.keys(filterValues).forEach(k=>filterValues[k]='');searchInput.value='';$('lost-type').value='';$('lost-state').value='open';$('lost-mine').checked=false;syncBoardFilters();syncSearchFilters();resultsVisible=true;load();}
const reset=n('button','lost-reset-filters','필터 초기화');reset.type='button';reset.onclick=resetFilters;filters.append(reset);
const resultSection=n('section','lost-results'),resultHeading=n('div','lost-results-heading'),resultTitle=n('h2','','조회 결과'),editSearch=n('button','lost-edit-search','검색 조건 변경');resultSection.hidden=true;editSearch.type='button';editSearch.onclick=()=>pageBody.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});resultHeading.append(resultTitle);editSearch.hidden=true;resultSection.append(resultHeading,$('lost-items'),$('lost-more'));pageBody.append(resultSection);
const browse=n('button','lost-browse-all','▶ 전체 게시물 보기');browse.type='button';browse.onclick=()=>{searchInput.value='';$('lost-type').value='';$('lost-state').value='all';$('lost-mine').checked=false;Object.keys(filterValues).forEach(k=>filterValues[k]='');syncBoardFilters();syncSearchFilters();resultsVisible=true;scrollResults=false;load();};filterBar.after($('lost-status'));
const guidance=n('details','lost-page-guidance');guidance.append(n('summary','','이용 안내'),browse,$('lost-auth'),$('lost-unblock'),$('lost-local'));const support=[...pageBody.querySelectorAll(':scope>.lost-note')].find(p=>p!==$('lost-intro'));if(support)guidance.append(support);const infoSheet=n('dialog','lost-filter-sheet lost-info-sheet');infoSheet.id='lost-info-sheet';infoSheet.setAttribute('aria-label','이용 안내');infoSheet.append(n('h2','','이용 안내'),guidance);guidance.open=true;document.body.append(infoSheet);window.AppSheets?.attach(infoSheet);const info=n('button','lost-info-button');info.type='button';info.setAttribute('aria-label','이용 안내');info.setAttribute('aria-haspopup','dialog');info.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 10v7M12 6v2"/></svg>';info.onclick=()=>infoSheet.showModal();pageHeader.append(info);extra.hidden=true;$('lost-type').parentElement.hidden=true;
const oldToolbar=pageBody.querySelector(':scope>.lost-toolbar');guidance.append($('lost-refresh'));oldToolbar?.remove();
// A board response grants access to the controls for this session only.
// The server rechecks permission for the queue and for every decision.
let canModerate = false, reviewGeneration = 0;
const manage = btn(pageBody,'신고 관리',() => {
    if (!showing || !canModerate || !connected || !csrf || !form.hidden) return;
    reviewSheet.showModal();
    review();
});
manage.id = 'lost-moderate';
manage.hidden = true;
manage.setAttribute('aria-haspopup','dialog');
manage.setAttribute('aria-controls','lost-moderation');
filterBar.after(manage);
const reviewSheet = n('dialog','lost-filter-sheet'), reviewHeader = n('div','review-header');
const reviewTitle = n('h2','','신고 관리'), reviewStatus = n('p','review-status'), reviewList = n('div','review-list');
reviewTitle.id = 'lost-moderation-title';
reviewSheet.id = 'lost-moderation';
reviewSheet.setAttribute('aria-labelledby',reviewTitle.id);
reviewStatus.setAttribute('role','status');
reviewHeader.append(reviewTitle);
const refreshReview = btn(reviewHeader,'새로고침',() => review());
btn(reviewHeader,'닫기',() => reviewSheet.close());
reviewSheet.append(reviewHeader,reviewStatus,reviewList);
document.body.append(reviewSheet);
window.AppSheets?.attach(reviewSheet);
function clearReview() {
    ++reviewGeneration;
    reviewList.replaceChildren();
    reviewStatus.textContent = '';
    refreshReview.disabled = false;
}
reviewSheet.addEventListener('close',() => { if (!reviewSheet.open) clearReview(); });
function revokeReview() {
    canModerate = false;
    manage.hidden = true;
    clearReview();
    if (reviewSheet.open) reviewSheet.close();
}
function reviewCard(post) {
    const card = n('article','review-post'), meta = n('div','review-meta');
    meta.append(n('span','',post.hidden ? '숨김' : '공개 중'));
    if (post.pendingCount > 0) {
        meta.append(n('span','','미처리 신고'),n('strong','',post.pendingCount));
    }
    card.append(meta,n('h3','',post.item));
    card.append(n('p','',[post.type,post.place,post.placeDetail,postDate(post.date)].filter(Boolean).join(' · ')));
    if (post.storage) card.append(n('p','',post.storage));
    if (post.reportReasons?.length) {
        const reasons = n('div','review-reasons');
        for (const reason of post.reportReasons) reasons.append(n('span','',reason));
        card.append(reasons);
    }
    const actions = n('div','review-actions');
    function decision(label,value) {
        const button = btn(actions,label,() => {
            if (!reviewList.contains(card) || refreshReview.disabled) return;
            if (value === 'delete' && !confirm('글을 삭제할까요? 삭제한 글은 되돌릴 수 없어요.')) return;
            review({action:'moderate',id:post.id,revision:post.revision,decision:value});
        });
        button.dataset.decision = value;
    }
    if (post.hidden) decision('다시 공개','restore');
    else decision('글 숨기기','hide');
    if (post.pendingCount > 0) decision('처리 완료','resolve');
    decision('삭제','delete');
    card.append(actions);
    return card;
}
async function review(change) {
    if (!reviewSheet.open || !canModerate || !csrf || refreshReview.disabled) return;
    const id = ++reviewGeneration, token = csrf;
    const active = () => reviewSheet.open && canModerate && id === reviewGeneration && csrf === token;
    refreshReview.disabled = true;
    reviewStatus.textContent = change ? '처리 중…' : '분실물 글을 불러오는 중…';
    reviewList.replaceChildren();
    let conflict = false;
    try {
        if (change) {
            try { await api(change); }
            catch (e) {
                if (e.status !== 409) throw e;
                conflict = true;
            }
            if (token === csrf && showing) load(false,true);
            if (!active()) return;
        }
        const res = await fetch('/api/lost-found?moderation=1',{
            cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(12000)
        });
        if (!res.ok) throw Object.assign(Error(),{status:res.status});
        const data = await res.json();
        if (!active()) return;
        if (data.canModerate !== true || data.connected !== true || data.csrf !== token) {
            throw Object.assign(Error(),{status:403});
        }
        reviewList.replaceChildren(...data.items.map(reviewCard));
        reviewStatus.textContent = conflict ? '글이 변경됐어요. 최신 내용을 확인해 주세요.' :
            !data.items.length ? '관리할 글이 없어요.' : change ? '변경 내용을 저장했어요.' : '';
        window.AppI18n?.refresh();
    } catch (e) {
        if (!active()) return;
        if (e.status === 401 || e.status === 403) {
            ++generation;
            revokeReview();
            connected = false;
            csrf = '';
            status('신고 관리 권한을 확인할 수 없어요. 게시판을 다시 열어 주세요.');
        } else {
            reviewStatus.textContent = '요청을 처리하지 못했어요. 새로고침해 주세요.';
        }
    } finally {
        if (active()) refreshReview.disabled = false;
    }
}
function writingLayout(writing){manage.hidden=writing||!canModerate;$('lost-status').hidden=writing;searchCard.hidden=writing;tabs.hidden=writing;quickDetails.hidden=writing;browse.hidden=writing;guidance.hidden=writing;resultSection.hidden=writing||!resultsVisible;filterBar.hidden=writing;if(writing){if(filters.open)filters.close();if(infoSheet.open)infoSheet.close();}}
const empty=n('div','lost-empty');empty.hidden=true;empty.setAttribute('role','status');
empty.innerHTML='<svg class="lost-empty-art" viewBox="0 0 220 180" fill="none" aria-hidden="true"><path d="M31 45C48 16 73 9 109 22c26 9 57-12 78 13 25 31 4 47 4 74 0 39-41 58-81 57-52-2-103-51-79-87z" fill="#eef2ff"/><path d="m64 141 65 18 63-29-64-18z" fill="#e5e7eb"/><g stroke="#8492a6" stroke-width="2.5" stroke-linejoin="round"><path d="m77 73 57-24 56 29-57 28z" fill="#c3ccdb"/><path d="m76 82 57 24v55l-57-25z" fill="#e4eaf4"/><path d="m133 106 53-27v55l-53 27z" fill="#c8d7f5"/><path d="m76 82-20 24 55 22 22-22zM133 106l24 13 45-29-12-12z" fill="#f7f9fd"/><path d="m144 140 17-8m-17 15 11-5" stroke-linecap="round"/><circle cx="87" cy="70" r="40" fill="#b9cae8"/><circle cx="87" cy="70" r="32" fill="#f5f8ff" fill-opacity=".85"/><path d="M64 62c3-10 12-17 23-17" stroke="#a5b2c6" stroke-linecap="round"/><path d="m60 100-13 15" stroke-width="10"/><rect x="26" y="111" width="19" height="49" rx="7" transform="rotate(40 26 111)" fill="#b9c7dd"/></g></svg>';
const emptyTitle=n('h2','','조회 결과 0개'),emptyCopy=n('p','','조건에 맞는 글이 없어요. 다른 검색어를 입력하거나 필터를 바꿔 보세요.'),emptyReset=n('button','lost-reset-filters','필터 초기화');emptyReset.type='button';emptyReset.onclick=resetFilters;empty.append(emptyTitle,emptyCopy,emptyReset);resultSection.append(empty);
// Safari can shrink or pan the visible screen without changing 100dvh.
const viewport=window.visualViewport;let fitFrame=0;
function fitPage(){fitFrame=0;if(!showing||viewport&&Math.abs(viewport.scale-1)>.01)return;dialog.style.setProperty('--lost-visible-height',(viewport?.height||innerHeight)+'px');dialog.style.setProperty('--lost-visible-top',Math.max(0,viewport?.offsetTop||0)+'px');}
function scheduleFit(){if(showing&&!fitFrame)fitFrame=requestAnimationFrame(fitPage);}
viewport?.addEventListener('resize',scheduleFit);viewport?.addEventListener('scroll',scheduleFit);window.addEventListener('resize',scheduleFit);window.addEventListener('pageshow',scheduleFit);
function openPage(){if(showing)return;history.pushState({...history.state,shiftLostFound:true},'','#lost-found');showPage();}
function showPage(){if(showing)return;showing=true;if(!pageActive){pageActive=true;returnScroll=scrollY;document.body.style.setProperty('--lost-scroll-top',-returnScroll+'px');locked=[...document.querySelectorAll('body>.container,body>.bottom-nav')].map(el=>[el,el.inert]);locked.forEach(([el])=>el.inert=true);pageBody.scrollTop=0;}dialog.hidden=false;fitPage();document.body.classList.add('lost-page-open');AppMotion.page(dialog,true);pageTitle.focus({preventScroll:true});load();renderLocal();window.AppI18n?.refresh();}
function hidePage(){revokeReview();if(filters.open)filters.close();if(infoSheet.open)infoSheet.close();if(!pageActive||!showing)return;showing=false;scrollResults=false;++generation;clearTimeout(searchTimer);status('');AppMotion.page(dialog,false,()=>{if(showing)return;pageActive=false;dialog.hidden=true;setWriting(false);editing=null;dirty=false;document.body.classList.remove('lost-page-open');document.body.style.removeProperty('--lost-scroll-top');locked.forEach(([el,value])=>el.inert=value);window.scrollTo({top:returnScroll,behavior:'instant'});entry.focus({preventScroll:true});});}
function requestClose(){if(!allowLeave())return;dirty=false;if(!form.hidden){setWriting(false);editing=null;pageBody.scrollTop=0;return;}if(history.state?.shiftLostFound)history.back();else hidePage();}
window.addEventListener('popstate',()=>{if(history.state?.shiftLostFound)showPage();else if(showing){if(!allowLeave()){history.pushState({...history.state,shiftLostFound:true},'','#lost-found');return;}dirty=false;hidePage();}});
window.LostFoundPage={open:openPage};
AppMotion.bindSwipeDismiss(dialog,requestClose,{header:'.lost-page-topbar',canStart:()=>showing&&!busy});
const artPaths={이어폰:'<rect x="14" y="31" width="36" height="24" rx="9"/><path d="M14 40h36M22 25V14a5 5 0 0 1 10 0v4h-7m17 7V14a5 5 0 0 0-10 0v4h7"/>',지갑:'<rect x="10" y="18" width="43" height="32" rx="7"/><path d="M12 23h37M40 31h15v12H40z"/><circle cx="46" cy="37" r="1"/>',카드:'<rect x="10" y="17" width="44" height="32" rx="6"/><path d="M10 27h44M18 40h11"/>',사원증:'<rect x="17" y="21" width="30" height="34" rx="5"/><path d="M25 9h14v17H25zM24 47h16"/><circle cx="32" cy="35" r="5"/>',열쇠:'<circle cx="24" cy="24" r="12"/><path d="m33 33 19 19m-7-7 5-5m-12-2 5-5"/>',핸드폰:'<rect x="20" y="8" width="25" height="48" rx="6"/><path d="M27 15h11M30 49h5"/>',기타:'<path d="m12 23 20-11 20 11v24L32 58 12 47zM12 23l20 11 20-11M32 34v24M22 17l20 12"/>'};
function itemArt(item){const box=n('div','lost-item-art');box.setAttribute('aria-hidden','true');box.innerHTML='<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">'+(artPaths[item]||artPaths.기타)+'</svg>';return box;}
function postDate(key){return window.AppI18n?.calendarDate?.(key)||key;}
function registeredAt(post){const t=Number(post.createdAt);if(!Number.isFinite(t))return postDate(post.date);const minutes=Math.max(0,Math.floor((Date.now()-t)/60000));return minutes<1?'방금 전':minutes<60?minutes+'분 전':minutes<1440?Math.floor(minutes/60)+'시간 전':postDate(post.date);}

const dateKey=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const dayTime=key=>Date.parse(key+'T00:00:00Z');
function renderDate(){const today=dateKey(),key=field('date').value||today,days=Math.round((dayTime(today)-dayTime(key))/86400000);field('date').max=today;field('date').min=new Date(dayTime(today)-365*86400000).toISOString().slice(0,10);$('lost-date-relative').textContent=days===0?'오늘':days===1?'어제':days===2?'엊그제':days+'일 전';$('lost-date-summary').textContent=days===0?'다른 날 잃어버렸어요':'분실한 날: '+$('lost-date-relative').textContent+' · 변경';$('lost-date-prev').disabled=busy||key<=field('date').min;$('lost-date-next').disabled=busy||key>=today;}
function stepDate(offset){const today=dateKey(),key=field('date').value||today,next=new Date(dayTime(key)+offset*86400000).toISOString().slice(0,10);if(next>today||next<field('date').min)return;field('date').value=next;dirty=true;renderDate();}
$('lost-date-prev').onclick=()=>stepDate(-1);$('lost-date-next').onclick=()=>stepDate(1);field('date').onchange=()=>{dirty=true;renderDate();};
const choices=new Map();
for(const name of ['type','place','itemType','storage']){const select=field(name),label=select.parentElement,title=label.firstChild.textContent;const group=n('div','lost-choice-field'),heading=n('span','lost-choice-title',title),buttons=n('div','lost-choices');group.id=label.id||'lost-choice-'+name;select.id='lost-select-'+name;select.hidden=true;select.required=false;select.tabIndex=-1;group.append(heading,select,buttons);label.replaceWith(group);buttons.setAttribute('role','group');buttons.setAttribute('aria-label',title);for(const option of select.options){if(!option.value)continue;const button=n('button','lost-button',option.textContent);button.type='button';button.dataset.value=option.value;if(name==='type'){const found=option.value==='습득';button.classList.add('lost-kind-button');button.dataset.kind=found?'found':'lost';button.setAttribute('aria-label',found?'주웠어요 (습득)':'찾고 있어요 (분실)');button.replaceChildren(n('strong','',found?'주웠어요':'찾고 있어요'),n('small','',found?'주운 물건을 알려요':'잃어버린 물건을 찾아요'));}button.onclick=()=>{select.value=option.value;dirty=true;select.dispatchEvent(new Event('change'));syncChoices();};buttons.append(button);}choices.set(name,{heading,buttons,select});}
function syncChoices(){for(const {buttons,select}of choices.values())for(const button of buttons.children){button.setAttribute('aria-pressed',String(button.dataset.value===select.value));button.disabled=busy||select.disabled;}}
function setWriting(value){dialog.classList.toggle('lost-writing',value);dialog.classList.remove('lost-inline-writing');compose.hidden=value;form.hidden=!value;for(const name of['place','itemType']){field(name).hidden=true;field(name).tabIndex=-1;}if(!value)$('lost-intro').textContent='잃어버린 물건을 찾거나 주운 물건을 알릴 수 있어요.';writingLayout(value);}


function status(text){$('lost-status').textContent=text;if(!form.hidden){$('lost-form-error').textContent=text;$('lost-form-error').hidden=!text;}}
function allowLeave(){return !dirty||confirm('글쓰기를 그만둘까요? 지금까지 쓴 내용은 저장되지 않아요.');}
$('lost-close').onclick=requestClose;entry.onclick=openPage;dialog.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]')){e.preventDefault();requestClose();}});
function itemFields(){const other=field('itemType').value==='기타';$('lost-detail-label').hidden=!other;field('detail').required=other;if(!other)field('detail').value='';}
function kindCopy(){const found=field('type').value==='습득';form.dataset.kind=found?'found':'lost';$('lost-form-title').textContent=editing?'내 글 수정':found?'주운 물건 등록':'잃어버린 물건 찾기';$('lost-intro').textContent=found?'무엇을 주웠는지, 어디에 두었는지 알려 주세요. 가능하면 경비실에 맡겨 주세요.':'무엇을 잃어버렸는지, 마지막으로 어디에서 봤는지 알려 주세요.';}
function stageFields(initial){kindCopy();const found=field('type').value==='습득',selected=typeof initial==='string'?initial:field('stage').value;const stage=found?(selected==='주인에게 반환'?'주인에게 반환':field('storage').value==='경비실'?'경비실 보관 중':'현장 보관 중'):(selected==='찾았어요'?'찾았어요':'찾는 중');field('stage').replaceChildren(n('option','',stage));$('lost-storage-label').hidden=!found;$('lost-stage-label').hidden=true;field('storage').required=found;choices.get('place').heading.textContent=found?'습득장소':'분실장소';choices.get('place').buttons.setAttribute('aria-label',found?'습득장소':'분실장소');$('lost-date-options').hidden=found;if(found){$('lost-date-options').open=false;if(!editing)field('date').value=dateKey();}renderDate();$('lost-storage-help').hidden=!found;field('place').setAttribute('aria-label',found?'습득장소':'분실장소');}
form.addEventListener('input',()=>dirty=true);field('type').onchange=()=>{stageFields('');syncChoices();};field('storage').onchange=()=>{stageFields();syncChoices();};field('itemType').onchange=()=>{itemFields();syncChoices();};
function begin(post){if(!allowLeave())return;if(!connected){document.getElementById('account-sheet-open').click();return;}if(!post && !window.confirm('만 14세부터 등록할 수 있어요. 이름이나 연락처는 적지 마세요.\n만 14세 이상이면 확인을 눌러 주세요.'))return;editing=post||null;requestId=crypto.randomUUID();form.reset();$('lost-date-options').open=false;field('type').value=post?.type||$('lost-type').value||'습득';field('type').disabled=!!post;field('date').value=post?.date||dateKey();renderDate();for(const name of['place','itemType','detail','storage'])field(name).value=post?.[name]||(name==='storage'?'경비실':'');if(!post){const hint=$('lost-search').value.trim();if([...field('itemType').options].some(o=>o.value===hint))field('itemType').value=hint;if([...field('place').options].some(o=>o.value===hint))field('place').value=hint;}itemFields();field('stage').value=post&&['현장 보관 중','경비실 보관 중'].includes(post.stage)?post.stage:'현장 보관 중';stageFields(post?.stage||'현장 보관 중');$('lost-form-title').textContent=post?'내 글 수정':'새 글 등록';form.querySelector('[type=submit]').textContent=post?'수정 저장':'게시물 등록';syncChoices();kindCopy();setWriting(true);if(!post)$('lost-form-title').textContent='간단 등록';$('lost-form-error').hidden=true;dirty=false;pageBody.scrollTop=0;}
$('lost-new').onclick=()=>begin(null);$('lost-cancel').onclick=()=>{if(allowLeave()){dirty=false;setWriting(false);editing=null;pageBody.scrollTop=0;}};
async function api(body) {
    const token = csrf;
    const r = await fetch('/api/lost-found',{method:'POST',credentials:'same-origin',
        headers:{'Content-Type':'application/json','X-Shift-CSRF':token},
        body:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
    const d = await r.json().catch(() => null);
    if (!r.ok) {
        if (body.action !== 'moderate' && token === csrf && (r.status===401 || r.status===403)) {
            revokeReview();
            if (r.status===401) { connected=false; csrf=''; }
        }
        throw Object.assign(Error(d?.message || '요청을 처리하지 못했어요. 다시 시도해 주세요.'),{status:r.status});
    }
    if (!d) throw Error('서버 연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.');
    return d;
}
function lock(value){busy=value;for(const b of dialog.querySelectorAll('button'))if(b.id!=='lost-close')b.disabled=value;renderDate();syncChoices();}
async function action(body,question){if(busy||question&&!confirm(question))return;lock(true);try{await api(body);await load(false,true);status(body.action==='report'?'신고를 받았어요. 서로 다른 계정에서 3번 신고하면 글이 자동으로 숨겨져요.':body.action==='delete'?'글을 삭제했어요.':'변경 내용을 저장했어요.');}catch(e){status(e.name==='TimeoutError'?'응답이 늦어지고 있어요. 새로고침해서 처리 결과를 확인해 주세요.':e.message);}finally{lock(false);}}
form.onsubmit=async e=>{e.preventDefault();if(busy)return;if(!field('place').value||!field('itemType').value){status('장소와 물건을 선택해 주세요.');return;}const data=Object.fromEntries(new FormData(form));data.type=editing?.type||field('type').value;if(!editing&&data.type==='습득')data.date=dateKey();data.stage=field('stage').value;lock(true);try{await api({...data,action:editing?'update':'create',id:editing?.id||requestId,...(editing?{version:editing.version}:{})});dirty=false;editing=null;setWriting(false);requestId=crypto.randomUUID();$('lost-state').value='all';Object.keys(filterValues).forEach(k=>filterValues[k]='');$('lost-mine').checked=false;$('lost-type').value=data.type;$('lost-search').value='';resultsVisible=true;scrollResults=false;syncBoardFilters();await load(false,true);status('글을 저장했어요.');}catch(e){status(e.name==='TimeoutError'?'응답이 늦어지고 있어요. 새로고침해서 글이 올라갔는지 확인한 뒤 다시 시도해 주세요.':e.message);}finally{lock(false);}};
async function load(append=false,internal=false){if(busy&&!internal)return;const g=++generation;status('분실물 글을 불러오는 중…');const params=new URLSearchParams({q:$('lost-search').value,type:$('lost-type').value,status:$('lost-state').value,...filterValues,...($('lost-mine').checked?{mine:'1'}:{}),...(append&&next?{after:next}:{})});try{const r=await fetch('/api/lost-found?'+params,{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(12000)});const d=await r.json().catch(()=>{throw Error('서버 연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.');});if(g!==generation)return;if(!r.ok)throw Error(d.message||'분실물 글을 불러오지 못했어요. 새로고침해 주세요.');if(d.csrf!==csrf||d.connected!==true||d.canModerate!==true)revokeReview();connected=d.connected;csrf=d.csrf||'';canModerate=showing&&connected===true&&!!csrf&&d.canModerate===true;items=append?[...items,...d.items.filter(p=>!items.some(x=>x.id===p.id))]:d.items;next=d.next;render();if(scrollResults){scrollResults=false;if(form.hidden){const pane=pageBody.getBoundingClientRect(),target=resultSection.getBoundingClientRect();pageBody.scrollTo({top:pageBody.scrollTop+target.top-pane.top-12,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});}}$('lost-auth').textContent=connected?'같은 계정으로 로그인하면 다른 기기에서도 내 글을 관리할 수 있어요.':'누구나 글을 볼 수 있어요. 글을 올리거나 관리·신고하려면 Google 또는 Apple로 로그인해 주세요.';$('lost-new').textContent='등록';$('lost-new').setAttribute('aria-label',connected?'새 글 등록':'로그인 후 등록');$('lost-unblock').hidden=!d.blockedCount;status('');}catch(e){if(g!==generation)return;revokeReview();status(e.message);}}
function btn(parent,label,fn){const b=n('button','lost-button',label);b.type='button';b.onclick=fn;parent.append(b);return b;}
function render(){writingLayout(!form.hidden);syncSearchFilters();empty.hidden=!!items.length;resultHeading.hidden=!items.length;resultTitle.textContent='조회 결과 '+items.length+'개';const list=$('lost-items');list.replaceChildren();$('lost-more').hidden=!next;for(const p of items){const row=n('article','lost-card'),meta=n('div','lost-card-badges');const main=n('div','lost-card-main'),copy=n('div','lost-card-copy');row.append(main);main.append(itemArt(p.itemType||p.item),copy);const kind=n('span','lost-badge lost-kind-badge',p.type==='습득'?'주웠어요':'찾고 있어요');kind.dataset.kind=p.type==='습득'?'found':'lost';meta.append(kind,n('span','lost-badge',p.stage));if(p.hidden)meta.append(n('span','lost-badge','신고 누적 · 공개 숨김'));copy.append(meta,n('h3','',p.item),n('p','lost-card-place',p.place+' · '+postDate(p.date)));if(p.storage)copy.append(n('p','lost-card-storage','보관·문의: '+p.storage));copy.append(n('p','lost-card-age',registeredAt(p)));const history=n('details','');history.append(n('summary','','처리 기록'));const ul=n('ul','lost-history');for(const h of p.history||[])ul.append(n('li','',new Date(h.at).toLocaleString('ko-KR')+' · '+h.stage));history.append(ul);const footer=n('div','lost-card-tools');footer.append(history);row.append(footer);const a=n('div','lost-toolbar');if(p.canManage){btn(a,'수정',()=>begin(p));btn(a,'삭제',()=>action({action:'delete',id:p.id,version:p.version},'글을 삭제할까요? 삭제한 글은 되돌릴 수 없어요.'));const stages=p.type==='습득'?p.stage==='현장 보관 중'?['경비실 보관 중','주인에게 반환']:p.stage==='경비실 보관 중'?['주인에게 반환']:['현장 보관 중']:p.stage==='찾는 중'?['찾았어요']:['찾는 중'];for(const stage of stages)btn(a,stage,()=>action({action:'update',id:p.id,version:p.version,stage},'실제 처리 상태를 ‘'+stage+'’로 기록할까요?'));}else{const report=n('details','lost-report');report.append(n('summary','',p.reported?'신고 접수됨':'신고·작성자 숨기기'));if(!connected)btn(report,'로그인 후 이용',()=>{document.getElementById('account-sheet-open').click();});else{if(!p.reported)for(const reason of['개인정보 노출','부적절한 내용','허위·스팸'])btn(report,reason+' 신고',()=>action({action:'report',id:p.id,reason},reason+' 사유로 신고할까요?'));btn(report,'이 작성자의 글 숨기기',()=>action({action:'block',id:p.id},'이 작성자의 글을 내 목록에서 숨길까요?'));}footer.append(report);}
row.append(a);list.append(row);}}
$('lost-refresh').onclick=()=>load();$('lost-more').onclick=()=>load(true);$('lost-search').oninput=()=>{syncBoardFilters();clearTimeout(searchTimer);if(resultsVisible)searchTimer=setTimeout(()=>load(),300);};for(const id of['lost-type','lost-state','lost-mine'])$(id).onchange=()=>{syncBoardFilters();if(resultsVisible)load();};$('lost-unblock').onclick=()=>action({action:'unblockAll'},'숨긴 작성자를 모두 다시 표시할까요?');
function renderLocal(){const root=$('lost-local').querySelector('div');root.replaceChildren();let posts=[];try{posts=JSON.parse(localStorage.getItem('shift_community_lab_v1')||'{}').posts?.filter(p=>p.kind==='lost')||[];}catch{}$('lost-local').hidden=!posts.length;for(const p of posts){const row=n('p','lost-note',postDate(p.date||'')+' · '+(p.text||''));btn(row,'글쓰기에 불러오기',()=>{begin(null);if(!connected)return;field('type').value=p.type||'습득';field('date').value=p.date||field('date').value;field('place').value=['휴게실','흡연장','현장','화장실','옷장','신발장','사무실'].includes(p.place)?p.place:'';field('itemType').value='기타';field('detail').value=(p.text||'').slice(0,80);field('storage').value=p.storage==='경비실'?'경비실':'현장';itemFields();stageFields();renderDate();syncChoices();dirty=true;status('테스트 글을 불러왔어요. 게시물 등록을 누르면 앱에 공개돼요.');});root.append(row);}}
document.addEventListener('visibilitychange',() => {
    if (document.hidden) { ++generation; revokeReview(); }
    else if (showing && !dirty) load();
});
window.addEventListener('pagehide',() => { ++generation; revokeReview(); });
window.addEventListener('shift-account-changed',() => {
    ++generation;
    revokeReview();
    connected = false;
    csrf = '';
    items = [];
    next = null;
    $('lost-items').replaceChildren();
    $('lost-more').hidden = true;
    $('lost-unblock').hidden = true;
    if (!form.hidden) { form.reset(); dirty = false; editing = null; setWriting(false); }
    if (showing) load(false,true);
});
if(location.hash==='#lost-found'){history.replaceState({...history.state,shiftLostFound:true},'');showPage();}
})();
