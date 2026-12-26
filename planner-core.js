/* Pure calculations: the existing company payroll rules, without changing saved data. */
(function(root){'use strict';
const date=k=>new Date(k+'T12:00:00'),key=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
function counts(days){const c={day:0,night:0,spDay:0,spNight:0,noOT:0,unpaid:0};for(const s of days){switch(s.type){case'DAY':c.day++;break;case'NIGHT':c.night++;break;case'SPECIAL_DAY':c.spDay++;break;case'SPECIAL_NIGHT':c.spNight++;break;case'SPECIAL_DAY_NO_OT':c.spDay++;c.spDayNoOT=(c.spDayNoOT||0)+1;break;case'SPECIAL_NIGHT_NO_OT':c.spNight++;c.spNightNoOT=(c.spNightNoOT||0)+1;break;case'NO_OT':case'HALF_POST':case'HALF_LEAVE':c[s.origType==='NIGHT'?'night':'day']++;c.noOT++;break;case'HALF_PRE':c[s.origType==='NIGHT'?'night':'day']++;break;case'UNPAID_OFF':c.unpaid++;break;case'UNPAID_HALF_PRE':c.unpaid+=.5;if(s.origType==='NIGHT'){c.night+=.5;c.day+=.5}else c.day++;break;case'UNPAID_HALF_POST':case'UNPAID_HALF':c.unpaid+=.5;c[s.origType==='NIGHT'?'night':'day']+=.5;c.noOT+=.5;break;}if(s.origType==='NIGHT'&&['NO_OT','HALF_POST','HALF_LEAVE','UNPAID_HALF_POST','UNPAID_HALF'].includes(s.type))c.nightNoOT=(c.nightNoOT||0)+(s.type.startsWith('UNPAID')?.5:1);}return c;}
function isUnderOneYear(hire,end){if(!hire)return false;const start=date(hire),anniversary=date(hire);anniversary.setFullYear(anniversary.getFullYear()+1);return date(end)>=start&&date(end)<anniversary;}
function seniorityPay(month,end){
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month||'')||!/^\d{4}-\d{2}-\d{2}$/.test(end||''))return 0;
 const [year,m]=month.split('-').map(Number),[ey,em]=end.split('-').map(Number);
 if(year<1900||year>=2018)return 0;
 const years=ey-year-(em<m?1:0);return Math.min(70000,Math.max(0,years)*10000);
}
function resolveSeniorityPay(cfg,end){return Number.isSafeInteger(cfg.seniorityPayOverride)&&cfg.seniorityPayOverride>=0&&cfg.seniorityPayOverride<=1000000000?cfg.seniorityPayOverride:seniorityPay((cfg.hireDate||'').slice(0,7),end);}
function shiftPremiums(c, ordinary, hireYear) {
 let other = 0;
 if (hireYear > 0 && hireYear < 2018) {
  other = ordinary * 1.5 * .5 * Math.max(0, c.night - (c.nightNoOT || 0))
   + ordinary * 2 * .5 * (c.spNight - (c.spNightNoOT || 0)) + ordinary * .5 * (c.night + c.spNight);
 } else if (hireYear >= 2018 && hireYear < 2020) {
  other = ordinary * .5 * (c.night + c.spNight);
 }
 return {
  overtime: ordinary * 1.5 * Math.max(0, c.day + c.night - c.noOT) * 2.5,
  night: ordinary * .5 * 7 * c.night,
  special: ordinary * 1.5 * 8 * (c.spDay + c.spNight),
  specialOvertime: ordinary * 2 * 2.5 * Math.max(0, c.spDay + c.spNight - (c.spDayNoOT || 0) - (c.spNightNoOT || 0)),
  specialNight: ordinary * .5 * 7 * c.spNight,
  other
 };
}
function wageRateOn(config, dateKey) {
 const rates = config.datedWageRates || {};
 let active = 'initial';
 for (const day of Object.keys(rates)) {
  if (day !== 'initial' && day <= dateKey && (active === 'initial' || day > active)) active = day;
 }
 return rates[active] || {baseHourly: config.baseHourly || 0, ordinaryHourly: config.ordinaryHourly || 0};
}
function wageDays(config, start, end) {
 return range(start, end).map(day => ({key: day, ...wageRateOn(config, day)}));
}
function periodWages(days, worked, cfg) {
 const baseHours = cfg.baseHours || 209;
 const hireYear = Number((cfg.hireDate || '').slice(0, 4));
 if (!days.length || days[0].baseHourly === undefined) {
  return {base: (cfg.baseHourly || 0) * baseHours, ...shiftPremiums(worked, cfg.ordinaryHourly || 0, hireYear)};
 }
 const byRate = new Map();
 for (const shift of days) {
  const rateKey = [shift.baseHourly, shift.ordinaryHourly].join(':');
  if (!byRate.has(rateKey)) byRate.set(rateKey, []);
  byRate.get(rateKey).push(shift);
 }
 if (byRate.size === 1) {
  const {baseHourly, ordinaryHourly} = days[0];
  return {base: baseHourly * baseHours, ...shiftPremiums(worked, ordinaryHourly, hireYear)};
 }
 const premiums = shiftPremiums(counts([]), 0, hireYear);
 let baseSum = 0;
 for (const shifts of byRate.values()) {
  const {baseHourly, ordinaryHourly} = shifts[0];
  baseSum += baseHourly * shifts.length;
  const part = shiftPremiums(counts(shifts), ordinaryHourly, hireYear);
  for (const key of Object.keys(premiums)) premiums[key] += part[key];
 }
 // Keep the configured monthly hours and estimate the base across calendar days.
 return {base: baseSum * baseHours / days.length, ...premiums};
}
function paymentDetails(worked, cfg, end, wages) {
 const breakdown = Object.fromEntries(Object.entries(wages).map(([key, amount]) => [key, Math.trunc(amount)]));
 const duty = cfg.dutyPay || 0;
 const seniority = resolveSeniorityPay(cfg, end);
 const afterUnpaid = amount => Math.max(0, amount - Math.trunc(amount * worked.unpaid / 27));
 const under = isUnderOneYear(cfg.hireDate, end);
 const bonusBefore = !under && Number(end.slice(5, 7)) % 2 === 0 ? Math.trunc(breakdown.base * .5) + seniority : 0;
 const regular = afterUnpaid(breakdown.base) + afterUnpaid(duty) + afterUnpaid(seniority)
  + breakdown.overtime + breakdown.night + breakdown.special + breakdown.specialOvertime + breakdown.specialNight + breakdown.other;
 const payments = {regular, bonus: afterUnpaid(bonusBefore), support: under ? 300000 : 0};
 return {counts: worked, payments, breakdown: {...breakdown, duty, seniority, bonusBefore}};
}
function payments(c, cfg, end) {
 return paymentDetails(c, cfg, end, periodWages([], c, cfg)).payments;
}
function datedPaymentDetails(days, cfg, end) {
 const worked = counts(days);
 return paymentDetails(worked, cfg, end, periodWages(days, worked, cfg));
}
// Attribute only the three special premiums. Carry fractional won across days
// per component so the rows sum to the same truncated amount as paymentDetails.
function specialPayDays(days, cfg) {
 const totals = {special: 0, specialOvertime: 0, specialNight: 0};
 const rows = [];
 days.forEach((shift, offset) => {
  if (!shift.type || !shift.type.startsWith('SPECIAL_')) return;
  const worked = counts([shift]);
  if (!worked.spDay && !worked.spNight) return;
  const pay = periodWages([shift], worked, cfg);
  let amount = 0;
  for (const key of Object.keys(totals)) {
   const before = Math.trunc(totals[key]);
   totals[key] += pay[key];
   amount += Math.trunc(totals[key]) - before;
  }
  rows.push({offset, night: worked.spNight > 0, amount});
 });
 return rows;
}
function gross(c,cfg,end){const p=payments(c,cfg,end);return p.regular+p.bonus+p.support;}
const overtimeRestoredType = {
 NO_OT: null, SPECIAL_DAY_NO_OT: 'SPECIAL_DAY', SPECIAL_NIGHT_NO_OT: 'SPECIAL_NIGHT',
 HALF_POST: 'HALF_PRE', HALF_LEAVE: 'HALF_PRE',
 UNPAID_HALF_POST: 'UNPAID_HALF_PRE', UNPAID_HALF: 'UNPAID_HALF_PRE'
};
function workAdjustments(days, config, end, actual = datedPaymentDetails(days, config, end).payments) {
 const worked = counts(days);
 const unpaidDays = worked.unpaid;
 let noOTDays = 0;
 const restoredDays = days.map(shift => {
  if (!Object.hasOwn(overtimeRestoredType, shift.type)) return shift;
  noOTDays++;
  const type = shift.type === 'NO_OT' ? (shift.origType === 'NIGHT' ? 'NIGHT' : 'DAY') : overtimeRestoredType[shift.type];
  return {...shift, type};
 });
 let unpaidDeduction = 0, noOTDeduction = 0;
 if (unpaidDays > 0) {
  const paid = paymentDetails({...worked, unpaid: 0}, config, end, periodWages(days, worked, config)).payments;
  unpaidDeduction = Math.max(0, (paid.regular - actual.regular) + (paid.bonus - actual.bonus));
 }
 if (noOTDays > 0) {
  const withOvertime = datedPaymentDetails(restoredDays, config, end).payments;
  noOTDeduction = Math.max(0, withOvertime.regular - actual.regular);
 }
 return {unpaidDays, noOTDays, unpaidDeduction, noOTDeduction};
}
function period(k){const d=date(k),month=d.getMonth()+(d.getDate()>15?1:0);const end=new Date(d.getFullYear(),month,15,12),start=new Date(d.getFullYear(),month-1,16,12);return{start:key(start),end:key(end)};}
function range(start,end){const a=[];for(let d=date(start);key(d)<=end;d.setDate(d.getDate()+1))a.push(key(d));return a;}
function vacations(days,budget){const result=[];for(let start=0;start<days.length;start++){let spend=0,needed=[];for(let end=start;end<days.length;end++){const d=days[end];if(!d.rest){if(!d.eligible)break;spend++;needed.push(d.key);}if(spend>budget)break;if(spend>0&&end-start+1>spend)result.push({start:days[start].key,end:d.key,days:end-start+1,leave:[...needed]});}}return result.sort((a,b)=>b.days-a.days||a.leave.length-b.leave.length||a.start.localeCompare(b.start)).filter((r,i,a)=>a.findIndex(x=>x.leave.join()==r.leave.join())===i).slice(0,5);}
const api={wageRateOn,wageDays,periodWages,seniorityPay,resolveSeniorityPay,payments,datedPaymentDetails,specialPayDays,isUnderOneYear,counts,gross,workAdjustments,period,range,vacations,date,key};if(typeof module!=='undefined')module.exports=api;root.ShiftPlannerCore=api;
})(typeof window==='undefined'?globalThis:window);
