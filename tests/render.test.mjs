/* تشغيل: node tests/render.test.mjs
   بيفتح الشاشات الجديدة على بيانات تجريبية في دوم مزيف، ويتأكد إنها بترسم
   من غير أي خطأ وإن الأرقام والزرار شغالة. */
import assert from "node:assert/strict";
import { install, allText, findAll } from "./_dom.mjs";

install();

const { viewMoney } = await import("../assets/js/money.js");
const { importSheet } = await import("../assets/js/importstudents.js");
const { store } = await import("../assets/js/store.js");
const { S } = await import("../assets/js/state.js");

let pass = 0;
const ok = async (name, fn) => { await fn(); pass++; console.log("ok -", name); };

/* نبدأ من النسخة التجريبية عشان مفيش نت ولا حساب */
await store.init();
await store.signIn();
S.profile = await store.getProfile();
S.settings = await store.getSettings();
S.groups = await store.listGroups();

await ok("شاشة الفلوس بترسم من غير خطأ", async () => {
  const view = await viewMoney();
  const txt = allText(view);
  assert.match(txt, /فلوس/);
  assert.match(txt, /اتحصّل/);
  assert.match(txt, /الباقي/);
  assert.match(txt, /اللي لسه ما دفعوش/);
  assert.match(txt, /أولى ثانوي/);
});

await ok("شاشة الفلوس بتعرض متأخرين بأرقامهم", async () => {
  const view = await viewMoney();
  const txt = allText(view);
  const students = await store.listAllStudents();
  const unpaid = students.filter((s) => !(s.payments && s.payments["2026-12"] && s.payments["2026-12"].paid));
  if (unpaid.length) assert.ok(txt.includes(unpaid[0].name), "اسم أول متأخر لازم يبان");
});

await ok("زرار «دفع» بيسجل الدفع فعلاً", async () => {
  const view = await viewMoney();
  const buttons = findAll(view, (n) => n.tagName === "BUTTON" && n.classList && n.classList.contains("pay-pill"));
  assert.ok(buttons.length > 0, "لازم يبقى فيه زرار دفع");
  const before = buttons.length;
  await buttons[0].fire("click");
  const view2 = await viewMoney();
  const after = findAll(view2, (n) => n.tagName === "BUTTON" && n.classList && n.classList.contains("pay-pill")).length;
  assert.ok(after < before, `المتأخرين قلوا: ${before} → ${after}`);
});

await ok("زرار واتساب بيطلع رسالة فيها الاسم والمبلغ", async () => {
  const view = await viewMoney();
  const links = findAll(view, (n) => n.tagName === "A" && typeof n.getAttribute("href") === "string" && n.getAttribute("href").includes("wa.me"));
  assert.ok(links.length > 0, "لازم يبقى فيه زرار واتساب");
  const href = decodeURIComponent(links[0].getAttribute("href"));
  assert.match(href, /wa\.me\/20/);
  assert.match(href, /فاتورة شهر/);
});

await ok("شيت الاستيراد بيفتح ويوري المعاينة", async () => {
  const group = S.groups[0];
  const s = importSheet(group.id);
  assert.ok(s, "الشيت لازم يفتح");
  const area = findAll(s.body, (n) => n.tagName === "TEXTAREA")[0];
  assert.ok(area, "لازم يبقى فيه خانة لصق");
  area.value = "طالب مستورد\t9001\t01012345678\nطالب تاني\t9002\t01123456789";
  const btn = findAll(s.body, (n) => n.tagName === "BUTTON").find((b) => b.textContent.includes("شوف اللي هيتضاف"));
  assert.ok(btn, "لازم يبقى فيه زرار معاينة");
  await btn.fire("click");
  await new Promise((r) => setTimeout(r, 30));
  const txt = allText(s.body);
  assert.match(txt, /هيتضاف 2 طالب/);
  assert.match(txt, /طالب مستورد/);
  assert.match(txt, /9001/);
});

await ok("الاستيراد بيحفظ الطلاب فعلًا", async () => {
  const group = S.groups[0];
  const before = (await store.listStudents(group.id)).length;
  const s = importSheet(group.id);
  const area = findAll(s.body, (n) => n.tagName === "TEXTAREA")[0];
  area.value = "طالب جديد بالاستيراد\t9100\t01011112222";
  findAll(s.body, (n) => n.tagName === "BUTTON").find((b) => b.textContent.includes("شوف اللي هيتضاف")).fire("click");
  await new Promise((r) => setTimeout(r, 30));
  const save = findAll(s.body, (n) => n.tagName === "BUTTON").find((b) => b.textContent.includes("استورد"));
  assert.ok(save, "لازم يبقى فيه زرار استيراد");
  await save.fire("click");
  await new Promise((r) => setTimeout(r, 40));
  const after = await store.listStudents(group.id);
  assert.equal(after.length, before + 1);
  assert.ok(after.some((x) => x.name === "طالب جديد بالاستيراد" && x.code === "9100"));
});

await ok("صف ناقص بيتقال سببه قبل الحفظ", async () => {
  const s = importSheet(S.groups[0].id);
  const area = findAll(s.body, (n) => n.tagName === "TEXTAREA")[0];
  area.value = "\t9200\t01012345678\nطالب سليم\t9201\t01011112222";
  findAll(s.body, (n) => n.tagName === "BUTTON").find((b) => b.textContent.includes("شوف اللي هيتضاف")).fire("click");
  await new Promise((r) => setTimeout(r, 30));
  const txt = allText(s.body);
  assert.match(txt, /مفيش اسم/);
  assert.match(txt, /هيتضاف 1 طالب/);
});

console.log(`\n${pass} اختبار عدّى`);
