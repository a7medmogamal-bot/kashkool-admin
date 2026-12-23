/* نقطة البداية: الدخول، الهيكل، التوجيه */
import { APP_NAME, APP_TAGLINE } from "./config.js";
import { store, state, describeAuthError, saveErrorInfo } from "./store.js";
import { h, icon, toast, sound, initials, fmtDayFull, dayKey, sheet, confirmBox, mountFallbackBar } from "./ui.js";
import { S, parseRoute, setRenderer, refresh, go } from "./state.js";
import { viewHome, viewGroups, viewStudents } from "./views.js";
import { viewMoney } from "./money.js";
import { viewGroup } from "./groupview.js";
import { viewEnroll } from "./enroll.js";
import { openNewCardSheet } from "./newcard.js";
import { nfc, nfcSupported, startNfc, onCard, onNfcStatus, setPageCardHandler, setPageNfcListener, prefOn } from "./nfc.js";
import { openAiSearch, accountSheet, groupForm } from "./modals.js";
import { viewSettings } from "./settings.js";
import { applyPrefs, cachedPrefs } from "./ui.js";

const root = document.getElementById("root");
let shellRefs = null;

/* ==================== الدخول ==================== */
function renderLogin() {
  root.innerHTML = "";
  const btn = h("button", { class: "gbtn", type: "button" },
    h("span", { class: "ic", html: '<svg viewBox="0 0 24 24"><path fill="#4285F4" d="M21.6 12.2c0-.7-.06-1.4-.18-2.1H12v3.9h5.4a4.7 4.7 0 0 1-2 3.1v2.6h3.2c1.9-1.7 3-4.3 3-7.5Z"/><path fill="#34A853" d="M12 22c2.7 0 4.9-.9 6.6-2.3l-3.2-2.6c-.9.6-2 1-3.4 1a5.9 5.9 0 0 1-5.6-4.1H3.1v2.7A10 10 0 0 0 12 22Z"/><path fill="#FBBC05" d="M6.4 14a6 6 0 0 1 0-3.9V7.4H3.1a10 10 0 0 0 0 9.2L6.4 14Z"/><path fill="#EA4335" d="M12 6a5.4 5.4 0 0 1 3.8 1.5l2.8-2.8A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.9 5.4l3.3 2.7A5.9 5.9 0 0 1 12 6Z"/></svg>' }),
    "الدخول بحساب جوجل"
  );
  const errBox = h("div", { class: "login-err" });
  const showErr = (info) => {
    if (!info) { errBox.style.display = "none"; errBox.innerHTML = ""; return; }
    errBox.innerHTML = "";
    errBox.append(h("b", {}, info.title), h("span", {}, info.sub));
    errBox.style.display = "block";
  };
  const card = h("div", { class: "login-card" },
    h("div", { class: "login-mark" },
      h("img", { class: "lg-light", src: "assets/kashkool-mark-on-light.svg", alt: APP_NAME }),
      h("img", { class: "lg-dark", src: "assets/kashkool-mark-on-dark.svg", alt: "" })
    ),
    h("h1", {}, APP_NAME),
    h("p", { class: "tag" }, APP_TAGLINE),
    btn,
    errBox,
    h("div", { class: "login-feats" },
      ...[["users", "كل مجموعة في مكانها، وطلابها وحضورها وفلوسها"], ["card", "حضور بالكارت على الباب، من غير كاميرا"], ["sparkle", "تلاقي أي طالب بمجرد ما تكتب اسمه"]].map(([ic, txt]) =>
        h("div", { class: "login-feat" }, icon(ic), txt))
    ),
    h("p", { class: "login-note" }, "كل مستر بحسابه وبياناته لوحده."),
    store.mode === "demo" ? h("p", { class: "login-note", style: { color: "#b7791f" } }, "نسخة تجريبية للعرض — البيانات وهمية.") : null
  );

  if (store.authError) showErr(describeAuthError(store.authError));

  btn.addEventListener("click", async () => {
    store.clearAuthError();
    showErr(null);
    btn.disabled = true;
    btn.textContent = "بيدخل…";
    try {
      await store.signIn();
      if (store.user) {
        S.profile = null;
        buildShell();
        render();
        showProfileError();
        return;
      }
      btn.disabled = false;
      btn.textContent = "الدخول بحساب جوجل";
    } catch (e) {
      btn.disabled = false;
      btn.textContent = "الدخول بحساب جوجل";
      const info = describeAuthError(e);
      showErr(info);
      toast(info.title, { type: "err", sub: info.sub, ms: 7000 });
    }
  });

  root.append(h("div", { class: "login-wrap" }, card));
}

