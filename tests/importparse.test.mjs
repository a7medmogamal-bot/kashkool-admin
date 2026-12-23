/* تشغيل: node tests/importparse.test.mjs */
import assert from "node:assert/strict";
import { parseTable, planImport, normalizePhone, toCsv, MAX_ROWS } from "../assets/js/importparse.js";

let pass = 0;
const ok = (name, fn) => { fn(); pass++; console.log("ok -", name); };

/* ---------- تفكيك النص ---------- */
ok("لصق من إكسل (تابات) من غير عنوانين", () => {
  const rows = parseTable("أحمد محمد\t1001\t01012345678\tسموحة\nمريم أشرف\t1002\t01123456789");
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0], ["أحمد محمد", "1001", "01012345678", "سموحة"]);
});

ok("CSV بفواصل وعلامات تنصيص", () => {
  const rows = parseTable('"محمد, أحمد",1001,01012345678\nسارة,1002,01123456789');
  assert.deepEqual(rows[0], ["محمد, أحمد", "1001", "01012345678"]);
});

ok("فاصلة منقوطة وأرقام عربية", () => {
  const rows = parseTable("يوسف;١٠٠٣;٠١٠١٢٣٤٥٦٧٨");
  assert.deepEqual(rows[0], ["يوسف", "١٠٠٣", "٠١٠١٢٣٤٥٦٧٨"]);
});

ok("سطور فاضية بتتشال", () => {
  assert.equal(parseTable("أحمد\t1001\n\n\nسارة\t1002\n").length, 2);
});

/* ---------- الأرقام ---------- */
ok("تليفون صحيح", () => assert.equal(normalizePhone("01012345678").value, "01012345678"));
ok("تليفون من غير الصفر (إكسل شاله)", () => assert.equal(normalizePhone("1012345678").value, "01012345678"));
ok("تليفون بعلامة دولية", () => assert.equal(normalizePhone("+20 101 234 5678").value, "01012345678"));
ok("تليفون بأرقام عربية", () => assert.equal(normalizePhone("٠١٠١٢٣٤٥٦٧٨").value, "01012345678"));
ok("تليفون أرضي", () => assert.equal(normalizePhone("034567890").value, "034567890"));
ok("تليفون غلط", () => assert.equal(normalizePhone("12345").invalid, true));
ok("تليفون فاضي", () => assert.equal(normalizePhone("").empty, true));

/* ---------- الخطة ---------- */
const existing = [{ code: "1001", name: "طالب قديم" }];

ok("لصق من غير عنوانين: الاسم والكود والتليفون", () => {
  const p = planImport(parseTable("أحمد محمد\t1002\t01012345678\nمريم أشرف\t1003\t01123456789"));
  assert.equal(p.header, false);
  assert.equal(p.total, 2);
  assert.equal(p.rows[0].name, "أحمد محمد");
  assert.equal(p.rows[0].code, "1002");
  assert.equal(p.rows[0].parentPhone, "01012345678");
  assert.equal(p.skipped.length, 0);
});

ok("عنوانين عربية بترتيب مختلف", () => {
  const p = planImport(parseTable("الكود,الاسم,الموبايل\n1002,أحمد محمد,01012345678"));
  assert.equal(p.header, true);
  assert.equal(p.rows[0].name, "أحمد محمد");
  assert.equal(p.rows[0].code, "1002");
  assert.equal(p.rows[0].parentPhone, "01012345678");
});

ok("صف من غير اسم بيتساب بسبب واضح", () => {
  const p = planImport(parseTable("\t1002\t01012345678"));
  assert.equal(p.total, 0);
  assert.match(p.skipped[0].reason, /مفيش اسم/);
});

ok("كود موجود عند طالب تاني: بيتساب وباسم صاحبه", () => {
  const p = planImport(parseTable("أحمد محمد\t1001\t01012345678"), { existing });
  assert.equal(p.total, 0);
  assert.match(p.skipped[0].reason, /مستخدم عند طالب قديم/);
});

ok("كود مكرر جوه نفس الملف", () => {
  const p = planImport(parseTable("أحمد\t1002\t01012345678\nسارة\t1002\t01123456789"));
  assert.equal(p.total, 1);
  assert.match(p.skipped[0].reason, /مكرر في الملف/);
});

ok("كود فاضي بيتعمل لوحده", () => {
  const p = planImport(parseTable("أحمد\t\t01012345678\nسارة\t\t01123456789"), { startCode: 1002 });
  assert.equal(p.total, 2);
  assert.equal(p.rows[0].code, "1002");
  assert.equal(p.rows[1].code, "1003");
  assert.match(p.rows[0].warn, /الكود اتعمله لوحده/);
});

ok("الكود اللي بيتعمله لوحده مايتصادمش مع كود مكتوب في الملف", () => {
  const p = planImport(parseTable("أحمد\t\t01012345678\nسارة\t1002\t01123456789"), { startCode: 1002 });
  assert.equal(p.rows[1].code, "1002");
  assert.equal(p.rows[0].code, "1003");
});

ok("رقم مش مظبوط: بيتساب بالرقم اللي مكتوب", () => {
  const p = planImport(parseTable("أحمد\t1002\t12345"));
  assert.equal(p.total, 0);
  assert.match(p.skipped[0].reason, /12345/);
});

ok("من غير رقم: بيتضاف مع تنبيه", () => {
  const p = planImport(parseTable("أحمد\t1002"));
  assert.equal(p.total, 1);
  assert.equal(p.rows[0].parentPhone, "");
  assert.match(p.rows[0].warn, /مفيش رقم/);
});

ok("النوع والمكان والملاحظات", () => {
  const p = planImport(parseTable("الاسم,الكود,رقم ولي الأمر,النوع,الإقامة,ملاحظات\nسارة,1005,01123456789,بنت,سموحة,متفوقة"));
  assert.equal(p.rows[0].gender, "female");
  assert.equal(p.rows[0].residence, "سموحة");
  assert.equal(p.rows[0].notes, "متفوقة");
});

ok("أكتر من الحد: بيقول قسّمها", () => {
  const lines = Array.from({ length: MAX_ROWS + 5 }, (_, i) => `طالب ${i}\t${2000 + i}\t01012345678`);
  const p = planImport(parseTable(lines.join("\n")));
  assert.equal(p.tooMany, true);
});

ok("قالب CSV بيتفتح في إكسل بترميز صح", () => {
  const csv = toCsv([["الاسم", "الكود"], ['محمد, أحمد', "1001"]]);
  assert.match(csv, /"محمد, أحمد"/);
});

console.log(`\n${pass} اختبار عدّى`);
