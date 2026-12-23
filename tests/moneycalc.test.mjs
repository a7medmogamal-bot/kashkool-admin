/* تشغيل: node tests/moneycalc.test.mjs */
import assert from "node:assert/strict";
import { summarize, paidAmount, isPaid, monthShift } from "../assets/js/moneycalc.js";

let pass = 0;
const ok = (name, fn) => { fn(); pass++; console.log("ok -", name); };

const month = "2026-12";
const groups = [
  { id: "g1", name: "أولى ثانوي", fee: 250 },
  { id: "g2", name: "تانية ثانوي", fee: 300 },
  { id: "g3", name: "مراجعة", fee: 0 },
];
const students = [
  { id: "s1", groupId: "g1", name: "أحمد", payments: { [month]: { paid: true, amount: 250 } } },
  { id: "s2", groupId: "g1", name: "مريم", payments: {} },
  { id: "s3", groupId: "g1", name: "يوسف", payments: { [month]: { paid: false } } },
  { id: "s4", groupId: "g2", name: "سارة", payments: { [month]: { paid: true, amount: 300 } } },
  { id: "s5", groupId: "g2", name: "كريم", payments: { "2026-11": { paid: true, amount: 300 } } },
  { id: "s6", groupId: "g3", name: "نور", payments: {} },
];

ok("اللي دفع واللي لسه", () => {
  assert.equal(isPaid(students[0], month), true);
  assert.equal(isPaid(students[1], month), false);
  assert.equal(isPaid(students[4], month), false, "دفع شهر تاني مش الشهر ده");
});

ok("المبلغ المدفوع", () => {
  assert.equal(paidAmount(students[0], month, 250), 250);
  assert.equal(paidAmount(students[1], month, 250), 0);
});

ok("دفع من غير مبلغ: بيتحسب بمبلغ المجموعة", () => {
  const st = { id: "s9", groupId: "g1", name: "حد", payments: { [month]: { paid: true, amount: 0 } } };
  assert.equal(paidAmount(st, month, 250), 250);
  assert.equal(paidAmount(st, month, 0), 0);
});

ok("الملخص الكلي", () => {
  const m = summarize(groups, students, month);
  assert.equal(m.totals.students, 6);
  assert.equal(m.totals.paid, 2);
  assert.equal(m.totals.unpaid, 4);
  assert.equal(m.totals.expected, 250 * 3 + 300 * 2);
  assert.equal(m.totals.collected, 550);
  assert.equal(m.totals.remaining, 250 * 3 + 300 * 2 - 550);
});

ok("كل مجموعة لوحدها", () => {
  const m = summarize(groups, students, month);
  const g1 = m.perGroup.find((g) => g.id === "g1");
  assert.equal(g1.total, 3);
  assert.equal(g1.paid, 1);
  assert.equal(g1.expected, 750);
  assert.equal(g1.collected, 250);
  assert.equal(g1.remaining, 500);
});

ok("قائمة المتأخرين بأسماء المجموعات", () => {
  const m = summarize(groups, students, month);
  assert.equal(m.unpaid.length, 4);
  assert.equal(m.unpaid[0].group.name, "أولى ثانوي");
  assert.equal(m.unpaid[0].student.name, "مريم");
  assert.equal(m.unpaid[0].amount, 250);
  assert.ok(m.unpaid.some((u) => u.student.name === "نور" && u.amount === 0));
});

ok("مجموعة فاضية وفاضي كله", () => {
  const m = summarize(groups, [], month);
  assert.equal(m.totals.students, 0);
  assert.equal(m.totals.remaining, 0);
  assert.equal(m.unpaid.length, 0);
});

ok("طالب في مجموعة مش موجودة مايتحسبش", () => {
  const m = summarize(groups, [{ id: "x", groupId: "gone", name: "حد", payments: {} }], month);
  assert.equal(m.totals.students, 0);
});

ok("الشهر اللي فات واللي جاي", () => {
  assert.equal(monthShift("2026-12", 1), "2027-01");
  assert.equal(monthShift("2026-01", -1), "2025-12");
  assert.equal(monthShift("2026-12", -11), "2026-01");
});

console.log(`\n${pass} اختبار عدّى`);
