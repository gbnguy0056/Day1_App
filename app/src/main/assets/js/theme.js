/* Colours, fonts and text size. "Red ink" with Archivo Narrow and Kalam is the look the app ships with. Order in each list: paper, print, handwriting. */
const LOOKS = {
  red: { n: "Red ink", l: ["#ffffff", "#b3123f", "#1737b0"], d: ["#15131c", "#ff8ea9", "#a9bcff"] },
  blue: { n: "Blue ink", l: ["#ffffff", "#0a4fa3", "#2b2b33"], d: ["#0f1624", "#86b8ff", "#eef0f7"] },
  green: { n: "Garden", l: ["#f7fbf4", "#1f6b3a", "#5a2c0c"], d: ["#101a13", "#8fd6a2", "#f2dcc2"] },
  plum: { n: "Plum", l: ["#fffaff", "#7a2a8c", "#0b5d66"], d: ["#1b1220", "#e3a6f2", "#8fe0e6"] },
  teal: { n: "Lagoon", l: ["#f3fcfb", "#0b6a68", "#8a1f4c"], d: ["#0e1918", "#7fdcd6", "#ffadc8"] },
  clay: { n: "Clay", l: ["#fff8f2", "#96420f", "#1d3f72"], d: ["#1d1511", "#ffb48a", "#a9c8ff"] },
  mono: { n: "Pencil", l: ["#ffffff", "#333333", "#0b0b0b"], d: ["#121212", "#d0d0d0", "#ffffff"] },
};
const PENS = {
  bright: { n: "Bright", l: { sleep: "#cfd6ff", faith: "#ecc9ff", deep: "#ffb3cd", work: "#ffcf94", body: "#bff59a", care: "#e3e3e6", people: "#a5f0ee", rest: "#fff27a" }, d: { sleep: "#333c78", faith: "#5a3576", deep: "#7d2b4c", work: "#7a4c1c", body: "#3a6623", care: "#403e49", people: "#1f6361", rest: "#6a611b" } },
  soft: { n: "Soft" }, tint: { n: "One colour" },
};
const FONTS = {
  print: [["archivo-narrow", "Archivo Narrow"], ["nunito-sans", "Nunito Sans"], ["atkinson-hyperlegible", "Atkinson Hyperlegible"], ["source-serif-4", "Source Serif 4"], ["system", "Your phone's font"]],
  hand: [["kalam", "Kalam"], ["patrick-hand", "Patrick Hand"], ["caveat", "Caveat"], ["shantell-sans", "Shantell Sans"], ["print", "Same as the printed text"]],
};
const FONT_SCALE = { caveat: 1.18, "patrick-hand": 1.04, "shantell-sans": 0.92, print: 0.95 };
const family = (id, fallback) => (id === "system" ? "system-ui, sans-serif" : `"${[...FONTS.print, ...FONTS.hand].find((f) => f[0] === id)[1]}", ${fallback}`);

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (a) => "#" + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
const lum = (h) => { const v = rgb(h).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/** Moves a colour towards black or white until it can be read on the paper (4.5 to 1). */
const readable = (c, paper, min = 4.5) => { const to = lum(paper) > 0.18 ? "#000000" : "#ffffff"; let x = c; for (let i = 1; i <= 20 && contrast(x, paper) < min; i++) x = mix(c, to, i / 20); return x; };

const theme = () => S.set.theme;
const isDark = () => (theme().mode === "system" ? matchMedia("(prefers-color-scheme: dark)").matches : theme().mode === "dark");
const paletteOf = (dark) => { const t = theme(), p = t.set === "own" && t.own ? t.own : LOOKS[t.set] || LOOKS.red; return p[dark ? "d" : "l"]; };

function applyTheme() {
  const t = theme(), dark = isDark(), [paper, p0, w0] = paletteOf(dark), print = readable(p0, paper), pen = readable(w0, paper), v = {};
  const std = t.set === "red", hl = {};
  for (const k in CATS) { const b = PENS.bright[dark ? "d" : "l"][k], i = Object.keys(CATS).indexOf(k); hl[k] = t.hl === "soft" ? mix(b, paper, 0.5) : t.hl === "tint" ? mix(paper, print, (dark ? 0.2 : 0.1) + (i % 4) * (dark ? 0.08 : 0.07)) : b; v["--" + k] = hl[k]; }
  const all = Object.values(hl);
  const onAll = (c) => { const to = dark ? "#ffffff" : "#000000"; let x = c; for (let i = 1; i <= 20 && all.some((h) => contrast(x, h) < 4.5); i++) x = mix(c, to, i / 20); return x; };
  const plainInk = all.every((h) => contrast("#120a18", h) >= 4.5) ? "#120a18" : "#ffffff";
  Object.assign(v, {
    "--bg": paper, "--ink": print, "--pen": pen, "--hp": onAll(pen), "--onhl": plainInk,
    "--rule": std ? (dark ? "#54293a" : "#f0b6c6") : mix(paper, print, dark ? 0.32 : 0.3), "--soft": std ? (dark ? "#22171f" : "#fdeef2") : mix(paper, print, 0.08),
    "--red": readable(dark ? "#ff5470" : "#d8002b", paper), "--pri": print, "--pri-ink": contrast("#ffffff", print) >= 4.5 ? "#ffffff" : "#160810",
    "--toast": pen, "--toast-ink": contrast("#ffffff", pen) >= 4.5 ? "#ffffff" : "#0c1020",
  });
  const hand = t.hand === "print" ? t.print : t.hand;
  v["--pf"] = family(FONTS.print.some((f) => f[0] === t.print) ? t.print : "archivo-narrow", t.print === "source-serif-4" ? "serif" : '"Arial Narrow", sans-serif');
  v["--hf"] = family([...FONTS.print, ...FONTS.hand].some((f) => f[0] === hand) ? hand : "kalam", "cursive");
  v["--hk"] = FONT_SCALE[t.hand] || 1;
  const r = document.documentElement;
  for (const k in v) r.style.setProperty(k, v[k]);
  r.style.colorScheme = dark ? "dark" : "light";
  document.body.style.zoom = [90, 100, 112, 125].includes(+t.size) ? t.size / 100 : 1;
  document.querySelector("meta[name=theme-color]")?.setAttribute("content", paper);
  PHONE?.bars(paper, dark);
}
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { applyTheme(); render(); });

