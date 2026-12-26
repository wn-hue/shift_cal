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
            Number.isFinite(Date.parse(data.checkedAt)) && Date.now() - Date.parse(data.checkedAt) < 3600000;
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
                Date.parse(prior.checkedAt) > Date.parse(data.checkedAt))) return;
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
            if (Array.isArray(menus)) for (const item of menus.slice(0,31)) if (validMenu(item,item?.date)) saveCache(item,id);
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
    }
    let mountedMenu = null;
    function empty(message) {
        mountedMenu = null;
        cardUpdates = [];
        $('today-menu-cards').replaceChildren();
        $('today-menu-empty').hidden = false;
        $('today-menu-empty').textContent = message;
        $('today-menu-note').hidden = true;
        $('today-menu-status').textContent = message;
    }
    async function load(force = false) {
        const date = selected();
        updateNavigation(date);
        const id = ++requestId;
        loading(false);
        $('today-menu-panel').setAttribute('aria-busy','false');
        let background = false;
        if (!force) {
            const saved = readCache(date);
            if (saved) {
                if (saved === mountedMenu && shownDate === date && $('today-menu-cards').querySelector('.meal-card')) {
                    cardUpdates.forEach(update => update());
                } else if (validMenu(saved,date)) render(saved);
                else empty(saved.message);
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
        $('today-menu-empty').hidden = true;
        try {
            const data = await requestMenu(date,id,force);
            if (id !== requestId || date !== selected()) return;
            if (validMenu(data,date)) render(data);
            else empty(data.message);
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
    document.addEventListener('visibilitychange',() => {if (!document.hidden && document.body.dataset.view === 'menu') load();});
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
        return load();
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
    $('today-menu-prev')?.addEventListener('click',() => changeDate(-1));
    $('today-menu-next')?.addEventListener('click',() => changeDate(1));
    $('today-menu-keyword-alerts')?.addEventListener('click',() => openKeywordAlert());
    $('meal-keywords-open')?.addEventListener('click',() => openKeywordAlert());
    // Empty/unpublished meals leave most of the viewport as body background.
    // Accept that background too, while keeping navigation and overlays independent.
    window.ShiftUI?.bindMonthSwipe(document.body,$('today-menu-panel'),changeDate,{
        decorateTarget:false,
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
        selectedDate = null;
        if (document.body.dataset.view === 'menu') return load();
        return switchView('menu');
    }
    window.TodayMenu = {load,changeDate,openKeywordAlert,openToday};
})();
