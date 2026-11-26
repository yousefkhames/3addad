/* 3addad core: pure logic, no DOM. Runs in the browser (window.Core) and in Node (tests). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Core = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var DAY = 86400000;

  /* ---------- dates (all dates are 'YYYY-MM-DD' strings, no timezones) ---------- */
  function dn(s) {
    var p = String(s).split('-').map(Number);
    return Math.round(Date.UTC(p[0], p[1] - 1, p[2]) / DAY);
  }
  function fromDn(n) { return new Date(n * DAY).toISOString().slice(0, 10); }
  function ymOf(s) { return String(s).slice(0, 7); }
  function validDate(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '')) return false;
    return fromDn(dn(s)) === s;
  }
  function monthBounds(ym) {
    var p = ym.split('-').map(Number);
    var start = dn(ym + '-01');
    var next = p[1] === 12 ? (p[0] + 1) + '-01-01' : p[0] + '-' + String(p[1] + 1).padStart(2, '0') + '-01';
    return { start: start, end: dn(next) - 1 };
  }
  function addMonths(ym, n) {
    var p = ym.split('-').map(Number);
    var idx = p[0] * 12 + (p[1] - 1) + n;
    return Math.floor(idx / 12) + '-' + String((idx % 12) + 1).padStart(2, '0');
  }
  function daysInMonth(ym) { var b = monthBounds(ym); return b.end - b.start + 1; }

  /* ---------- default Egyptian residential tariffs (editable in the app) ----------
     tiers: upTo = top of the tier in units (null = no limit), price in EGP per unit.
     flat: once consumption reaches this tier, ALL units are priced at this tier's price.
     fees: monthly customer-service fee by consumption band (EGP). */
  function defaultTariffs() {
    return {
      version: '2025-08',
      elec: {
        unit: 'kWh',
        tiers: [
          { upTo: 50, price: 0.68 }, { upTo: 100, price: 0.78 }, { upTo: 200, price: 0.95 },
          { upTo: 350, price: 1.55 }, { upTo: 650, price: 1.95 },
          { upTo: 1000, price: 2.10, flat: true }, { upTo: null, price: 2.23, flat: true }
        ],
        fees: [
          { upTo: 50, fee: 1 }, { upTo: 100, fee: 2 }, { upTo: 200, fee: 6 }, { upTo: 350, fee: 11 },
          { upTo: 650, fee: 15 }, { upTo: 1000, fee: 25 }, { upTo: null, fee: 40 }
        ],
        sewagePct: 0
      },
      water: {
        unit: 'm3',
        tiers: [
          { upTo: 10, price: 0.65 }, { upTo: 20, price: 1.60 }, { upTo: 30, price: 2.25 },
          { upTo: 40, price: 2.75 }, { upTo: null, price: 3.15 }
        ],
        fees: [],
        sewagePct: 0
      },
      gas: {
        unit: 'm3',
        tiers: [{ upTo: 30, price: 4 }, { upTo: 60, price: 5 }, { upTo: null, price: 7 }],
        fees: [],
        sewagePct: 0
      }
    };
  }
  var UTILS = ['elec', 'water', 'gas'];

  function r2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }

  /* ---------- bill calculation ---------- */
  function calcBill(tariff, units) {
    units = Math.max(0, Number(units) || 0);
    var lines = [], lo = 0, i, t, hi, take;
    for (i = 0; i < tariff.tiers.length; i++) {
      t = tariff.tiers[i];
      hi = t.upTo == null ? Infinity : t.upTo;
      if (units <= lo) break;
      if (t.flat) { lines = [{ from: 0, to: units, units: units, price: t.price, cost: units * t.price, tier: i, flat: true }]; break; }
      take = Math.min(units, hi) - lo;
      if (take > 0) lines.push({ from: lo, to: lo + take, units: take, price: t.price, cost: take * t.price, tier: i });
      lo = hi;
    }
    var energy = lines.reduce(function (a, l) { return a + l.cost; }, 0);
    var fee = 0;
    if (units > 0) {
      for (i = 0; i < (tariff.fees || []).length; i++) {
        var f = tariff.fees[i];
        if (f.upTo == null || units <= f.upTo) { fee = f.fee; break; }
      }
    }
    var sewage = energy * ((Number(tariff.sewagePct) || 0) / 100);
    return {
      units: units, lines: lines.map(function (l) { l.cost = r2(l.cost); return l; }),
      energy: r2(energy), fee: r2(fee), sewage: r2(sewage), total: r2(energy + fee + sewage)
    };
  }

  /* where the units sit in the ladder, and how far to the next price jump */
  function tierProgress(tariff, units) {
    units = Math.max(0, Number(units) || 0);
    var lo = 0, i, hi;
    for (i = 0; i < tariff.tiers.length; i++) {
      hi = tariff.tiers[i].upTo == null ? Infinity : tariff.tiers[i].upTo;
      if (units <= hi || hi === Infinity) {
        var nxt = tariff.tiers[i + 1];
        return {
          index: i, from: lo, to: hi === Infinity ? null : hi, price: tariff.tiers[i].price,
          toNext: hi === Infinity ? null : r2(hi - units), nextPrice: nxt ? nxt.price : null, last: !nxt
        };
      }
      lo = hi;
    }
    return null;
  }

  /* ---------- readings -> intervals -> months ---------- */
  function sortReadings(rs) {
    return rs.slice().sort(function (a, b) {
      return dn(a.date) - dn(b.date) || (a.ts || 0) - (b.ts || 0) || Number(a.value) - Number(b.value);
    });
  }
  function intervals(readings) {
    var rs = sortReadings(readings), out = [], i, p, c, u, days;
    for (i = 1; i < rs.length; i++) {
      p = rs[i - 1]; c = rs[i];
      days = dn(c.date) - dn(p.date);
      if (c.reset) { out.push({ id: c.id, from: p.date, to: c.date, days: days, units: 0, perDay: 0, reset: true }); continue; }
      u = Number(c.value) - Number(p.value);
      var bad = u < 0;
      if (bad) u = 0;
      out.push({ id: c.id, from: p.date, to: c.date, days: days, units: r2(u), perDay: days > 0 ? u / days : u, bad: bad });
    }
    return out;
  }
  /* each interval's units are spread evenly over the days it covers, then summed per calendar month */
  function monthUnits(readings) {
    var res = {}, iv = intervals(readings), k, a, d, m;
    iv.forEach(function (x) {
      if (!x.units) return;
      if (x.days <= 0) { m = ymOf(x.to); res[m] = (res[m] || 0) + x.units; return; }
      a = dn(x.from);
      for (d = 1; d <= x.days; d++) {
        m = ymOf(fromDn(a + d));
        res[m] = (res[m] || 0) + x.units / x.days;
      }
    });
    for (k in res) res[k] = r2(res[k]);
    return res;
  }
  /* recent daily usage: whole intervals, newest first, until at least windowDays are covered */
  function recentRate(readings, windowDays) {
    windowDays = windowDays || 45;
    var iv = intervals(readings).filter(function (x) { return x.days > 0 && !x.reset; }), u = 0, d = 0, i;
    for (i = iv.length - 1; i >= 0 && d < windowDays; i--) { u += iv[i].units; d += iv[i].days; }
    return d > 0 ? u / d : 0;
  }
  function lastReading(readings) { var rs = sortReadings(readings); return rs.length ? rs[rs.length - 1] : null; }

  function monthSummary(readings, ym, today, tariff) {
    var mu = monthUnits(readings), consumed = mu[ym] || 0, rate = recentRate(readings);
    var cur = ymOf(today) === ym, last = lastReading(readings), b = monthBounds(ym), projected = consumed;
    if (cur && last) {
      var from = Math.max(dn(last.date), b.start - 1);
      projected = consumed + rate * Math.max(0, b.end - from);
    }
    projected = r2(projected);
    var prev = mu[addMonths(ym, -1)];
    var billNow = calcBill(tariff, consumed), billProj = calcBill(tariff, projected);
    return {
      ym: ym, consumed: consumed, projected: projected, rate: rate, billNow: billNow, billProj: billProj,
      prevUnits: prev == null ? null : prev,
      prevBill: prev == null ? null : calcBill(tariff, prev).total,
      hasData: consumed > 0 || (cur && !!last && rate > 0)
    };
  }
  function monthSeries(readings, tariff, endYm, n) {
    var mu = monthUnits(readings), out = [], i, m;
    for (i = n - 1; i >= 0; i--) {
      m = addMonths(endYm, -i);
      out.push({ ym: m, units: mu[m] || 0, total: calcBill(tariff, mu[m] || 0).total });
    }
    return out;
  }

  /* ---------- prepaid card ---------- */
  function costPerDay(tariff, rate) { return rate > 0 ? calcBill(tariff, rate * 30).total / 30 : 0; }

  /* checkpoints: balances typed from the meter screen, and top-ups (add money to the estimated balance) */
  function prepaidStatus(util, tariff, today, lead) {
    var rate = recentRate(util.readings || []), cpd = costPerDay(tariff, rate);
    var cps = [];
    (util.balances || []).forEach(function (b) { cps.push({ date: b.date, type: 'bal', balance: Number(b.balance), ts: b.ts || 0 }); });
    (util.readings || []).forEach(function (r) {
      if (r.balance != null && r.balance !== '' && !isNaN(Number(r.balance))) cps.push({ date: r.date, type: 'bal', balance: Number(r.balance), ts: r.ts || 0 });
    });
    (util.topups || []).forEach(function (t) { cps.push({ date: t.date, type: 'top', amount: Number(t.amount), ts: t.ts || 0 }); });
    if (!cps.length) return { has: false, rate: rate, costPerDay: cpd };
    cps.sort(function (a, b) { return dn(a.date) - dn(b.date) || (a.type === b.type ? a.ts - b.ts : a.type === 'bal' ? -1 : 1); });
    var bal = null, at = null, i, c;
    for (i = 0; i < cps.length; i++) {
      c = cps[i];
      if (c.type === 'bal') { bal = c.balance; }
      else { bal = Math.max(0, (bal == null ? 0 : bal - cpd * (dn(c.date) - at))) + c.amount; }
      at = dn(c.date);
    }
    var t = dn(today), now = Math.max(0, bal - cpd * Math.max(0, t - at));
    var out = { has: true, rate: rate, costPerDay: r2(cpd), balanceAt: r2(bal), asOf: fromDn(at), balance: r2(now) };
    if (cpd > 0) {
      out.daysLeft = Math.floor(now / cpd);
      out.runOut = fromDn(t + out.daysLeft);
      out.remindOn = fromDn(t + out.daysLeft - (lead == null ? 5 : lead));
      out.due = out.daysLeft <= (lead == null ? 5 : lead);
    } else { out.daysLeft = null; out.due = now <= 0; }
    return out;
  }

  /* all-day calendar reminder (.ics) with an alarm that morning */
  function makeIcs(title, desc, dateStr, uid) {
    var d = dateStr.replace(/-/g, ''), next = fromDn(dn(dateStr) + 1).replace(/-/g, '');
    function esc(s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n'); }
    return [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//3addad//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
      'UID:' + uid + '@3addad', 'DTSTAMP:' + d + 'T060000Z', 'DTSTART;VALUE=DATE:' + d, 'DTEND;VALUE=DATE:' + next,
      'SUMMARY:' + esc(title), 'DESCRIPTION:' + esc(desc),
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(title), 'TRIGGER:PT9H', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR', ''
    ].join('\r\n');
  }

  /* ---------- validation & export ---------- */
  function validateReading(readings, r, editId) {
    if (!validDate(r.date)) return 'badDate';
    var v = Number(r.value);
    if (r.value === '' || r.value == null || !isFinite(v) || v < 0) return 'badValue';
    if (r.balance !== '' && r.balance != null && (!isFinite(Number(r.balance)) || Number(r.balance) < 0)) return 'badBalance';
    var others = readings.filter(function (x) { return x.id !== editId; });
    if (!r.reset && others.length) {
      var all = sortReadings(others.concat([{ id: '__new', date: r.date, value: v, ts: 9e15 }]));
      var idx = all.findIndex(function (x) { return x.id === '__new'; });
      if (idx > 0 && Number(all[idx - 1].value) > v) return 'lower';
      if (idx < all.length - 1 && !all[idx + 1].reset && Number(all[idx + 1].value) < v) return 'higherThanNext';
    }
    return null;
  }
  function csvEscape(s) { s = String(s == null ? '' : s); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  function readingsCsv(readings) {
    var iv = intervals(readings), map = {};
    iv.forEach(function (x) { map[x.id] = x; });
    var rows = [['date', 'reading', 'consumption', 'days', 'reset', 'note']];
    sortReadings(readings).forEach(function (r) {
      var x = map[r.id];
      rows.push([r.date, r.value, x ? x.units : '', x ? x.days : '', r.reset ? 'yes' : '', r.note || '']);
    });
    return rows.map(function (r) { return r.map(csvEscape).join(','); }).join('\n') + '\n';
  }

  /* ---------- state ---------- */
  function emptyState() {
    var u = function () { return { prepaid: false, readings: [], topups: [], balances: [] }; };
    return {
      v: 1, lang: null, ui: { u: 'elec', view: 'home' }, lead: 5, notify: false, lastNotified: {},
      tariffs: defaultTariffs(), util: { elec: u(), water: u(), gas: u() }
    };
  }
  function sanitizeState(x) {
    var base = emptyState();
    if (!x || typeof x !== 'object') return base;
    var out = base;
    if (x.lang === 'ar' || x.lang === 'en') out.lang = x.lang;
    if (x.ui && UTILS.indexOf(x.ui.u) >= 0) out.ui.u = x.ui.u;
    if (typeof x.lead === 'number' && x.lead >= 0 && x.lead <= 60) out.lead = x.lead;
    out.notify = !!x.notify;
    if (x.lastNotified && typeof x.lastNotified === 'object') out.lastNotified = x.lastNotified;
    UTILS.forEach(function (k) {
      var t = x.tariffs && x.tariffs[k];
      if (t && Array.isArray(t.tiers) && t.tiers.length && t.tiers.every(function (a) { return isFinite(Number(a.price)); })) {
        out.tariffs[k] = {
          unit: t.unit || out.tariffs[k].unit,
          tiers: t.tiers.map(function (a) { return { upTo: a.upTo == null ? null : Number(a.upTo), price: Number(a.price), flat: !!a.flat }; }),
          fees: (t.fees || []).map(function (a) { return { upTo: a.upTo == null ? null : Number(a.upTo), fee: Number(a.fee) || 0 }; }),
          sewagePct: Number(t.sewagePct) || 0
        };
      }
      var u = x.util && x.util[k];
      if (u) {
        out.util[k].prepaid = !!u.prepaid;
        out.util[k].readings = (u.readings || []).filter(function (r) { return validDate(r.date) && isFinite(Number(r.value)); })
          .map(function (r) { return { id: String(r.id || uid()), date: r.date, value: Number(r.value), reset: !!r.reset, balance: r.balance == null || r.balance === '' ? null : Number(r.balance), note: String(r.note || '').slice(0, 200), ts: Number(r.ts) || 0 }; });
        out.util[k].topups = (u.topups || []).filter(function (r) { return validDate(r.date) && isFinite(Number(r.amount)); })
          .map(function (r) { return { id: String(r.id || uid()), date: r.date, amount: Number(r.amount), ts: Number(r.ts) || 0 }; });
        out.util[k].balances = (u.balances || []).filter(function (r) { return validDate(r.date) && isFinite(Number(r.balance)); })
          .map(function (r) { return { id: String(r.id || uid()), date: r.date, balance: Number(r.balance), ts: Number(r.ts) || 0 }; });
      }
    });
    return out;
  }
  var _n = 0;
  function uid() { _n++; return 'i' + Date.now().toString(36) + _n.toString(36) + Math.floor(Math.random() * 1e4).toString(36); }

  /* sample data so people can try the app: ~5 months of believable readings ending today */
  function sampleData(today) {
    var st = emptyState(), t = dn(today), i;
    var specs = { elec: { start: 18420, perDay: 7.4, step: 30 }, water: { start: 912.3, perDay: 0.46, step: 30 }, gas: { start: 340.5, perDay: 0.62, step: 30 } };
    UTILS.forEach(function (k) {
      var s = specs[k], v = s.start, day = t - 150;
      for (i = 0; i <= 5; i++) {
        var wob = 1 + Math.sin(i * 1.7 + k.length) * 0.18;
        st.util[k].readings.push({ id: uid(), date: fromDn(day), value: Math.round(v * 10) / 10, reset: false, balance: null, note: i === 0 ? 'sample' : '', ts: i });
        v += s.perDay * wob * 30; day += 30;
      }
      st.util[k].readings[5].date = fromDn(t - 2);
    });
    st.util.elec.prepaid = true;
    st.util.elec.balances.push({ id: uid(), date: fromDn(t - 2), balance: 240, ts: 1 });
    return st;
  }

  return {
    dn: dn, fromDn: fromDn, ymOf: ymOf, validDate: validDate, monthBounds: monthBounds, addMonths: addMonths, daysInMonth: daysInMonth,
    defaultTariffs: defaultTariffs, UTILS: UTILS, calcBill: calcBill, tierProgress: tierProgress, intervals: intervals,
    monthUnits: monthUnits, recentRate: recentRate, lastReading: lastReading, sortReadings: sortReadings,
    monthSummary: monthSummary, monthSeries: monthSeries, costPerDay: costPerDay, prepaidStatus: prepaidStatus,
    makeIcs: makeIcs, validateReading: validateReading, readingsCsv: readingsCsv, emptyState: emptyState,
    sanitizeState: sanitizeState, sampleData: sampleData, uid: uid, r2: r2
  };
});
