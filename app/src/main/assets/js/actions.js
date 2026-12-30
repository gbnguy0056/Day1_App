/* What happens when something is tapped, typed or submitted. Every change goes through change(), which saves it and allows one undo. */
const NARROW = matchMedia("(max-width: 760px)");
const U = { view: "page", tab: "day", vd: today, sel: null, jd: today, q: "", ly: +today.slice(0, 4), open: false, more: false, mt: "spend", pinMsg: "" };
let undoTo = null;

let msgT;
function say(t, undo) {
  const e = $("toast");
  e.innerHTML = `<span>${esc(t)}</span>${undo ? '<button type="button" data-do="undo">Undo</button>' : ""}`;
  e.classList.add("on");
  clearTimeout(msgT);
  msgT = setTimeout(() => e.classList.remove("on"), undo ? 6000 : 3800);
}
const freeze = () => ({ json: JSON.stringify({ ...S, vision: {} }), vision: { ...S.vision } });
const thaw = (f) => { S = JSON.parse(f.json); S.vision = f.vision; };
/** Runs fn on the data, saves, redraws and says what changed. */
function change(fn, msg, plain) {
  const before = freeze(), L = level().L;
  if (fn() === false) return;
  undoTo = before;
  save();
  render();
  const n = level(), m = typeof msg === "function" ? msg() : msg;
  if (n.L > L) say("Level " + n.L + ", " + n.title + ". Well done.");
  else if (m) say(m, !plain);
}

// ---- timers for training ----
let TM = null, tmI = null, AC = null;
function beep(n, hz) {
  PHONE?.buzz(n > 1 ? 400 : 80);
  try {
    AC = AC || new AudioContext();
    for (let i = 0; i < n; i++) { const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + i * 0.28; o.frequency.value = hz; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + 0.24); }
  } catch (e) {}
}
function tmShow() {
  const e = $("timer");
  if (!TM) { e.hidden = true; return; }
  const n = Date.now(), run = TM.paused ? TM.held : TM.up ? n - TM.t0 : TM.end - n, k = TM.k + TM.paused;
  e.hidden = false;
  if (e.dataset.k !== k) { e.dataset.k = k; e.innerHTML = `<div><small>${esc(TM.label)}</small><b id="tmT"></b></div><div class="tmb">${TM.up ? "" : '<button type="button" data-do="tm:add">+15s</button>'}<button type="button" data-do="tm:pause">${TM.paused ? "Resume" : "Pause"}</button><button type="button" class="go" data-do="tm:stop">${TM.up ? "Finish" : TM.rest ? "Skip rest" : "Stop"}</button></div><i id="tmP"></i>`; }
  $("tmT").textContent = clock(run / 1000);
  $("tmP").style.width = TM.up ? "0" : Math.min(100, 100 - (run / TM.dur) * 100) + "%";
  if (!TM.up && !TM.paused && run <= 0) tmEnd(true);
}
function tmStart(o) { clearInterval(tmI); TM = { paused: false, held: 0, k: uid(), ...o, ...(o.up ? { t0: Date.now() } : { end: Date.now() + o.dur }) }; PHONE?.awake(true); tmShow(); tmI = setInterval(tmShow, 250); }
function tmEnd(ok, secs) { const t = TM; clearInterval(tmI); TM = null; PHONE?.awake(false); tmShow(); if (ok && !t.up) beep(3, t.rest ? 660 : 880); if (t.done) t.done(ok, secs); }

