/* ============================================================
   البيانات — نسخة حقيقية (Firebase) و نسخة تجريبية (محلية)
   ============================================================ */
import { FIREBASE_CONFIG, isConfigured, APP_NAME } from "./config.js";
import { dayKey, monthKey } from "./ui.js";
import { need, userPath, groupsPath, groupPath, groupSubPath, cardPath, metaPath } from "./dbpath.js";

const SDK = "https://www.gstatic.com/firebasejs/10.12.2";
const DEMO_KEY = "rasd.demo.v2";
const DEFAULT_SETTINGS = {
  theme: "light",
  absenceText: "مساء الخير،\n{name} كان غايب النهاردة {date} في مجموعة {group}.\nلو في أي عذر أو هو جاي حصة تانية، يا ريت تطمّنا.\n— {app} · {center}",
  moneyText: "مساء الخير،\nفاتورة شهر {month} لـ {name} في مجموعة {group} لسه متدفعتش: {amount}.\nلو حصل أي استفسار، يا ريت تطمّنا.\n— {app} · {center}",
  closeTime: "00:00",
  lateMinutes: 10,
  defaultGroupId: "",
  soundOn: true,
  tone: "chime",
  fontSize: "normal",
};
const DEMO_SIGNED = "rasd.demo.signed";

export const state = { mode: "demo", user: null, ready: false, fallback: null, profileError: null };
let fb = null;

const uid = () => (state.user ? state.user.uid : null);

/* ============================ النسخة التجريبية ============================ */

const NAMES = [
  ["أحمد محمد سيد", "1001", "01012345678", "male", "سموحة"],
  ["محمود عبد الرحمن", "1002", "01123456789", "male", "العصافرة"],
  ["مريم أشرف كامل", "1003", "01234567891", "female", "سيدي بشر"],
  ["يوسف طارق حسن", "1004", "01098765432", "male", "المنتزه"],
  ["نور الدين مصطفى", "1005", "01187654321", "male", "الشاطبي"],
  ["سلمى إبراهيم فؤاد", "1006", "01276543210", "female", "كليوباترا"],
  ["عمر خالد عبد الله", "1007", "01065432109", "male", "سموحة"],
  ["حبيبة أيمن رشاد", "1008", "01154321098", "female", "سبورتنج"],
  ["زياد وليد شعبان", "1009", "01243210987", "male", "محرم بك"],
  ["ملك حسام الدين", "1010", "01032109876", "female", "سيدي جابر"],
  ["كريم إسماعيل نصر", "1011", "01121098765", "male", "العجمي"],
  ["فرح عمرو سليمان", "1012", "01210987654", "female", "سموحة"],
  ["مصطفى هاني عبد العزيز", "1013", "01019876543", "male", "المنتزه"],
  ["جنى محمد الشاذلي", "1014", "01108765432", "female", "سيدي بشر"],
  ["آدم سامح فتحي", "1015", "01207654321", "male", "العصافرة"],
  ["ليلى أحمد البنا", "1016", "01096543210", "female", "كليوباترا"],
  ["حسن علي ماهر", "1017", "01185432109", "male", "الشاطبي"],
  ["رقية طارق عبد الحميد", "1018", "01274321098", "female", "سموحة"],
  ["طه محمد عبد الرحمن", "1019", "01063210987", "male", "محرم بك"],
  ["ميرا خالد أبو زيد", "1020", "01152109876", "female", "سيدي جابر"],
  ["سيف الدين عادل", "1021", "01241098765", "male", "العجمي"],
  ["هبة محمود الغزالي", "1022", "01030987654", "female", "المنتزه"],
  ["أنس شريف القاضي", "1023", "01119876543", "male", "سموحة"],
  ["لمار محمد فوزي", "1024", "01208765432", "female", "سبورتنج"],
  ["عبد الرحمن أشرف", "1025", "01097654321", "male", "سيدي بشر"],
  ["تالية عمر الشربيني", "1026", "01186543210", "female", "كليوباترا"],
  ["ياسين إبراهيم عطية", "1027", "01275432109", "male", "العصافرة"],
  ["ملك حسن شوقي", "1028", "01064321098", "female", "سموحة"],
];

