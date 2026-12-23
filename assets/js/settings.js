/* الإعدادات */
import { h, icon, toast, dropdown, applyPrefs, downloadFile, sound, fmtTime, dayKey, latinDigits, money } from "./ui.js";
import { store, saveErrorInfo } from "./store.js";
import { S, refresh } from "./state.js";
import { APP_NAME } from "./config.js";
import { toLatinDigits } from "./arabic.js";

const P = () => S.settings || {};

async function patch(p) {
  S.settings = { ...P(), ...p };
  applyPrefs(S.settings);
  try { await store.saveSettings(p); } catch (e) { const info = saveErrorInfo(e); toast(info.title, { type: "err", sub: info.sub, ms: 7000 }); }
}

function row(title, sub, control) {
  return h("div", { class: "set-row" },
    h("div", { class: "st" }, h("b", {}, title), sub ? h("span", {}, sub) : null),
    h("div", { class: "sw" }, control)
  );
}

function switchEl(on, onChange) {
  const b = h("button", { class: `switch ${on ? "on" : ""}`, type: "button", role: "switch", "aria-checked": on ? "true" : "false" });
  b.addEventListener("click", () => {
    const next = !b.classList.contains("on");
    b.classList.toggle("on", next);
    b.setAttribute("aria-checked", next ? "true" : "false");
    onChange(next);
  });
  return b;
}

function seg(options, value, onChange) {
  const box = h("div", { class: "seg" });
  options.forEach(([v, label]) => {
    const b = h("button", { class: v === value ? "on" : "", type: "button", dataset: { v } }, label);
    b.addEventListener("click", () => {
      box.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x.dataset.v === v));
      onChange(v);
    });
    box.append(b);
  });
  return box;
}

