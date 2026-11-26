(function () {
  'use strict';
  var C = window.Core, LS = '3addad:v1', S, $ = function (s, r) { return (r || document).querySelector(s); };
  var ICON = {
    elec: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h6l-1 8 9-12h-6z" fill="currentColor"/></svg>',
    water: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5C9 7 6 10.3 6 14a6 6 0 0 0 12 0c0-3.700-3-7-6-11.500z" fill="currentColor"/></svg>',
    gas: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 3.500-2 5-2 8 0 1 .5 2 1.500 2.500C11 11 12 9.500 14 8c2 2 4 4.500 4 7.500A6 6 0 0 1 6 15.500C6 11 10 9 12 2z" fill="currentColor"/></svg>',
    home: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z" fill="currentColor"/></svg>',
    log: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM8 8h8v2H8zm0 4h8v2H8z" fill="currentColor"/></svg>',
    card: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18v14H3zm0 4h18v3H3z" fill="currentColor"/></svg>',
    gear: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm9 5v-2l-2.200-.7a7 7 0 0 0-.7-1.700l1-2-1.400-1.400-2 1a7 7 0 0 0-1.700-.7L13 3h-2l-.7 2.200a7 7 0 0 0-1.700.7l-2-1L5.200 6.300l1 2a7 7 0 0 0-.7 1.700L3 11v2l2.200.7c.1.600.4 1.200.7 1.700l-1 2 1.400 1.400 2-1c.5.300 1.100.6 1.700.7L11 21h2l.7-2.200c.6-.1 1.200-.4 1.700-.7l2 1 1.400-1.400-1-2c.3-.5.600-1.100.7-1.700z" fill="currentColor"/></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7z" fill="currentColor"/></svg>'
  };
  var DIAL = '<svg viewBox="0 0 64 64" class="dial" aria-hidden="true"><circle cx="32" cy="32" r="29" fill="#14213d"/><circle cx="32" cy="32" r="25" fill="none" stroke="#f2e9d8" stroke-width="2" stroke-dasharray="1.500 5.300" stroke-dashoffset="0"/><path d="M12 38a20 20 0 0 1 40 0" fill="none" stroke="#f2a900" stroke-width="4" stroke-linecap="round" stroke-dasharray="18 60"/><path d="M32 36 43 20" stroke="#f2e9d8" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="36" r="4" fill="#e4572e"/></svg>';

  /* ---------- state ---------- */
  function load() {
    try { S = C.sanitizeState(JSON.parse(localStorage.getItem(LS))); } catch (e) { S = C.emptyState(); }
    if (!S.lang) S.lang = /^ar/i.test(navigator.language || '') ? 'ar' : 'en';
  }
  function save() { try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) { toast(t('storageFail')); } }
  function pad(n) { return String(n).padStart(2, '0'); }
  function today() {
    var q = new URLSearchParams(location.search).get('today');
    if (q && C.validDate(q)) return q;
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  /* ---------- i18n + formatting ---------- */
  function t(k, p) {
    var s = (I18N[S.lang] && I18N[S.lang][k]) || I18N.en[k] || k;
    if (p) for (var x in p) s = s.split('{' + x + '}').join(p[x]);
    return s;
  }
  function loc() { return S.lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB'; }
  function num(n, max) { return new Intl.NumberFormat(loc(), { maximumFractionDigits: max == null ? 2 : max }).format(n); }
  function money(n) { return new Intl.NumberFormat(loc(), { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(n); }
  function fmtDate(s) {
    var p = s.split('-').map(Number);
    return new Intl.DateTimeFormat(loc(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(p[0], p[1] - 1, p[2])));
  }
  function fmtMonth(ym) {
    var p = ym.split('-').map(Number);
    return new Intl.DateTimeFormat(loc(), { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(p[0], p[1] - 1, 1)));
  }
  function unitL(k) { return t('unit_' + S.tariffs[k].unit); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function applyLang() {
    document.documentElement.lang = S.lang;
    document.documentElement.dir = S.lang === 'ar' ? 'rtl' : 'ltr';
    document.title = t('appName') + ' - ' + t('tagline');
  }

  /* ---------- toast ---------- */
  var toastTimer;
  function toast(msg) {
    var el = $('#toast'); el.textContent = msg; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2600);
  }

  /* ---------- small view helpers ---------- */
  function odometer(value) {
    var s = Number(value).toFixed(1), parts = s.split('.'), ip = parts[0];
    while (ip.length < 5) ip = '0' + ip;
    var h = '<div class="odo" dir="ltr" role="img" aria-label="' + esc(num(value, 1)) + '">';
    ip.split('').forEach(function (d) { h += '<span class="dg">' + d + '</span>'; });
    h += '<span class="dg red">' + parts[1] + '</span></div>';
    return h;
  }
  function switcher() {
    var h = '<div class="utils" role="tablist">';
    C.UTILS.forEach(function (k) {
      var sum = C.monthSummary(S.util[k].readings, C.ymOf(today()), today(), S.tariffs[k]);
      var has = sum.hasData;
      h += '<button class="uc u-' + k + (S.ui.u === k ? ' on' : '') + '" role="tab" aria-selected="' + (S.ui.u === k) + '" data-act="util" data-k="' + k + '">' +
        '<span class="ico">' + ICON[k] + '</span><span class="nm">' + t(k) + '</span>' +
        '<span class="amt">' + (has ? money(sum.billProj.total) : '-') + '</span></button>';
    });
    return h + '</div>';
  }
  function ladderPos(tiers, units) {
    var lo = 0, i, hi, n = tiers.length;
    for (i = 0; i < n; i++) {
      hi = tiers[i].upTo == null ? null : tiers[i].upTo;
      if (hi == null) return Math.min((i + Math.min((units - lo) / Math.max(lo * 0.5, 1), 1)) / n, 1) * 100;
      if (units <= hi) return (i + (units - lo) / Math.max(hi - lo, 1e-9)) / n * 100;
      lo = hi;
    }
    return 100;
  }
  function ladderHtml(k, sum) {
    var tf = S.tariffs[k], tiers = tf.tiers, segs = '';
    tiers.forEach(function (x, i) {
      segs += '<i style="opacity:' + (0.28 + 0.72 * (i / Math.max(1, tiers.length - 1))).toFixed(2) + '" title="' + esc(num(x.price) + ' ' + t('egp')) + '"><b>' + num(x.price) + '<small>' + (x.upTo == null ? '+' : num(x.upTo, 0)) + '</small></b></i>';
    });
    var pn = ladderPos(tiers, sum.consumed), pp = ladderPos(tiers, sum.projected);
    var tp = C.tierProgress(tf, sum.projected), msg = '';
    if (tp) msg = tp.toNext == null ? t('topTier') : t('toNext', { n: num(tp.toNext, 1), u: unitL(k), p: num(tp.nextPrice) });
    return '<div class="ladder"><div class="bar">' + segs +
      '<span class="mk now" style="inset-inline-start:' + pn.toFixed(2) + '%"><em>' + t('markNow') + '</em></span>' +
      '<span class="mk proj" style="inset-inline-start:' + pp.toFixed(2) + '%"><em>' + t('markProj') + '</em></span></div>' +
      '<p class="muted small">' + t('inTier', { i: tp ? tp.index + 1 : 1, p: tp ? num(tp.price) : 0 }) + '. ' + msg + '</p></div>';
  }
  function breakdownHtml(k, bill) {
    var rows = '', tf = S.tariffs[k];
    bill.lines.forEach(function (l) {
      var label = l.flat ? t('rowFlat') : (tf.tiers[l.tier].upTo == null && l.tier > 0 ? t('rowAbove', { a: num(l.from, 1) }) : t('rowRange', { a: num(l.from, 1), b: num(l.to, 1) }));
      rows += '<tr><td>' + label + '<small>' + num(l.units, 1) + ' × ' + num(l.price) + '</small></td><td>' + money(l.cost) + '</td></tr>';
    });
    rows += '<tr class="sub"><td>' + t('energy') + '</td><td>' + money(bill.energy) + '</td></tr>';
    if (bill.fee) rows += '<tr><td>' + t('fee') + '</td><td>' + money(bill.fee) + '</td></tr>';
    if (bill.sewage) rows += '<tr><td>' + t('sewage') + '</td><td>' + money(bill.sewage) + '</td></tr>';
    rows += '<tr class="tot"><td>' + t('total') + '</td><td>' + money(bill.total) + ' <small>' + t('egp') + '</small></td></tr>';
    return '<table class="bill"><tbody>' + rows + '</tbody></table>';
  }
  function chartHtml(k) {
    var series = C.monthSeries(S.util[k].readings, S.tariffs[k], C.ymOf(today()), 6);
    var max = Math.max.apply(null, series.map(function (x) { return x.units; }).concat([1]));
    var h = '<div class="chart" role="img" aria-label="' + esc(t('chart')) + '">';
    series.forEach(function (x, i) {
      var cur = i === series.length - 1;
      h += '<div class="col' + (cur ? ' cur' : '') + '"><span class="v">' + (x.units ? num(x.units, 0) : '') + '</span>' +
        '<div class="b" style="height:' + Math.max(x.units / max * 100, x.units ? 4 : 0).toFixed(1) + '%"></div><span class="m">' + fmtMonth(x.ym) + '</span></div>';
    });
    return h + '</div>';
  }
  function prepaidBanners() {
    var h = '';
    C.UTILS.forEach(function (k) {
      if (!S.util[k].prepaid) return;
      var st = C.prepaidStatus(S.util[k], S.tariffs[k], today(), S.lead);
      if (!st.has || !st.due) return;
      var msg = st.balance <= 0 || st.daysLeft === 0 ? t('bannerEmpty', { u: t(k) }) : t('bannerLow', { u: t(k), n: st.daysLeft, d: fmtDate(st.runOut) });
      h += '<div class="alert u-' + k + '" role="alert"><span class="ico">' + ICON[k] + '</span><span>' + msg + '</span>' +
        '<button class="lnk" data-act="goPrepaid" data-k="' + k + '">' + t('topup') + '</button></div>';
    });
    return h;
  }
  function emptyHtml(k) {
    return '<section class="card empty"><div class="big-ico u-' + k + '">' + ICON[k] + '</div><h2>' + t('noReadings') + '</h2><p class="muted">' + t('emptyHint') + '</p>' +
      '<div class="row"><button class="btn primary" data-act="add">' + t('addFirst') + '</button>' +
      (hasAnyData() ? '' : '<button class="btn" data-act="sample">' + t('trySample') + '</button>') + '</div></section>';
  }
  function hasAnyData() { return C.UTILS.some(function (k) { return S.util[k].readings.length; }); }

  /* ---------- views ---------- */
  function homeView() {
    var k = S.ui.u, u = S.util[k], tf = S.tariffs[k], td = today(), h = '';
    var total = 0;
    C.UTILS.forEach(function (x) { total += C.monthSummary(S.util[x].readings, C.ymOf(td), td, S.tariffs[x]).billProj.total; });
    h += '<section class="total"><span>' + t('totalMonth') + '</span><strong>' + money(C.r2(total)) + ' <small>' + t('egp') + '</small></strong></section>';
    h += prepaidBanners() + switcher();
    var last = C.lastReading(u.readings);
    if (!last) return h + emptyHtml(k);
    var ago = C.dn(td) - C.dn(last.date);
    h += '<section class="card meter u-' + k + '"><div class="mhead"><span class="ico">' + ICON[k] + '</span><h2>' + t(k) + '</h2><span class="muted small">' + t('lastReading') + '</span></div>' +
      odometer(last.value) + '<p class="muted small">' + unitL(k) + ' · ' + fmtDate(last.date) + ' · ' + (ago <= 0 ? t('todayWord') : t('daysAgo', { n: ago })) + '</p>' +
      (ago > 35 ? '<p class="nudge">' + t('readNudge', { n: ago }) + '</p>' : '') + '</section>';
    var sum = C.monthSummary(u.readings, C.ymOf(td), td, tf);
    if (u.readings.length < 2) return h + '<section class="card"><p class="muted">' + t('needTwo') + '</p><button class="btn primary" data-act="add">' + t('addFirst') + '</button></section>';
    var delta = '';
    if (sum.prevUnits != null && sum.prevUnits > 0 && sum.projected > 0) {
      var pct = Math.round((sum.projected - sum.prevUnits) / sum.prevUnits * 100);
      delta = '<p class="delta ' + (pct > 3 ? 'up' : pct < -3 ? 'down' : '') + '">' + (pct > 3 ? '▲ ' + t('higher', { p: num(Math.abs(pct), 0) }) : pct < -3 ? '▼ ' + t('lower', { p: num(Math.abs(pct), 0) }) : t('sameAs')) +
        '<small>' + t('prevWas', { u: num(sum.prevUnits, 1), unit: unitL(k), b: money(sum.prevBill) }) + '</small></p>';
    }
    h += '<section class="card est u-' + k + '"><h3>' + t('thisMonth') + '</h3>' +
      '<div class="est-main"><span class="lbl">' + t('estBill') + '</span><strong class="big">' + money(sum.billProj.total) + ' <small>' + t('egp') + '</small></strong></div>' +
      '<div class="two"><div><span class="lbl">' + t('soFar') + '</span><b>' + num(sum.consumed, 1) + '</b> <small>' + unitL(k) + '</small></div>' +
      '<div><span class="lbl">' + t('projected') + '</span><b>' + num(sum.projected, 1) + '</b> <small>' + unitL(k) + '</small></div></div>' + delta +
      '<h3>' + t('ladder') + '</h3>' + ladderHtml(k, sum) + '</section>';
    h += '<section class="card"><h3>' + t('breakdown') + '</h3>' + breakdownHtml(k, sum.billProj) + '<p class="muted small">' + t('estimateNote') + ' ' + t('disclaimer') + '</p></section>';
    h += '<section class="card"><h3>' + t('chart') + ' <small class="muted">(' + unitL(k) + ')</small></h3>' + chartHtml(k) + '</section>';
    return h;
  }

  function logView() {
    var k = S.ui.u, u = S.util[k], h = switcher();
    if (!u.readings.length) return h + emptyHtml(k);
    var iv = C.intervals(u.readings), map = {};
    iv.forEach(function (x) { map[x.id] = x; });
    var rows = C.sortReadings(u.readings).reverse();
    h += '<section class="card"><div class="split"><h2>' + t('history') + '</h2><div class="row tight"><button class="btn sm" data-act="csv">' + t('exportCsv') + '</button><button class="btn sm" data-act="print">' + t('print') + '</button></div></div><ul class="list">';
    rows.forEach(function (r) {
      var x = map[r.id];
      h += '<li><div class="lh"><b dir="ltr">' + num(r.value, 2) + '</b> <small class="muted">' + unitL(k) + '</small>' + (r.reset ? ' <span class="chip">' + t('resetBadge') + '</span>' : '') +
        '<div class="muted small">' + fmtDate(r.date) + (r.note ? ' · ' + esc(r.note) : '') + (r.balance != null ? ' · ' + money(r.balance) + ' ' + t('egp') : '') + '</div></div>' +
        '<div class="used">' + (x && !x.reset ? '<b>+' + num(x.units, 1) + '</b><small class="muted">' + t('daysN', { n: x.days }) + '</small>' : '') + '</div>' +
        '<div class="acts"><button class="ib" data-act="edit" data-id="' + r.id + '" aria-label="' + t('edit') + '">✎</button><button class="ib" data-act="del" data-id="' + r.id + '" aria-label="' + t('del') + '">✕</button></div></li>';
    });
    return h + '</ul></section>';
  }

  function prepaidView() {
    var k = S.ui.u, u = S.util[k], tf = S.tariffs[k], td = today(), h = switcher();
    h += '<section class="card"><label class="sw"><input type="checkbox" id="prepaidToggle" ' + (u.prepaid ? 'checked' : '') + '><span class="knob"></span><span><b>' + t('prepaidMeter') + '</b><br><small class="muted">' + t('prepaidOffHint') + '</small></span></label></section>';
    if (!u.prepaid) return h;
    var st = C.prepaidStatus(u, tf, td, S.lead);
    h += '<section class="card u-' + k + ' pp">';
    if (!st.has) {
      h += '<p class="muted">' + t('noBalance') + '</p>';
    } else {
      var pct = st.daysLeft == null ? 100 : Math.min(100, st.daysLeft / Math.max(S.lead * 3, 15) * 100);
      h += '<span class="lbl">' + t('balanceNow') + '</span><strong class="big">' + money(st.balance) + ' <small>' + t('egp') + '</small></strong>';
      h += '<div class="gauge ' + (st.due ? 'low' : '') + '"><i style="width:' + pct.toFixed(0) + '%"></i></div>';
      if (st.daysLeft != null) {
        h += '<p class="pp-days"><b>' + t('daysLeft', { n: num(st.daysLeft, 0) }) + '</b><br><span class="muted">' + t('perDay', { v: money(st.costPerDay) }) + ' · ' + t('runOut', { d: fmtDate(st.runOut) }) + '</span></p>';
        h += '<p class="remind">' + (st.due ? '<b class="warn">' + t('dueNow') + '</b>' : t('remindOn', { d: fmtDate(st.remindOn) })) + '</p>';
      } else h += '<p class="muted">' + t('needReadingsPrepaid') + '</p>';
      h += '<p class="muted small">' + t('balanceAsOf', { b: money(st.balanceAt), d: fmtDate(st.asOf) }) + '</p>';
    }
    h += '<div class="row"><button class="btn primary" data-act="topup">' + t('topup') + '</button><button class="btn" data-act="setbal">' + t('setBalance') + '</button></div></section>';

    if (st.has && st.daysLeft != null) {
      var wa = 'https://wa.me/?text=' + encodeURIComponent(t('waText', { u: t(k), d: fmtDate(st.runOut) }));
      h += '<section class="card"><h3>' + t('reminders') + '</h3>' +
        '<label class="fld"><span>' + t('leadDays') + '</span><input type="number" id="lead" min="0" max="60" inputmode="numeric" value="' + S.lead + '"></label>' +
        '<div class="row"><button class="btn" data-act="ics">' + t('addCal') + '</button><a class="btn" href="' + wa + '" target="_blank" rel="noopener">' + t('shareWa') + '</a></div>' +
        '<div class="row"><button class="btn" data-act="notif">' + (S.notify && notifOk() ? t('notifOn') : t('enableNotif')) + '</button>' +
        (S.notify && notifOk() ? '<button class="btn" data-act="testnotif">' + t('testNotif') + '</button>' : '') + '</div>' +
        '<p class="muted small">' + t('notifNote') + '</p></section>';
    }
    var tops = u.topups.slice().sort(function (a, b) { return C.dn(b.date) - C.dn(a.date) || (b.ts || 0) - (a.ts || 0); });
    var bals = u.balances.slice().sort(function (a, b) { return C.dn(b.date) - C.dn(a.date); });
    h += '<section class="card"><h3>' + t('topups') + '</h3>' + (tops.length ? '<ul class="list">' + tops.map(function (x) {
      return '<li><div class="lh"><b>' + money(x.amount) + '</b> <small class="muted">' + t('egp') + '</small><div class="muted small">' + fmtDate(x.date) + '</div></div><div></div><div class="acts"><button class="ib" data-act="deltop" data-id="' + x.id + '" aria-label="' + t('del') + '">✕</button></div></li>';
    }).join('') + '</ul>' : '<p class="muted">' + t('noTopups') + '</p>');
    if (bals.length) h += '<h3>' + t('balancesLog') + '</h3><ul class="list">' + bals.map(function (x) {
      return '<li><div class="lh"><b>' + money(x.balance) + '</b> <small class="muted">' + t('egp') + '</small><div class="muted small">' + fmtDate(x.date) + '</div></div><div></div><div class="acts"><button class="ib" data-act="delbal" data-id="' + x.id + '" aria-label="' + t('del') + '">✕</button></div></li>';
    }).join('') + '</ul>';
    return h + '</section>';
  }

  function tariffEditor(k) {
    var tf = S.tariffs[k], h = '<div class="tbl">';
    h += '<div class="trow th"><span>' + t('tierUpTo', { u: unitL(k) }) + '</span><span>' + t('tierPrice') + '</span><span>' + t('tierFlat') + '</span><span></span></div>';
    tf.tiers.forEach(function (x, i) {
      var last = x.upTo == null;
      h += '<div class="trow"><input type="number" step="any" min="0" inputmode="decimal" data-tf="tier" data-i="' + i + '" data-f="upTo" value="' + (last ? '' : x.upTo) + '" ' + (last ? 'disabled placeholder="∞"' : '') + ' aria-label="' + t('tierUpTo', { u: unitL(k) }) + '">' +
        '<input type="number" step="any" min="0" inputmode="decimal" data-tf="tier" data-i="' + i + '" data-f="price" value="' + x.price + '" aria-label="' + t('tierPrice') + '">' +
        '<input type="checkbox" data-tf="tier" data-i="' + i + '" data-f="flat" ' + (x.flat ? 'checked' : '') + ' aria-label="' + t('tierFlat') + '">' +
        (!last && tf.tiers.length > 2 ? '<button class="ib" data-act="rmtier" data-i="' + i + '" aria-label="' + t('rmTier') + '">✕</button>' : '<span></span>') + '</div>';
    });
    h += '</div><button class="btn sm" data-act="addtier">' + t('addTier') + '</button>';
    if (tf.fees.length || k === 'elec') {
      h += '<h3>' + t('feesTitle') + '</h3><div class="tbl"><div class="trow th two"><span>' + t('tierUpTo', { u: unitL(k) }) + '</span><span>' + t('feeAmount') + '</span><span></span></div>';
      tf.fees.forEach(function (x, i) {
        var last = x.upTo == null;
        h += '<div class="trow two"><input type="number" step="any" min="0" inputmode="decimal" data-tf="fee" data-i="' + i + '" data-f="upTo" value="' + (last ? '' : x.upTo) + '" ' + (last ? 'disabled placeholder="∞"' : '') + '>' +
          '<input type="number" step="any" min="0" inputmode="decimal" data-tf="fee" data-i="' + i + '" data-f="fee" value="' + x.fee + '">' +
          (!last ? '<button class="ib" data-act="rmfee" data-i="' + i + '" aria-label="' + t('rmTier') + '">✕</button>' : '<span></span>') + '</div>';
      });
      h += '</div><button class="btn sm" data-act="addfee">' + t('addFee') + '</button>';
    }
    h += '<label class="fld"><span>' + t('sewagePct') + '</span><input type="number" step="any" min="0" max="500" inputmode="decimal" data-tf="sew" value="' + tf.sewagePct + '"></label>';
    return h;
  }
  function settingsView() {
    var k = S.ui.u;
    return switcher() +
      '<section class="card"><h3>' + t('language') + '</h3><div class="seg"><button data-act="lang" data-l="ar" class="' + (S.lang === 'ar' ? 'on' : '') + '">العربية</button><button data-act="lang" data-l="en" class="' + (S.lang === 'en' ? 'on' : '') + '">English</button></div></section>' +
      '<section class="card"><h3>' + t('tariffs') + ' · ' + t(k) + '</h3><p class="muted small">' + t('tariffNote') + '</p>' + tariffEditor(k) +
      '<div class="row"><button class="btn" data-act="resettariff">' + t('resetTariffs') + '</button></div></section>' +
      '<section class="card"><h3>' + t('backup') + '</h3><p class="muted small">' + t('privacy') + '</p><div class="row"><button class="btn" data-act="exportjson">' + t('exportJson') + '</button>' +
      '<label class="btn file">' + t('importJson') + '<input type="file" id="importFile" accept="application/json,.json" hidden></label></div>' +
      '<div class="row"><button class="btn danger" data-act="wipe">' + t('wipe') + '</button></div></section>' +
      '<p class="muted small center">' + t('disclaimer') + '</p>';
  }

  /* ---------- render ---------- */
  function render() {
    var y = window.scrollY, v = S.ui.view, html;
    applyLang();
    html = v === 'log' ? logView() : v === 'prepaid' ? prepaidView() : v === 'settings' ? settingsView() : homeView();
    $('#app').innerHTML = html;
    $('#brandName').textContent = t('appName');
    $('#brandTag').textContent = t('tagline');
    $('#langBtn').textContent = t('langBtn');
    var items = [['home', 'nav_home'], ['log', 'nav_log'], ['prepaid', 'nav_prepaid'], ['settings', 'nav_settings']];
    items.forEach(function (x) {
      var b = $('[data-nav="' + x[0] + '"]'); b.querySelector('span').textContent = t(x[1]);
      b.classList.toggle('on', v === x[0]); b.setAttribute('aria-current', v === x[0] ? 'page' : 'false');
    });
    $('#fabLabel').textContent = t('nav_add');
    document.body.dataset.u = S.ui.u;
    window.scrollTo(0, y);
  }

  /* ---------- dialogs ---------- */
  function openDlg(html) {
    var d = $('#dlg'); d.innerHTML = html;
    if (!d.open) d.showModal();
    var f = d.querySelector('input:not([type=hidden]):not([type=checkbox]),select');
    if (f) f.focus();
  }
  function closeDlg() { var d = $('#dlg'); if (d.open) d.close(); }
  function readingForm(r) {
    var k = S.ui.u, u = S.util[k], edit = !!r;
    r = r || { date: today(), value: '', reset: false, balance: '', note: '' };
    var sel = '<label class="fld"><span>' + t('meter') + '</span><select name="util">' + C.UTILS.map(function (x) { return '<option value="' + x + '"' + (x === k ? ' selected' : '') + (edit && x !== k ? ' disabled' : '') + '>' + t(x) + '</option>'; }).join('') + '</select></label>';
    var h = '<form method="dialog" id="rform" data-id="' + (edit ? r.id : '') + '" novalidate><h2>' + (edit ? t('editReading') : t('addReading')) + '</h2>' + sel +
      '<label class="fld"><span>' + t('date') + '</span><input type="date" name="date" value="' + r.date + '" required></label>' +
      '<label class="fld"><span>' + t('value') + '</span><input type="number" name="value" step="any" min="0" inputmode="decimal" value="' + (r.value === '' ? '' : r.value) + '" required></label>' +
      '<label class="chk"><input type="checkbox" name="reset" ' + (r.reset ? 'checked' : '') + '><span><b>' + t('reset') + '</b><br><small class="muted">' + t('resetHint') + '</small></span></label>' +
      '<label class="fld" id="balFld"' + (u.prepaid ? '' : ' hidden') + '><span>' + t('balanceF') + '</span><input type="number" name="balance" step="any" min="0" inputmode="decimal" value="' + (r.balance == null ? '' : r.balance) + '"></label>' +
      '<label class="fld"><span>' + t('note') + '</span><input type="text" name="note" maxlength="120" value="' + esc(r.note || '') + '"></label>' +
      '<p class="err" id="ferr" role="alert"></p><div class="row end"><button type="button" class="btn" data-act="closeDlg">' + t('cancel') + '</button><button class="btn primary" type="submit">' + t('save') + '</button></div></form>';
    openDlg(h);
  }
  function moneyForm(kind) {
    var isTop = kind === 'topup';
    openDlg('<form method="dialog" id="mform" data-kind="' + kind + '" novalidate><h2>' + (isTop ? t('topup') : t('setBalance')) + ' · ' + t(S.ui.u) + '</h2>' +
      '<label class="fld"><span>' + t('date') + '</span><input type="date" name="date" value="' + today() + '" required></label>' +
      '<label class="fld"><span>' + (isTop ? t('amount') : t('balanceLabel')) + '</span><input type="number" name="amount" step="any" min="0" inputmode="decimal" required></label>' +
      '<p class="err" id="ferr" role="alert"></p><div class="row end"><button type="button" class="btn" data-act="closeDlg">' + t('cancel') + '</button><button class="btn primary" type="submit">' + t('save') + '</button></div></form>');
  }

  /* ---------- actions ---------- */
  function download(name, mime, text) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }
  function notifOk() { return 'Notification' in window && Notification.permission === 'granted'; }
  function checkReminders(force) {
    if (!S.notify || !notifOk()) return;
    C.UTILS.forEach(function (k) {
      if (!S.util[k].prepaid) return;
      var st = C.prepaidStatus(S.util[k], S.tariffs[k], today(), S.lead);
      if (!st.has || !st.due || st.daysLeft == null) return;
      if (S.lastNotified[k] === today() && !force) return;
      try { new Notification(t('notifTitle', { u: t(k) }), { body: t('notifBody', { n: st.daysLeft, d: fmtDate(st.runOut) }) }); } catch (e) { /* ignore */ }
      S.lastNotified[k] = today(); save();
    });
  }
  function setView(v) { S.ui.view = v; save(); render(); window.scrollTo(0, 0); }

  function onClick(e) {
    var el = e.target.closest('[data-act],[data-nav]'); if (!el) return;
    if (el.dataset.nav) return setView(el.dataset.nav);
    var a = el.dataset.act, k = S.ui.u, u = S.util[k], id = el.dataset.id;
    switch (a) {
      case 'util': S.ui.u = el.dataset.k; save(); render(); break;
      case 'add': readingForm(); break;
      case 'edit': readingForm(u.readings.filter(function (r) { return r.id === id; })[0]); break;
      case 'del': if (confirm(t('confirmDel'))) { u.readings = u.readings.filter(function (r) { return r.id !== id; }); save(); render(); toast(t('deleted')); } break;
      case 'closeDlg': closeDlg(); break;
      case 'lang': S.lang = el.dataset.l; save(); render(); break;
      case 'csv': download('3addad-' + k + '.csv', 'text/csv;charset=utf-8', '\ufeff' + C.readingsCsv(u.readings)); break;
      case 'print': window.print(); break;
      case 'sample':
        var sd = C.sampleData(today()); sd.lang = S.lang; sd.ui = S.ui; S = C.sanitizeState(sd); S.lang = sd.lang; save(); render(); toast(t('sampleLoaded')); break;
      case 'goPrepaid': S.ui.u = el.dataset.k; setView('prepaid'); break;
      case 'topup': moneyForm('topup'); break;
      case 'setbal': moneyForm('bal'); break;
      case 'deltop': u.topups = u.topups.filter(function (r) { return r.id !== id; }); save(); render(); toast(t('deleted')); break;
      case 'delbal': u.balances = u.balances.filter(function (r) { return r.id !== id; }); save(); render(); toast(t('deleted')); break;
      case 'ics':
        var st = C.prepaidStatus(u, S.tariffs[k], today(), S.lead);
        if (st.has && st.remindOn) {
          var when = C.dn(st.remindOn) < C.dn(today()) ? today() : st.remindOn;
          download('3addad-' + k + '-reminder.ics', 'text/calendar;charset=utf-8', C.makeIcs(t('reminderTitle', { u: t(k) }), t('reminderDesc', { d: fmtDate(st.runOut) }), when, k + '-' + st.runOut));
        } break;
      case 'notif':
        if (!('Notification' in window)) return toast(t('notifUnsupported'));
        Notification.requestPermission().then(function (p) {
          if (p === 'granted') { S.notify = true; save(); render(); checkReminders(false); } else toast(t('notifDenied'));
        }); break;
      case 'testnotif': try { new Notification(t('notifTitle', { u: t(k) }), { body: t('notifBody', { n: '…', d: '' }) }); } catch (x) { /* ignore */ } break;
      case 'addtier': var tt = S.tariffs[k].tiers, pv = tt[tt.length - 2]; tt.splice(tt.length - 1, 0, { upTo: pv ? pv.upTo + 10 : 10, price: tt[tt.length - 1].price }); save(); render(); break;
      case 'rmtier': S.tariffs[k].tiers.splice(Number(el.dataset.i), 1); save(); render(); break;
      case 'addfee': var ff = S.tariffs[k].fees, pf = ff[ff.length - 2]; ff.splice(Math.max(ff.length - 1, 0), 0, { upTo: pf ? pf.upTo + 10 : 10, fee: 0 }); if (ff[ff.length - 1].upTo != null) ff.push({ upTo: null, fee: 0 }); save(); render(); break;
      case 'rmfee': S.tariffs[k].fees.splice(Number(el.dataset.i), 1); save(); render(); break;
      case 'resettariff': S.tariffs[k] = C.defaultTariffs()[k]; save(); render(); toast(t('tariffReset')); break;
      case 'exportjson': download('3addad-backup-' + today() + '.json', 'application/json', JSON.stringify(S, null, 2)); break;
      case 'wipe': if (confirm(t('wipeConfirm'))) { var lg = S.lang, ui = S.ui; S = C.emptyState(); S.lang = lg; S.ui = ui; save(); render(); toast(t('wiped')); } break;
    }
  }

  function onSubmit(e) {
    var f = e.target, err = $('#ferr'), d = new FormData(f);
    e.preventDefault();
    if (f.id === 'rform') {
      var k = d.get('util'), id = f.dataset.id, u = S.util[k];
      var r = { date: d.get('date'), value: d.get('value'), reset: d.get('reset') === 'on', balance: u.prepaid ? d.get('balance') : '', note: String(d.get('note') || '').trim() };
      var bad = C.validateReading(u.readings, r, id || null);
      if (bad) { err.textContent = t('err_' + bad); return; }
      var rec = { id: id || C.uid(), date: r.date, value: Number(r.value), reset: r.reset, balance: r.balance === '' ? null : Number(r.balance), note: r.note, ts: Date.now() };
      if (id) u.readings = u.readings.map(function (x) { return x.id === id ? rec : x; }); else u.readings.push(rec);
      S.ui.u = k; save(); closeDlg(); render(); toast(t('saved'));
    } else if (f.id === 'mform') {
      var kk = S.ui.u, v = Number(d.get('amount'));
      if (!C.validDate(d.get('date'))) { err.textContent = t('err_badDate'); return; }
      if (d.get('amount') === '' || !isFinite(v) || v < 0) { err.textContent = t('err_badValue'); return; }
      if (f.dataset.kind === 'topup') S.util[kk].topups.push({ id: C.uid(), date: d.get('date'), amount: v, ts: Date.now() });
      else S.util[kk].balances.push({ id: C.uid(), date: d.get('date'), balance: v, ts: Date.now() });
      save(); closeDlg(); render(); toast(t('saved'));
    }
  }

  function onChange(e) {
    var el = e.target, k = S.ui.u;
    if (el.id === 'prepaidToggle') { S.util[k].prepaid = el.checked; save(); render(); return; }
    if (el.id === 'lead') { var n = Math.round(Number(el.value)); if (isFinite(n) && n >= 0 && n <= 60) { S.lead = n; save(); render(); } return; }
    if (el.id === 'importFile') {
      var file = el.files[0]; if (!file) return;
      var rd = new FileReader();
      rd.onload = function () {
        try { var o = JSON.parse(rd.result); if (!o || typeof o !== 'object' || !o.util) throw 0; var lg = S.lang; S = C.sanitizeState(o); S.lang = S.lang || lg; save(); render(); toast(t('imported')); }
        catch (x) { toast(t('importBad')); }
      };
      rd.readAsText(file); return;
    }
    if (el.dataset.tf) {
      var tf = S.tariffs[k], kind = el.dataset.tf, i = Number(el.dataset.i), f = el.dataset.f, val;
      if (kind === 'sew') { val = Number(el.value); if (!isFinite(val) || val < 0) { toast(t('err_tariff')); return render(); } tf.sewagePct = val; save(); return render(); }
      var arr = kind === 'tier' ? tf.tiers : tf.fees;
      if (f === 'flat') { arr[i].flat = el.checked; save(); return render(); }
      val = Number(el.value);
      if (el.value === '' || !isFinite(val) || val < 0) { toast(t('err_tariff')); return render(); }
      var old = arr[i][f]; arr[i][f] = val;
      if (f === 'upTo') {
        var okAsc = arr.every(function (x, j) { return j === 0 || x.upTo == null || arr[j - 1].upTo == null || x.upTo > arr[j - 1].upTo; }) && arr[0].upTo > 0;
        if (!okAsc) { arr[i][f] = old; toast(t('err_tariff')); return render(); }
      }
      save(); render();
    }
  }

  function boot() {
    load(); applyLang();
    $('#brandLogo').innerHTML = DIAL;
    $('#fabIcon').innerHTML = ICON.plus;
    [['home', 'home'], ['log', 'log'], ['prepaid', 'card'], ['settings', 'gear']].forEach(function (x) { $('[data-nav="' + x[0] + '"]').insertAdjacentHTML('afterbegin', ICON[x[1]]); });
    document.addEventListener('click', onClick);
    document.addEventListener('submit', onSubmit);
    document.addEventListener('change', onChange);
    $('#langBtn').addEventListener('click', function () { S.lang = S.lang === 'ar' ? 'en' : 'ar'; save(); render(); });
    $('#fab').addEventListener('click', function () { readingForm(); });
    $('#dlg').addEventListener('click', function (e) { if (e.target === this) closeDlg(); });
    $('#dlg').addEventListener('change', function (e) {
      if (e.target.name === 'util') { var b = $('#balFld'); if (b) b.hidden = !S.util[e.target.value].prepaid; }
    });
    render(); checkReminders(false);
    setInterval(function () { checkReminders(false); }, 600000);
    window.__app = { state: function () { return S; } };
  }
  boot();
})();
