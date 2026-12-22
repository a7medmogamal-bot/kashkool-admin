/* ============================================================
   مطابقة الأسماء العربية — محرك التقييم
   ============================================================ */

const DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

export function normalize(input) {
  if (input === null || input === undefined) return "";
  let t = String(input).toLowerCase();
  t = t.replace(DIACRITICS, "");
  t = t
    .replace(/[أإآٱ]/g, "ا")
    .replace(/[ىي]/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ک/g, "ك")
    .replace(/ی/g, "ي")
    .replace(/گ/g, "ج");
  t = t.replace(/[^\p{L}\p{N}]+/gu, " ");
  return t.trim().replace(/\s+/g, " ");
}

export const tokens = (s) => normalize(s).split(" ").filter(Boolean);
/* الأرقام العربي (٠-٩) والفارسي (۰-۹) → أرقام لاتينية، والفاصلة العشرية والآلاف عربية */
const AR_DIGITS = /[\u0660-\u0669]/g;
const FA_DIGITS = /[\u06F0-\u06F9]/g;
export const toLatinDigits = (s) =>
  String(s === null || s === undefined ? "" : s)
    .replace(AR_DIGITS, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(FA_DIGITS, (d) => String(d.charCodeAt(0) - 0x06F0))
    .replace(/\u066B/g, ".")
    .replace(/\u066C/g, "");

export const digits = (s) => toLatinDigits(s).replace(/\D+/g, "");

export function lev(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = new Array(n + 1);
  let cur = new Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    cur[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    const tmp = prev; prev = cur; cur = tmp;
  }
  return prev[n];
}

export function ratio(a, b) {
  if (!a && !b) return 1;
  if (!a || !b) return 0;
  return 1 - lev(a, b) / Math.max(a.length, b.length);
}

function tokenScore(qt, nt) {
  if (qt === nt) return 1;
  if (nt.startsWith(qt)) return qt.length >= 2 ? 0.95 : 0.75;
  if (qt.length >= 3 && nt.includes(qt)) return 0.88;
  if (nt.length >= 3 && qt.includes(nt)) return 0.84;
  if (qt.length >= 2 && nt.length >= 2 && ratio(qt, nt) >= 0.7) return ratio(qt, nt) * 0.9;
  return 0;
}

export function nameScore(qNorm, name) {
  const qT = qNorm.split(" ").filter(Boolean);
  const nT = tokens(name);
  if (!qT.length || !nT.length) return 0;
  const nNorm = nT.join(" ");
  if (nNorm === qNorm) return 1;
  if (nNorm.startsWith(qNorm)) return 0.97;
  if (nNorm.includes(qNorm)) return 0.9;

  const used = new Set();
  let sum = 0;
  for (const qt of qT) {
    let best = 0, bi = -1;
    nT.forEach((nt, i) => {
      const s = tokenScore(qt, nt);
      if (s > best) { best = s; bi = i; }
    });
    sum += best;
    if (best > 0 && bi >= 0) used.add(bi);
  }
  const coverage = sum / qT.length;
  const extra = Math.max(0, nT.length - used.size);
  return Math.max(0, coverage - extra * 0.07);
}

/* درجة الطالب: الاسم + الكود + التليفون + المجموعة + اللي اتعلمناه من اختياراته */
export function scoreStudent(query, student, learned = 0) {
  const q = normalize(query);
  if (!q) return 0;
  const qDigits = digits(query);
  let score = nameScore(q, student.name || "") * 70;

  const code = normalize(student.code || "");
  if (code && q.length >= 2) {
    if (code === q) score += 45;
    else if (code.startsWith(q)) score += 30;
    else if (q.length >= 3 && code.includes(q)) score += 18;
  }

  if (qDigits.length >= 4) {
    for (const raw of [student.parentPhone, student.parentPhone2]) {
      const p = digits(raw);
      if (!p) continue;
      if (p === qDigits) { score += 46; break; }
      if (qDigits.length >= 6 && p.endsWith(qDigits)) { score += 38; break; }
      if (p.length >= 8 && qDigits.endsWith(p)) { score += 38; break; }
      if (qDigits.length >= 6 && p.includes(qDigits)) { score += 26; break; }
    }
  }

  if (student.groupName) {
    const g = tokens(student.groupName);
    const qs = new Set(q.split(" "));
    if (g.some((t) => t.length >= 3 && qs.has(t))) score += 4;
  }

  score += Math.min(learned, 5) * 7;
  return Math.round(score * 10) / 10;
}

export function searchStudents(query, students, learnedMap = {}) {
  const q = normalize(query);
  if (q.length < 1) return [];
  const out = [];
  for (const s of students) {
    const learned = (learnedMap[String(s.id)] || 0);
    const score = scoreStudent(query, s, learned);
    if (score >= 26) out.push({ student: s, score });
  }
  out.sort((a, b) => b.score - a.score || String(a.student.name).localeCompare(String(b.student.name), "ar"));
  return out.slice(0, 24);
}

/* اللي بيتعلمه من اختياراته — صغير ومحلي */
const LEARN_KEY = "rasd.learn.v1";
function readLearn() {
  try { return JSON.parse(localStorage.getItem(LEARN_KEY) || "{}"); } catch { return {}; }
}
export function learnedMapFor(query) {
  const all = readLearn();
  return all[normalize(query)] || {};
}
export function rememberPick(query, studentId) {
  const key = normalize(query);
  if (!key) return;
  const all = readLearn();
  const bucket = all[key] || {};
  bucket[String(studentId)] = Math.min((bucket[String(studentId)] || 0) + 1, 9);
  all[key] = bucket;
  const keys = Object.keys(all);
  if (keys.length > 300) delete all[keys[0]];
  try { localStorage.setItem(LEARN_KEY, JSON.stringify(all)); } catch {}
}