// ---- making your own colours ----
const toHsl = (h) => { const [r, g, b] = rgb(h).map((x) => x / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; if (!d) return [0, 0, Math.round(l * 100)]; const s = d / (1 - Math.abs(2 * l - 1)), u = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [Math.round(u * 60), Math.round(s * 100), Math.round(l * 100)]; };
const fromHsl = (h, s, l) => { s /= 100; l /= 100; const f = (n) => { const k = (n + h / 30) % 12; return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }; return hex([f(0), f(8), f(4)]); };
const PART = ["Paper", "Printed text and lines", "Handwriting"];
function setOwn(part, colour) {
  const t = theme();
  if (t.set !== "own" || !t.own) t.own = { l: [...(LOOKS[t.set] || LOOKS.red).l], d: [...(LOOKS[t.set] || LOOKS.red).d] };
  t.set = "own";
  t.own[isDark() ? "d" : "l"][part] = colour;
}
let mixHsl = null;
function mixColour(el) {
  const part = +el.dataset.mix;
  mixHsl = ["mh", "ms", "ml"].map((i) => +$(i).value);
  setOwn(part, fromHsl(...mixHsl));
  save();
  applyTheme();
  paintMixer(part);
}
function paintMixer(part) {
  const [h, s, l] = mixHsl, c = fromHsl(h, s, l), used_ = part ? readable(c, paletteOf(isDark())[0]) : c;
  $("mh").style.background = `linear-gradient(90deg,${[0, 60, 120, 180, 240, 300, 360].map((x) => fromHsl(x, 80, 50)).join()})`;
  $("ms").style.background = `linear-gradient(90deg,${fromHsl(h, 0, l)},${fromHsl(h, 100, l)})`;
  $("ml").style.background = `linear-gradient(90deg,#000,${fromHsl(h, s, 50)},#fff)`;
  $("mixsw").style.background = used_;
  if (document.activeElement !== $("mhex")) $("mhex").value = c;
  $("mixnote").textContent = used_ !== c ? "Shown a little " + (lum(paletteOf(isDark())[0]) > 0.18 ? "darker" : "lighter") + ", so it stays readable on your paper." : "";
}
