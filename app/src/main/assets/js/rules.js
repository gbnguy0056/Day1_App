/* Everything the page works out from the data. Nothing here changes it. */
const prefs = () => S.meta.prefs;
const cur = () => prefs().cur || "";
const money = (n) => (n < 0 ? "−" : "") + cur() + (Math.round(Math.abs(n) * 100) / 100).toLocaleString("en-GB", { minimumFractionDigits: Math.abs(n) % 1 > 0.004 ? 2 : 0, maximumFractionDigits: 2 });
const phaseOf = (k) => { const p = prefs(); return +k.slice(0, 4) <= p.until ? { name: p.now, side: "B", min: p.nowMin } : { name: p.later, side: "P", min: p.laterMin }; };

// ---- days and repeating blocks ----
const cross = (a, l, b, m) => [-1440, 0, 1440].some((s) => a < b + s + m && b + s < a + l);
const clash = (list, start, len, skip) => list.filter((b) => b.id !== skip && cross(start, len, b.start, b.mins));
/** The first free start for a block of this length, from the wanted time onwards. */
const slotIn = (list, start, len) => { if (len <= 1440) for (let i = 0; i < 96; i++) { const t = mod(Math.round(start / 15) * 15 + i * 15); if (!clash(list, t, len).length) return t; } return null; };
/** A day nobody has touched yet, filled from the repeating blocks. */
function projected(k) {
  const out = [];
  Object.values(S.repeats).filter((r) => r.days.includes(dow(k)) && r.from <= k).sort((a, b) => a.start - b.start).forEach((r) => {
    const start = slotIn(out, r.start, r.mins); // two repeats at the same time: the later one takes the next gap
    if (start != null) out.push({ id: r.id + "-" + k, rep: r.id, task: r.task, name: r.name, cat: r.cat, side: r.side, goal: r.goal, start, mins: r.mins });
  });
  return out;
}
const dayOf = (k) => S.days[k] || (k >= today ? projected(k) : []);
/** The same day, now stored, so it can be changed. */
const own = (k) => S.days[k] || (S.days[k] = dayOf(k));
const blocks = () => dayOf(U.vd);
const used = () => blocks().reduce((s, b) => s + b.mins, 0);
const fits = (start, len, skip) => len <= 1440 && !clash(blocks(), start, len, skip).length;
const sideOf = (b) => b.side ?? DEF_SIDE[b.cat] ?? "";
const split2 = (list) => { let b = 0, p = 0; list.forEach((x) => { const s = sideOf(x); if (s === "B") b += x.mins; else if (s === "P") p += x.mins; }); return { b, p, share: b + p ? Math.round((b / (b + p)) * 100) : null }; };
const onTarget = (sh, k) => { if (sh == null) return false; const f = phaseOf(k); return f.side === "B" ? sh >= f.min : 100 - sh >= f.min; };
const totals = (list) => { const t = {}; for (const k in CATS) t[k] = 0; list.forEach((b) => (t[b.cat] += b.mins)); return t; };
function advice() {
  const t = totals(blocks()), heavy = [], missing = [];
  if (t.sleep < 420) heavy.push(t.sleep ? "Only " + dur(t.sleep) + " of sleep. Most adults need at least 7 hours." : "No sleep planned yet.");
  if (t.deep > 240) heavy.push(dur(t.deep) + " of focused work is more than most people can do well. Try 4 hours.");
  if (t.deep + t.work > WORK_MAX) heavy.push(dur(t.deep + t.work) + " of work in one day. Leave some for tomorrow.");
  if (t.body > 150) heavy.push(dur(t.body) + " of training. Plan an easier day after it.");
  if (blocks().length > 2) {
    if (t.care < 90) heavy.push("Little time for meals and getting ready.");
    if (t.rest < 45) missing.push("rest");
    if (t.body < 20) missing.push("movement");
    if (t.people < 20) missing.push("people");
  }
  return { heavy, missing, load: Math.round(((t.deep + t.work) / WORK_MAX) * 100), free: 1440 - used(), t };
}
const dayStart = () => { const s = blocks().filter((b) => b.cat === "sleep").sort((a, b) => b.mins - a.mins)[0]; return s ? mod(s.start + s.mins) : mod(S.bed + 450); };
const rel = (m) => mod(m - dayStart());
const ordered = () => blocks().slice().sort((a, b) => rel(a.start) - rel(b.start));
function timeline() {
  const out = [], s = dayStart();
  let t = 0;
  ordered().forEach((b) => { const r = rel(b.start); if (r > t) out.push({ gap: true, start: mod(s + t), mins: r - t }); out.push(b); t = r + b.mins; });
  if (t < 1440) out.push({ gap: true, start: mod(s + t), mins: 1440 - t });
  return out;
}
/** What is on right now, always for today whatever day is showing. */
function current() {
  const v = U.vd;
  U.vd = today;
  const n = rel(nowMin()), tl = timeline(), i = Math.max(0, tl.findIndex((b) => n >= rel(b.start) && n < rel(b.start) + b.mins)), b = tl[i];
  const r = { b, next: tl.slice(i + 1).find((x) => !x.gap), left: rel(b.start) + b.mins - n };
  U.vd = v;
  return r;
}