// ---- blocks ----
const findB = (id) => blocks().find((b) => b.id === id);
const editB = (id, fn, msg) => change(() => { const b = own(U.vd).find((x) => x.id === id); return b ? fn(b) : false; }, msg);
const taskFor = (name, cat, len) => { const t = Object.values(S.tasks).find((x) => x.name.toLowerCase() === name.toLowerCase()); if (t) return t.id; const id = uid(); S.tasks[id] = { id, name, cat, mins: len, order: Date.now() }; return id; };
function place(taskId, start, len, days) {
  const t = S.tasks[taskId];
  if (!t) return;
  len = len || t.mins;
  if (len > 1440 - used()) { render(); return say("No room: it needs " + dur(len) + " and " + dur(1440 - used()) + " is free."); }
  let s = start;
  if (s == null) {
    if (t.cat === "sleep") s = S.bed;
    else { const n = U.vd === today ? rel(nowMin()) : 0, g = timeline().find((b) => b.gap && b.mins >= len && rel(b.start) + b.mins - len >= n); s = g ? mod(dayStart() + Math.max(rel(g.start), Math.ceil(n / 15) * 15)) : dayStart(); }
  }
  const a = slotIn(blocks(), s, len);
  if (a == null) { render(); return say("No single gap of " + dur(len) + " is free. Make it shorter or move something."); }
  change(() => {
    const b = { id: uid(), task: t.id, name: t.name, cat: t.cat, side: t.side ?? DEF_SIDE[t.cat], start: s, mins: len, goal: t.goal || goalFor(t.name) };
    const day = own(U.vd); // stored first, so the new repeat doesn't fill this day as well
    if (days) days.forEach((d) => repeatOn(b, d)); // the repeat keeps the time you asked for, even if this day needs another
    b.start = a;
    day.push(b);
  }, t.name + " added at " + hm(a) + (days ? ", " + daysText(days) : U.vd === today ? "" : ", " + dayName(U.vd).toLowerCase()) + ".");
}
function setBlock(id, start, len, quiet) {
  const b = findB(id);
  if (!b || len < 15) return false;
  start = mod(start);
  if (start === b.start && len === b.mins) return true;
  const h = clash(blocks(), start, len, id)[0];
  if (h || len > 1440) { if (!quiet) say(h ? h.name + " is in the way." : "That's longer than a day."); return false; }
  editB(id, (x) => { x.start = start; x.mins = len; }, b.name + ": " + hm(start) + " to " + hm(start + len) + ".");
  return true;
}
// Days already stored after the one showing; the rest follow the repeat by themselves.
const laterDays = () => Object.keys(S.days).filter((k) => k > today && k !== U.vd);
/** Turns the block's repeat on or off for one weekday. */
function repeatOn(b, d) {
  let r = S.repeats[b.rep];
  if (!r) { const id = uid(); r = S.repeats[id] = { id, task: b.task, name: b.name, cat: b.cat, side: b.side, goal: b.goal, start: b.start, mins: b.mins, days: [], from: U.vd < today ? today : U.vd }; b.rep = id; }
  if (r.days.includes(d)) {
    r.days = r.days.filter((x) => x !== d);
    laterDays().forEach((k) => { if (dow(k) === d) S.days[k] = S.days[k].filter((x) => x.rep !== r.id); });
    if (!r.days.length) { delete S.repeats[r.id]; delete b.rep; }
  } else {
    r.days = [...r.days, d].sort();
    laterDays().forEach((k) => { if (dow(k) !== d || k < r.from) return; const start = slotIn(S.days[k], r.start, r.mins); if (start != null) S.days[k].push({ ...r, id: r.id + "-" + k, rep: r.id, start, days: undefined, from: undefined }); });
  }
}
function markSet(k, i, noRest) {
  let on;
  change(() => {
    const r = S.train[today] || (S.train[today] = { date: today, done: {}, complete: false }), c = r.done[k] || 0, was = r.complete;
    on = c <= i;
    r.done[k] = on ? i + 1 : i;
    r.complete = planOf(today).ex.every((e) => (r.done[e.k] || 0) >= e.sets);
    if (r.complete && !was) { beep(2, 1046); const h = habitList().find((x) => /workout|gym|train|exercise/i.test(x.name)); if (h) tick(h.id, today, true); }
  }, () => (S.train[today].complete ? "Session complete. +30 XP" : null));
  const e = session().ex.find((x) => x.k === k);
  if (on && !S.train[today].complete && !noRest && S.meta.rest) { const nx = e.did < e.sets ? e.n + ", set " + (e.did + 1) : session().ex.find((x) => x.did < x.sets)?.n; if (nx) tmStart({ label: "Rest, then " + nx, dur: S.meta.rest * 1000, rest: true }); }
}
const tick = (id, k, on) => { const c = S.checks[k] || (S.checks[k] = { date: k, done: {} }); if (on) c.done[id] = 1; else delete c.done[id]; };

