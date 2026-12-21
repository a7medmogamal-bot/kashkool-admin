/* صفحة تسجيل الكروت */
import { h, icon, toast, sound, dropdown, confirmBox } from "./ui.js";
import { store } from "./store.js";
import { S, go, refresh } from "./state.js";
import { avatarOf, cardBadge, emptyState } from "./shared.js";
import { studentForm } from "./modals.js";
import { normalize } from "./arabic.js";
import { openNewCardSheet } from "./newcard.js";
import { nfc, nfcSupported, startNfc, setPageCardHandler, setPageNfcListener } from "./nfc.js";

export async function viewEnroll(gid) {
  const groups = await store.listGroups().catch(() => []);
  S.groups = groups;
  if (!groups.length) {
    return h("div", { class: "card card-pad" }, emptyState("مفيش مجاميع", "اعمل مجموعة الأول وبعدين سجّل الكروت",
      h("button", { class: "btn btn-primary", on: { click: () => go("#/groups") } }, "المجاميع")));
  }
  let groupId = gid && groups.some((g) => g.id === gid) ? gid : groups[0].id;
  let students = await store.listStudents(groupId).catch(() => []);
  let selected = null;
  let filter = "";

  const pick = sessionStorage.getItem("rasd.pick");
  if (pick) {
    selected = students.find((s) => s.id === pick) || null;
    sessionStorage.removeItem("rasd.pick");
  }

  /* ---------- لوحة القراية ---------- */
  const rings = h("div", { class: "rings" },
    h("div", { class: "ring" }), h("div", { class: "ring" }), h("div", { class: "ring" }),
    h("div", { class: "core" }, icon("cardTap"))
  );
  const statusEl = h("div", { class: "scan-status" }, "اختار الطالب الأول");
  const hintEl = h("div", { class: "scan-hint" }, "بعد كده حط الكارت على ضهر الموبايل");
  const selectedBox = h("div", { class: "mt14" });

  const manual = h("input", { class: "input", placeholder: "رقم الكارت المطبوع", dir: "ltr", style: { textAlign: "center", maxWidth: "220px" } });
  const manualBtn = h("button", { class: "btn btn-ghost", type: "button" }, "سجّل");
  const retryBtn = h("button", { class: "btn btn-soft hidden", type: "button" }, "جرّب القراية تاني");

  const panel = h("div", { class: "scanner" },
    rings,
    statusEl,
    hintEl,
    selectedBox,
    h("div", { class: "row gap8 center mt18", style: { justifyContent: "center" } }, manual, manualBtn),
    h("div", { class: "mt10" }, retryBtn),
    h("p", { class: "tiny muted mt10" }, "لو الموبايل مش بيقرا كروت، اكتب الرقم اللي على الكارت وسجله.")
  );

  /* ---------- اختيار الطالب ---------- */
  const searchEl = h("input", { class: "input", placeholder: "دوّر على الطالب…" });
  const pickList = h("div", { class: "pick-list" });

  /* حالة القارئ + الخطوة الجاية */
  function paintNfcHints() {
    if (selected) return;
    const st = nfc.status;
    rings.classList.toggle("scanning", st === "on");
    if (st === "on") {
      statusEl.textContent = "حط الكارت";
      hintEl.textContent = "كارت جديد؟ بيانات الطالب هتفتح على طول";
    } else if (st === "starting") {
      statusEl.textContent = "بيفتح القارئ…";
      hintEl.textContent = "وافق على إذن القراءة لو ظهر";
    } else if (st === "denied") {
      statusEl.textContent = "القراءة محتاجة إذن";
      hintEl.textContent = "دوس «جرّب القراية تاني» واسمح بالقراءة";
      retryBtn.classList.remove("hidden");
    } else if (st === "unsupported") {
      statusEl.textContent = "الموبايل ده مش بيقرا كروت";
      hintEl.textContent = "اكتب رقم الكارت تحت، أو اختار الطالب الأول";
    } else {
      statusEl.textContent = "اختار الطالب أو شغّل القارئ";
      hintEl.textContent = "الكارت الجديد بيفتح بيانات الطالب لوحده";
      retryBtn.classList.remove("hidden");
    }
  }

  function paintSelected() {
    selectedBox.innerHTML = "";
    if (!selected) {
      paintNfcHints();
      return;
    }
    statusEl.textContent = "مستني الكارت…";
    hintEl.textContent = "حط الكارت على ضهر الموبايل";
    rings.classList.add("scanning");
    selectedBox.append(h("div", { class: "row gap10", style: { justifyContent: "center", background: "#fff", border: "1px solid #d9ece6", borderRadius: "14px", padding: "10px 12px" } },
      avatarOf(selected, "sm"),
      h("div", { style: { textAlign: "start" } },
        h("b", { style: { fontSize: "14.5px" } }, selected.name),
        h("div", { class: "tiny muted" }, "كود " + (selected.code || "—") + " · " + (selected.cardId ? "عنده كارت" : "مفيش كارت"))
      ),
      h("button", { class: "btn btn-sm btn-ghost btn-icon", type: "button", title: "إلغاء", on: { click: () => { selected = null; paintSelected(); paintList(); } } }, icon("close"))
    ));
  }

  function paintList() {
    pickList.innerHTML = "";
    const rows = students.filter((s) => !filter || normalize(s.name).includes(normalize(filter)) || String(s.code || "").includes(filter));
    if (!rows.length) {
      pickList.append(h("div", { class: "empty", style: { padding: "20px" } }, h("b", {}, "مفيش طالب بالاسم ده")));
      return;
    }
    rows.forEach((st) => {
      const item = h("div", { class: `pick-item ${selected && selected.id === st.id ? "on" : ""}`, on: { click: () => {
        selected = st;
        paintSelected();
        paintList();
      } } },
        avatarOf(st, "sm"),
        h("div", { class: "grow" }, h("b", { style: { fontSize: "14px" } }, st.name), h("div", { class: "tiny muted" }, "كود " + (st.code || "—"))),
        cardBadge(st)
      );
      pickList.append(item);
    });
  }

  /* ---------- قراية الكارت ---------- */
  async function handleCard(rawId) {
    const cardId = String(rawId || "").trim().toUpperCase();
    if (!cardId) return;
    if (!selected) {
      const owner = await store.getCard(cardId).catch(() => null);
      if (owner) {
        toast("الكارت ده متسجل قبل كده", { type: "warn", sub: owner.name || "" });
        sound.dup();
        return;
      }
      sound.ok();
      openNewCardSheet(cardId, groupId);
      return;
    }
    try {
      const existing = await store.getCard(cardId);
      if (existing) {
        if (existing.studentId === selected.id) {
          toast("الكارت ده متسجل للطالب", { type: "warn", sub: selected.name });
          sound.dup();
        } else {
          toast("متسجل قبل كده", { type: "warn", sub: existing.name + " هو اللي عليه" });
          sound.dup();
        }
        return;
      }
      if (selected.cardId) await store.releaseCard(selected.cardId).catch(() => {});
      await store.claimCard(cardId, { studentId: selected.id, groupId: selected.groupId, name: selected.name, code: selected.code });
      const name = selected.name;
      toast("تم التسجيل", { sub: name });
      sound.ok();
      selected.cardId = cardId;
      selected = null;
      manual.value = "";
      paintSelected();
      paintList();
    } catch (e) {
      toast("مقدرتش أسجل الكارت", { type: "err", sub: "جرّب تاني" });
    }
  }

  retryBtn.addEventListener("click", async () => {
    retryBtn.classList.add("hidden");
    await startNfc();
    paintNfcHints();
  });
  manualBtn.addEventListener("click", () => handleCard(manual.value));
  manual.addEventListener("keydown", (e) => { if (e.key === "Enter") handleCard(manual.value); });

  const groupDd = dropdown({
    options: groups.map((g) => ({ value: g.id, label: g.name, sub: `${g.studentCount || 0} طالب` })),
    value: groupId,
    onChange: async (v) => {
      groupId = v;
      students = await store.listStudents(v).catch(() => []);
      selected = null;
      paintSelected();
      paintList();
    },
  });

  searchEl.addEventListener("input", () => { filter = searchEl.value.trim(); paintList(); });

  setPageCardHandler((id) => { handleCard(id); return true; });
  setPageNfcListener(() => paintNfcHints());
  paintSelected();
  paintList();
  if (nfc.status === "off" && nfcSupported()) startNfc().catch(() => {});

  const layout = h("div", { style: { display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: "16px", alignItems: "start" } },
    h("div", {},
      panel,
      h("div", { class: "card card-pad mt14" },
        h("div", { class: "field-label" }, "المجموعة"),
        groupDd.el,
        h("div", { class: "sep" }),
        h("div", { class: "steps" },
          h("div", { class: "step" }, h("i", {}, "١"), "اختار الطالب"),
          h("div", { class: "step" }, h("i", {}, "٢"), "حط الكارت"),
          h("div", { class: "step" }, h("i", {}, "٣"), "اسمع الصوت وخلاص")
        )
      )
    ),
    h("div", { class: "card" },
      h("div", { class: "card-head" },
        h("div", { class: "grow" }, h("h3", {}, "الطلاب"), h("div", { class: "sub" }, `${students.length} طالب في المجموعة`)),
        h("button", { class: "btn btn-sm btn-soft", type: "button", on: { click: () => studentForm(groupId) } }, icon("plus"), "طالب")
      ),
      h("div", { style: { padding: "12px 14px 4px" } }, searchEl),
      pickList
    )
  );

  // على الموبايل عمود واحد
  if (window.matchMedia("(max-width: 900px)").matches) {
    layout.style.gridTemplateColumns = "1fr";
  }
  return layout;
}
