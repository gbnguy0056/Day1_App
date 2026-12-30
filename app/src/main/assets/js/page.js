/* Draws the planner page. */
const opt = (list, sel) => list.map(([v, n]) => `<option value="${esc(v)}"${String(v) === String(sel ?? "") ? " selected" : ""}>${esc(n)}</option>`).join("");
const lenOpt = (m) => opt((LENS.includes(m) ? LENS : [...LENS, m].sort((a, b) => a - b)).map((x) => [x, dur(x)]), m);
const fld = (id, lab, inner, cls) => `<label class="fld ${cls || ""}" for="${id}"><span>${lab}</span>${inner}</label>`;
const btn = (act, text, cls, extra) => `<button type="button" class="${cls || "btn"}" data-do="${act}" ${extra || ""}>${text}</button>`;
const bar = (p, c) => `<div class="bar"${c ? ` style="--c:var(--${c})"` : ""}><i style="width:${p}%"></i></div>`;
const more = (id, title, body) => `<details id="${id}"><summary>${title}</summary><div class="stack">${body}</div></details>`;
const nameForm = (kind, lab, ph) => `<form data-form="${kind}" class="form one">${fld(kind + "-n", lab, `<input id="${kind}-n" name="name" data-keep required maxlength="40" placeholder="${ph}" autocomplete="off">`)}<button class="pri">Add</button></form>`;
const X = '<svg viewBox="0 0 30 30" aria-hidden="true"><path d="M6,7Q14,13 25,24M24,6Q15,16 6,25"/></svg>';

const isLocked = (id) => !!PHONE?.hasPin() && S.set.lock.includes(id) && !U.open;
const pinForm = (id) => `<form data-form="pin" class="form one">${fld("pin-" + id, "Locked. Enter your PIN", `<input id="pin-${id}" name="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="off" required>`)}<button class="pri">Unlock</button></form><p class="warn" role="alert">${esc(U.pinMsg)}</p>${btn("forgotpin", "Forgot PIN", "x")}`;
const sec = (id, note, body) => { const s = SECTIONS.find((x) => x.id === id), t = id === "trn" && !isLocked(id) ? planOf(today).name : s.n; if (S.set.off.includes(id)) return ""; const shut = isLocked(id); return `<section id="${id}" class="${groupOf(id) === U.tab ? "cur" : ""}" aria-label="${esc(s.n)}"><h2>${esc(t)}${note && !shut ? `<span>${note}</span>` : ""}</h2>${shut ? pinForm(id) : body()}</section>`; };

