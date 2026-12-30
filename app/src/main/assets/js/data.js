"use strict";
/* What the planner knows, and how it is kept. On the phone each part is a small file in the app's private storage;
   opened in a normal browser (for development) it uses that browser's storage instead. */
const PHONE = window.Phone || null;

const CATS = {
  sleep: { n: "Sleep", base: 450 }, faith: { n: "Reflection", base: 30 }, deep: { n: "Focused work", base: 240 }, work: { n: "Classes and lighter work", base: 360 },
  body: { n: "Movement", base: 60 }, care: { n: "Meals, care, travel", base: 150 }, people: { n: "People", base: 60 }, rest: { n: "Rest", base: 90 },
};
const WORK_MAX = 600;
const DEF_SIDE = { sleep: "", faith: "B", deep: "B", work: "B", body: "B", care: "", people: "P", rest: "P" };
const SIDE = { B: "Build", P: "People", "": "Neither" };
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const LENS = [15, 30, 45, 60, 75, 90, 120, 150, 180, 240, 300, 360, 420, 450, 480, 540];
const GROUPS = ["Family", "Friend", "Mentor", "Work", "Faith", "Other"];
const EVERY = [[7, "every week"], [14, "every 2 weeks"], [30, "every month"], [90, "every 3 months"], [180, "twice a year"]];
const REP = { once: "once", weekly: "every week", monthly: "every month", yearly: "every year" };
const PROMPTS = ["What moved forward today?", "Who did you make time for?", "What was the best part of the day?", "What drained you, and could you have less of it?", "What are you proud of, even if it was small?", "What did you put off, and why?", "What would make tomorrow easier?", "What did you learn?", "What do you want to remember about today?", "Who would you like to thank?"];
const TITLES = [[1, "Starter"], [5, "Regular"], [10, "Steady"], [20, "Committed"], [35, "Seasoned"], [50, "Veteran"], [75, "Master"], [100, "Legend"]];
const TYPES = { spend: "Spent", save: "Saved", invest: "Invested", income: "Money in" };
const LIVED = { yes: "Yes", mostly: "Mostly", no: "Not today" };

const ex = (k, n, st, sets, base, inc, unit, max) => ({ k, n, st, sets, base, inc, unit, max });
const PLAN = [
  { name: "Easy day", ex: [ex("wk", "Walk", "end", 1, 20, 0, "min"), ex("sr", "Slow stretching", "core", 1, 10, 0, "min")] },
  { name: "Push", ex: [ex("pu", "Push-ups", "str", 3, 8, 1, "reps"), ex("dp", "Chair dips", "str", 3, 8, 0.7, "reps"), ex("pk", "Pike push-ups", "str", 3, 5, 0.5, "reps"), ex("pl", "Plank", "core", 3, 30, 5, "sec", 120)] },
  { name: "Run", ex: [ex("rn", "Run", "end", 1, 3, 0.25, "km", 10), ex("st", "Stretch", "core", 1, 10, 0, "min")] },
  { name: "Legs", ex: [ex("sq", "Squats", "str", 3, 15, 1, "reps"), ex("lg", "Lunges, each leg", "str", 3, 8, 0.5, "reps"), ex("gb", "Glute bridges", "str", 3, 12, 0.5, "reps"), ex("cr", "Calf raises", "str", 3, 20, 1, "reps")] },
  { name: "Pull and core", ex: [ex("rw", "Backpack rows", "str", 3, 10, 0.5, "reps"), ex("sm", "Supermans", "core", 3, 10, 0.5, "reps"), ex("su", "Sit-ups", "core", 3, 12, 1, "reps"), ex("lr", "Leg raises", "core", 3, 8, 0.5, "reps")] },
  { name: "Whole body", ex: [ex("sq", "Squats", "str", 3, 15, 1, "reps"), ex("pu", "Push-ups", "str", 3, 8, 1, "reps"), ex("bp", "Burpees", "end", 3, 6, 0.5, "reps"), ex("mc", "Mountain climbers", "end", 3, 30, 5, "sec", 90)] },
  { name: "Long one", ex: [ex("ls", "Long run, sport or hike", "end", 1, 40, 2, "min", 120)] },
  { name: "Arms and chest", ex: [ex("wpu", "Wide push-ups", "str", 3, 8, 0.7, "reps"), ex("bc", "Backpack curls", "str", 3, 12, 0.5, "reps"), ex("dpu", "Close push-ups", "str", 3, 6, 0.5, "reps"), ex("pl", "Plank", "core", 2, 30, 5, "sec", 120)] },
];