// ---- adding things, shared by the forms and the typing line ----
const put = (list, v) => { const id = uid(); S[list][id] = { id, order: Date.now(), ...v }; return id; };
const addMoney = (type, amt, cat, note) => change(() => put("entries", { date: today, type, amt, cat, note: (note || "").trim().slice(0, 80), at: String(Date.now()) }), () => { const g = S.goals[type], l = g - month()[type]; return TYPES[type] + " " + money(amt) + (g > 0 ? (l > 0 ? ". " + money(l) + " to go." : ". Monthly goal met.") : "."); });
const addTarget = (v) => change(() => put("targets", v), v.name + ": " + daysTo(v.date) + ".");
const addBill = (v) => change(() => put("bills", { ...v, dom: +v.due.slice(8) }), v.name + " added. Due " + shortDay(v.due) + ".");
const addOwed = (v) => change(() => put("owed", { ...v, date: today, pays: [] }), v.dir === "in" ? v.who + " owes you " + money(v.amt) + "." : "You owe " + v.who + " " + money(v.amt) + ".");
const payOwed = (id, amt) => { const o = S.owed[id]; change(() => { o.pays.push({ date: today, amt: Math.min(amt, owedLeft(o)) }); }, () => { const l = owedLeft(S.owed[id]); return l > 0.004 ? money(l) + " left between you and " + o.who + "." : "Settled with " + o.who + "."; }); };
const talked = (id, note) => { const p = S.people[id]; change(() => { p.last = today; p.log = [{ date: today, note: (note || "").slice(0, 200) }, ...p.log]; }, "Logged your talk with " + p.name + ". +10 XP"); };
const val = (id) => { const e = $(id), v = (e?.value || "").trim(); if (e) e.value = ""; return v; };
const amtOf = (v) => Math.round(parseFloat(String(v).replace(",", ".")) * 100) / 100;

