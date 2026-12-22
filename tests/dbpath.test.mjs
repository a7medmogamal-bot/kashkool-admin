/* تشغيل: node tests/dbpath.test.mjs

   اختبار مسارات Firestore: بيثبت إن مكانش ممكن توصل قيمة ناقصة للـ SDK،
   وإن الخطأ بقى بالعربي وبيقول إيه الناقص. */
import assert from "node:assert/strict";
import {
  need, MissingValueError,
  userPath, groupsPath, groupPath, groupSubPath, cardPath, metaPath,
} from "../assets/js/dbpath.js";

/* نفس اللي firebase-firestore 10.12.2 بيعمله في ResourcePath.fromString:
   بيلف على الأجزاء وبينادي indexOf على كل جزء */
function sdkPath(...segments) {
  const out = [];
  for (const s of segments) {
    if (s.indexOf("//") >= 0) throw new Error("Invalid segment");
    out.push(...s.split("/").filter((x) => x.length > 0));
  }
  return out.join("/");
}

let pass = 0;
const ok = (name, fn) => { fn(); pass++; console.log("ok -", name); };

/* 1. السبب الأصلي: مجموعة من غير معرّف كانت بتوصل undefined للـ SDK */
ok("الأصل: undefined في المسار بيرمي indexOf", () => {
  assert.throws(() => sdkPath("users", "UID", "groups", undefined), (e) => {
    assert.match(e.message, /Cannot read properties of undefined \(reading 'indexOf'\)/);
    return true;
  });
});

/* 2. دالة need بترفض الناقص بالعربي */
ok("need بيرفض undefined/null/فراغ بالعربي", () => {
  for (const bad of [undefined, null, "", "   "]) {
    assert.throws(() => need(bad, "المجموعة"), (e) => {
      assert.ok(e instanceof MissingValueError);
      assert.equal(e.code, "missing");
      assert.equal(e.field, "المجموعة");
      assert.match(e.message, /محتاج المجموعة/);
      return true;
    });
  }
});

ok("need بياخد القيمة النضيفة", () => {
  assert.equal(need("  uid-1  ", "الحساب"), "uid-1");
  assert.equal(need(123, "الكارت"), "123");
});

/* 3. كل باني مسار: يا إما مسار سليم، يا إما خطأ عربي. مفيش undefined */
const cases = [
  ["userPath", (v) => userPath(v), 2],
  ["groupsPath", (v) => groupsPath(v), 3],
  ["groupPath", (v) => groupPath("UID", v), 4],
  ["groupSubPath students", (v) => groupSubPath("UID", v, "students"), 5],
  ["cardPath", (v) => cardPath("UID", v), 4],
  ["metaPath", (v) => metaPath("UID", v), 4],
];
for (const [name, build, len] of cases) {
  ok(`${name}: الفاضي بيرمي MissingValueError`, () => {
    assert.throws(() => build(undefined), MissingValueError);
    assert.throws(() => build(""), MissingValueError);
    assert.throws(() => build(null), MissingValueError);
  });
  ok(`${name}: القيمة السليمة بتدي مسار صح`, () => {
    const segs = build("X1");
    assert.equal(segs.length, len);
    assert.ok(segs.every((s) => typeof s === "string" && s.length > 0));
    assert.equal(sdkPath(...segs), segs.join("/"));
  });
}

/* 4. سيناريو Bo بالحرف: حساب جديد، مفيش ولا مجموعة ولا إعدادات */
ok("مجموعة جديدة على حساب جديد: مسار سليم من غير أي undefined", () => {
  const uid = "brand-new-uid";
  const gid = "autoDocId123";
  const addPath = sdkPath(...groupsPath(uid));            // addDoc(collection(...))
  const listPath = sdkPath(...groupsPath(uid));           // listGroups
  const studentsPath = sdkPath(...groupSubPath(uid, gid, "students"));
  const cardPathOk = sdkPath(...cardPath(uid, "A1B2C3D4"));
  const metaPathOk = sdkPath(...metaPath(uid, "settings"));
  assert.equal(addPath, "users/brand-new-uid/groups");
  assert.equal(listPath, "users/brand-new-uid/groups");
  assert.equal(studentsPath, "users/brand-new-uid/groups/autoDocId123/students");
  assert.equal(cardPathOk, "users/brand-new-uid/cards/A1B2C3D4");
  assert.equal(metaPathOk, "users/brand-new-uid/meta/settings");
  // ومفيش جزء ناقص خالص
  for (const p of [addPath, listPath, studentsPath, cardPathOk, metaPathOk]) {
    assert.ok(!p.includes("undefined") && !p.includes("null"));
  }
});

ok("مستخدم مش داخل: خطأ عربي بدل انهيار", () => {
  assert.throws(() => groupsPath(null), (e) => e.code === "missing" && e.field === "الحساب");
});

console.log(`\n${pass} اختبار عدّى`);
