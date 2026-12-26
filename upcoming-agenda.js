/* Occurrences use the web calendar's local civil dates, including after DST changes. */
(function (root) {
  'use strict';
  const core = typeof module === 'object' && module.exports ? require('./day-scheduler-core') : root.DaySchedulerCore;
  const noon = key => new Date(key.slice(0, 10) + 'T12:00:00');
  const ordinal = date => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
  const stamp = core.stamp;

  function addDays(date, count) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + count, 12);
  }

  function nextOccurrences(data, now = new Date(), limit = 40) {
    const cap = Math.max(1, limit) + 1;
    const today = stamp(now);
    const active = item => item.allDay ? item.end.slice(0, 10) >= today : new Date(item.end) > now;
    const compare = (a, b) => a.start.localeCompare(b.start) || a.title.localeCompare(b.title) || a.id.localeCompare(b.id);
    let rows = [];
    for (const event of core.entries(data)) {
      if (!event.repeat) {
        if (active(event)) rows.push(event);
      } else {
        const frequency = event.repeat.frequency;
        if (!['daily', 'weekly', 'monthly', 'yearly'].includes(frequency)) continue;
        const start = noon(event.start), end = noon(event.end);
        const duration = ordinal(end) - ordinal(start);
        const earliest = addDays(noon(today), -duration);
        const step = frequency === 'weekly' ? 7 : 1;
        let index = frequency === 'yearly' ? earliest.getFullYear() - start.getFullYear()
          : frequency === 'monthly' ? (earliest.getFullYear() - start.getFullYear()) * 12 + earliest.getMonth() - start.getMonth()
          : Math.floor((ordinal(earliest) - ordinal(start)) / step);
        index = Math.max(0, index);
        const cutoff = rows.length === cap ? rows[cap - 1].start : '';
        for (let added = 0; added < cap; index++) {
          const day = frequency === 'yearly' ? new Date(start.getFullYear() + index, start.getMonth(), start.getDate(), 12)
            : frequency === 'monthly' ? new Date(start.getFullYear(), start.getMonth() + index, start.getDate(), 12)
            : addDays(start, index * step);
          if (!Number.isFinite(day.getTime()) || day.getFullYear() > 9999) break;
          const key = stamp(day);
          if (event.repeat.until && key > event.repeat.until) break;
          if (cutoff && key > cutoff.slice(0, 10)) break;
          if ((frequency === 'monthly' || frequency === 'yearly') && day.getDate() !== start.getDate()) continue;
          const occurrence = {...event, start: key + event.start.slice(10), end: stamp(addDays(day, duration)) + event.end.slice(10)};
          if (active(occurrence)) { rows.push(occurrence); added++; }
        }
      }
      rows.sort(compare);
      if (rows.length > cap) rows.length = cap;
    }
    return {items: rows.slice(0, limit), hasMore: rows.length > limit};
  }

  if (typeof module === 'object' && module.exports) { module.exports = {nextOccurrences}; return; }
  const get = id => document.getElementById(id);
  if (!core || !root.MemoComposer) return;
  const iconPaths = {
    agenda: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-13 4h2m3 0h3m-8 3h5"/>',
    back: '<path d="m14 5-7 7 7 7"/>', plus: '<path d="M12 5v14M5 12h14"/>', next: '<path d="m9 5 7 7-7 7"/>'
  };
  const icon = name => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + iconPaths[name] + '</svg>';
  const words = {
    '다가오는 일정': ['Upcoming events', '今後の予定', '即将到来的日程'], '일정 보기': ['View events', '予定を見る', '查看日程'],
    '일정 추가': ['Add event', '予定を追加', '添加日程'], '뒤로': ['Back', '戻る', '返回'],
    '다가오는 일정이 없어요.': ['No upcoming events.', '今後の予定はありません。', '暂无即将到来的日程。'],
    '더 보기': ['Show more', 'もっと見る', '查看更多'], '진행 중': ['In progress', '進行中', '进行中'],
    '오늘': ['Today', '今日', '今天'], '내일': ['Tomorrow', '明日', '明天'], '종일': ['All day', '終日', '全天'],
    '완료로 표시': ['Mark as done', '完了にする', '标记为完成'], '완료 취소': ['Mark as not done', '完了を取り消す', '取消完成'],
    '완료': ['Done', '完了', '已完成'], '체크리스트': ['Checklist', 'チェックリスト', '清单']
  };
  const language = () => root.AppI18n?.language || localStorage.getItem('shift_display_language') || 'ko';
  const tr = key => words[key]?.[['en', 'ja', 'zh'].indexOf(language())] || root.AppI18n?.t(key) || key;
  const format = (day, options) => new Intl.DateTimeFormat(({ko:'ko-KR', en:'en-US', ja:'ja-JP', zh:'zh-CN'})[language()] || 'ko-KR', options).format(day);
  function element(tag, cls, label) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (label) node.textContent = label;
    return node;
  }
  function iconButton(name, label, cls) {
    const button = element('button', cls);
    button.type = 'button'; button.innerHTML = icon(name);
    button.setAttribute('aria-label', tr(label)); button.title = tr(label);
    return button;
  }
  const guide = get('shift-life-guide-open');
  const menu = element('button', 'life-entry');
  menu.type = 'button'; menu.id = 'upcoming-agenda-menu'; menu.setAttribute('aria-haspopup','dialog');
  const graphic = element('span', 'menu-service-icon menu-guide-icon'); graphic.innerHTML = icon('agenda');
  const copy = element('span', 'menu-service-copy');
  const menuTitle = element('strong'), menuCaption = element('small');
  copy.append(menuTitle, menuCaption); menu.append(graphic, copy);
  const chevron = element('span', 'upcoming-menu-chevron'); chevron.innerHTML = icon('next'); menu.append(chevron);
  guide?.before(menu);
  const page = element('dialog'); page.id = 'upcoming-agenda'; page.setAttribute('data-fullscreen-page','');
  page.setAttribute('aria-labelledby','upcoming-agenda-title'); page.setAttribute('data-no-i18n','');
  const header = element('header'), back = iconButton('back', '뒤로', 'agenda-action'), add = iconButton('plus', '일정 추가','agenda-action');
  const title = element('h1'); title.id = 'upcoming-agenda-title';
  add.id = 'upcoming-agenda-add'; header.append(back,title,add);
  const list = element('div','upcoming-list'); page.append(header,list); document.body.append(page);
  let limit = 40;
  let editing = false, returningFromEditor = false, queuedEdit, timer;
  function read() {
    try {
      const raw = JSON.parse(localStorage.getItem(core.key) || '{}');
      return AccountDataCore.normalize({[core.key]:raw})[core.key] || {};
    } catch { return {}; }
  }
  function shiftBadge(day) {
    if (typeof currentGroup === 'undefined' || !['A','B','C'].includes(currentGroup)) return null;
    const shift = getActualShift(day, currentGroup);
    const type = shift.type === 'NO_OT' ? shift.origType : shift.type;
    const badges = {DAY:['day','주'],NIGHT:['night','야'],OFF:['off','휴'],LEAVE:['leave','연차'],
      HALF_PRE:['leave','반전'],HALF_POST:['leave','반후'],UNPAID_OFF:['leave','무휴'],
      UNPAID_HALF_PRE:['leave','무전'],UNPAID_HALF_POST:['leave','무후']};
    const [cls, text] = type.startsWith('SPECIAL_DAY') ? ['special-day','주특'] : type.startsWith('SPECIAL_NIGHT') ? ['special-night','야특'] : badges[type] || ['off', shift.name];
    const badge = element('span','group-shift ' + cls, root.AppI18n?.t(text) || text);
    badge.setAttribute('aria-label',root.AppI18n?.t(shift.name) || shift.name);
    return badge;
  }
  function timing(event, now, day) {
    const today = stamp(now), start = event.start.slice(0,10), end = event.end.slice(0,10);
    const prefix = start < today || (!event.allDay && new Date(event.start) < now) ? '진행 중'
      : start === today ? '오늘' : start === stamp(addDays(now,1)) ? '내일' : '';
    const md = d => format(d, {month:'short',day:'numeric'});
    const range = event.allDay ? (start === end ? tr('종일') : md(day) + ' – ' + md(noon(end)) + ' · ' + tr('종일'))
      : (start === end ? '' : md(day)+' ') + event.start.slice(11) + '–' + (start === end ? '' : md(noon(end))+' ') + event.end.slice(11);
    return [prefix && tr(prefix), range, event.location].filter(Boolean).join(' · ');
  }
  // A check circle marks one occurrence finished, like ticking off a to-do.
  function toggleDone(event) {
    const day = event.start.slice(0,10);
    try {
      const next = core.toggleDone(read(), event.date, event.id, day);
      const normalized = AccountDataCore.normalize({[core.key]: next})[core.key] || {};
      localStorage.setItem(core.key, JSON.stringify(normalized));
      root.AccountSync?.changed();
      if (typeof renderCalendar === 'function') renderCalendar();
    } catch {}
    render();
  }
  function edit(event) {
    if (editing || returningFromEditor) {
      if (returningFromEditor || !get('memo-compose-dialog').open) queuedEdit = () => edit(event);
      return;
    }
    const key = event?.start.slice(0,10) || stamp(new Date()), day = noon(key);
    const overlay = get('modal-override');
    const composer = get('memo-compose-dialog');
    openOverrideModal(key, day, getActualShift(day, currentGroup));
    const opened = event ? MemoComposer.openEvent(event) : MemoComposer.newEvent();
    if (!opened || !composer.open) { overlay.classList.remove('active'); return; }
    editing = true;
    history.pushState({...history.state,shiftUpcoming:true,shiftAgendaEditor:true},'', '#upcoming');
    composer.addEventListener('close', () => {
      editing = false;
      overlay.classList.remove('active');
      if (history.state?.shiftAgendaEditor) {
        returningFromEditor = true;
        history.back();
      }
      if (page.open) { render(); add.focus({preventScroll:true}); }
      if (!returningFromEditor) continueQueuedEdit();
    }, {once:true});
  }
  function continueQueuedEdit() {
    const action = queuedEdit;
    queuedEdit = undefined;
    if (action && page.open && history.state?.shiftUpcoming) action();
  }
  function render() {
    title.textContent = tr('다가오는 일정'); back.setAttribute('aria-label',tr('뒤로')); add.setAttribute('aria-label',tr('일정 추가'));
    const now = new Date(), {items,hasMore} = nextOccurrences(read(),now,limit);
    const fragment = document.createDocumentFragment();
    const selectors = {weekday: ':not(.sunday,.saturday,.holiday)', sun: '.sunday:not(.holiday)', sat: '.saturday:not(.holiday)', holiday: '.holiday'};
    for (const [kind, selector] of Object.entries(selectors)) {
      const sample = document.querySelector('#calendar-grid .cal-day:not(.today,.other-month)' + selector + ' .day-num');
      if (sample) page.style.setProperty('--agenda-date-' + kind, getComputedStyle(sample).color);
    }
    let month = '', group;
    for (const event of items) {
      const key = event.start.slice(0,10), day = noon(key);
      if (key.slice(0,7) !== month) {
        month = key.slice(0,7);
        fragment.append(element('h2','upcoming-month',format(day,{year:'numeric',month:'long'})));
        group = element('div','upcoming-card'); fragment.append(group);
      }
      const row = element('button','upcoming-row'); row.type = 'button';
      const date = element('span','upcoming-date');
      const holiday = typeof HOLIDAYS !== 'undefined' && HOLIDAYS[key];
      const weekdayClass = holiday ? 'holiday' : day.getDay() === 0 ? 'sun' : day.getDay() === 6 ? 'sat' : 'weekday';
      date.classList.add(weekdayClass);
      date.append(element('strong','',String(day.getDate())),element('small','',format(day,{weekday:'short'})));
      const info = element('span','upcoming-copy'), name = element('strong','', event.title);
      const badge = shiftBadge(day), line = element('span','upcoming-name');
      line.append(name); if (badge) line.append(badge);
      const finished = core.isDone(event, key), list = event.checklist || [];
      const meta = [timing(event,now,day)];
      if (list.length) meta.push(tr('체크리스트') + ' ' + list.filter(c => c.done).length + '/' + list.length);
      info.append(line,element('small','',meta.filter(Boolean).join(' · ')));
      const arrow = element('span','upcoming-chevron'); arrow.innerHTML = icon('next');
      row.append(date,info,arrow); row.onclick = () => edit(event);
      const item = element('div','upcoming-item' + (finished ? ' done' : ''));
      const check = element('button','upcoming-check'); check.type = 'button';
      check.setAttribute('aria-pressed', String(finished));
      check.setAttribute('aria-label', tr(finished ? '완료 취소' : '완료로 표시') + ': ' + event.title);
      check.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5"/>' + (finished ? '<path d="m7.5 12.3 3 3 6-6.3"/>' : '') + '</svg>';
      check.onclick = () => toggleDone(event);
      item.append(check,row); group.append(item);
    }
    if (!items.length) {
      const empty = element('div','upcoming-empty'), illustration = element('span');
      illustration.innerHTML = icon('agenda'); empty.append(illustration,element('p','',tr('다가오는 일정이 없어요.')));
      const first = element('button','upcoming-first-add',tr('일정 추가')); first.type = 'button'; first.onclick = () => edit(null);
      empty.append(first); fragment.append(empty);
    }
    if (hasMore) {
      const more = element('button','upcoming-more',tr('더 보기')); more.type = 'button';
      more.onclick = () => {limit += 40; render();}; fragment.append(more);
    }
    list.replaceChildren(fragment);
  }
  let renderedLanguage;
  function labels() {
    if (language() === renderedLanguage) return;
    renderedLanguage = language();
    menuTitle.textContent = tr('일정 보기'); menuCaption.textContent = tr('다가오는 일정');
    if (page.open) render();
  }
  function show() {
    if (page.open) return;
    limit = 40; render(); page.showModal(); list.scrollTop = 0;
    clearInterval(timer);
    timer = setInterval(() => {if (!editing && !document.hidden) render();}, 60000);
  }
  function open() {
    if (!history.state?.shiftUpcoming) history.pushState({...history.state,shiftUpcoming:true},'', '#upcoming');
    show();
  }
  function close() {
    if (history.state?.shiftUpcoming) history.back();
    else if (page.open) page.close();
  }
  labels();
  new MutationObserver(labels).observe(document.body,{attributes:true,attributeFilter:['data-ui-language']});
  menu.onclick = open; back.onclick = close; add.onclick = () => edit(null);
  page.addEventListener('cancel', e => {e.preventDefault();close();});
  window.addEventListener('popstate', () => {
    const composer = get('memo-compose-dialog');
    if (returningFromEditor && !history.state?.shiftAgendaEditor) {
      returningFromEditor = false;
      continueQueuedEdit();
    }
    if (editing && composer.open && !history.state?.shiftAgendaEditor) {
      if (!composer.dataset.closing && !MemoComposer.saveAndClose('calendar')) {
        history.pushState({...history.state,shiftUpcoming:true,shiftAgendaEditor:true}, '', '#upcoming');
      } else if (!history.state?.shiftUpcoming && page.open) {
        page.close();
      }
      return;
    }
    if (history.state?.shiftAgendaEditor && !editing) {
      const state = {...history.state}; delete state.shiftAgendaEditor;
      history.replaceState(state, '', '#upcoming');
    }
    if (history.state?.shiftUpcoming) show(); else if (page.open) page.close();
  });
  window.addEventListener('work:life-route', () => {
    if (history.state?.shiftUpcoming) show(); else if (page.open) page.close();
  });
  window.addEventListener('storage', e => { if (page.open && !editing && (!e.key || e.key === core.key || e.key.startsWith('shift_'))) render(); });
  window.addEventListener('shift-account-changed', () => { if (page.open && !editing) render(); });
  document.addEventListener('visibilitychange', () => { if (page.open && !editing && !document.hidden) render(); });
  page.addEventListener('close', () => {if (!page.open) {clearInterval(timer);timer = null;}});
  if (history.state?.shiftUpcoming) show();
})(typeof globalThis === 'undefined' ? this : globalThis);