// ---- goals and deadlines ----
const goalList = () => Object.values(S.targets).sort((a, b) => !!a.done - !!b.done || a.date.localeCompare(b.date));
function goalTime(g) {
  let past = 0, ahead = 0;
  for (const k in S.days) if (k < today) S.days[k].forEach((b) => { if (b.goal === g.id) past += b.mins; });
  const n = nowMin();
  dayOf(today).forEach((b) => { if (b.goal === g.id) { if (b.start + b.mins <= n) past += b.mins; else ahead += b.mins; } });
  for (let k = addDays(today, 1), i = 0; k <= g.date && i < 120; k = addDays(k, 1), i++) dayOf(k).forEach((b) => { if (b.goal === g.id) ahead += b.mins; });
  return { past, ahead };
}
const words = (s) => String(s || "").toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) || [];
const PLAIN = new Set(["exam", "test", "assignment", "project", "deadline", "due", "submit", "the", "for", "and", "work", "study", "past", "paper", "my", "to", "of"]);
/** The open goal whose own words appear in a block's name, if there is one. */
const goalFor = (name) => { const w = new Set(words(name)); return goalList().find((g) => { const own_ = words(g.name).filter((x) => !PLAIN.has(x)); return !g.done && g.date >= U.vd && own_.length && own_.every((x) => w.has(x)); })?.id; };
const daysTo = (k) => { const n = daysBetween(today, k); return n < 0 ? plural(-n, "day") + " ago" : n === 0 ? "today" : n === 1 ? "tomorrow" : "in " + n + " days"; };

// ---- habits, streaks and the nightly log ----
function runs(test, keys) {
  let best = 0, run = 0, prev = null;
  keys.sort().forEach((k) => { run = prev && addDays(prev, 1) === k ? run + 1 : 1; best = Math.max(best, run); prev = k; });
  let c = 0, k = test(today) ? today : addDays(today, -1);
  while (test(k)) { c++; k = addDays(k, -1); }
  return { cur: c, best: Math.max(best, c) };
}
const byOrder = (o) => Object.values(o).sort((a, b) => (a.order || 0) - (b.order || 0));
const habitList = () => byOrder(S.habits);
const isDone = (k, id) => !!S.checks[k]?.done?.[id];
const habitRun = (id) => runs((k) => isDone(k, id), Object.keys(S.checks).filter((k) => isDone(k, id)));
const wentWell = (k) => !!S.log[k] && S.log[k].lived !== "no";
const nightRun = () => runs(wentWell, Object.keys(S.log).filter(wentWell));

