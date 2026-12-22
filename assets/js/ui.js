/* ============================================================
   واجهة مشتركة: عناصر، رسائل، أصوات، أيقونات
   ============================================================ */

import { toLatinDigits } from "./arabic.js";

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export function h(tag, attrs = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "html") node.innerHTML = v;
    else if (k === "text") node.textContent = v;
    else if (k === "on" && typeof v === "object") {
      for (const [ev, fn] of Object.entries(v)) node.addEventListener(ev, fn);
    } else if (k === "dataset") {
      Object.assign(node.dataset, v);
    } else if (k === "style" && typeof v === "object") {
      Object.assign(node.style, v);
    } else if (v === true) node.setAttribute(k, "");
    else node.setAttribute(k, v);
  }
  for (const kid of kids.flat()) {
    if (kid === null || kid === undefined || kid === false) continue;
    node.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return node;
}

export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- أيقونات ---------- */
const svg = (body, vb = "0 0 24 24") =>
  `<svg viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const icons = {
  home: svg('<path d="M3 10.2 12 3l9 7.2"/><path d="M5.5 9.4V20a1 1 0 0 0 1 1H10v-6h4v6h3.5a1 1 0 0 0 1-1V9.4"/>'),
  grid: svg('<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>'),
  users: svg('<circle cx="9" cy="8" r="3.4"/><path d="M2.8 20c.5-3.4 3-5.3 6.2-5.3s5.7 1.9 6.2 5.3"/><path d="M16.4 5.3a3.4 3.4 0 0 1 0 6.6"/><path d="M18 14.9c2 .6 3.1 2.3 3.4 5.1"/>'),
  calendar: svg('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10.5h18"/><path d="m8.8 15.6 1.9 1.9 3.6-3.7"/>'),
  money: svg('<rect x="2.5" y="6" width="19" height="12" rx="3"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>'),
  exam: svg('<path d="M6 3.5h9.5L20 8v12a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 5 20V5a1.5 1.5 0 0 1 1-1.5Z"/><path d="M15 3.6V8h4.4"/><path d="m8.6 14.4 1.8 1.8 3.9-4"/>'),
  card: svg('<rect x="2.5" y="5.5" width="19" height="13" rx="3"/><path d="M2.5 10h19"/><path d="M6 14.5h4"/>'),
  door: svg('<path d="M14 3.5H6.5A1.5 1.5 0 0 0 5 5v14a1.5 1.5 0 0 0 1.5 1.5H14"/><path d="M17.5 8.5 21 12l-3.5 3.5"/><path d="M21 12H10"/>'),
  sparkle: svg('<path d="M12 3.2l1.6 4.4 4.4 1.6-4.4 1.6L12 15.2l-1.6-4.4L6 9.2l4.4-1.6L12 3.2Z"/><path d="M18.4 15.4l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2Z"/>'),
  search: svg('<circle cx="11" cy="11" r="6.4"/><path d="m20 20-3.6-3.6"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  close: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  edit: svg('<path d="M4 20h4l10-10a2.5 2.5 0 0 0-3.5-3.5L4.5 16.5 4 20Z"/><path d="m13.5 7.5 3 3"/>'),
  trash: svg('<path d="M4 7h16"/><path d="M9.5 7V5.2A1.2 1.2 0 0 1 10.7 4h2.6a1.2 1.2 0 0 1 1.2 1.2V7"/><path d="M6.5 7l.8 12a1.5 1.5 0 0 0 1.5 1.4h6.4a1.5 1.5 0 0 0 1.5-1.4L17.5 7"/>'),
  whatsapp: svg('<path d="M20.2 11.6a8.2 8.2 0 0 1-12.2 7.2L3.8 20.2l1.4-4.1a8.2 8.2 0 1 1 15-4.5Z"/><path d="M8.6 8.3c.3-.6.6-.6 1-.6h.5c.2 0 .4 0 .6.4l.7 1.5c.1.3 0 .5-.1.7l-.5.5c-.1.2-.2.3 0 .6.4.6 1.2 1.5 2.3 2 .3.1.5.1.7-.1l.6-.6c.2-.2.4-.2.6-.1l1.4.7c.3.1.4.3.4.5 0 .3 0 1-.5 1.5-.5.5-1.2.7-2 .6-1.7-.2-3.9-1.7-5.2-3.8-.6-1-.9-2-.7-2.8Z"/>'),
  check: svg('<path d="m5 12.5 4.5 4.5L19 6.5"/>'),
  clock: svg('<circle cx="12" cy="12" r="8.6"/><path d="M12 7.4V12l3 2"/>'),
  chevron: svg('<path d="m9 6 6 6-6 6"/>'),
  logout: svg('<path d="M15 5.5h3A1.5 1.5 0 0 1 19.5 7v10a1.5 1.5 0 0 1-1.5 1.5h-3"/><path d="M11 8.5 14.5 12 11 15.5"/><path d="M14.5 12H4"/>'),
  copy: svg('<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M15 6.5A2.5 2.5 0 0 0 12.5 4H6.5A2.5 2.5 0 0 0 4 6.5v6A2.5 2.5 0 0 0 6.5 15"/>'),
  bell: svg('<path d="M18 9a6 6 0 1 0-12 0c0 5-2 6-2 6h16s-2-1-2-6Z"/><path d="M10.3 20a2 2 0 0 0 3.4 0"/>'),
  gear: svg('<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2 2 2 0 1 1-4 0 1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15a2 2 0 1 1 0-4 1.7 1.7 0 0 0 1.4-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 4a2 2 0 1 1 4 0 1.7 1.7 0 0 0 2.9 1.4l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 21 11a2 2 0 1 1 0 4Z"/>'),
  user: svg('<circle cx="12" cy="8" r="3.6"/><path d="M4.8 20c.6-3.6 3.4-5.6 7.2-5.6s6.6 2 7.2 5.6"/>'),
  back: svg('<path d="M9 6l6 6-6 6"/>'),
  cardTap: svg('<rect x="3" y="4.5" width="12" height="15" rx="2.5"/><path d="M17 9.5a4 4 0 0 1 0 5"/><path d="M19.6 7a7.5 7.5 0 0 1 0 10"/>'),
  google: '<svg viewBox="0 0 24 24"><path fill="#4285F4" d="M21.6 12.2c0-.7-.06-1.4-.18-2.1H12v3.9h5.4a4.7 4.7 0 0 1-2 3.1v2.6h3.2c1.9-1.7 3-4.3 3-7.5Z"/><path fill="#34A853" d="M12 22c2.7 0 4.9-.9 6.6-2.3l-3.2-2.6c-.9.6-2 1-3.4 1a5.9 5.9 0 0 1-5.6-4.1H3.1v2.7A10 10 0 0 0 12 22Z"/><path fill="#FBBC05" d="M6.4 14a6 6 0 0 1 0-3.9V7.4H3.1a10 10 0 0 0 0 9.2L6.4 14Z"/><path fill="#EA4335" d="M12 6a5.4 5.4 0 0 1 3.8 1.5l2.8-2.8A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.9 5.4l3.3 2.7A5.9 5.9 0 0 1 12 6Z"/></svg>',
};

export const icon = (name, cls = "") => h("span", { class: `ic ${cls}`, html: icons[name] || "" });

/* ---------- توست ---------- */
let toastHost;
/* ============================================================
   شريط أحمر ثابت: البرنامج مفتوح في وضع العرض ومفيش أي حاجة بتتحفظ
   ============================================================ */
export function mountFallbackBar() {
  if (document.querySelector(".fb-bar")) return;
  const bar = h("div", { class: "fb-bar", role: "alert" },
    h("div", { class: "fb-bar-in" },
      h("b", {}, "مش متوصل بقاعدة البيانات — مفيش أي حاجة بتتحفظ"),
      h("span", {}, "البرنامج فتح في وضع العرض بس. أي طالب أو حضور أو دفع بتعمله دلوقتي مش بيتحفظ ومش هيبان على أي جهاز تاني. اتأكد من النت واضغط «جرّب تاني».")
    ),
    h("button", { class: "fb-bar-btn", type: "button", on: { click: () => location.reload() } }, "جرّب تاني")
  );
  document.body.appendChild(bar);
  document.documentElement.setAttribute("data-fallback", "1");
}

export function toast(title, opts = {}) {
  const { sub = "", type = "ok", ms = 2800 } = opts;
  if (!toastHost) {
    toastHost = h("div", { class: "toast-host" });
    document.body.append(toastHost);
  }
  const glyph = type === "ok" ? "check" : type === "warn" ? "bell" : "close";
  const node = h(
    "div",
    { class: `toast toast-${type}` },
    h("span", { class: "toast-ic", html: icons[glyph] }),
    h("div", { class: "toast-txt" }, h("b", {}, title), sub ? h("span", {}, sub) : null)
  );
  toastHost.append(node);
  requestAnimationFrame(() => node.classList.add("in"));
  setTimeout(() => {
    node.classList.remove("in");
    setTimeout(() => node.remove(), 240);
  }, ms);
  return node;
}

/* ---------- صوت ---------- */
let actx;
function ctx() {
  if (!actx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    actx = new AC();
  }
  return actx;
}
function tone(freq, start, dur, type = "sine", gain = 0.16) {
  const a = ctx();
  if (!a) return;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, a.currentTime + start);
  g.gain.linearRampToValueAtTime(gain, a.currentTime + start + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + start + dur);
  o.connect(g).connect(a.destination);
  o.start(a.currentTime + start);
  o.stop(a.currentTime + start + dur + 0.02);
}
let soundOn = true, toneName = "chime";
export function setSoundPrefs(on, tone) { soundOn = on !== false; toneName = tone || "chime"; }
function play(kind) {
  if (!soundOn) return;
  if (kind === "ok") {
    if (toneName === "bell") { tone(1046, 0, 0.3, "sine", 0.13); tone(1568, 0.02, 0.42, "sine", 0.06); }
    else if (toneName === "beep") { tone(988, 0, 0.09, "square", 0.08); tone(988, 0.13, 0.09, "square", 0.08); }
    else { tone(784, 0, 0.12, "sine", 0.14); tone(1175, 0.1, 0.18, "sine", 0.13); }
  } else if (kind === "dup") {
    if (toneName === "beep") tone(440, 0, 0.12, "square", 0.07);
    else { tone(392, 0, 0.1, "triangle", 0.12); tone(392, 0.14, 0.12, "triangle", 0.12); }
  } else {
    tone(196, 0, 0.22, "sawtooth", 0.1);
  }
}
export const sound = {
  ok() { play("ok"); },
  dup() { play("dup"); },
  err() { play("err"); },
  test() { play("ok"); },
};

/* ---------- تفضيلات العرض ---------- */
const PREFS_KEY = "rasd.prefs.v1";
export function cachedPrefs() {
  try { return JSON.parse(localStorage.getItem(PREFS_KEY) || "{}"); } catch { return {}; }
}
/* خانة أرقام: أي رقم عربي بيتحول لاتيني أول ما يتكتب، فاللي بيتحفظ لاتيني دايمًا */
export function latinDigits(el) {
  if (!el || el.__latinDigits) return el;
  el.__latinDigits = true;
  el.addEventListener("input", () => {
    const before = el.value;
    const fixed = toLatinDigits(before);
    if (fixed === before) return;
    const at = el.selectionStart === null || el.selectionStart === undefined
      ? fixed.length
      : Math.max(0, el.selectionStart - (before.length - fixed.length));
    el.value = fixed;
    try { el.setSelectionRange(at, at); } catch {}
  });
  return el;
}

export function applyPrefs(p) {
  p = p || {};
  const theme = p.theme === "dark" ? "dark" : "light";
  const font = ["small", "normal", "large"].includes(p.fontSize) ? p.fontSize : "normal";
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.font = font;
  setSoundPrefs(p.soundOn !== false, p.tone || "chime");
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ theme, fontSize: font, soundOn: p.soundOn !== false, tone: p.tone || "chime" }));
  } catch {}
}

export function downloadFile(filename, content, mime = "application/octet-stream") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = h("a", { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/* ---------- شيت / مودال ---------- */
export function sheet(content, opts = {}) {
  const { title = "", sub = "", size = "md", onClose = null, head = true } = opts;
  const overlay = h("div", { class: "overlay" });
  const closeBtn = h("button", { class: "sheet-x", type: "button", "aria-label": "قفل", html: icons.close });
  const box = h(
    "div",
    { class: `sheet sheet-${size}` },
    head ? h("div", { class: "sheet-head" }, h("div", {}, h("h3", {}, title), sub ? h("p", {}, sub) : null), closeBtn) : null,
    h("div", { class: "sheet-body" })
  );
  box.querySelector(".sheet-body").append(content);
  overlay.append(box);
  document.body.append(overlay);
  document.body.classList.add("no-scroll");
  requestAnimationFrame(() => overlay.classList.add("in"));

  function close() {
    overlay.classList.remove("in");
    document.body.classList.remove("no-scroll");
    setTimeout(() => overlay.remove(), 220);
    if (onClose) onClose();
  }
  closeBtn.addEventListener("click", close);
  overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });
  document.addEventListener("keydown", function onEsc(e) {
    if (e.key === "Escape") { close(); document.removeEventListener("keydown", onEsc); }
  });
  return { close, box, overlay, body: box.querySelector(".sheet-body") };
}

export function confirmBox(text, opts = {}) {
  const { ok = "تمام", cancel = "لا، رجعني", danger = false, sub = "" } = opts;
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (done) return; done = true; resolve(v); };
    const body = h("div", { class: "confirm" },
      h("p", { class: "confirm-txt" }, text),
      sub ? h("p", { class: "confirm-sub" }, sub) : null,
      h("div", { class: "row gap10 mt18" },
        h("button", { class: `btn ${danger ? "btn-danger" : "btn-primary"} grow`, type: "button", on: { click: () => { finish(true); s.close(); } } }, ok),
        h("button", { class: "btn btn-ghost grow", type: "button", on: { click: () => { finish(false); s.close(); } } }, cancel)
      )
    );
    const s = sheet(body, { title: "تأكيد", size: "sm", onClose: () => finish(false) });
  });
}

/* ---------- قائمة اختيار بتصميمنا ---------- */
export function dropdown({ options, value, onChange, placeholder = "اختار", label = "", className = "" }) {
  const state = { value };
  const btnLabel = h("span", { class: "dd-label" });
  const btn = h("button", { class: "dd-btn", type: "button" },
    h("span", { class: "dd-ic", html: icons.chevron }),
    btnLabel
  );
  const menu = h("div", { class: "dd-menu" });
  const wrap = h("div", { class: `dd ${className}` }, label ? h("label", { class: "field-label" }, label) : null, btn, menu);

  function paint() {
    const cur = options.find((o) => String(o.value) === String(state.value));
    btnLabel.textContent = cur ? cur.label : placeholder;
    btn.classList.toggle("empty", !cur);
    menu.innerHTML = "";
    options.forEach((o) => {
      const item = h("button", { class: `dd-item ${String(o.value) === String(state.value) ? "on" : ""}`, type: "button" },
        h("span", { class: "dd-item-t" }, o.label),
        o.sub ? h("span", { class: "dd-item-s" }, o.sub) : null,
        String(o.value) === String(state.value) ? h("span", { class: "dd-check", html: icons.check }) : null
      );
      item.addEventListener("click", () => {
        state.value = o.value;
        wrap.classList.remove("open");
        paint();
        onChange && onChange(o.value, o);
      });
      menu.append(item);
    });
  }
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    document.querySelectorAll(".dd.open").forEach((d) => d !== wrap && d.classList.remove("open"));
    wrap.classList.toggle("open");
  });
  document.addEventListener("click", () => wrap.classList.remove("open"));
  paint();
  return { el: wrap, get value() { return state.value; }, set value(v) { state.value = v; paint(); }, options, repaint: paint };
}

/* ---------- تواريخ وأرقام ---------- */
const AR = "ar-EG-u-nu-latn";
export const dayKey = (d = new Date()) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
};
export const monthKey = (d = new Date()) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}`;
};
export const fmtDay = (key) => {
  const [y, m, d] = String(key).split("-").map(Number);
  if (!y) return key;
  return new Intl.DateTimeFormat(AR, { day: "numeric", month: "long" }).format(new Date(y, m - 1, d));
};
export const fmtDayFull = (key) => {
  const [y, m, d] = String(key).split("-").map(Number);
  if (!y) return key;
  return new Intl.DateTimeFormat(AR, { weekday: "long", day: "numeric", month: "long" }).format(new Date(y, m - 1, d));
};
export const fmtMonth = (key) => {
  const [y, m] = String(key).split("-").map(Number);
  if (!y) return key;
  return new Intl.DateTimeFormat(AR, { month: "long", year: "numeric" }).format(new Date(y, m - 1, 1));
};
export const fmtTime = (ts) => {
  if (!ts) return "";
  return new Intl.DateTimeFormat(AR, { hour: "numeric", minute: "2-digit" }).format(new Date(ts));
};
export const money = (n) =>
  new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Number(n || 0)) + " ج";
export const num = (n, digits = 0) =>
  new Intl.NumberFormat("en-US", { maximumFractionDigits: digits }).format(Number(n || 0));

export function initials(name) {
  const parts = String(name || "").trim().split(/\s+/);
  return (parts[0]?.[0] || "") + (parts[1]?.[0] || "");
}

export function waLink(phone, text) {
  let p = String(phone || "").replace(/\D+/g, "");
  if (p.startsWith("00")) p = p.slice(2);
  if (p.startsWith("0")) p = "20" + p.slice(1);
  if (p.length === 10 && p.startsWith("1")) p = "20" + p;
  return `https://wa.me/${p}?text=${encodeURIComponent(text || "")}`;
}

export function copyText(text) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
  const ta = h("textarea", { style: { position: "fixed", top: "-1000px" } });
  ta.value = text;
  document.body.append(ta);
  ta.select();
  try { document.execCommand("copy"); } catch {}
  ta.remove();
  return Promise.resolve();
}