function seed() {
  const today = new Date();
  const t = today.getTime();
  const mk = (d) => dayKey(d);
  const daysAgo = (n) => { const d = new Date(today); d.setDate(d.getDate() - n); return d; };
  const cards = ["A1B2C3D4", "5E6F7A8B", "9C0D1E2F", "3A4B5C6D", "7E8F9012", "3456789A", "BCDEF012", "345678AB", "CDEF0123", "456789BC", "DEF01234", "56789ACD"];

  const groups = [
    { id: "g1", name: "أولى ثانوي", days: "السبت والثلاث", time: "4 العصر", fee: 250, note: "منهج الترم الأول" },
    { id: "g2", name: "تانية ثانوي", days: "الحد والجمعة", time: "6 المغرب", fee: 300, note: "" },
    { id: "g3", name: "تالتة ثانوي", days: "الأحد والأربع", time: "7 بالليل", fee: 350, note: "مراجعة مكثفة" },
    { id: "g4", name: "مراجعة ليلة الامتحان", days: "الخميس", time: "8 بالليل", fee: 150, note: "مجموعة مؤقتة" },
  ];

  const students = NAMES.map(([name, code, phone, gender, residence], i) => {
    const g = i < 12 ? "g1" : i < 21 ? "g2" : "g3";
    const s = {
      id: "s" + (i + 1),
      groupId: g,
      code,
      name,
      parentPhone: phone,
      parentPhone2: i % 5 === 0 ? "0122" + String(1000000 + i * 137).slice(0, 7) : "",
      gender,
      residence,
      notes: "",
      cardId: i < cards.length ? cards[i] : "",
      createdAt: t - (40 - i) * 86400000,
      payments: {},
    };
    if (i % 3 !== 0) s.payments[monthKey(today)] = { paid: true, amount: 0, at: t - 86400000 * (i % 9) };
    return s;
  });
  students.forEach((s) => {
    const g = groups.find((x) => x.id === s.groupId);
    if (g) s.payments[monthKey(today)] = s.payments[monthKey(today)] || { paid: false, amount: 0 };
  });

  const cardMap = {};
  students.forEach((s) => { if (s.cardId) cardMap[s.cardId] = { studentId: s.id, groupId: s.groupId, name: s.name, code: s.code, at: t }; });

  const sessions = [];
  // حصص فاتت لمجموعة أولى ثانوي
  [3, 7, 10].forEach((n, idx) => {
    const present = {};
    students.filter((s) => s.groupId === "g1").forEach((s, i) => {
      if ((i + idx) % 4 !== 0) present[s.id] = { at: t - n * 86400000 };
    });
    sessions.push({
      id: "sess-p" + n, groupId: "g1", date: mk(daysAgo(n)),
      openedAt: t - n * 86400000, closedAt: t - n * 86400000 + 5400000,
      status: "closed", present, excused: {},
    });
  });
  [2, 5].forEach((n, idx) => {
    const present = {};
    students.filter((s) => s.groupId === "g2").forEach((s, i) => { if ((i + idx) % 3 !== 0) present[s.id] = { at: t - n * 86400000 }; });
    sessions.push({ id: "sess-q" + n, groupId: "g2", date: mk(daysAgo(n)), openedAt: t - n * 86400000, closedAt: t - n * 86400000 + 4800000, status: "closed", present, excused: {} });
  });

  // حصة مفتوحة النهاردة لأولى ثانوي
  const livePresent = {};
  students.filter((s) => s.groupId === "g1").slice(0, 6).forEach((s, i) => { livePresent[s.id] = { at: t - (20 - i) * 60000 }; });
  sessions.push({
    id: "sess-live", groupId: "g1", date: mk(today), openedAt: t - 22 * 60000, closedAt: null,
    status: "open", present: livePresent, excused: { s3: true },
  });

  const exams = [
    { id: "e1", groupId: "g1", title: "امتحان الباب الأول", date: mk(daysAgo(6)), max: 30, marks: {} },
    { id: "e2", groupId: "g1", title: "كويز الحركة", date: mk(daysAgo(2)), max: 20, marks: {} },
    { id: "e3", groupId: "g2", title: "امتحان شامل", date: mk(daysAgo(4)), max: 40, marks: {} },
  ];
  const g1 = students.filter((s) => s.groupId === "g1");
  g1.forEach((s, i) => { exams[0].marks[s.id] = [27, 24, 29, 18, 22, 25, 30, 16, 21, 26, 19, 28][i] ?? 20; });
  g1.forEach((s, i) => { exams[1].marks[s.id] = [17, 15, 19, 11, 14, 16, 20, 9, 13, 18, 12, 17][i] ?? 14; });

  return {
    settings: { ...DEFAULT_SETTINGS },
    profile: { name: "مستر أحمد", email: "a7med.mo.gamal@gmail.com", centerName: "سنتر النخبة" },
    groups, students, cards: cardMap, sessions, exams,
  };
}

