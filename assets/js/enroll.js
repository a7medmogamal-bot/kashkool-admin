/* صفحة تسجيل الكروت — كارت واحد، وكل حاجة بتتبع الكارت:
   كارت جديد → طالب جديد أو طالب موجود.
   كارت متسجل → صاحبه مين، ومن هنا تغيّره أو تشيله. */
import { h, icon, toast, sound, confirmBox, latinDigits } from "./ui.js";
import { store } from "./store.js";
import { S, go } from "./state.js";
import { emptyState } from "./shared.js";
import { studentSheet } from "./modals.js";
import { cardLabel, cardPanel } from "./newcard.js";
import { toLatinDigits } from "./arabic.js";
import { nfc, nfcSupported, startNfc, stopNfc, setPageCardHandler, setPageNfcListener, dispatch } from "./nfc.js";

const recentAdded = [];

export async function viewEnroll(gid) {
  const groups = await store.listGroups().catch(() => []);
  S.groups = groups;
  if (!groups.length) {
    return h("div", { class: "card card-pad" }, emptyState("مفيش مجاميع", "اعمل مجموعة الأول وبعدين سجّل الكروت",
      h("button", { class: "btn btn-primary", type: "button", on: { click: () => go("#/groups") } }, "المجاميع")));
  }
  let groupId = gid && groups.some((g) => g.id === gid) ? gid : groups[0].id;
  const groupNameOf = (id) => (groups.find((g) => g.id === id) || {}).name || "";

  /* ---------- حالة الصفحة ---------- */
  let last = null;     // { cardId, owner, student } — آخر كارت اتقرا
  let pending = null;  // طالب مستني كارت (تغيير كارت أو جاي من بيانات الطالب)
  let panel = null;    // لوحة الكارت المفتوحة دلوقتي

  /* ---------- لوحة القارئ ---------- */
  const rings = h("div", { class: "rings" },
    h("div", { class: "ring" }), h("div", { class: "ring" }), h("div", { class: "ring" }),
    h("div", { class: "core" }, icon("cardTap"))
  );
  const statusEl = h("div", { class: "scan-status" }, "مستني كارت…");
  const hintEl = h("div", { class: "scan-hint" }, "حط الكارت على ضهر الموبايل");
  const powerLabel = h("span", {});
  const powerBtn = h("button", { class: "btn btn-primary", type: "button" }, powerLabel);
  const manualEl = latinDigits(h("input", { class: "input", placeholder: "رقم الكارت المطبوع", dir: "ltr", style: { textAlign: "center", maxWidth: "220px" } }));
  const manualBtn = h("button", { class: "btn btn-ghost", type: "button" }, "سجّل");

  const scanner = h("div", { class: "scanner" },
    rings,
    statusEl,
    hintEl,
    h("div", { class: "mt14 row center", style: { justifyContent: "center" } }, powerBtn),
    h("div", { class: "sep" }),
    h("div", { class: "row gap8 center", style: { justifyContent: "center" } }, manualEl, manualBtn),
    h("p", { class: "tiny muted mt10" }, "لو الموبايل مش بيقرا كروت (زي الآيفون)، اكتب الرقم المطبوع على الكارت.")
  );

  /* ---------- مكان الكارت ---------- */
  const host = h("div", {});
  const recentHost = h("div", {});

  function pushRecent(st, cardId) {
    recentAdded.unshift({ id: st.id, name: st.name, code: st.code, cardId: cardId || st.cardId, groupId: st.groupId, at: Date.now() });
    recentAdded.splice(6);
    paintRecent();
  }

  function paintRecent() {
    recentHost.innerHTML = "";
    if (!recentAdded.length) return;
    recentHost.append(
      h("div", { class: "card mt14" },
        h("div", { class: "card-head" },
          h("div", { class: "grow" }, h("h3", {}, "اللي سجلته دلوقتي"), h("div", { class: "sub" }, `${recentAdded.length} طالب`))
        ),
        h("div", { class: "list" },
          ...recentAdded.map((r) => h("div", { class: "list-row" },
            h("span", { class: "badge badge-ok" }, icon("card"), "اتسجل"),
            h("div", { class: "grow" },
              h("b", {}, r.name),
              h("div", { class: "meta" }, "كود " + (r.code || "—"), groupNameOf(r.groupId) ? h("span", {}, groupNameOf(r.groupId)) : null, h("span", { dir: "ltr" }, cardLabel(r.cardId)))
            ),
            h("button", { class: "btn btn-sm btn-ghost", type: "button", on: { click: () => go(`#/g/${r.groupId}/students`) } }, "المجموعة")
          ))
        )
      )
    );
  }

  /* ---------- الحالات ---------- */
  function waitBox() {
    return h("div", { class: "empty", style: { padding: "34px 18px" } },
      icon("cardTap"),
      h("b", {}, "حط الكارت"),
      h("p", {}, "كارت جديد؟ هتختار تحطه لطالب جديد أو لطالب موجود. كارت متسجل؟ هقولك صاحبه مين."),
      h("p", { class: "tiny muted" }, "ولو الموبايل مش بيقرا، اكتب رقم الكارت تحت.")
    );
  }

  function pendingBox(st) {
    return h("div", { class: "nfc-reg" },
      h("div", { class: "nfc-reg-ic" }, icon("cardTap")),
      h("b", {}, `مستني كارت لـ ${st.name}`),
      h("div", { class: "muted small mt6" }, ["كود " + (st.code || "—"), groupNameOf(st.groupId)].filter(Boolean).join(" · ")),
      h("p", { class: "tiny muted mt10" }, st.cardId
        ? "الطالب عنده كارت — أول ما تحط كارت جديد، القديم هيتشال والجديد هيتسجل."
        : "حط الكارت الجديد على ضهر الموبايل، وأول ما يتقرأ هيتسجل على الطالب."),
      h("div", { class: "row gap8 mt14", style: { justifyContent: "center" } },
        h("button", { class: "btn btn-ghost", type: "button", on: { click: () => { pending = null; paint(); } } }, "إلغاء")
      )
    );
  }

  function registeredBox(rec) {
    const { cardId, owner, student } = rec;
    const gname = groupNameOf(owner.groupId);
    return h("div", { class: "nfc-reg" },
      h("div", { class: "nfc-reg-ic" }, icon("check")),
      h("b", {}, "الكارت ده متسجل"),
      h("div", { class: "nfc-num", dir: "ltr", style: { marginTop: "6px" } }, cardLabel(cardId)),
      h("div", { class: "muted small mt6" },
        `${owner.name || (student && student.name) || "طالب"}${gname ? " · " + gname : ""}${owner.code ? " · كود " + owner.code : ""}`),
      h("div", { class: "row gap8 mt14", style: { justifyContent: "center", flexWrap: "wrap" } },
        student ? h("button", { class: "btn btn-soft", type: "button", on: {
          click: () => studentSheet(student, { onCard: (st) => { pending = st; paint(); } }),
        } }, icon("user"), "بيانات الطالب") : null,
        h("button", { class: "btn btn-ghost", type: "button", on: {
          click: () => { pending = student || { id: owner.studentId, name: owner.name, code: owner.code, groupId: owner.groupId, cardId }; last = null; paint(); },
        } }, icon("cardTap"), "غيّر الكارت"),
        h("button", { class: "btn btn-ghost", type: "button", on: { click: () => removeCard(cardId, owner) } }, "شيل الكارت")
      ),
      h("p", { class: "tiny muted mt10" }, "«غيّر الكارت»: حط الكارت الجديد للطالب ده، والقديم هيتشال لوحده.")
    );
  }

  const isPhone = () => window.matchMedia("(max-width: 900px)").matches;

  function paint() {
    host.innerHTML = "";
    panel = null;
    if (pending) { host.append(pendingBox(pending)); scrollToCard(); return; }
    if (!last) { host.append(waitBox()); return; }
    if (last.owner) { host.append(registeredBox(last)); scrollToCard(); return; }
    panel = cardPanel({
      cardId: last.cardId,
      groupId,
      onDone: (res) => {
        pushRecent(res.student, res.cardId);
        pending = null;
        last = {
          cardId: res.cardId,
          owner: { studentId: res.student.id, groupId: res.student.groupId, name: res.student.name, code: res.student.code },
          student: res.student,
        };
        paint();
      },
    });
    host.append(panel.el);
    scrollToCard();
  }

  /* على الموبايل الكارت بيجي بعد القارئ، فبننزّل عليه أول ما يتقرا */
  function scrollToCard() {
    if (!isPhone()) return;
    const box = host.parentElement;
    if (!box) return;
    requestAnimationFrame(() => {
      const bar = document.querySelector(".topbar");
      const pad = (bar ? bar.getBoundingClientRect().height : 0) + 12;
      const top = box.getBoundingClientRect().top + window.scrollY - pad;
      window.scrollTo({ top: Math.max(0, Math.round(top)), behavior: "smooth" });
    });
  }

  /* ---------- اللي بيحصل لما كارت يتقرأ ---------- */
  async function handleRead(rawId) {
    const cardId = toLatinDigits(rawId).trim().toUpperCase();
    if (!cardId) return;

    if (pending) { await bindTo(pending, cardId); return; }

    if (panel && panel.dirty && panel.cardId && panel.cardId !== cardId) {
      toast("في كارت تاني متقرأ", { type: "warn", sub: "كمّل بيانات الطالب اللي في الفورم الأول" });
      sound.dup();
      return;
    }

    const owner = await store.getCard(cardId).catch(() => null);
    let student = null;
    if (owner) {
      const all = await store.listAllStudents().catch(() => []);
      student = all.find((s) => s.id === owner.studentId) || null;
      sound.dup();
    } else sound.ok();
    last = { cardId, owner, student };
    paint();
  }

  async function bindTo(st, cardId) {
    const owner = await store.getCard(cardId).catch(() => null);
    if (owner && owner.studentId === st.id) {
      toast("الكارت ده متسجل للطالب خلاص", { type: "warn", sub: st.name });
      sound.dup();
      return;
    }
    if (owner) {
      toast("متسجل قبل كده", { type: "warn", sub: `${owner.name} هو اللي عليه` });
      sound.dup();
      return;
    }
    try {
      if (st.cardId && st.cardId !== cardId) await store.releaseCard(st.cardId).catch(() => {});
      await store.claimCard(cardId, { studentId: st.id, groupId: st.groupId, name: st.name, code: st.code });
      sound.ok();
      toast("تم تسجيل الكارت", { sub: `${st.name} · ${cardLabel(cardId)}` });
      st.cardId = cardId;
      pushRecent(st, cardId);
      pending = null;
      last = {
        cardId,
        owner: { studentId: st.id, groupId: st.groupId, name: st.name, code: st.code },
        student: st,
      };
      paint();
    } catch (e) {
      toast("مقدرتش أسجل الكارت", { type: "err", sub: "جرّب تاني" });
    }
  }

  async function removeCard(cardId, owner) {
    const ok = await confirmBox(`نشيل الكارت من ${owner.name || "الطالب"}؟`, { ok: "شيل", danger: true, sub: "الطالب هيفضل في مكانه، بس من غير كارت" });
    if (!ok) return;
    await store.releaseCard(cardId).catch(() => {});
    toast("اتشال", { sub: owner.name || "" });
    last = null;
    paint();
  }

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

  manualBtn.addEventListener("click", () => {
    const v = manualEl.value.trim();
    if (!v) { toast("اكتب رقم الكارت", { type: "warn" }); return; }
    manualEl.value = "";
    dispatch(v);
  });
  manualEl.addEventListener("keydown", (e) => { if (e.key === "Enter") manualBtn.click(); });

  setPageCardHandler((id) => { handleRead(id); return true; });
  setPageNfcListener(() => paintNfc());

  /* طالب جاي من «الكارت» في بياناته: مستنيين كارت ليه */
  const pick = sessionStorage.getItem("rasd.pick");
  if (pick) {
    sessionStorage.removeItem("rasd.pick");
    const all = await store.listAllStudents().catch(() => []);
    const st = all.find((s) => s.id === pick);
    if (st) { pending = st; if (st.groupId) groupId = st.groupId; }
  }

  paint();
  paintRecent();
  paintNfc();
  if (nfc.status === "off" && nfcSupported()) startNfc().catch(() => {});

  const layout = h("div", { class: "nfc-layout" },
    h("div", { class: "nfc-side" },
      scanner,
      h("div", { class: "card card-pad mt14" },
        h("div", { class: "field-label" }, "إزاي بيشتغل"),
        h("div", { class: "steps", style: { flexDirection: "column", alignItems: "flex-start", gap: "10px" } },
          h("div", { class: "step" }, h("i", {}, "١"), "حط الكارت على ضهر الموبايل"),
          h("div", { class: "step" }, h("i", {}, "٢"), "كارت جديد؟ اعمله لطالب جديد أو اربطه بطالب موجود"),
          h("div", { class: "step" }, h("i", {}, "٣"), "كارت متسجل؟ بيقولك صاحبه مين، ومن هناك تغيّره أو تشيله")
        )
      )
    ),
    h("div", { class: "card nfc-main" },
      h("div", { class: "card-head" },
        h("div", { class: "grow" }, h("h3", {}, "الكارت"), h("div", { class: "sub" }, "كل حاجة بتبدأ من الكارت اللي في إيدك")),
        h("span", { class: "badge badge-nfc" }, "NFC")
      ),
      h("div", { class: "card-pad" }, host),
      recentHost
    )
  );

  return layout;
}
