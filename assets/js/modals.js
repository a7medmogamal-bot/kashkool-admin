/* النوافذ: بيانات الطالب، المجموعة، الامتحان، رسالة الغياب، البحث الذكي */
import { h, icon, sheet, confirmBox, toast, dropdown, money, waLink, copyText, fmtDayFull, fmtMonth, dayKey, monthKey, sound, initials, latinDigits } from "./ui.js";
import { store, saveErrorInfo } from "./store.js";
import { S, refresh } from "./state.js";
import { avatarOf, cardBadge, absenceText } from "./shared.js";
import { searchStudents, learnedMapFor, rememberPick, toLatinDigits } from "./arabic.js";
import { APP_NAME } from "./config.js";

const field = (label, input, opts = {}) =>
  h("div", { class: `field ${opts.full ? "full" : ""}` },
    h("label", { class: "field-label" }, label, opts.optional ? h("span", { class: "opt" }, " (اختياري)") : null),
    input,
    opts.err ? h("div", { class: "field-err" }, opts.err) : null
  );

const input = (attrs) => h("input", { class: "input", ...attrs });

/* ==================== بيانات الطالب ==================== */
export function studentForm(gid, student = null) {
  const editing = !!student;
  const groups = S.groups.length ? S.groups : [];
  let groupId = student ? student.groupId : gid || (groups[0] && groups[0].id);
  let gender = student ? student.gender || "" : "";

  const nameEl = input({ placeholder: "اسم الطالب بالكامل", value: student ? student.name : "" });
  const codeEl = input({ placeholder: "مثال: 1042", value: student ? student.code : "", inputmode: "numeric" });
  const phoneEl = input({ placeholder: "01xxxxxxxxx", value: student ? student.parentPhone : "", inputmode: "tel", dir: "ltr" });
  const phone2El = input({ placeholder: "لو فيه رقم تاني", value: student ? student.parentPhone2 || "" : "", inputmode: "tel", dir: "ltr" });
  const placeEl = input({ placeholder: "مثال: سموحة", value: student ? student.residence || "" : "" });
  const notesEl = h("textarea", { class: "textarea", placeholder: "أي حاجة تحب تفتكرها عنه" }, student ? student.notes || "" : "");
  [codeEl, phoneEl, phone2El].forEach(latinDigits);

  const errName = h("div", { class: "field-err" });
  const errCode = h("div", { class: "field-err" });
  const errPhone = h("div", { class: "field-err" });

  const genderSeg = h("div", { class: "seg" },
    ...[["", "مش محدد"], ["male", "ولد"], ["female", "بنت"]].map(([v, label]) =>
      h("button", { type: "button", class: gender === v ? "on" : "", dataset: { v }, on: {
        click: (e) => {
          gender = v;
          e.currentTarget.parentElement.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.v === v));
        },
      } }, label)
    )
  );

  const groupName = (groups.find((g) => g.id === groupId) || {}).name || "—";

  const body = h("div", {},
    field("اسم الطالب", nameEl, { full: true, err: errName }),
    h("div", { class: "form-grid" },
      field("كود الطالب", codeEl, { err: errCode }),
      field("رقم ولي الأمر", phoneEl, { err: errPhone }),
      field("رقم تاني لولي الأمر", phone2El, { optional: true }),
      field("النوع", genderSeg, { optional: true }),
      field("مكان الإقامة", placeEl, { optional: true }),
      field("المجموعة", h("div", { class: "input", style: { display: "grid", placeItems: "center start", color: "#55625d", fontWeight: "600" } }, groupName))
    ),
    field("ملاحظات", notesEl, { optional: true, full: true })
  );

  const save = h("button", { class: "btn btn-primary grow", type: "button" }, editing ? "حفظ التعديلات" : "إضافة الطالب");

  const s = sheet(body, {
    title: editing ? "تعديل بيانات الطالب" : "طالب جديد",
    sub: "الكود والاسم ورقم ولي الأمر بس هما المطلوبين",
    size: "md",
  });
  s.box.append(h("div", { class: "sheet-foot" }, save));

  save.addEventListener("click", async () => {
    let bad = false;
    [errName, errCode, errPhone].forEach((e) => (e.textContent = ""));
    [nameEl, codeEl, phoneEl].forEach((e) => e.classList.remove("err"));
    if (!nameEl.value.trim()) { errName.textContent = "اكتب اسم الطالب"; nameEl.classList.add("err"); bad = true; }
    if (!codeEl.value.trim()) { errCode.textContent = "اكتب كود الطالب"; codeEl.classList.add("err"); bad = true; }
    if (!phoneEl.value.trim()) { errPhone.textContent = "اكتب رقم ولي الأمر"; phoneEl.classList.add("err"); bad = true; }
    if (bad) return;

    const data = {
      name: nameEl.value.trim(),
      code: toLatinDigits(codeEl.value).trim(),
      parentPhone: toLatinDigits(phoneEl.value).trim(),
      parentPhone2: toLatinDigits(phone2El.value).trim(),
      gender,
      residence: placeEl.value.trim(),
      notes: notesEl.value.trim(),
    };
    if (!editing && !groupId) {
      toast("محتاج مجموعة الأول", { type: "warn", sub: "اعمل مجموعة من القايمة الجانبية، وبعدين ضيف الطالب جوّاها" });
      return;
    }
    save.disabled = true;
    try {
      if (editing) {
        await store.updateStudent(student.groupId, student.id, data);
        toast("تم حفظ التعديلات", { sub: data.name });
      } else {
        await store.createStudent(groupId, data);
        toast("تمت إضافة الطالب", { sub: data.name });
      }
      s.close();
      S.groups = await store.listGroups();
      refresh();
    } catch (e) {
      save.disabled = false;
      const info = saveErrorInfo(e);
      toast(info.title, { type: "err", sub: info.sub, ms: 7000 });
    }
  });
  return s;
}

