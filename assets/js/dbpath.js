/* ============================================================
   مسارات Firestore — مكان واحد بيبني كل مسار
   لو أي جزء من المسار كان ناقص (undefined)، الـ SDK بيرمي رسالة
   غريبة: "Cannot read properties of undefined (reading 'indexOf')"
   بدل ما يقول إيه اللي ناقص. هنا بنمنع إن ده يحصل من الأصل،
   وبنقول بالعربي إيه اللي محتاجينه.
   ============================================================ */

export class MissingValueError extends Error {
  constructor(what) {
    super(`محتاج ${what}`);
    this.name = "MissingValueError";
    this.code = "missing";
    this.field = what;
  }
}

/* بيرجع القيمة كنص نضيف، أو يرمي خطأ بالعربي بيقول إيه الناقص */
export function need(value, what) {
  if (value === undefined || value === null || String(value).trim() === "") {
    throw new MissingValueError(what);
  }
  return String(value).trim();
}

export const userPath = (uid) => ["users", need(uid, "الحساب")];
export const groupsPath = (uid) => [...userPath(uid), "groups"];
export const groupPath = (uid, gid) => [...groupsPath(uid), need(gid, "المجموعة")];
export const groupSubPath = (uid, gid, sub) => [...groupPath(uid, gid), need(sub, "القسم")];
export const cardPath = (uid, cid) => [...userPath(uid), "cards", need(cid, "الكارت")];
export const metaPath = (uid, docId) => [...userPath(uid), "meta", need(docId, "الإعداد")];
