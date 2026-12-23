/* دوم مزيف صغير عشان نقدر نجرّب الشاشات من غير متصفح */

const listeners = {};

class El {
  constructor(tag) {
    this.tagName = String(tag || "").toUpperCase();
    this.nodeType = 1;
    this.children = [];
    this.attributes = {};
    this.listeners = {};
    this.dataset = {};
    this.style = {};
    this.className = "";
    this._html = "";
    this.parentElement = null;
    this.isConnected = true;
    this.value = "";
    this.disabled = false;
    this.files = null;
  }
  append(...kids) {
    for (const k of kids) {
      const n = typeof k === "string" || typeof k === "number" ? text(String(k)) : k;
      if (!n) continue;
      n.parentElement = this;
      this.children.push(n);
    }
  }
  appendChild(k) { this.append(k); return k; }
  setAttribute(k, v) {
    this.attributes[k] = String(v);
    if (k === "class") this.className = String(v);
    if (k === "id") this.id = String(v);
    if (k === "disabled") this.disabled = true;
  }
  getAttribute(k) { return this.attributes[k] === undefined ? null : this.attributes[k]; }
  removeAttribute(k) { delete this.attributes[k]; }
  addEventListener(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); }
  removeEventListener(ev, fn) {
    const a = this.listeners[ev] || [];
    const i = a.indexOf(fn);
    if (i >= 0) a.splice(i, 1);
  }
  fire(ev, extra = {}) {
    for (const fn of [...(this.listeners[ev] || [])]) {
      fn({ target: this, currentTarget: this, preventDefault() {}, stopPropagation() {}, key: "", ...extra });
    }
  }
  set innerHTML(v) { this._html = String(v); this.children = []; }
  get innerHTML() { return this._html; }
  set textContent(v) { this._html = ""; this.children = [text(String(v))]; }
  get textContent() { return this.children.map((c) => (c.nodeType === 3 ? c.data : c.textContent)).join(""); }
  get classList() {
    const self = this;
    const list = () => String(self.className || "").split(/\s+/).filter(Boolean);
    return {
      add(...c) { self.className = [...new Set([...list(), ...c])].join(" "); },
      remove(...c) { self.className = list().filter((x) => !c.includes(x)).join(" "); },
      contains(c) { return list().includes(c); },
      toggle(c, on) {
        const has = list().includes(c);
        const want = on === undefined ? !has : !!on;
        if (want && !has) self.className = [...list(), c].join(" ");
        if (!want && has) self.className = list().filter((x) => x !== c).join(" ");
      },
    };
  }
  querySelector(sel) { return find(this, sel)[0] || null; }
  querySelectorAll(sel) { return find(this, sel); }
  remove() {
    if (this.parentElement) {
      const i = this.parentElement.children.indexOf(this);
      if (i >= 0) this.parentElement.children.splice(i, 1);
    }
    this.isConnected = false;
  }
  focus() {}
  setSelectionRange() {}
  getBoundingClientRect() { return { top: 0, left: 0, width: 0, height: 0, bottom: 0, right: 0 }; }
}

function text(data) { return { nodeType: 3, data, parentElement: null }; }

function walk(node, out = []) {
  for (const c of node.children || []) {
    out.push(c);
    if (c.children) walk(c, out);
  }
  return out;
}

function find(root, sel) {
  const all = walk(root);
  if (sel.startsWith(".")) {
    const cls = sel.slice(1);
    return all.filter((n) => n.classList && n.classList.contains(cls));
  }
  return all.filter((n) => n.tagName === sel.toUpperCase());
}

export function install() {
  const body = new El("body");
  const html = new El("html");
  const doc = {
    body,
    documentElement: html,
    createElement: (t) => new El(t),
    createTextNode: (d) => text(String(d)),
    getElementById: (id) => find(body, "div").find((n) => n.id === id) || null,
    querySelector: (s) => (s === "body" ? body : find(body, s)[0] || null),
    querySelectorAll: (s) => find(body, s),
    addEventListener: (ev, fn) => { (listeners[ev] = listeners[ev] || []).push(fn); },
    removeEventListener: () => {},
  };
  const store = {};
  const localStorage = {
    getItem: (k) => (store[k] === undefined ? null : store[k]),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
    clear: () => { for (const k of Object.keys(store)) delete store[k]; },
  };
  globalThis.document = doc;
  globalThis.window = {
    addEventListener: () => {},
    removeEventListener: () => {},
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    location: { hash: "", reload() {}, search: "" },
    localStorage,
    scrollTo() {},
    AudioContext: null,
    webkitAudioContext: null,
    innerHeight: 800,
    scrollY: 0,
  };
  globalThis.localStorage = localStorage;
  globalThis.location = globalThis.window.location;
  globalThis.requestAnimationFrame = (cb) => setTimeout(cb, 0);
  try { Object.defineProperty(globalThis, "navigator", { value: { clipboard: null, userAgent: "node" }, configurable: true }); } catch (e) {}
  globalThis.URL.createObjectURL = () => "blob:x";
  globalThis.URL.revokeObjectURL = () => {};
  globalThis.Blob = globalThis.Blob || class {};
  return doc;
}

export function allText(node) {
  const out = [];
  const visit = (n) => {
    if (n.nodeType === 3) { out.push(n.data); return; }
    if (n._html) out.push(n._html);
    for (const c of n.children || []) visit(c);
  };
  visit(node);
  return out.join(" ");
}

export function findAll(node, pred) { return walk(node).filter(pred); }
export { El };