/* ==================== ورقة الطالب ==================== */
export function studentSheet(st, opts = {}) {
  const group = S.groups.find((g) => g.id === st.groupId);
  const groupName = st.groupName || (group ? group.name : "");
  const paid = !!(st.payments && st.payments[monthKey()] && st.payments[monthKey()].paid);

  const kv = (k, v) => h("div", { class: "k" }, h("span", {}, k), h("b", {}, v || "—"));

  const body = h("div", {},
    h("div", { class: "detail-hero" },
      avatarOf(st, "lg"),
      h("div", { class: "grow" },
        h("div", { class: "n" }, st.name),
        h("div", { class: "m" }, [groupName, "كود " + (st.code || "—")].filter(Boolean).join(" · "))
      ),
      h("div", { class: "row gap6" }, cardBadge(st), paid ? h("span", { class: "badge badge-ok" }, "الشهر متدفوع") : h("span", { class: "badge badge-warn" }, "الشهر متدفعش"))
    ),
    h("div", { class: "kv" },
      kv("رقم ولي الأمر", st.parentPhone),
      kv("رقم تاني", st.parentPhone2),
      kv("النوع", st.gender === "female" ? "بنت" : st.gender === "male" ? "ولد" : ""),
      kv("مكان الإقامة", st.residence),
      kv("المجموعة", groupName),
      kv("الكارت", st.cardId ? "متسجل" : "لسه مفيش كارت")
    ),
    st.notes ? h("div", { class: "mt14" }, h("div", { class: "field-label" }, "ملاحظات"), h("div", { class: "hint-box" }, st.notes)) : null
  );

  const s = sheet(body, { title: "بيانات الطالب", size: "md" });

  const actions = h("div", { class: "sheet-foot", style: { flexWrap: "wrap" } },
    h("button", { class: "btn btn-wa grow", type: "button", on: { click: () => { s.close(); absenceSheet(st, groupName, dayKey()); } } }, icon("whatsapp"), "رسالة غياب"),
    h("button", { class: "btn btn-ghost", type: "button", on: { click: () => { s.close(); studentForm(st.groupId, st); } } }, icon("edit"), "تعديل"),
    h("button", { class: "btn btn-ghost", type: "button", on: { click: () => {
      s.close();
      if (opts.onCard) { opts.onCard(st); return; }
      sessionStorage.setItem("rasd.pick", st.id); window.location.hash = `#/enroll/${st.groupId}`;
    } } }, icon("card"), "الكارت")
  );
  s.box.append(actions);
  if (opts.onDelete) {
    actions.append(h("button", { class: "btn btn-danger btn-icon", type: "button", title: "حذف", on: { click: async () => {
      const ok = await confirmBox(`نحذف ${st.name} من المجموعة؟`, { ok: "احذف", danger: true, sub: "كل حضوره ودرجاته هيتشالوا" });
      if (!ok) return;
      await store.deleteStudent(st.groupId, st.id);
      s.close();
      S.groups = await store.listGroups();
      refresh();
      toast("اتحذف", { sub: st.name });
    } } }, icon("trash")));
  }
  return s;
}