const A = {
  undo() { if (!undoTo) return; thaw(undoTo); undoTo = null; save(); applyTheme(); render(); say("Undone."); },
  close() { U.sel = null; render(); },
  view(v) { go(v); },
  jump(id) { go("page", id); },
  // the day
  vd(k) { U.vd = k.length > 4 ? k : addDays(U.vd, +k); U.sel = null; render(); },
  sel(id) { U.sel = U.sel === id ? null : id; render(); },
  write(m) { const q = $("q"); q.value = " at " + hm(+m); hint(); q.focus(); q.setSelectionRange(0, 0); },
  put(id) { place(id); },
  rm(id) { const b = findB(id); change(() => { S.days[U.vd] = own(U.vd).filter((x) => x.id !== id); U.sel = null; }, b.name + " removed from " + dayName(U.vd).toLowerCase() + "."); },
  side(id) { const b = findB(id), n = { B: "P", P: "", "": "B" }[sideOf(b)]; editB(id, (x) => { x.side = n; if (S.tasks[x.task]) S.tasks[x.task].side = n; }, b.name + " counts as: " + SIDE[n].toLowerCase() + "."); },
  rep(id, d) { const was = findB(id); editB(id, (b) => { const fresh = !b.rep; repeatOn(b, +d); if (fresh && +d !== dow(U.vd)) repeatOn(b, dow(U.vd)); }, () => { const r = S.repeats[findB(id)?.rep]; return was.name + (r ? " repeats " + daysText(r.days) + "." : " no longer repeats."); }); },
  repall(id) { const b = findB(id); editB(id, (x) => { const r = S.repeats[x.rep]; if (!r) return false; Object.assign(r, { start: x.start, mins: x.mins, side: x.side, goal: x.goal }); laterDays().forEach((k) => { const y = S.days[k].find((z) => z.rep === r.id); if (y && !clash(S.days[k], x.start, x.mins, y.id).length) Object.assign(y, { start: x.start, mins: x.mins, side: x.side, goal: x.goal }); }); }, b.name + " is now " + hm(b.start) + " to " + hm(b.start + b.mins) + " every time."); },
  repstop(id) { const b = findB(id); editB(id, (x) => { const r = x.rep; delete S.repeats[r]; delete x.rep; laterDays().forEach((k) => { S.days[k] = S.days[k].filter((y) => y.rep !== r); }); if (U.vd !== today) S.days[today] = own(today); }, b.name + " no longer repeats. This one stays."); },
  late(id) {
    const o = ordered(), i = o.findIndex((b) => b.id === id), b = o[i], moves = [];
    if (!b) return;
    let end = rel(b.start) + b.mins + 15;
    for (let j = i + 1; j < o.length && rel(o[j].start) < end; j++) { if (o[j].cat === "sleep") return say("Only sleep is left to push. Shorten something first."); moves.push([o[j].id, end]); end += o[j].mins; }
    if (end > 1440) return say("The day is full. Shorten something first.");
    const s = dayStart();
    change(() => { const d = own(U.vd); d.find((x) => x.id === id).mins += 15; moves.forEach(([m, t]) => (d.find((x) => x.id === m).start = mod(s + t))); }, moves.length ? "15 more minutes. Moved " + plural(moves.length, "block") + " later." : "15 more minutes, from free time.");
  },
  latenow(id) { U.vd = today; A.late(id); },
  clear() { change(() => { S.days[U.vd] = []; U.sel = null; }, dayName(U.vd) + " is cleared."); },
  copy() { const k = Object.keys(S.days).filter((x) => x < U.vd && S.days[x].length).sort().pop(); if (!k) return say("There's no earlier day to copy yet."); change(() => { S.days[U.vd] = S.days[k].map((b) => ({ ...b, id: uid() })); U.sel = null; }, "Copied " + dayName(k).toLowerCase().replace(/^\w{3} /, cap) + "."); },
  deltask(id) { const t = S.tasks[id]; change(() => { delete S.tasks[id]; }, t.name + " deleted from your saved tasks."); },
  log(v) { change(() => { S.log[today] = { date: today, lived: v, ...split2(dayOf(today)) }; }, v === "no" ? "Logged. Tomorrow starts fresh." : "Logged: " + LIVED[v].toLowerCase() + ". +" + (v === "yes" ? 20 : 10) + " XP"); },
  // goals
  gdone(id) { const g = S.targets[id]; change(() => { g.done = !g.done; }, () => (S.targets[id].done ? g.name + " done. +50 XP" : g.name + " is open again.")); },
  gdel(id) { const g = S.targets[id]; change(() => { delete S.targets[id]; }, g.name + " deleted."); },
  // habits
  habit(id, k) { k = k || today; const h = S.habits[id]; change(() => tick(id, k, !isDone(k, id)), () => (isDone(k, id) ? (k === today ? h.name + ": " + plural(habitRun(id).cur, "day") + " in a row. +10 XP" : h.name + " ticked for " + shortDay(k) + ".") : h.name + " unticked" + (k === today ? "." : " for " + shortDay(k) + "."))); if (isDone(k, id)) PHONE?.buzz(20); },
  delhabit(id) { const h = S.habits[id]; change(() => { delete S.habits[id]; }, h.name + " deleted."); },
  // training
  set(k, i) { markSet(k, +i); },
  timer(k) {
    const e = session().ex.find((x) => x.k === k);
    if (e.unit === "km") tmStart({ label: e.n + ", " + target(e) + " km", up: true, done: (ok, secs) => { if (!S.train[today]) S.train[today] = { date: today, done: {}, complete: false }; const r = S.train[today]; r.time = { ...r.time, [k]: Math.round(secs) }; if (e.did < e.sets) markSet(k, 0, true); else { save(); render(); } say(e.n + " done in " + clock(secs) + "."); } });
    else tmStart({ label: e.n + (e.sets > 1 ? ", set " + Math.min(e.sets, e.did + 1) + " of " + e.sets : ""), dur: target(e) * (e.unit === "min" ? 60000 : 1000), done: (ok) => { const d = S.train[today]?.done[k] || 0; if (ok && d < e.sets) markSet(k, d); } });
  },
  tm(x) {
    if (!TM) return;
    const n = Date.now();
    if (x === "add") { if (TM.paused) TM.held += 15000; else TM.end += 15000; TM.dur += 15000; }
    else if (x === "pause") { if (TM.paused) { if (TM.up) TM.t0 = n - TM.held; else TM.end = n + TM.held; TM.paused = false; } else { TM.held = TM.up ? n - TM.t0 : TM.end - n; TM.paused = true; } }
    else return TM.up ? tmEnd(true, (TM.paused ? TM.held : n - TM.t0) / 1000) : tmEnd(false);
    tmShow();
  },
  // people
  talk(id) { talked(id, val("tk-" + id)); },
  delperson(id) { const p = S.people[id]; change(() => { delete S.people[id]; }, p.name + " deleted."); },
  // money, bills, owed
  more() { U.more = !U.more; render(); },
  delentry(id) { change(() => { delete S.entries[id]; }, "Entry deleted."); },
  delcat(id) { const c = S.cats[id]; change(() => { delete S.cats[id]; }, c.name + " deleted."); },
  pay(id) {
    const b = S.bills[id];
    change(() => { put("entries", { date: today, type: "spend", amt: b.amt, cat: S.cats[b.cat] ? b.cat : "", note: b.name, at: String(Date.now()) }); if (b.rep === "once") b.done = true; else b.due = nextDue(b); }, () => b.name + " paid, " + money(b.amt) + "." + (b.rep === "once" ? "" : " Next one " + shortDay(S.bills[id].due) + "."));
  },
  delbill(id) { const b = S.bills[id]; change(() => { delete S.bills[id]; }, b.name + " deleted."); },
  settle(id) { payOwed(id, owedLeft(S.owed[id])); },
  part(id) { const a = amtOf(val("pt-" + id)); if (!(a > 0)) return say("Enter how much was paid."); payOwed(id, a); },
  delowed(id) { const o = S.owed[id]; change(() => { delete S.owed[id]; }, "Deleted what's owed with " + o.who + "."); },
  // journal and journey
  jd(n) { const k = n.length > 4 ? n : addDays(U.jd, +n); U.jd = k > today ? today : k; render(); },
  ly(n) { U.ly = Math.min(+today.slice(0, 4), U.ly + +n); render(); },
  vadd() { $("vfile").click(); },
  delpic(id) { change(() => { delete S.vision[id]; }, "Picture deleted."); },
  share() { document.fonts.ready.then(() => { const u = shareCard().toDataURL("image/png"); if (PHONE) PHONE.sharePicture(u.split(",")[1]); else { U.shot = u; render(); } }); },
};

