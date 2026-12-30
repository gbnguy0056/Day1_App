/* The one line that takes anything: plain words in, the right record out.
   parseLine(text) returns { say, run } or null; "say" is shown before you press Add. */
const GUESS = [
  ["deep", /study|paper|write|code|focus|deep|essay|thesis|revis|exam|skill|learn|research/i], ["body", /\brun\b|gym|workout|exercise|walk|swim|football|train(ing)?\b|yoga|netball/i],
  ["care", /lunch|dinner|breakfast|\beat\b|cook|shower|drive|travel|commute|laundry|clean|doctor|get ready/i], ["people", /family|friend|\bdate\b|visit|party|\bmom\b|\bmum\b|\bdad\b|kids|coffee with/i],
  ["faith", /pray|church|reflect|meditat|bible|mosque|journal/i], ["rest", /\brest\b|\bnap\b|movie|games?\b|music|free time|read|relax/i], ["sleep", /sleep|\bbed\b/i],
];
const guessCat = (n) => (GUESS.find((g) => g[1].test(n)) || ["work"])[0];
// what was bought → what the matching budget category is likely to be called
const BUY = [
  [/food|lunch|dinner|breakfast|grocer|snack|coffee|pizza|bread|meat/i, /food|grocer|eat/i], [/fuel|taxi|combi|bus|transport|petrol|uber|indrive/i, /transport|travel|car|fuel/i], [/data|airtime|wifi|phone/i, /data|airtime|phone/i],
  [/church|gift|donat|giving|tithe/i, /giv|church|gift/i], [/hair|soap|barber|skin|clothes|shoes/i, /care|cloth|personal/i], [/movie|ticket|game|\bfun\b|party|drinks/i, /fun|play|entertain/i], [/rent|electric|water|furniture|\bgas\b/i, /home|house|rent/i],
];
const guessBudget = (note) => { const l = note.toLowerCase(), hit = catList().find((c) => l.includes(c.name.toLowerCase())); if (hit) return hit.id; const b = BUY.find((x) => x[0].test(note)); return (b && catList().find((c) => b[1].test(c.name))?.id) || ""; };

const clockTime = (h, m, ap, after) => { h = +h; m = +(m || 0); if (ap) { if (/p/i.test(ap) && h < 12) h += 12; if (/a/i.test(ap) && h === 12) h = 0; } else if (after != null && h * 60 + m <= after && h < 12) h += 12; return h < 24 && m < 60 ? h * 60 + m : null; };
const WD = "(sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:rs(?:day)?)?|fri(?:day)?|sat(?:urday)?)s?";
const dayNo = (w) => ["su", "mo", "tu", "we", "th", "fr", "sa"].indexOf(w.toLowerCase().slice(0, 2));
const nextDow = (d) => { const n = (d - dow(today) + 7) % 7; return addDays(today, n || 7); };
const realDay = (y, m, d) => { const x = new Date(y, m, d, 12); return x.getMonth() === m && x.getDate() === +d ? keyOf(x) : null; };

