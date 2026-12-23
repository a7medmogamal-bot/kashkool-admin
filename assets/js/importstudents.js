/* ============================================================
   استيراد طلاب من نص ملصوق أو ملف
   خطوتين: تلصق/تختار ملف → تشوف بالظبط مين هيتضاف ومين هيتساب وليه
   → توافق. مفيش أي حاجة بتتحفظ قبل الموافقة، ولو حصلت مشكلة مفيش ولا طالب بيتحفظ.
   ============================================================ */
import { h, icon, toast, sheet, dropdown, downloadFile } from "./ui.js";
import { store, saveErrorInfo } from "./store.js";
import { S, refresh } from "./state.js";
import { planImport, parseTable, toCsv, templateRows, decodeText, MAX_ROWS } from "./importparse.js";
import { readXlsx } from "./xlsxread.js";

const startCodeFrom = (students) => {
  let max = 0;
  for (const s of students || []) {
    const n = parseInt(String(s.code || "").replace(/\D+/g, ""), 10);
    if (!Number.isNaN(n) && n > max) max = n;
  }
  return max ? max + 1 : 1;
};

export function importSheet(groupId = "") {
  const groups = S.groups || [];
  if (!groups.length) {
    toast("اعمل مجموعة الأول", { type: "warn", sub: "الاستيراد بيضيف الطلاب جوه مجموعة" });
    return null;
  }

  let gid = groups.some((g) => g.id === groupId) ? groupId : groups[0].id;
  let table = null;
  let plan = null;
  let existing = [];
  let busy = false;

  const body = h("div", {});
  const s = sheet(body, { title: "استيراد طلاب", sub: "الصق الأسماء أو ارفع ملف — وتشوف كل حاجة قبل ما تتحفظ", size: "lg" });

  /* ---------- تحميل الطلاب الموجودين (عشان الأكواد المكررة) ---------- */
  const ready = store.listAllStudents()
    .then((all) => { existing = all || []; })
    .catch(() => { existing = []; });

  /* ---------- الخطوة الأولى ---------- */
  function inputView() {
    const area = h("textarea", {
      class: "textarea", rows: "7", spellcheck: "false",
      placeholder: "مثال (من إكسل، أو بخط يدك):\nأحمد محمد سيد\t1001\t01012345678\nمريم أشرف كامل\t1002\t01123456789",
    });

    const groupDd = dropdown({
      options: groups.map((g) => ({ value: g.id, label: g.name, sub: `${g.studentCount || 0} طالب` })),
      value: gid,
      label: "المجموعة",
      onChange: (v) => { gid = v; },
    });

    const fileEl = h("input", { type: "file", accept: ".csv,.txt,.tsv,.xlsx,.xls", style: { display: "none" } });
    fileEl.addEventListener("change", async () => {
      const f = fileEl.files && fileEl.files[0];
      fileEl.value = "";
      if (!f) return;
      const name = String(f.name || "").toLowerCase();
      if (name.endsWith(".xls")) {
        toast("الملف ده إكسل قديم", { type: "warn", sub: "افتحه في إكسل ← ملف ← حفظ باسم ← CSV، وبعدين ارفعه تاني", ms: 9000 });
        return;
      }
      try {
        if (name.endsWith(".xlsx")) table = await readXlsx(await f.arrayBuffer());
        else table = parseTable(decodeText(await f.arrayBuffer()));
      } catch (e) {
        console.error(e);
        toast("مقدرتش أقرا الملف", { type: "err", sub: "جرّب تحفظه CSV من إكسل وترفعه تاني" });
        return;
      }
      build();
    });

    const fromText = async () => {
      const text = area.value;
      if (!text.trim()) { toast("الصق الأسماء الأول", { type: "warn" }); return; }
      table = parseTable(text);
      build();
    };

    return h("div", {},
      groupDd.el,
      h("div", { class: "mt14" },
        h("div", { class: "field-label" }, "الصق الأسماء"),
        area,
        h("p", { class: "tiny muted mt6" }, "كل سطر طالب. الترتيب: الاسم، الكود، رقم ولي الأمر، وبعدها أي حاجة تحبها. ولو عندك عنوانين في أول سطر، هيعرفهم لوحده.")
      ),
      h("div", { class: "row gap8 wrap mt14" },
        h("button", { class: "btn btn-primary", type: "button", on: { click: fromText } }, icon("check"), "شوف اللي هيتضاف"),
        h("button", { class: "btn btn-soft", type: "button", on: { click: () => fileEl.click() } }, icon("card"), "أو ارفع ملف"),
        h("button", { class: "btn btn-ghost", type: "button", on: { click: () => downloadFile("قالب-طلاب.csv", "\uFEFF" + toCsv(templateRows()), "text/csv;charset=utf-8") } }, icon("copy"), "نزّل القالب")
      ),
      fileEl,
      h("p", { class: "tiny muted mt14" }, "مفيش أي طالب بيتحفظ قبل ما تشوف اللي هيتضاف وتوافق. ولو حصلت مشكلة وقت الحفظ، مفيش ولا طالب بيتحفظ.")
    );
  }

  /* ---------- بناء الخطة ---------- */
  async function build() {
    await ready;
    plan = planImport(table, { existing, startCode: startCodeFrom(existing) });
    if (!plan.rows.length && !plan.skipped.length) {
      toast("مفيش صفوف في الملف", { type: "warn" });
      plan = null;
      return;
    }
    show();
  }

  /* ---------- الخطوة التانية: المعاينة ---------- */
  function previewView() {
    const groupName = (groups.find((g) => g.id === gid) || {}).name || "";
    const wrap = h("div", {});

    wrap.append(h("div", { class: "card card-pad", style: { background: "var(--brand-soft)", borderColor: "#bfe0d7" } },
      h("b", { style: { fontSize: "16px" } }, plan.total ? `هيتضاف ${plan.total} طالب لمجموعة ${groupName}` : "مفيش حد هيتضاف"),
      plan.skipped.length
        ? h("p", { class: "small mt6" }, `${plan.skipped.length} صف هيتساب — التفاصيل تحت`)
        : h("p", { class: "small mt6" }, "كل الصفوف سليمة"),
      plan.tooMany
        ? h("p", { class: "small mt6", style: { color: "#8c2f25", fontWeight: "700" } }, `الملف كبير — الحد ${MAX_ROWS} طالب في المرة. قسّمه على مرتين.`)
        : null
    ));

    if (plan.rows.length) {
      const list = h("div", { class: "card mt14" });
      list.append(h("div", { class: "card-head" }, h("div", { class: "grow" }, h("h3", {}, "هيتضافوا"), h("div", { class: "sub" }, `${plan.rows.length} طالب`))));
      const box = h("div", { class: "list" });
      plan.rows.forEach((r) => box.append(h("div", { class: "list-row" },
        h("div", { class: "grow" },
          h("b", {}, r.name),
          h("div", { class: "meta" }, `كود ${r.code}`, r.parentPhone ? h("span", { dir: "ltr" }, r.parentPhone) : "مفيش رقم")
        ),
        r.warn ? h("span", { class: "badge badge-warn" }, "تنبيه") : h("span", { class: "badge badge-ok" }, icon("check"))
      )));
      list.append(box);
      const warned = plan.rows.filter((r) => r.warn);
      if (warned.length) {
        list.append(h("div", { class: "card-pad" },
          h("div", { class: "field-label" }, "تنبيهات"),
          ...warned.slice(0, 10).map((r) => h("div", { class: "tiny muted mt6" }, `${r.name}: ${r.warn}`)),
          warned.length > 10 ? h("div", { class: "tiny muted mt6" }, `و ${warned.length - 10} كمان`) : null
        ));
      }
      wrap.append(list);
    }

    if (plan.skipped.length) {
      const list = h("div", { class: "card mt14" });
      list.append(h("div", { class: "card-head" }, h("div", { class: "grow" }, h("h3", {}, "هيتسابوا"), h("div", { class: "sub" }, `${plan.skipped.length} صف`))));
      const box = h("div", { class: "list" });
      plan.skipped.slice(0, 25).forEach((k) => box.append(h("div", { class: "list-row" },
        h("div", { class: "grow" },
          h("b", {}, k.reason),
          h("div", { class: "meta" }, `صف ${k.line}`, k.raw ? k.raw.slice(0, 60) : "")
        )
      )));
      list.append(box);
      if (plan.skipped.length > 25) list.append(h("div", { class: "card-pad tiny muted" }, `و ${plan.skipped.length - 25} صف كمان`));
      wrap.append(list);
    }

    const saveBtn = h("button", {
      class: "btn btn-primary grow", type: "button", disabled: plan.total === 0 || plan.tooMany ? "disabled" : null,
    }, icon("check"), plan.total ? `استورد ${plan.total} طالب` : "مفيش حاجة تتحفظ");

    saveBtn.addEventListener("click", async () => {
      if (busy || !plan.total || plan.tooMany) return;
      busy = true;
      saveBtn.disabled = true;
      saveBtn.innerHTML = "";
      saveBtn.append(icon("clock"), document.createTextNode("بيتحفظوا…"));
      try {
        const made = await store.createStudents(gid, plan.rows);
        s.close();
        S.groups = await store.listGroups().catch(() => S.groups);
        refresh();
        toast(`اتضاف ${made.length} طالب`, { sub: groupName, ms: 3000 });
      } catch (e) {
        busy = false;
        saveBtn.disabled = false;
        saveBtn.innerHTML = "";
        saveBtn.append(icon("check"), document.createTextNode(`استورد ${plan.total} طالب`));
        const info = saveErrorInfo(e);
        toast(info.title, { type: "err", sub: info.sub, ms: 8000 });
      }
    });

    wrap.append(h("div", { class: "row gap8 mt14" },
      saveBtn,
      h("button", { class: "btn btn-ghost", type: "button", on: { click: () => { plan = null; show(); } } }, "رجوع")
    ));
    return wrap;
  }

  function show() {
    body.innerHTML = "";
    body.append(plan ? previewView() : inputView());
  }

  show();
  return s;
}