/* ==================== الهيكل ==================== */
function buildShell() {
  root.innerHTML = "";
  const sideScroll = h("div", { class: "side-scroll" });
  const brand = h("div", { class: "brand" },
    h("div", { class: "brand-logo" },
      h("img", { class: "lg-light", src: "assets/kashkool-lockup.svg", alt: APP_NAME }),
      h("img", { class: "lg-dark", src: "assets/kashkool-lockup-on-dark.svg", alt: "" })
    ),
    h("div", { class: "brand-sub" }, (S.profile && S.profile.centerName) || APP_TAGLINE)
  );
  const foot = h("div", { class: "side-foot" });
  const sidebar = h("aside", { class: "sidebar" }, brand, sideScroll, foot);

  const titleEl = h("div", { class: "page-title" }, "");
  const subEl = h("div", { class: "page-sub" }, "");
  const actions = h("div", { class: "row gap8" });
  const hamb = h("button", { class: "hamb", type: "button", "aria-label": "القايمة", html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>' });
  hamb.addEventListener("click", () => document.body.classList.toggle("nav-open"));

  const userChip = h("button", { class: "user-chip", type: "button", title: "الحساب", on: { click: () => accountSheet() } });
  const topbar = h("div", { class: "topbar" },
    hamb,
    h("div", { class: "grow" }, titleEl, subEl),
    actions,
    userChip
  );
  const content = h("div", { class: "content" });
  const fab = h("button", { class: "ai-fab", type: "button", "aria-label": "بحث ذكي", on: { click: () => openAiSearch() } }, icon("sparkle"));

  root.append(h("div", { class: "app" }, sidebar, h("div", { class: "main" }, topbar, content)), fab);
  shellRefs = { sidebar, sideScroll, foot, titleEl, subEl, actions, content, userChip };
  paintSidebar();
  paintTopbar();
}

function paintSidebar() {
  if (!shellRefs) return;
  const { sideScroll, foot } = shellRefs;
  const r = S.route || {};
  sideScroll.innerHTML = "";

  const item = (label, ic, hash, active, extra) =>
    h("div", { class: `nav-item ${active ? "on" : ""}`, on: { click: () => { document.body.classList.remove("nav-open"); go(hash); } } },
      icon(ic), h("span", { class: "grow" }, label), extra || null);

  sideScroll.append(
    item("الرئيسية", "home", "#/", r.name === "home"),
    item("المجاميع", "grid", "#/groups", r.name === "groups"),
    item("كل الطلاب", "users", "#/students", r.name === "students"),
    item("الفلوس", "money", "#/money", r.name === "money"),
    item("تسجيل الكروت", "card", enrollHash(), r.name === "enroll")
  );

  sideScroll.append(h("div", { class: "side-title" }, h("span", {}, "المجاميع"), h("span", { class: "tiny", style: { color: "#b9c6c1" } }, String(S.groups.length))));
  S.groups.forEach((g) => {
    const active = r.name === "group" && r.gid === g.id;
    sideScroll.append(h("div", { class: `nav-item ${active ? "on" : ""}`, on: { click: () => { document.body.classList.remove("nav-open"); go(`#/g/${g.id}/students`); } } },
      g.openSession ? h("span", { class: "dot" }) : icon("users"),
      h("span", { class: "grow", style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, g.name),
      h("span", { class: "count" }, String(g.studentCount || 0))
    ));
  });
  sideScroll.append(h("button", { class: "side-add", type: "button", on: { click: () => groupForm() } }, icon("plus"), "مجموعة جديدة"));

  sideScroll.append(h("div", { class: "side-title" }, h("span", {}, "أدوات")));
  sideScroll.append(
    h("div", { class: `nav-item ${r.name === "settings" ? "on" : ""}`, on: { click: () => { document.body.classList.remove("nav-open"); go("#/settings"); } } }, icon("gear"), h("span", { class: "grow" }, "الإعدادات")),
    h("div", { class: "nav-item", on: { click: () => accountSheet() } }, icon("user"), h("span", { class: "grow" }, "حسابي"))
  );

  foot.innerHTML = "";
  const p = S.profile || {};
  foot.append(
    h("div", { class: "avatar", on: { click: () => accountSheet() } }, initials(p.name || "؟")),
    h("div", { class: "side-user grow" },
      h("b", {}, p.name || "المستر"),
      h("span", {}, p.centerName || p.email || "")
    ),
    h("button", { class: "btn btn-sm btn-ghost btn-icon", type: "button", title: "خروج", on: { click: async () => {
      await store.signOut();
      location.reload();
    } } }, icon("logout"))
  );
}

function paintTopbar() {
  if (!shellRefs) return;
  const r = S.route || {};
  const titles = { home: "الرئيسية", groups: "المجاميع", students: "كل الطلاب", money: "الفلوس", enroll: "تسجيل الكروت", settings: "الإعدادات" };
  let title = titles[r.name] || "الرئيسية";
  let sub = fmtDayFull(dayKey());
  if (r.name === "group") {
    const g = S.groups.find((x) => x.id === r.gid);
    title = g ? g.name : "مجموعة";
    const tabs = { students: "الطلاب", attendance: "الحضور", money: "الفلوس", exams: "الامتحانات" };
    sub = tabs[r.tab] || "الطلاب";
  }
  if (r.name === "enroll") sub = "حط الكارت — جديد ولا متسجل، كله من هنا";
  if (r.name === "settings") sub = "المظهر والصوت والحصة";
  if (r.name === "students") sub = `${S.groups.length} مجموعة`;
  if (r.name === "money") sub = "مين دفع ومين لسه";
  shellRefs.titleEl.textContent = title;
  shellRefs.subEl.textContent = sub;

  const u = store.user || {};
  const pr = S.profile || {};
  const who = pr.name || u.name || "المستر";
  const chip = shellRefs.userChip;
  if (chip) {
    chip.innerHTML = "";
    chip.append(
      h("span", { class: "uc-dot" }),
      h("span", { class: "uc-name" }, who),
      h("span", { class: "uc-av" }, initials(who))
    );
    chip.title = store.mode === "demo" ? "نسخة تجريبية" : (u.email ? "داخل بحساب: " + u.email : "داخل بحساب جوجل");
  }

  shellRefs.actions.innerHTML = "";
  shellRefs.actions.append(
    nfcChipNode(),
    h("button", { class: "ai-btn", type: "button", on: { click: () => openAiSearch() } },
      icon("sparkle"), h("span", { class: "grow", style: { textAlign: "start" } }, "دوّر على طالب…"), h("kbd", {}, "AI"))
  );
}

/* عنوان صفحة تسجيل الكروت (بالمجموعة الأولى لو مفيش مجموعة في اللينك) */
function enrollHash() {
  return `#/enroll/${(S.groups[0] && S.groups[0].id) || ""}`;
}

/* ==================== التوجيه ==================== */
async function viewFor(r) {
  if (r.name === "groups") return viewGroups();
  if (r.name === "students") return viewStudents();
  if (r.name === "money") return viewMoney();
  if (r.name === "enroll") return viewEnroll(r.gid);
  if (r.name === "settings") return viewSettings();
  if (r.name === "group") return viewGroup(r.gid, r.tab);
  return viewHome();
}

async function render() {
  if (!shellRefs) return;
  if (store.mode === "live" && !store.user) { shellRefs = null; root.innerHTML = ""; renderLogin(); return; }
  S.route = parseRoute();
  setPageCardHandler(null);
  setPageNfcListener(null);
  try {
    if (!S.profile) S.profile = await store.getProfile().catch(() => ({ name: (store.user && store.user.name) || "", email: (store.user && store.user.email) || "" }));
    if (!S.settings) S.settings = await store.getSettings().catch(() => ({}));
    applyPrefs(S.settings);
    if (!S.groups.length) S.groups = await loadGroupsQuiet();
    await autoCloseSessions();
  } catch {}
  paintSidebar();
  paintTopbar();
  const { content } = shellRefs;
  content.innerHTML = "";
  content.append(h("div", { class: "loading" }, h("div", { class: "spinner" })));
  let view;
  try {
    view = await viewFor(S.route);
  } catch (e) {
    console.error(e);
    view = h("div", { class: "card card-pad" },
      h("b", {}, "حصلت مشكلة في التحميل"),
      h("p", { class: "muted small mt6" }, "جرّب تحدّث الصفحة."),
      h("button", { class: "btn btn-ghost mt14", type: "button", on: { click: () => location.reload() } }, "تحديث")
    );
  }
  content.innerHTML = "";
  content.append(view);
}

/* جلب المجاميع: لو فشل، السبب يتقال بالعربي مرة واحدة بدل ما يتبلع */
let groupsLoadReported = false;
async function loadGroupsQuiet() {
  try { return await store.listGroups(); }
  catch (e) {
    if (!groupsLoadReported) {
      groupsLoadReported = true;
      const info = saveErrorInfo(e);
      toast(info.title, { type: "err", sub: info.sub, ms: 7000 });
    }
    return [];
  }
}

/* ==================== تقفيل الحصص ==================== */
async function autoCloseSessions() {
  let opens = [];
  try { opens = await store.getOpenSessions(); } catch (e) { return; }
  if (!opens.length) return;
  const today = dayKey();
  const [hh, mm] = String((S.settings && S.settings.closeTime) || "00:00").split(":").map(Number);
  const now = new Date();
  const cut = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh || 0, mm || 0, 0).getTime();
  for (const s of opens) {
    const stale = s.date && s.date < today;
    const past = (hh || mm) && s.date === today && Date.now() >= cut && (s.openedAt || 0) < cut;
    if (stale || past) await store.closeSession(s.groupId, s.id).catch(() => {});
  }
}
setInterval(() => { if (S.booted) autoCloseSessions().catch(() => {}); }, 60000);

/* ==================== قارئ الكارت ==================== */
let nfcChip = null;
function nfcChipNode() {
  if (nfcChip) return nfcChip;
  nfcChip = h("button", { class: "nfc-chip off", type: "button", title: "قارئ الكارت" });
  nfcChip.addEventListener("click", async () => {
    if (nfc.status === "on") { go(enrollHash()); return; }
    if (!nfcSupported()) { go(enrollHash()); return; }
    const st = await startNfc();
    if (st !== "on") go(enrollHash());
  });
  onNfcStatus(() => paintNfcChip());
  return nfcChip;
}

function paintNfcChip() {
  if (!nfcChip) return;
  const st = nfc.status;
  const label = st === "on" ? "القارئ شغال"
    : st === "starting" ? "بيفتح…"
      : st === "denied" ? "إذن القراءة"
        : st === "unsupported" ? "رقم الكارت"
          : "قارئ الكارت";
  nfcChip.className = `nfc-chip ${st}`;
  nfcChip.innerHTML = "";
  nfcChip.append(h("span", { class: "dot" }), h("span", { class: "lbl" }, label), h("span", { class: "lbl-short" }, "NFC"));
}

/* كارت بيتقرا من أي شاشة: لو جديد تفتح بيانات الطالب على طول */
async function handleAnyCard(cardId) {
  if (S.route && S.route.name === "enroll") return false;
  if (document.querySelector(".overlay")) {
    toast("في نافذة مفتوحة", { type: "warn", sub: "اقفلها وبعدين حط الكارت" });
    return true;
  }
  const owner = await store.getCard(cardId).catch(() => null);
  if (owner) {
    sound.dup();
    toast("الكارت ده متسجل", { sub: owner.name || "" });
    return true;
  }
  openNewCardSheet(cardId, S.route && S.route.name === "group" ? S.route.gid : "");
  return true;
}
onCard(handleAnyCard);

/* ==================== البداية ==================== */
// لو أول كتابة بعد الدخول فشلت، السبب لازم يتقال (غالبًا القواعد مش منشورة)
function showProfileError() {
  const info = store.profileError;
  if (!info) return;
  store.clearProfileError();
  toast(info.title, { type: "err", sub: info.sub, ms: 9000 });
}

async function boot() {
  applyPrefs(cachedPrefs());
  try { await store.init(); } catch (e) { console.warn(e); }
  if (store.fallback) mountFallbackBar();
  setRenderer(render);
  let user = null;
  try { user = await store.restore(); } catch (e) { user = null; }
  if (!user && store.mode === "live") {
    await new Promise((r) => setTimeout(r, 1400));
    user = store.user;
  }
  if (!user) { renderLogin(); return; }
  S.booted = true;
  buildShell();
  render();
  showProfileError();
  if (prefOn() && nfcSupported()) startNfc().catch(() => {});
}

window.addEventListener("hashchange", () => {
  if (!shellRefs) return;
  render();
});

boot();