// ---- forms ----
const F = {
  quick(f) { const p = parseLine(f.q.value); if (!p) return; f.q.value = ""; p.run(); hint(); if (PHONE) f.q.blur(); },
  task(f) { const n = f.name.value.trim(); if (!n) return; const id = taskFor(n, f.cat.value, +f.mins.value); f.reset(); place(id, null, +S.tasks[id].mins); },
  target(f) { const v = { name: f.name.value.trim(), date: f.date.value, need: Math.max(0, +f.need.value || 0) }; if (!v.name || !v.date) return; f.reset(); addTarget(v); },
  habit(f) { const n = f.name.value.trim(); if (!n) return; f.reset(); change(() => put("habits", { name: n }), n + " added."); },
  person(f) { const name = f.name.value.trim(); if (!name) return; const p = { name, phone: f.phone.value.trim(), group: f.group.value, every: +f.every.value, notes: f.notes.value.trim(), added: today, last: null, log: [] }; f.reset(); change(() => put("people", p), name + " added."); },
  money(f) { const a = amtOf(f.amt.value); if (!(a > 0)) return say("Enter an amount above " + cur() + "0."); const n = f.note.value; f.amt.value = f.note.value = ""; addMoney(U.mt, a, U.mt === "spend" ? f.cat.value : "", n); },
  cat(f) { const n = f.name.value.trim(); if (!n) return; f.reset(); change(() => put("cats", { name: n, limit: 0 }), n + " added. Give it a monthly limit."); },
  bill(f) { const v = { name: f.name.value.trim(), amt: amtOf(f.amt.value), due: f.due.value, rep: f.rep.value, cat: guessBudget(f.name.value) }; if (!v.name || !v.due || !(v.amt > 0)) return say("A bill needs a name, an amount and a date."); f.reset(); addBill(v); },
  owed(f) { const v = { who: f.who.value.trim(), amt: amtOf(f.amt.value), dir: f.dir.value, due: f.due.value, note: f.note.value.trim() }; if (!v.who || !(v.amt > 0)) return say("Enter a name and an amount."); f.reset(); addOwed(v); },
};