// The parts of the page. "tab" is the label on the phone's index tabs.
const SECTIONS = [
  { id: "day", n: "Day", tab: "Day", c: "rest", col: 0, fixed: true }, { id: "goal", n: "Goals and deadlines", tab: "Goals", c: "sleep", col: 0 },
  { id: "hab", n: "Habits", tab: "Habits", c: "body", col: 1 }, { id: "trn", n: "Training", tab: "Train", c: "work", col: 1 }, { id: "ppl", n: "People", tab: "People", c: "people", col: 1 },
  { id: "mny", n: "Money", tab: "Money", c: "deep", col: 2 }, { id: "bil", n: "Bills", tab: "Bills", in: "mny", c: "deep", col: 2 }, { id: "owe", n: "Owed", tab: "Owed", in: "mny", c: "deep", col: 2 }, { id: "jrn", n: "Journal", tab: "Journal", c: "faith", col: 2 },
  { id: "jny", n: "Journey", tab: "Journey", c: "sleep", col: 3 },
];
// On a phone, Bills and Owed share the Money tab.
const groupOf = (id) => SECTIONS.find((s) => s.id === id)?.in || id;
const LOCKABLE = ["jrn", "mny", "bil", "owe", "ppl"];

// ---- small helpers ----
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const pad = (n) => String(n).padStart(2, "0");
const mod = (m) => ((m % 1440) + 1440) % 1440;
const hm = (m) => pad(Math.floor(mod(m) / 60)) + ":" + pad(Math.floor(mod(m) % 60));
const mins = (t) => { const [h, m] = t.split(":").map(Number); return mod(h * 60 + Math.round(m / 15) * 15); };
const dur = (m) => (m >= 60 ? Math.floor(m / 60) + "h" + (m % 60 ? " " + Math.round(m % 60) + "m" : "") : Math.round(m) + "m");
const keyOf = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const at = (k) => new Date(k + "T12:00:00");
const addDays = (k, n) => { const d = at(k); d.setDate(d.getDate() + n); return keyOf(d); };
const daysBetween = (a, b) => Math.round((at(b) - at(a)) / 864e5);
const dow = (k) => at(k).getDay();
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const plural = (n, w) => n + " " + w + (n === 1 ? "" : "s");
const pct = (a, b) => (b > 0 ? Math.max(0, Math.min(100, Math.round((a / b) * 100))) : 0);
const clock = (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ":" + pad(s % 60); };
const fmtDay = (k, o) => at(k).toLocaleDateString("en-GB", o || { weekday: "long", day: "numeric", month: "long" });
const shortDay = (k) => fmtDay(k, { weekday: "short", day: "numeric", month: "short", ...(k.slice(0, 4) !== today.slice(0, 4) ? { year: "numeric" } : {}) }).replace(",", "");
const dayName = (k) => { const n = daysBetween(today, k); return n === 0 ? "Today" : n === 1 ? "Tomorrow" : n === -1 ? "Yesterday" : shortDay(k); };
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
let today = keyOf(new Date());

// ---- the shape of the data ----
const REMIND = { blocks: true, lead: 5, habits: true, habitsAt: "20:00", log: true, logAt: "21:30", people: true, bills: true, goals: true, dueAt: "09:00" };
const THEME = { mode: "system", set: "red", hl: "bright", print: "archivo-narrow", hand: "kalam", size: 100, own: null };
const blank = () => ({
  tasks: {}, days: {}, repeats: {}, targets: {}, habits: {}, checks: {}, train: {}, people: {}, cats: {}, entries: {}, bills: {}, owed: {}, journal: {}, log: {}, vision: {},
  goals: { save: 0, invest: 0 }, bed: 1350,
  meta: { ready: false, start: +today.slice(0, 4), rest: 60, prefs: { why: "", now: "Building", nowDesc: "", later: "Later on", laterDesc: "", until: +today.slice(0, 4) + 3, nowMin: 70, laterMin: 50, cur: "", cc: "" } },
  set: { theme: { ...THEME }, off: [], lock: ["jrn", "mny", "bil", "owe"], remind: { ...REMIND } },
});
let S = blank();

// Days, checks and so on grow for years, so each is split by month or year. Everything else sits in "main".
const SPLIT = { days: 7, checks: 4, train: 4, journal: 4, log: 4, entries: 4 };
function split(s) {
  const out = {}, main = {};
  for (const k in s) {
    if (k === "vision") for (const id in s.vision) out["vision-" + id] = s.vision[id];
    else if (SPLIT[k]) for (const id in s[k]) { const part = k + "-" + (k === "entries" ? s[k][id].date : id).slice(0, SPLIT[k]); (out[part] || (out[part] = {}))[id] = s[k][id]; }
    else main[k] = s[k];
  }
  out.main = main;
  return out;
}
function join(files) {
  const s = blank();
  for (const f in files) {
    const v = files[f];
    if (!v || typeof v !== "object") continue;
    if (f === "main") { for (const k in s) if (!SPLIT[k] && k !== "vision" && v[k] !== undefined) s[k] = v[k]; }
    else if (f.startsWith("vision-")) s.vision[f.slice(7)] = v;
    else { const k = f.split("-")[0]; if (SPLIT[k]) Object.assign(s[k], v); }
  }
  return tidy(s);
}

