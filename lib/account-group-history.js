'use strict';

const C = require('../account-data-core');
const key = 'shift_salary_config_master';

// Earlier clients reject unknown salary fields. Keep their wire format stable
// and refuse changes that would silently replace a newer transfer schedule.
function forClient(result, supported) {
    if (supported) return result;
    if (result.versions) return {...result, versions:result.versions.map(v=>forClient(v,false))};
    const cfg=result.data?.[key];
    if (!cfg?.datedGroups) return result;
    const {datedGroups,...salary}=cfg;
    return {...result, data:{...result.data,[key]:salary}};
}
function preserve(data, parents) {
    const list=parents.map(p=>p.data[key]?.datedGroups ?? null);
    const history=list[0];
    if (list.some(other=>!C.equal(history,other)) ||
        (history && parents.some(p=>p.data.shift_active_group !== data.shift_active_group))) {
        throw Object.assign(Error('근무조 변경 이력이 있어요. 최신 앱에서 동기화해 주세요.'), {status:409,code:'GROUP_HISTORY_CONFLICT'});
    }
    if (!history && !data[key]?.datedGroups) return data;
    const salary={...data[key]};
    delete salary.datedGroups;
    if (history) salary.datedGroups=history;
    return {...data,[key]:salary};
}
module.exports={forClient,preserve};
