/* ============================================================
   استيراد الطلاب — المنطق بس، من غير شاشة
   بيتاخد نص (ملصوق أو من ملف) ويطلع خطة: مين هيتضاف، ومين هيتساب وليه.
   ============================================================ */
import { toLatinDigits } from "./arabic.js";

export const MAX_ROWS = 400;

/* ---------- تفكيك النص لجدول ---------- */
function pickSeparator(line) {
  const counts = [["\t", 0], [",", 0], [";", 0], ["،", 0]];
  for (const ch of line) for (const c of counts) if (ch === c[0]) c[1]++;
  counts.sort((a, b) => b[1] - a[1]);
  return counts[0][1] > 0 ? counts[0][0] : "\t";
}

function splitLine(line, sep) {
  const out = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; }
        else quoted = false;
      } else cur += ch;
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === sep) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

/* ملفات إكسل العربية بتطلع أحيانًا بترميز قديم (ويندوز-1256) */
export function decodeText(buffer) {
  const u8 = new Uint8Array(buffer);
  const utf8 = new TextDecoder("utf-8").decode(u8);
  if (!utf8.includes("\uFFFD")) return utf8;
  try {
    const win = new TextDecoder("windows-1256").decode(u8);
    if (win && !win.includes("\uFFFD")) return win;
  } catch (e) {}
  return utf8;
}

export function parseTable(text) {
  const clean = String(text || "").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const lines = clean.split("\n");
  const first = lines.find((l) => l.trim());
  if (!first) return [];
  const sep = pickSeparator(first);
  const rows = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    const cells = splitLine(line, sep).map((c) => c.trim());
    while (cells.length && cells[cells.length - 1] === "") cells.pop();
    if (cells.length) rows.push(cells);
  }
  return rows;
}

/* ---------- الأعمدة ---------- */
const HEADERS = [
  ["phone2", ["رقم تاني", "رقم آخر", "تليفون تاني", "موبايل تاني", "phone2", "phone 2"]],
  ["phone", ["رقم ولي الأمر", "رقم ولي الامر", "ولي الأمر", "التليفون", "تليفون", "الموبايل", "موبايل", "رقم", "phone", "mobile", "tel"]],
  ["code", ["الكود", "كود", "كود الطالب", "code", "id"]],
  ["name", ["الاسم", "اسم", "اسم الطالب", "الطالب", "name", "student"]],
  ["notes", ["ملاحظات", "ملاحظة", "notes", "note"]],
  ["residence", ["الإقامة", "الاقامة", "المكان", "العنوان", "residence", "address"]],
  ["gender", ["النوع", "الجنس", "gender", "sex"]],
];