// ---- fields that save as they change: data-set="name:arg" ----
const SET = {
  start: (v, id) => { if (!v || !setBlock(id, mins(v), findB(id).mins)) render(); },
  mins: (v, id) => { if (!setBlock(id, findB(id).start, +v)) render(); },
  goalof: (v, id) => editB(id, (b) => { if (v) b.goal = v; else delete b.goal; if (S.tasks[b.task]) { if (v) S.tasks[b.task].goal = v; else delete S.tasks[b.task].goal; } }, v ? "Counts towards " + S.targets[v].name + "." : "No longer linked to a goal."),
  need: (v, id) => change(() => { S.targets[id].need = Math.max(0, +v || 0); }, "Saved.", true),
  gdate: (v, id) => v && change(() => { S.targets[id].date = v; }, "Date changed."),
  swap: (v) => change(() => { const r = S.train[today] || (S.train[today] = { date: today, done: {}, complete: false }); r.plan = +v; r.complete = PLAN[v].ex.every((x) => (r.done[x.k] || 0) >= x.sets); }, "Today's training: " + PLAN[v].name + "."),
  rest: (v) => change(() => { S.meta.rest = +v; }, "Saved.", true),
  limit: (v, id) => change(() => { S.cats[id].limit = Math.max(0, +v || 0); }, "Limit saved."),
  goal: (v, k) => change(() => { S.goals[k] = Math.max(0, +v || 0); }, "Goal saved."),
  notes: (v, id) => change(() => { S.people[id].notes = v.trim(); }, "Notes saved.", true),
  every: (v, id) => change(() => { S.people[id].every = +v; }, "Saved.", true),
  cap: (v, id) => change(() => { S.vision[id] = { ...S.vision[id], cap: v.trim() }; }, null),
  pref: (v, k) => change(() => { const p = prefs(); p[k] = ["until", "nowMin", "laterMin"].includes(k) ? +v || p[k] : v.trim(); }, "Saved.", true),
  bed: (v) => v && change(() => { S.bed = mins(v); }, "Bedtime set to " + v + "."),
  mt: (v) => { U.mt = v; render(); },
};
const guard = (fn) => (e) => { try { fn(e); } catch (x) { console.error(x); say("Something went wrong there. Your data is safe. Try again."); } };
document.addEventListener("click", guard((e) => {
  const b = e.target.closest("[data-do]");
  if (!b || b.disabled) return;
  const [n, ...a] = b.dataset.do.split(":");
  if (A[n]) { e.preventDefault(); A[n](...a); }
}));
document.addEventListener("submit", guard((e) => { const f = e.target.closest("[data-form]"); if (f) { e.preventDefault(); F[f.dataset.form](f); } }));
document.addEventListener("change", guard((e) => {
  const el = e.target;
  if (el.id === "vfile") return addPicture(el);
  const p = el.dataset?.set;
  if (!p) return;
  const [n, ...a] = p.split(":");
  SET[n](el.type === "checkbox" ? el.checked : el.value, ...a);
}));
document.addEventListener("input", guard((e) => {
  const el = e.target;
  if (el.id === "q") hint();
  else if (el.dataset.journal) {
    const k = el.dataset.journal, t = el.value;
    if (t.trim()) S.journal[k] = { date: k, text: t, at: new Date().toISOString() }; else delete S.journal[k];
    save();
    document.querySelectorAll("[data-words]").forEach((x) => (x.textContent = plural(wordCount(t), "word") + ", saved"));
  } else if (el.dataset.q != null) { U.q = el.value; render(); }
  else if (el.dataset.mix) mixColour(el);
}));
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && U.sel) A.close(); });