function loadDemo() {
  try {
    const raw = localStorage.getItem(DEMO_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  const d = seed();
  saveDemo(d);
  return d;
}
function saveDemo(d) {
  try { localStorage.setItem(DEMO_KEY, JSON.stringify(d)); } catch {}
}
let demo = null;
const D = () => (demo = demo || loadDemo());
const persist = () => saveDemo(demo);

const demoApi = {
  async signIn() {
    demo = loadDemo();
    localStorage.setItem(DEMO_SIGNED, "1");
    state.user = { uid: "demo", ...D().profile, demo: true };
    return state.user;
  },
  async signOut() {
    localStorage.removeItem(DEMO_SIGNED);
    state.user = null;
  },
  async restore() {
    if (localStorage.getItem(DEMO_SIGNED) === "1") {
      state.user = { uid: "demo", ...D().profile, demo: true };
    }
    return state.user;
  },
  async getProfile() { return { ...D().profile }; },
  async getSettings() { return { ...DEFAULT_SETTINGS, ...(D().settings || {}) }; },
  async saveSettings(patch) { D().settings = { ...(D().settings || {}), ...patch }; persist(); return D().settings; },
  async setProfile(patch) {
    D().profile = { ...D().profile, ...patch };
    persist();
    state.user = { ...state.user, ...patch };
    return { ...D().profile };
  },

  async listGroups() {
    const d = D();
    return d.groups.map((g) => ({
      ...g,
      studentCount: d.students.filter((s) => s.groupId === g.id).length,
      openSession: d.sessions.find((s) => s.groupId === g.id && s.status === "open") || null,
    }));
  },
  async createStudents(groupId, rows) {
    const out = [];
    for (const r of rows || []) out.push(await this.createStudent(groupId, r));
    return out;
  },
  async createGroup(data) {
    const d = D();
    const g = { id: "g" + (Date.now() % 100000), name: data.name, days: data.days || "", time: data.time || "", fee: Number(data.fee) || 0, note: data.note || "", createdAt: Date.now() };
    d.groups.push(g);
    persist();
    return g;
  },
  async updateGroup(id, patch) {
    const d = D();
    const g = d.groups.find((x) => x.id === id);
    if (g) Object.assign(g, patch);
    persist();
    return g;
  },
  async deleteGroup(id) {
    const d = D();
    d.groups = d.groups.filter((g) => g.id !== id);
    const ids = d.students.filter((s) => s.groupId === id).map((s) => s.id);
    d.students = d.students.filter((s) => s.groupId !== id);
    ids.forEach((sid) => { Object.keys(d.cards).forEach((c) => { if (d.cards[c].studentId === sid) delete d.cards[c]; }); });
    d.sessions = d.sessions.filter((s) => s.groupId !== id);
    d.exams = d.exams.filter((e) => e.groupId !== id);
    persist();
  },

  async getGroup(id) {
    const d = D();
    const g = d.groups.find((x) => x.id === id);
    if (!g) return null;
    return { ...g, studentCount: d.students.filter((s) => s.groupId === id).length, openSession: d.sessions.find((s) => s.groupId === id && s.status === "open") || null };
  },

  async listStudents(groupId) {
    const d = D();
    return d.students.filter((s) => s.groupId === groupId).sort((a, b) => a.name.localeCompare(b.name, "ar"));
  },
  async listAllStudents() {
    const d = D();
    const gs = Object.fromEntries(d.groups.map((g) => [g.id, g.name]));
    return d.students.map((s) => ({ ...s, groupName: gs[s.groupId] || "" })).sort((a, b) => a.name.localeCompare(b.name, "ar"));
  },
  async createStudent(groupId, data) {
    const d = D();
    const s = {
      id: "s" + Date.now().toString(36),
      groupId,
      code: String(data.code || "").trim(),
      name: String(data.name || "").trim(),
      parentPhone: String(data.parentPhone || "").trim(),
      parentPhone2: String(data.parentPhone2 || "").trim(),
      gender: data.gender || "",
      residence: String(data.residence || "").trim(),
      notes: String(data.notes || "").trim(),
      cardId: data.cardId || "",
      createdAt: Date.now(),
      payments: {},
    };
    d.students.push(s);
    if (s.cardId) d.cards[s.cardId] = { studentId: s.id, groupId, name: s.name, code: s.code, at: Date.now() };
    persist();
    return s;
  },
  async updateStudent(groupId, id, patch) {
    const d = D();
    const s = d.students.find((x) => x.id === id);
    if (!s) return null;
    if (patch.cardId !== undefined && patch.cardId !== s.cardId) {
      Object.keys(d.cards).forEach((c) => { if (d.cards[c].studentId === id) delete d.cards[c]; });
      if (patch.cardId) d.cards[patch.cardId] = { studentId: id, groupId: s.groupId, name: patch.name || s.name, code: patch.code || s.code, at: Date.now() };
    }
    Object.assign(s, patch);
    if (s.cardId && d.cards[s.cardId]) { d.cards[s.cardId].name = s.name; d.cards[s.cardId].code = s.code; }
    persist();
    return s;
  },
  async deleteStudent(groupId, id) {
    const d = D();
    d.students = d.students.filter((x) => x.id !== id);
    Object.keys(d.cards).forEach((c) => { if (d.cards[c].studentId === id) delete d.cards[c]; });
    d.sessions.forEach((s) => { if (s.present) delete s.present[id]; if (s.excused) delete s.excused[id]; });
    d.exams.forEach((e) => { if (e.marks) delete e.marks[id]; });
    persist();
  },

  async getCard(cardId) { return D().cards[cardId] || null; },
  async claimCard(cardId, info) {
    const d = D();
    d.cards[cardId] = { ...info, at: Date.now() };
    const s = d.students.find((x) => x.id === info.studentId);
    if (s) s.cardId = cardId;
    persist();
    return d.cards[cardId];
  },
  async releaseCard(cardId) {
    const d = D();
    const c = d.cards[cardId];
    if (c) { const s = d.students.find((x) => x.id === c.studentId); if (s && s.cardId === cardId) s.cardId = ""; }
    delete d.cards[cardId];
    persist();
  },

  async openSession(groupId, groupName) {
    const d = D();
    const existing = d.sessions.find((s) => s.groupId === groupId && s.status === "open");
    if (existing) return existing;
    const s = { id: "sess" + Date.now().toString(36), groupId, groupName, date: dayKey(), openedAt: Date.now(), closedAt: null, status: "open", present: {}, excused: {} };
    d.sessions.push(s);
    persist();
    return s;
  },
  async closeSession(groupId, sessionId) {
    const d = D();
    const s = d.sessions.find((x) => x.id === sessionId);
    if (s) { s.status = "closed"; s.closedAt = Date.now(); }
    persist();
    return s;
  },
  async getOpenSessions() {
    const d = D();
    return d.sessions.filter((s) => s.status === "open").map((s) => ({ ...s, groupName: (d.groups.find((g) => g.id === s.groupId) || {}).name || "" }));
  },
  async listSessions(groupId, limit = 12) {
    const d = D();
    return d.sessions.filter((s) => s.groupId === groupId).sort((a, b) => (b.openedAt || 0) - (a.openedAt || 0)).slice(0, limit);
  },
  async getSession(groupId, sessionId) {
    const d = D();
    return d.sessions.find((s) => s.id === sessionId) || null;
  },
  async setAttendance(groupId, sessionId, studentId, status, late) {
    const d = D();
    const s = d.sessions.find((x) => x.id === sessionId);
    if (!s) return;
    s.present = s.present || {};
    s.excused = s.excused || {};
    delete s.present[studentId];
    delete s.excused[studentId];
    if (status === "present") s.present[studentId] = { at: Date.now(), late: !!late };
    if (status === "excused") s.excused[studentId] = { at: Date.now() };
    persist();
    return s;
  },
  async registerCardAttendance(card, session) {
    const d = D();
    const s = d.sessions.find((x) => x.id === session.id);
    if (!s) return { ok: false, reason: "nosession" };
    if (s.present && s.present[card.studentId]) return { ok: true, already: true, student: d.students.find((x) => x.id === card.studentId) };
    s.present = s.present || {};
    s.present[card.studentId] = { at: Date.now() };
    persist();
    return { ok: true, already: false, student: d.students.find((x) => x.id === card.studentId) };
  },

  async setPayment(groupId, studentId, month, patch) {
    const d = D();
    const s = d.students.find((x) => x.id === studentId);
    if (!s) return;
    s.payments = s.payments || {};
    s.payments[month] = { ...(s.payments[month] || {}), ...patch, at: Date.now() };
    persist();
    return s.payments[month];
  },

  async listExams(groupId) {
    const d = D();
    return d.exams.filter((e) => e.groupId === groupId).sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  },
  async createExam(groupId, data) {
    const d = D();
    const e = { id: "e" + Date.now().toString(36), groupId, title: data.title, date: data.date || dayKey(), max: Number(data.max) || 20, marks: {} };
    d.exams.push(e);
    persist();
    return e;
  },
  async updateExam(groupId, id, patch) {
    const d = D();
    const e = d.exams.find((x) => x.id === id);
    if (e) Object.assign(e, patch);
    persist();
    return e;
  },
  async setMark(groupId, examId, studentId, value) {
    const d = D();
    const e = d.exams.find((x) => x.id === examId);
    if (!e) return;
    e.marks = e.marks || {};
    if (value === null || value === undefined || value === "") delete e.marks[studentId];
    else e.marks[studentId] = Number(value);
    persist();
  },
  async deleteExam(groupId, id) {
    const d = D();
    d.exams = d.exams.filter((e) => e.id !== id);
    persist();
  },
};

/* ============================ النسخة الحقيقية ============================ */

async function initFirebase() {
  const appMod = await import(`${SDK}/firebase-app.js`);
  const authMod = await import(`${SDK}/firebase-auth.js`);
  const fs = await import(`${SDK}/firebase-firestore.js`);
  const app = appMod.initializeApp(FIREBASE_CONFIG);
  const auth = authMod.getAuth(app);
  // كاش محلي على الموبايل: القراية بتيجي منه، والكتابة بتستنى النت لو قطع
  let db;
  try {
    db = fs.initializeFirestore(app, {
      localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }),
    });
  } catch (e) {
    console.warn("local cache off", e);
    db = fs.getFirestore(app);
  }
  await authMod.setPersistence(auth, authMod.browserLocalPersistence).catch(() => {});
  fb = { app, auth, db, authMod, fs };
  return fb;
}

