/* The settings page, the PIN, backups and the first-run page. */
const tog = (act, on, name, note) => `<div class="tog"><div><b>${name}</b>${note ? `<br>${note}` : ""}</div>${btn(act, on ? "On" : "Off", "btn sw", `role="switch" aria-checked="${!!on}" aria-label="${esc(name)}"`)}</div>`;
const NAMES = { "smtp.gmail.com": ["Gmail", 465], "smtp.mail.yahoo.com": ["Yahoo", 465], "smtp.mail.me.com": ["iCloud", 587], other: ["Another provider", 465] };
let EM = { busy: "", msg: "", ok: false, edit: false, host: "smtp.gmail.com" }, RS = { step: "", msg: "", data: null };

function setLook() {
  const t = theme(), i = isDark() ? "d" : "l", part = U.part ?? null;
  const card = (k, n, c) => `<button type="button" class="look" data-do="look:${k}" aria-pressed="${t.set === k}" style="background:${c[0]};color:${c[1]};border-color:${t.set === k ? c[1] : mix(c[0], c[1], 0.35)}"><b>${esc(n)}</b><span style="color:${c[2]}">Handwriting</span><i style="background:${mix(c[0], c[1], 0.3)}"></i></button>`;
  const own_ = t.own || { l: LOOKS.red.l, d: LOOKS.red.d };
  return `<h3>Light or dark</h3><div class="seg three" role="radiogroup" aria-label="Light or dark">${[["system", "Like my phone"], ["light", "Light"], ["dark", "Dark"]].map(([k, n]) => `<label><input type="radio" name="mode" value="${k}" id="mode-${k}" data-set="mode"${t.mode === k ? " checked" : ""}><span>${n}</span></label>`).join("")}</div>
  <h3>Colours</h3><div class="looks">${Object.entries(LOOKS).map(([k, v]) => card(k, v.n + (k === "red" ? ", the default" : ""), v[i])).join("")}${t.own ? card("own", "Your own", own_[i]) : ""}</div>
  <details id="mk"${part != null ? " open" : ""}><summary>Make your own colours</summary><div class="stack"><p>You're changing the ${isDark() ? "dark" : "light"} colours. Pick a part, then slide.</p><div class="row">${PART.map((n, p) => btn("part:" + p, n, "btn", `aria-pressed="${part === p}"`)).join("")}</div>
  ${part != null ? `<div class="mixer"><div id="mixsw" class="msw"></div><div class="stack">${[["mh", "Colour", 360], ["ms", "Strength", 100], ["ml", "Lightness", 100]].map(([id, n, mx], j) => `<label class="fld" for="${id}"><span>${n}</span><input type="range" id="${id}" data-mix="${part}" min="0" max="${mx}" value="${mixHsl[j]}"></label>`).join("")}${fld("mhex", "Or type a colour code", `<input id="mhex" data-set="hex:${part}" maxlength="7" autocomplete="off" autocapitalize="off">`)}<p id="mixnote"></p></div></div>` : ""}</div></details>
  <h3>Highlighters</h3><div class="row">${Object.entries(PENS).map(([k, v]) => btn("hl:" + k, v.n, "btn", `aria-pressed="${t.hl === k}"`)).join("")}</div><div class="hls">${Object.entries(CATS).map(([k, c]) => `<span style="--c:var(--${k})">${c.n}</span>`).join("")}</div>
  <h3>Printed text</h3><div class="fonts">${FONTS.print.map(([k, n], j) => btn("font:print:" + k, n + (j ? "" : ", the default"), "btn", `aria-pressed="${t.print === k}" style="font-family:${esc(family(k, "sans-serif"))}"`)).join("")}</div>
  <h3>Handwriting</h3><div class="fonts">${FONTS.hand.map(([k, n], j) => btn("font:hand:" + k, n + (j ? "" : ", the default"), "btn", `aria-pressed="${t.hand === k}" style="font-family:${esc(k === "print" ? "var(--pf)" : family(k, "cursive"))}"`)).join("")}</div>
  <h3>Text size</h3><div class="row">${[[90, "Small"], [100, "Normal"], [112, "Large"], [125, "Largest"]].map(([k, n]) => btn("size:" + k, n, "btn", `aria-pressed="${+t.size === k}"`)).join("")}</div>
  <p class="gap">${btn("defaults", "Back to the default look")}</p>`;
}
function setRemind() {
  const r = S.set.remind, ok = !PHONE || PHONE.canNotify(), time = (k, n) => fld("r-" + k, n, `<input id="r-${k}" type="time" value="${r[k]}" data-set="rem:${k}">`);
  return `${!PHONE ? "<p>Reminders ring in the Android app.</p>" : ok ? "" : `<p class="warn">Your phone is blocking Day 1's notifications, so nothing will ring.</p><p>${btn("asknotify", "Allow notifications", "pri")}</p>`}
  ${tog("rem:blocks", r.blocks, "What's next in your day", "A reminder for every block you plan")}${r.blocks ? fld("r-lead", "How early", `<select id="r-lead" data-set="rem:lead">${opt([[0, "When it starts"], [5, "5 minutes before"], [10, "10 minutes before"], [15, "15 minutes before"], [30, "30 minutes before"]], r.lead)}</select>`) : ""}
  ${tog("rem:habits", r.habits, "Habits still open")}${r.habits ? time("habitsAt", "Time") : ""}${tog("rem:log", r.log, "Nightly log")}${r.log ? time("logAt", "Time") : ""}
  ${tog("rem:people", r.people, "People to talk to")}${tog("rem:bills", r.bills, "Bills and money owed", "The day before, and on the day")}${tog("rem:goals", r.goals, "Goals and deadlines", "7 days, 3 days and 1 day before, and on the day")}
  ${r.people || r.bills || r.goals ? time("dueAt", "Time for people, bills and deadlines") : ""}${PHONE && ok ? `<p>${btn("testnotify", "Send a test reminder")}</p>` : ""}`;
}
function setPin() {
  if (!PHONE) return "<p>The PIN works in the Android app.</p>";
  const pinIn = (id, n, ac) => fld(id, n, `<input id="${id}" name="${id}" type="password" inputmode="numeric" pattern="[0-9]*" minlength="4" maxlength="8" required autocomplete="${ac || "off"}">`);
  if (!PHONE.hasPin()) return `<p>Locks the sections you choose behind a PIN of 4 to 8 digits. They lock again a minute after you leave the app.</p><form data-form="newpin" class="form two">${pinIn("np1", "New PIN")}${pinIn("np2", "Same PIN again")}<button class="pri">Turn on the PIN</button></form>`;
  if (!U.open) return pinForm("set");
  return `<p>The PIN is on. These sections are locked:</p>${LOCKABLE.map((id) => tog("lock:" + id, S.set.lock.includes(id), SECTIONS.find((s) => s.id === id).n)).join("")}<p class="row gap">${btn("locknow", "Lock now")}</p>${more("pinoff", "Turn off the PIN", `<form data-form="pinoff" class="form one">${pinIn("op", "Your PIN")}<button class="pri">Turn off</button></form>`)}`;
}
function setMail() {
  if (!PHONE) return "<p>The daily email backup runs in the Android app.</p>";
  const m = JSON.parse(PHONE.mail()), note = EM.busy ? `<p role="status">${esc(EM.busy)}</p>` : EM.msg ? `<p class="${EM.ok ? "" : "warn"}" role="alert">${esc(EM.msg)}</p>` : "", dis = EM.busy ? "disabled" : "";
  if (m.waiting && !EM.edit) return `<p>A six-digit code went to <b>${esc(m.to)}</b>. Type it here to approve that address. Check spam if you can't see it.</p><form data-form="mailcode" class="form one">${fld("mc", "Code", '<input id="mc" name="mc" data-keep inputmode="numeric" pattern="[0-9]*" maxlength="6" required autocomplete="one-time-code">')}<button class="pri" ${dis}>Approve</button></form>${note}<p>${btn("mailedit", "Change the details or send a new code")}</p>`;
  if (m.approved && m.approved === m.to && !EM.edit) return `${tog("mailon", m.on, "Email a backup every day", "To " + esc(m.to))}
    <p>${m.last ? "Last sent " + (m.last === today ? "today" : shortDay(m.last)) + " at " + m.lastAt.slice(11) + "." : "Nothing sent yet."}${m.on ? " It goes out by itself once a day, as soon as there's internet." : ""}</p>${m.note ? `<p>${esc(m.note)}</p>` : ""}${m.err && !EM.msg ? `<p class="warn">Last try: ${esc(m.err)}</p>` : ""}${note}
    <p class="row">${btn("mailnow", "Send one now", "pri", dis)}${btn("mailedit", "Change account")}</p>
    ${tog("mailwifi", m.wifi, "Only on Wi-Fi", "Saves mobile data")}
    ${more("mlock", m.locked ? "The file is locked with a password" : "Lock the file with a password", `<p>Your backup holds your journal, money and contacts. With a password, only someone who knows it can open the file. Nobody can recover a forgotten one, so write it down.</p><form data-form="filepass" class="form one">${fld("fp", m.locked ? "New password" : "Password, at least 6 characters", '<input id="fp" name="fp" type="password" minlength="6" maxlength="100" required autocomplete="off">')}<button class="pri">Save</button></form>${m.locked ? btn("fileopen", "Stop locking the file") : ""}`)}
    ${more("mforget", "Remove this account", `<p>Deletes the mail account and its password from this phone, and stops the backups.</p>${btn("mailforget", "Remove")}`)}`;
  const host = EM.host;
  return `<p>Once a day, when there's internet, Day 1 emails a copy of everything to an address you approve. It goes straight from your own mail account, with no server in between.</p>
  <form data-form="mail" class="form">${fld("ma-h", "Your email is with", `<select id="ma-h" name="prov" data-set="mailhost">${opt(Object.entries(NAMES).map(([k, v]) => [k, v[0]]), host)}</select>`, "full")}
  ${host === "other" ? fld("ma-s", "Mail server (SMTP)", '<input id="ma-s" name="server" data-keep required placeholder="smtp.example.com" autocapitalize="off" autocomplete="off">') + fld("ma-p", "Port", `<select id="ma-p" name="port" data-keep>${opt([[465, "465, SSL"], [587, "587, STARTTLS"]], 465)}</select>`) : ""}
  ${fld("ma-u", "Send from", `<input id="ma-u" name="user" data-keep type="email" required placeholder="you@gmail.com" value="${esc(m.user)}" autocapitalize="off" autocomplete="off">`)}
  ${fld("ma-t", "Send backups to", `<input id="ma-t" name="to" data-keep type="email" required placeholder="you@gmail.com" value="${esc(m.to)}" autocapitalize="off" autocomplete="off">`)}
  ${fld("ma-w", "App password" + (m.hasPass ? ", or leave empty to keep it" : ""), `<input id="ma-w" name="pass" type="password" ${m.hasPass ? "" : "required"} autocomplete="off">`, "full")}
  <button class="pri full" ${dis}>Email me a code</button></form>${note}
  <p class="gap"><b>What's an app password?</b> A separate password your mail provider makes for one app, so Day 1 never sees your real one. ${host === "smtp.gmail.com" ? 'For Gmail, turn on 2-Step Verification, then create one at <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener">myaccount.google.com/apppasswords</a>. It has 16 letters.' : host === "smtp.mail.yahoo.com" ? "In Yahoo, look under Account security." : host === "smtp.mail.me.com" ? "In your Apple Account, look under Sign-in and security." : "Look in your mail account's security settings. Outlook.com and Hotmail no longer allow this kind of sign-in."} It's kept encrypted on this phone, and you can cancel it with your provider at any time.</p>${m.user || m.waiting ? `<p>${btn("mailback", "Cancel")}</p>` : ""}`;
}
function setBackup() {
  if (PHONE?.hasPin() && !U.open) return "<p>Your backups hold everything, so they're behind the PIN too.</p>" + pinForm("bk");
  const copies = PHONE ? JSON.parse(PHONE.copies()) : [];
  const restore = RS.step === "ask" ? `<p><b>Replace everything in Day 1 with this backup?</b> It has ${esc(RS.msg)}. A copy of what you have now is kept first.</p><div class="row">${btn("restoreyes", "Replace everything", "pri")}${btn("restoreno", "Keep what I have")}</div>` : RS.step === "locked" ? `<form data-form="unlock" class="form one">${fld("up", "This file is locked. Its password", '<input id="up" name="up" type="password" required autocomplete="off">')}<button class="pri">Open</button></form>` : "";
  return `<h3>Daily email</h3>${setMail()}
  <h3>Backup file</h3><p>One file with everything, pictures included.</p><form data-form="savefile" class="form one">${fld("sp", "Password for the file, if you want one", '<input id="sp" name="sp" type="password" maxlength="100" autocomplete="off">')}<button class="pri">Save a file</button></form>
  <h3>Restore</h3>${restore || `<div class="row">${btn("restorefile", "Restore from a file")}</div>`}${RS.msg && RS.step !== "ask" ? `<p class="warn" role="alert">${esc(RS.msg)}</p>` : ""}<input type="file" id="rfile" accept=".json,application/json" hidden>
  ${copies.length ? more("cp", "Go back to an earlier day", `<p>Day 1 keeps a copy a day on this phone, for the last ${copies.length === 1 ? "day" : "7 copies"}.</p>${copies.map((c) => `<div class="line"><span>${shortDay(c.slice(0, 10))}${c.length > 10 ? ", before a restore" : ""}</span>${btn("copyback:" + c, "Go back to this")}</div>`).join("")}`) : ""}`;
}
function setYou() {
  const p = prefs(), i = (k, l, x) => fld("s-" + k, l, `<input id="s-${k}" data-set="pref:${k}" value="${esc(p[k])}" ${x || ""}>`), t = (k, l) => fld("s-" + k, l, `<textarea id="s-${k}" rows="2" maxlength="300" data-set="pref:${k}">${esc(p[k])}</textarea>`, "full"), n = 'type="number" inputmode="numeric"';
  return `<div class="form">${t("why", "Why you plan your days")}${fld("s-bed", "Bedtime", `<input id="s-bed" type="time" step="900" value="${hm(S.bed)}" data-set="bed">`)}${i("cur", "Currency symbol", 'maxlength="4"')}${i("cc", "Country calling code", 'inputmode="numeric" maxlength="5"')}</div>
  <h3>Your chapters</h3><p>Split life into what you're building now and what comes later. Day 1 compares your time with the share you set.</p><div class="form">${i("now", "This chapter", 'maxlength="40"')}${i("until", "Last year of it", n)}${i("nowMin", "Build time, at least %", n)}${t("nowDesc", "What it's about")}${i("later", "Next chapter", 'maxlength="40"')}${i("laterMin", "People time, at least %", n)}${t("laterDesc", "What that will be about")}</div>`;
}
function drawSettings() {
  $("app").className = "";
  $("app").innerHTML = `<header class="top shead"><h1>Settings</h1>${btn("view:page", "Back to the page", "pri")}</header><main class="settings">
  <section id="look"><h2>Colours and fonts</h2>${setLook()}</section>
  <div class="col"><section id="backup"><h2>Backup</h2>${setBackup()}</section><section id="lockset"><h2>PIN lock</h2>${setPin()}</section></div>
  <div class="col"><section id="remind"><h2>Reminders</h2>${setRemind()}</section><section id="parts"><h2>Sections on your page</h2>${SECTIONS.filter((s) => !s.fixed).map((s) => tog("part_:" + s.id, !S.set.off.includes(s.id), s.n)).join("")}<p>Turning one off hides it. Nothing is deleted.</p></section></div>
  <section id="you" class="wide"><h2>About you</h2>${setYou()}</section>
  <section id="about" class="wide"><h2>About Day 1</h2><p>${PHONE ? "Version " + esc(PHONE.version()) + ". " : ""}No account, no ads, no tracking. Your data stays on this phone, except for the backups you set up yourself.</p></section></main>`;
  if (U.part != null) paintMixer(U.part);
}

