/* Made-up data for tests and the pictures in the README. Load after the app's own scripts; call sample(). */
function sample() {
  const s = blank();
  let r = 7;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  Object.assign(s.meta.prefs, { why: "To build a life with time for the people I love.", now: "The build years", nowDesc: "Discipline when nobody is watching.", later: "The family years", laterDesc: "Home for dinner.", cur: "P", cc: "267" });
  s.meta.ready = true;
  s.meta.start = +today.slice(0, 4) - 1;
  s.goals = { save: 1500, invest: 800 };
  [["Sleep", "sleep", 450], ["Reflection", "faith", 15], ["Exercise", "body", 45], ["Get ready", "care", 30], ["Travel", "care", 30], ["Focused work", "deep", 90], ["Classes", "work", 150], ["Lunch", "care", 45], ["Past paper", "deep", 45], ["Admin and messages", "work", 45], ["Family and friends", "people", 90], ["Dinner", "care", 45], ["Read", "rest", 45], ["Free time", "rest", 75], ["Plan tomorrow", "faith", 15]].forEach(([name, cat, m], i) => (s.tasks["t" + i] = { id: "t" + i, name, cat, mins: m, order: i }));
  const D = [[1, 360], [2, 375], [3, 420], [4, 450], [5, 480], [6, 570], [7, 720], [5, 780], [9, 870], [8, 915], [4, 960], [10, 1050], [11, 1140], [12, 1185], [13, 1230], [14, 1305], [0, 1350]];
  const day = (n) => D.map(([t, start], i) => { const x = s.tasks["t" + t]; return { id: "b" + i + "-" + n, task: x.id, name: x.name, cat: x.cat, side: DEF_SIDE[x.cat], start, mins: x.mins, ...(t === 8 ? { goal: "g0" } : {}) }; });
  for (let i = 0; i < 7; i++) s.days[addDays(today, -i)] = day(i);
  s.repeats = { r0: { id: "r0", task: "t0", name: "Sleep", cat: "sleep", side: "", start: 1350, mins: 450, days: [0, 1, 2, 3, 4, 5, 6], from: today }, r1: { id: "r1", task: "t6", name: "Classes", cat: "work", side: "B", start: 570, mins: 150, days: [1, 2, 3, 4, 5], from: today }, r2: { id: "r2", task: "t2", name: "Exercise", cat: "body", side: "B", start: 1020, mins: 45, days: [1, 3, 5], from: today } };
  s.days[today][5].rep = "r1"; s.days[today][16].rep = "r0";
  s.targets = { g0: { id: "g0", name: "Databases exam", date: addDays(today, 11), need: 20, order: 1 }, g1: { id: "g1", name: "Submit the business plan", date: addDays(today, 3), need: 0, order: 2 } };
  [["No phone first hour", 12], ["Read 20 pages", 5], ["Workout", 23], ["Reflection", 2]].forEach(([name, st], i) => { const id = "h" + i; s.habits[id] = { id, name, order: i }; for (let d = 1; d < 120; d++) if (d <= st || (d > st + 1 && rnd() > 0.32)) { const k = addDays(today, -d); (s.checks[k] || (s.checks[k] = { date: k, done: {} })).done[id] = 1; } });
  s.checks[today] = { date: today, done: { h0: 1, h3: 1 } };
  for (let d = 1; d < 34; d++) { const k = addDays(today, -d); if (d < 5 || rnd() > 0.3) { const done = {}; PLAN[dow(k)].ex.forEach((e) => (done[e.k] = e.sets)); s.train[k] = { date: k, done, complete: true }; } }
  for (let d = 1; d < 330; d++) { const k = addDays(today, -d); if (d > 9 && rnd() < 0.22) continue; const share = 60 + Math.round(rnd() * 25); s.log[k] = { date: k, lived: d < 10 ? (d % 4 ? "yes" : "mostly") : rnd() < 0.12 ? "no" : rnd() < 0.3 ? "mostly" : "yes", b: share * 6, p: (100 - share) * 6, share }; }
  [["Food", 900], ["Transport", 450], ["Data and airtime", 250], ["Giving", 300], ["Fun", 350]].forEach(([name, limit], i) => (s.cats["c" + i] = { id: "c" + i, name, limit, order: i }));
  const dn = +today.slice(8);
  [["income", 6200, "", "Stipend", 1], ["save", 800, "", "Emergency fund", 2], ["invest", 500, "", "Index fund", 2], ["spend", 310, "c0", "Groceries", 3], ["spend", 120, "c1", "Combi fares", 4], ["spend", 150, "c2", "Data bundle", 5], ["spend", 84, "c0", "Lunch with Neo", 9], ["save", 350, "", "Emergency fund", 15], ["spend", 260, "c0", "Groceries", 17], ["spend", 180, "c4", "Football tickets", 20], ["spend", 196, "c4", "Movies and dinner", 26], ["spend", 45, "c0", "Lunch", 28]].forEach(([type, amt, cat, note, d], i) => { if (d <= dn || i < 4) s.entries["e" + i] = { id: "e" + i, date: today.slice(0, 8) + pad(Math.min(d, dn)), type, amt, cat, note, at: pad(i) }; });
  for (let m = 1; m < +today.slice(5, 7); m++) { const k = today.slice(0, 5) + pad(m) + "-04"; s.entries["s" + m] = { id: "s" + m, date: k, type: "save", amt: rnd() > 0.25 ? 1500 : 900, cat: "", note: "", at: "" }; s.entries["i" + m] = { id: "i" + m, date: k, type: "invest", amt: rnd() > 0.35 ? 800 : 300, cat: "", note: "", at: "" }; }
  const bill = (id, name, amt, n, rep, cat) => { const due = addDays(today, n); s.bills[id] = { id, name, amt, due, dom: +due.slice(8), rep, cat, order: n }; };
  bill("b0", "Rent", 1800, 1, "monthly", ""); bill("b1", "Phone contract", 249, 9, "monthly", "c2"); bill("b2", "Gym", 300, 16, "monthly", "");
  s.owed = { o0: { id: "o0", who: "Neo", dir: "in", amt: 200, note: "football tickets", date: addDays(today, -9), due: addDays(today, 2), pays: [] }, o1: { id: "o1", who: "Papa", dir: "out", amt: 500, note: "", date: addDays(today, -20), due: "", pays: [{ date: addDays(today, -4), amt: 150 }] } };
  [[1, "Finished the past paper before lunch and it was not as bad as I had built it up to be. Called home in the evening."], [2, "Slow start. The run fixed the mood."], [7, "Good week. Three sessions in a row and I still made it to dinner."], [365, "First week of planning my days. I do not know if this will stick, but today it did."]].forEach(([d, text]) => { const k = d === 365 ? +today.slice(0, 4) - 1 + today.slice(4) : addDays(today, -d); s.journal[k] = { date: k, text, at: "" }; });
  [["Naledi", "Mentor", 14, 16, "Birthday in March.", "555 0142"], ["Papa", "Family", 7, 7, "Ask about the borehole.", "555 0118"], ["Neo", "Friend", 14, 9, "Training for the half marathon.", "555 0167"], ["Kabo M.", "Work", 30, 12, "Runs a small print shop.", ""]].forEach(([name, group, every, ago, notes, ph], i) => (s.people["p" + i] = { id: "p" + i, name, group, every, notes, phone: ph, order: i, added: addDays(today, -200), last: addDays(today, -ago), log: [{ date: addDays(today, -ago), note: "Sunday call" }] }));
  return tidy(s);
}
