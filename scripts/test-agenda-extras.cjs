'use strict';
const assert = require('node:assert/strict');
const C = require('../account-data-core.js');
const Extras = require('../lib/account-agenda-extras.js');
const Routines = require('../ios-app/NativeResources/routine-records-core.js');

const base = {title: '치과', start: '2026-12-14T15:00', end: '2026-12-14T16:00', allDay: false, location: '', notes: '', reminder: null};
const wrap = event => ({shift_day_events: {'2026-12-14': {'a-1': event}}});
const event = data => C.normalize(data).shift_day_events['2026-12-14']['a-1'];

// Completion marks and checklists are accepted, trimmed, sorted and dropped when empty.
const full = event(wrap({...base, done: ['2026-12-14'], checklist: [{id: 'c1', text: ' 보험증 ', done: false}, {id: 'c2', text: '진료비', done: true}]}));
assert.deepEqual(full.done, ['2026-12-14']);
assert.deepEqual(full.checklist, [{id: 'c1', text: '보험증', done: false}, {id: 'c2', text: '진료비', done: true}]);
assert.equal(Object.hasOwn(event(wrap({...base, done: [], checklist: []})), 'done'), false);
const weekly = {...base, repeat: {frequency: 'weekly', until: null}};
assert.deepEqual(event(wrap({...weekly, done: ['2026-12-28', '2026-12-21']})).done, ['2026-12-21', '2026-12-28']);

for (const bad of [
    {done: ['2026-12-15']},                       // a one-time event can only finish on its own date
    {done: ['2026-12-14', '2026-12-14']},
    {done: '2026-12-14'},
    {checklist: [{id: 'c1', text: '', done: false}]},
    {checklist: [{id: 'c1', text: 'a', done: 'no'}]},
    {checklist: [{id: 'c1', text: 'a', done: false}, {id: 'c1', text: 'b', done: false}]},
    {checklist: Array.from({length: 31}, (_, i) => ({id: 'c' + i, text: 'x', done: false}))},
    {extra: true}
]) assert.throws(() => C.normalize(wrap({...base, ...bad})), undefined, JSON.stringify(bad));
assert.throws(() => C.normalize(wrap({...weekly, done: ['2026-12-13']})), undefined, 'before the series starts');

// Older apps never receive the new fields, and their saves keep them.
const stored = {data: C.normalize(wrap({...base, done: ['2026-12-14'], checklist: [{id: 'c1', text: '보험증', done: true}]}))};
const oldView = Extras.forClient({versions: [stored]}, false).versions[0].data.shift_day_events['2026-12-14']['a-1'];
assert.equal(Object.hasOwn(oldView, 'done') || Object.hasOwn(oldView, 'checklist'), false);
assert.doesNotThrow(() => C.normalize({shift_day_events: {'2026-12-14': {'a-1': {...base}}}}));
assert.deepEqual(Extras.forClient({versions: [stored]}, true).versions[0], stored);
const oldSave = C.normalize(wrap({...base, title: '치과 예약'}));
const kept = Extras.preserve(oldSave, [stored]).shift_day_events['2026-12-14']['a-1'];
assert.equal(kept.title, '치과 예약');
assert.deepEqual(kept.done, ['2026-12-14']);
assert.equal(kept.checklist[0].done, true);
assert.deepEqual(C.normalize(Extras.preserve(oldSave, [stored])).shift_day_events['2026-12-14']['a-1'], kept);
// A new app that clears its checklist sends no field, so the server must not restore it.
assert.equal(Extras.preserve(oldSave, [{data: {}}]), oldSave);

// Routine repeat rules: version 3 apps see chosen weekdays and weekly goals; older apps do not.
const id = '11111111-1111-4111-8111-111111111111';
const routine = {[id]: {routine: {id, name: '수영', purpose: 'habit', schedule: 'weekly', timesPerWeek: 2, cue: 'anytime', startDate: 0}, created: 1, revision: 1, days: {}}};
assert.deepEqual(Object.keys(Routines.publicVersion({routines: routine}, true, 3).routines), [id]);
assert.deepEqual(Object.keys(Routines.publicVersion({routines: routine}, true, 2).routines), []);
assert.deepEqual(Object.keys(Routines.publicVersion({routines: routine}, true, true).routines), []);
assert.equal(Routines.mergeFromClient(routine, {[id]: {deleted: true}}, 2)[id].deleted, undefined);

// Shared helpers used by the web, iPhone and Android screens.
const S = require('../day-scheduler-core.js');
const one = {'2026-12-14': {'a-1': {...base}}};
const toggled = S.toggleDone(one, '2026-12-14', 'a-1', '2026-12-14');
assert.deepEqual(toggled['2026-12-14']['a-1'].done, ['2026-12-14']);
assert.equal(S.isDone(toggled['2026-12-14']['a-1'], '2026-12-14'), true);
assert.equal(Object.hasOwn(S.toggleDone(toggled, '2026-12-14', 'a-1', '2026-12-14')['2026-12-14']['a-1'], 'done'), false);
assert.equal(Object.hasOwn(one['2026-12-14']['a-1'], 'done'), false, 'the input stays untouched');
const listed = S.setChecklist(one, '2026-12-14', 'a-1', [{id: 'c1', text: ' 보험증 ', done: true}, {id: 'c2', text: '  ', done: false}]);
assert.deepEqual(listed['2026-12-14']['a-1'].checklist, [{id: 'c1', text: '보험증', done: true}]);
assert.doesNotThrow(() => C.normalize({shift_day_events: listed}));
assert.match(S.checklistId(), /^[a-z0-9-]{1,40}$/);

const now = new Date(2026, 11, 11, 10, 0); // Friday 10:00
const q = text => S.quick(text, now);
assert.deepEqual(q('내일 오후 3시 치과'), {title: '치과', start: '2026-12-12T15:00', end: '2026-12-12T16:00', allDay: false});
assert.deepEqual(q('모레 10시반 미용실'), {title: '미용실', start: '2026-12-13T10:30', end: '2026-12-13T11:30', allDay: false});
assert.equal(q('다음주 월요일 회의').start, '2026-12-14T00:00');
assert.equal(q('다음주 월요일 회의').allDay, true);
assert.equal(q('12월 25일 크리스마스').start, '2026-12-25T00:00');
assert.equal(q('12/24 오후 6:30 파티').start, '2026-12-24T18:30');
assert.equal(q('3시 은행').start, '2026-12-11T15:00', 'an hour without 오전/오후 from 1 to 6 means the afternoon');
assert.equal(q('오전 9시 출근').start, '2026-12-12T09:00', 'a time already passed today moves to tomorrow');
assert.equal(q('오후 11시 50분 마감').end, '2026-12-12T00:50');
assert.equal(q('20일 카드값').start, '2026-12-20T00:00');
assert.equal(q('1일 월세').start, '2027-01-01T00:00');
assert.equal(q('tomorrow 3pm dentist').start, '2026-12-12T15:00');
assert.equal(q('next mon 9am standup').start, '2026-12-14T09:00');
assert.equal(q('이번주 토요일 대청소').start, '2026-12-12T00:00');
for (const plain of ['장보기', '내일', '2월 30일 이상한 날', '25시 운동', '32일 정산']) assert.equal(q(plain), null, plain);

console.log('PASS: schedule completion and checklist rules, old-app stripping and preservation, routine repeat version gate, done toggles, checklists and sentence quick-add.');