// ---- the hours of the day ----
function schedule() {
  const o = ordered(), a0 = Math.floor(dayStart() / 60) * 60, y = (m) => mod(m - a0), sl = o.filter((b) => b.cat === "sleep").pop();
  const end = sl && y(sl.start) > 600 ? y(sl.start) + 60 : 1440, n = Math.min(24, Math.ceil(end / 60)), now = y(nowMin());
  let h = "";
  for (let i = 0; i < n; i++) h += `<button type="button" class="h" style="top:${i * 60}px" data-do="write:${mod(a0 + i * 60)}" aria-label="Write something at ${hm(a0 + i * 60)}">${hm(a0 + i * 60)}</button>`;
  o.forEach((b) => {
    const t = y(b.start), l = Math.min(b.mins, n * 60 - t);
    if (t >= n * 60) return;
    h += `<button type="button" class="bk${l <= 20 ? " s" : ""}${U.sel === b.id ? " on" : ""}" data-b="${esc(b.id)}" style="--c:var(--${b.cat});top:${t}px;height:${l - 2}px" aria-label="${esc(b.name)}, ${hm(b.start)} to ${hm(b.start + b.mins)}"><span class="hand">${esc(b.name)}${b.rep ? '<svg class="rp" viewBox="0 0 17 15" aria-label="repeats"><path d="M2 7V5a2 2 0 0 1 2-2h10M11 .5 14 3l-3 2.500M15 8v2a2 2 0 0 1-2 2H3M6 9.500 3 12l3 2.500"/></svg>' : ""}</span><span>${l <= 20 ? "" : hm(b.start) + " to " + hm(b.start + b.mins)}</span></button>`;
  });
  return `<div class="sch" id="sch" data-n="${n}" style="height:${n * 60}px">${h}${U.vd === today && now < n * 60 ? `<div class="nw" style="top:${now}px"></div>` : ""}</div>`;
}
function weekStrip() {
  const d0 = addDays(U.vd, -((dow(U.vd) + 6) % 7));
  return `<div class="ws">${btn("vd:-7", "‹", "wa", 'aria-label="Week before"')}${Array.from({ length: 7 }, (_, i) => { const k = addDays(d0, i); return `<button type="button" data-do="vd:${k}" aria-pressed="${k === U.vd}" class="${k === today ? "t" : ""}${dayOf(k).some((b) => b.cat !== "sleep") ? " f" : ""}" aria-label="${fmtDay(k)}">${"MTWTFSS"[i]}<b>${+k.slice(8)}</b></button>`; }).join("")}${btn("vd:7", "›", "wa", 'aria-label="Week after"')}</div>`;
}
function dayBody() {
  const a = advice(), bl = blocks(), busy = bl.filter((b) => b.cat !== "sleep").length, tasks = byOrder(S.tasks), here = new Set(bl.map((b) => b.task)), evening = nowMin() >= 1080 || nowMin() < 240;
  const due = goalList().filter((g) => !g.done && g.date === U.vd);
  return `${weekStrip()}${U.vd !== today ? `<p class="row">${btn("vd:" + today, "Back to today")}</p>` : ""}${due.map((g) => `<p><b class="mark">${esc(g.name)}</b> is ${U.vd === today ? "today" : "on this day"}.</p>`).join("")}
  ${schedule()}
  <p class="gap">${a.heavy.length ? a.heavy.map(esc).join(" ") : !busy ? "Tap an hour, or type in the line at the top, to plan " + (U.vd === today ? "today" : "this day") + "." : a.missing.length ? "There's no time for " + a.missing.join(" or ") + " yet." : "A balanced day. You could repeat this one."}${busy ? ` Work fills ${a.load}% of a 10 hour limit.` : ""}</p>
  ${U.vd === today && (evening || S.log[today]) ? `<h3>Did the day go to plan?</h3><div class="row">${Object.entries(LIVED).map(([k, n]) => btn("log:" + k, n, "btn", `aria-pressed="${S.log[today]?.lived === k}"`)).join("")}</div>${evening && !dayOf(addDays(today, 1)).some((b) => b.cat !== "sleep") ? `<p class="gap row">${btn("vd:" + addDays(today, 1), "Plan tomorrow", "pri")}</p>` : ""}` : ""}
  ${tasks.length ? `<h3>Quick add</h3><div class="chips">${tasks.slice().sort((x, z) => here.has(x.id) - here.has(z.id)).slice(0, 12).map((t) => btn("put:" + t.id, esc(t.name) + ", " + dur(t.mins), "chip", `style="--c:var(--${t.cat})"`)).join("")}</div>` : ""}
  ${more("tk", "New or saved tasks, copy, clear", `<form data-form="task" class="form">${fld("t-name", "New task", '<input id="t-name" name="name" data-keep required maxlength="40" placeholder="Past paper" autocomplete="off">')}${fld("t-cat", "Kind", `<select id="t-cat" name="cat" data-keep>${opt(Object.entries(CATS).map(([k, c]) => [k, c.n]), "deep")}</select>`)}${fld("t-mins", "Length", `<select id="t-mins" name="mins" data-keep>${lenOpt(60)}</select>`)}<button class="pri">Add</button></form>
    ${tasks.map((t) => `<div class="line"><span class="hand">${esc(t.name)}</span><span>${dur(t.mins)}</span>${btn("deltask:" + t.id, "Delete", "x", `aria-label="Delete ${esc(t.name)}"`)}</div>`).join("")}<div class="row">${btn("copy", "Copy the last planned day")}${btn("clear", "Clear this day")}</div>`)}`;
}
function blockEditor() {
  const b = findB(U.sel);
  if (!b) return "";
  const r = S.repeats[b.rep], moved = r && (r.start !== b.start || r.mins !== b.mins), goals = goalList().filter((g) => !g.done || g.id === b.goal);
  return `<div class="pop" role="dialog" aria-label="${esc(b.name)}"><h2><span class="hand big">${esc(b.name)}</span>${btn("close", "Close", "x")}</h2>
  <div class="form two">${fld("b-start", "Starts", `<input id="b-start" type="time" step="900" value="${hm(b.start)}" data-set="start:${b.id}">`)}${fld("b-mins", "Length", `<select id="b-mins" data-set="mins:${b.id}">${lenOpt(b.mins)}</select>`)}</div>
  <div><p class="lab">Repeats on</p><div class="dd">${[1, 2, 3, 4, 5, 6, 0].map((d) => btn("rep:" + b.id + ":" + d, DAYS[d][0], "", `aria-pressed="${!!r?.days.includes(d)}" aria-label="Every ${DAYS[d]}"`)).join("")}</div></div>
  ${moved ? btn("repall:" + b.id, "Use this time every week") : ""}
  ${goals.length ? fld("b-goal", "Counts towards", `<select id="b-goal" data-set="goalof:${b.id}">${opt([["", "No goal"], ...goals.map((g) => [g.id, g.name])], b.goal)}</select>`) : ""}
  <div class="row">${btn("late:" + b.id, "15 more minutes")}${btn("side:" + b.id, "Counts as: " + SIDE[sideOf(b)].toLowerCase())}${btn("rm:" + b.id, "Remove")}${r ? btn("repstop:" + b.id, "Stop repeating") : ""}</div></div>`;
}

