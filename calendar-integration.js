/* Shared calendar serialization retained for feed generation and event helpers. */
(function (root) {
    'use strict';
    const encoder = new TextEncoder();
    function escapeText(value) {
        return String(value ?? '').replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n')
            .replace(/;/g, '\\;').replace(/,/g, '\\,');
    }
    function foldLine(line) {
        let out = '', current = '', bytes = 0;
        for (const char of line) {
            const size = encoder.encode(char).length;
            if (bytes + size > 75) {
                out += current + '\r\n'; current = ' '; bytes = 1;
            }
            current += char; bytes += size;
        }
        return out + current;
    }
    function nextDay(key) {
        const [year, month, day] = key.split('-').map(Number);
        const date = new Date(Date.UTC(year, month - 1, day + 1));
        return date.toISOString().slice(0, 10);
    }
    function dateValue(key) { return key.replace(/-/g, ''); }
    function makeEvent(key, group, shift, memo = '', kind = 'personal') {
        let label = shift.name;
        if (shift.type === 'SPECIAL_DAY_NO_OT') label = '주특 잔업X';
        if (shift.type === 'SPECIAL_NIGHT_NO_OT') label = '야특 잔업X';
        if (shift.type === 'SPECIAL_DAY') label = '주간 특근';
        if (shift.type === 'SPECIAL_NIGHT') label = '야간 특근';
        if (shift.type === 'UNPAID_OFF') label = '무급 휴무';
        if (shift.type === 'UNPAID_HALF_PRE') label = '무급 반차(전)';
        if (shift.type === 'UNPAID_HALF_POST') label = '무급 반차(후)';
        const original = shift.origType === 'NIGHT' ? '야간' : shift.origType === 'DAY' ? '주간' : '';
        const title = `${group}조 ${label}${original && shift.type !== 'NO_OT' ? ` · ${original}` : ''}${shift.dayNum ? ` ${shift.dayNum}일차` : ''}${shift.subName ? ` · ${shift.subName}` : ''}`;
        const details = ['Shift_cal 근무 일정', '종일 일정이며 야간근무는 시작일에 표시합니다.'];
        if (shift.isShutdown) details.push('회사 휴무일 · 교대 주기 일시 정지');
        if (shift.holidayName) details.push(`공휴일: ${shift.holidayName}`);
        if (memo) details.push(`메모: ${memo}`);
        return { uid: `shift-cal-${kind}-${group}-${dateValue(key)}@wn-hue.github.io`,
            start: key, end: nextDay(key), title, description: details.join('\n') };
    }
    function serialize(events, name, stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')) {
        const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Shift_cal//Calendar Integration//KO',
            'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${escapeText(name)}`, 'X-WR-TIMEZONE:Asia/Seoul'];
        for (const event of events) {
            lines.push('BEGIN:VEVENT', `UID:${event.uid}`, `DTSTAMP:${stamp}`,
                `DTSTART;VALUE=DATE:${dateValue(event.start)}`, `DTEND;VALUE=DATE:${dateValue(event.end)}`,
                `SUMMARY:${escapeText(event.title)}`, `DESCRIPTION:${escapeText(event.description)}`, 'TRANSP:TRANSPARENT');
            if (event.rrule) lines.push(`RRULE:${event.rrule}`);
            if (event.rdates?.length) lines.push(`RDATE;VALUE=DATE:${event.rdates.map(dateValue).join(',')}`);
            lines.push('END:VEVENT');
        }
        lines.push('END:VCALENDAR');
        return lines.map(foldLine).join('\r\n') + '\r\n';
    }
    root.ShiftCalendarLink = { escapeText, foldLine, nextDay, dateValue, makeEvent, serialize };
})(globalThis);

