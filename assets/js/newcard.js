/* ============================================================
   الكارت — بيانات الطالب الجديد أو ربطه بطالب موجود
   نفس اللوحة بتتستخدم في صفحة «تسجيل الكروت» وفي النافذة
   اللي بتفتح لوحدها لما تلمس كارت جديد وانت في أي شاشة.
   ============================================================ */
import { h, icon, toast, sound, dropdown, confirmBox, sheet, latinDigits } from "./ui.js";
import { store, saveErrorInfo } from "./store.js";
import { S, refresh } from "./state.js";
import { avatarOf, cardBadge } from "./shared.js";
import { normalize, toLatinDigits } from "./arabic.js";

/* الكارت بيتعرض مجموعات مجموعات عشان يتقري بالعين */
export const cardLabel = (id) => String(id || "").toUpperCase().replace(/(.{4})(?=.)/g, "$1 ");

/* أكواد الطلبة بتتحسب من أعلى كود موجود + ١ */
export function nextCode(students) {
  let max = 0;
  (students || []).forEach((s) => {
    const n = parseInt(String(s.code || "").replace(/\D+/g, ""), 10);
    if (!Number.isNaN(n) && n > max) max = n;
  });
  return max ? String(max + 1) : "";
}

const field = (label, input, err) =>
  h("div", { class: "field" },
    h("label", { class: "field-label" }, label),
    input,
    err || null
  );

/* شريط الكارت اللي في إيدك */
export function cardStrip(cardId, badgeText) {
  return h("div", { class: `nfc-card ${cardId ? "" : "waiting"}` },
    h("div", { class: "nfc-card-ic" }, icon("cardTap")),
    h("div", { class: "grow" },
      h("div", { class: "nfc-card-k" }, "الكارت اللي في إيدك"),
      h("b", { class: "nfc-num", dir: "ltr" }, cardId ? cardLabel(cardId) : "—")
    ),
    h("span", { class: "badge badge-ok" }, badgeText || (cardId ? "كارت جديد" : "مستني كارت"))
  );
}

/* ============================================================
   لوحة الكارت: طالب جديد ولا طالب موجود
   ============================================================ */