/** Finds a date in the text. Returns { k, rest } with the date words taken out, or null. */
function takeDate(t) {
  let m, k = null;
  const y = +today.slice(0, 4), ahead = (mo, d, yr) => { let x = realDay(yr || y, mo, d); if (x && !yr && x < today) x = realDay(y + 1, mo, d); return x; };
  const mo = "(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*", lead = "(?:\\b(?:on|by|due|for)\\s+)?(?:the\\s+)?";
  const tries = [
    [/\b(?:on\s+)?(\d{4})-(\d\d)-(\d\d)\b/i, () => realDay(m[1], m[2] - 1, m[3])],
    [new RegExp(lead + "\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?" + mo + "\\b(?:\\s+(\\d{4}))?", "i"), () => ahead(MON.findIndex((x) => x.toLowerCase() === m[2].toLowerCase()), m[1], m[3])],
    [new RegExp(lead + "\\b" + mo + "\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4}))?", "i"), () => ahead(MON.findIndex((x) => x.toLowerCase() === m[1].toLowerCase()), m[2], m[3])],
    [/\b(?:on|by|due)?\s*\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/i, () => ahead(m[2] - 1, m[1], m[3])],
    [/\b(?:by\s+|due\s+|for\s+)?(today|tonight)\b/i, () => today],
    [/\b(?:by\s+|due\s+|for\s+|on\s+)?(tomorrow|tmrw?)\b/i, () => addDays(today, 1)],
    [new RegExp("\\b(?:on|by|due|next|this|for)\\s+" + WD + "\\b", "i"), () => nextDow(dayNo(m[1]))],
    [/\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i, () => nextDow(dayNo(m[1]))],
    [/\b(?:on|by|due)\s+(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)\b/i, () => { let x = realDay(y, +today.slice(5, 7) - 1, m[1]); if (!x || x < today) x = realDay(+today.slice(5, 7) === 12 ? y + 1 : y, +today.slice(5, 7) % 12, m[1]); return x; }],
    [/\bin\s+(\d{1,3})\s+(day|week)s?\b/i, () => addDays(today, m[1] * (/w/i.test(m[2]) ? 7 : 1))],
  ];
  for (const [re, get] of tries) if ((m = t.match(re)) && (k = get())) return { k, rest: t.replace(m[0], " ").replace(/\s+/g, " ").trim() };
  return null;
}
/** "every mon and wed", "every day", "every weekday". Returns { days, rest } or null. */
function takeEvery(t) {
  let m = t.match(/\b(?:every\s+|each\s+)(day|weekday|weekend)s?\b|\bdaily\b/i);
  if (m) { const w = (m[1] || "day").toLowerCase(); return { days: w === "day" ? [0, 1, 2, 3, 4, 5, 6] : w === "weekday" ? [1, 2, 3, 4, 5] : [0, 6], rest: t.replace(m[0], " ").replace(/\s+/g, " ").trim() }; }
  m = t.match(new RegExp("\\b(?:every|each)\\s+" + WD + "(?:\\s*(?:,|and|&)\\s*" + WD + "|\\s+" + WD + ")*\\b", "i"));
  if (!m) return null;
  return { days: [...new Set(m[0].replace(/^\w+/, "").match(new RegExp("\\b" + WD + "\\b", "gi")).map(dayNo))].sort(), rest: t.replace(m[0], " ").replace(/\s+/g, " ").trim() };
}
const AMT = () => "(?:" + cur().replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*)?(\\d+(?:[.,]\\d{1,2})?)";
const amount = (s) => +s.replace(",", ".");
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const daysText = (d) => (d.length === 7 ? "every day" : d.join() === "1,2,3,4,5" ? "every weekday" : "every " + d.map((x) => DAYS[x].slice(0, 3)).join(", "));