/* كل مسار بيتبني من dbpath.js — مستحيل يدخل فيه جزء ناقص، ولو ناقص بنقول إيه هو بالعربي */
const groupsCol = () => fb.fs.collection(fb.db, ...groupsPath(uid()));
const gcol = (gid) => fb.fs.doc(fb.db, ...groupPath(uid(), gid));
const scol = (gid) => fb.fs.collection(fb.db, ...groupSubPath(uid(), gid, "students"));
const sesscol = (gid) => fb.fs.collection(fb.db, ...groupSubPath(uid(), gid, "sessions"));
const examcol = (gid) => fb.fs.collection(fb.db, ...groupSubPath(uid(), gid, "exams"));
const cardDoc = (cid) => fb.fs.doc(fb.db, ...cardPath(uid(), cid));
const metaDoc = () => fb.fs.doc(fb.db, ...metaPath(uid(), "door"));
const userDoc = () => fb.fs.doc(fb.db, ...userPath(uid()));
const settingsDoc = () => fb.fs.doc(fb.db, ...metaPath(uid(), "settings"));

/* سبب فشل الحفظ: مش داخل، ولا القواعد مش منشورة، ولا النت قطع، ولا حاجة تانية */
export function saveErrorInfo(err) {
  const code = String((err && (err.code || err.message)) || "").trim();
  const message = String((err && err.message) || "");
  if (err) console.error("[kashkool]", err);
  // بيانات ناقصة: الخطأ نفسه بيقول إيه اللي محتاجينه
  if (err && (err.code === "missing" || err.name === "MissingValueError")) {
    const what = (err && err.field) || "بيانات ناقصة";
    return { kind: "missing", title: "ناقص حاجة قبل الحفظ", sub: `محتاج ${what}. اقفل الرسالة، اكتبها أو اختارها، وجرّب تاني.` };
  }
  const signedIn = fb && fb.auth ? !!fb.auth.currentUser : true;
  if (/permission-denied|insufficient|unauthenticated|unauthorized/i.test(code)) {
    if (!signedIn) {
      return { kind: "auth", title: "مش مسجل دخول", sub: "سجّل دخول بحساب جوجل الأول، وبعد كده جرّب تحفظ تاني." };
    }
    return { kind: "rules", title: "مش مسموح بالحفظ", sub: "قواعد الأمان في Firebase لسه مش منشورة. افتح Firestore ثم تبويب Rules، الصق القواعد، واضغط Publish." };
  }
  if (/unavailable|network|offline|deadline|timeout|connection|disconnect/i.test(code)) {
    return { kind: "network", title: "النت قطع", sub: "الحفظ ماحصلش. اتأكد من الاتصال بالنت وجرّب تاني." };
  }
  // أي خطأ برمجي (زي Cannot read properties…) بيتقال بالعربي، والتفاصيل بتتسجل في الكونسول بس
  if (err instanceof TypeError || err instanceof ReferenceError || /cannot read propert|cannot set propert|cannot destructure|is not a function|is not iterable|undefined is not|null is not/i.test(message)) {
    return { kind: "bug", title: "الحفظ ماحصلش", sub: "في بيانات ناقصة في الشاشة. اقفل الرسالة، اعمل تحديث للصفحة، وجرّب تاني." };
  }
  return { kind: "other", title: "الحفظ ماحصلش", sub: "جرّب تاني. لو المشكلة فضلت، ابعت الكود ده: " + (code || "مش معروف") };
}
export const friendlyError = (err) => saveErrorInfo(err).title;

