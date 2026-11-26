/* Real-browser click-through (headless Chrome over CDP). Usage: BASE=https://.../ node tests/e2e.js [shotsDir] */
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
let BASE = process.env.BASE;
let server;
if (!BASE) {
  const http = require('http'); const root = path.join(__dirname, '..');
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };
  server = http.createServer((req, res) => { let f = path.join(root, decodeURIComponent(req.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); res.end(); } else { res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); res.end(d); } }); }).listen(0);
  BASE = 'http://127.0.0.1:' + server.address().port + '/';
}
var SHOTS = process.argv[2] || path.join(os.tmpdir(), 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const PORT = 9300 + Math.floor(Math.random() * 500);
let id = 0, ws; const pending = new Map(); const errors = []; let passed = 0; const fails = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));
function send(method, params = {}) { return new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); }); }
async function ev(expr) { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails)); return r.result.value; }
function ok(c, name) { if (c) { passed++; console.log('  ok  ' + name); } else { fails.push(name); console.log('  FAIL ' + name); } }
const q = s => JSON.stringify(s);
const text = s => ev(`(document.querySelector(${q(s)})||{}).innerText||''`);
const click = async s => { const r = await ev(`(()=>{const e=document.querySelector(${q(s)});if(!e)return false;e.click();return true})()`); if (!r) throw new Error('no element ' + s); await sleep(120); };
async function type(s, v) { await ev(`(()=>{const e=document.querySelector(${q(s)});e.focus();e.select&&e.select();})()`); await send('Input.insertText', { text: String(v) }); await ev(`document.querySelector(${q(s)}).dispatchEvent(new Event('change',{bubbles:true}))`); await sleep(80); }
async function shot(name) { await sleep(2900); const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(SHOTS, name + '.png'), Buffer.from(r.data, 'base64')); }
async function go(url) { await send('Page.navigate', { url }); await sleep(700); }