export function viewSettings() {
  const wrap = h("div", {});
  const p = P();
  const profile = S.profile || {};

  /* المظهر */
  const themePick = h("div", { class: "theme-pick" });
  [["light", "نهاري"], ["dark", "ليلي"]].forEach(([v, label]) => {
    const opt = h("button", { class: `theme-opt ${v} ${(p.theme || "light") === v ? "on" : ""}`, type: "button" },
      h("div", { class: "pv" }), label
    );
    opt.addEventListener("click", () => {
      themePick.querySelectorAll(".theme-opt").forEach((x) => x.classList.toggle("on", x === opt));
      patch({ theme: v });
      toast(v === "dark" ? "الوضع الليلي اتفعّل" : "الوضع النهاري اتفعّل", { ms: 1400 });
    });
    themePick.append(opt);
  });

  wrap.append(
    h("div", { class: "card set-card" },
      h("div", { class: "card-head" }, h("div", { class: "grow" }, h("h3", {}, "المظهر"), h("div", { class: "sub" }, "بيتطبق على الموقعين وبيتفتكر اختيارك"))),
      h("div", { class: "set-row", style: { paddingTop: "16px" } }, themePick)
    )
  );

  /* السنتر والمستر */
  const nameEl = h("input", { class: "input set-input", value: profile.name || "" });
  const centerEl = h("input", { class: "input set-input", value: profile.centerName || "" });
  const saveProfile = async () => {
    const data = { name: nameEl.value.trim(), centerName: centerEl.value.trim() };
    S.profile = { ...S.profile, ...data };
    try { await store.setProfile(data); toast("اتحفظ", { sub: "اسم السنتر بيظهر في رسايل ولي الأمر", ms: 1600 }); refresh(); }
    catch (e) { const info = saveErrorInfo(e); toast(info.title, { type: "err", sub: info.sub, ms: 7000 }); }
  };
  nameEl.addEventListener("change", saveProfile);
  centerEl.addEventListener("change", saveProfile);

  wrap.append(
    h("div", { class: "card set-card" },
      h("div", { class: "card-head" }, h("div", { class: "grow" }, h("h3", {}, "السنتر والمستر"))),
      row("اسم المستر", "زي ما تحب يظهر في البرنامج", nameEl),
      row("اسم السنتر", "بيظهر في رسالة ولي الأمر وفي شاشة الباب", centerEl)
    )
  );

  /* رسالة الغياب */
  const msgEl = h("textarea", { class: "textarea set-area", spellcheck: "false" }, p.absenceText || "");
  const preview = h("div", { class: "wa-bubble mt10" });
  const paintPreview = () => {
    const center = (S.profile && S.profile.centerName) || "";
    preview.textContent = String(msgEl.value || "")
      .replaceAll("{name}", "أحمد محمد")
      .replaceAll("{date}", "الاثنين، 21 ديسمبر")
      .replaceAll("{group}", "أولى ثانوي")
      .replaceAll("{app}", APP_NAME)
      .replaceAll("{center}", center);
  };
  msgEl.addEventListener("input", paintPreview);
  msgEl.addEventListener("change", async () => { await patch({ absenceText: msgEl.value }); toast("اتحفظت الرسالة", { ms: 1400 }); });
  paintPreview();

  wrap.append(
    h("div", { class: "card set-card" },
      h("div", { class: "card-head" }, h("div", { class: "grow" }, h("h3", {}, "رسالة الغياب"), h("div", { class: "sub" }, "كل رسالة بتتبعت لولي الأمر بتطلع من النص ده"))),
      h("div", { class: "set-row", style: { display: "block" } },
        msgEl,
        h("p", { class: "tiny muted mt10" }, "تقدر تستخدم: {name} اسم الطالب · {date} التاريخ · {group} المجموعة · {center} اسم السنتر · {app} اسم البرنامج"),
        h("div", { class: "field-label mt14" }, "شكل الرسالة"),
        preview
      )
    )
  );

  /* رسالة الفلوس */
  const moneyEl = h("textarea", { class: "textarea set-area", spellcheck: "false" }, p.moneyText || "");
  const moneyPreview = h("div", { class: "wa-bubble mt10" });
  const paintMoneyPreview = () => {
    const center = (S.profile && S.profile.centerName) || "";
    moneyPreview.textContent = String(moneyEl.value || "")
      .replaceAll("{name}", "أحمد محمد")
      .replaceAll("{amount}", money(250))
      .replaceAll("{month}", "ديسمبر ٢٠٢٦")
      .replaceAll("{group}", "أولى ثانوي")
      .replaceAll("{app}", APP_NAME)
      .replaceAll("{center}", center);
  };
  moneyEl.addEventListener("input", paintMoneyPreview);
  moneyEl.addEventListener("change", async () => { await patch({ moneyText: moneyEl.value }); toast("اتحفظت الرسالة", { ms: 1400 }); });
  paintMoneyPreview();

  wrap.append(
    h("div", { class: "card set-card" },
      h("div", { class: "card-head" }, h("div", { class: "grow" }, h("h3", {}, "رسالة الفلوس"), h("div", { class: "sub" }, "بتتبعت لولي الأمر اللي لسه ما دفعش الشهر"))),
      h("div", { class: "set-row", style: { display: "block" } },
        moneyEl,
        h("p", { class: "tiny muted mt10" }, "تقدر تستخدم: {name} اسم الطالب · {amount} المبلغ · {month} الشهر · {group} المجموعة · {center} اسم السنتر · {app} اسم البرنامج"),
        h("div", { class: "field-label mt14" }, "شكل الرسالة"),
        moneyPreview
      )
    )
  );

  /* الحصة */
  const closeSel = seg([["midnight", "نص الليل"], ["custom", "وقت أحدده"]], (p.closeTime || "00:00") === "00:00" ? "midnight" : "custom", (v) => {
    const timeBox = wrap.querySelector("#closeTimeBox");
    if (v === "midnight") { timeBox.classList.add("hidden"); patch({ closeTime: "00:00" }); }
    else { timeBox.classList.remove("hidden"); patch({ closeTime: timeEl.value || "23:00" }); }
  });
  const timeEl = h("input", { class: "input set-input", type: "time", value: (p.closeTime && p.closeTime !== "00:00") ? p.closeTime : "23:00" });
  const timeBox = h("div", { id: "closeTimeBox", class: (p.closeTime && p.closeTime !== "00:00") ? "" : "hidden", style: { marginTop: "10px" } }, timeEl);
  timeEl.addEventListener("change", () => patch({ closeTime: timeEl.value || "00:00" }));

  const lateEl = latinDigits(h("input", { class: "input set-input", type: "number", min: "0", max: "120", value: String(p.lateMinutes ?? 10) }));
  lateEl.addEventListener("change", () => patch({ lateMinutes: Math.max(0, Number(toLatinDigits(lateEl.value)) || 0) }));

  wrap.append(
    h("div", { class: "card set-card" },
      h("div", { class: "card-head" }, h("div", { class: "grow" }, h("h3", {}, "الحصة"), h("div", { class: "sub" }, "امتى تتقفل الحصة وامتى يتعتبر الطالب متأخر"))),
      row("تقفيل الحصة", "لو نسيت تقفلها، بتتقفل لوحدها", closeSel),
      h("div", { class: "set-row", style: { display: "block" } }, timeBox),
      row("يتحسب متأخر بعد", "عدد الدقايق من بداية الحصة", h("div", { class: "row gap6" }, lateEl, h("span", { class: "small muted" }, "دقيقة")))
    )
  );

  /* الباب */
  const groups = S.groups || [];
  const gdd = dropdown({
    options: [{ value: "", label: "بدون — آخر مجموعة اتفتحت" }].concat(groups.map((g) => ({ value: g.id, label: g.name }))),
    value: p.defaultGroupId || "",
    onChange: (v) => patch({ defaultGroupId: v }),
  });

  wrap.append(
    h("div", { class: "card set-card" },
      h("div", { class: "card-head" }, h("div", { class: "grow" }, h("h3", {}, "شاشة الباب"), h("div", { class: "sub" }, "المجموعة اللي تتفتح لوحدها"))),
      row("المجموعة الافتراضية", "شاشة الحضور تفتح على المجموعة دي", h("div", { style: { minWidth: "220px" } }, gdd.el))
    )
  );

  /* الصوت */
  const toneSeg = seg([["chime", "نغمة"], ["bell", "جرس"], ["beep", "بيب"]], p.tone || "chime", (v) => { patch({ tone: v }); sound.test(); });
  wrap.append(
    h("div", { class: "card set-card" },
      h("div", { class: "card-head" }, h("div", { class: "grow" }, h("h3", {}, "الصوت"), h("div", { class: "sub" }, "صوت تأكيد التسجيل"))),
      row("الصوت", "شغال أو مقفول", switchEl(p.soundOn !== false, (v) => { patch({ soundOn: v }); if (v) sound.test(); })),
      row("نغمة التسجيل", "اختار اللي يعجبك", h("div", { class: "row gap8" }, toneSeg, h("button", { class: "btn btn-sm btn-ghost btn-icon", type: "button", title: "تجربة", on: { click: () => sound.test() } }, icon("bell"))))
    )
  );

  /* حجم الخط */
  wrap.append(
    h("div", { class: "card set-card" },
      h("div", { class: "card-head" }, h("div", { class: "grow" }, h("h3", {}, "حجم الخط"), h("div", { class: "sub" }, "لو الشاشة بعيدة عنك"))),
      row("حجم الخط", "", seg([["small", "صغير"], ["normal", "عادي"], ["large", "كبير"]], p.fontSize || "normal", (v) => patch({ fontSize: v })))
    )
  );

  /* النسخة الاحتياطية */
  const btn = h("button", { class: "btn btn-soft", type: "button" }, icon("copy"), "نزّل ملف Excel");
  btn.addEventListener("click", async () => {
    btn.disabled = true;
    btn.textContent = "بنجهز الملف…";
    try { await downloadBackup(); toast("الملف نزل", { sub: "افتحه بـ Excel" }); }
    catch (e) { toast("مقدرتش أجهز الملف", { type: "err" }); }
    btn.disabled = false;
    btn.innerHTML = "";
    btn.append(icon("copy"), document.createTextNode("نزّل ملف Excel"));
  });
  wrap.append(
    h("div", { class: "card set-card" },
      h("div", { class: "card-head" }, h("div", { class: "grow" }, h("h3", {}, "نسخة احتياطية"), h("div", { class: "sub" }, "الطلاب والحضور والفلوس في ملف واحد"))),
      h("div", { class: "set-row" },
        h("div", { class: "st" }, h("b", {}, "نزّل بياناتك"), h("span", {}, "ملف Excel فيه ٣ صفحات: الطلاب، الحضور، الفلوس")),
        btn
      )
    )
  );

  return wrap;
}

