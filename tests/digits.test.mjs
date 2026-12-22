/* تشغيل: node tests/digits.test.mjs
   الأرقام العربي والفارسي لازم تتحول لاتيني، فاللي بيتحفظ في القاعدة يبقى لاتيني. */
import assert from "node:assert/strict";
import { toLatinDigits, digits } from "../assets/js/arabic.js";

let pass = 0;
const ok = (name, fn) => { fn(); pass++; console.log("ok -", name); };

ok("الشهرية ١٣٤٣ بتتحول 1343", () => {
  assert.equal(toLatinDigits("١٣٤٣"), "1343");
  assert.equal(Number(toLatinDigits("١٣٤٣")), 1343);
});

ok("كود الطالب بالأرقام العربية", () => {
  assert.equal(toLatinDigits("١٠٤٢"), "1042");
});

ok("رقم ولي الأمر بالأرقام العربية", () => {
  assert.equal(toLatinDigits("٠١٠١٢٣٤٥٦٧٨"), "01012345678");
  assert.equal(digits("٠١٠١٢٣٤٥٦٧٨"), "01012345678");
});

ok("أرقام فارسية (۰-۹) كمان", () => {
  assert.equal(toLatinDigits("۱۰۰۱"), "1001");
});

ok("مخلوط عربي ولاتيني", () => {
  assert.equal(toLatinDigits("كود ١٠٤٢-A"), "كود 1042-A");
  assert.equal(toLatinDigits("١٢٣abc٤٥٦"), "123abc456");
});

ok("الفاصلة العشرية والآلاف العربية", () => {
  assert.equal(toLatinDigits("١٣٤٣٫٥"), "1343.5");
  assert.equal(toLatinDigits("١٬٣٤٣"), "1343");
  assert.equal(Number(toLatinDigits("١٣٤٣٫٥")), 1343.5);
});

ok("الفاضي والنص العادي زي ما هما", () => {
  assert.equal(toLatinDigits(null), "");
  assert.equal(toLatinDigits(undefined), "");
  assert.equal(toLatinDigits(""), "");
  assert.equal(toLatinDigits("1343"), "1343");
  assert.equal(toLatinDigits("أحمد"), "أحمد");
});

ok("الدرجة من ٢٠", () => {
  assert.equal(Number(toLatinDigits("١٧")), 17);
});

console.log(`\n${pass} اختبار عدّى`);