/** Makes loaded or restored data safe to use: right types, plain ids, and defaults for anything new. */
function tidy(s) {
  const b = blank(), num = (v, d = 0) => (v != null && v !== "" && Number.isFinite(+v) ? +v : d), str = (v, n = 400) => (typeof v === "string" ? v.slice(0, n) : ""), isDay = (v) => /^\d{4}-\d\d-\d\d$/.test(v || "");
  for (const k in b) if (typeof b[k] === "object" && (typeof s[k] !== "object" || !s[k] || Array.isArray(s[k]))) s[k] = b[k];
  const each = (name, fix, key = /^[\w-]{1,60}$/) => { for (const id in s[name]) { const v = s[name][id]; if (!key.test(id) || !v || typeof v !== "object" || fix(v, id) === false) delete s[name][id]; } };
  const named = (v, id) => { v.id = id; v.name = str(v.name, 60); if (!v.name) return false; if ("order" in v) v.order = num(v.order); };
  const cat = (v) => { if (!CATS[v.cat]) v.cat = "work"; if (v.side !== undefined && !(v.side in SIDE)) delete v.side; };
  const link = (v, k) => { if (v[k] !== undefined && !/^[\w-]{1,60}$/.test(v[k])) delete v[k]; };
  const block = (v) => { if (!v || !/^[\w-]{1,80}$/.test(v.id)) return false; v.name = str(v.name, 60) || "Block"; cat(v); v.start = mod(Math.round(num(v.start))); v.mins = Math.min(1440, Math.max(5, Math.round(num(v.mins, 30)))); ["task", "rep", "goal"].forEach((k) => link(v, k)); return true; };
  each("tasks", (v, id) => { if (named(v, id) === false) return false; cat(v); v.mins = Math.max(15, num(v.mins, 60)); link(v, "goal"); });
  each("repeats", (v, id) => { v.id = id; if (!block(v)) return false; v.days = (Array.isArray(v.days) ? v.days : []).map(Number).filter((d) => d >= 0 && d < 7); if (!isDay(v.from)) v.from = today; return v.days.length > 0; });
  for (const k in s.days) if (!isDay(k) || !Array.isArray(s.days[k])) delete s.days[k]; else s.days[k] = s.days[k].filter(block);
  each("targets", (v, id) => { if (named(v, id) === false || !isDay(v.date)) return false; v.need = num(v.need); });
  each("habits", named);
  each("checks", (v, id) => { v.date = id; if (!v.done || typeof v.done !== "object") v.done = {}; }, /^\d{4}-\d\d-\d\d$/);
  each("train", (v, id) => { v.date = id; if (!v.done || typeof v.done !== "object") v.done = {}; for (const k in v.done) v.done[k] = num(v.done[k]); if (v.plan !== undefined && !PLAN[v.plan]) delete v.plan; }, /^\d{4}-\d\d-\d\d$/);
  each("people", (v, id) => { if (named(v, id) === false) return false; v.every = num(v.every, 30) || 30; v.phone = str(v.phone, 24); v.notes = str(v.notes, 2000); v.group = str(v.group, 30); ["last", "added"].forEach((k) => { if (!isDay(v[k])) v[k] = k === "added" ? today : null; }); v.log = (Array.isArray(v.log) ? v.log : []).filter((l) => l && isDay(l.date)); });
  each("cats", (v, id) => { if (named(v, id) === false) return false; v.limit = num(v.limit); });
  each("entries", (v, id) => { v.id = id; if (!isDay(v.date) || !TYPES[v.type]) return false; v.amt = num(v.amt); v.note = str(v.note, 80); v.cat = str(v.cat, 60); v.at = str(v.at, 40); });
  each("bills", (v, id) => { if (named(v, id) === false || !isDay(v.due)) return false; v.amt = num(v.amt); if (!REP[v.rep]) v.rep = "monthly"; v.dom = num(v.dom) || +v.due.slice(8); v.cat = str(v.cat, 60); });
  each("owed", (v, id) => { v.id = id; v.who = str(v.who, 60); v.amt = num(v.amt); v.dir = v.dir === "out" ? "out" : "in"; v.note = str(v.note, 80); if (!isDay(v.date)) v.date = today; if (!isDay(v.due)) v.due = ""; v.pays = (Array.isArray(v.pays) ? v.pays : []).filter((p) => p && isDay(p.date)).map((p) => ({ date: p.date, amt: num(p.amt) })); return v.who !== ""; });
  each("journal", (v, id) => { v.date = id; v.text = str(v.text, 200000); return v.text !== ""; }, /^\d{4}-\d\d-\d\d$/);
  each("log", (v, id) => { v.date = id; if (!LIVED[v.lived]) return false; v.share = v.share == null ? null : num(v.share); }, /^\d{4}-\d\d-\d\d$/);
  each("vision", (v, id) => { v.id = id; v.cap = str(v.cap, 200); v.order = num(v.order); return typeof v.src === "string" && /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v.src); });
  s.goals = { save: num(s.goals.save), invest: num(s.goals.invest) };
  s.bed = mod(num(s.bed, 1350));
  s.meta = { ...b.meta, ...s.meta, start: num(s.meta.start, b.meta.start), rest: num(s.meta.rest, 60) };
  const p = { ...b.meta.prefs, ...s.meta.prefs };
  for (const k in p) p[k] = ["until", "nowMin", "laterMin"].includes(k) ? num(p[k], b.meta.prefs[k]) : str(p[k], 400);
  s.meta.prefs = p;
  const own = s.set.theme?.own, hex = (a) => Array.isArray(a) && a.length === 3 && a.every((c) => /^#[0-9a-f]{6}$/i.test(c));
  s.set = { theme: { ...THEME, ...s.set.theme, own: own && hex(own.l) && hex(own.d) ? own : null }, off: (Array.isArray(s.set.off) ? s.set.off : []).filter((x) => SECTIONS.some((q) => q.id === x && !q.fixed)), lock: (Array.isArray(s.set.lock) ? s.set.lock : b.set.lock).filter((x) => LOCKABLE.includes(x)), remind: { ...REMIND, ...s.set.remind } };
  for (const k of ["habitsAt", "logAt", "dueAt"]) if (!/^\d\d:\d\d$/.test(s.set.remind[k])) s.set.remind[k] = REMIND[k];
  return s;
}

