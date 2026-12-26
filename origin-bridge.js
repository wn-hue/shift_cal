(function () {
    'use strict';
    const legacy = 'https://h-lyart-ten.vercel.app';
    const primary = 'https://20261104.xyz';
    const previous = 'https://work-routine.shift-cal.workers.dev';
    const origins = [legacy, primary, previous];
    if (!origins.includes(location.origin) || window.webkit?.messageHandlers?.natbam) return;

    const root = document.documentElement;
    const accountEntry = root.hasAttribute('data-account-entry');
    const standalone = root.hasAttribute('data-workspace-standalone');
    const pageParams = new URLSearchParams(location.search);
    const sharedSchedule = location.origin === primary && accountEntry && pageParams.get('entry') === 'shared-schedule';
    const shareFragment = sharedSchedule && location.hash.length <= 12000 ? location.hash : '';
    const opensBusSearch = location.pathname === '/' && pageParams.get('open') === 'bus-search';
    if (!accountEntry && location.origin === primary) {
        requireWorkspaceSession(root, standalone);
    } else if (!accountEntry && !standalone && !opensBusSearch && location.origin === previous && !localStorage.getItem('shift_origin_ready_v1')) {
        location.replace('/origin-transfer.html');
        return;
    }

    document.addEventListener('click', async event => {
        const link = event.target.closest('a');
        if (!link) return;
        if (link.getAttribute('aria-disabled') === 'true') {
            event.preventDefault();
            return;
        }
        const href = link.getAttribute('href');
        // Keep a shared schedule fragment through section navigation and a page refresh.
        if (shareFragment && href?.startsWith('#')) {
            const section = document.getElementById(href.slice(1));
            if (section) {
                event.preventDefault();
                section.focus({preventScroll: true});
                section.scrollIntoView();
                return;
            }
        }
        const url = new URL(link.href, location.href);
        if (url.origin !== location.origin || !['/api/google-calendar', '/api/apple-account'].includes(url.pathname)
            || url.searchParams.get('action') !== 'login') return;
        event.preventDefault();
        event.stopImmediatePropagation();
        try {
            const hex = bytes => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
            const verifier = hex(crypto.getRandomValues(new Uint8Array(32)));
            const state = hex(crypto.getRandomValues(new Uint8Array(32)));
            const challenge = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
            const intent = url.pathname === '/api/apple-account' ? 'account'
                : url.searchParams.get('calendar') === '1' ? 'calendar'
                : url.searchParams.get('storage') === '1' ? 'account' : 'login';
            const returnTo = location.origin === primary && accountEntry ? {
                cloud: pageParams.get('cloud'),
                open: pageParams.get('open'),
                view: pageParams.get('view'),
                entry: pageParams.get('entry'),
                fragment: shareFragment || location.hash
            } : null;
            sessionStorage.setItem('origin-auth-flow', JSON.stringify({verifier, state, intent, returnTo, expires: Date.now() + 600000}));
            url.searchParams.set('native_challenge', challenge);
            url.searchParams.set('native_state', state);
            url.searchParams.set('web_return', location.origin);
            location.assign(legacy + url.pathname + url.search);
        } catch {
            alert('로그인 연결을 다시 시도해 주세요.');
        }
    }, true);

    function requireWorkspaceSession(root, standalone) {
        // Consume only on this navigation. Recheck after a slow load, tab switch,
        // back/forward restore or a signal that the account may have changed.
        const initialTag = document.querySelector?.('meta[name="wr-initial-session"]');
        let initialStatus;
        if (initialTag) {
            try {
                if (!standalone && location.pathname === '/' && !document.hidden) {
                    initialStatus = JSON.parse(decodeURIComponent(initialTag.content));
                }
            } catch { /* Fall back to a live status check. */ }
            initialTag.remove();
        }
        function takeInitialStatus() {
            const value = initialStatus;
            initialStatus = undefined;
            if (value?.connected === true && value.user?.id && value.csrf && !leaving &&
                localStorage.getItem('shift_account_owner_v1') === value.user.id &&
                !document.hidden && performance.now() < 8000) return value;
            return null;
        }
        const signalKey = 'work-routine-web-session-changed';
        const lockAttribute = 'data-workspace-session-locked';
        const lock = () => root.setAttribute(lockAttribute, '');
        let owner = null;
        let leaving = false;
        let checking = null, inFlight = null, message, retry, info;
        function showRetry(busy) {
            if (!message) return;
            info.textContent = busy ? '계정을 다시 확인하고 있어요.' : '잠시 연결이 끊겼어요. 기기에 저장한 기록은 그대로예요.';
            retry.hidden = busy;
            if (!message.open) message.showModal();
        }
        lock();

        const style = document.createElement('style');
        style.textContent = `
            html[data-workspace-session-locked] body > :not(#workspace-session-message) { visibility: hidden !important; }
            html[data-workspace-session-locked] body > :not(#workspace-session-message) * { visibility: hidden !important; }
            #workspace-session-message { display: none; border: 0; width: 100%; max-width:none; height:100%; max-height:none; }
            #workspace-session-message button { background: #246fec; color:white; border:0; border-radius:12px; padding:12px 20px; font:inherit; }
            #workspace-session-message button[hidden] {display:none}
            html[data-workspace-session-locked] #workspace-session-message {
                display: grid; place-items: center; margin: 0; padding: 24px; position: fixed; inset: 0;
                z-index: 10020; background: var(--ui-page, #f2f4f6); color: var(--ui-ink, #191f28); text-align: center;
            }
        `;
        document.head.append(style);
        document.addEventListener('DOMContentLoaded', () => {
            message = document.createElement('dialog');
            info = document.createElement('p');
            retry = document.createElement('button');
            retry.type = 'button';
            retry.hidden = true;
            retry.textContent = '다시 시도';
            retry.onclick = revalidate;
            message.oncancel = e => e.preventDefault();
            message.id = 'workspace-session-message';
            message.setAttribute('data-fullscreen-page','');
            message.setAttribute('aria-label','계정 연결');
            info.setAttribute('role', 'status');
            info.textContent = '근무 루틴 계정을 확인하고 있어요.';
            const panel = document.createElement('div');
            panel.append(info, retry);
            message.append(panel);
            document.body.append(message);
        }, {once: true});

        function leave(destination = '/') {
            if (leaving) return;
            leaving = true;
            lock();
            location.replace(destination);
        }

        function accept(status) {
            const verifiedID = status?.connected === true && typeof status.user?.id === 'string' && status.user.id;
            if (!verifiedID || (owner && owner !== verifiedID)) {
                leave();
                return false;
            }
            owner = verifiedID;
            if (message?.open) message.close();
            if (retry) retry.hidden = true;
            if (document.visibilityState !== 'hidden' && !leaving) root.removeAttribute(lockAttribute);
            return !leaving;
        }

        function unavailable() {
            const sharedPage = /^\/shared-schedule(?:\.html)?\/?$/i.test(location.pathname);
            leave('/welcome?login=unavailable' + (sharedPage ? '&entry=shared-schedule' + location.hash : '#'));
        }

        // Share simultaneous resume checks with cloud sync. Never cache a completed session check.
        function checkStatus() {
            if (inFlight) return inFlight;
            inFlight = fetch('/api/account?action=status', {
                credentials: 'same-origin',
                cache: 'no-store',
                signal: AbortSignal.timeout(8000)
            }).then(response => {
                if (response.status === 401) return {connected: false};
                if (!response.ok) throw Error('session check failed');
                return response.json();
            }).then(status => {
                if (typeof status?.connected !== 'boolean') throw Error('invalid session status');
                return status;
            }).finally(() => { inFlight = null; });
            return inFlight;
        }

        function revalidate() {
            if ((!owner && !standalone) || leaving || checking || document.visibilityState === 'hidden') return;
            if (message?.open) showRetry(true);
            checking = checkStatus().then(accept).catch(() => {
                if (!owner) return unavailable();
                // Keep open drafts in place but don't expose private data until verified again.
                lock();
                if (document.visibilityState !== 'hidden' && !leaving) showRetry(false);
            }).finally(() => { checking = null; });
        }

        window.WorkRoutineWorkspaceSession = Object.freeze({
            accept,
            takeInitialStatus,
            checkStatus,
            lock,
            unavailable,
            signedOut() {
                lock();
                try { localStorage.setItem(signalKey, String(Date.now())); } catch { /* Other tabs recheck on return. */ }
                leave();
            }
        });
        window.addEventListener('online', revalidate);
        window.addEventListener('pagehide', () => { initialStatus = undefined; lock(); });
        window.addEventListener('pageshow', event => {
            if (event.persisted) {
                initialStatus = undefined;
                lock();
                revalidate();
            }
        });
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') { initialStatus = undefined; lock(); }
            else revalidate();
        });
        window.addEventListener('storage', event => {
            if (event.key === signalKey || event.key === 'shift_account_owner_v1' || event.key === null) initialStatus = undefined;
            if (event.key === signalKey) leave();
        });
        if (standalone) revalidate();
        window.setInterval(revalidate, 60000);
    }
})();