/* سبب فشل الدخول، بالعربي، عشان المستر يعرف يعمل إيه */
let lastAuthError = null;
export function describeAuthError(err) {
  const code = String((err && (err.code || err.message)) || "").trim();
  if (/configuration-not-found|operation-not-allowed|admin-restricted/i.test(code))
    return { kind: "google-off", title: "الدخول بجوجل مش متفعّل", sub: "من Firebase ثم Authentication ثم Sign-in method ثم Google ثم Enable" };
  if (/unauthorized-domain|invalid-continue-uri/i.test(code))
    return { kind: "domain", title: "الدومين ده مش مسموح", sub: "من Firebase ثم Authentication ثم Settings ثم Authorized domains ثم Add domain" };
  if (/popup-blocked/i.test(code))
    return { kind: "popup", title: "المتصفح منع نافذة الدخول", sub: "اسمح بالنوافذ المنبثقة، أو افتح الموقع في كروم أو سفاري" };
  if (/popup-closed-by-user|cancelled-popup-request/i.test(code))
    return { kind: "cancelled", title: "مكملتش الدخول", sub: "قفلت نافذة جوجل قبل ما تختار حسابك. جرّب تاني" };
  if (/account-exists-with-different-credential/i.test(code))
    return { kind: "other-account", title: "الإيميل ده متسجل بطريقة تانية", sub: "جرّب تدخل بحساب جوجل اللي عليه بياناتك." };
  if (/network-request-failed|timeout|unavailable|offline/i.test(code))
    return { kind: "network", title: "النت قطع", sub: "الدخول ماحصلش. اتأكد من الاتصال بالنت وجرّب تاني" };
  return { kind: "other", title: "الدخول ماحصلش", sub: "جرّب تاني. لو المشكلة فضلت، ابعت الكود ده: " + (code || "مش معروف") };
}