/* ==================== رسالة الغياب ==================== */
export function absenceSheet(st, groupName, dateKey) {
  const text = absenceText(st, groupName, dateKey || dayKey());
  const bubble = h("div", { class: "wa-bubble", dir: "rtl" }, text);
  const phone = st.parentPhone || st.parentPhone2;

  const body = h("div", {},
    h("div", { class: "row gap10", style: { marginBottom: "12px" } },
      avatarOf(st, "sm"),
      h("div", { class: "grow" },
        h("b", { style: { fontSize: "14.5px" } }, st.name),
        h("div", { class: "muted small" }, phone ? h("span", { dir: "ltr" }, phone) : "مفيش رقم مسجل")
      )
    ),
    bubble,
    h("p", { class: "tiny muted mt10" }, "الرسالة جاهزة، هتفتح واتساب وانت بس بتدوس إرسال.")
  );

  const s = sheet(body, { title: "رسالة لولي الأمر", sub: "بخصوص غياب " + fmtDayFull(dateKey || dayKey()), size: "md" });

  const send = h("a", {
    class: "btn btn-primary grow",
    href: phone ? waLink(phone, text) : "#",
    target: "_blank",
    rel: "noopener",
  }, icon("whatsapp"), "ابعت على واتساب");

  if (!phone) {
    send.addEventListener("click", (e) => { e.preventDefault(); toast("مفيش رقم لولي الأمر", { type: "warn", sub: "ضيف رقمه من تعديل البيانات" }); });
  }
  s.box.append(h("div", { class: "sheet-foot" },
    send,
    h("button", { class: "btn btn-ghost", type: "button", on: { click: async () => { await copyText(text); toast("اتنسخت", { sub: "تقدر تلصقها في أي مكان" }); } } }, icon("copy"), "نسخ")
  ));
  return s;
}

/* ==================== المجموعة ==================== */
export function groupForm(group = null) {
  const nameEl = input({ placeholder: "مثال: تانية ثانوي", value: group ? group.name : "" });
  const daysEl = input({ placeholder: "مثال: السبت والثلاث", value: group ? group.days || "" : "" });
  const timeEl = input({ placeholder: "مثال: 5 العصر", value: group ? group.time || "" : "" });
  const feeEl = latinDigits(input({ placeholder: "250", value: group && group.fee ? group.fee : "", inputmode: "numeric" }));
  const noteEl = input({ placeholder: "اختياري", value: group ? group.note || "" : "" });
  const err = h("div", { class: "field-err" });

  const body = h("div", {},
    field("اسم المجموعة", nameEl, { err }),
    h("div", { class: "form-grid" },
      field("الأيام", daysEl, { optional: true }),
      field("الميعاد", timeEl, { optional: true }),
      field("الشهرية", feeEl, { optional: true }),
      field("ملاحظة", noteEl, { optional: true })
    )
  );
  const s = sheet(body, { title: group ? "تعديل المجموعة" : "مجموعة جديدة", sub: "الاسم بس المطلوب، والباقي تحبه بعدين", size: "md" });
  const save = h("button", { class: "btn btn-primary grow", type: "button" }, group ? "حفظ" : "اعمل المجموعة");
  s.box.append(h("div", { class: "sheet-foot" }, save));

  save.addEventListener("click", async () => {
    err.textContent = "";
    nameEl.classList.remove("err");
    if (!nameEl.value.trim()) { err.textContent = "اكتب اسم المجموعة"; nameEl.classList.add("err"); return; }
    const data = { name: nameEl.value.trim(), days: daysEl.value.trim(), time: timeEl.value.trim(), fee: Number(toLatinDigits(feeEl.value)) || 0, note: noteEl.value.trim() };
    save.disabled = true;
    try {
      if (group) await store.updateGroup(group.id, data);
      else { const g = await store.createGroup(data); if (g && g.id) window.location.hash = `#/g/${g.id}/students`; }
      S.groups = await store.listGroups();
      s.close();
      refresh();
      toast(group ? "تم الحفظ" : "تمت إضافة المجموعة", { sub: data.name });
    } catch (e) {
      save.disabled = false;
      const info = saveErrorInfo(e);
      toast(info.title, { type: "err", sub: info.sub, ms: 7000 });
    }
  });
  return s;
}