export function cardPanel(opts = {}) {
  const { cardId = "", groupId = "", onDone = null, onCancel = null } = opts;
  const groups = S.groups || [];
  let gid = groups.some((g) => g.id === groupId) ? groupId : (groups[0] && groups[0].id) || "";
  let card = String(cardId || "").toUpperCase();
  let dirty = false;
  let students = null;

  const strip = cardStrip(card);

  /* ---------- التابات ---------- */
  const tabNew = h("button", { type: "button", class: "on" }, "طالب جديد");
  const tabOld = h("button", { type: "button" }, "طالب موجود");
  const tabs = h("div", { class: "seg" }, tabNew, tabOld);

  /* ---------- طالب جديد ---------- */
  const nameEl = h("input", { class: "input", placeholder: "اسم الطالب بالكامل" });
  const codeEl = latinDigits(h("input", { class: "input", placeholder: "مثال: 1042", inputmode: "numeric" }));
  const phoneEl = latinDigits(h("input", { class: "input", placeholder: "01xxxxxxxxx", inputmode: "tel", dir: "ltr" }));
  const placeEl = h("input", { class: "input", placeholder: "مثال: سموحة" });

  const errName = h("div", { class: "field-err" });
  const errCode = h("div", { class: "field-err" });
  const errPhone = h("div", { class: "field-err" });

  [nameEl, codeEl, phoneEl, placeEl].forEach((el) =>
    el.addEventListener("input", () => { dirty = true; })
  );

  const groupDd = dropdown({
    options: groups.map((g) => ({ value: g.id, label: g.name, sub: `${g.studentCount || 0} طالب` })),
    value: gid,
    placeholder: "اختار المجموعة",
    onChange: (v) => { gid = v; },
  });

  const saveBtn = h("button", { class: "btn btn-primary grow", type: "button" }, icon("check"), "احفظ الطالب واربط الكارت");

  const newBody = h("div", {},
    field("اسم الطالب", nameEl, errName),
    h("div", { class: "form-grid" },
      field("كود الطالب", codeEl, errCode),
      field("رقم ولي الأمر", phoneEl, errPhone),
      field("المجموعة", groupDd.el),
      field("مكان الإقامة (اختياري)", placeEl)
    ),
    h("div", { class: "row gap8 mt6" }, saveBtn)
  );

  /* ---------- طالب موجود ---------- */
  const searchEl = h("input", { class: "input", placeholder: "دوّر بالاسم أو الكود…" });
  const pickList = h("div", { class: "pick-list" });
  const oldBody = h("div", {},
    h("div", { class: "hint-box" }, icon("card"), h("div", {}, "الكارت هيتسجل على الطالب اللي هتختاره. لو عنده كارت قديم، هيتشال ويتسجل الجديد.")),
    h("div", { class: "mt14" }, searchEl),
    pickList
  );

  /* ---------- تلوين القائمة ---------- */
  let filter = "";
  function paintList() {
    pickList.innerHTML = "";
    if (!students) {
      pickList.append(h("div", { class: "empty", style: { padding: "20px" } }, h("b", {}, "بجيب الطلاب…")));
      return;
    }
    const rows = students.filter((s) => !filter
      || normalize(s.name).includes(normalize(filter))
      || String(s.code || "").includes(filter));
    if (!rows.length) {
      pickList.append(h("div", { class: "empty", style: { padding: "20px" } }, h("b", {}, "مفيش طالب بالاسم ده")));
      return;
    }
    rows.slice(0, 60).forEach((st) => {
      pickList.append(h("div", { class: "pick-item", on: { click: () => pickStudent(st) } },
        avatarOf(st, "sm"),
        h("div", { class: "grow" },
          h("b", { style: { fontSize: "14px" } }, st.name),
          h("div", { class: "tiny muted" }, "كود " + (st.code || "—") + (st.groupName ? " · " + st.groupName : ""))
        ),
        cardBadge(st)
      ));
    });
  }

  async function loadStudents() {
    if (students) return;
    try { students = await store.listAllStudents(); } catch { students = []; }
    paintList();
  }

  /* ---------- التبديل بين التابين ---------- */
  function setMode(m) {
    mode = m;
    tabNew.classList.toggle("on", m === "new");
    tabOld.classList.toggle("on", m === "old");
    newBody.classList.toggle("hidden", m !== "new");
    oldBody.classList.toggle("hidden", m !== "old");
    if (m === "old") { loadStudents(); setTimeout(() => searchEl.focus(), 40); }
  }
  let mode = "new";
  tabNew.addEventListener("click", () => setMode("new"));
  tabOld.addEventListener("click", () => setMode("old"));
  searchEl.addEventListener("input", () => { filter = searchEl.value.trim(); paintList(); });

  /* ---------- الكارت ---------- */
  async function suggestCode() {
    if (codeEl.value.trim()) return;
    try {
      const all = await store.listAllStudents();
      if (!codeEl.value.trim()) codeEl.value = nextCode(all);
    } catch {}
  }

  /* ---------- حفظ طالب جديد ---------- */
  async function save() {
    if (!card) { toast("مفيش كارت متقرأ", { type: "warn", sub: "حط الكارت على ضهر الموبايل الأول" }); sound.err(); return; }
    if (!gid) { toast("اختار المجموعة الأول", { type: "warn" }); return; }

    [errName, errCode, errPhone].forEach((x) => (x.textContent = ""));
    [nameEl, codeEl, phoneEl].forEach((x) => x.classList.remove("err"));
    let bad = false;
    if (!nameEl.value.trim()) { errName.textContent = "اكتب اسم الطالب"; nameEl.classList.add("err"); bad = true; }
    if (!codeEl.value.trim()) { errCode.textContent = "اكتب كود الطالب"; codeEl.classList.add("err"); bad = true; }
    if (!phoneEl.value.trim()) { errPhone.textContent = "اكتب رقم ولي الأمر"; phoneEl.classList.add("err"); bad = true; }
    if (bad) return;

    const data = {
      name: nameEl.value.trim(),
      code: toLatinDigits(codeEl.value).trim(),
      parentPhone: toLatinDigits(phoneEl.value).trim(),
      residence: placeEl.value.trim(),
      cardId: card,
    };

    saveBtn.disabled = true;
    try {
      const taken = await store.getCard(card).catch(() => null);
      if (taken) {
        saveBtn.disabled = false;
        toast("الكارت ده اتسجل قبل كده", { type: "warn", sub: taken.name || "" });
        sound.dup();
        return;
      }
      const st = await store.createStudent(gid, data);
      sound.ok();
      toast("تم تسجيل الكارت", { sub: `${data.name} · ${cardLabel(card)}` });
      dirty = false;
      if (onDone) onDone({ student: st, cardId: card });
    } catch (e) {
      saveBtn.disabled = false;
      const info = saveErrorInfo(e);
      toast(info.title, { type: "err", sub: info.sub, ms: 7000 });
    }
  }
  saveBtn.addEventListener("click", save);

  /* ---------- ربط الكارت بطالب موجود ---------- */
  async function pickStudent(st) {
    if (!card) { toast("حط الكارت الأول", { type: "warn" }); return; }
    if (st.cardId === card) { toast("الكارت ده متسجل للطالب خلاص", { type: "warn", sub: st.name }); sound.dup(); return; }
    if (st.cardId) {
      const ok = await confirmBox(`نبدّل كارت ${st.name}؟`, { ok: "بدّل", sub: "الكارت القديم هيتشال والجديد هيتسجل" });
      if (!ok) return;
    }
    try {
      if (st.cardId) await store.releaseCard(st.cardId).catch(() => {});
      await store.claimCard(card, { studentId: st.id, groupId: st.groupId, name: st.name, code: st.code });
      sound.ok();
      toast("تم تسجيل الكارت", { sub: `${st.name} · ${cardLabel(card)}` });
      dirty = false;
      if (onDone) onDone({ student: st, cardId: card });
    } catch (e) {
      toast("مقدرتش أسجل الكارت", { type: "err", sub: "جرّب تاني" });
    }
  }

  const el = h("div", { class: "nfc-form" },
    strip,
    h("div", { class: "row gap10 mt6", style: { justifyContent: "space-between", flexWrap: "wrap" } },
      tabs,
      onCancel ? h("button", { class: "btn btn-sm btn-ghost", type: "button", on: { click: () => onCancel() } }, "بعدين") : null
    ),
    h("div", { class: "mt14" }, newBody, oldBody),
    h("p", { class: "tiny muted mt10" }, "الكارت هيتسجل على الطالب، وأول ما يلمسه على الباب حضوره هيتحسب لوحده.")
  );

  oldBody.classList.add("hidden");
  if (card) suggestCode();

  return {
    el,
    setMode,
    get cardId() { return card; },
    get dirty() { return dirty; },
  };
}

/* ============================================================
   نافذة «كارت جديد» — من أي شاشة تانية
   ============================================================ */
export function openNewCardSheet(cardId, groupId) {
  const panel = cardPanel({
    cardId,
    groupId,
    onDone: async () => {
      s.close();
      try { S.groups = await store.listGroups(); } catch {}
      refresh();
    },
  });
  const s = sheet(panel.el, { title: "كارت جديد", sub: "الكارت ده مش متسجل — اعمله لطالب جديد أو اربطه بطالب موجود", size: "md" });
  return s;
}
