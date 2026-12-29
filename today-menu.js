(function () {
    'use strict';
    const $ = id => document.getElementById(id);
    // Match the API's 03:00 Asia/Seoul meal-day boundary, independent of device timezone.
    const mealDate = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'});
    const today = () => mealDate.format(new Date(Date.now() - 3 * 60 * 60 * 1000));
    let shownDate = '', selectedDate = null, requestId = 0;
    let pending = null;
    const inFlight = new Map(), received = new Map();
    let loadingTimer;
    function loading(active, refreshing = false) {
        clearTimeout(loadingTimer);
        const indicator = $('today-menu-loading');
        indicator.hidden = !active;
        indicator.classList.toggle('is-refreshing', refreshing);
        $('today-menu-status').classList.toggle('meal-status-loading', active);
        if (!active) return;
        indicator.querySelector('strong').textContent = refreshing ? '최신 식단을 확인하고 있어요' : '식단을 불러오고 있어요';
        indicator.querySelector('small').textContent = '잠시만 기다려 주세요';
        $('today-menu-status').textContent = indicator.querySelector('strong').textContent;
        loadingTimer = setTimeout(() => {
            indicator.querySelector('small').textContent = '식당 응답이 늦어지고 있어요.';
            $('today-menu-status').textContent = '식당 응답이 늦어지고 있어요.';
        }, 8000);
    }
    const selected = () => selectedDate || today();
    const offset = date => Math.round((Date.parse(date)-Date.parse(today()))/86400000);
    const moveDate = (date, days) => new Date(Date.parse(date+'T12:00:00Z')+days*86400000).toISOString().slice(0,10);
    function updateNavigation(date) {
        const days = offset(date);
        if ($('today-menu-relative')) $('today-menu-relative').textContent = days===0?'오늘':days===1?'내일':days===-1?'어제':days>0?days+'일 뒤':Math.abs(days)+'일 전';
        if ($('today-menu-prev')) $('today-menu-prev').disabled = days<=-31;
        if ($('today-menu-next')) $('today-menu-next').disabled = days>=31;
        $('today-menu-relative').setAttribute('aria-label', dateLabel(date));
        if ($('today-menu-cards').dataset) $('today-menu-cards').dataset.menuDate = date;
    }
    const cacheKey = 'shift_today_menu_cache_v2';
    const cachedMenus = new Map();
    let cacheRead = false;
    function validMenu(data, date) {
        return data?.status === 'ok' && data.date === date && Number.isFinite(Date.parse(data.checkedAt)) &&
            Array.isArray(data.meals) && data.meals.length === 4 && data.meals.every(meal =>
                typeof meal.name === 'string' && Array.isArray(meal.groups) && meal.groups.length > 0 && meal.groups.length <= 12 &&
                meal.groups.every(group => typeof group.title === 'string' && Array.isArray(group.items) && group.items.length > 0 &&
                    group.items.length <= 50 && group.items.every(item => typeof item === 'string' && item.length <= 2000)));
    }
    function validMissing(data, date) {
        return data?.status === 'not_published' && data.date === date &&
            Number.isFinite(Date.parse(data.checkedAt)) && Date.now() - (Number(data.fetchedAt) || Date.parse(data.checkedAt)) < 3600000;
    }
    function readCache(date) {
        if (!cacheRead) {
            cacheRead = true;
            try {
                const raw = localStorage.getItem(cacheKey);
                const data = raw && raw.length <= 3000000 ? JSON.parse(raw) : {};
                for (const [day,menu] of Object.entries(data || {}).slice(-93)) if (validMenu(menu,day) || validMissing(menu,day)) cachedMenus.set(day,menu);
                // Carry over the previously saved single day without another request.
                const old = JSON.parse(localStorage.getItem('shift_today_menu_cache_v1') || 'null');
                if (old && validMenu(old,old.date) && !cachedMenus.has(old.date)) cachedMenus.set(old.date,old);
            } catch (_) { /* Storage can be disabled; memory caching still works. */ }
        }
        const menu = cachedMenus.get(date);
        return validMenu(menu,date) || validMissing(menu,date) ? menu : null;
    }
    const refreshAfter = 30 * 60_000;
    function stale(menu) {
        const age = Date.now() - (Number(menu?.fetchedAt) || Date.parse(menu?.checkedAt));
        return !Number.isFinite(age) || age < 0 || age >= refreshAfter;
    }
    function saveCache(data,id) {
        const prior = readCache(data.date);
        // A slower response may fill an uncovered day but must not roll
        // any newer result back, even when the two schedules overlap.
        if (prior && ((received.get(data.date) || 0) > id ||
                (prior.revision === data.revision && Date.parse(prior.checkedAt) > Date.parse(data.checkedAt)))) return;
        received.set(data.date,id);
        // The source document's checkedAt is not necessarily when we fetched it.
        data.fetchedAt = Date.now();
        cachedMenus.delete(data.date);
        cachedMenus.set(data.date,data);
        // Keep three months of successful menus without filling device storage.
        while (cachedMenus.size > 93) {
            const oldest = cachedMenus.keys().next().value;
            cachedMenus.delete(oldest); received.delete(oldest);
        }
    }
    function persistCache() {
        try {localStorage.setItem(cacheKey,JSON.stringify(Object.fromEntries(cachedMenus)));} catch (_) {}
    }
    async function requestMenu(date, id, force) {
        // Every response also carries the published days. Re-check it before
        // requesting another date and drop destinations already swiped past.
        if (inFlight.has(date)) return inFlight.get(date).request;
        if (pending) {
            const previous = pending;
            let deadline;
            try {
                await Promise.race([previous.request, new Promise(done=>{deadline=setTimeout(done,1200);})]);
            } catch { /* Try the selected date below. */ }
            finally { clearTimeout(deadline); }
            if (id !== requestId || date !== selected()) return null;
            const saved = !force && readCache(date);
            if (saved && !stale(saved)) return saved;
        }
        // Keep the last two slow days reusable too, with bounded concurrency.
        if (inFlight.size >= 3) {
            const oldest = inFlight.values().next().value;
            oldest.controller.abort();
            inFlight.delete(oldest.date);
        }
        const controller = new AbortController();
        const timeout = setTimeout(()=>controller.abort(),45000);
        const request = (async()=>{
            const response = await fetch('/api/today-menu?date='+encodeURIComponent(date),{cache:'no-store',signal:controller.signal});
            const data = await response.json().catch(()=>{throw Error('서버 연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.');});
            if (controller.signal.aborted) throw new DOMException('Cancelled','AbortError');
            if (!response.ok || data.status === 'error') throw new Error(data.message || '식단을 불러오지 못했어요. 다시 시도해 주세요.');
            if (data.date !== date) throw new Error('식단 날짜가 바뀌었어요. 새로고침해 주세요.');
            // Save the entire published schedule so moving to another day needs no download.
            const {menus, ...menu} = data;
            if (Array.isArray(menus)) for (const item of menus.slice(0,31)) {
                if (validMenu(item,item?.date)) saveCache({...item, revision:menu.revision},id);
            }
            if (validMenu(menu,date)) saveCache(menu,id);
            else if (data.status === 'not_published') saveCache({...menu,checkedAt:data.checkedAt || new Date().toISOString()},id);
            else if (data.status !== 'not_published') throw new Error('식단을 확인하지 못했어요. 잠시 후 다시 시도해 주세요.');
            persistCache();
            return readCache(date) || menu;
        })().finally(()=>{
            clearTimeout(timeout);
            if (inFlight.get(date)?.controller === controller) inFlight.delete(date);
            if (pending?.controller === controller) pending=null;
        });
        pending={date,request,controller};
        inFlight.set(date,pending);
        return request;
    }

    function dateLabel(date) {
        return new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'long',day:'numeric',weekday:'long'}).format(new Date(date + 'T12:00:00+09:00'));
    }
    function node(tag, className, text) {
        const el = document.createElement(tag);
        if (className) el.className = className;
        if (text !== undefined) el.textContent = text;
        return el;
    }
    function list(items) {
        const ul = node('ul','meal-items');
        for (const item of items) ul.appendChild(node('li','',item));
        return ul;
    }
    function choiceName(title) {
        const name = title.replace(/[\s·ㆍ•-]/g,'');
        return /간편식/.test(name) ? '간편식' : /별미공방/.test(name) ? '별미공방' : '';
    }
    const serviceWindows = {
        조식: [420, 540, '07:00–09:00'], 중식: [720, 810, '12:00–13:30'],
        석식: [1050, 1110, '17:30–18:30'], 야식: [1520, 1600, '01:20–02:40']
    };
    let expandedDate = '', cardUpdates = [];
    const choicesByPhase = new Map();
    function mealHeader(card, heading, date, name) {
        const slot = serviceWindows[name];
        if (!slot) return;
        const midnight = Date.parse(date + 'T00:00:00+09:00');
        const toggle = node('button', 'meal-fold-toggle');
        toggle.type = 'button';
        toggle.setAttribute('aria-label', name + ' ' + slot[2]);
        toggle.appendChild(node('span','meal-hours',slot[2]));
        const status = node('span','meal-serving-state');
        toggle.appendChild(status);
        const arrow = node('span','meal-fold-arrow');
        arrow.setAttribute('aria-hidden','true');
        toggle.appendChild(arrow);
        const update = (clicked = false) => {
            const minute = Math.floor((Date.now() - midnight) / 60000);
            const ended = minute >= slot[1];
            const key = name + (ended ? '-ended' : '-upcoming');
            let expanded = choicesByPhase.get(key) ?? !ended;
            if (clicked) {
                expanded = !expanded;
                choicesByPhase.set(key, expanded);
            }
            const next = Object.keys(serviceWindows).find(k => minute < serviceWindows[k][1]);
            const state = ended ? '종료' : minute >= slot[0] ? '배식 중' : next === name ? '다음 식사' : '';
            if (status.textContent !== state) status.textContent = state;
            status.hidden = !state;
            card.dataset.collapsed = String(!expanded);
            toggle.setAttribute('aria-expanded',String(expanded));
        };
        toggle.addEventListener('click', () => update(true));
        heading.appendChild(toggle);
        update();
        cardUpdates.push(update);
    }
    function render(data) {
        if (expandedDate !== data.date) choicesByPhase.clear();
        expandedDate = data.date;
        cardUpdates = [];
        const cards = $('today-menu-cards');
        cards.replaceChildren();
        for (const meal of data.meals) {
            const card = node('article','meal-card');
            card.setAttribute('data-meal',meal.name);
            const heading = node('div','meal-card-heading');
            heading.appendChild(node('h2','',meal.name));
            mealHeader(card, heading, data.date, meal.name);
            card.appendChild(heading);
            const choices = meal.groups.slice(1).filter(group => choiceName(group.title));
            const additions = meal.groups.slice(1).filter(group => !choiceName(group.title));
            const body = node('div','meal-card-body'+(choices.length?' has-sides':''));
            const main = node('section','meal-main');
            main.setAttribute('aria-label',meal.name+' '+meal.groups[0].title);
            main.appendChild(node('h3','meal-group-title',meal.groups[0].title));
            main.appendChild(list(meal.groups[0].items));
            for (const group of additions) {
                const section = node('section','meal-addon');
                const plus = /^\s*(?:plus|\+)\s*$/i.test(group.title);
                section.appendChild(node('h3','meal-group-title',group.title+(plus?' · 추가 제공':'')));
                section.appendChild(list(group.items));
                main.appendChild(section);
            }
            body.appendChild(main);
            if (choices.length) {
                const sides = node('aside','meal-sides');
                sides.setAttribute('aria-label',meal.name+' 선택 메뉴');
                sides.appendChild(node('p','meal-choice-label','선택 메뉴'));
                for (const group of choices) {
                    const section = node('section','meal-side-group');
                    const title = node('h3','meal-group-title meal-choice-title',choiceName(group.title));
                    section.appendChild(title);
                    section.appendChild(list(group.items));
                    sides.appendChild(section);
                }
                body.appendChild(sides);
            }
            card.appendChild(body);
            cards.appendChild(card);
        }
        if(!window.matchMedia?.('(prefers-reduced-motion:reduce)')?.matches&&cards.animate){cards.getAnimations().forEach(a=>a.cancel());cards.animate([{opacity:.4},{opacity:1}],{duration:160,easing:'ease-out'});}
        $('today-menu-status').textContent = '';
        $('today-menu-empty').hidden = true;
        mountedMenu = data;
        $('today-menu-note').hidden = false;
        weekly.home(data);
    }
    let mountedMenu = null;
    function empty(message, missing) {
        mountedMenu = null;
        cardUpdates = [];
        $('today-menu-cards').replaceChildren();
        $('today-menu-empty').hidden = false;
        $('today-menu-empty').textContent = message;
        $('today-menu-note').hidden = true;
        $('today-menu-status').textContent = message;
        weekly.home(missing || {date:selected(),status:'unavailable'});
    }
    async function load(force = false, quietly = false) {
        const date = selected();
        weekly.select(date);
        updateNavigation(date);
        const id = ++requestId;
        loading(false);
        $('today-menu-panel').setAttribute('aria-busy','false');
        let background = quietly && shownDate === date && Boolean(readCache(date));
        if (!force) {
            const saved = readCache(date);
            if (saved) {
                if (saved === mountedMenu && shownDate === date && $('today-menu-cards').querySelector('.meal-card')) {
                    cardUpdates.forEach(update => update());
                } else if (validMenu(saved,date)) render(saved);
                else empty(saved.message,saved);
                shownDate = date;
                if (!validMenu(saved,date) || !stale(saved)) return;
                background = true;
            }
        }
        if (shownDate !== date) {
            $('today-menu-cards').replaceChildren();
            $('today-menu-note').hidden = true;
        }
        if (!background) loading(true, Boolean($('today-menu-cards').querySelector('.meal-card')));
        $('today-menu-panel').setAttribute('aria-busy','true');
        if (!background) $('today-menu-empty').hidden = true;
        try {
            const data = await requestMenu(date,id,force);
            if (id !== requestId || date !== selected()) return;
            if (validMenu(data,date)) render(data);
            else empty(data.message,data);
            shownDate = date;
        } catch (error) {
            if (id !== requestId) return;
            if (background) {
                $('today-menu-status').textContent = '저장된 식단이에요. 최신 식단은 연결 후 다시 확인해 주세요.';
                return;
            }
            empty(error.name === 'TimeoutError' || error.name === 'AbortError' ? '식단을 불러오는 데 시간이 걸려요. 잠시 후 다시 시도해 주세요.' : error.message === 'Failed to fetch' ? '인터넷 연결을 확인한 뒤 다시 시도해 주세요.' : error.message);
        } finally {
            if (id !== requestId) return;
            loading(false);
            $('today-menu-panel').setAttribute('aria-busy','false');
        }
    }
    const visible = () => !document.hidden && document.body.dataset.view === 'menu';
    document.addEventListener('visibilitychange',() => {if (visible()) load();});
    function scheduleMinute() {
        const timer = setTimeout(() => {
            if (!document.hidden && document.body.dataset.view === 'menu') {
                if ((!selectedDate && shownDate !== today()) || (!pending && mountedMenu && stale(mountedMenu))) load();
                else cardUpdates.forEach(update => update());
            }
            scheduleMinute();
        }, 60000 - Date.now() % 60000);
        timer?.unref?.();
    }
    scheduleMinute();
    function changeDate(days) {
        const date = moveDate(selected(),days);
        if (Math.abs(offset(date))>31) return;
        selectedDate = date===today()?null:date;
        const loading = load();
        window.AppMotion?.reveal($('today-menu-panel'), days);
        return loading;
    }

    const keywordEndpoint = '/api/meal-keywords?transport=web';
    const keywordRenewalKey = 'work_routine_web_meal_alert_renewal_v1';
    const keywordMeals = ['조식','중식','석식','야식'];
    function keywordForm() {
        const dialog = node('dialog','meal-keyword-dialog');
        dialog.setAttribute('aria-labelledby','meal-keyword-title');
        dialog.innerHTML = '<header><h2 id="meal-keyword-title">식단 알림</h2><form method="dialog"><button type="submit" aria-label="식단 알림 닫기">닫기</button></form></header>'
            + '<p class="meal-keyword-rule">등록한 메뉴가 나오면 1차 식사 30분 전에 알려드려요.</p>'
            + '<label>알림 기준 <select><option value="work">내 근무에 맞춰서</option><option value="always">항상</option></select></label>'
            + '<form class="meal-keyword-add"><label class="sr-only" for="meal-keyword-input">메뉴 이름</label><input id="meal-keyword-input" type="text" maxlength="30" placeholder="예: 제육볶음" disabled><button type="submit" class="meal-keyword-save" disabled>추가</button></form>'
            + '<div class="meal-keyword-list" aria-label="저장된 식단 알림"></div>'
            + '<p class="meal-keyword-status" role="status"></p>'
            + '<section class="meal-keyword-schedule" aria-labelledby="meal-keyword-schedule-title"><h3 id="meal-keyword-schedule-title">알림 시간</h3><ul></ul><p>조식 07:00~09:00 · 한국 시간 기준</p></section>';
        const times = ['06:50','11:30','17:00','다음 날 00:50'];
        const images = ['meal-breakfast.png','meal-rice-bowl.png','meal-dinner.png','meal-late-night.png'];
        const schedule = dialog.querySelector('.meal-keyword-schedule ul');
        keywordMeals.forEach((meal, index) => {
            const row = node('li');
            const art = node('img');
            art.src = './assets/icons/' + images[index] + '?v=1';
            art.alt = '';
            art.width = art.height = 20;
            row.append(art, node('span','',meal), node('strong','',times[index]));
            schedule.append(row);
        });
        document.body.appendChild(dialog);
        return dialog;
    }
    let keywordDialog, keywordPreferences, keywordRead, savingKeyword = false, renewingKeywords = false;
    const normalizeKeyword = text => text.normalize('NFKC').replace(/\s+/g,'').toLocaleLowerCase('ko');
    const assignedGroup = () => {
        const group = localStorage.getItem('shift_active_group');
        return ['A','B','C'].includes(group) ? group : null;
    };
    function workWindow(group) {
        const start = today();
        let days = '';
        for (let i = 0; i < 91; i++) {
            const date = moveDate(start,i).split('-').map(Number);
            const shift = getActualShift(new Date(date[0],date[1]-1,date[2],12),group);
            const type = /^(?:HALF|UNPAID_HALF|NO_OT)/.test(shift.type) ? shift.origType : shift.type;
            days += /^(?:SPECIAL_)?DAY(?:_NO_OT)?$/.test(type) ? 'D' : /^(?:SPECIAL_)?NIGHT(?:_NO_OT)?$/.test(type) ? 'N' : '0';
        }
        return {start,days};
    }
    const availableWebPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    async function keywordRequest(body) {
        const response = await fetch(keywordEndpoint,{
            credentials:'same-origin', cache:'no-store', signal:AbortSignal.timeout(12000),
            ...(body ? {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,transport:'web'})} : {})
        });
        const data = await response.json().catch(()=>{throw Error('서버 연결이 잠시 불안정해요. 잠시 후 다시 시도해 주세요.');});
        if (!response.ok) throw new Error(data.message || '식단 알림에 연결하지 못했어요.');
        return data;
    }
    async function mealPushSubscription(publicKey) {
        if (!availableWebPush()) throw new Error('이 브라우저에서는 알림을 받을 수 없어요. iPhone에서는 사이트를 홈 화면에 추가한 뒤 열어 주세요.');
        if (await Notification.requestPermission() !== 'granted') throw new Error('브라우저의 알림 권한을 먼저 허용해 주세요.');
        await navigator.serviceWorker.register('/parking-sw.js');
        const registration = await navigator.serviceWorker.ready;
        const existing = await registration.pushManager.getSubscription();
        if (existing) return existing.toJSON();
        const base64 = publicKey.replace(/-/g,'+').replace(/_/g,'/');
        const key = Uint8Array.from(atob(base64.padEnd(Math.ceil(base64.length/4)*4,'=')),letter => letter.charCodeAt(0));
        const subscription = await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
        return subscription.toJSON();
    }
    async function openKeywordAlert() {
        if (savingKeyword) return;
        if (!keywordDialog) {
            keywordDialog = keywordForm();
            keywordDialog.querySelector('.meal-keyword-add').addEventListener('submit',event => {
                event.preventDefault();
                void saveKeywordAlert($('meal-keyword-input').value.trim());
            });
            $('meal-keyword-input').addEventListener('input', updateKeywordInput);
            keywordDialog.querySelector('select').addEventListener('change',saveKeywordMode);
            keywordDialog.addEventListener('cancel',event => { if (savingKeyword) event.preventDefault(); });
        }
        keywordPreferences = null;
        $('meal-keyword-input').value = '';
        const mode = keywordDialog.querySelector('select');
        mode.options[0].disabled = !assignedGroup();
        mode.value = assignedGroup() ? 'work' : 'always';
        paintKeywordDialog('알림 설정을 확인하고 있어요.');
        if (!keywordDialog.open) keywordDialog.showModal();
        const read = keywordRequest();
        keywordRead = read;
        try {
            const data = await read;
            if (keywordRead !== read) return;
            keywordPreferences = data;
            if (data.enabled && (data.mode !== 'work' || assignedGroup())) mode.value = data.mode;
            paintKeywordDialog();
        } catch (error) {
            if (keywordRead === read) keywordDialog.querySelector('.meal-keyword-status').textContent = error.message;
        }
    }
    const canRegisterKeyword = () => Boolean(keywordPreferences?.available && keywordPreferences.publicKey && availableWebPush());
    function updateKeywordInput() {
        const input = $('meal-keyword-input');
        input.disabled = savingKeyword || !canRegisterKeyword();
        keywordDialog.querySelector('.meal-keyword-save').disabled = input.disabled || !input.value.trim();
    }
    function paintKeywordDialog(message) {
        const status = keywordDialog.querySelector('.meal-keyword-status');
        const list = keywordDialog.querySelector('.meal-keyword-list');
        list.replaceChildren();
        for (const word of keywordPreferences?.keywords || []) {
            const button = node('button','',word+' ×');
            button.type = 'button';
            button.disabled = savingKeyword;
            button.setAttribute('aria-label',word+' 알림 삭제');
            button.addEventListener('click',() => saveKeywordAlert(word, true));
            list.appendChild(button);
        }
        updateKeywordInput();
        keywordDialog.querySelector('select').disabled = savingKeyword || !canRegisterKeyword();
        keywordDialog.querySelector('header button').disabled = savingKeyword;
        const keywordButton = $('today-menu-keyword-alerts');
        if (keywordPreferences && keywordButton) keywordButton.dataset.enabled = String(Boolean(keywordPreferences.enabled));
        status.textContent = message || (!availableWebPush()
            ? '웹 알림을 지원하는 브라우저에서 켜 주세요. iPhone에서는 홈 화면에 추가한 사이트에서 켤 수 있어요.'
            : !canRegisterKeyword() ? '웹 식단 알림에 연결하지 못했어요.' : '');
    }
    async function saveKeywordAlert(word, removing = false) {
        if (savingKeyword || !keywordPreferences || !word || (!removing && !canRegisterKeyword())) return;
        if (!removing && keywordPreferences.keywords?.some(saved => normalizeKeyword(saved) === normalizeKeyword(word))) {
            keywordDialog.querySelector('.meal-keyword-status').textContent = '이미 등록한 메뉴예요.';
            return;
        }
        const mode = keywordDialog.querySelector('select').value;
        const group = assignedGroup();
        savingKeyword = true;
        paintKeywordDialog('저장하고 있어요.');
        let message;
        try {
            const payload = {action:removing ? 'removeKeyword' : 'addKeyword',keyword:word};
            if (!removing) {
                payload.subscription = await mealPushSubscription(keywordPreferences.publicKey);
                payload.meals = keywordMeals;
                payload.mode = mode;
                if (mode === 'work' && group) payload.workWindow = workWindow(group);
            }
            keywordPreferences = await keywordRequest(payload);
            if (!removing) $('meal-keyword-input').value = '';
            rememberKeywordRenewal(keywordPreferences, payload.workWindow && keywordScheduleSignature(group, payload.workWindow));
            message = removing ? '이 메뉴의 알림을 껐어요.' : '이 메뉴의 알림을 켰어요.';
        } catch (error) {
            message = error.message;
        } finally {
            savingKeyword = false;
            paintKeywordDialog(message);
        }
    }
    async function saveKeywordMode() {
        if (savingKeyword || !keywordPreferences?.enabled) return;
        const select = keywordDialog.querySelector('select');
        const mode = select.value;
        const group = assignedGroup();
        const previous = keywordPreferences.mode;
        if (mode === previous || (mode === 'work' && !group)) return;
        savingKeyword = true;
        paintKeywordDialog('저장하고 있어요.');
        let message;
        try {
            const schedule = mode === 'work' ? workWindow(group) : null;
            keywordPreferences = await keywordRequest({action:'updatePreferences',meals:keywordPreferences.meals || keywordMeals,mode,...(schedule ? {workWindow:schedule} : {})});
            rememberKeywordRenewal(keywordPreferences,schedule && keywordScheduleSignature(group,schedule));
            message = '알림 기준을 저장했어요.';
        } catch (error) {
            select.value = previous;
            message = error.message;
        } finally {
            savingKeyword = false;
            paintKeywordDialog(message);
        }
    }
    // Only retain the schedule sent to meal alerts, not leave or personal edits from other rosters.
    const keywordScheduleSignature = (group, schedule) => group + ':' + schedule.start + ':' + schedule.days;
    function rememberKeywordRenewal(preferences, sentSignature) {
        try {
            const group = assignedGroup();
            if (!preferences?.enabled || preferences.mode !== 'work' || !group) {
                localStorage.removeItem(keywordRenewalKey);
                return;
            }
            // A removal or slow reply must never mark a newer local edit as delivered.
            if (sentSignature) {
                localStorage.setItem(keywordRenewalKey,JSON.stringify({syncedAt:Date.now(),signature:sentSignature}));
                if (sentSignature !== keywordScheduleSignature(group,workWindow(group))) queueRenewal();
            }
        } catch (_) { /* Saving the alert does not depend on browser storage. */ }
    }
    async function renewKeywordSchedule() {
        if (document.hidden || renewingKeywords || savingKeyword) return;
        let saved, group, signature, schedule;
        try {
            saved = JSON.parse(localStorage.getItem(keywordRenewalKey));
            group = assignedGroup();
            if (!saved || !group) return;
            schedule = workWindow(group);
            signature = keywordScheduleSignature(group,schedule);
            if (saved.signature === signature && Date.now() - saved.syncedAt < 7*86400000) return;
        } catch (_) { return; }
        renewingKeywords = true;
        try {
            const preferences = await keywordRequest();
            if (preferences.enabled && preferences.mode === 'work') {
                if (savingKeyword || group !== assignedGroup()) return queueRenewal();
                await keywordRequest({action:'refreshWorkWindow',workWindow:schedule});
            }
            rememberKeywordRenewal(preferences, signature);
        } catch (_) { /* The existing work window stays valid while a later visit retries. */ }
        finally { renewingKeywords = false; }
    }
    // Only the small revision is polled. Keep cached meals on screen if the
    // service is unreachable, and never keep polling a background tab.
    const weekly = (() => {
        const monday = date => moveDate(date,-((new Date(date+'T00:00:00Z').getUTCDay()+6)%7));
        const eligible = date => {
            const start = monday(today());
            return date >= start && date < moveDate(start,14);
        };
        const dayTitle = date => Number(date.slice(5,7))+'월 '+Number(date.slice(8))+'일';
        const range = week => dayTitle(week.weekStart)+' ~ '+dayTitle(week.weekEnd);
        const weekTitle = week => week.weekStart === monday(today()) ? '이번 주' : '다음 주';
        const administrator = '/api/today-menu?feature=admin&action=';
        const maxBytes = 3 * 1024 * 1024;
        const paths = {
            back:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',check:'m5 12 4 4L19 6',
            upload:'M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3M12 15V3m-5 5 5-5 5 5',
            sync:'M3 11a9 9 0 0 1 15-6l2.4 2.5M21 3v5h-5M21 13a9 9 0 0 1-15 6l-2.4-2.5M3 21v-5h5',
            file:'M6 2h8l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2ZM14 2v6h5M8.5 12H15M8.5 16H13',
            shield:'m12 2 8 3v6q0 7-8 11-8-4-8-11V5Zm-4 9 3 3 5-5',
            phone:'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm4 17h2M10 5h4',
            android:'M4 16v-2a8 8 0 0 1 16 0v2H4ZM7 7 4 3m13 4 3-4M8 12h.3m7.4 0h.3M7 19h10',
            globe:'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM2.5 12h19M12 2.5c-5 4-5 15 0 19 5-4 5-15 0-19Z'
        };
        function icon(name) {
            const el = node('span','wm-icon');
            el.setAttribute('aria-hidden','true');
            el.innerHTML = '<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>';
            return el;
        }
        function button(label,style,action) {
            const b = node('button',style,label);
            b.type = 'button';
            b.addEventListener('click',action);
            return b;
        }
        const tray = node('span','wm-tray');
        tray.innerHTML = `<svg aria-hidden="true" viewBox="0 0 166 112">
<defs><linearGradient id="wr-dome" x1=".14" x2=".9" y1="0" y2="1"><stop stop-color="#aedaff"/><stop offset=".5" stop-color="#6eacff"/><stop offset="1" stop-color="#367ce9"/></linearGradient><linearGradient id="wr-rim" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#529aff"/><stop offset="1" stop-color="#1a60cc"/></linearGradient></defs>
<ellipse cx="80" cy="93" rx="55" ry="5" fill="#3075da" opacity=".11"/>
<g transform="rotate(-8 48 60)"><path d="M25 37v13q0 5 5 5h4q5 0 5-5V37m-7 0v39" fill="none" stroke="#a7c6ee" stroke-width="4.5" stroke-linecap="round"/></g>
<ellipse cx="126" cy="44" rx="8" ry="11" fill="#aecfee" transform="rotate(15 126 44)"/><path d="m125 50-7 25" stroke="#aecfee" stroke-width="5" stroke-linecap="round"/>
<rect x="69" y="22" width="18" height="13" rx="6" fill="#3077e7"/><path d="M33 76a45 45 0 0 1 90 0Z" fill="url(#wr-dome)"/>
<path d="M47 58q5-12 17-16" stroke="#fff" opacity=".58" stroke-width="5" stroke-linecap="round" fill="none"/>
<path d="M22 77q-2 0 0 4l7 6q2 2 7 2h86l12-10Z" fill="#b7d8ff"/><rect x="19" y="73" width="119" height="8.8" rx="4.4" fill="url(#wr-rim)"/>
<circle cx="123" cy="78" r="21" fill="#fff" stroke="#f8b743" stroke-width="5.6"/><path d="M123 67v11l7 4" stroke="#b16a17" stroke-width="4" stroke-linecap="round" fill="none"/>
<path d="M44 11q0 9-9 9 9 0 9 9 0-9 9-9-9 0-9-9" fill="#ffbf41"/><path d="M114 13q0 7-7 7 7 0 7 7 0-7 7-7-7 0-7-7" fill="#7fb1f9"/><circle cx="147" cy="47" r="3" fill="#ffce63"/>
</svg>`;
        const exposed = node('div','wm-home');
        exposed.hidden = true;
        $('today-menu-cards').before?.(exposed);
        const favorite = node('section','wm-favorite');
        favorite.hidden = true;
        $('today-menu-empty').after?.(favorite);
        let favoriteWeek = '', favoritePending = false;
        let connected = false, access = null, checking = null, menu = null, statusAt = 0;
        let dialog, session, activeWeek = '', pollTimer, poll;
        async function loadFavorite() {
            const week=monday(today());
            if (favoriteWeek===week) {
                favorite.hidden=!favorite.childElementCount;
                return;
            }
            if (favoritePending || !visible()) return;
            favoritePending=true;
            const controller=new AbortController();
            const timeout=setTimeout(()=>controller.abort(),12000);
            try {
                const r=await fetch('/api/meal-votes',{cache:'no-store',credentials:'same-origin',signal:controller.signal});
                if (!r.ok) return;
                const {weekly:report}=await r.json();
                if (report?.week!==week || monday(today())!==week || !Array.isArray(report.mostLiked)) return;
                favoriteWeek=week;
                favorite.replaceChildren();
                const top=report.mostLiked.find(row=>row.up>0 && typeof row.items?.[0]==='string' && row.items[0].trim());
                if (!top) return;
                const period=n=>moveDate(week,n).slice(5).replace('-','.');
                const heading=node('div');
                heading.append(node('strong','','지난주 인기 메뉴'),node('small','wm-muted',period(-7)+' ~ '+period(-1)));
                const body=node('div');
                const trophy=node('span','wm-icon');
                trophy.setAttribute('aria-hidden','true');
                trophy.innerHTML='<svg viewBox="0 0 32 32"><path d="M5 6h22v6c0 8-5 12-11 12S5 20 5 12" fill="#ffbf38"/><path d="M7 9H2q0 9 8 9m15-9h5q0 9-8 9M16 23v5m-5 0h10" fill="none" stroke="#f5a017" stroke-linecap="round" stroke-width="3"/><path d="m16 8 1.7 3.7 4 .5-3 2.9.8 4-3.5-2-3.5 2 .8-4-3-2.9 4-.5Z" fill="white"/></svg>';
                const label=node('span');
                label.append(node('strong','',top.items[0]),node('small','wm-muted','지난주에 좋아요를 가장 많이 받았어요'));
                body.append(trophy,label);
                favorite.append(heading,body);
                favorite.hidden=menu?.status!=='not_published';
            } catch (_) { /* A missing rating must not interfere with registration. */ }
            finally { clearTimeout(timeout); favoritePending=false; }
        }
        function paintAccess() {
            exposed.hidden = true;
            exposed.replaceChildren();
            const empty = $('today-menu-empty');
            empty.querySelector?.('.wm-actions')?.remove?.();
            if (!access || !menu || menu.date !== selected() || !eligible(menu.date) ||
                    access.weekStart !== monday(menu.date)) return;
            // The first HR download can fail even though the status API still
            // knows which dates an authorized administrator can fill.
            const unavailable = menu.status==='unavailable' && access.menus.some(m=>m.date===menu.date && m.source==='missing');
            if ((menu.status === 'not_published' || unavailable) && access.count > 0) {
                const controls = node('span','wm-actions');
                const open = button('주간 식단표 등록','wm-primary', () => show('choose'));
                open.prepend(icon('upload'));
                open.setAttribute('aria-haspopup','dialog');
                const note = node('small','wm-muted','관리자에게만 보이는 버튼이에요');
                note.prepend(icon('shield'));
                controls.append(open,note);
                empty.append(controls);
            } else if (menu.status === 'ok') {
                const hr = (menu.source || access.menus.find(m=>m.date===menu.date)?.source) === 'hr';
                const stamp = node('span','wm-chip'+(hr?' wm-hr':''),hr?'회사 HR 자동 반영':'관리자 등록');
                stamp.prepend(icon(hr?'sync':'file'));
                const open = button(weekTitle(access)+' 식단 관리','wm-link',() => show('manage'));
                open.append(icon('right'));
                open.setAttribute('aria-haspopup','dialog');
                exposed.append(stamp,open);
                exposed.hidden = false;
            }
        }
        function home(data) {
            menu = data;
            favorite.hidden=true;
            if (data?.status === 'not_published' && data.revision) {
                const heading = node('strong','',data.date===today()?'오늘 식단을 기다리고 있어요':'이날 식단을 기다리고 있어요');
                const hint = node('span','wm-muted','회사 HR에 식단이 올라오면 여기에 자동으로 보여드려요.');
                $('today-menu-empty').replaceChildren(tray,heading,hint);
                $('today-menu-status').textContent = heading.textContent;
                loadFavorite();
            }
            // A cold start can complete HR sync just after the status request.
            if (access && access.revision!==undefined && menu?.revision && menu.revision!==access.revision) checkAccess();
            paintAccess();
        }
        function resetAccess() {
            checking?.abort();
            checking = null;
            access = null;
            statusAt = 0;
            endSession();
            paintAccess();
        }
        function select(date) {
            if (menu?.date !== date) home(null);
            const week = eligible(date) ? monday(date) : '';
            if (week !== activeWeek) {
                activeWeek = week;
                resetAccess();
            }
            if (visible() && connected && week && !checking && !statusAt) checkAccess();
        }
        async function adminRequest(action,date,signal,payload,csrf) {
            const res = await fetch(administrator+action+'&date='+encodeURIComponent(date),{
                cache:'no-store',credentials:'same-origin',signal,
                ...(payload ? {method:'POST',body:JSON.stringify(payload),headers:{
                    'Content-Type':'application/json','X-Shift-CSRF':csrf
                }} : {})
            });
            const data = await res.json().catch(()=>null);
            if (!res.ok || !data) {
                const err = new Error(data?.message || '식단표를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.');
                err.status = res.status;
                throw err;
            }
            if (data.canManage !== true || !data.csrf) return null;
            if (data.weekStart !== monday(date) || data.weekEnd !== moveDate(data.weekStart,6) ||
                    !Array.isArray(data.menus) || data.menus.length !== 7 ||
                    !data.menus.every((m,i) => m?.date === moveDate(data.weekStart,i) &&
                        (m.source === 'missing' || (['manual','hr'].includes(m.source) &&
                            Array.isArray(m.meals) && m.meals.length===4 && m.meals.every(meal=>
                                keywordMeals.includes(meal.name) && meal.groups?.[0]?.items?.length)))) ||
                    !Number.isInteger(data.count) || data.count < 0 || data.count > 7 ||
                    (action==='preview' && (!data.previewId || data.menus.some(m=>m.source==='missing')))) {
                throw Error('식단표 날짜와 식사 정보를 다시 확인해 주세요.');
            }
            return data;
        }
        async function checkAccess() {
            if (checking || !connected || !visible() || !eligible(selected())) return;
            const current = checking = new AbortController();
            const timeout = setTimeout(()=>current.abort(),15000);
            try {
                const data = await adminRequest('status',selected(),current.signal);
                if (current !== checking || current.signal.aborted) return;
                if (session && (!data || data.csrf !== session.csrf)) endSession();
                access = data;
                statusAt = Date.now();
                if (session && !session.request && session.screen!=='success' &&
                    JSON.stringify(session.week.menus)!==JSON.stringify(data.menus)) {
                    session.week=data;
                    if (!data.count) {
                        session.screen='manage';
                        session.preview=null;
                        session.notice='회사 식단이 모두 올라왔어요.';
                        draw();
                    } else if (session.screen==='review') outdated('식단이 바뀌었어요. PDF를 다시 선택해 주세요.');
                    else if (session.screen==='manage') draw();
                }
                paintAccess();
            } catch (e) {
                if (checking !== current) return;
                // Only a verified session may open the picker. No roles in storage.
                if (e.status===401 || e.status===403) endSession();
                access = null;
                statusAt = 0;
                paintAccess();
            } finally {
                clearTimeout(timeout);
                if (checking===current) checking=null;
            }
        }
        function refresh() {
            // An old request in the same tab must never restore pre-publication
            // content or satisfy the first request for a new revision.
            for (const item of inFlight.values()) item.controller.abort();
            inFlight.clear();
            pending=null;
            return load(true,true);
        }
        async function checkRevision() {
            if (!visible() || poll || pending) return;
            const date = selected(), saved = menu;
            if (!saved || saved.date!==date) return;
            const current = poll = new AbortController();
            const timeout = setTimeout(()=>current.abort(),10000);
            try {
                const r = await fetch('/api/today-menu?feature=revision',{
                    cache:'no-store',credentials:'omit',signal:current.signal
                });
                if (!r.ok) return;
                const {revision} = await r.json();
                if (!revision || current.signal.aborted || !visible() || selected()!==date || pending || saved!==menu) return;
                if (revision !== saved.revision) {
                    checkAccess();
                    await refresh();
                }
            } catch (_) { /* Keep the last successful menu through a network outage. */ }
            finally {
                clearTimeout(timeout);
                if(poll===current) poll=null;
            }
        }
        function observe() {
            clearInterval(pollTimer);
            if (!visible()) {
                poll?.abort();
                poll=null;
                if (document.body.dataset.view!=='menu') resetAccess();
                return;
            }
            if (connected && !checking && !session?.request) checkAccess();
            checkRevision();
            pollTimer=setInterval(()=>{
                if (!visible()) return;
                if (connected && !access && !statusAt) checkAccess();
                checkRevision();
            },15000);
        }
        window.addEventListener?.('shift-account-changed',event=>{
            connected = Boolean(event.detail?.owner);
            resetAccess();
            if (connected && visible()) checkAccess();
        });
        window.addEventListener?.('pagehide',resetAccess);
        window.addEventListener?.('pageshow',event=>{if(event.persisted)observe();});
        window.addEventListener?.('online',()=>{if(visible())observe();});
        document.addEventListener('visibilitychange',observe);
        if (typeof MutationObserver !== 'undefined') new MutationObserver(observe).observe(document.body,{attributes:true,attributeFilter:['data-view']});
        // Private file and preview state only lives in this modal. Cancellation,
        // account changes and leaving the menu invalidate late asynchronous work.
        function endSession() {
            if (session) {
                session.request?.abort();
                session = null;
            }
            if (dialog?.open) dialog.close();
            dialog?.replaceChildren();
        }
        function show(screen) {
            if (!connected || !access || !eligible(selected()) || activeWeek!==access.weekStart) return;
            if (!dialog) {
                dialog = node('dialog','wm-dialog');
                dialog.id = 'weekly-menu-dialog';
                dialog.dataset.fullscreenPage = '';
                dialog.setAttribute('aria-labelledby','wm-heading');
                dialog.addEventListener('cancel',e=>{e.preventDefault();back();});
                dialog.addEventListener('close',()=>{if(!dialog.open)endSession();});
                document.body.append(dialog);
            }
            session = {date:selected(),csrf:access.csrf,week:access,day:selected(),screen,from:screen};
            draw();
            dialog.showModal();
        }
        function back(){
            if (!session || session.saving) return;
            if (session.screen==='review') choose();
            else if (session.screen==='choose' && session.from==='manage') {
                session.request?.abort();
                session.request = null;
                session.screen = 'manage';
                session.notice = '';
                draw();
            } else endSession();
        }
        function choose(){
            session.week=access || session.week;
            session.preview = null;
            session.notice='';
            session.screen='choose';
            draw();
        }
        function outdated(message) {
            if (!session || session.saving) return;
            session.preview=null;
            session.screen='choose';
            session.notice=message;
            draw();
        }
        function chooserBody(s){
            const header=node('div','wm-intro');
            header.append(node('h3','','식단표 PDF를 선택해 주세요'),node('p','wm-muted','회사 HR에 없는 날짜만 채워요. 이미 올라온 회사 식단은 그대로 유지해요.'));
            const picker = node('input');
            picker.type='file';
            picker.accept='application/pdf,.pdf';
            picker.hidden=true;
            picker.setAttribute('aria-label','주간 식단표 PDF');
            picker.addEventListener('change',()=>{
                if (s===session && picker.files?.[0]) submit('preview',picker.files[0]);
            });
            const file=button('','wm-box wm-file',()=>picker.click());
            const desc=node('span');
            desc.append(node('strong','',s.request?'식단표를 읽고 있어요…':'PDF 선택하기'),node('small','wm-muted',range(s.week)+' · 최대 3MB'));
            file.append(icon('file'),desc,icon('right'));
            file.disabled=!!s.request;
            const hint=node('div','wm-info');
            hint.append(icon('sync'),node('span','','회사 HR에 새 식단이 올라오면 해당 날짜만 자동으로 바뀌어요.'));
            return [header,picker,file,hint];
        }
        function selectDay(s,week,preview) {
            const entry=week.menus.find(day=>day.date===s.day);
            const row=node('div','wm-row');
            const tag = entry.source==='hr'?'회사 HR 유지':entry.source==='missing'?'미등록':preview?'PDF 미리보기':'관리자 등록';
            row.append(node('h3','',dateLabel(entry.date)),node('span','wm-chip'+(entry.source==='hr'?' wm-hr':''),tag));
            const body=node('div','wm-box wm-list');
            if(entry.source==='missing')body.append(node('p','wm-muted','식단이 비어 있어요.'));
            for(const meal of entry.meals) {
                const line=node('article','wm-dish');
                const image=node('img');
                image.alt='';
                image.width=image.height=30;
                image.src='./assets/icons/'+['meal-breakfast','meal-rice-bowl','meal-dinner','meal-late-night'][keywordMeals.indexOf(meal.name)]+'.png?v=1';
                const copy=node('div'), [main,...more]=meal.groups;
                copy.append(node('strong','',meal.name+'　'+main.items[0]));
                if(main.items.length>1)copy.append(node('p','wm-muted',main.items.slice(1).join(' · ')));
                if(more.length) {
                    const extra=node('details');
                    extra.append(node('summary','','추가·선택 메뉴'));
                    for(const group of more) extra.append(node('p','wm-muted',group.title+' · '+group.items.join(' · ')));
                    copy.append(extra);
                }
                line.append(image,copy);
                body.append(line);
            }
            return [row,body];
        }
        function detailBody(s,preview) {
            const w=preview?s.preview:s.week;
            const official=w.menus.filter(m=>m.source==='hr').length;
            const manual=s.week.menus.filter(m=>m.source==='manual').length;
            const title=node('div','wm-row');
            title.append(node('h3','',range(w)),node('span','wm-chip wm-hr',preview?'인식 완료':'자동 확인 중'));
            const summary=preview
                ? [official?'HR '+official+'일 유지':'',manual?manual+'일 교체':'',w.count-manual>0?(w.count-manual)+'일 추가':''].filter(Boolean).join(' · ')
                : ['회사 HR '+official+'일',manual?'직접 등록 '+manual+'일':'',w.count-manual>0?'미등록 '+(w.count-manual)+'일':''].filter(Boolean).join(' · ');
            const week=node('div','wm-box');
            week.append(title,node('p','wm-muted',summary));
            const strip=node('div','wm-strip');
            const detail=node('div','wm-detail');
            detail.setAttribute('aria-live','polite');
            for (const [i,m] of w.menus.entries()) {
                const day=button('','wm-day',()=>{
                    s.day=m.date;
                    for (const el of strip.children) el.setAttribute('aria-pressed',String(day===el));
                    detail.replaceChildren(...selectDay(s,w,preview));
                });
                const source=m.source==='hr'?'HR':m.source==='manual'?'PDF':'없음';
                day.setAttribute('aria-pressed',String(s.day===m.date));
                day.setAttribute('aria-label',dateLabel(m.date)+' '+source);
                day.dataset.source=m.source;
                day.append(node('small','','월화수목금토일'[i]),node('strong','',Number(m.date.slice(8))),node('small','',source));
                strip.append(day);
            }
            week.append(strip);
            detail.append(...selectDay(s,w,preview));
            const footer=node('div','wm-footer');
            if (preview) {
                const submitMenu=button(s.saving?'등록하고 있어요…':w.count+'일치 식단 '+(manual===w.count?'교체하기':'등록하기'),'wm-primary',()=>submit('publish'));
                submitMenu.disabled=s.saving||!w.count;
                footer.append(node('p','wm-muted','등록하면 iOS · Android · 웹에 바로 공개돼요.'),submitMenu);
            } else {
                footer.append(node('p','wm-muted','회사 HR에 새 식단이 올라오면 해당 날짜만 자동으로 바뀌어요.'));
                if(w.count>0)footer.append(button(manual?'다른 PDF로 교체하기':'빈 날짜에 식단 등록하기','wm-primary',choose));
            }
            return [week,detail,footer];
        }
        function successBody(s){
            const panel=node('div','wm-box wm-success');
            panel.append(icon('check'),node('h3','',s.week.count+'일치 식단을 등록했어요'),node('p','wm-muted',range(s.week)));
            const list=node('div','wm-box wm-list');
            for (const [device,name] of [['phone','iOS'],['android','Android'],['globe','웹']]) {
                const row=node('div','wm-dish');
                const done=node('span','wm-chip wm-hr','공개 완료');
                done.prepend(icon('check'));
                row.append(icon(device),node('strong','',name),done);
                list.append(row);
            }
            const footer = node('div','wm-footer');
            footer.append(node('p','wm-muted','회사 HR에 새 식단이 올라오면 그 날짜만 자동으로 바뀌어요.'),button('오늘 메뉴 보기','wm-primary',()=>{
                endSession();
                openToday();
            }));
            return [panel,list,footer];
        }
        function draw(){
            const s=session;
            const header=node('div','wm-header');
            const close=button('','wm-back',back);
            close.disabled=!!s.saving;
            close.append(icon('back'));
            close.setAttribute('aria-label','뒤로 가기');
            const titles={manage:weekTitle(s.week)+' 식단 관리',choose:'주간 식단표 등록',review:'식단표 미리보기',success:'식단표 등록 완료'};
            const title=node('h2','',titles[s.screen]);
            title.id='wm-heading';
            header.append(close,title);
            const content=s.screen==='choose'?chooserBody(s):s.screen==='success'?successBody(s):detailBody(s,s.screen==='review');
            if (s.notice) {
                const warning=node('div','wm-notice',s.notice);
                warning.setAttribute('role','alert');
                content.unshift(warning);
            }
            dialog.replaceChildren(header,...content);
            dialog.scrollTop=0;
            if(dialog.open)close.focus({preventScroll:true});
        }
        async function readFile(file) {
            if (!file.size || file.size>maxBytes) throw Error('최대 3MB까지 등록할 수 있어요. 파일 크기를 확인해 주세요.');
            if (await file.slice(0,5).text()!=='%PDF-') throw Error('PDF 형식의 식단표를 선택해 주세요.');
            return new Promise((resolve,reject)=>{
                const reader=new FileReader();
                reader.onload=()=>resolve(reader.result.split(',')[1]);
                reader.onabort=reader.onerror=()=>reject(Error('파일을 읽지 못했어요. PDF를 다시 선택해 주세요.'));
                reader.readAsDataURL(file);
            });
        }
        async function submit(action,file){
            const s=session;
            if (!s || s.request || !connected || !eligible(s.date) ||
                (action==='publish' && (!s.preview?.previewId || s.screen!=='review'))) return;
            const request=s.request=new AbortController();
            const timeout=setTimeout(()=>request.abort(),55000);
            s.saving=action==='publish';
            s.notice='';
            draw();
            try {
                const payload = file ? {pdf:await readFile(file)} : {previewId:s.preview.previewId};
                if (session!==s || request!==s.request) return;
                const result=await adminRequest(action,s.date,request.signal,payload,s.csrf);
                if (session!==s || request!==s.request) return;
                if (!result || result.csrf!==s.csrf) return resetAccess();
                if (action==='preview') {
                    s.preview=result;
                    s.screen='review';
                    const first=result.menus.find(m=>m.source==='manual');
                    if (!result.menus.some(m=>m.date===s.day && m.source==='manual') && first)s.day=first.date;
                } else {
                    s.screen='success';
                    s.preview=null;
                    access=s.week=result;
                    checking?.abort();
                    checking=null;
                    poll?.abort();
                    poll=null;
                    void refresh();
                }
            } catch(e) {
                if (session!==s || request!==s.request) return;
                if (e.status===401 || e.status===403) return resetAccess();
                if (s.saving) {
                    s.preview=null;
                    s.screen='choose';
                    checkAccess();
                    void refresh();
                }
                s.notice=request.signal.aborted || e instanceof TypeError ?
                    (s.saving?'등록 결과를 확인하지 못했어요. 이번 주 식단을 다시 확인해 주세요.':'인터넷 연결을 확인한 뒤 다시 선택해 주세요.') : e.message;
            } finally {
                clearTimeout(timeout);
                if(session===s && request===s.request) {
                    s.saving=false;
                    s.request=null;
                    draw();
                }
            }
        }
        return {select,home};
    })();

    $('today-menu-prev')?.addEventListener('click',() => changeDate(-1));
    $('today-menu-next')?.addEventListener('click',() => changeDate(1));
    $('today-menu-keyword-alerts')?.addEventListener('click',() => openKeywordAlert());
    $('meal-keywords-open')?.addEventListener('click',() => openKeywordAlert());
    // Empty/unpublished meals leave most of the viewport as body background.
    // Accept that background too, while keeping navigation and overlays independent.
    window.ShiftUI?.bindMonthSwipe(document.body,$('today-menu-panel'),changeDate,{
        decorateTarget:false, contentPage:true,
        enabled:event=>document.body.dataset.view==='menu'
            && !document.querySelector('dialog[open],.modal-overlay.active')
            && !event.target.closest('.bottom-nav,.app-header,#lost-found-dialog,#commute-dialog')
    });
    globalThis.navigator?.serviceWorker?.addEventListener('message',event => {
        if (event.data?.type === 'OPEN_MEAL') switchView('menu');
    });
    window.addEventListener?.('load',() => {
        if (new URLSearchParams(location.search).get('meal') === '1') switchView('menu');
        renewKeywordSchedule();
    });
    let rosterTimer;
    function queueRenewal() {
        clearTimeout(rosterTimer);
        rosterTimer = setTimeout(renewKeywordSchedule, 200);
    }
    window.addEventListener?.('work:roster-changed', queueRenewal);
    window.addEventListener?.('shift-account-ready',renewKeywordSchedule);
    document.addEventListener('visibilitychange',renewKeywordSchedule);
    setInterval(renewKeywordSchedule,60000);
    function openToday() {
        const previous = selected();
        selectedDate = null;
        if (document.body.dataset.view === 'menu') {
            const loading = load();
            if (previous !== selected()) window.AppMotion?.reveal($('today-menu-panel'), previous < selected()?1:-1);
            return loading;
        }
        return switchView('menu');
    }
    window.TodayMenu = {load,changeDate,openKeywordAlert,openToday};
})();
