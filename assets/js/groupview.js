/* صفحة المجموعة: الطلاب، الحضور، الفلوس، الامتحانات */
import { h, icon, toast, money, fmtDayFull, fmtDay, fmtMonth, fmtTime, dayKey, monthKey, sheet, confirmBox } from "./ui.js";
import { store } from "./store.js";
import { S, go, refresh } from "./state.js";
import { groupTabs, studentRow, listHead, emptyState, avatarOf, absenceText, setPaid } from "./shared.js";
import { studentForm, studentSheet, absenceSheet, groupForm, examSheet } from "./modals.js";
import { importSheet } from "./importstudents.js";
import { paidAmount } from "./moneycalc.js";

export async function viewGroup(gid, tab) {
  let group = null;
  try { group = await store.getGroup(gid); } catch (e) { group = null; }
  if (!group) {
    return h("div", { class: "card card-pad" }, emptyState("المجموعة مش موجودة", "يمكن اتحذفت", h("button", { class: "btn btn-primary", on: { click: () => go("#/groups") } }, "كل المجاميع")));
  }
  const students = await store.listStudents(gid).catch(() => []);
  const head = h("div", { class: "grp-head" },
    h("button", { class: "btn btn-ghost btn-icon", type: "button", title: "رجوع", on: { click: () => go("#/groups") } }, icon("back")),
    h("div", { class: "grp-ic" }, icon("users")),
    h("div", { class: "grp-title" },
      h("div", { class: "row gap8 wrap" }, h("h2", {}, group.name),
        group.openSession ? h("span", { class: "badge badge-live" }, "شغال دلوقتي") : null),
      h("div", { class: "muted small mt6" },
        [group.days, group.time, `${students.length} طالب`, group.fee ? money(group.fee) + " في الشهر" : ""].filter(Boolean).join(" · "))
    ),
    h("div", { class: "grp-actions" },
      h("button", { class: "btn btn-ghost btn-sm", type: "button", on: { click: () => groupForm(group) } }, icon("edit"), "تعديل"),
      h("button", { class: "btn btn-soft btn-sm", type: "button", on: { click: () => go(`#/enroll/${gid}`) } }, icon("card"), "تسجيل كارت")
    )
  );

  const body = h("div", { class: "mt18" });
  const wrap = h("div", {}, head, groupTabs(gid, tab), body);

  if (tab === "students") body.append(await tabStudents(group, students));
  else if (tab === "attendance") body.append(await tabAttendance(group, students));
  else if (tab === "money") body.append(await tabMoney(group, students));
  else if (tab === "exams") body.append(await tabExams(group, students));
  else body.append(await tabStudents(group, students));

  return wrap;
}

/* ==================== الطلاب ==================== */
async function tabStudents(group, students) {
  const list = h("div", { class: "card", style: { marginTop: "14px" } });
  list.append(
    h("div", { class: "card-head" },
      h("div", { class: "grow" }, h("h3", {}, "طلاب المجموعة"), h("div", { class: "sub" }, `${students.length} طالب`)),
      h("button", { class: "btn btn-sm btn-ghost", type: "button", on: { click: () => importSheet(group.id) } }, icon("copy"), "استيراد"),
      h("button", { class: "btn btn-sm btn-primary", type: "button", on: { click: () => studentForm(group.id) } }, icon("plus"), "طالب جديد")
    ),
    listHead()
  );
  if (!students.length) {
    list.append(emptyState("المجموعة فاضية", "ضيف أول طالب، أو استورد القايمة كلها مرة واحدة",
      h("div", { class: "row gap8", style: { justifyContent: "center", flexWrap: "wrap" } },
        h("button", { class: "btn btn-primary", on: { click: () => studentForm(group.id) } }, icon("plus"), "طالب جديد"),
        h("button", { class: "btn btn-soft", on: { click: () => importSheet(group.id) } }, icon("copy"), "استيراد من ملف"))));
    return list;
  }
  const box = h("div", {});
  students.forEach((st) => box.append(studentRow(st, {
    onOpen: (s) => studentSheet(s, { onDelete: true }),
    onWhats: (s) => absenceSheet(s, group.name, dayKey()),
    onEdit: (s) => studentForm(group.id, s),
  })));
  list.append(box);
  return list;
}

