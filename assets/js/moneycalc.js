/* ============================================================
   حساب الفلوس — منطق بس، عشان شاشة الفلوس وتبويب المجموعة
   مايطلعوش رقمين مختلفين لنفس الحاجة.
   ============================================================ */

export function isPaid(student, month) {
  const p = student && student.payments && student.payments[month];
  return !!(p && p.paid);
}

export function paidAmount(student, month, fee) {
  const p = student && student.payments && student.payments[month];
  if (!p || !p.paid) return 0;
  // المبلغ لو مش مسجل أو صفر، بنحسب بمبلغ المجموعة (زي ما التطبيق بيسجل الدفع)
  const n = Number(p.amount);
  return n > 0 ? n : Number(fee) || 0;
}

export function monthShift(key, delta) {
  const [y, m] = String(key).split("-").map(Number);
  const d = new Date(y || new Date().getFullYear(), (m || 1) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function summarize(groups, students, month) {
  const map = new Map();
  for (const g of groups || []) {
    map.set(g.id, {
      id: g.id, name: g.name || "مجموعة", fee: Number(g.fee) || 0,
      total: 0, paid: 0, unpaid: 0, expected: 0, collected: 0,
    });
  }

  const unpaid = [];
  for (const s of students || []) {
    const g = map.get(s.groupId);
    if (!g) continue;
    g.total++;
    if (isPaid(s, month)) {
      g.paid++;
      g.collected += paidAmount(s, month, g.fee);
    } else {
      g.unpaid++;
      unpaid.push({ student: s, group: g, amount: g.fee });
    }
  }

  const perGroup = [...map.values()].map((g) => ({
    ...g,
    expected: g.total * g.fee,
    remaining: Math.max(0, g.total * g.fee - g.collected),
  }));

  unpaid.sort((a, b) =>
    String(a.group.name).localeCompare(String(b.group.name), "ar")
    || String(a.student.name).localeCompare(String(b.student.name), "ar"));

  const totals = perGroup.reduce((t, g) => ({
    students: t.students + g.total,
    paid: t.paid + g.paid,
    unpaid: t.unpaid + g.unpaid,
    expected: t.expected + g.expected,
    collected: t.collected + g.collected,
  }), { students: 0, paid: 0, unpaid: 0, expected: 0, collected: 0 });
  totals.remaining = Math.max(0, totals.expected - totals.collected);

  return { perGroup, unpaid, totals };
}