// ---- first run ----
const PLACES = { BW: ["P", "267"], ZA: ["R", "27"], NA: ["N$", "264"], ZW: ["$", "263"], ZM: ["K", "260"], MZ: ["MT", "258"], LS: ["M", "266"], SZ: ["E", "268"], MW: ["MK", "265"], KE: ["KSh", "254"], NG: ["₦", "234"], GH: ["₵", "233"], TZ: ["TSh", "255"], UG: ["USh", "256"], US: ["$", "1"], GB: ["£", "44"], IN: ["₹", "91"], AE: ["AED", "971"], BD: ["৳", "880"], CA: ["$", "1"] };
function drawHello() {
  $("app").className = "";
  const g = PLACES[PHONE ? PHONE.region() : (navigator.language.split("-")[1] || "").toUpperCase()] || ["", ""];
  $("app").innerHTML = `<main class="hello"><h1>1</h1><h2>Your day, on one page</h2><p>Plan your hours, habits, money, people and goals, and type anything into one line. Four quick things first. You can change them all later.</p>
  <form data-form="hello" class="form">${fld("h-why", "Why do you want to plan your days?", '<textarea id="h-why" name="why" data-keep rows="2" maxlength="200" placeholder="To have time for the people I love"></textarea>', "full")}${fld("h-bed", "Bedtime", '<input id="h-bed" name="bed" type="time" step="900" value="22:30" required>')}${fld("h-up", "Wake-up time", '<input id="h-up" name="up" type="time" step="900" value="06:00" required>')}${fld("h-cur", "Currency symbol", `<input id="h-cur" name="cur" maxlength="4" value="${g[0]}">`)}${fld("h-cc", "Country calling code", `<input id="h-cc" name="cc" inputmode="numeric" maxlength="5" value="${g[1]}">`)}<button class="pri full">Start Day 1</button></form>
  <h3>Already have a backup?</h3>${RS.step === "ask" ? `<p>This backup has ${esc(RS.msg)}.</p><div class="row">${btn("restoreyes", "Use this backup", "pri")}${btn("restoreno", "Cancel")}</div>` : RS.step === "locked" ? `<form data-form="unlock" class="form one">${fld("up", "This file is locked. Its password", '<input id="up" name="up" type="password" required autocomplete="off">')}<button class="pri">Open</button></form>` : btn("restorefile", "Restore from a file")}${RS.msg && RS.step !== "ask" ? `<p class="warn" role="alert">${esc(RS.msg)}</p>` : ""}<input type="file" id="rfile" accept=".json,application/json" hidden></main>`;
}
F.hello = (f) => {
  const bed = mins(f.bed.value), len = mod(mins(f.up.value) - bed) || 480;
  U.vd = today;
  Object.assign(prefs(), { why: f.why.value.trim(), cur: f.cur.value.trim(), cc: f.cc.value.replace(/\D/g, "") });
  S.bed = bed;
  S.meta.ready = true;
  [["Sleep", "sleep", len], ["Focused work", "deep", 90], ["Get ready", "care", 30], ["Travel", "care", 30], ["Lunch", "care", 45], ["Dinner", "care", 45], ["Exercise", "body", 45], ["Family and friends", "people", 60], ["Read", "rest", 30], ["Plan tomorrow", "faith", 15]].forEach(([name, cat, m], i) => { const id = "t" + i; S.tasks[id] = { id, name, cat, mins: m, order: i }; });
  ["Food", "Transport", "Data and airtime", "Home", "Fun"].forEach((name, i) => { S.cats["c" + i] = { id: "c" + i, name, limit: 0, order: i }; });
  S.repeats.sleep = { id: "sleep", task: "t0", name: "Sleep", cat: "sleep", side: "", start: bed, mins: Math.max(15, len), days: [0, 1, 2, 3, 4, 5, 6], from: today };
  own(today);
  saveNow();
  go("page");
  PHONE?.askNotify();
};

