/* Only a center-cropped thumbnail goes to the current account's private photo endpoint. */
(function () {
    'use strict';

    const api = window.AccountSync?.profilePhoto;
    const dialog = document.getElementById('account-login-dialog');
    const anchor = document.getElementById('account-email');
    const header = document.getElementById('account-sheet-open');
    const menu = document.getElementById('view-all');
    if (!api || !dialog || !anchor || !header) return;

    const section = document.createElement('section');
    section.className = 'profile-photo-editor';
    section.setAttribute('aria-label', '프로필 사진');
    section.hidden = true;
    section.innerHTML = '<div class="profile-photo-row"><span class="profile-photo-avatar" aria-hidden="true">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="8" r="4"/><path d="M5 21v-2a7 7 0 0 1 14 0v2" stroke-linecap="round"/></svg>' +
        '</span><div class="profile-photo-body"><strong>프로필 사진</strong><div class="profile-photo-actions">' +
        '<button type="button" data-photo="choose">사진 추가</button><button type="button" data-photo="delete" hidden>사진 삭제</button>' +
        '<button type="button" data-photo="retry" hidden>다시 시도</button></div></div></div>' +
        '<input type="file" hidden accept="image/*"><p role="status" aria-live="polite"></p>';
    anchor.after(section);
    const avatar = section.querySelector('.profile-photo-avatar');
    const headerImage = document.createElement('img'), editorImage = document.createElement('img');
    for (const image of [headerImage, editorImage]) {
        image.alt = '';
        image.hidden = true;
    }
    headerImage.className = 'profile-photo-header';
    header.prepend(headerImage);
    avatar.append(editorImage);
    const choose = section.querySelector('[data-photo=choose]');
    const remove = section.querySelector('[data-photo=delete]');
    const retry = section.querySelector('[data-photo=retry]');
    const input = section.querySelector('input');
    const status = section.querySelector('[role=status]');

    let owner = null, generation = 0, record = null, updatedAt = 0;
    let busy = false, readFailed = false, authenticationError = false, message = '';
    const maxBytes = 32 * 1024;
    let retryTimer, failures = 0, retryAfter = 0;
    const visible = () => !document.hidden && (dialog.open || menu?.classList.contains('active'));
    function resetRetry() {
        clearTimeout(retryTimer);
        failures = retryAfter = 0;
    }

    function render() {
        section.hidden = !owner;
        const url = record?.photo ? 'data:image/jpeg;base64,' + record.photo : '';
        for (const image of [headerImage, editorImage]) {
            if (url && image.getAttribute('src') !== url) image.src = url;
            if (!url) image.removeAttribute('src');
            image.hidden = !url;
        }
        header.classList.toggle('has-profile-photo', Boolean(url));
        avatar.classList.toggle('has-profile-photo', Boolean(url));
        choose.textContent = url ? '사진 변경' : '사진 추가';
        choose.disabled = busy || !record || readFailed;
        remove.hidden = !url;
        remove.disabled = busy || readFailed;
        retry.hidden = !readFailed;
        retry.disabled = busy;
        section.setAttribute('aria-busy', String(busy));
        status.textContent = message;
    }
    function validate(value) {
        if (!value || !(value.revision === null || typeof value.revision === 'string') ||
            !(value.photo === null || (typeof value.photo === 'string' &&
              value.photo.length <= 4 * Math.ceil(maxBytes / 3) && /^[A-Za-z0-9+/]+={0,2}$/.test(value.photo)))) {
            throw new Error('프로필 사진을 불러오지 못했어요.');
        }
        return { revision: value.revision, photo: value.photo };
    }
    function current(expected, ticket) {
        return ticket === generation && expected === owner && expected === api.owner();
    }
    function failRead(error) {
        authenticationError = error.status === 401 || error.status === 403;
        if (authenticationError) record = null;
        readFailed = true;
        message = authenticationError ? '로그인 상태를 다시 확인해 주세요.' : record?.photo
            ? '지금은 새 사진을 확인할 수 없어 이전 사진을 보여드려요.' : '프로필 사진을 불러오지 못했어요.';
        clearTimeout(retryTimer);
        if (authenticationError || (error.status && error.status < 500 && error.status !== 408)) return;
        const delay = Math.min(30000, 3000 * (2 ** failures++));
        retryAfter = Date.now() + delay;
        if (failures <= 3) retryTimer = setTimeout(sync, delay + 20);
    }
    async function read(force = false) {
        if (!owner || busy || (!force && (readFailed ? authenticationError || !retryAfter || Date.now() < retryAfter : record && Date.now() - updatedAt < 300000))) return;
        clearTimeout(retryTimer);
        const expected = owner, ticket = generation;
        busy = true;
        message = record ? '' : '프로필 사진 확인 중…';
        render();
        try {
            const next = validate(await api.read(expected));
            if (!current(expected, ticket)) return;
            record = next;
            updatedAt = Date.now();
            readFailed = authenticationError = false;
            resetRetry();
            message = '';
        } catch (error) {
            if (current(expected, ticket)) failRead(error);
        } finally {
            if (current(expected, ticket)) { busy = false; render(); }
        }
    }
    function sync() {
        const next = api.owner();
        if (next !== owner) {
            resetRetry();
            generation++;
            owner = next;
            record = null;
            updatedAt = 0;
            busy = readFailed = authenticationError = false;
            message = input.value = '';
            render();
        }
        if (owner && visible()) void read();
    }
    async function thumbnail(file) {
        const source = new Image();
        const url = URL.createObjectURL(file);
        try {
            source.src = url;
            await source.decode();
            const w = source.naturalWidth, h = source.naturalHeight;
            if (!w || !h) throw new Error('이미지를 확인할 수 없어요.');
            const sourceSide = Math.min(w, h);
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 256;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#fff';
            ctx.fillRect(0, 0, 256, 256);
            ctx.drawImage(source, (w - sourceSide) / 2, (h - sourceSide) / 2, sourceSide, sourceSide, 0, 0, 256, 256);
            for (const quality of [0.85, 0.72, 0.58, 0.43, 0.3]) {
                const data = canvas.toDataURL('image/jpeg', quality);
                if (!data.startsWith('data:image/jpeg;base64,')) break;
                const encoded = data.slice('data:image/jpeg;base64,'.length);
                if (atob(encoded).length <= maxBytes) return encoded;
            }
            throw new Error('이미지를 줄이지 못했어요.');
        } finally {
            URL.revokeObjectURL(url);
        }
    }
    async function write(file, expected) {
        if (!owner || expected !== owner || !record || busy || readFailed) return;
        const ticket = generation, revision = record.revision;
        busy = true;
        message = '프로필 사진 저장 중…';
        render();
        try {
            let photo = null;
            if (file) {
                try { photo = await thumbnail(file); }
                catch { throw new Error('이 사진을 열 수 없어요. 다른 사진을 선택해 주세요.'); }
            }
            if (!current(expected, ticket)) return;
            const next = validate(await api.write(expected, revision, photo));
            if (!current(expected, ticket)) return;
            record = next;
            updatedAt = Date.now();
            message = file ? '사진을 저장했어요.' : '사진을 삭제했어요.';
        } catch (error) {
            if (!current(expected, ticket)) return;
            if (error.status === 409) {
                try {
                    const fresh = validate(await api.read(expected));
                    if (!current(expected, ticket)) return;
                    record = fresh;
                    updatedAt = Date.now();
                    message = '다른 기기에서 변경한 사진을 불러왔어요. 확인 후 다시 선택해 주세요.';
                } catch (readError) {
                    if (current(expected, ticket)) failRead(readError);
                }
            } else if (error.status === 401 || error.status === 403) {
                failRead(error);
            } else {
                message = error.message || '저장하지 못했어요. 다시 시도해 주세요.';
            }
        } finally {
            if (current(expected, ticket)) { busy = false; render(); }
        }
    }

    let pickerOwner = null;
    choose.addEventListener('click', () => { pickerOwner = owner; input.click(); });
    input.addEventListener('change', () => {
        const file = input.files[0], expected = pickerOwner;
        input.value = '';
        pickerOwner = null;
        if (file && expected === api.owner()) void write(file, expected);
    });
    remove.addEventListener('click', () => {
        const expected = owner;
        if (window.confirm('이 계정의 프로필 사진을 삭제할까요?')) void write(null, expected);
    });
    retry.addEventListener('click', async () => {
        if (authenticationError) await window.AccountSync.sessionChanged();
        sync();
        void read(true);
    });
    window.addEventListener('shift-profile-session', sync);
    window.addEventListener('pageshow', sync);
    window.addEventListener('online', () => {
        if (visible() && readFailed && !authenticationError) void read(true);
    });
    document.addEventListener('visibilitychange', sync);
    const observer = new MutationObserver(sync);
    observer.observe(dialog, { attributes: true, attributeFilter: ['open'] });
    if (menu) observer.observe(menu, { attributes: true, attributeFilter: ['class'] });
    sync();
})();
