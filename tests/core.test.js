const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../js/core.js');
const T = C.defaultTariffs();
const R = (date, value, extra) => Object.assign({ id: date + value, date, value, ts: 0 }, extra || {});

test('electricity bill, progressive tiers + service fee', () => {
  assert.equal(C.calcBill(T.elec, 100).total, 75);
  assert.equal(C.calcBill(T.elec, 300).total, 334);
  assert.equal(C.calcBill(T.elec, 0).total, 0);
});
test('electricity above 650 kWh is priced flat on all units', () => {
  const b = C.calcBill(T.elec, 700);
  assert.equal(b.energy, 1470); assert.equal(b.fee, 25); assert.equal(b.total, 1495); assert.equal(b.lines.length, 1);
});
test('water and gas tiers', () => {
  assert.equal(C.calcBill(T.water, 25).total, 33.75);
  assert.equal(C.calcBill(T.gas, 70).total, 340);
  const t = JSON.parse(JSON.stringify(T.water)); t.sewagePct = 50;
  assert.equal(C.calcBill(t, 10).total, 9.75);
});
test('tier progress: units to next price jump', () => {
  const p = C.tierProgress(T.elec, 180);
  assert.equal(p.index, 2); assert.equal(p.toNext, 20); assert.equal(p.nextPrice, 1.55);
  assert.equal(C.tierProgress(T.gas, 100).toNext, null);
  assert.equal(C.tierProgress(T.elec, 50).index, 0);
});
test('date helpers', () => {
  assert.equal(C.daysInMonth('2028-02'), 29); assert.equal(C.daysInMonth('2026-11'), 30);
  assert.equal(C.addMonths('2026-01', -1), '2025-12'); assert.equal(C.addMonths('2026-12', 1), '2027-01');
  assert.ok(C.validDate('2026-02-28')); assert.ok(!C.validDate('2026-02-30')); assert.ok(!C.validDate('x'));
});
test('consumption splits across months by day', () => {
  const mu = C.monthUnits([R('2026-10-16', 1000), R('2026-11-15', 1300)]);
  assert.equal(mu['2026-10'], 150); assert.equal(mu['2026-11'], 150);
  assert.equal(C.monthUnits([R('2026-10-31', 100), R('2026-11-30', 400)])['2026-11'], 300);
});
test('reset flag starts a new baseline, lower reading is not negative', () => {
  const iv = C.intervals([R('2026-01-01', 5000), R('2026-02-01', 10, { reset: true }), R('2026-03-01', 70)]);
  assert.equal(iv[0].units, 0); assert.equal(iv[1].units, 60);
  const bad = C.intervals([R('2026-01-01', 50), R('2026-02-01', 40)]);
  assert.equal(bad[0].units, 0); assert.ok(bad[0].bad);
});
test('projection for the current month', () => {
  const rs = [R('2026-10-31', 0), R('2026-11-10', 100)]; // 10/day
  const s = C.monthSummary(rs, '2026-11', '2026-11-12', T.elec);
  assert.equal(s.consumed, 100); assert.equal(s.projected, 300); // 20 more days * 10
  assert.equal(s.billProj.total, C.calcBill(T.elec, 300).total);
});
test('previous month comparison', () => {
  const rs = [R('2026-09-30', 0), R('2026-10-31', 310), R('2026-11-30', 610)];
  const s = C.monthSummary(rs, '2026-11', '2026-11-30', T.elec);
  assert.equal(s.prevUnits, 310); assert.equal(s.consumed, 300);
});
test('recent rate uses whole recent intervals', () => {
  assert.equal(C.recentRate([R('2026-01-01', 0), R('2026-01-11', 100)]), 10);
  assert.equal(C.recentRate([R('2026-01-01', 0)]), 0);
});
test('prepaid: balance, days left, reminder date', () => {
  const util = { readings: [R('2026-11-01', 0), R('2026-11-11', 100)], topups: [], balances: [{ id: 'b', date: '2026-11-11', balance: 300, ts: 0 }] };
  const s = C.prepaidStatus(util, T.elec, '2026-11-11', 5);
  const cpd = C.calcBill(T.elec, 300).total / 30; // 10 kWh/day -> 300/month
  assert.equal(s.balance, 300); assert.equal(s.costPerDay, C.r2(cpd));
  assert.equal(s.daysLeft, Math.floor(300 / cpd));
  assert.equal(s.remindOn, C.fromDn(C.dn('2026-11-11') + s.daysLeft - 5));
  assert.equal(s.due, s.daysLeft <= 5);
  const later = C.prepaidStatus(util, T.elec, '2026-11-21', 5);
  assert.ok(later.balance < 300 && later.daysLeft < s.daysLeft);
});
test('prepaid top-up adds to estimated balance', () => {
  const util = { readings: [R('2026-11-01', 0), R('2026-11-11', 100)], topups: [{ id: 't', date: '2026-11-11', amount: 200, ts: 1 }], balances: [{ id: 'b', date: '2026-11-11', balance: 50, ts: 0 }] };
  assert.equal(C.prepaidStatus(util, T.elec, '2026-11-11', 5).balance, 250);
  assert.equal(C.prepaidStatus({ readings: [], topups: [], balances: [] }, T.elec, '2026-11-11', 5).has, false);
});
test('reminder ics is valid', () => {
  const ics = C.makeIcs('Top up, electricity', 'a\nb', '2026-12-01', 'x1');
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/); assert.match(ics, /DTSTART;VALUE=DATE:20261201/); assert.match(ics, /DTEND;VALUE=DATE:20261202/);
  assert.match(ics, /SUMMARY:Top up\\, electricity/); assert.match(ics, /END:VCALENDAR\r\n$/);
});
test('reading validation', () => {
  const rs = [R('2026-01-01', 100), R('2026-03-01', 300)];
  assert.equal(C.validateReading(rs, { date: '2026-02-01', value: 200 }), null);
  assert.equal(C.validateReading(rs, { date: '2026-02-01', value: 50 }), 'lower');
  assert.equal(C.validateReading(rs, { date: '2026-02-01', value: 400 }), 'higherThanNext');
  assert.equal(C.validateReading(rs, { date: '2026-02-01', value: 50, reset: true }), null);
  assert.equal(C.validateReading(rs, { date: '', value: 1 }), 'badDate');
  assert.equal(C.validateReading(rs, { date: '2026-02-01', value: '' }), 'badValue');
  assert.equal(C.validateReading(rs, { date: '2026-02-01', value: -3 }), 'badValue');
  assert.equal(C.validateReading(rs, { date: '2026-03-01', value: 300, }, rs[1].id), null);
});
test('csv export escapes notes', () => {
  const csv = C.readingsCsv([R('2026-01-01', 10, { note: 'a,"b"' }), R('2026-01-11', 30)]);
  assert.match(csv, /"a,""b"""/); assert.match(csv, /2026-01-11,30,20,10/);
});
test('sanitizeState survives garbage and keeps valid data', () => {
  assert.equal(C.sanitizeState(null).v, 1);
  const s = C.sanitizeState({ lang: 'en', util: { gas: { readings: [{ id: 'a', date: '2026-01-01', value: '12' }, { date: 'bad', value: 1 }] } }, lead: 999 });
  assert.equal(s.lang, 'en'); assert.equal(s.util.gas.readings.length, 1); assert.equal(s.util.gas.readings[0].value, 12); assert.equal(s.lead, 5);
});
test('sample data produces a sane bill for each utility', () => {
  const s = C.sampleData('2026-11-26');
  C.UTILS.forEach(k => {
    const sum = C.monthSummary(s.util[k].readings, '2026-11', '2026-11-26', s.tariffs[k]);
    assert.ok(sum.projected > 0 && sum.billProj.total > 0, k);
  });
});