// ---- the sections ----
const B = {
  goal() {
    const l = goalList(), open = l.filter((g) => !g.done), done = l.filter((g) => g.done);
    const row = (g) => { const t = goalTime(g), n = daysBetween(today, g.date), h = (m) => dur(m) || "0m"; return `<div class="item"><div class="r1"><span class="hand big${n <= 3 && !g.done ? " mark" : ""}">${esc(g.name)}</span><span>${daysTo(g.date)}</span></div><p>${shortDay(g.date)}. ${h(t.past)} done, ${h(t.ahead)} planned${g.need ? " of " + g.need + "h" : ""}.</p>${g.need ? `<div class="bar two"><i style="width:${pct(t.past, g.need * 60)}%"></i><u style="left:${pct(t.past, g.need * 60)}%;width:${Math.min(100 - pct(t.past, g.need * 60), pct(t.ahead, g.need * 60))}%"></u></div>` : ""}${!g.done && g.need && n > 0 && t.past + t.ahead < g.need * 60 ? `<p>Plan about ${dur(Math.ceil((g.need * 60 - t.past - t.ahead) / n / 5) * 5)} a day to get there.</p>` : ""}<div class="row">${btn("gdone:" + g.id, g.done ? "Open again" : "Done", g.done ? "btn" : "pri")}</div>${more("gx-" + g.id, "Change", `<div class="form two">${fld("gd-" + g.id, "Date", `<input id="gd-${g.id}" type="date" value="${g.date}" data-set="gdate:${g.id}">`)}${fld("gn-" + g.id, "Hours it needs", `<input id="gn-${g.id}" type="number" min="0" step="0.5" inputmode="decimal" value="${g.need || ""}" data-set="need:${g.id}">`)}</div>${btn("gdel:" + g.id, "Delete")}`)}</div>`; };
    return `${open.map(row).join("") || "<p>Add an exam, an assignment or anything with a date. Blocks you link to it count towards its hours.</p>"}${done.length ? more("gdn", plural(done.length, "goal") + " done", done.map(row).join("")) : ""}
    ${more("gnew", "Add a goal or deadline", `<form data-form="target" class="form">${fld("g-name", "Name", '<input id="g-name" name="name" data-keep required maxlength="50" placeholder="Databases exam" autocomplete="off">')}${fld("g-date", "Date", `<input id="g-date" name="date" type="date" data-keep required min="${today}">`)}${fld("g-need", "Hours it needs", '<input id="g-need" name="need" type="number" min="0" step="0.5" inputmode="decimal" data-keep placeholder="Optional">')}<button class="pri">Add</button></form>`)}`;
  },
  hab() {
    const l = habitList(), ds = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
    const cls = (i) => (i < 7 ? "o" : "");
    return `${l.length ? `<table class="hg"><thead><tr><th scope="col">Habit</th>${ds.map((k, i) => `<th scope="col" class="${cls(i)}">${+k.slice(8)}</th>`).join("")}<th scope="col">Run</th></tr></thead><tbody>${l.map((h) => `<tr><th scope="row" class="hand">${esc(h.name)}</th>${ds.map((k, i) => `<td class="${cls(i)}${k === today ? " t" : ""}"><button type="button" data-do="habit:${h.id}:${k}" aria-pressed="${isDone(k, h.id)}" aria-label="${esc(h.name)}, ${fmtDay(k)}">${isDone(k, h.id) ? X : ""}</button></td>`).join("")}<td class="hand">${habitRun(h.id).cur}</td></tr>`).join("")}</tbody></table>` : "<p>Add something small you want to do every day. Tick it off here and watch the run grow.</p>"}
    ${more("hx", l.length ? "Add or delete a habit" : "Add a habit", nameForm("habit", "New habit", "Read 20 pages") + l.map((h) => `<div class="line"><span class="hand">${esc(h.name)}</span><span>Best run ${habitRun(h.id).best}</span>${btn("delhabit:" + h.id, "Delete", "x", `aria-label="Delete ${esc(h.name)}"`)}</div>`).join(""))}`;
  },
  trn() {
    const q = session();
    return `${q.ex.map((e) => `<div class="ex"><div><b>${e.n}</b><br>${e.label}${e.time ? ", done in " + clock(e.time) : ""}</div><div class="sets">${Array.from({ length: e.sets }, (_, i) => `<button type="button" class="set" data-do="set:${e.k}:${i}" aria-pressed="${e.did > i}" aria-label="${esc(e.n)}, set ${i + 1}">${i + 1}</button>`).join("")}</div>${e.timed ? btn("timer:" + e.k, e.unit === "km" ? "Start stopwatch" : "Start " + target(e) + " " + e.unit + " timer", "btn full") : ""}</div>`).join("")}
    <p class="gap">${q.r.complete ? "Session complete. Rest well. " : ""}Training level ${trainLevel()}, ${plural(trainRun(), "day")} in a row. ${strengths()}. Stop if anything hurts.</p>
    ${more("tx", "Change training", `<div class="form two">${fld("swap", "Do this today instead", `<select id="swap" data-set="swap">${opt(PLAN.map((p, i) => [i, p.name]), PLAN.indexOf(q.p))}</select>`)}${fld("rest", "Rest between sets", `<select id="rest" data-set="rest">${opt([[0, "No timer"], [30, "30 seconds"], [60, "1 minute"], [90, "90 seconds"], [120, "2 minutes"]], S.meta.rest)}</select>`)}</div>`)}`;
  },
  ppl() {
    const l = peopleList();
    return `${l.map((p) => { const n = talkIn(p), o = !S.set.off.includes("owe") && !isLocked("owe") ? owedWith(p.name) : 0, c = phoneNo(p); return `<div class="item"><div class="r1"><span class="hand big${n <= 0 ? " mark" : ""}">${esc(p.name)}</span><span>${talkText(n)}</span></div><p>${esc(p.group)}, ${everyN(p.every)}.${o ? ` ${o > 0 ? "Owes you " : "You owe "}${esc(money(Math.abs(o)))}.` : ""}${p.notes ? " " + esc(p.notes) : ""}</p><div class="row">${btn("talk:" + p.id, "We talked", n <= 0 ? "pri" : "btn")}${c ? `<a class="btn" href="tel:+${c}">Call</a><a class="btn" href="https://wa.me/${c}" target="_blank" rel="noopener">WhatsApp</a>` : ""}</div>${more("pd-" + p.id, "Notes and history", `${fld("tk-" + p.id, "What did you talk about?", `<input id="tk-${p.id}" data-keep maxlength="200" placeholder="Then tap We talked" autocomplete="off">`)}${fld("pn-" + p.id, "Notes", `<textarea id="pn-${p.id}" rows="2" data-set="notes:${p.id}">${esc(p.notes)}</textarea>`)}${fld("pe-" + p.id, "Catch up", `<select id="pe-${p.id}" data-set="every:${p.id}">${opt(EVERY.some((x) => x[0] === p.every) ? EVERY : [...EVERY, [p.every, everyN(p.every)]], p.every)}</select>`)}${p.log.slice(0, 10).map((x) => `<p>${shortDay(x.date)}${x.note ? `: <span class="hand">${esc(x.note)}</span>` : ""}</p>`).join("")}${btn("delperson:" + p.id, "Delete " + esc(p.name))}`)}</div>`; }).join("") || "<p>Add the people who matter to you and how often you'd like to talk.</p>"}
    ${more("pa", "Add someone", `<form data-form="person" class="form">${fld("p-name", "Name", '<input id="p-name" name="name" data-keep required maxlength="40" autocomplete="off">')}${fld("p-phone", "Phone", '<input id="p-phone" name="phone" data-keep type="tel" maxlength="20" autocomplete="off">')}${fld("p-group", "Group", `<select id="p-group" name="group" data-keep>${opt(GROUPS.map((g) => [g, g]))}</select>`)}${fld("p-every", "Catch up", `<select id="p-every" name="every" data-keep>${opt(EVERY, 30)}</select>`)}${fld("p-notes", "Notes", '<input id="p-notes" name="notes" data-keep maxlength="400" placeholder="Birthday, what matters to them" autocomplete="off">', "full")}<button class="pri">Add person</button></form>`)}`;
  },
  mny() {
    const m = month(), g = S.goals, l = monthEntries(), soon = S.set.off.includes("bil") || isLocked("bil") ? 0 : billsLeft(), cats = catList();
    return `<div class="tot">${[["Saved", m.save, g.save ? "of " + money(g.save) : "no goal yet"], ["Invested", m.invest, g.invest ? "of " + money(g.invest) : "no goal yet"], ["Spent", m.spend, m.budget ? "of " + money(m.budget) : "no budget yet"], ["Left", m.left, "of " + money(m.income)]].map((x) => `<div>${x[0]}<span class="hand${x[0] === "Left" && m.left < 0 ? " warn" : ""}">${esc(money(x[1]))}</span><small>${esc(x[2])}</small></div>`).join("")}</div>
    ${soon ? `<p class="gap">${esc(money(soon))} of bills still to come this month, which leaves <b>${esc(money(m.left - soon))}</b>.</p>` : ""}
    <table class="led"><tbody>${l.slice(0, U.more ? 999 : 6).map((x) => `<tr><td>${+x.date.slice(8)}</td><td><span class="hand">${esc(x.note || entryName(x))}</span>${x.note ? " " + esc(entryName(x)) : ""}</td><td class="hand">${x.type === "spend" ? "−" : "+"}${esc(money(x.amt))}</td><td>${btn("delentry:" + x.id, "Delete", "x", `aria-label="Delete ${esc(x.note || entryName(x))}, ${esc(money(x.amt))}"`)}</td></tr>`).join("") || "<tr><td>Nothing logged this month yet.</td></tr>"}</tbody></table>${l.length > 6 ? btn("more", U.more ? "Show fewer" : "Show all " + l.length, "x") : ""}
    ${more("mf", "Add money", `<form data-form="money" class="form"><div class="seg" role="radiogroup" aria-label="Kind">${Object.entries(TYPES).map(([k, n]) => `<label><input type="radio" name="type" value="${k}" id="ty-${k}" data-set="mt"${k === U.mt ? " checked" : ""}><span>${n}</span></label>`).join("")}</div>${fld("m-amt", "Amount" + (cur() ? " in " + esc(cur()) : ""), '<input id="m-amt" name="amt" data-keep type="number" inputmode="decimal" min="0" step="0.01" required placeholder="0">')}${U.mt === "spend" ? fld("m-cat", "Category", `<select id="m-cat" name="cat" data-keep>${opt([...cats.map((c) => [c.id, c.name]), ["", "Other"]], cats[0]?.id)}</select>`) : ""}${fld("m-note", "Note", '<input id="m-note" name="note" data-keep maxlength="60" autocomplete="off">')}<button class="pri">Add</button></form>`)}
    ${cats.length ? `<h3>Budget</h3>` : ""}${cats.map((c) => { const s = m.byCat[c.id] || 0, o = c.limit > 0 && s > c.limit; return `<div class="bud"><span>${esc(c.name)}</span><span class="${o ? "warn" : ""}">${o ? "Over by " + esc(money(s - c.limit)) : esc(money(s)) + (c.limit ? " of " + esc(money(c.limit)) : "")}</span>${c.limit ? bar(pct(s, c.limit), o ? "red" : "pen") : ""}</div>`; }).join("")}
    ${more("mg", "Set limits and monthly goals", `${cats.map((c) => `<div class="line">${fld("l-" + c.id, esc(c.name) + ", monthly limit", `<input id="l-${c.id}" type="number" min="0" inputmode="decimal" value="${c.limit || ""}" data-set="limit:${c.id}">`)}${btn("delcat:" + c.id, "Delete", "x", `aria-label="Delete ${esc(c.name)}"`)}</div>`).join("")}${nameForm("cat", "New category", "School")}<div class="form two">${fld("g-s", "Save each month", `<input id="g-s" type="number" min="0" inputmode="decimal" value="${g.save || ""}" data-set="goal:save">`)}${fld("g-i", "Invest each month", `<input id="g-i" type="number" min="0" inputmode="decimal" value="${g.invest || ""}" data-set="goal:invest">`)}</div>`)}
    ${g.save || g.invest ? `<div class="yr">${yearMonths().map((x) => `<div class="${x.st}" title="${x.n}: ${MONTH_STATE[x.st]}">${x.n}</div>`).join("")}</div><p>Filled months met both goals, half-filled met one, crossed out met neither.</p>` : ""}`;
  },
  bil() {
    return `${billList().map((b) => { const n = daysBetween(today, b.due); return `<div class="item"><div class="r1"><span class="hand big${n <= 1 ? " mark" : ""}">${esc(b.name)}</span><span class="hand">${esc(money(b.amt))}</span></div><p>${n < 0 ? `<b class="warn">Overdue, ${daysTo(b.due)}</b>` : "Due " + daysTo(b.due)}, ${shortDay(b.due)}, ${REP[b.rep]}.</p><div class="row">${btn("pay:" + b.id, "Paid", n <= 1 ? "pri" : "btn")}${btn("delbill:" + b.id, "Delete", "x", `aria-label="Delete ${esc(b.name)}"`)}</div></div>`; }).join("") || "<p>Add rent, subscriptions and loan payments. Paying one logs the spending and sets the next date.</p>"}
    ${more("bn", "Add a bill", `<form data-form="bill" class="form">${fld("bi-n", "Name", '<input id="bi-n" name="name" data-keep required maxlength="40" placeholder="Rent" autocomplete="off">')}${fld("bi-a", "Amount", '<input id="bi-a" name="amt" data-keep type="number" inputmode="decimal" min="0" step="0.01" required>')}${fld("bi-d", "Next due", '<input id="bi-d" name="due" data-keep type="date" required>')}${fld("bi-r", "Repeats", `<select id="bi-r" name="rep" data-keep>${opt(Object.entries(REP), "monthly")}</select>`)}<button class="pri">Add bill</button></form>`)}`;
  },
  owe() {
    const l = owedList(), names = [...new Set(Object.values(S.people).map((p) => p.name))];
    const row = (o) => `<div class="item"><div class="r1"><span class="hand big${o.due && o.due <= today ? " mark" : ""}">${esc(o.who)}</span><span class="hand">${esc(money(owedLeft(o)))}</span></div><p>${o.dir === "in" ? "Owes you" : "You owe them"}${o.note ? ", " + esc(o.note) : ""}. Since ${shortDay(o.date)}${o.due ? ", due " + daysTo(o.due) : ""}${o.pays.length ? ", " + esc(money(o.amt - owedLeft(o))) + " paid so far" : ""}.</p><div class="row">${btn("settle:" + o.id, "Settled")}${btn("delowed:" + o.id, "Delete", "x", `aria-label="Delete, ${esc(o.who)}"`)}</div>${more("ox-" + o.id, "Part payment", `<div class="line">${fld("pt-" + o.id, "Amount paid", `<input id="pt-${o.id}" data-keep type="number" inputmode="decimal" min="0" step="0.01">`)}${btn("part:" + o.id, "Log it", "pri")}</div>`)}</div>`;
    return `${l.map(row).join("") || "<p>Keep track of money you've lent or borrowed. Try typing “Neo owes me 200 for lunch” at the top.</p>"}
    ${more("on", "Add money owed", `<form data-form="owed" class="form">${fld("ow-w", "Who", `<input id="ow-w" name="who" data-keep required maxlength="40" list="names" autocomplete="off"><datalist id="names">${names.map((n) => `<option value="${esc(n)}">`).join("")}</datalist>`)}${fld("ow-a", "Amount", '<input id="ow-a" name="amt" data-keep type="number" inputmode="decimal" min="0" step="0.01" required>')}${fld("ow-k", "Which way", `<select id="ow-k" name="dir" data-keep>${opt([["in", "They owe me"], ["out", "I owe them"]])}</select>`)}${fld("ow-d", "Due, if agreed", '<input id="ow-d" name="due" data-keep type="date">')}${fld("ow-n", "Note", '<input id="ow-n" name="note" data-keep maxlength="60" autocomplete="off">', "full")}<button class="pri">Add</button></form>`)}`;
  },
  jrn() {
    const k = U.jd, e = S.journal[k], f = journalFind();
    return `<p>${promptOf(k)}</p><textarea class="jt" id="jt" data-journal="${k}" aria-label="Journal, ${fmtDay(k)}">${esc(e?.text)}</textarea><div class="row apart"><div class="row">${btn("jd:-1", "Day before")}${k < today ? btn("jd:1", "Day after") : ""}</div><span data-words>${e ? plural(wordCount(e.text), "word") + ", saved" : ""}</span></div>
    ${sameDayBefore(k).map((x) => `<h3>On this day in ${x.slice(0, 4)}</h3><p class="hand">${esc(S.journal[x].text)}</p>`).join("")}
    ${more("lb", "Look back", `<input type="search" id="jq" data-q aria-label="Search your journal" placeholder="Search" value="${esc(U.q)}">${f.slice(0, 20).map((x) => `<button type="button" class="je" data-do="jd:${x}">${shortDay(x)}<span class="hand">${esc(S.journal[x].text)}</span></button>`).join("") || `<p>${U.q ? "No entry mentions that." : "Your entries will be listed here."}</p>`}`)}`;
  },
  jny() {
    const h = chapter(), t = split2(dayOf(today)), ph = phaseOf(today), n = nightRun(), pics = Object.values(S.vision).sort((a, b) => a.order - b.order);
    return `${h.p.nowDesc || h.p.laterDesc ? `<p>${esc(h.p.nowDesc)}${h.p.laterDesc ? ` Then ${esc(h.p.later)}: ${esc(h.p.laterDesc)}` : ""}</p>` : `<p>Write what this chapter of your life is about in Settings, under About you.</p>`}
    <div class="row apart gap"><b>${U.ly}: ${plural(n.cur, "night")} logged in a row, best ${n.best}</b><div class="row">${btn("ly:-1", U.ly - 1)}${U.ly < +today.slice(0, 4) ? btn("ly:1", U.ly + 1) : ""}</div></div>
    <div class="yg">${logYear(U.ly).map((m) => `<div><span>${m.n}</span>${m.days.map((d) => `<i class="${d.st}" title="${shortDay(d.k)}${DAY_STATE[d.st] ? ": " + DAY_STATE[d.st] : ""}"></i>`).join("")}</div>`).join("")}</div>
    <div class="key"><span><i class="hit"></i>To plan, and on target</span><span><i class="below"></i>Below target</span><span><i class="missed"></i>Not to plan</span></div>
    <div class="back"><div><h3>Build and people time today</h3>${t.share != null ? `<div class="bar split"><i style="width:${t.share}%"></i></div><p>${t.share}% build, ${100 - t.share}% people. ${onTarget(t.share, today) ? "On target" : "Below target"} for ${esc(ph.name)}: at least ${ph.min}% ${ph.side === "B" ? "build" : "people"}.</p>` : "<p>Plan some blocks to see the split.</p>"}
    <h3>The last 7 days</h3>${weekReview().map((x) => `<div class="line"><span>${x.n}</span><span class="hand">${dur(x.avg)} of ${dur(x.base)}</span></div>`).join("")}</div>
    <div><h3>Vision board</h3>${pics.map((v) => `<figure><img src="${v.src}" alt="${esc(v.cap || "Vision board picture")}"><figcaption><input id="cap-${v.id}" aria-label="Caption" placeholder="Caption" value="${esc(v.cap)}" data-set="cap:${v.id}">${btn("delpic:" + v.id, "Delete")}</figcaption></figure>`).join("")}<input type="file" id="vfile" accept="image/*" hidden>${btn("vadd", "Add a picture")}</div>
    <div><h3>Share your progress</h3><p>A picture with your level, streaks and goals. No amounts, names or journal.</p>${btn("share", "Make the picture")}${U.shot ? `<img class="shot" src="${U.shot}" alt="Your progress picture">` : ""}</div></div>`;
  },
};
const NOTE = {
  day: () => (U.vd === today ? "" : dayName(U.vd) + ", ") + dur(advice().free) + " free", goal: () => { const g = goalList().find((x) => !x.done && x.date >= today); return g ? "Next " + daysTo(g.date) : ""; }, hab: () => { const l = habitList(); return l.length ? l.filter((h) => isDone(today, h.id)).length + " of " + l.length + " today" : ""; }, trn: () => { const q = session(); return q.got + " of " + q.all + " sets"; },
  ppl: () => { const n = peopleList().filter((p) => talkIn(p) <= 0).length; return n ? n + " to talk to" : ""; }, mny: () => MON[+today.slice(5, 7) - 1], bil: () => { const n = billsLeft(); return n ? esc(money(n)) + " left this month" : ""; },
  owe: () => { const t = owedList().reduce((s, o) => s + (o.dir === "in" ? 1 : -1) * owedLeft(o), 0); return owedList().length ? (t >= 0 ? "You're owed " : "You owe ") + esc(money(Math.abs(t))) : ""; }, jrn: () => (U.jd === today ? "Today" : shortDay(U.jd)), jny: () => { const h = chapter(); return esc(h.p.now) + ", year " + (h.i + 1) + " of " + h.n; },
};