const norm = (s) => String(s || "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/\s+/g, " ").trim().toLowerCase();

export function mapHeader(row) {
  const map = {};
  (row || []).forEach((cell, i) => {
    const n = norm(cell);
    if (!n) return;
    for (const [key, words] of HEADERS) {
      if (map[key] !== undefined) continue;
      if (words.some((w) => n === norm(w))) { map[key] = i; break; }
    }
  });
  return map;
}

const hasNameHeader = (map) => map.name !== undefined;

/* ---------- الأرقام ---------- */
export function normalizePhone(raw) {
  const d = toLatinDigits(raw).replace(/\D+/g, "");
  if (!d) return { empty: true };
  let p = d;
  if (p.startsWith("0020")) p = p.slice(4);
  else if (p.startsWith("20") && p.length >= 12) p = p.slice(2);
  if (p.length === 10 && p.startsWith("1")) p = "0" + p;
  if (/^0\d{8,10}$/.test(p)) return { value: p };
  return { invalid: true };
}

/* ---------- الخطة ---------- */
export function planImport(table, opts = {}) {
  const existing = opts.existing || [];          // [{ code, name }]
  const startCode = Number(opts.startCode) || 0; // أول كود لوحده
  const rows = Array.isArray(table) ? table : [];

  const existingCodes = new Map();
  for (const s of existing) {
    const c = String(s.code || "").trim();
    if (c) existingCodes.set(c, s.name || "");
  }

  let header = false;
  let map = {};
  let start = 0;
  const firstMap = mapHeader(rows[0] || []);
  if (hasNameHeader(firstMap)) { header = true; map = firstMap; start = 1; }
  else map = { name: 0, code: 1, phone: 2, notes: 3 };

  const cell = (row, key) => (map[key] === undefined ? "" : String(row[map[key]] ?? "").trim());

  // الأكواد المكتوبة في الملف: الأكواد اللي بتتعمل لوحدها بتتجنبها
  const explicit = new Set();
  for (let i = start; i < rows.length; i++) {
    const c = cell(rows[i] || [], "code");
    if (c) explicit.add(c);
  }

  const used = new Set();
  let auto = startCode > 0 ? startCode : 1;
  const nextAuto = () => {
    while (existingCodes.has(String(auto)) || explicit.has(String(auto)) || used.has(String(auto))) auto++;
    const v = String(auto);
    used.add(v);
    return v;
  };

  const plan = [];
  const skipped = [];

  for (let i = start; i < rows.length; i++) {
    const row = rows[i] || [];
    const line = i + 1;
    if (!row.some((c) => String(c || "").trim())) continue;

    const name = cell(row, "name");
    if (!name) { skipped.push({ line, raw: row.join(" · "), reason: "مفيش اسم" }); continue; }

    let code = cell(row, "code");
    let codeWarn = "";
    if (!code) {
      code = nextAuto();
      codeWarn = `الكود اتعمله لوحده: ${code}`;
    } else {
      if (used.has(code)) {
        skipped.push({ line, raw: row.join(" · "), reason: `الكود ${code} مكرر في الملف` });
        continue;
      }
      if (existingCodes.has(code)) {
        const owner = existingCodes.get(code);
        skipped.push({ line, raw: row.join(" · "), reason: owner ? `الكود ${code} مستخدم عند ${owner}` : `الكود ${code} مستخدم قبل كده` });
        continue;
      }
      used.add(code);
      const n = Number(code);
      if (!Number.isNaN(n) && n >= auto) auto = n + 1;
    }

    const phoneRaw = cell(row, "phone");
    const ph = normalizePhone(phoneRaw);
    if (ph.invalid) { skipped.push({ line, raw: row.join(" · "), reason: `الرقم مش مظبوط: ${phoneRaw}` }); continue; }

    const ph2 = normalizePhone(cell(row, "phone2"));
    const warns = [];
    if (codeWarn) warns.push(codeWarn);
    if (ph.empty) warns.push("مفيش رقم ولي الأمر");

    const genderRaw = norm(cell(row, "gender"));
    const gender = /^(بنت|انثي|أنثى|female|f)$/.test(genderRaw) ? "female"
      : /^(ولد|ذكر|male|m)$/.test(genderRaw) ? "male" : "";

    plan.push({
      line,
      name,
      code,
      parentPhone: ph.empty ? "" : ph.value,
      parentPhone2: ph2.value || "",
      gender,
      residence: cell(row, "residence"),
      notes: cell(row, "notes"),
      warn: warns.join(" · "),
    });
  }

  return {
    header,
    rows: plan,
    skipped,
    total: plan.length,
    tooMany: plan.length > MAX_ROWS,
    columns: map,
  };
}

/* ---------- قالب فاضي ---------- */
export function templateRows() {
  return [
    ["الاسم", "الكود", "رقم ولي الأمر", "ملاحظات"],
    ["أحمد محمد سيد", "1001", "01012345678", "سموحة"],
    ["مريم أشرف كامل", "1002", "01123456789", ""],
  ];
}

export function toCsv(rows) {
  return rows.map((r) => r.map((c) => {
    const s = String(c ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(",")).join("\r\n");
}