/* The export preview and file share the month and shift resolution used by the calendar image. */
let calendarIntegrationFocus;
function renderCalendarExportPreview(days) {
    const preview = document.getElementById('calendar-link-days');
    const first = days[0]?.date;
    if (!first) return;
    document.getElementById('calendar-link-month').textContent = new Intl.DateTimeFormat(
        document.documentElement.lang || 'ko', {year:'numeric', month:'long'}
    ).format(first);
    preview.replaceChildren();
    for (const {date, shift} of days) {
        const cell = document.createElement('div');
        cell.className = 'calendar-export-day';
        cell.setAttribute('role', 'listitem');
        if (date.getDate() === 1) cell.style.gridColumnStart = date.getDay() + 1;
        const number = document.createElement('span');
        number.textContent = date.getDate();
        const badge = document.createElement('span');
        const type = shift.type === 'NO_OT' ? shift.origType : shift.type;
        const off = ['OFF','FORCED_OFF','UNPAID_OFF'].includes(type);
        const night = type?.includes('NIGHT') || type?.includes('HALF') && shift.origType === 'NIGHT';
        badge.className = 'group-shift ' + (off ? 'off' : night ? 'night' : 'day');
        const label = off ? '휴' : type?.startsWith('SPECIAL') ? (night ? '야특' : '주특')
            : type === 'LEAVE' ? '연' : night ? '야' : '주';
        badge.textContent = window.AppI18n?.t(label) || label;
        badge.setAttribute('aria-label', window.AppI18n?.t(shift.name) || shift.name);
        cell.append(number, badge);
        preview.append(cell);
    }
}
function openCalendarIntegration(invoker = document.activeElement) {
    calendarIntegrationFocus = invoker;
    document.getElementById('calendar-link-group').textContent = `${myGroupLabel(currentCalDate)}`;
    document.getElementById('calendar-export-memos').checked = false;
    document.getElementById('calendar-export-status').textContent = '';
    document.querySelector('[name="calendar-export-destination"][value="apple"]').checked = true;
    document.getElementById('calendar-export-apple').hidden = false;
    document.getElementById('calendar-export-google').hidden = true;
    renderCalendarExportPreview(sharedMonthDays());
    const overlay = document.getElementById('modal-calendar-link');
    // Settings locks the main container; keep this separate feature sheet interactive.
    if (overlay.parentElement !== document.body) document.body.append(overlay);
    overlay.classList.add('active');
    overlay.querySelector('.nav-arrow-btn').focus();
}
function closeCalendarIntegration(event) {
    if (!event || event.target.id === 'modal-calendar-link') {
        closeAppOverlay('modal-calendar-link', () => calendarIntegrationFocus?.focus({preventScroll:true}));
    }
}
async function sendAppleCalendarFile() {
    const days = sharedMonthDays();
    if (!days.length) return;
    const includeMemos = document.getElementById('calendar-export-memos').checked;
    const events = days.map(({key, shift}) => ShiftCalendarLink.makeEvent(
        key, myGroupOn(key), shift, includeMemos ? dayMemos[key] : ''
    ));
    const title = `근무 루틴 ${myGroupLabel(currentCalDate)}`;
    const file = new File([ShiftCalendarLink.serialize(events, title)],
        `근무루틴-${myGroupLabel(currentCalDate)}-${days[0].key.slice(0,7)}.ics`, {type:'text/calendar;charset=utf-8'});
    const status = document.getElementById('calendar-export-status');
    try {
        if (navigator.canShare?.({files:[file]})) {
            await navigator.share({files:[file],title});
            return;
        }
        const url = URL.createObjectURL(file);
        const link = document.createElement('a');
        link.href = url;
        link.download = file.name;
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        status.textContent = '일정 파일을 저장했어요. 캘린더에서 가져올 수 있어요.';
    } catch (error) {
        if (error.name !== 'AbortError') status.textContent = '파일을 내보내지 못했어요. 다시 시도해 주세요.';
    }
}
if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', () => {
    const overlay = document.getElementById('modal-calendar-link');
    if (!overlay) return;
    overlay.querySelector('.calendar-export-destinations').addEventListener('change', event => {
        const google = event.target.value === 'google';
        document.getElementById('calendar-export-apple').hidden = google;
        document.getElementById('calendar-export-google').hidden = !google;
        if (google && window.GoogleSync) { GoogleSync.render(); void GoogleSync.refreshStatus(); }
    });
    document.getElementById('calendar-export-ics').addEventListener('click', sendAppleCalendarFile);
    document.getElementById('share-calendar-open').addEventListener('click', () => {
        const invoker = scheduleShareFocus;
        closeAppOverlay('modal-schedule-share', () => openCalendarIntegration(invoker));
    });
    overlay.addEventListener('keydown', event => {
        if (event.key === 'Escape') closeCalendarIntegration();
    });
});
function validCalendarDate(key) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
    const date = new Date(`${key}T00:00:00Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === key;
}
function getSelectedCalendarEvent() {
    if (!selectedDateStr) return null;
    const [y, m, d] = selectedDateStr.split('-').map(Number);
    return ShiftCalendarLink.makeEvent(selectedDateStr, myGroupOn(selectedDateStr),
        getActualShift(new Date(y, m - 1, d), currentGroup), dayMemos[selectedDateStr] || '');
}
function addSelectedToGoogleCalendar() {
    const event = getSelectedCalendarEvent();
    if (!event) return;
    const params = new URLSearchParams({ action: 'TEMPLATE', text: event.title,
        dates: `${ShiftCalendarLink.dateValue(event.start)}/${ShiftCalendarLink.dateValue(event.end)}`,
        details: event.description, ctz: 'Asia/Seoul' });
    window.open(`https://calendar.google.com/calendar/render?${params}`, '_blank', 'noopener,noreferrer');
}
