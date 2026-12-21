/* ============================================================
   تسجيل الطالب بكارت جديد (NFC)
   الصفحة: تحط كارت لسه مش متسجل → يظهر على طول → تكتب بيانات
   الطالب → يتحفظ والكارت يتسجل عليه.
   وبيتفتح كمان كنافذة من أي شاشة تانية في الموقع.
   ============================================================ */
import { h, icon, toast, sound, dropdown, sheet } from "./ui.js";
import { store } from "./store.js";
import { S, go, refresh } from "./state.js";
import { emptyState } from "./shared.js";
import { nfc, nfcSupported, startNfc, stopNfc, setPageCardHandler, setPageNfcListener, dispatch } from "./nfc.js";

/* الكارت بيتعرض مجموعات مجموعات عشان يتقري بالعين */
export const cardLabel = (id) => String(id || "").toUpperCase().replace(/(.{4})(?=.)/g, "$1 ");

const field = (label, input, err) =>
  h("div", { class: "field" },
    h("label", { class: "field-label" }, label),
    input,
    err || null
  );

/* أكواد الطلبة بتتحسب من أعلى كود موجود + ١ */
export function nextCode(students) {
  let max = 0;
  (students || []).forEach((s) => {
    const n = parseInt(String(s.code || "").replace(/\D+/g, ""), 10);
    if (!Number.isNaN(n) && n > max) max = n;
  });
  return max ? String(max + 1) : "";
}

/* ============================================================
   فورم الطالب الجديد
   ============================================================ */
export function newCardForm(opts = {}) {
  const { cardId = "", groupId = "", onSaved = null, onCancel = null } = opts;
  const groups = S.groups || [];
  let gid = groups.some((g) => g.id === groupId) ? groupId : (groups[0] && groups[0].id) || "";
  let card = String(cardId || "").toUpperCase();
  let dirty = false;

  /* ---------- شريط الكارت ---------- */
  const cardNum = h("b", { class: "nfc-num", dir: "ltr" }, card ? cardLabel(card) : "—");
  const cardK = h("div", { class: "nfc-card-k" }, "الكارت اللي في إيدك");
  const cardStrip = h("div", { class: `nfc-card ${card ? "" : "waiting"}` },
    h("div", { class: "nfc-card-ic" }, icon("cardTap")),
    h("div", { class: "grow" }, cardK, cardNum),
    h("span", { class: "badge badge-ok" }, card ? "كارت جديد" : "مستني كارت")
  );

  /* ---------- الحقول ---------- */
  const nameEl = h("input", { class: "input", placeholder: "اسم الطالب بالكامل" });
  const codeEl = h("input", { class: "input", placeholder: "مثال: 1042", inputmode: "numeric" });
  const phoneEl = h("input", { class: "input", placeholder: "01xxxxxxxxx", inputmode: "tel", dir: "ltr" });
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

  const el = h("div", { class: "nfc-form" },
    cardStrip,
    field("اسم الطالب", nameEl, errName),
    h("div", { class: "form-grid" },
      field("كود الطالب", codeEl, errCode),
      field("رقم ولي الأمر", phoneEl, errPhone),
      field("المجموعة", groupDd.el),
      field("مكان الإقامة (اختياري)", placeEl)
    ),
    h("div", { class: "row gap8 mt6" },
      saveBtn,
      onCancel ? h("button", { class: "btn btn-ghost", type: "button", on: { click: () => onCancel() } }, "بعدين") : null
    ),
    h("p", { class: "tiny muted mt10" }, "الكارت هيتسجل على الطالب، وأول ما يلمسه على الباب حضوره هيتحسب لوحده.")
  );

  /* ---------- الكارت ---------- */
  function paintCard() {
    cardNum.textContent = card ? cardLabel(card) : "—";
    cardStrip.classList.toggle("waiting", !card);
    cardStrip.querySelector(".badge").textContent = card ? "كارت جديد" : "مستني كارت";
  }

  async function setCard(id) {
    card = String(id || "").toUpperCase();
    paintCard();
    if (!codeEl.value.trim()) {
      try {
        const all = await store.listAllStudents();
        if (!codeEl.value.trim()) codeEl.value = nextCode(all);
      } catch {}
    }
  }

  function reset() {
    card = "";
    dirty = false;
    [nameEl, codeEl, phoneEl, placeEl].forEach((x) => { x.value = ""; x.classList.remove("err"); });
    [errName, errCode, errPhone].forEach((x) => (x.textContent = ""));
    paintCard();
  }

  /* ---------- الحفظ ---------- */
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
      code: codeEl.value.trim(),
      parentPhone: phoneEl.value.trim(),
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
      if (onSaved) onSaved(st);
      reset();
    } catch (e) {
      saveBtn.disabled = false;
      toast("مقدرتش أحفظ", { type: "err", sub: "جرّب تاني" });
    }
  }

  saveBtn.addEventListener("click", save);

  // كارت جاي مع الفورم من الأول: املا الكارت والكود المقترح
  if (card) setCard(card);

  return {
    el,
    setCard,
    reset,
    save,
    get cardId() { return card; },
    get dirty() { return dirty; },
  };
}