/* ==================== الامتحان ==================== */
export function examSheet(group, exam, students) {
  const body = h("div", {});
  const title = exam ? exam.title : "امتحان جديد";
  const head = h("div", { class: "row gap10", style: { marginBottom: "12px", flexWrap: "wrap" } },
    h("span", { class: "badge badge-ok" }, exam ? fmtDayFull(exam.date) : fmtDayFull(dayKey())),
    h("span", { class: "badge badge-off" }, "من " + (exam ? exam.max : "—"))
  );

  if (exam) {
    const marks = exam.marks || {};
    const values = students.map((s) => marks[s.id]).filter((v) => typeof v === "number");
    const avg = values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
    const top = values.length ? Math.max(...values) : 0;
    body.append(head,
      h("div", { class: "stats", style: { gridTemplateColumns: "1fr 1fr 1fr", marginBottom: "14px" } },
        h("div", { class: "card tile" }, h("div", { class: "tile-k" }, "المتوسط"), h("div", { class: "tile-v", style: { fontSize: "22px" } }, avg.toFixed(1))),
        h("div", { class: "card tile" }, h("div", { class: "tile-k" }, "أعلى درجة"), h("div", { class: "tile-v", style: { fontSize: "22px" } }, top || "—")),
        h("div", { class: "card tile" }, h("div", { class: "tile-k" }, "صحّح"), h("div", { class: "tile-v", style: { fontSize: "22px" } }, values.length + " / " + students.length))
      )
    );
    const rows = students.map((st) => {
      const val = typeof marks[st.id] === "number" ? marks[st.id] : "";
      const inp = latinDigits(h("input", { class: "mark-input", inputmode: "numeric", value: val, placeholder: "—" }));
      inp.addEventListener("change", async () => {
        const v = toLatinDigits(inp.value).trim();
        if (v !== "" && (isNaN(Number(v)) || Number(v) < 0 || Number(v) > exam.max)) {
          toast("الدرجة أكبر من " + exam.max, { type: "warn" });
          inp.value = val;
          return;
        }
        await store.setMark(group.id, exam.id, st.id, v === "" ? "" : Number(v));
        exam.marks = exam.marks || {};
        if (v === "") delete exam.marks[st.id]; else exam.marks[st.id] = Number(v);
        toast("اتحفظت درجة " + st.name, { ms: 1200 });
      });
      return h("div", { class: "att-row" },
        avatarOf(st, "sm"),
        h("div", { class: "grow" }, h("b", { style: { fontSize: "14px" } }, st.name), h("div", { class: "meta tiny muted" }, "كود " + st.code)),
        inp,
        h("span", { class: "tiny muted" }, "/ " + exam.max)
      );
    });
    body.append(h("div", { class: "list" }, ...rows));
  } else {
    const titleEl = input({ placeholder: "مثال: امتحان الباب التاني" });
    const maxEl = latinDigits(input({ placeholder: "20", inputmode: "numeric" }));
    const dateEl = input({ type: "date", value: dayKey() });
    const err = h("div", { class: "field-err" });
    body.append(
      field("اسم الامتحان", titleEl, { err }),
      h("div", { class: "form-grid" },
        field("من كام", maxEl),
        field("التاريخ", dateEl)
      ),
      h("button", { class: "btn btn-primary", type: "button", on: { click: async () => {
        if (!titleEl.value.trim()) { err.textContent = "اكتب اسم الامتحان"; return; }
        const e = await store.createExam(group.id, { title: titleEl.value.trim(), max: Number(toLatinDigits(maxEl.value)) || 20, date: dateEl.value });
        s.close();
        refresh();
        toast("تم عمل الامتحان", { sub: e.title });
      } } }, "اعمل الامتحان")
    );
  }

  const s = sheet(body, { title, sub: group.name, size: "lg" });
  if (exam) {
    s.box.append(h("div", { class: "sheet-foot" },
      h("button", { class: "btn btn-danger", type: "button", on: { click: async () => {
        const ok = await confirmBox("نحذف الامتحان ودرجاته؟", { ok: "احذف", danger: true });
        if (!ok) return;
        await store.deleteExam(group.id, exam.id);
        s.close(); refresh(); toast("اتحذف");
      } } }, icon("trash"), "حذف الامتحان"),
      h("button", { class: "btn btn-ghost grow", type: "button", on: { click: () => s.close() } }, "قفل")
    ));
  }
  return s;
}