// ---- money, bills and owed ----
function sums(prefix) {
  const t = { spend: 0, save: 0, invest: 0, income: 0, byCat: {} };
  Object.values(S.entries).forEach((e) => { if (!e.date.startsWith(prefix)) return; t[e.type] += e.amt; if (e.type === "spend") t.byCat[e.cat] = (t.byCat[e.cat] || 0) + e.amt; });
  return t;
}
const catList = () => byOrder(S.cats);
const month = () => { const m = sums(today.slice(0, 7)); m.budget = catList().reduce((a, c) => a + c.limit, 0); m.left = m.income - m.save - m.invest - m.spend; return m; };
const monthEntries = () => Object.values(S.entries).filter((e) => e.date.startsWith(today.slice(0, 7))).sort((a, b) => (b.date + b.at).localeCompare(a.date + a.at));
const entryName = (e) => (e.type === "spend" ? S.cats[e.cat]?.name || "Other" : TYPES[e.type]);
const yearMonths = () => MON.map((n, i) => { const now = today.slice(0, 7), k = today.slice(0, 4) + "-" + pad(i + 1), t = sums(k), g = S.goals, a = g.save > 0 && t.save >= g.save, b = g.invest > 0 && t.invest >= g.invest; return { n, st: a && b ? "both" : a || b ? "one" : k < now ? "none" : k === now ? "now" : "later" }; });
const MONTH_STATE = { both: "both goals met", one: "one goal met", none: "neither goal met", now: "in progress", later: "to come" };
const billList = () => Object.values(S.bills).filter((b) => !b.done).sort((a, b) => a.due.localeCompare(b.due));
/** The next due date after k, keeping the bill's own day of the month (the 31st becomes the last day of shorter months). */
function nextDue(b) {
  if (b.rep === "weekly") return addDays(b.due, 7);
  let [y, m] = b.due.split("-").map(Number);
  if (b.rep === "yearly") y++; else if (++m > 12) { m = 1; y++; }
  return y + "-" + pad(m) + "-" + pad(Math.min(b.dom, new Date(y, m, 0).getDate()));
}
/** Bills still to pay by the end of this month, counting each week of a weekly bill. */
function billsLeft() {
  const end = today.slice(0, 7) + "-31";
  return billList().reduce((s, b) => { let n = 0, d = b.due, x = b; while (d <= end && n < 6) { n++; if (b.rep === "once") break; d = nextDue(x); x = { ...x, due: d }; } return s + n * b.amt; }, 0);
}
const owedLeft = (o) => Math.max(0, o.amt - o.pays.reduce((s, p) => s + p.amt, 0));
const owedList = () => Object.values(S.owed).filter((o) => owedLeft(o) > 0.004).sort((a, b) => (a.due || "9").localeCompare(b.due || "9") || a.date.localeCompare(b.date));
const owedWith = (name) => owedList().filter((o) => o.who.toLowerCase() === name.toLowerCase()).reduce((s, o) => s + (o.dir === "in" ? 1 : -1) * owedLeft(o), 0);

// ---- training ----
const trainLevel = () => 1 + Math.floor(Object.values(S.train).filter((t) => t.complete).length / 5);
const target = (e) => { let v = e.base + e.inc * (trainLevel() - 1); v = e.unit === "km" ? Math.round(v * 4) / 4 : Math.round(v); return e.max ? Math.min(e.max, v) : v; };
const planOf = (k) => PLAN[S.train[k]?.plan ?? dow(k)];
const trainRun = () => { let n = 0, k = S.train[today]?.complete ? today : addDays(today, -1); while (S.train[k]?.complete) { n++; k = addDays(k, -1); } return n; };
function session() {
  const p = planOf(today), r = S.train[today] || { done: {} };
  const list = p.ex.map((e) => ({ ...e, did: Math.min(e.sets, r.done[e.k] || 0), label: (e.sets > 1 ? e.sets + " × " : "") + target(e) + " " + e.unit, timed: e.unit !== "reps", time: r.time?.[e.k] }));
  return { p, r, ex: list, all: list.reduce((a, e) => a + e.sets, 0), got: list.reduce((a, e) => a + e.did, 0) };
}
function strengths() {
  const t = { str: 0, end: 0, core: 0 }, lv = (n) => 1 + Math.floor(Math.sqrt(n / 3));
  Object.values(S.train).forEach((x) => planOf(x.date).ex.forEach((e) => (t[e.st] += x.done[e.k] || 0)));
  return "Strength " + lv(t.str) + ", endurance " + lv(t.end) + ", core " + lv(t.core);
}

