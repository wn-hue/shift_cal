'use strict';

const C = require('../account-data-core');
const salaryKey = 'shift_salary_config_master';

function forClient(result, supported) {
    if (supported) return result;
    if (result.versions) return {...result, versions:result.versions.map(version => forClient(version, false))};
    const salary = result.data?.[salaryKey];
    if (!salary?.datedWageRates) return result;
    const {datedWageRates, ...remaining} = salary;
    return {...result, data:{...result.data, [salaryKey]:remaining}};
}

function preserve(data, parents) {
    const histories = parents.map(parent => parent.data[salaryKey]?.datedWageRates ?? null);
    const history = histories[0];
    if (histories.some(other => !C.equal(history, other))) {
        throw Object.assign(Error('최신 앱에서 시급 변경 기록을 먼저 동기화해 주세요.'), {status:409, code:'WAGE_HISTORY_CONFLICT'});
    }
    const salary = data[salaryKey];
    if (!history && !salary?.datedWageRates) return data;
    const merged = {...salary};
    delete merged.datedWageRates;
    if (history) merged.datedWageRates = history;
    return {...data, [salaryKey]:merged};
}

module.exports = {forClient, preserve};
