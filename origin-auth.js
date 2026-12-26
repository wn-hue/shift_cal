(async () => {
  'use strict';
  const params = new URLSearchParams(location.hash.slice(1));
  history.replaceState(null, '', location.pathname);
  const raw = sessionStorage.getItem('origin-auth-flow');
  sessionStorage.removeItem('origin-auth-flow');
  let flow;
  try { flow = raw && JSON.parse(raw); } catch { /* An unreadable flow must be restarted. */ }
  if (!flow || flow.state !== params.get('state') || Date.now() > flow.expires) {
    throw Error('로그인 요청이 만료됐어요. 앱으로 돌아가 다시 로그인해 주세요.');
  }
  const post = async (action, body, token) => {
    const response = await fetch('/api/native-account?action=' + action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: JSON.stringify(body),
      credentials: 'same-origin'
    });
    const data = await response.json();
    if (!response.ok) throw Error(data.message || '앱으로 돌아가 다시 로그인해 주세요.');
    return data;
  };
  const result = await post('exchange', { ticket: params.get('ticket'), state: flow.state, verifier: flow.verifier });
  await post('web-session', {}, result.token);
  if (location.origin === 'https://20261104.xyz') {
    try { localStorage.setItem('work-routine-web-session-changed', String(Date.now())); }
    catch { /* Other tabs recheck on return if storage is unavailable. */ }
  } else {
    localStorage.setItem('shift_origin_ready_v1', '1');
    document.cookie = '__Host-work-routine-ready=1; Path=/; Secure; SameSite=Lax; Max-Age=31536000';
  }
  const path = new URL('/', location.origin);
  if (flow.intent === 'calendar') path.searchParams.set('google', 'connected');
  if (flow.intent === 'account') path.searchParams.set('cloud', 'connected');
  if (location.origin === 'https://20261104.xyz') {
    const entry = flow.returnTo;
    if (entry?.entry === 'shared-schedule' && typeof entry.fragment === 'string' && entry.fragment.length <= 12000
        && /^#(?:live=[a-f0-9]{64}$|%7[bB]|\{)/.test(entry.fragment)) {
      const shared = new URL('/shared-schedule', location.origin);
      shared.hash = entry.fragment;
      location.replace(shared.pathname + shared.hash);
      return;
    }
    if (['local-food', 'bus-stop-locations', 'meal-animation-options'].includes(entry?.entry)) {
      location.replace('/' + entry.entry);
      return;
    }
    if (flow.intent === 'login' && entry?.cloud === 'connect') path.searchParams.set('cloud', 'connect');
    if (entry?.open === 'bus-search') path.searchParams.set('open', 'bus-search');
    if (['leave', 'all', 'payroll'].includes(entry?.view)) path.searchParams.set('view', entry.view);
    if (['#all', '#commute', '#lost-found', '#small-routines', '#settings-root', '#settings-display',
      '#settings-calendars', '#settings-about', '#settings-licenses'].includes(entry?.fragment)) {
      path.hash = entry.fragment;
    }
  }
  location.replace(path.pathname + path.search + path.hash);
})().catch(error => {
  document.getElementById('auth-page').setAttribute('data-state', 'error');
  document.getElementById('auth-title').textContent = '로그인을 다시 시작해 주세요';
  document.getElementById('status').textContent = error.name === 'TypeError'
    ? '연결이 잠시 끊겼어요. 앱으로 돌아가 다시 로그인해 주세요.'
    : error.message;
  document.getElementById('return-hint').textContent = '아래 버튼을 눌러 앱으로 돌아갈 수 있어요';
});