// ---- people and journal ----
const everyN = (n) => (EVERY.find((x) => x[0] === n) || [0, "every " + n + " days"])[1];
const talkDate = (p) => addDays(p.last || p.added || today, p.every);
const talkIn = (p) => daysBetween(today, talkDate(p));
const talkText = (n) => (n < 0 ? plural(-n, "day") + " late" : n === 0 ? "Talk today" : "In " + plural(n, "day"));
const peopleList = () => Object.values(S.people).sort((a, b) => talkIn(a) - talkIn(b));
const phoneNo = (p) => { const raw = String(p.phone || ""), d = raw.replace(/\D/g, ""), c = String(prefs().cc || "").replace(/\D/g, ""); return !d ? "" : raw.trim().startsWith("+") || !c || (d.startsWith(c) && d.length > 8) ? d : c + d.replace(/^0+/, ""); };
const promptOf = (k) => PROMPTS[Math.abs(daysBetween("2026-01-01", k)) % PROMPTS.length];
const wordCount = (t) => (String(t || "").match(/\S+/g) || []).length;
const sameDayBefore = (k) => Object.keys(S.journal).filter((x) => x.slice(5) === k.slice(5) && x < k).sort().reverse();
const journalFind = () => Object.keys(S.journal).filter((k) => !U.q || S.journal[k].text.toLowerCase().includes(U.q.toLowerCase())).sort().reverse();

// ---- journey and level ----
function weekReview() {
  const ks = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)).filter((k) => S.days[k]?.length), n = ks.length || 1;
  return Object.keys(CATS).map((c) => ({ n: CATS[c].n, avg: Math.round(ks.reduce((a, k) => a + totals(S.days[k])[c], 0) / n), base: CATS[c].base }));
}
const DAY_STATE = { later: "", none: "not logged", missed: "not to plan", hit: "to plan and on target", below: "logged, below target" };
const logYear = (y) => MON.map((n, m) => ({ n, days: Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, d) => { const k = y + "-" + pad(m + 1) + "-" + pad(d + 1), e = S.log[k]; return { k, st: k > today ? "later" : !e ? "none" : e.lived === "no" ? "missed" : onTarget(e.share, k) ? "hit" : "below" }; }) }));
const chapter = () => { const p = prefs(), y0 = S.meta.start, n = Math.max(1, p.until - y0 + 1); return { p, n, i: +today.slice(0, 4) - y0 }; };
const xpAt = (l) => 50 * l * (l - 1);
function level() {
  const p = { habits: 0, training: 0, journal: 0, nights: 0, money: 0, people: 0, goals: 0 }, months = {};
  for (const k in S.checks) p.habits += Object.keys(S.checks[k].done).length * 10;
  for (const k in S.train) { for (const e in S.train[k].done) p.training += 2 * S.train[k].done[e]; if (S.train[k].complete) p.training += 30; }
  for (const k in S.journal) if (S.journal[k].text.trim().length >= 20) p.journal += 15;
  for (const k in S.log) p.nights += { yes: 20, mostly: 10, no: 0 }[S.log[k].lived];
  Object.values(S.entries).forEach((e) => { const m = months[e.date.slice(0, 7)] || (months[e.date.slice(0, 7)] = { save: 0, invest: 0 }); if (e.type in m) m[e.type] += e.amt; });
  for (const k in months) for (const g of ["save", "invest"]) if (S.goals[g] > 0 && months[k][g] >= S.goals[g]) p.money += 100;
  Object.values(S.people).forEach((x) => (p.people += x.log.length * 10));
  Object.values(S.targets).forEach((x) => { if (x.done) p.goals += 50; });
  const xp = Object.values(p).reduce((a, b) => a + b, 0), L = Math.floor((1 + Math.sqrt(1 + 0.08 * xp)) / 2);
  return { L, title: TITLES.filter((t) => L >= t[0]).pop()[1], got: xp - xpAt(L), need: xpAt(L + 1) - xpAt(L), parts: p };
}