(async () => {
  const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--remote-debugging-port=' + PORT, '--user-data-dir=' + fs.mkdtempSync(path.join(os.tmpdir(), 'cr-')), 'about:blank'], { stdio: 'ignore' });
  try {
    let list; for (let i = 0; i < 40; i++) { try { list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); if (list.length) break; } catch (e) {} await sleep(250); }
    const page = list.find(x => x.type === 'page'); ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise(r => ws.onopen = r);
    ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { const p = pending.get(d.id); pending.delete(d.id); d.error ? p.rej(new Error(d.error.message)) : p.res(d.result); } else if (d.method === 'Runtime.exceptionThrown') errors.push(JSON.stringify(d.params.exceptionDetails.exception && d.params.exceptionDetails.exception.description)); else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push('console.error ' + JSON.stringify(d.params.args.map(a => a.value))); };
    await send('Runtime.enable'); await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await send('Emulation.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (Linux; Android 13; SM-A356) AppleWebKit/537.36 Chrome/157 Mobile Safari/537.36', acceptLanguage: 'ar-EG,ar' });
    const T = '?today=2026-11-26';
    await go(BASE + T);
    await ev('localStorage.clear()'); await go(BASE + T);

    console.log('first load, empty state');
    ok(await ev('document.documentElement.dir') === 'rtl', 'Arabic RTL by default for ar locale');
    ok((await text('#app')).includes('لسه مفيش قراءات'), 'empty state shown (Arabic)');
    ok(await ev(`document.documentElement.scrollWidth <= window.innerWidth`), 'no horizontal overflow on 390px');
    await shot('00-empty');

    console.log('sample data');
    await click('[data-act=sample]');
    ok(await ev(`document.querySelectorAll('.odo .dg').length`) === 6, 'odometer shows 6 digit tiles');
    const total = await text('.total strong'); ok(/[1-9]/.test(total), 'month total is non-zero: ' + total.trim());
    ok(await ev(`!!document.querySelector('.ladder .bar .mk.proj')`), 'tier ladder with projected marker');
    ok(await ev(`document.querySelectorAll('.chart .col').length`) === 6, '6-month chart');
    ok(await ev(`document.querySelectorAll('.bill tr').length`) >= 4, 'bill breakdown rows');
    await shot('01-home-elec');
    await ev('window.scrollTo(0,520)'); await shot('01b-ladder'); await ev('window.scrollTo(0,0)');
    await click('[data-k=water]'); ok((await text('.meter')).includes('مياه'), 'switched to water');
    await shot('02-home-water');
    await click('[data-k=gas]'); ok((await text('.meter')).includes('غاز'), 'switched to gas');
    await click('[data-k=elec]');

    console.log('add a reading');
    const before = await text('.odo');
    await click('#fab');
    ok(await ev(`document.getElementById('dlg').open`), 'dialog opens');
    await type('input[name=value]', '1');
    await click('#rform button[type=submit]');
    ok((await text('#ferr')).length > 0 && await ev(`document.getElementById('dlg').open`), 'lower reading rejected with message');
    const last = await ev(`__app.state().util.elec.readings.map(r=>r.value).sort((a,b)=>b-a)[0]`);
    await type('input[name=value]', String(Math.round(last + 120)));
    await type('input[name=date]', '2026-11-26').catch(() => {});
    await ev(`(()=>{const e=document.querySelector('input[name=date]');e.value='2026-11-26';})()`);
    await click('#rform button[type=submit]');
    ok(!(await ev(`document.getElementById('dlg').open`)), 'dialog closes on save');
    ok((await text('.odo')) !== before, 'odometer updated to the new reading');
    ok(await ev(`__app.state().util.elec.readings.length`) === 7, 'reading stored (7 total)');
    ok(await ev(`JSON.parse(localStorage.getItem('3addad:v1')).util.elec.readings.length`) === 7, 'persisted to localStorage');

    console.log('log: edit and delete');
    await click('[data-nav=log]'); ok(await ev(`document.querySelectorAll('.list li').length`) === 7, '7 rows in log');
    await shot('03-log');
    await click('[data-act=edit]'); await type('input[name=note]', 'after AC repair'); await click('#rform button[type=submit]');
    ok((await text('.list')).includes('after AC repair'), 'edit saves note');
    await ev('window.confirm=()=>true'); await click('[data-act=del]');
    ok(await ev(`document.querySelectorAll('.list li').length`) === 6, 'delete removes a row');

    console.log('prepaid');
    await click('[data-nav=prepaid]'); ok(await ev(`document.getElementById('prepaidToggle').checked`), 'electricity prepaid on (sample)');
    ok(/\d/.test(await text('.pp .big')), 'estimated balance shown');
    ok((await text('.pp-days')).length > 5, 'days left shown');
    await click('[data-act=topup]'); await type('input[name=amount]', '500'); await click('#mform button[type=submit]');
    ok(await ev(`__app.state().util.elec.topups.length`) === 1, 'top-up saved');
    await shot('04-prepaid');
    await type('#lead', '9'); ok(await ev(`__app.state().lead`) === 9, 'reminder lead days saved');
    ok((await text('.remind')).length > 3, 'reminder date line shown');
    await ev(`window.__dl=null;const o=URL.createObjectURL;URL.createObjectURL=b=>{window.__dl=b;return o(b)}`);
    await click('[data-act=ics]'); await sleep(200);
    ok(await ev(`window.__dl&&window.__dl.type.startsWith('text/calendar')`), 'calendar reminder (.ics) is generated');
    const icsText = await ev(`window.__dl.text()`); ok(/BEGIN:VEVENT/.test(icsText) && /VALARM/.test(icsText), '.ics has event and alarm');
    await click('[data-k=water]'); ok(!(await ev(`document.getElementById('prepaidToggle').checked`)), 'water not prepaid by default');
    await click('#prepaidToggle'); ok(await ev(`__app.state().util.water.prepaid`), 'toggle prepaid for water');
    await click('[data-k=elec]');
    // low balance banner
    await ev(`(()=>{const s=__app.state();s.util.elec.balances=[{id:'x',date:'2026-11-26',balance:20,ts:1}];s.util.elec.topups=[];localStorage.setItem('3addad:v1',JSON.stringify(s));})()`);
    await go(BASE + T); await click('[data-nav=home]');
    ok(await ev(`!!document.querySelector('.alert')`), 'low-balance banner on home');
    await shot('05-low-balance');

    console.log('settings and tariffs');
    await click('[data-nav=settings]');
    const priceSel = 'input[data-tf=tier][data-i="0"][data-f=price]';
    const billBefore = await ev(`(()=>{const C=Core,s=__app.state();return C.monthSummary(s.util.elec.readings,'2026-11','2026-11-26',s.tariffs.elec).billProj.total})()`);
    await type(priceSel, '1'); await sleep(100);
    const billAfter = await ev(`(()=>{const C=Core,s=__app.state();return C.monthSummary(s.util.elec.readings,'2026-11','2026-11-26',s.tariffs.elec).billProj.total})()`);
    ok(billAfter > billBefore, `editing tier 1 price changes the bill (${billBefore} -> ${billAfter})`);
    await type('input[data-tf=tier][data-i="1"][data-f=upTo]', '30'); await sleep(100);
    ok(await ev(`__app.state().tariffs.elec.tiers[1].upTo`) === 100, 'non-ascending limit is rejected');
    await click('[data-act=addtier]'); ok(await ev(`__app.state().tariffs.elec.tiers.length`) === 8, 'add tier');
    await click('[data-act=rmtier]'); ok(await ev(`__app.state().tariffs.elec.tiers.length`) === 7, 'remove tier');
    await click('[data-act=resettariff]'); ok(await ev(`__app.state().tariffs.elec.tiers[0].price`) === 0.68, 'defaults restored');
    await shot('06-settings');
    await ev(`window.__dl=null;const o2=URL.createObjectURL;URL.createObjectURL=b=>{window.__dl=b;return o2(b)}`); await click('[data-act=exportjson]'); await sleep(200);
    ok(await ev(`!!window.__dl && window.__dl.type==='application/json'`), 'JSON backup is generated');
    const backup = await ev(`window.__dl.text()`);
    await ev('window.confirm=()=>true'); await click('[data-act=wipe]'); ok(await ev(`__app.state().util.elec.readings.length`) === 0, 'wipe clears data');
    // restore through the real file input path
    await ev(`(()=>{const dt=new DataTransfer();dt.items.add(new File([${q(backup)}],'b.json',{type:'application/json'}));const i=document.getElementById('importFile');i.files=dt.files;i.dispatchEvent(new Event('change',{bubbles:true}));})()`);
    await sleep(300); ok(await ev(`__app.state().util.gas.readings.length`) > 0, 'backup restored from file');

    console.log('language and LTR');
    await click('[data-nav=settings]'); await click('[data-act=lang][data-l=en]');
    ok(await ev('document.documentElement.dir') === 'ltr' && await ev('document.documentElement.lang') === 'en', 'English switches to LTR');
    await click('[data-nav=home]'); ok((await text('.total')).includes('Estimated bills'), 'English text rendered');
    await shot('07-home-en');
    await go(BASE + T); ok(await ev('document.documentElement.lang') === 'en', 'language persists after reload');
    await ev(`document.getElementById('langBtn').click()`); await sleep(100);
    ok(await ev('document.documentElement.dir') === 'rtl', 'header toggle returns to RTL');
    await ev(`(()=>{const s=__app.state();s.util.elec.readings=[];s.util.water.readings=[];s.util.gas.readings=[];localStorage.setItem('3addad:v1',JSON.stringify(s))})()`);
    await go(BASE + T);
    console.log('xss check');
    await click('[data-act=add]'); await type('input[name=value]', '10'); await type('input[name=note]', '<img src=x onerror=window.__x=1>');
    await click('#rform button[type=submit]'); await click('[data-nav=log]');
    ok(await ev(`window.__x`) === undefined && await ev(`document.querySelectorAll('.list img').length`) === 0, 'notes are escaped (no HTML injection)');
    ok(errors.length === 0, 'no console errors / exceptions' + (errors.length ? ': ' + errors.join(' | ') : ''));
  } catch (e) { fails.push('crash: ' + e.message); console.log('CRASH', e.message); }
  chrome.kill(); if (server) server.close();
  console.log(`\n${passed} passed, ${fails.length} failed`); if (fails.length) console.log(fails.join('\n'));
  process.exit(fails.length ? 1 : 0);
})();
