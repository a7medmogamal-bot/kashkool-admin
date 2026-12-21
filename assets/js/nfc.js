/* ============================================================
   قارئ الكارت — Web NFC في مكان واحد لكل الموقع
   بيشتغل مرة واحدة، وكل شاشة تاخد الكارت اللي بيتقرا.
   ============================================================ */

const PREF = "kashkool.nfc.on";

// off | starting | on | denied | unsupported
export const nfc = { status: "off", error: "" };

let reader = null;
let abort = null;
let pageHandler = null;
let pageNfcListener = null;
const globalHandlers = [];
const statusHandlers = [];
const recent = new Map();

export const nfcSupported = () => typeof window !== "undefined" && "NDEFReader" in window;

/* ---------- الاشتراك ---------- */
export function setPageCardHandler(fn) { pageHandler = fn || null; }

/* الشاشة اللي عايزة ترسم حالة القارئ (واحدة بس في المرة) */
export function setPageNfcListener(fn) { pageNfcListener = fn || null; }

export function onCard(fn) {
  globalHandlers.push(fn);
  return () => { const i = globalHandlers.indexOf(fn); if (i >= 0) globalHandlers.splice(i, 1); };
}

export function onNfcStatus(fn) {
  statusHandlers.push(fn);
  try { fn(nfc); } catch {}
  return () => { const i = statusHandlers.indexOf(fn); if (i >= 0) statusHandlers.splice(i, 1); };
}

function set(status, error) {
  nfc.status = status;
  nfc.error = error || "";
  statusHandlers.forEach((f) => { try { f(nfc); } catch {} });
  if (pageNfcListener) { try { pageNfcListener(nfc); } catch {} }
}

/* ---------- قراية الكارت ---------- */
export function cardIdFrom(e) {
  if (!e) return "";
  if (e.serialNumber) return String(e.serialNumber).replace(/[^0-9a-fA-F]/g, "").toUpperCase();
  if (e.message && e.message.records) {
    for (const r of e.message.records) {
      try {
        if (r.recordType === "text") return new TextDecoder(r.encoding || "utf-8").decode(r.data).trim().toUpperCase();
        if (r.recordType === "url") return new TextDecoder().decode(r.data).split("/").filter(Boolean).pop().toUpperCase();
      } catch {}
    }
  }
  return "";
}

/* ---------- التشغيل ---------- */
export async function startNfc() {
  if (nfc.status === "on" || nfc.status === "starting") return nfc.status;
  if (!nfcSupported()) { set("unsupported"); return nfc.status; }
  set("starting");
  try {
    reader = new NDEFReader();
    abort = new AbortController();
    await reader.scan({ signal: abort.signal });
    reader.addEventListener("reading", (e) => dispatch(cardIdFrom(e)));
    set("on");
    try { localStorage.setItem(PREF, "1"); } catch {}
  } catch (err) {
    const name = String((err && err.name) || "");
    const msg = String((err && err.message) || "");
    reader = null;
    if (/gesture|activation/i.test(msg)) set("off", msg);
    else if (/NotAllowed|Security/i.test(name)) set("denied", msg);
    else set("unsupported", name || msg);
  }
  return nfc.status;
}

export function stopNfc() {
  try { if (abort) abort.abort(); } catch {}
  reader = null;
  abort = null;
  set("off");
  try { localStorage.setItem(PREF, "0"); } catch {}
}

export function prefOn() {
  try { return localStorage.getItem(PREF) === "1"; } catch { return false; }
}

/* ---------- التوزيع ----------
   الكارت بيوصل مرة واحدة: الشاشة اللي مفتوحة الأول، وبعدين
   المستمع العام (اللي بيفتح «كارت جديد» من أي مكان). */
export function dispatch(rawId) {
  const id = String(rawId || "").trim().toUpperCase();
  if (!id) return false;
  const now = Date.now();
  if (now - (recent.get(id) || 0) < 2500) return false;
  recent.set(id, now);
  if (pageHandler) {
    try { if (pageHandler(id) === true) return true; } catch (e) { console.warn(e); }
  }
  for (let i = globalHandlers.length - 1; i >= 0; i--) {
    try { if (globalHandlers[i](id) === true) return true; } catch (e) { console.warn(e); }
  }
  return false;
}