function addPicture(el) {
  const f = el.files[0];
  el.value = "";
  if (!f) return;
  const im = new Image(), u = URL.createObjectURL(f);
  im.onload = () => {
    const k = Math.min(1, 1100 / Math.max(im.width, im.height)), c = document.createElement("canvas");
    c.width = im.width * k; c.height = im.height * k;
    const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
    URL.revokeObjectURL(u);
    change(() => put("vision", { src: c.toDataURL("image/jpeg", 0.8), cap: "" }), "Added to your vision board.");
  };
  im.onerror = () => { URL.revokeObjectURL(u); say("That file isn't a picture this app can open."); };
  im.src = u;
}

// ---- drag a block up or down the page ----
let D = null;
document.addEventListener("pointerdown", (e) => {
  const k = e.target.closest?.(".bk");
  if (!k || e.button) return;
  const b = findB(k.dataset.b), h = $("sch").getBoundingClientRect().height / (+$("sch").dataset.n * 60);
  // On a touch screen the first tap selects, so scrolling past the day never moves anything.
  D = { id: b.id, y: e.clientY, h, s0: b.start, before: freeze(), pid: e.pointerId, still: e.pointerType === "touch" && U.sel !== b.id };
});
document.addEventListener("pointermove", (e) => {
  if (!D || e.pointerId !== D.pid || D.still) return;
  const d = e.clientY - D.y;
  if (!D.moved && Math.abs(d) < 6) return;
  if (!D.moved) { D.moved = U.drag = true; own(U.vd); }
  const b = findB(D.id), s = mod(D.s0 + Math.round(d / D.h / 15) * 15);
  if (s !== b.start && fits(s, b.mins, b.id)) { b.start = s; PHONE?.buzz(8); const x = document.createElement("div"); x.innerHTML = schedule(); $("sch").replaceWith(x.firstElementChild); }
});
function dragEnd(e) {
  if (!D || e.pointerId !== D.pid) return;
  const d = D, b = findB(d.id);
  D = null;
  U.drag = false;
  if (d.moved) { if (b && b.start !== d.s0) { undoTo = d.before; save(); say(b.name + ": " + hm(b.start) + " to " + hm(b.start + b.mins) + ".", true); } render(); }
  else if (e.type === "pointerup" && b) A.sel(d.id);
}
document.addEventListener("pointerup", dragEnd);
document.addEventListener("pointercancel", dragEnd);
document.addEventListener("keydown", (e) => {
  const k = e.target.closest?.(".bk");
  if (!k) return;
  const b = findB(k.dataset.b), d = { ArrowUp: -15, ArrowDown: 15 }[e.key];
  if (d) { e.preventDefault(); setBlock(b.id, b.start + d, b.mins); } else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); A.sel(b.id); } else return;
  document.querySelector(`.bk[data-b="${b.id}"]`)?.focus();
});
