/* الشاشات: الرئيسية، المجاميع، كل الطلاب */
import { h, icon, toast, money, fmtDayFull, dayKey, monthKey, confirmBox, fmtTime, latinDigits } from "./ui.js";
import { store } from "./store.js";
import { S, go, refresh } from "./state.js";
import { statTile, emptyState, groupLine, studentRow, listHead, avatarOf, cardBadge } from "./shared.js";
import { studentSheet, studentForm, groupForm, openAiSearch, absenceSheet } from "./modals.js";
import { normalize } from "./arabic.js";
import { importSheet } from "./importstudents.js";

export function groupCard(g) {
  return h("div", { class: "card group-card", on: { click: () => go(`#/g/${g.id}/students`) } },
    h("div", { class: "row gap10" },
      h("div", { class: "grp-ic sm" }, icon("users")),
      h("div", { class: "grow", style: { minWidth: 0 } },
        h("div", { class: "gname" }, g.name),
        h("div", { class: "gmeta" }, g.days || g.time ? [g.days, g.time].filter(Boolean).join(" · ") : "لسه مفيش ميعاد")
      ),
      g.openSession ? h("span", { class: "badge badge-live" }, "شغال") : null
    ),
    h("div", { class: "grow-row" },
      h("span", { class: "mini" }, `${g.studentCount || 0} طالب`),
      g.fee ? h("span", { class: "mini" }, money(g.fee)) : null,
      h("span", { class: "grow" }),
      h("span", { class: "btn btn-sm btn-soft", on: { click: (e) => { e.stopPropagation(); go(`#/g/${g.id}/students`); } } }, "افتح")
    )
  );
}

/* ==================== الرئيسية ==================== */
export async function viewHome() {
  const [groups, students, opens] = await Promise.all([
    store.listGroups().catch(() => []),
    store.listAllStudents().catch(() => []),
    store.getOpenSessions().catch(() => []),
  ]);
  S.groups = groups;

  const m = monthKey();
  const unpaid = students.filter((s) => !(s.payments && s.payments[m] && s.payments[m].paid));
  const today = dayKey();
  const presentToday = opens.filter((o) => o.date === today).reduce((n, o) => n + Object.keys(o.present || {}).length, 0);

  const wrap = h("div", {});

  wrap.append(
    h("div", { class: "home-head" },
      h("div", { class: "home-hello" },
        h("h2", {}, `أهلاً ${(S.profile && S.profile.name) ? S.profile.name : "يا مستر"}`),
        h("p", { class: "muted small mt6" }, fmtDayFull(today) + (S.profile && S.profile.centerName ? " · " + S.profile.centerName : ""))
      ),
      h("div", { class: "home-actions" },
        h("button", { class: "btn btn-soft", type: "button", on: { click: () => openAiSearch() } }, icon("sparkle"), "اسأل عن طالب"),
        h("button", { class: "btn btn-primary", type: "button", on: { click: () => groupForm() } }, icon("plus"), "مجموعة جديدة")
      )
    ),
    h("div", { class: "stats" },
      statTile("الطلاب", students.length, "في كل المجاميع", "users", true),
      statTile("المجاميع", groups.length, "شغالة عندك", "grid"),
      statTile("حاضرين النهاردة", presentToday, opens.length ? opens.map((o) => o.groupName).join("، ") : "مفيش حصة مفتوحة", "calendar"),
      statTile("متأخرين في الفلوس", unpaid.length, "الشهر ده", "money")
    )
  );

  // شغال دلوقتي
  if (opens.length) {
    const live = h("div", { class: "card", style: { marginTop: "18px", overflow: "hidden" } },
      h("div", { class: "card-head" }, h("div", { class: "grow" }, h("h3", {}, "شغال دلوقتي"), h("div", { class: "sub" }, "الباب بيسجل الحضور للمجاميع دي"))),
      h("div", { class: "list" },
        ...opens.map((o) => {
          const total = students.filter((s) => s.groupId === o.groupId).length;
          const present = Object.keys(o.present || {}).length;
          return h("div", { class: "list-row", on: { click: () => go(`#/g/${o.groupId}/attendance`) } },
            h("span", { class: "badge badge-live" }, "مفتوحة"),
            h("div", { class: "grow" },
              h("b", {}, o.groupName || "مجموعة"),
              h("div", { class: "meta" }, "بدأت " + fmtTime(o.openedAt) + " · حاضر " + present + " من " + total)
            ),
            h("button", { class: "btn btn-sm btn-ghost", type: "button", on: { click: (e) => { e.stopPropagation(); go(`#/g/${o.groupId}/attendance`); } } }, "الحضور"),
            h("button", { class: "btn btn-sm btn-soft", type: "button", on: { click: async (e) => {
              e.stopPropagation();
              const ok = await confirmBox(`تقفل حصة ${o.groupName}؟`, { ok: "انتهى", sub: "الغياب هيتحسب على اللي مش مسجل" });
              if (!ok) return;
              await store.closeSession(o.groupId, o.id);
              toast("الحصة قفلت", { sub: o.groupName });
              refresh();
            } } }, "انتهى")
          );
        })
      )
    );
    wrap.append(live);
  }

  // اختصارات
  const quick = [
    ["تسجيل كارت", "card", () => go(`#/enroll/${groups[0] ? groups[0].id : ""}`), "امسك الكارت وسجّله لطالب"],
    ["بحث ذكي", "sparkle", () => openAiSearch(), "اكتب اسم الطالب وهجيبه لك"],
    ["كل الطلاب", "users", () => go("#/students"), "قايمة كل طلابك"],
  ];
  wrap.append(
    h("div", { class: "grid-groups quick-grid", style: { marginTop: "18px", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))" } },
      ...quick.map(([label, ic, fn, sub]) =>
        h("button", { class: "qa", type: "button", on: { click: fn } },
          h("span", { class: "qa-ic" }, icon(ic)),
          h("b", {}, label),
          h("span", { class: "s" }, sub)
        )
      )
    )
  );

  // المجاميع
  wrap.append(
    h("div", { class: "row mt24", style: { marginBottom: "10px" } },
      h("h3", { class: "grow", style: { fontSize: "16px", fontWeight: "800" } }, "مجاميعك"),
      h("button", { class: "btn btn-sm btn-ghost", type: "button", on: { click: () => go("#/groups") } }, "كل المجاميع")
    ),
    groups.length
      ? h("div", { class: "grid-groups" }, ...groups.slice(0, 3).map(groupCard))
      : emptyState("لسه مفيش مجاميع", "اعمل أول مجموعة وابدأ ضيف طلابك", h("button", { class: "btn btn-primary", on: { click: () => groupForm() } }, icon("plus"), "مجموعة جديدة"))
  );

  return wrap;
}