// ---- settings actions ----
const prefer = (fn, msg) => { fn(); save(); applyTheme(); render(); if (msg) say(msg); };
Object.assign(A, {
  look: (k) => prefer(() => { theme().set = k; U.part = null; }), hl: (k) => prefer(() => { theme().hl = k; }), font: (w, k) => prefer(() => { theme()[w] = k; }), size: (k) => prefer(() => { theme().size = +k; }),
  part: (p) => { U.part = U.part === +p ? null : +p; if (U.part != null) mixHsl = toHsl(paletteOf(isDark())[U.part]); render(); },
  defaults: () => prefer(() => { S.set.theme = { ...THEME, own: theme().own }; U.part = null; }, "Back to the default look."),
  part_: (id) => prefer(() => { const o = S.set.off; S.set.off = o.includes(id) ? o.filter((x) => x !== id) : [...o, id]; }),
  rem: (k) => prefer(() => { S.set.remind[k] = !S.set.remind[k]; }), asknotify: () => PHONE.askNotify(), testnotify: () => PHONE.testNotify(),
  lock: (id) => prefer(() => { const l = S.set.lock; S.set.lock = l.includes(id) ? l.filter((x) => x !== id) : [...l, id]; }), locknow: () => { U.open = false; go("page"); say("Locked."); }, forgotpin: () => PHONE.forgotPin(),
  mailon: () => { const m = JSON.parse(PHONE.mail()); PHONE.mailOption("on", String(!m.on)); render(); }, mailwifi: () => { const m = JSON.parse(PHONE.mail()); PHONE.mailOption("wifi", String(!m.wifi)); render(); },
  mailnow: () => { saveNow(); EM = { ...EM, busy: "Sending…", msg: "" }; render(); PHONE.mailNow(); }, mailedit: () => { const h = JSON.parse(PHONE.mail()).host; EM = { ...EM, edit: true, msg: "", host: NAMES[h] ? h : h ? "other" : EM.host }; render(); }, mailback: () => { EM = { ...EM, edit: false, msg: "" }; render(); },
  mailforget: () => { PHONE.mailOption("forget", ""); EM = { ...EM, edit: false, msg: "" }; render(); say("Mail account removed."); }, fileopen: () => { PHONE.mailOption("filepass", ""); render(); say("New backups won't be locked."); },
  restorefile: () => { RS = { step: "", msg: "", data: null }; if (PHONE) PHONE.openBackup(); else $("rfile").click(); }, restoreno: () => { RS = { step: "", msg: "", data: null }; render(); },
  restoreyes: () => { if (S.meta.ready) { saveNow(); PHONE?.keepCopy(); } S = RS.data; S.meta.ready = true; RS = { step: "", msg: "", data: null }; undoTo = null; U.vd = U.jd = today; U.sel = null; own(today); saveNow(); applyTheme(); go("page"); say("Backup restored."); },
  copyback: (c) => offer(PHONE.copy(c)),
});
function offer(text) {
  const d = readBackup(text);
  if (!d) RS = { step: "", msg: "That file isn't a Day 1 backup, or it's damaged.", data: null };
  else { const n = Object.keys(d.days).length, j = Object.keys(d.journal).length, e = Object.keys(d.entries).length; RS = { step: "ask", msg: [plural(n, "planned day"), plural(j, "journal page"), plural(e, "money entry").replace("entrys", "entries"), plural(Object.keys(d.people).length, "person").replace("persons", "people")].join(", "), data: d }; }
  render();
}
Object.assign(F, {
  pin(f) { const r = PHONE.checkPin(f.pin.value); if (r === "ok") { U.open = true; U.pinMsg = ""; } else U.pinMsg = r === "no" ? "That's not the PIN." : "Too many tries. Wait " + Math.ceil(+r.split(":")[1] / 60) + " min and try again."; f.reset(); render(); },
  newpin(f) { if (f.np1.value !== f.np2.value) return say("The two PINs don't match."); if (!PHONE.setPin(f.np1.value)) return say("Use 4 to 8 digits."); U.open = true; sentList = ""; sendReminders(); render(); say("PIN is on."); },
  pinoff(f) { PHONE.clearPin(f.op.value); f.reset(); setTimeout(() => { if (PHONE.hasPin()) say("That's not the PIN."); }, 300); },
  mail(f) { const h = f.prov.value === "other" ? f.server.value.trim() : f.prov.value, o = { host: h, port: f.prov.value === "other" ? +f.port.value : NAMES[h][1], user: f.user.value.trim(), to: f.to.value.trim(), pass: f.pass.value }; f.pass.value = ""; EM = { ...EM, busy: "Sending a code to " + o.to + "…", msg: "" }; render(); PHONE.mailStart(JSON.stringify(o)); },
  mailcode(f) { EM = { ...EM, busy: "Checking…", msg: "" }; const c = f.mc.value; render(); PHONE.mailApprove(c); },
  filepass(f) { PHONE.mailOption("filepass", f.fp.value); f.reset(); render(); say("New backups will be locked with that password."); },
  savefile(f) { const p = f.sp.value; f.reset(); saveNow(); if (PHONE) return PHONE.saveBackup(p); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: "day1page", v: 1, at: new Date().toISOString(), files: split(S) })], { type: "application/json" })); a.download = "day1-backup-" + today + ".json"; a.click(); },
  unlock(f) { const p = f.up.value; f.reset(); RS = { ...RS, msg: "" }; if (PHONE) PHONE.unlockBackup(p); },
});
Object.assign(SET, {
  mode: (v) => prefer(() => { theme().mode = v; U.part = null; }), hex: (v, p) => { v = v.trim().toLowerCase(); if (!v.startsWith("#")) v = "#" + v; if (!/^#[0-9a-f]{6}$/.test(v)) return say("A colour code looks like #b3123f."); prefer(() => { setOwn(+p, v); mixHsl = toHsl(v); }); },
  rem: (v, k) => prefer(() => { S.set.remind[k] = k === "lead" ? +v : v || REMIND[k]; }), mailhost: (v) => { EM.host = v; EM.edit = true; render(); },
});
document.addEventListener("change", (e) => { if (e.target.id !== "rfile") return; const f = e.target.files[0]; if (f) f.text().then(offer); });

// ---- news from the phone ----
window.phone = (kind, v) => {
  if (kind === "go") go(v === "backup" ? "settings" : "page", v);
  else if (kind === "pause") { saveNow(); U.left = Date.now(); }
  else if (kind === "resume") { newDay(); if (U.open && Date.now() - (U.left || Date.now()) > 60000) { U.open = false; render(); } else if (U.view === "settings") render(); }
  else if (kind === "notify") { if (U.view === "settings") render(); if (!v) say("Reminders are off for now. You can allow them in Settings."); }
  else if (kind === "pin") { U.open = false; U.pinMsg = ""; sentList = ""; sendReminders(); render(); say("The PIN is off."); }
  else if (kind === "saved") say(v ? "Backup file saved." : "The file couldn't be saved. Try another folder.");
  else if (kind === "mail") { if (U.view === "settings" && !EM.busy) render(); }
  else if (kind === "mailDone") { EM = { ...EM, busy: "", ok: !v.err, msg: v.err || { code: "", approved: "Approved. Your first backup is on its way.", sent: "Sent." }[v.step], edit: v.err ? EM.edit : false }; if (U.view === "settings") render(); if (v.step === "approved" && !v.err) { saveNow(); PHONE.mailToday(); } }
  else if (kind === "restore") { if (v === "ready") offer(PHONE.takeBackup()); else { RS = { step: v === "unreadable" ? "" : "locked", msg: v === "wrong" ? "That password doesn't open this file." : v === "unreadable" ? "That file couldn't be opened." : "", data: null }; render(); } }
};
/** The phone's Back button: closes what's open, or leaves the app. */
window.phoneBack = () => { if (U.sel) { A.close(); return true; } if (U.view === "settings") { go("page"); return true; } if (U.tab !== "day" && NARROW.matches) { go("page", "day"); return true; } if (U.vd !== today) { U.vd = today; render(); return true; } return false; };