/* ==================== الحضور ==================== */
function attStatus(session, sid) {
  if (session.present && session.present[sid]) return "present";
  if (session.excused && session.excused[sid]) return "excused";
  return "absent";
}

function attendanceList(group, students, session, opts = {}) {
  const box = h("div", { class: "list" });
  students.forEach((st) => {
    const status = attStatus(session, st.id);
    const mk = (key, label, cls) => h("button", {
      class: status === key ? cls : "", type: "button",
      on: { click: async () => {
        const mins = Number((S.settings && S.settings.lateMinutes) || 0);
        const late = key === "present" && session.openedAt && (Date.now() - session.openedAt) > mins * 60000;
        await store.setAttendance(group.id, session.id, st.id, key, late);
        session.present = session.present || {};
        session.excused = session.excused || {};
        delete session.present[st.id];
        delete session.excused[st.id];
        if (key === "present") session.present[st.id] = { at: Date.now(), late: !!late };
        if (key === "excused") session.excused[st.id] = { at: Date.now() };
        refresh();
      } },
    }, label);
    box.append(h("div", { class: "att-row" },
      avatarOf(st, "sm"),
      h("div", { class: "grow" }, h("b", { style: { fontSize: "14px" } }, st.name),
        h("div", { class: "tiny muted" }, "كود " + (st.code || "—"), session.present && session.present[st.id] && session.present[st.id].late ? h("span", { class: "badge badge-warn", style: { marginInlineStart: "6px" } }, "متأخر") : null)),
      h("div", { class: "att-toggle" }, mk("present", "حاضر", "on-present"), mk("absent", "غايب", "on-absent"), mk("excused", "مستأذن", "on-excused")),
      h("button", { class: "btn btn-sm btn-ghost btn-icon", type: "button", title: "رسالة", on: { click: () => absenceSheet(st, group.name, session.date) } }, icon("whatsapp"))
    ));
  });
  return box;
}

function absenteesSheet(group, students, session) {
  const absent = students.filter((s) => attStatus(session, s.id) === "absent");
  const excused = students.filter((s) => attStatus(session, s.id) === "excused");
  const body = h("div", {},
    h("p", { class: "muted small", style: { marginBottom: "12px" } }, `${absent.length} غايب من ${students.length} · ${fmtDayFull(session.date)}`),
    absent.length
      ? h("div", { class: "list" }, ...absent.map((st) => h("div", { class: "att-row" },
          avatarOf(st, "sm"),
          h("div", { class: "grow" }, h("b", { style: { fontSize: "14px" } }, st.name), h("div", { class: "tiny muted" }, st.parentPhone || "مفيش رقم")),
          h("button", { class: "btn btn-sm btn-wa", type: "button", on: { click: () => { s.close(); absenceSheet(st, group.name, session.date); } } }, icon("whatsapp"), "رسالة")
        )))
      : h("div", { class: "empty", style: { padding: "24px" } }, h("b", {}, "مفيش غياب"), h("p", {}, "كل الطلاب حضروا الحصة دي")),
    excused.length ? h("div", { class: "mt14" }, h("div", { class: "field-label" }, "مستأذنين"), h("div", { class: "row gap8 wrap" }, ...excused.map((s) => h("span", { class: "chip" }, s.name)))) : null
  );
  const s = sheet(body, { title: "الغائبين", sub: group.name, size: "md" });
  return s;
}