/* ==================== النسخة الاحتياطية ==================== */
const esc = (v) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const cell = (v, num = false) => `<Cell><Data ss:Type="${num ? "Number" : "String"}">${num ? Number(v) || 0 : esc(v)}</Data></Cell>`;
const sheetXml = (name, head, rows) =>
  `<Worksheet ss:Name="${esc(name)}"><Table>` +
  `<Row>${head.map((x) => cell(x)).join("")}</Row>` +
  rows.map((r) => `<Row>${r.map((v, i) => cell(v, typeof v === "number")).join("")}</Row>`).join("") +
  `</Table></Worksheet>`;

async function downloadBackup() {
  const groups = await store.listGroups();
  const studentRows = [];
  const attRows = [];
  const moneyRows = [];
  for (const g of groups) {
    const students = await store.listStudents(g.id);
    let sessions = [];
    try { sessions = await store.listSessions(g.id, 200); } catch (e) { sessions = []; }
    students.forEach((s) => {
      studentRows.push([g.name, s.code || "", s.name || "", s.parentPhone || "", s.parentPhone2 || "",
        s.gender === "female" ? "بنت" : s.gender === "male" ? "ولد" : "", s.residence || "", s.cardId ? "متسجل" : "", s.notes || ""]);
    });
    sessions.forEach((ses) => {
      students.forEach((s) => {
        const pr = ses.present && ses.present[s.id];
        const ex = ses.excused && ses.excused[s.id];
        attRows.push([g.name, ses.date || "", s.name || "", pr ? (pr.late ? "متأخر" : "حاضر") : ex ? "مستأذن" : "غايب", pr && pr.at ? fmtTime(pr.at) : ""]);
      });
    });
    const months = new Set();
    students.forEach((s) => Object.keys(s.payments || {}).forEach((m) => months.add(m)));
    [...months].sort().forEach((m) => {
      students.forEach((s) => {
        const pay = (s.payments || {})[m];
        if (pay) moneyRows.push([g.name, m, s.name || "", pay.paid ? "دفع" : "متدفعش", Number(pay.amount || g.fee || 0)]);
      });
    });
  }
  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n<?mso-application progid="Excel.Sheet"?>\n` +
    `<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">` +
    sheetXml("الطلاب", ["المجموعة", "الكود", "الاسم", "رقم ولي الأمر", "رقم تاني", "النوع", "الإقامة", "الكارت", "ملاحظات"], studentRows) +
    sheetXml("الحضور", ["المجموعة", "التاريخ", "الطالب", "الحالة", "الوقت"], attRows) +
    sheetXml("الفلوس", ["المجموعة", "الشهر", "الطالب", "الحالة", "المبلغ"], moneyRows) +
    `</Workbook>`;
  downloadFile(`rasd-${dayKey()}.xls`, xml, "application/vnd.ms-excel");
}