const EXAMPLES = ["past paper 16:30 to 17:15", "gym every mon and wed 17:00", "spent 45 lunch", "exam databases 14 Feb", "Neo owes me 200", "bill rent 1800 on the 1st", "tomorrow call the bank 10:00", "note: slept well"];
function hint() {
  const q = $("q");
  if (!q) return;
  const p = parseLine(q.value);
  $("hint").innerHTML = p ? `Adds: <span class="hand"${p.cat ? ` style="background:var(--${p.cat});color:var(--hp);padding:0 6px"` : ""}>${esc(p.say)}</span>` : `Also try <span class="hand">${EXAMPLES[(+today.slice(8) + 1) % 8]}</span> or <span class="hand">${EXAMPLES[(+today.slice(8) + 4) % 8]}</span>`;
}

function drawPage() {
  const L = level(), c = current(), d = at(today), tabs = SECTIONS.filter((s) => !S.set.off.includes(s.id)).filter((s, i, l) => l.findIndex((x) => groupOf(x.id) === groupOf(s.id)) === i), col = (n) => SECTIONS.filter((s) => s.col === n).map((s) => sec(s.id, NOTE[s.id](), s.id === "day" ? dayBody : B[s.id])).join("");
  const busy = dayOf(today).some((b) => b.cat !== "sleep");
  if (!tabs.some((s) => groupOf(s.id) === U.tab)) U.tab = "day";
  $("app").className = "page" + (U.tab === "day" ? "" : " inner");
  $("app").innerHTML = `<header class="top"><h1>${d.getDate()}</h1><b>${d.toLocaleDateString("en-GB", { weekday: "long" })}, ${d.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}</b>${btn("view:settings", "Settings", "x gear")}<p class="hand">${esc(prefs().why)}</p><div class="lv">Level ${L.L}, ${L.title}, ${L.got} of ${L.need} XP${bar(pct(L.got, L.need))}</div></header>
  <div class="quick"><form data-form="quick" autocomplete="off"><input id="q" name="q" data-keep aria-label="Write anything" aria-describedby="hint" placeholder="Write anything" autocapitalize="off" enterkeyhint="done"><button class="pri">Add</button></form><p id="hint" aria-live="polite"></p></div>
  ${damaged.length ? `<p class="warn">Part of your data couldn't be read, so the last good version was used. Settings, Backup has older copies.</p>` : ""}
  ${busy ? `<div class="nowbar" style="--c:var(--${c.b.gap ? "care" : c.b.cat})"><p><span class="hand big">${c.b.gap ? "Free time" : esc(c.b.name)}</span> ${dur(Math.max(1, c.left))} left${c.next ? ", then " + esc(c.next.name) : ""}</p>${c.b.gap || c.b.cat === "sleep" ? "" : btn("latenow:" + c.b.id, "15 more minutes")}</div>` : ""}
  <nav class="idx" aria-label="Jump to">${tabs.map((s) => `<a href="#${s.id}" style="--c:var(--${s.c})" data-do="jump:${s.id}" aria-current="${groupOf(s.id) === U.tab}">${s.tab}</a>`).join("")}</nav>
  <main class="spread"><div class="col">${col(0)}</div><div class="col">${col(1)}</div><div class="col">${col(2)}</div></main><div class="last">${col(3)}</div>${blockEditor()}`;
  hint();
}

function shareCard() {
  const c = document.createElement("canvas"), x = c.getContext("2d"), [paper, p0, w0] = paletteOf(isDark()), ink = readable(p0, paper), pen = readable(w0, paper), st = getComputedStyle(document.documentElement), pf = st.getPropertyValue("--pf"), hf = st.getPropertyValue("--hf");
  c.width = 1080; c.height = 1620;
  const t = (s, X_, Y, z, f, col, al) => { x.font = `700 ${z}px ${f}`; x.fillStyle = col; x.textAlign = al || "left"; x.fillText(s, X_, Y, al === "right" ? 420 : 900); };
  x.fillStyle = paper; x.fillRect(0, 0, 1080, 1620);
  const L = level(), h = chapter(), m = month(), g = S.goals;
  t(String(+today.slice(8)), 76, 250, 230, pf, ink); t(fmtDay(today, { weekday: "long" }), 370, 160, 62, pf, ink); t(fmtDay(today, { month: "long", year: "numeric" }), 370, 236, 54, pf, ink);
  t("Level " + L.L + ", " + L.title, 84, 370, 60, hf, pen); t(h.p.now + ", year " + (h.i + 1) + " of " + h.n, 84, 440, 46, hf, pen);
  let y = 560;
  const line = (Y) => { x.fillStyle = mix(paper, ink, 0.3); x.fillRect(76, Y, 928, 3); };
  habitList().slice(0, 6).forEach((a) => { t(a.name, 84, y, 54, hf, pen); t(plural(habitRun(a.id).cur, "day"), 996, y, 60, hf, pen, "right"); line(y + 28); y += 112; });
  [["Saved this month", g.save, m.save], ["Invested this month", g.invest, m.invest]].forEach(([n, goal, v]) => { if (!goal || isLocked("mny")) return; y += 10; t(n, 84, y, 42, pf, ink); t(pct(v, goal) + "%", 996, y, 46, hf, pen, "right"); x.strokeStyle = ink; x.lineWidth = 4; x.strokeRect(84, y + 24, 912, 30); x.fillStyle = pen; x.fillRect(86, y + 26, 9.08 * pct(v, goal), 26); y += 130; });
  t("Day 1", 84, 1550, 52, pf, ink);
  return c;
}