async function tabAttendance(group, students) {
  const sessions = await store.listSessions(group.id, 10).catch(() => []);
  const open = sessions.find((s) => s.status === "open") || group.openSession;
  const wrap = h("div", { class: "mt14" });

  if (open) {
    const present = Object.keys(open.present || {}).length;
    wrap.append(
      h("div", { class: "session-live" },
        h("div", { class: "grow" },
          h("div", { class: "row gap8" }, h("span", { class: "badge badge-live", style: { background: "rgba(255,255,255,.18)", color: "#fff" } }, "شغال دلوقتي")),
          h("div", { class: "big mt6" }, "حصة " + group.name),
          h("div", { class: "sub" }, "بدأت " + fmtTime(open.openedAt) + " · " + fmtDayFull(open.date))
        ),
        h("div", { class: "stat" }, h("b", {}, String(present)), h("span", {}, "حاضر")),
        h("div", { class: "stat" }, h("b", {}, String(students.length - present)), h("span", {}, "غايب")),
        h("div", { class: "row gap8" },
          h("button", { class: "btn", type: "button", style: { background: "rgba(255,255,255,.16)", color: "#fff" }, on: { click: () => absenteesSheet(group, students, open) } }, "عرض الغائبين"),
          h("button", { class: "btn", type: "button", style: { background: "#fff", color: "#0a5d4d" }, on: { click: async () => {
            const ok = await confirmBox(`تقفل حصة ${group.name}؟`, { ok: "انتهى", sub: "هيتحسب غياب اللي مش مسجل" });
            if (!ok) return;
            await store.closeSession(group.id, open.id);
            toast("الحصة قفلت", { sub: group.name });
            refresh();
          } } }, "انتهى")
        )
      ),
      h("div", { class: "card mt14" },
        h("div", { class: "card-head" }, h("div", { class: "grow" }, h("h3", {}, "سجّل الحضور"), h("div", { class: "sub" }, "أو خلي الباب يسجله بالكارت"))),
        attendanceList(group, students, open)
      )
    );
  } else {
    wrap.append(
      h("div", { class: "card card-pad center" },
        h("div", { class: "grp-ic", style: { margin: "0 auto 12px" } }, icon("calendar")),
        h("b", { style: { fontSize: "16px" } }, "مفيش حصة مفتوحة"),
        h("p", { class: "muted small mt6" }, "لما تبدأ الحصة اضغط تسجيل، والباب هيسجل الطلاب بالكارت."),
        h("button", { class: "btn btn-primary mt14", type: "button", on: { click: async () => {
          try {
            await store.openSession(group.id, group.name);
            toast("الحصة بدأت", { sub: group.name + " · سجّل الكروت على الباب" });
            refresh();
          } catch (e) { toast("مقدرتش أبدأ الحصة", { type: "err" }); }
        } } }, icon("card"), "تسجيل")
      )
    );
  }

  // الحصص السابقة
  const past = sessions.filter((s) => s.status !== "open");
  const list = h("div", { class: "card mt14" },
    h("div", { class: "card-head" }, h("div", { class: "grow" }, h("h3", {}, "الحصص"), h("div", { class: "sub" }, `${past.length} حصة مسجلة`)))
  );
  if (!past.length) list.append(emptyState("لسه مفيش حصص", "أول حصة هتظهر هنا بعد ما تقفلها"));
  else {
    const box = h("div", { class: "list" });
    past.forEach((s) => {
      const present = Object.keys(s.present || {}).length;
      const excused = Object.keys(s.excused || {}).length;
      const absent = Math.max(0, students.length - present - excused);
      box.append(h("div", { class: "list-row", on: { click: () => absenteesSheet(group, students, s) } },
        h("div", { style: { width: "46px", textAlign: "center" } },
          h("div", { style: { fontWeight: "800", fontSize: "16px" } }, String(Number(String(s.date).split("-")[2]) || "")),
          h("div", { class: "tiny muted" }, fmtMonth(s.date))
        ),
        h("div", { class: "grow" },
          h("b", {}, fmtDayFull(s.date)),
          h("div", { class: "meta" }, `حاضر ${present}`, "·", `غايب ${absent}`, excused ? "·" : null, excused ? `مستأذن ${excused}` : null)
        ),
        h("span", { class: absent ? "badge badge-warn" : "badge badge-ok" }, absent ? `${absent} غايب` : "حضور كامل"),
        h("button", { class: "btn btn-sm btn-ghost", type: "button", on: { click: (e) => { e.stopPropagation(); absenteesSheet(group, students, s); } } }, "الغائبين")
      ));
    });
    list.append(box);
  }
  wrap.append(list);
  return wrap;
}