const liveApi = {
  async signIn() {
    const provider = new fb.authMod.GoogleAuthProvider();
    lastAuthError = null;
    try {
      const res = await fb.authMod.signInWithPopup(fb.auth, provider);
      await ensureUserDoc(res.user);
      // بنحط المستخدم في الحالة على طول: مستمع onAuthStateChanged بيوصل متأخر،
      // ولو استنينا عليه الشاشة بترجع لزرار الدخول بعد ما الدخول ينجح.
      if (res && res.user) state.user = { uid: res.user.uid, name: res.user.displayName || "", email: res.user.email || "", photo: res.user.photoURL || "" };
      return res.user;
    } catch (e) {
      const code = String((e && e.code) || "");
      // المتصفح منع النافذة (أو مش بيدعمها زي متصفح واتساب): بنحول على صفحة جوجل بدلها
      if (/popup-blocked|operation-not-supported|web-storage-unsupported/i.test(code)) {
        try {
          await fb.authMod.signInWithRedirect(fb.auth, provider);
          return null;
        } catch (e2) { lastAuthError = e2; throw e2; }
      }
      lastAuthError = e;
      throw e;
    }
  },
  async signOut() { await fb.authMod.signOut(fb.auth); state.user = null; },
  async restore() {
    // لو رجعنا من صفحة جوجل وفيه خطأ، لازم يتقال للمستر بدل ما الشاشة ترجع ساكتة
    try {
      await fb.authMod.getRedirectResult(fb.auth);
    } catch (e) {
      lastAuthError = e;
    }
    return new Promise((resolve) => {
      fb.authMod.onAuthStateChanged(fb.auth, async (u) => {
        if (u) { await ensureUserDoc(u); state.user = { uid: u.uid, name: u.displayName || "", email: u.email || "", photo: u.photoURL || "" }; }
        else state.user = null;
        resolve(state.user);
      });
    });
  },
  async getSettings() {
    const snap = await fb.fs.getDoc(settingsDoc()).catch(() => null);
    return { ...DEFAULT_SETTINGS, ...(snap && snap.exists() ? snap.data() : {}) };
  },
  async saveSettings(patch) { await fb.fs.setDoc(settingsDoc(), patch, { merge: true }); return patch; },
  async getProfile() {
    const snap = await fb.fs.getDoc(userDoc());
    const d = (snap && snap.exists() ? snap.data() : null) || {};
    const u = state.user || {};
    return { name: d.name || u.name || "", email: d.email || u.email || "", centerName: d.centerName || "" };
  },
  async setProfile(patch) {
    await fb.fs.setDoc(userDoc(), patch, { merge: true });
    return patch;
  },

  async listGroups() {
    const snap = await fb.fs.getDocs(fb.fs.query(groupsCol(), fb.fs.orderBy("createdAt", "asc")));
    const groups = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const opens = await this.getOpenSessions().catch(() => []);
    const counts = {};
    for (const g of groups) {
      try { counts[g.id] = (await fb.fs.getDocs(scol(g.id))).size; } catch { counts[g.id] = 0; }
    }
    return groups.map((g) => ({ ...g, studentCount: counts[g.id] || 0, openSession: opens.find((s) => s.groupId === g.id) || null }));
  },
  async getGroup(id) {
    const snap = await fb.fs.getDoc(gcol(id));
    if (!snap.exists()) return null;
    const st = await fb.fs.getDocs(scol(id));
    const opens = await this.getOpenSessions().catch(() => []);
    return { id: snap.id, ...snap.data(), studentCount: st.size, openSession: opens.find((s) => s.groupId === id) || null };
  },
  async createGroup(data) {
    const ref = await fb.fs.addDoc(groupsCol(), {
      name: data.name, days: data.days || "", time: data.time || "",
      fee: Number(data.fee) || 0, note: data.note || "", createdAt: Date.now(),
    });
    return { id: ref.id, ...data };
  },
  async updateGroup(id, patch) { await fb.fs.updateDoc(gcol(id), patch); },
  async deleteGroup(id) {
    const students = await fb.fs.getDocs(scol(id));
    for (const s of students.docs) {
      const cid = s.data().cardId;
      if (cid) await fb.fs.deleteDoc(cardDoc(cid)).catch(() => {});
      await fb.fs.deleteDoc(s.ref).catch(() => {});
    }
    const sessions = await fb.fs.getDocs(sesscol(id));
    for (const s of sessions.docs) await fb.fs.deleteDoc(s.ref).catch(() => {});
    const exams = await fb.fs.getDocs(examcol(id));
    for (const e of exams.docs) await fb.fs.deleteDoc(e.ref).catch(() => {});
    await fb.fs.deleteDoc(gcol(id)).catch(() => {});
  },

  async listStudents(groupId) {
    const snap = await fb.fs.getDocs(scol(groupId));
    return snap.docs.map((d) => ({ id: d.id, groupId, ...d.data() })).sort((a, b) => String(a.name).localeCompare(String(b.name), "ar"));
  },
  async listAllStudents() {
    const groups = await fb.fs.getDocs(groupsCol());
    const gname = {};
    groups.docs.forEach((d) => (gname[d.id] = d.data().name));
    const out = [];
    for (const g of groups.docs) {
      const st = await fb.fs.getDocs(scol(g.id));
      st.docs.forEach((d) => out.push({ id: d.id, groupId: g.id, groupName: gname[g.id], ...d.data() }));
    }
    return out.sort((a, b) => String(a.name).localeCompare(String(b.name), "ar"));
  },
  async createStudent(groupId, data) {
    const payload = {
      code: String(data.code || "").trim(), name: String(data.name || "").trim(),
      parentPhone: String(data.parentPhone || "").trim(), parentPhone2: String(data.parentPhone2 || "").trim(),
      gender: data.gender || "", residence: String(data.residence || "").trim(),
      notes: String(data.notes || "").trim(), cardId: data.cardId || "", createdAt: Date.now(), payments: {},
    };
    const ref = await fb.fs.addDoc(scol(groupId), payload);
    if (payload.cardId) await fb.fs.setDoc(cardDoc(payload.cardId), { studentId: ref.id, groupId, name: payload.name, code: payload.code, at: Date.now() });
    return { id: ref.id, groupId, ...payload };
  },
  /* استيراد دفعة طلاب: كله مرة واحدة، ولو فشل أي حاجة مفيش ولا طالب بيتحفظ */
  async createStudents(groupId, rows) {
    const list = Array.isArray(rows) ? rows : [];
    if (!list.length) return [];
    const col = scol(groupId);
    const batch = fb.fs.writeBatch(fb.db);
    const out = [];
    for (const r of list) {
      const ref = fb.fs.doc(col);
      const payload = {
        code: String(r.code || "").trim(), name: String(r.name || "").trim(),
        parentPhone: String(r.parentPhone || "").trim(), parentPhone2: String(r.parentPhone2 || "").trim(),
        gender: r.gender || "", residence: String(r.residence || "").trim(),
        notes: String(r.notes || "").trim(), cardId: "", createdAt: Date.now(), payments: {},
      };
      batch.set(ref, payload);
      out.push({ id: ref.id, groupId, ...payload });
    }
    await batch.commit();
    return out;
  },
  async updateStudent(groupId, id, patch) {
    const ref = fb.fs.doc(scol(groupId), need(id, "الطالب"));
    const before = (await fb.fs.getDoc(ref)).data() || {};
    await fb.fs.updateDoc(ref, patch);
    const cardId = patch.cardId;
    if (cardId !== undefined && cardId !== before.cardId) {
      if (before.cardId) await fb.fs.deleteDoc(cardDoc(before.cardId)).catch(() => {});
      if (cardId) await fb.fs.setDoc(cardDoc(cardId), { studentId: id, groupId, name: patch.name || before.name, code: patch.code || before.code, at: Date.now() });
    } else if (before.cardId && (patch.name || patch.code)) {
      await fb.fs.setDoc(cardDoc(before.cardId), { name: patch.name || before.name, code: patch.code || before.code }, { merge: true }).catch(() => {});
    }
  },
  async deleteStudent(groupId, id) {
    const ref = fb.fs.doc(scol(groupId), need(id, "الطالب"));
    const d = (await fb.fs.getDoc(ref)).data() || {};
    if (d.cardId) await fb.fs.deleteDoc(cardDoc(d.cardId)).catch(() => {});
    await fb.fs.deleteDoc(ref);
  },

  async getCard(cardId) {
    const snap = await fb.fs.getDoc(cardDoc(cardId));
    return snap.exists() ? snap.data() : null;
  },
  async claimCard(cardId, info) {
    await fb.fs.setDoc(cardDoc(cardId), { ...info, at: Date.now() });
    await fb.fs.updateDoc(fb.fs.doc(scol(info.groupId), need(info.studentId, "الطالب")), { cardId });
    return info;
  },
  async releaseCard(cardId) {
    const snap = await fb.fs.getDoc(cardDoc(cardId));
    if (snap.exists()) {
      const c = snap.data();
      await fb.fs.updateDoc(fb.fs.doc(scol(c.groupId), need(c.studentId, "الطالب")), { cardId: "" }).catch(() => {});
    }
    await fb.fs.deleteDoc(cardDoc(cardId)).catch(() => {});
  },

  async openSession(groupId, groupName) {
    const opens = await this.getOpenSessions();
    const existing = opens.find((s) => s.groupId === groupId);
    if (existing) return existing;
    const payload = { groupId, groupName, date: dayKey(), openedAt: Date.now(), closedAt: null, status: "open", present: {}, excused: {} };
    const ref = await fb.fs.addDoc(sesscol(groupId), payload);
    await fb.fs.setDoc(metaDoc(), { open: { [groupId]: { sessionId: ref.id, groupName, openedAt: payload.openedAt, date: payload.date } } }, { merge: true });
    return { id: ref.id, ...payload };
  },
  async closeSession(groupId, sessionId) {
    await fb.fs.updateDoc(fb.fs.doc(sesscol(groupId), need(sessionId, "الحصة")), { status: "closed", closedAt: Date.now() });
    const snap = await fb.fs.getDoc(metaDoc());
    if (snap.exists() && snap.data().open && snap.data().open[groupId]) {
      await fb.fs.updateDoc(metaDoc(), { [`open.${groupId}`]: fb.fs.deleteField() });
    }
  },
  async getOpenSessions() {
    const snap = await fb.fs.getDoc(metaDoc()).catch(() => null);
    if (!snap || !snap.exists()) return [];
    const open = snap.data().open || {};
    const out = [];
    for (const [gid, info] of Object.entries(open)) {
      try {
        // مجموعة قديمة أو بيانات ناقصة: نتخطاها بدل ما الشاشة كلها تقع
        if (!gid || !info || !info.sessionId) continue;
        const s = await fb.fs.getDoc(fb.fs.doc(sesscol(gid), info.sessionId)).catch(() => null);
        if (s && s.exists() && s.data().status === "open") out.push({ id: s.id, groupId: gid, groupName: s.data().groupName || info.groupName, ...s.data() });
        else await fb.fs.updateDoc(metaDoc(), { [`open.${gid}`]: fb.fs.deleteField() }).catch(() => {});
      } catch (e) {
        console.warn("open session skipped", gid, e);
      }
    }
    return out;
  },
  async listSessions(groupId, limit = 12) {
    const snap = await fb.fs.getDocs(fb.fs.query(sesscol(groupId), fb.fs.orderBy("openedAt", "desc"), fb.fs.limit(limit)));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },
  async getSession(groupId, sessionId) {
    const snap = await fb.fs.getDoc(fb.fs.doc(sesscol(groupId), need(sessionId, "الحصة")));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  },
  async setAttendance(groupId, sessionId, studentId, status, late) {
    const ref = fb.fs.doc(sesscol(groupId), need(sessionId, "الحصة"));
    const patch = {};
    patch[`present.${studentId}`] = fb.fs.deleteField();
    patch[`excused.${studentId}`] = fb.fs.deleteField();
    if (status === "present") patch[`present.${studentId}`] = { at: Date.now(), late: !!late };
    if (status === "excused") patch[`excused.${studentId}`] = { at: Date.now() };
    await fb.fs.updateDoc(ref, patch);
  },
  async registerCardAttendance(card, session) {
    const ref = fb.fs.doc(sesscol(card.groupId), need(session && session.id, "الحصة"));
    const snap = await fb.fs.getDoc(ref);
    if (!snap.exists()) return { ok: false, reason: "nosession" };
    const data = snap.data();
    if (data.present && data.present[card.studentId]) return { ok: true, already: true };
    await fb.fs.updateDoc(ref, { [`present.${card.studentId}`]: { at: Date.now() } });
    return { ok: true, already: false };
  },

  async setPayment(groupId, studentId, month, patch) {
    const ref = fb.fs.doc(scol(groupId), need(studentId, "الطالب"));
    const cur = (await fb.fs.getDoc(ref)).data() || {};
    const payments = cur.payments || {};
    payments[month] = { ...(payments[month] || {}), ...patch, at: Date.now() };
    await fb.fs.updateDoc(ref, { payments });
    return payments[month];
  },

  async listExams(groupId) {
    const snap = await fb.fs.getDocs(fb.fs.query(examcol(groupId), fb.fs.orderBy("date", "desc")));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  },
  async createExam(groupId, data) {
    const ref = await fb.fs.addDoc(examcol(groupId), { title: data.title, date: data.date || dayKey(), max: Number(data.max) || 20, marks: {} });
    return { id: ref.id, ...data, marks: {} };
  },
  async updateExam(groupId, id, patch) { await fb.fs.updateDoc(fb.fs.doc(examcol(groupId), need(id, "الامتحان")), patch); },
  async setMark(groupId, examId, studentId, value) {
    const ref = fb.fs.doc(examcol(groupId), need(examId, "الامتحان"));
    const patch = {};
    const n = value === "" || value === null || value === undefined ? NaN : Number(value);
    patch[`marks.${studentId}`] = Number.isNaN(n) ? fb.fs.deleteField() : n;
    await fb.fs.updateDoc(ref, patch);
  },
  async deleteExam(groupId, id) { await fb.fs.deleteDoc(fb.fs.doc(examcol(groupId), need(id, "الامتحان"))); },
};