/* ============================================================
   نافذة «كارت جديد» — بتظهر من أي شاشة لما تلمس كارت مش متسجل
   ============================================================ */
export function openNewCardSheet(cardId, groupId) {
  const form = newCardForm({
    cardId,
    groupId,
    onSaved: async () => {
      s.close();
      try { S.groups = await store.listGroups(); } catch {}
      refresh();
    },
  });
  const s = sheet(form.el, { title: "كارت جديد", sub: "الكارت ده مش متسجل — اكتب بيانات الطالب", size: "md" });
  return s;
}

/* ============================================================
   صفحة «تسجيل الطالب NFC»
   ============================================================ */
const recentAdded = [];

export function viewNfc() {
  const groups = S.groups || [];
  if (!groups.length) {
    return h("div", { class: "card card-pad" },
      emptyState("مفيش مجاميع", "اعمل مجموعة الأول وبعدين سجّل طلابك بكروت",
        h("button", { class: "btn btn-primary", type: "button", on: { click: () => go("#/groups") } }, "المجاميع")));
  }
  let gid = groups[0].id;

  /* ---------- لوحة القارئ ---------- */
  const rings = h("div", { class: "rings" },
    h("div", { class: "ring" }), h("div", { class: "ring" }), h("div", { class: "ring" }),
    h("div", { class: "core" }, icon("cardTap"))
  );
  const statusEl = h("div", { class: "scan-status" }, "القارئ مقفول");
  const hintEl = h("div", { class: "scan-hint" }, "دوس «شغّل قارئ الكارت» الأول");
  const powerLabel = h("span", {});
  const powerBtn = h("button", { class: "btn btn-primary", type: "button" }, powerLabel);
  const manualEl = h("input", { class: "input", placeholder: "رقم الكارت المطبوع", dir: "ltr", style: { textAlign: "center", maxWidth: "220px" } });
  const manualBtn = h("button", { class: "btn btn-ghost", type: "button" }, "سجّل");

  const panel = h("div", { class: "scanner" },
    rings,
    statusEl,
    hintEl,
    h("div", { class: "mt14 row center", style: { justifyContent: "center" } }, powerBtn),
    h("div", { class: "sep" }),
    h("div", { class: "row gap8 center", style: { justifyContent: "center" } }, manualEl, manualBtn),
    h("p", { class: "tiny muted mt10" }, "لو الموبايل مش بيقرا كروت (زي الآيفون)، اكتب الرقم المطبوع على الكارت.")
  );

  /* ---------- مكان الفورم ---------- */
  const formHost = h("div", {});
  let form = null;

  function paintWaiting() {
    form = null;
    formHost.innerHTML = "";
    formHost.append(
      h("div", { class: "empty", style: { padding: "34px 18px" } },
        icon("cardTap"),
        h("b", {}, "مستني كارت جديد"),
        h("p", {}, "حط الكارت على ضهر الموبايل، وأول ما يتقرأ هتلاقي بيانات الطالب هنا.")
      )
    );
  }

  function paintNew(id) {
    formHost.innerHTML = "";
    form = newCardForm({
      cardId: id,
      groupId: gid,
      onSaved: (st) => {
        recentAdded.unshift({ id: st.id, name: st.name, code: st.code, cardId: st.cardId, groupId: st.groupId, at: Date.now() });
        recentAdded.splice(6);
        refresh();
      },
    });
    formHost.append(form.el);
    const first = form.el.querySelector("input");
    if (first) setTimeout(() => first.focus(), 60);
  }

  function paintRegistered(cardId, owner) {
    form = null;
    formHost.innerHTML = "";
    const gname = (groups.find((g) => g.id === owner.groupId) || {}).name || "";
    formHost.append(
      h("div", { class: "nfc-reg" },
        h("div", { class: "nfc-reg-ic" }, icon("check")),
        h("b", {}, "الكارت ده متسجل قبل كده"),
        h("div", { class: "nfc-num", dir: "ltr", style: { marginTop: "6px" } }, cardLabel(cardId)),
        h("div", { class: "muted small mt6" }, `${owner.name || "طالب"}${gname ? " · " + gname : ""}`),
        h("div", { class: "row gap8 mt14", style: { justifyContent: "center" } },
          h("button", { class: "btn btn-soft", type: "button", on: { click: () => go(`#/g/${owner.groupId}/students`) } }, "افتح المجموعة"),
          h("button", { class: "btn btn-ghost", type: "button", on: { click: () => paintWaiting() } }, "كارت تاني")
        ),
        h("p", { class: "tiny muted mt10" }, "لو عايز تغيّر كارت الطالب، افتح بياناته من صفحة المجموعة.")
      )
    );
  }

  /* ---------- اللي بيحصل لما كارت يتقرأ ---------- */
  async function handleRead(id) {
    const owner = await store.getCard(id).catch(() => null);
    if (owner) { sound.dup(); paintRegistered(id, owner); return; }
    if (form && form.cardId && form.cardId !== id && form.dirty) {
      toast("في كارت تاني متقرأ", { type: "warn", sub: "كمّل بيانات الطالب اللي في الفورم الأول" });
      sound.dup();
      return;
    }
    if (form && form.cardId === id) return;
    sound.ok();
    paintNew(id);
  }

  setPageCardHandler((id) => { handleRead(id); return true; });

  /* ---------- القارئ ---------- */
  function paintNfc() {
    const st = nfc.status;
    rings.classList.toggle("scanning", st === "on");
    if (st === "on") {
      statusEl.textContent = "مستني كارت…";
      hintEl.textContent = "حط الكارت على ضهر الموبايل";
      powerBtn.className = "btn btn-soft";
      powerLabel.textContent = "القارئ شغال — قفّله";
      powerBtn.classList.remove("hidden");
    } else if (st === "starting") {
      statusEl.textContent = "بيفتح القارئ…";
      hintEl.textContent = "وافق على إذن القراءة لو ظهر";
      powerBtn.className = "btn btn-primary";
      powerLabel.textContent = "لحظة…";
    } else if (st === "denied") {
      statusEl.textContent = "القراءة محتاجة إذن";
      hintEl.textContent = "اسمح للموقع يقرا الكروت من إعدادات المتصفح";
      powerBtn.className = "btn btn-primary";
      powerLabel.textContent = "جرّب تاني";
      powerBtn.classList.remove("hidden");
    } else if (st === "unsupported") {
      statusEl.textContent = "الموبايل ده مش بيقرا كروت";
      hintEl.textContent = "اكتب رقم الكارت المطبوع عليه تحت";
      powerBtn.classList.add("hidden");
    } else {
      statusEl.textContent = "القارئ مقفول";
      hintEl.textContent = "دوس «شغّل قارئ الكارت» الأول";
      powerBtn.className = "btn btn-primary";
      powerLabel.textContent = "شغّل قارئ الكارت";
      powerBtn.classList.remove("hidden");
    }
  }

  powerBtn.addEventListener("click", async () => {
    if (nfc.status === "on") { stopNfc(); return; }
    if (!nfcSupported()) { toast("الموبايل ده مش بيقرا كروت", { type: "warn", sub: "اكتب رقم الكارت تحت" }); return; }
    await startNfc();
  });

  setPageNfcListener(() => paintNfc());

  manualBtn.addEventListener("click", () => {
    const v = manualEl.value.trim();
    if (!v) { toast("اكتب رقم الكارت", { type: "warn" }); return; }
    manualEl.value = "";
    dispatch(v);
  });
  manualEl.addEventListener("keydown", (e) => { if (e.key === "Enter") manualBtn.click(); });

  /* ---------- آخر اللي اتسجل ---------- */
  const recentHost = h("div", {});
  function paintRecent() {
    recentHost.innerHTML = "";
    if (!recentAdded.length) return;
    recentHost.append(
      h("div", { class: "card mt14" },
        h("div", { class: "card-head" },
          h("div", { class: "grow" }, h("h3", {}, "اللي سجلته دلوقتي"), h("div", { class: "sub" }, `${recentAdded.length} طالب`))
        ),
        h("div", { class: "list" },
          ...recentAdded.map((r) => {
            const gname = (groups.find((g) => g.id === r.groupId) || {}).name || "";
            return h("div", { class: "list-row" },
              h("span", { class: "badge badge-ok" }, icon("card"), "اتسجل"),
              h("div", { class: "grow" },
                h("b", {}, r.name),
                h("div", { class: "meta" }, "كود " + (r.code || "—"), gname ? h("span", {}, gname) : null, h("span", { dir: "ltr" }, cardLabel(r.cardId)))
              ),
              h("button", { class: "btn btn-sm btn-ghost", type: "button", on: { click: () => go(`#/g/${r.groupId}/students`) } }, "المجموعة")
            );
          })
        )
      )
    );
  }

  paintWaiting();
  paintRecent();
  paintNfc();
  // جرّب تشغّل القارئ على طول لو الموبايل بيدعمه
  if (nfc.status === "off" && nfcSupported()) startNfc().catch(() => {});

  const layout = h("div", { class: "nfc-layout" },
    h("div", {},
      panel,
      h("div", { class: "card card-pad mt14" },
        h("div", { class: "field-label" }, "إزاي بيشتغل"),
        h("div", { class: "steps", style: { flexDirection: "column", alignItems: "flex-start", gap: "10px" } },
          h("div", { class: "step" }, h("i", {}, "١"), "حط كارت جديد على ضهر الموبايل"),
          h("div", { class: "step" }, h("i", {}, "٢"), "الكارت يظهر على طول في الجنب"),
          h("div", { class: "step" }, h("i", {}, "٣"), "اكتب اسم الطالب ورقم ولي الأمر"),
          h("div", { class: "step" }, h("i", {}, "٤"), "احفظ — الكارت بقى على الطالب")
        )
      )
    ),
    h("div", { class: "card" },
      h("div", { class: "card-head" },
        h("div", { class: "grow" }, h("h3", {}, "بيانات الطالب"), h("div", { class: "sub" }, "بتتحفظ مرة واحدة على الكارت اللي في إيدك")),
        h("span", { class: "badge badge-nfc" }, "NFC")
      ),
      h("div", { class: "card-pad" }, formHost),
      recentHost
    )
  );

  return layout;
}
