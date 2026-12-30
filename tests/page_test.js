/* Runs the page in a headless browser and checks what it does. Usage: NODE_PATH=$(npm root -g) node tests/page_test.js */
const { chromium } = require("playwright"), fs = require("fs"), path = require("path"), http = require("http");
const ROOT = path.join(__dirname, "..", "app/src/main/assets/"), SAMPLE = fs.readFileSync(path.join(__dirname, "sample.js"), "utf8");
const TYPE = { html: "text/html", js: "text/javascript", css: "text/css", woff2: "font/woff2" };
let bad = 0;
const is = (what, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log((ok ? "ok    " : "FAIL  ") + what + (ok ? "" : "\n        got  " + JSON.stringify(got) + "\n        want " + JSON.stringify(want))); };
(async () => {
  const srv = http.createServer((q, r) => { const f = ROOT + q.url.split(/[?#]/)[0].slice(1); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": TYPE[f.split(".").pop()] || "text/plain" }); r.end(fs.readFileSync(f)); }).listen(8124);
  const b = await chromium.launch(fs.existsSync("/usr/bin/google-chrome") ? { executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] } : {});
  const open = async (o = {}) => { const c = await b.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: "Africa/Gaborone", ...o }), p = await c.newPage(); p.errs = []; p.on("pageerror", (e) => p.errs.push(e.message)); if (o.at !== null) await p.clock.install({ time: new Date(o.at || "2026-12-30T10:02:00+02:00") }); await p.goto("http://localhost:8124/index.html"); return p; };
  const toast = (p) => p.$eval("#toast span", (e) => e.textContent);

  // first run
  let p = await open();
  await p.fill("#h-why", "Family"); await p.fill("#h-bed", "22:00"); await p.fill("#h-up", "05:30"); await p.fill("#h-cur", "P"); await p.fill("#h-cc", "267");
  await p.click(".hello .pri");
  is("first run plans sleep today and every day", await p.evaluate(() => [today, addDays(today, 5)].map((k) => dayOf(k).map((x) => x.name + " " + hm(x.start) + " " + x.mins))), [["Sleep 22:00 450"], ["Sleep 22:00 450"]]);
  await p.reload();
  is("it is still there after closing", await p.evaluate(() => [S.meta.ready, prefs().why, S.bed]), [true, "Family", 1320]);

  // the typing line
  p = await open();
  await p.evaluate(SAMPLE + ";S=sample();saveNow();draw()");
  const L = {
    "past paper 16:30-17:15": "Past paper, 45m at 16:30", "gym every mon and wed 17:00": "Gym, 1h at 17:00, every Mon, Wed. Family and friends is there, so it goes in the next free gap", "every weekday revision 6-7am": "Revision, 1h at 06:00, every weekday. Reflection is there, so it goes in the next free gap",
    "tomorrow call the bank 10:00": "Call the bank, 1h at 10:00, tomorrow. Classes is there, so it goes in the next free gap", "friday deep clean 14:00 to 15:30": "Deep clean, 1h 30m at 14:00, Fri 1 Jan 2027", "walk 30m": "Walk, 30m, next free gap",
    "meeting 9 to 5pm on 5 jan": "Meeting, 8h at 09:00, Tue 5 Jan 2027. Classes is there, so it goes in the next free gap", "spent P45.50 lunch": "Spent P45.50, Food, lunch", "bought airtime 20": "Spent P20, Data and airtime, airtime", "saved 350 emergency fund": "Saved P350, emergency fund", "earned 500 tutoring": "Money in P500, tutoring",
    "exam databases 14 feb": "Exam databases, Sun 14 Feb 2027, in 46 days", "deadline: project report on friday": "Project report, Fri 1 Jan 2027, in 2 days", "submit assignment 2 by tomorrow": "Submit assignment 2, Thu 31 Dec, tomorrow", "Neo owes me 200 for lunch": "Neo owes you P200, lunch", "I owe Thabo 50 by friday": "You owe Thabo P50, due Fri 1 Jan 2027",
    "neo paid me 100": "Neo paid you P100, P100 left", "paid papa 350": "You paid Papa P350, settled", "bill rent 1800 on the 1st": "Bill: Rent, P1,800, every month from Fri 1 Jan 2027", "bill dstv 300 25": "Bill: Dstv, P300, every month from Mon 25 Jan 2027", "bill licence 400 yearly 3 march": "Bill: Licence, P400, every year from Wed 3 Mar 2027", "bill water 90": "Add when Water is due, such as: on the 25th",
    "called Papa about the borehole": "Talked with Papa: the borehole", "did reading": "Tick off Read 20 pages", "note: slept well": "Add to today's journal", "read 20 pages 8pm": "Read 20 pages, 1h at 20:00. Read is there, so it goes in the next free gap", "lunch with 2 friends at 13:00": "Lunch with 2 friends, 1h at 13:00. Focused work is there, so it goes in the next free gap", "at 9": "Add a name for it", "": null,
  };
  for (const t in L) is("“" + t + "”", await p.evaluate((t) => parseLine(t)?.say ?? null, t), L[t]);
  const type = async (t) => { await p.fill("#q", t); await p.press("#q", "Enter"); return toast(p); };
  is("add an owed amount", await type("Neo owes me 80 for data"), "Neo owes you P80.");
  is("part pay it, oldest due first", [await type("neo paid me 150"), await p.evaluate(() => owedWith("Neo"))], ["P50 left between you and Neo.", 130]);

  // repeating blocks and the week
  await type("gym every mon and wed 17:00");
  is("a repeat keeps its time when today is busy", await p.evaluate(() => [blocks(), dayOf("2027-01-06")].map((d) => d.filter((x) => x.name === "Gym").map((x) => hm(x.start)))), [["16:30"], ["17:45"]]);
  await p.evaluate(() => A.undo());
  await type("football every fri and sat 16:30 to 17:15");
  is("a repeat fills the right days only", await p.evaluate(() => Array.from({ length: 8 }, (_, i) => addDays(today, i)).filter((k) => dayOf(k).some((x) => x.name === "Football"))), ["2027-01-01", "2027-01-02"]);
  await p.evaluate(() => { U.vd = "2027-01-02"; const x = findB(dayOf(U.vd).find((y) => y.name === "Football").id); A.rm(x.id); });
  is("and only once each", await p.evaluate(() => dayOf("2027-01-01").filter((x) => x.name === "Football").length), 1);
  is("removing one day keeps the others", await p.evaluate(() => ["2027-01-01", "2027-01-02", "2027-01-08", "2027-01-09"].map((k) => dayOf(k).some((x) => x.name === "Football"))), [true, false, true, true]);
  await p.evaluate(() => { U.vd = "2027-01-01"; const id = dayOf(U.vd).find((y) => y.name === "Football").id; setBlock(id, 1080, 60); A.repall(id); });
  is("a new time can be used every week", await p.evaluate(() => dayOf("2027-01-08").filter((x) => x.name === "Football").map((x) => hm(x.start) + " " + x.mins)), ["18:00 60"]);
  await p.evaluate(() => { const id = dayOf(U.vd).find((y) => y.name === "Football").id; A.repstop(id); });
  is("stopping a repeat keeps this one", await p.evaluate(() => ["2027-01-01", "2027-01-08", "2027-01-09"].map((k) => dayOf(k).some((x) => x.name === "Football"))), [true, false, false]);
  await p.evaluate(() => A.undo());
  is("undo brings the repeat back", await p.evaluate(() => dayOf("2027-01-08").some((x) => x.name === "Football")), true);
  await p.evaluate(() => A.vd(today));
  await p.evaluate(() => { const id = blocks().find((x) => x.name === "Read").id; A.late(id); });
  is("running late pushes what follows", await p.evaluate(() => ordered().slice(-4).map((x) => x.name + " " + hm(x.start) + " " + x.mins)), ["Read 19:45 60", "Free time 20:45 75", "Plan tomorrow 22:00 15", "Sleep 22:30 450"]);
  const f = await p.locator(".bk", { hasText: "Lunch" }).boundingBox();
  await p.mouse.move(f.x + 60, f.y + 20); await p.mouse.down(); await p.mouse.move(f.x + 60, f.y + 36, { steps: 5 }); await p.mouse.up();
  is("drag a block", await toast(p), "Lunch: 12:15 to 13:00.");

  // goals, bills
  is("goal time counts linked blocks, done and planned", await p.evaluate(() => goalTime(S.targets.g0)), { past: 270, ahead: 45 });
  await type("databases past paper 31 dec 16:30 to 17:15");
  is("a block naming the goal links itself", await p.evaluate(() => goalTime(S.targets.g0).ahead), 90);
  await p.evaluate(() => A.pay("b0"));
  is("paying a bill logs it and moves the date", await p.evaluate(() => [S.bills.b0.due, month().spend]), ["2027-01-31", 3145]);
  is("month ends are kept", await p.evaluate(() => { const o = []; let x = { due: "2027-01-31", dom: 31, rep: "monthly" }; for (let i = 0; i < 3; i++) o.push((x = { ...x, due: nextDue(x) }).due); return o; }), ["2027-02-28", "2027-03-31", "2027-04-30"]);

  // reminders
  const r = await p.evaluate(() => reminders());
  is("reminders are in order and in the future", [r.every((x, i) => !i || r[i - 1].at <= x.at), r.every((x) => x.at > "2026-12-30T10:02")], [true, true]);
  is("next block reminder is 5 minutes early", r[0], { at: "2026-12-30T12:10", ch: "blocks", tag: "block", title: "Lunch", text: "Starts at 12:15, 45m.", go: "day" });
  is("a deadline reminds at 3 days, 1 day and on the day", r.filter((x) => x.tag === "g-g1").map((x) => x.at + " " + x.text), ["2027-01-01T09:00 Tomorrow.", "2027-01-02T09:00 Today. Good luck."]);
  is("two weeks fit comfortably", r.length > 40 && r.length < 300, true);

  // saving, damage and backups
  await p.evaluate(() => saveNow());
  const back = await p.evaluate(() => { const t = JSON.stringify({ app: "day1page", files: split(S) }), r = readBackup(t); return JSON.stringify(split(r)) === JSON.stringify(split(tidy(JSON.parse(JSON.stringify(S))))); });
  is("a backup restores to exactly the same data", back, true);
  is("nonsense isn't accepted as a backup", await p.evaluate(() => [readBackup("hello"), readBackup("{}"), readBackup('{"app":"other"}')]), [null, null, null]);
  is("a harmful backup is cleaned", await p.evaluate(() => { const s = readBackup(JSON.stringify({ app: "day1page", files: { main: { habits: { 'x"onclick=1': { name: "a" }, ok: { name: "<b>" } }, tasks: { a: { name: "x", cat: "zzz", mins: "9e9x" } }, set: { theme: { own: { l: ["red;}", 1, 2] } } } }, "vision-1": { src: "javascript:1" }, "days-2026-12": { "2026-12-30": [{ id: '"><img>', start: 1 }, { id: "fine", start: "60", mins: null, cat: "x" }] } } })); return [Object.keys(s.habits), s.tasks.a.cat, s.tasks.a.mins, s.set.theme.own, Object.keys(s.vision), s.days["2026-12-30"].map((x) => x.id + x.mins + x.cat)]; }), [["ok"], "work", 60, null, [], ["fine30work"]]);
  is("the older Day 1 app's backup opens", await p.evaluate(() => { const s = readBackup(JSON.stringify({ app: "day1", v: 3, habits: { a: { id: "a", name: "Run", order: 1 } }, bed: 1320, meta: { start: 2025, prefs: { why: "w" } } })); return [s.habits.a.name, s.bed, s.meta.prefs.why, s.meta.ready]; }), ["Run", 1320, "w", true]);
  await p.evaluate(() => localStorage.setItem("day1page:journal-2026", "{broken"));
  await p.reload();
  is("a damaged file doesn't stop the app, and is put aside", await p.evaluate(() => [S.meta.ready, damaged, JSON.parse(localStorage["day1page:bad-journal-2026"])]), [true, ["journal-2026"], "{broken"]);
  if (p.errs.length) { bad++; console.log("FAIL  page errors", p.errs); }

  // midnight
  p = await open({ at: "2026-12-30T23:58:00+02:00" });
  await p.evaluate(SAMPLE + ";S=sample();saveNow();draw()");
  await p.clock.runFor(4 * 60000);
  is("the page turns over at midnight, into the repeats", await p.evaluate(() => [today, U.vd, $("app").querySelector("h1").textContent, blocks().map((x) => x.name)]), ["2026-12-31", "2026-12-31", "31", ["Classes", "Sleep"]]);

  // colours
  p = await open();
  await p.evaluate(SAMPLE + ";S=sample();saveNow();draw()");
  is("every colour set is readable, light and dark", await p.evaluate(() => { const low = []; const v = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(); for (const s in LOOKS) for (const m of ["light", "dark"]) for (const h in PENS) { Object.assign(theme(), { set: s, mode: m, hl: h }); applyTheme(); const c = [["--ink", "--bg"], ["--pen", "--bg"], ["--red", "--bg"], ["--pri-ink", "--pri"], ["--toast-ink", "--toast"], ...Object.keys(CATS).map((k) => ["--hp", "--" + k])]; for (const [a, b] of c) if (contrast(v(a), v(b)) < 4.4) low.push([s, m, h, a, b, contrast(v(a), v(b)).toFixed(1)].join(" ")); } return low; }), []);
  is("the default is the original look", await p.evaluate(() => { S.set.theme = { ...THEME, mode: "light" }; applyTheme(); const v = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(); return ["--bg", "--ink", "--pen", "--rule", "--pf", "--hf"].map(v); }), ["#ffffff", "#b3123f", "#1737b0", "#f0b6c6", '"Archivo Narrow", "Arial Narrow", sans-serif', '"Kalam", cursive']);
  is("unreadable colours of your own are corrected", await p.evaluate(() => { theme().mode = "light"; setOwn(1, "#ffee88"); applyTheme(); return contrast(getComputedStyle(document.documentElement).getPropertyValue("--ink").trim(), "#ffffff") >= 4.5; }), true);

  // every button on every screen, on a phone and a computer; nothing may break or run off the side
  for (const [w, h, z] of [[390, 844, 100], [340, 640, 100], [390, 844, 125], [1280, 900, 100], [820, 1100, 112]]) {
    p = await open({ viewport: { width: w, height: h } });
    await p.evaluate(SAMPLE + `;S=sample();S.set.theme.size=${z};saveNow();applyTheme();draw()`);
    const wide = [];
    let n = 0;
    for (const v of ["day", "goal", "hab", "trn", "ppl", "mny", "jrn", "jny", "settings"]) {
      await p.evaluate((v) => (v === "settings" ? go(v) : go("page", v)), v);
      await p.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
      const o = await p.evaluate(() => [document.documentElement.scrollWidth > innerWidth, [...document.querySelectorAll("#app *")].filter((e) => e.getBoundingClientRect().right > innerWidth + 1.5 && e.getClientRects().length).slice(0, 2).map((e) => e.tagName + "." + e.className)]);
      if (o[0] || o[1].length) wide.push(v, ...o[1]);
      for (const d of await p.evaluate(() => [...new Set([...document.querySelectorAll("[data-do]")].filter((e) => e.getClientRects().length).map((e) => e.dataset.do))])) { if (/^(vadd|share|restorefile|asknotify)/.test(d)) continue; n++; await p.evaluate(([d, v]) => { document.querySelector(`[data-do="${CSS.escape(d)}"]`)?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); if (v === "settings" ? U.view !== v : U.view !== "page" || U.tab !== groupOf(v)) v === "settings" ? go(v) : go("page", v); }, [d, v]); }
    }
    is(`${w}px at ${z}% text: ${n} buttons, no errors, nothing off the side`, [p.errs, wide], [[], []]);
  }
  await b.close(); srv.close();
  console.log(bad ? "\n" + bad + " FAILED" : "\nall passed");
  process.exit(bad ? 1 : 0);
})();