/* ==================== الحساب ==================== */
export function accountSheet() {
  const p = S.profile || {};
  const nameEl = input({ value: p.name || "" });
  const centerEl = input({ value: p.centerName || "", placeholder: "مثال: سنتر النخبة" });
  const body = h("div", {},
    h("div", { class: "row gap10", style: { marginBottom: "16px" } },
      h("div", { class: "avatar lg" }, initials(p.name || "؟")),
      h("div", { class: "grow" }, h("b", {}, p.name || "المستر"), h("div", { class: "muted small", dir: "ltr", style: { textAlign: "start" } }, p.email || ""))
    ),
    field("الاسم", nameEl),
    field("اسم السنتر", centerEl, { optional: true }),
    h("p", { class: "tiny muted" }, "اسم السنتر بيظهر في رسايل ولي الأمر وفي شاشة الباب.")
  );
  const s = sheet(body, { title: "حسابي", size: "md" });
  s.box.append(h("div", { class: "sheet-foot" },
    h("button", { class: "btn btn-primary grow", type: "button", on: { click: async () => {
      const patch = { name: nameEl.value.trim(), centerName: centerEl.value.trim() };
      await store.setProfile(patch);
      S.profile = { ...S.profile, ...patch };
      s.close(); refresh(); toast("تم الحفظ");
    } } }, "حفظ"),
    h("button", { class: "btn btn-ghost", type: "button", on: { click: async () => { s.close(); await store.signOut(); location.reload(); } } }, icon("logout"), "خروج")
  ));
  return s;
}

/* ==================== البحث الذكي ==================== */
export async function openAiSearch(initial = "") {
  let students = [];
  try { students = await store.listAllStudents(); } catch { students = []; }

  const inputEl = latinDigits(h("input", { class: "ai-input", placeholder: "اكتب اسم الطالب، الكود، أو رقم ولي الأمر…", value: initial, autocomplete: "off" }));
  const results = h("div", { class: "ai-results" });
  const hint = h("div", { class: "ai-hint" }, "بيدور في كل المجاميع، ومش مهم تكتب الاسم مظبوط.");

  const overlay = h("div", { class: "ai-overlay" },
    h("div", { class: "ai-panel" },
      h("div", { class: "ai-input-wrap" },
        h("span", { class: "ic", html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M12 3.2l1.6 4.4 4.4 1.6-4.4 1.6L12 15.2l-1.6-4.4L6 9.2l4.4-1.6L12 3.2Z"/><path d="M18.4 15.4l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2Z"/></svg>' }),
        inputEl,
        h("button", { class: "btn btn-ghost btn-sm", type: "button", on: { click: () => close() } }, "قفل")
      ),
      hint,
      results
    )
  );

  function close() {
    overlay.classList.remove("in");
    document.body.classList.remove("no-scroll");
    setTimeout(() => overlay.remove(), 200);
  }

  let current = [];
  function paint() {
    const q = inputEl.value.trim();
    results.innerHTML = "";
    if (!q) {
      hint.textContent = "بيدور في كل المجاميع، ومش مهم تكتب الاسم مظبوط.";
      results.append(
        h("div", { class: "ai-hint", style: { padding: "4px 6px 10px" } }, `عندك ${students.length} طالب في ${S.groups.length} مجموعات.`)
      );
      const recent = students.slice(0, 4);
      recent.forEach((st) => results.append(resCard(st, q)));
      return;
    }
    const found = searchStudents(q, students, learnedMapFor(q));
    current = found;
    hint.textContent = found.length ? `${found.length} نتيجة` : "مفيش حد بالاسم ده. جرّب جزء من الاسم أو الكود.";
    found.forEach(({ student }) => results.append(resCard(student, q)));
    if (!found.length) {
      results.append(h("div", { class: "empty", style: { padding: "28px 10px" } },
        h("b", {}, "مفيش نتيجة"),
        h("p", {}, "جرّب تكتب أول حرفين من الاسم، أو كود الطالب.")
      ));
    }
  }

  function resCard(st, q) {
    const meta = [
      h("span", { class: "badge badge-ok" }, st.groupName || "بدون مجموعة"),
      h("span", {}, "كود " + (st.code || "—")),
      st.parentPhone ? h("span", { dir: "ltr" }, st.parentPhone) : null,
    ].filter(Boolean);
    const card = h("div", { class: "res-card", on: { click: () => {
      rememberPick(q, st.id);
      close();
      openStudentFromSearch(st);
    } } },
      avatarOf(st),
      h("div", { class: "grow" }, h("div", { class: "rname" }, st.name), h("div", { class: "rmeta" }, ...meta)),
      h("span", { class: "ic muted", html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M9 6l6 6-6 6"/></svg>' })
    );
    return card;
  }

  inputEl.addEventListener("input", paint);
  inputEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && current.length) {
      const q = inputEl.value.trim();
      rememberPick(q, current[0].student.id);
      close();
      openStudentFromSearch(current[0].student);
    }
    if (e.key === "Escape") close();
  });
  overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });

  document.body.append(overlay);
  document.body.classList.add("no-scroll");
  requestAnimationFrame(() => { overlay.classList.add("in"); inputEl.focus(); });
  paint();
  return { close };
}

function openStudentFromSearch(st) {
  studentSheet(st, { onDelete: true });
}
