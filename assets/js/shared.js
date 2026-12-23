/* عناصر مشتركة بين الشاشات */
import { h, icon, money, fmtDayFull, initials } from "./ui.js";
import { go, S } from "./state.js";
import { APP_NAME } from "./config.js";
import { store, DEFAULT_SETTINGS } from "./store.js";

export function avatarOf(st, cls = "") {
  return h("div", { class: `avatar ${cls}` }, initials(st.name));
}

export function cardBadge(st) {
  return st.cardId
    ? h("span", { class: "badge badge-ok" }, icon("card"), "كارت متسجل")
    : h("span", { class: "badge badge-off" }, "مفيش كارت");
}

export function payBadge(paid) {
  return paid
    ? h("span", { class: "badge badge-ok" }, "اتدفع")
    : h("span", { class: "badge badge-warn" }, "متدفعش");
}

export function absenceText(st, groupName, dateKey) {
  const cfg = (S.settings || {});
  const center = (S.profile && S.profile.centerName) || "";
  const tpl = cfg.absenceText || "مساء الخير،\n{name} كان غايب النهاردة {date} في مجموعة {group}.\nلو في أي عذر أو هو جاي حصة تانية، يا ريت تطمّنا.\n— {app} · {center}";
  return String(tpl)
    .replaceAll("{name}", st.name || "")
    .replaceAll("{date}", dateKey ? fmtDayFull(dateKey) : "")
    .replaceAll("{group}", groupName || "")
    .replaceAll("{center}", center)
    .replaceAll("{app}", APP_NAME);
}

/* رسالة الفلوس لولي الأمر — نفس أسلوب رسالة الغياب */
export function moneyMessage(st, groupName, monthLabel, amount) {
  const cfg = S.settings || {};
  const center = (S.profile && S.profile.centerName) || "";
  const tpl = cfg.moneyText || DEFAULT_SETTINGS.moneyText;
  return String(tpl)
    .replaceAll("{name}", st.name || "")
    .replaceAll("{amount}", money(amount))
    .replaceAll("{month}", monthLabel || "")
    .replaceAll("{group}", groupName || "")
    .replaceAll("{center}", center)
    .replaceAll("{app}", APP_NAME);
}

/* تسجيل الدفع: نفس الحركة من تبويب المجموعة ومن شاشة الفلوس */
export async function setPaid(student, group, month, paid) {
  const p = (student.payments && student.payments[month]) || {};
  const amount = Number(p.amount === undefined || p.amount === null ? (group.fee || 0) : p.amount);
  await store.setPayment(group.id, student.id, month, { paid, amount });
  student.payments = student.payments || {};
  student.payments[month] = { ...(student.payments[month] || {}), paid, amount, at: Date.now() };
  return student.payments[month];
}

export function studentRow(st, opts = {}) {
  const { onOpen, onWhats, onEdit, showGroup = false, right = null } = opts;
  const meta = [];
  if (showGroup && st.groupName) meta.push(h("span", {}, st.groupName));
  if (st.residence) meta.push(h("span", {}, st.residence));
  if (st.parentPhone) meta.push(h("span", { dir: "ltr" }, st.parentPhone));

  const metaNode = h("div", { class: "meta" });
  meta.forEach((m, i) => { if (i) metaNode.append(h("span", { class: "sep-dot" }, "·")); metaNode.append(m); });
  if (!meta.length) metaNode.append(h("span", {}, "—"));

  return h("div", { class: "stu-row", on: { click: () => onOpen && onOpen(st) } },
    h("div", { class: "stu-name" },
      avatarOf(st),
      h("div", { style: { minWidth: 0 } },
        h("b", {}, st.name),
        metaNode
      )
    ),
    h("div", { class: "col-code" }, h("span", { class: "badge badge-off" }, "كود " + (st.code || "—"))),
    h("div", { class: "col-phone muted small", dir: "ltr", style: { textAlign: "start" } }, st.parentPhone || "—"),
    h("div", { class: "col-card" }, cardBadge(st)),
    h("div", { class: "row-actions" },
      onWhats ? h("button", { class: "btn btn-sm btn-wa", type: "button", title: "رسالة غياب لولي الأمر",
        on: { click: (e) => { e.stopPropagation(); onWhats(st); } } }, icon("whatsapp"), "غياب") : null,
      onEdit ? h("button", { class: "btn btn-sm btn-ghost btn-icon", type: "button", title: "تعديل",
        on: { click: (e) => { e.stopPropagation(); onEdit(st); } } }, icon("edit")) : null,
      right
    )
  );
}

export function listHead() {
  return h("div", { class: "list-head" },
    h("span", {}, "الطالب"), h("span", {}, "الكود"), h("span", {}, "رقم ولي الأمر"), h("span", {}, "الكارت"), h("span", {}, "")
  );
}

export function emptyState(title, text, action) {
  return h("div", { class: "empty" },
    icon("users"),
    h("b", {}, title),
    h("p", {}, text || ""),
    action ? h("div", { class: "mt14" }, action) : null
  );
}

export function statTile(k, v, note, ic, accent = false) {
  return h("div", { class: `card tile ${accent ? "accent" : ""}` },
    h("div", { class: "tile-k" }, ic ? icon(ic) : null, k),
    h("div", { class: "tile-v" }, v),
    note ? h("div", { class: "tile-note" }, note) : null
  );
}

export function groupTabs(gid, tab) {
  const items = [
    ["students", "الطلاب"],
    ["attendance", "الحضور"],
    ["money", "الفلوس"],
    ["exams", "الامتحانات"],
  ];
  return h("div", { class: "tabs" },
    ...items.map(([key, label]) =>
      h("button", { class: `tab ${tab === key ? "on" : ""}`, type: "button", on: { click: () => go(`#/g/${gid}/${key}`) } }, label)
    )
  );
}

export function sectionHead(title, sub, actions) {
  return h("div", { class: "card-head" },
    h("div", { class: "grow" }, h("h3", {}, title), sub ? h("div", { class: "sub" }, sub) : null),
    actions || null
  );
}

export function groupLine(g) {
  const bits = [];
  if (g.days) bits.push(g.days);
  if (g.time) bits.push(g.time);
  if (g.fee) bits.push(money(g.fee) + " في الشهر");
  return bits.join(" · ");
}
