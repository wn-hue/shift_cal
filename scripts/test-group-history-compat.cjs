'use strict';
const assert = require('node:assert/strict');
const C = require('../account-data-core.js');
const G = require('../lib/account-group-history');
const W = require('../lib/account-wage-history');
const k = 'shift_salary_config_master';
const history = {initial:'C','2027-01-01':'B','2027-02-01':'A'};
const make = datedGroups => C.normalize({shift_active_group:'C',[k]:{datedGroups}});
for (const invalid of [[], {}, null, {'2026-01-01':'A'}, {initial:'D'}, {initial:'B','2027-02-29':'A'}, {initial:'A','2027-01-01':1}]) {
    assert.throws(() => make(invalid));
}
const current=make(history), parent={revision:'old',data:current};
assert.ok(C.meaningful(current));
assert.deepEqual(C.normalize(current),current);
assert.equal(G.forClient(parent,true),parent);
const legacy=G.forClient({versions:[parent]},false).versions[0];
assert.equal(legacy.data[k].datedGroups,undefined);
assert.deepEqual(G.preserve(C.normalize(legacy.data),[parent]),current);
assert.deepEqual(G.preserve(W.preserve(C.normalize(legacy.data),[parent]),[parent]),current);
assert.throws(()=>G.preserve({...legacy.data,shift_active_group:'B'},[parent]),{code:'GROUP_HISTORY_CONFLICT'});
assert.throws(()=>G.preserve(legacy.data,[parent,legacy]),{code:'GROUP_HISTORY_CONFLICT'});
assert.equal(G.preserve(current,[legacy])[k].datedGroups,undefined);
const a=make({...history,'2027-02-01':'C'}),b=make({...history,'2027-01-01':'A'});
assert.deepEqual(C.merge(current,a,b).conflicts,[k+'.datedGroups']);
const oldBase=C.normalize({shift_active_group:'C'});
const oldEdit=C.normalize({shift_active_group:'A'});
for (const [left,right] of [[oldEdit,current],[current,oldEdit]])
    assert.ok(C.merge(oldBase,left,right).conflicts.includes(k+'.datedGroups'));
assert.deepEqual(C.merge(oldBase,oldBase,current).conflicts,[]);
const pay=C.normalize({...current,[k]:{datedGroups:history,ordinaryHourly:15300}});
const merged=C.merge(current,a,pay);
assert.deepEqual(merged.conflicts,[]);
assert.deepEqual(merged.data[k].datedGroups,a[k].datedGroups);
assert.equal(merged.data[k].ordinaryHourly,15300);
console.log('Dated groups: input validation, sync, old clients, conflict and salary merge passed.');
