/* Starts the app and redraws it, keeping what you were typing, the scroll position and open sections. */
function draw() { if (!S.meta.ready) drawHello(); else if (U.view === "settings") drawSettings(); else drawPage(); }
function render() {
  const a = document.activeElement, key = a && a !== document.body ? (a.id ? "#" + CSS.escape(a.id) : a.dataset?.do ? `[data-do="${CSS.escape(a.dataset.do)}"]` : null) : null;
  let sel = null;
  try { sel = [a.selectionStart, a.selectionEnd]; } catch (e) {}
  const typed = {}, open = {}, y = scrollY;
  document.querySelectorAll("[data-keep]").forEach((e) => (typed[e.id] = e.value));
  document.querySelectorAll("details[id]").forEach((e) => (open[e.id] = e.open));
  draw();
  for (const i in typed) if ($(i)) $(i).value = typed[i];
  for (const i in open) if ($(i) && i !== "mk") $(i).open = open[i];
  if (Math.abs(scrollY - y) > 1) scrollTo(0, y);
  const f = key && document.querySelector(key);
  if (f) { f.focus({ preventScroll: true }); try { if (sel && sel[0] != null) f.setSelectionRange(...sel); } catch (e) {} }
  if (S.meta.ready && U.view === "page") hint();
}
function go(view, id) {
  document.activeElement?.blur(); // or the keyboard would follow you to the next part
  U.view = view;
  if (view === "page") { if (id && SECTIONS.some((s) => s.id === id)) U.tab = groupOf(id); U.sel = null; }
  if (view === "settings") EM = { ...EM, msg: "", edit: false };
  render();
  const e = id && $(id);
  if (e) { if (!NARROW.matches || view !== "page" || id !== U.tab) e.scrollIntoView(); else scrollTo(0, 0); } else if (id !== "page") scrollTo(0, 0);
}
function newDay() {
  const k = keyOf(new Date());
  if (k !== today) { const was = today; today = k; if (U.vd <= was || U.vd < today) U.vd = today; if (U.jd === was) U.jd = today; U.ly = +today.slice(0, 4); }
  if (S.meta.ready) { own(today); save(); }
}
load();
applyTheme();
U.vd = U.jd = today;
newDay();
{
  const h = location.hash.slice(1);
  if (h === "backup" || h === "settings") U.view = "settings";
  draw();
  if (S.meta.ready && $(h)) go(U.view, h);
}
// Fonts change the height of things, so a jump from a notification is repeated once they are in.
document.fonts?.ready.then(() => { const h = location.hash.slice(1); if (h && $(h) && S.meta.ready) go(U.view, h); });
addEventListener("pagehide", saveNow);
document.addEventListener("visibilitychange", () => { if (document.hidden) saveNow(); });
setInterval(() => {
  newDay();
  const a = document.activeElement;
  if (!(a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) && !U.drag && U.view === "page" && S.meta.ready) render();
}, 30000);