/* ==================== الفلوس ==================== */
async function tabMoney(group, students) {
  let month = monthKey();
  const wrap = h("div", { class: "mt14" });
  const body = h("div", {});

  function paint() {
    const total = students.length * (Number(group.fee) || 0);
    let paidSum = 0;
    students.forEach((s) => { paidSum += paidAmount(s, month, group.fee); });
    body.innerHTML = "";
    body.append(
      h("div", { class: "stats", style: { gridTemplateColumns: "1fr 1fr 1fr", marginBottom: "14px" } },
        h("div", { class: "card tile" }, h("div", { class: "tile-k" }, icon("money"), "المتوقع"), h("div", { class: "tile-v money" }, money(total))),
        h("div", { class: "card tile accent" }, h("div", { class: "tile-k" }, "اتحصّل"), h("div", { class: "tile-v money" }, money(paidSum))),
        h("div", { class: "card tile" }, h("div", { class: "tile-k" }, "الباقي"), h("div", { class: "tile-v money" }, money(Math.max(0, total - paidSum))))
      ),
      h("div", { class: "card" },
        h("div", { class: "card-head" },
          h("div", { class: "grow" }, h("h3", {}, "دفع " + fmtMonth(month)), h("div", { class: "sub" }, `${students.filter((s) => s.payments && s.payments[month] && s.payments[month].paid).length} من ${students.length} دفعوا`)),
          h("div", { class: "row gap6" },
            h("button", { class: "btn btn-sm btn-ghost btn-icon", type: "button", title: "الشهر اللي فات", on: { click: () => { month = shiftMonth(month, -1); paint(); } } }, "›"),
            h("button", { class: "btn btn-sm btn-ghost", type: "button", on: { click: () => { month = monthKey(); paint(); } } }, "الشهر ده"),
            h("button", { class: "btn btn-sm btn-ghost btn-icon", type: "button", title: "الشهر الجاي", on: { click: () => { month = shiftMonth(month, 1); paint(); } } }, "‹")
          )
        ),
        h("div", { class: "list" }, ...students.map((st) => {
          const p = (st.payments && st.payments[month]) || {};
          const paid = !!p.paid;
          return h("div", { class: "money-row" },
            avatarOf(st, "sm"),
            h("div", { class: "grow" }, h("b", { style: { fontSize: "14px" } }, st.name), h("div", { class: "tiny muted" }, "كود " + (st.code || "—") + (paid && p.at ? " · اتدفع " + fmtDay(dayKey(new Date(p.at))) : ""))),
            h("span", { class: "small muted" }, money(p.amount || group.fee || 0)),
            h("button", { class: `pay-pill ${paid ? "paid" : ""}`, type: "button", on: { click: async () => {
              await setPaid(st, group, month, !paid);
              paint();
              toast(!paid ? "اتسجل الدفع" : "اتشال الدفع", { sub: st.name, ms: 1400 });
            } } }, icon(paid ? "check" : "money"), paid ? "اتدفع" : "متدفعش")
          );
        }))
      )
    );
  }
  paint();
  wrap.append(body);
  return wrap;
}

function shiftMonth(key, delta) {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return monthKey(d);
}

/* ==================== الامتحانات ==================== */
async function tabExams(group, students) {
  const exams = await store.listExams(group.id).catch(() => []);
  const wrap = h("div", { class: "mt14" });
  const grid = h("div", { class: "grid-groups" });

  if (!exams.length) {
    wrap.append(h("div", { class: "card card-pad" }, emptyState("مفيش امتحانات", "اعمل امتحان وسجّل درجات الطلاب",
      h("button", { class: "btn btn-primary", on: { click: () => examSheet(group, null, students) } }, icon("plus"), "امتحان جديد"))));
    return wrap;
  }

  exams.forEach((ex) => {
    const marks = ex.marks || {};
    const vals = Object.values(marks).filter((v) => typeof v === "number");
    const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
    grid.append(h("div", { class: "card card-pad group-card", on: { click: () => examSheet(group, ex, students) } },
      h("div", { class: "row gap8" }, h("span", { class: "badge badge-ok" }, fmtDay(ex.date)), h("span", { class: "grow" }), h("span", { class: "tiny muted" }, `من ${ex.max}`)),
      h("div", { class: "gname mt10" }, ex.title),
      h("div", { class: "gmeta" }, `${vals.length} من ${students.length} اتسجلت درجتهم`),
      h("div", { class: "grow-row" },
        h("span", { class: "mini" }, "المتوسط " + (avg ? avg.toFixed(1) : "—")),
        h("span", { class: "grow" }),
        h("span", { class: "btn btn-sm btn-soft" }, "الدرجات")
      )
    ));
  });

  wrap.append(
    h("div", { class: "row gap10", style: { marginBottom: "12px" } },
      h("div", { class: "grow" }, h("p", { class: "muted small" }, `${exams.length} امتحان`)),
      h("button", { class: "btn btn-primary btn-sm", type: "button", on: { click: () => examSheet(group, null, students) } }, icon("plus"), "امتحان جديد")
    ),
    grid
  );
  return wrap;
}