// ---- reminders: the next two weeks, worked out here and rung by the phone ----
function reminders() {
  const r = S.set.remind, out = [], hide = (id) => PHONE?.hasPin() && S.set.lock.includes(id), on = (id) => !S.set.off.includes(id), now = keyOf(new Date()) + "T" + hm(nowMin());
  const add = (k, t, ch, tag, title, text, go) => { const a = k + "T" + t; if (a > now) out.push({ at: a, ch, tag, title, text, go }); };
  const late = (k) => (k >= today ? k : today);
  for (let i = 0; i < 14; i++) {
    const k = addDays(today, i), list = dayOf(k);
    if (r.blocks) list.forEach((b) => { const m = b.start - r.lead, d = m < 0 ? addDays(k, -1) : k; add(d, hm(m), "blocks", "block", b.name, (r.lead ? "Starts at " + hm(b.start) : "Starts now") + ", " + dur(b.mins) + ".", "day"); });
    if (r.habits && on("hab")) { const open = habitList().filter((h) => !isDone(k, h.id)); if (open.length) add(k, r.habitsAt, "daily", "habits", i === 0 && open.length < 3 ? open.map((h) => h.name).join(" and ") : plural(open.length, "habit") + " still open", "Tick them off to keep your streaks.", "hab"); }
    if (r.log && !S.log[k]) add(k, r.logAt, "daily", "log", "Did the day go to plan?", "Log today, then plan tomorrow.", "day");
    if (i === 13) add(k, "18:00", "daily", "soon", "Open Day 1", "Your reminders run out after today. Opening the app sets the next two weeks.", "day");
  }
  if (r.people && on("ppl")) peopleList().forEach((p) => add(late(talkDate(p)), r.dueAt, "due", "p-" + p.id, hide("ppl") ? "Someone to talk to" : "Talk to " + p.name, hide("ppl") ? "Open Day 1 to see who." : "It's time to catch up, " + everyN(p.every) + ".", "ppl"));
  if (r.bills && on("bil")) billList().forEach((b) => { const t = hide("bil") ? "A bill is due" : b.name + ", " + money(b.amt); add(addDays(b.due, -1), r.dueAt, "due", "b-" + b.id, t, "Due tomorrow.", "bil"); add(late(b.due), r.dueAt, "due", "b-" + b.id, t, b.due < today ? "This is overdue." : "Due today.", "bil"); });
  if (r.bills && on("owe")) owedList().filter((o) => o.due).forEach((o) => add(late(o.due), r.dueAt, "due", "o-" + o.id, hide("owe") ? "Money owed is due" : o.dir === "in" ? o.who + " owes you " + money(owedLeft(o)) : "You owe " + o.who + " " + money(owedLeft(o)), o.due < today ? "This is overdue." : "Due today.", "owe"));
  if (r.goals && on("goal")) goalList().filter((g) => !g.done).forEach((g) => [7, 3, 1, 0].forEach((n) => add(addDays(g.date, -n), r.dueAt, "due", "g-" + g.id, g.name, n ? (n === 1 ? "Tomorrow." : n + " days to go.") : "Today. Good luck.", "goal")));
  return out.filter((x) => x.at.slice(0, 10) <= addDays(today, 14)).sort((a, b) => a.at.localeCompare(b.at));
}
let sentList = "";
function sendReminders() { if (!PHONE || !S.meta.ready) return; const l = JSON.stringify(reminders()); if (l !== sentList) { sentList = l; PHONE.remind(l); } }