/* ==================== كل المجاميع ==================== */
export async function viewGroups() {
  const groups = await store.listGroups().catch(() => []);
  S.groups = groups;
  return h("div", {},
    h("div", { class: "row gap10 wrap", style: { marginBottom: "16px" } },
      h("div", { class: "grow" }, h("p", { class: "muted small" }, `${groups.length} مجموعة · ${groups.reduce((n, g) => n + (g.studentCount || 0), 0)} طالب`)),
      h("button", { class: "btn btn-primary", type: "button", on: { click: () => groupForm() } }, icon("plus"), "مجموعة جديدة")
    ),
    h("div", { class: "grid-groups" },
      ...groups.map(groupCard),
      h("button", { class: "new-card", type: "button", on: { click: () => groupForm() } },
        h("div", { class: "row gap8" }, icon("plus"), "مجموعة جديدة"))
    )
  );
}

/* ==================== كل الطلاب ==================== */
export async function viewStudents() {
  const [groups, students] = await Promise.all([store.listGroups().catch(() => []), store.listAllStudents().catch(() => [])]);
  S.groups = groups;

  let activeGroup = "";
  let q = "";
  const list = h("div", { class: "card" });
  const counter = h("span", { class: "tiny muted" });

  function paint() {
    const rows = students.filter((s) => {
      if (activeGroup && s.groupId !== activeGroup) return false;
      if (q && !normalize(s.name).includes(normalize(q)) && !String(s.code || "").includes(q) && !String(s.parentPhone || "").includes(q)) return false;
      return true;
    });
    counter.textContent = `${rows.length} طالب`;
    list.innerHTML = "";
    list.append(listHead());
    if (!rows.length) {
      list.append(emptyState("مفيش طلاب هنا", "جرّب تكتب اسم تاني أو تغيّر المجموعة"));
      return;
    }
    const box = h("div", {});
    rows.forEach((s) => box.append(studentRow(s, {
      showGroup: true,
      onOpen: (st) => studentSheet(st, { onDelete: true }),
      onWhats: (st) => absenceSheet(st, st.groupName, dayKey()),
      onEdit: (st) => studentForm(st.groupId, st),
    })));
    list.append(box);
  }

  const searchEl = latinDigits(h("input", { class: "input", placeholder: "دوّر بالاسم أو الكود أو التليفون", style: { maxWidth: "320px" } }));
  searchEl.addEventListener("input", () => { q = searchEl.value.trim(); paint(); });

  const chips = h("div", { class: "row gap8 wrap", style: { margin: "14px 0" } },
    h("button", { class: "chip on", type: "button", dataset: { g: "" }, on: { click: (e) => {
      activeGroup = "";
      e.currentTarget.parentElement.querySelectorAll(".chip").forEach((c) => c.classList.toggle("on", c.dataset.g === ""));
      paint();
    } } }, "الكل"),
    ...groups.map((g) => h("button", { class: "chip", type: "button", dataset: { g: g.id }, on: { click: (e) => {
      activeGroup = g.id;
      e.currentTarget.parentElement.querySelectorAll(".chip").forEach((c) => c.classList.toggle("on", c.dataset.g === g.id));
      paint();
    } } }, g.name, h("span", { class: "tiny muted" }, String(g.studentCount || 0))))
  );

  paint();
  return h("div", {},
    h("div", { class: "row gap10 wrap" },
      h("div", { class: "grow" }, searchEl),
      h("button", { class: "btn btn-soft", type: "button", on: { click: () => importSheet(activeGroup || "") } }, icon("copy"), "استيراد طلاب"),
      counter),
    chips,
    list
  );
}
