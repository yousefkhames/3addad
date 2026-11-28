<p align="center"><img src="assets/logo.svg" width="96" alt="3addad logo"></p>

<h1 align="center">3addad · عدّاد</h1>

<p align="center"><b>Log your electricity, water and gas readings. Know the bill before it arrives.</b><br>
سجّل قراءات الكهرباء والمياه والغاز، واعرف فاتورتك قبل ما توصل.</p>

<p align="center"><a href="https://yousefkhames.github.io/3addad/"><b>Open the live demo →</b></a><br>
<sub>https://yousefkhames.github.io/3addad/</sub></p>

<p align="center">
<img src="docs/01-home-elec.png" width="210" alt="Home: odometer, estimated bill">
<img src="docs/01b-ladder.png" width="210" alt="Price ladder and bill breakdown">
<img src="docs/04-prepaid.png" width="210" alt="Prepaid card balance and reminder">
</p>

## Screenshots

Captured from the live site (https://yousefkhames.github.io/3addad/).

<p>
  <img src="docs/screenshots/live-desktop.png" alt="3addad desktop view" width="640">
  <img src="docs/screenshots/live-mobile.png" alt="3addad mobile view" width="200">
</p>

## The pitch

Egyptian electricity, water and gas bills are tiered: the more you use, the higher the price per unit. Most people only learn the number when the bill (or the prepaid card) runs out. 3addad is a pocket meter log. Type the reading from your meter once in a while and it shows:

- what you used so far this month and where you will land by month end,
- the estimated bill, line by line, using editable Egyptian tariff tiers,
- how many units are left before the price jumps to the next tier,
- for prepaid card meters: your estimated balance, how many days it lasts, and a reminder before it runs out.

Arabic (Egyptian) and English, with full RTL. Mobile first. No account, no server, free.

## Features

- **Three meters in one place**: electricity (kWh), water (m³), gas (m³). Each has its own log, tiers and bill.
- **Odometer view** of the last reading, with a nudge when it is time to read the meter again.
- **Bill estimate** with tier breakdown, monthly customer-service fee (electricity), optional sewage percentage, and a comparison with last month.
- **Price ladder**: see which tier you are in, where you will end the month, and the units left before the next price.
- **Fair monthly split**: usage between two readings is spread over the days it covers, so a reading on the 17th does not distort two months.
- **Meter replaced or reset?** Mark the reading as "new meter" and it becomes a fresh baseline. A lower reading without that mark is rejected.
- **Prepaid card meters**: record top-ups and the balance shown on the meter. The app estimates daily cost from your recent use, days left and the run-out date.
- **Reminders**: in-app banner, browser notification while the page is open, a calendar file (`.ics`, with an alarm) for a reminder that works when the app is closed, and a WhatsApp share link.
- **Editable tariffs**: tiers, prices, flat-rate tiers, service-fee bands and sewage percent. Restore defaults any time.
- **Your data**: CSV export of the log, JSON backup and restore, print view, erase all.
- 6-month usage chart, 6-digit odometer, light print stylesheet, keyboard-friendly dialogs.

## Default tariffs

Residential defaults, editable in Settings (list last updated August 2025):

| | Tiers (price per unit) |
|---|---|
| Electricity | 0-50 kWh 0.68 · 51-100 0.78 · 101-200 0.95 · 201-350 1.55 · 351-650 1.95 · 651-1000 2.10 · 1000+ 2.23 EGP, plus a service fee of 1 to 40 EGP by band. Above 650 kWh all units are priced at the tier rate. |
| Water | 0-10 m³ 0.65 · 11-20 1.60 · 21-30 2.25 · 31-40 2.75 · 41+ 3.15 EGP |
| Gas | 0-30 m³ 4 · 31-60 5 · 60+ 7 EGP |

## Tech

Plain HTML, CSS and JavaScript. No framework, no build step, no dependencies. `localStorage` for data. The logic lives in `js/core.js` (pure functions, shared by the app and the tests).

```
index.html
css/style.css
js/core.js     tariffs, bills, month split, prepaid estimate, ics, validation
js/i18n.js     Arabic and English strings
js/app.js      views and events
tests/core.test.js   17 unit tests (node:test)
tests/e2e.js         44 checks in real headless Chrome, over the DevTools protocol
```

Run it: open `index.html` through any static server, for example `python3 -m http.server`.

Tests: `npm test` for the unit tests. `npm run test:e2e` starts a local server and drives Chrome (needs Google Chrome and Node 22). Set `BASE=https://yousefkhames.github.io/3addad/` to run the click-through against the live site. The `?today=YYYY-MM-DD` URL parameter pins the date, which the tests and demos use.

## Honest limits

- **Estimates, not your bill.** Tariffs change, and providers have their own rules (rounding, arrears, taxes, solar credits, commercial rates). Check the numbers in Settings against your own bill.
- **Defaults come from public news reports, not an official API.** Verify them before relying on them.
- **Data stays in one browser.** There is no sync between your phone and your laptop. Clearing browser data erases it. Use the JSON backup.
- **Browser notifications only fire while the page is open.** A static page cannot wake your phone. For a reminder that works when the app is closed, add the `.ics` file to your calendar.
- **The prepaid balance is a projection** from your recent usage. Type the real balance from the meter now and then to keep it accurate.
- GitHub Pages is a demo host. For daily use, install nothing: just bookmark it, or host the files anywhere.
- One meter per utility, one household, residential tariffs only.

## License

MIT, see [LICENSE](LICENSE).


## Demo / portfolio project

Static GitHub Pages site. Data stays in your browser. Sample data is fictional and results are not professional, legal, medical or financial advice.

By Yousef Khames · من تطوير يوسف خميس