// ---- saving ----
const PRE = "day1page:";
const store = PHONE
  ? { keys: () => JSON.parse(PHONE.keys()), get: (k) => PHONE.get(k), spare: (k) => PHONE.spare(k), put: (k, v) => PHONE.put(k, v), del: (k) => PHONE.del(k) }
  : {
      keys: () => { try { return Object.keys(localStorage).filter((k) => k.startsWith(PRE)).map((k) => k.slice(PRE.length)); } catch (e) { return []; } },
      get: (k) => { try { return localStorage.getItem(PRE + k) || ""; } catch (e) { return ""; } },
      spare: () => "",
      put: (k, v) => { try { localStorage.setItem(PRE + k, v); return true; } catch (e) { return false; } },
      del: (k) => { try { localStorage.removeItem(PRE + k); } catch (e) {} },
    };
let kept = {}, saveT = null, damaged = [];

function load() {
  const files = {};
  kept = {};
  damaged = [];
  for (const k of store.keys()) {
    if (k.startsWith("bad-")) continue;
    const raw = store.get(k);
    let v;
    try { v = JSON.parse(raw); } catch (e) {
      // Use the last good version, and put the damaged one aside instead of saving over it.
      try { v = JSON.parse(store.spare(k)); } catch (e2) { v = null; }
      if (raw) store.put("bad-" + k, JSON.stringify(raw));
      damaged.push(k);
    }
    if (v) { files[k] = v; kept[k] = raw; }
  }
  S = join(files);
}
function save() { clearTimeout(saveT); saveT = setTimeout(saveNow, 250); }
function saveNow() {
  clearTimeout(saveT);
  saveT = null;
  const parts = split(S);
  let ok = true;
  for (const k in parts) { const v = JSON.stringify(parts[k]); if (kept[k] !== v) { if (store.put(k, v)) kept[k] = v; else ok = false; } }
  for (const k in kept) if (!(k in parts)) { store.del(k); delete kept[k]; }
  if (!ok) say("Your phone is out of space, so the last change isn't saved. Free some space, then change something again.");
  if (typeof sendReminders === "function") sendReminders();
}

/** Reads a backup file: this app's own, or the older Day 1 app's. Returns null when it is neither. */
function readBackup(text) {
  let v;
  try { v = JSON.parse(text); } catch (e) { return null; }
  if (v?.app === "day1page" && v.files && typeof v.files === "object") return join(v.files);
  if (v?.app === "day1") {
    const s = blank();
    for (const k in s) if (v[k] && k !== "set") s[k] = v[k];
    s.meta = { ...blank().meta, ...s.meta, ready: true };
    return tidy(s);
  }
  return null;
}