function parseLine(t) {
  t = t.trim();
  if (!t) return null;
  let m;
  const re = (s) => new RegExp(s, "i"), who = (s) => { const l = s.toLowerCase(); return Object.values(S.people).find((p) => p.name.toLowerCase() === l)?.name || cap(s); };

  // ---- owed ----
  if ((m = t.match(re("^i\\s+owe\\s+(.+?)\\s+" + AMT() + "\\b\\s*(.*)$"))) || (m = t.match(re("^(.+?)\\s+owes?\\s+me\\s+" + AMT() + "\\b\\s*(.*)$")))) {
    const dir = /^i\s+owe/i.test(t) ? "out" : "in", name = who(m[1]), amt = amount(m[2]), d = takeDate(m[3]), note = (d ? d.rest : m[3]).replace(/^(for|on)\s+/i, "").replace(/\s+(by|on|due)$/i, "").trim();
    return { say: (dir === "in" ? name + " owes you " : "You owe " + name + " ") + money(amt) + (note ? ", " + note : "") + (d ? ", due " + shortDay(d.k) : ""), run: () => addOwed({ who: name, dir, amt, note, due: d?.k || "" }) };
  }
  if ((m = t.match(re("^(.+?)\\s+(?:paid|gave)\\s+me(?:\\s+back)?\\s+" + AMT() + "$"))) || (m = t.match(re("^(?:paid|gave)\\s+(.+?)(?:\\s+back)?\\s+" + AMT() + "$")))) {
    const dir = /\bme\b/i.test(t) ? "in" : "out", l = m[1].toLowerCase(), o = owedList().find((x) => x.dir === dir && x.who.toLowerCase() === l), amt = amount(m[2]);
    if (o) { const left = owedLeft(o) - amt; return { say: (dir === "in" ? o.who + " paid you " : "You paid " + o.who + " ") + money(amt) + (left > 0.004 ? ", " + money(left) + " left" : ", settled"), run: () => payOwed(o.id, amt) }; }
  }
  // ---- bills ----
  if ((m = t.match(re("^bill\\s+(.+?)\\s+" + AMT() + "\\b\\s*(.*)$")))) {
    const amt = amount(m[2]);
    let rest = m[3], rep = /\bweekly|every week\b/i.test(rest) ? "weekly" : /\byearly|every year\b/i.test(rest) ? "yearly" : /\bonce\b/i.test(rest) ? "once" : "monthly";
    rest = rest.replace(/\b(weekly|monthly|yearly|once|every (week|month|year))\b/gi, " ").trim();
    const d = takeDate(rest) || takeDate("on the " + rest.replace(/^on\s+(the\s+)?/i, "").replace(/^(\d{1,2})$/, "$1th"));
    if (!d) return { say: "Add when " + cap(m[1]) + " is due, such as: on the 25th", run: () => say("Add a date, such as: bill rent 1800 on the 1st.") };
    return { say: "Bill: " + cap(m[1]) + ", " + money(amt) + ", " + REP[rep] + " from " + shortDay(d.k), run: () => addBill({ name: cap(m[1]), amt, due: d.k, rep, cat: guessBudget(m[1]) }) };
  }
  // ---- money ----
  if ((m = t.match(re("^(spent|paid|bought|saved?|invest(?:ed)?|earned|got|received)\\b(.*?)" + AMT() + "(?![\\d:])\\s*(.*)$")))) {
    const type = { sp: "spend", pa: "spend", bo: "spend", sa: "save", in: "invest" }[m[1].slice(0, 2).toLowerCase()] || "income", amt = amount(m[3]);
    const note = (m[2] + " " + m[4]).replace(/\s+/g, " ").trim().replace(/^(on|for|in|from|to)\s+/i, ""), cat = type === "spend" ? guessBudget(note) : "";
    if (amt > 0) return { say: TYPES[type] + " " + money(amt) + (type === "spend" ? ", " + (S.cats[cat]?.name || "Other") : "") + (note ? ", " + note : ""), run: () => addMoney(type, amt, cat, note) };
  }
  // ---- goals and deadlines ----
  if ((m = t.match(/^(exam|test|deadline|goal|submit|assignment|interview|presentation|due)\b[:\s]*(.*)$/i))) {
    const d = takeDate(t);
    if (d) {
      const name = cap(d.rest.replace(/^(deadline|goal|due)[:\s]+/i, "").replace(/\s+(by|on|due|for)$/i, "").trim() || m[1]);
      return { say: name + ", " + shortDay(d.k) + ", " + daysTo(d.k), run: () => addTarget({ name, date: d.k, need: 0 }) };
    }
  }
  // ---- people, habits and the journal ----
  if ((m = t.match(/^(?:called|call|talked (?:to|with)|met|saw|messaged|visited)\s+(.+)$/i))) {
    const l = m[1].toLowerCase(), p = Object.values(S.people).sort((a, b) => b.name.length - a.name.length).find((q) => l === q.name.toLowerCase() || l.startsWith(q.name.toLowerCase() + " ") || l.startsWith(q.name.toLowerCase() + ":"));
    if (p && !/^call\b.*\b(at|on|tomorrow)\b/i.test(t)) { const n = m[1].slice(p.name.length).replace(/^[\s,:-]+(about\s+)?/i, ""); return { say: "Talked with " + p.name + (n ? ": " + n : ""), run: () => talked(p.id, n) }; }
  }
  if ((m = t.match(/^(?:done|did|finished)\s+(.+)$/i))) {
    const w = m[1].toLowerCase(), near = (a, b) => a.length > 2 && b.length > 2 && (a.startsWith(b) || b.startsWith(a));
    const h = habitList().find((x) => x.name.toLowerCase().includes(w)) || habitList().find((x) => words(x.name).some((a) => a.length > 3 && words(w).some((b) => near(a, b))));
    if (h) return { say: "Tick off " + h.name, run: () => (isDone(today, h.id) ? say(h.name + " is already done today.") : A.habit(h.id)) };
  }
  if ((m = t.match(/^(?:note|journal)\s*[:,-]?\s+(.+)$/i))) return { say: "Add to today's journal", run: () => change(() => { const o = S.journal[today]?.text; S.journal[today] = { date: today, text: (o ? o + "\n" : "") + m[1], at: new Date().toISOString() }; }, "Added to your journal.") };

  // ---- anything else is a block of time ----
  const ev = takeEvery(t), d = ev ? null : takeDate(t);
  let n = ev ? ev.rest : d ? d.rest : t, s = null, l = null;
  if ((m = n.match(/\b(?:from\s+|at\s+)?(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?\s*(?:-|–|to|until)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?\b/i))) {
    s = clockTime(m[1], m[2], m[3] || (m[6] && +m[1] <= +m[4] && +m[1] !== 12 && !(+m[4] === 12) ? m[6] : null));
    const e = clockTime(m[4], m[5], m[6], s);
    // "9 to 5pm" means 09:00, not 21:00
    if (s != null && e != null && !m[3] && m[6] && s >= e) s = clockTime(m[1], m[2], "am");
    if (s != null && e != null && e !== s) { l = mod(e - s); n = n.replace(m[0], " "); } else s = null;
  }
  if (l == null && (m = n.match(/\b(\d{1,2})\s*h(?:ours?|rs?)?\s*(?:(\d{1,2})\s*(?:m(?:in(?:ute)?s?)?)?)?\b/i))) { l = m[1] * 60 + +(m[2] || 0); n = n.replace(m[0], " "); }
  else if (l == null && (m = n.match(/\b(\d{1,3})\s*m(?:in(?:ute)?s?)?\b/i))) { l = +m[1]; n = n.replace(m[0], " "); }
  if (s == null && ((m = n.match(/\bat\s+(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?\b/i)) || (m = n.match(/\b(\d{1,2})[:.](\d{2})\s*(am|pm)?\b/i)) || (m = n.match(/\b(\d{1,2})()\s*(am|pm)\b/i)))) { s = clockTime(m[1], m[2], m[3]); if (s != null) n = n.replace(m[0], " "); }
  n = n.replace(/\b(for|at|from|on)\s*$/i, "").replace(/\b(for|at|from)\s+(?=\s)/i, " ").replace(/\s+/g, " ").trim();
  if (!n) return { say: "Add a name for it", run: () => say("Add a name, such as: past paper 14:00 to 15:30.") };
  const known = Object.values(S.tasks).find((x) => x.name.toLowerCase() === n.toLowerCase());
  l = Math.min(1440, l ? Math.max(15, Math.round(l / 15) * 15) : known?.mins || 60);
  if (s != null) s = mod(Math.round(s / 15) * 15);
  const name = known?.name || cap(n).slice(0, 40), cat = known?.cat || guessCat(n);
  const k = ev ? (ev.days.includes(dow(today)) ? today : nextDow(ev.days.slice().sort((a, b) => ((a - dow(today) + 7) % 7) - ((b - dow(today) + 7) % 7))[0])) : d ? d.k : U.vd;
  const inWay = s != null ? clash(dayOf(k), s, l)[0] : null, when = ev ? daysText(ev.days) : k === U.vd && !d ? (k === today ? "" : dayName(k)) : dayName(k);
  return {
    cat, say: name + ", " + dur(l) + (s != null ? " at " + hm(s) : ", next free gap") + (when ? ", " + when.replace(/^(Today|Tomorrow|Yesterday)$/, (x) => x.toLowerCase()) : "") + (inWay ? ". " + inWay.name + " is there, so it goes in the next free gap" : ""),
    run: () => { U.vd = k; U.tab = "day"; place(taskFor(name, cat, l), s, l, ev?.days); },
  };
}