async function ensureUserDoc(u) {
  // أول حاجة بنكتبها بعد الدخول. لو فشلت (قواعد مش منشورة مثلاً) لازم تتقال للمستر،
  // مش تتبلع، وإلا الدخول يبان ناجح وكل حفظ بعده يفشل من غير سبب واضح.
  const ref = fb.fs.doc(fb.db, ...userPath(u && u.uid));
  try {
    const snap = await fb.fs.getDoc(ref);
    if (!snap.exists()) {
      await fb.fs.setDoc(ref, { name: u.displayName || "", email: u.email || "", centerName: "", createdAt: Date.now() }, { merge: true });
    }
    state.profileError = null;
  } catch (e) {
    state.profileError = saveErrorInfo(e);
  }
}

/* ============================ الواجهة الموحدة ============================ */

let api = demoApi;

export const store = {
  get mode() { return state.mode; },
  get user() { return state.user; },
  get authError() { return lastAuthError; },
  clearAuthError() { lastAuthError = null; },
  get fallback() { return state.fallback; },
  get profileError() { return state.profileError; },
  clearProfileError() { state.profileError = null; },
  async init() {
    const params = new URLSearchParams(location.search);
    if (isConfigured() && !params.has("demo")) {
      try {
        await initFirebase();
        state.mode = "live";
        api = liveApi;
      } catch (e) {
        console.warn("fallback to demo", e);
        state.mode = "demo";
        state.fallback = e;
        api = demoApi;
      }
    }
    if (state.mode === "demo") api = demoApi;
    state.ready = true;
    return state.mode;
  },
  restore: () => api.restore(),
  signIn: () => api.signIn(),
  signOut: () => api.signOut(),
  getProfile: () => api.getProfile(),
  getSettings: () => api.getSettings(),
  saveSettings: (p) => api.saveSettings(p),
  setProfile: (p) => api.setProfile(p),
  listGroups: () => api.listGroups(),
  getGroup: (id) => api.getGroup(id),
  createGroup: (d) => api.createGroup(d),
  updateGroup: (id, p) => api.updateGroup(id, p),
  deleteGroup: (id) => api.deleteGroup(id),
  listStudents: (gid) => api.listStudents(gid),
  listAllStudents: () => api.listAllStudents(),
  createStudent: (gid, d) => api.createStudent(gid, d),
  createStudents: (gid, rows) => api.createStudents(gid, rows),
  updateStudent: (gid, id, p) => api.updateStudent(gid, id, p),
  deleteStudent: (gid, id) => api.deleteStudent(gid, id),
  getCard: (cid) => api.getCard(cid),
  claimCard: (cid, info) => api.claimCard(cid, info),
  releaseCard: (cid) => api.releaseCard(cid),
  openSession: (gid, name) => api.openSession(gid, name),
  closeSession: (gid, sid) => api.closeSession(gid, sid),
  getOpenSessions: () => api.getOpenSessions(),
  listSessions: (gid, n) => api.listSessions(gid, n),
  getSession: (gid, sid) => api.getSession(gid, sid),
  setAttendance: (gid, sid, st, status, late) => api.setAttendance(gid, sid, st, status, late),
  registerCardAttendance: (c, s) => api.registerCardAttendance(c, s),
  setPayment: (gid, sid, m, p) => api.setPayment(gid, sid, m, p),
  listExams: (gid) => api.listExams(gid),
  createExam: (gid, d) => api.createExam(gid, d),
  updateExam: (gid, id, p) => api.updateExam(gid, id, p),
  setMark: (gid, eid, sid, v) => api.setMark(gid, eid, sid, v),
  deleteExam: (gid, id) => api.deleteExam(gid, id),
};

export { APP_NAME, DEFAULT_SETTINGS };
