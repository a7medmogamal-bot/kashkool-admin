/* ============================================================
   شاشة الفلوس: مين دفع الشهر ده، مين لسه، وكام اتحصّل
   ============================================================ */
import { h, icon, toast, money, fmtMonth, monthKey, waLink, initials } from "./ui.js";
import { store } from "./store.js";
import { S, go } from "./state.js";
import { emptyState, setPaid, moneyMessage } from "./shared.js";
import { summarize, monthShift } from "./moneycalc.js";

export async function viewMoney() {
  const [groups, students] = await Promise.all([
    store.listGroups().catch(() => []),
    store.listAllStudents().catch(() => []),
  ]);
  S.groups = groups;

  let month = monthKey();
  let only = "";

  const body = h("div", {});
  const wrap = h("div", {}, body);

  function monthBar() {
    return h("div", { class: "row gap8 wrap", style: { marginBottom: "14px" } },
      h("div", { class: "grow" },
        h("h3", { style: { fontSize: "17px", fontWeight: "800" } }, "فلوس " + fmtMonth(month)),
        h("p", { class: "muted small mt6" }, "اللي دفع، واللي لسه، وكام اتحصّل في كل المجاميع")
      ),
      h("div", { class: "row gap6" },
        h("button", { class: "btn btn-sm btn-ghost btn-icon", type: "button", title: "الشهر اللي فات", on: { click: () => { month = monthShift(month, -1); paint(); } } }, "›"),
        h("button", { class: "btn btn-sm btn-ghost", type: "button", on: { click: () => { month = monthKey(); paint(); } } }, "الشهر ده"),
        h("button", { class: "btn btn-sm btn-ghost btn-icon", type: "button", title: "الشهر الجاي", on: { click: () => { month = monthShift(month, 1); paint(); } } }, "‹")
      )
    );
  }

  function chips() {
    const all = h("button", { class: "chip" + (only ? "" : " on"), type: "button", on: { click: () => { only = ""; paint(); } } }, "الكل");
    const rest = groups.map((g) => h("button", {
      class: "chip" + (only === g.id ? " on" : ""), type: "button",
      on: { click: () => { only = only === g.id ? "" : g.id; paint(); } },
    }, g.name));
    return h("div", { class: "row gap8 wrap", style: { margin: "14px 0" } }, all, ...rest);
  }

  function statTiles(t) {
    return h("div", { class: "stats" },
      h("div", { class: "card tile" }, h("div", { class: "tile-k" }, icon("money"), "المتوقع"), h("div", { class: "tile-v money" }, money(t.expected))),
      h("div", { class: "card tile accent" }, h("div", { class: "tile-k" }, "اتحصّل"), h("div", { class: "tile-v money" }, money(t.collected))),
      h("div", { class: "card tile" }, h("div", { class: "tile-k" }, "الباقي"), h("div", { class: "tile-v money" }, money(t.remaining))),
      h("div", { class: "card tile" }, h("div", { class: "tile-k" }, "لسه ما دفعوش"), h("div", { class: "tile-v" }, String(t.unpaid)), h("div", { class: "tile-note" }, `من ${t.students} طالب`))
    );
  }

  function groupCards(list) {
    const shown = only ? list.filter((g) => g.id === only) : list;
    if (!shown.length) return null;
    return h("div", { class: "card mt14" },
      h("div", { class: "card-head" }, h("div", { class: "grow" }, h("h3", {}, "المجاميع"), h("div", { class: "sub" }, "اضغط على أي مجموعة تفتح فلوسها"))),
      h("div", { class: "list" }, ...shown.map((g) => {
        const pct = g.expected ? Math.min(100, Math.round((g.collected / g.expected) * 100)) : (g.total ? 100 : 0);
        return h("div", { class: "list-row", on: { click: () => go(`#/g/${g.id}/money`) } },
          h("div", { class: "grow" },
            h("b", {}, g.name),
            h("div", { class: "meta" }, `${g.paid} من ${g.total} دفعوا`, "·", `${money(g.collected)} من ${money(g.expected)}`),
            h("div", { class: "bar" }, h("i", { style: { width: pct + "%" } }))
          ),
          h("span", { class: g.total === 0 ? "badge badge-off" : g.unpaid ? "badge badge-warn" : "badge badge-ok" },
            g.total === 0 ? "مفيش طلاب" : g.unpaid ? `${g.unpaid} لسه` : "كله دفع"),
          h("span", { class: "ic muted", html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M15 6l-6 6 6 6"/></svg>' })
        );
      }))
    );
  }

  function unpaidCard(list) {
    const rows = only ? list.filter((u) => u.group.id === only) : list;
    const card = h("div", { class: "card mt14" });
    card.append(h("div", { class: "card-head" },
      h("div", { class: "grow" },
        h("h3", {}, "اللي لسه ما دفعوش"),
        h("div", { class: "sub" }, rows.length ? `${rows.length} طالب في ${fmtMonth(month)}` : "مفيش حد متأخر في الشهر ده")
      )
    ));
    if (!rows.length) {
      card.append(h("div", { class: "empty", style: { padding: "28px 16px" } },
        h("b", {}, "كله تمام"),
        h("p", {}, "كل الطلاب في الشهر ده دفعوا")
      ));
      return card;
    }
    const listEl = h("div", { class: "list" });
    rows.forEach(({ student: st, group, amount }) => {
      const phone = st.parentPhone || st.parentPhone2 || "";
      const msg = moneyMessage(st, group.name, fmtMonth(month), amount);
      const wa = h("a", {
        class: "btn btn-sm btn-wa", href: phone ? waLink(phone, msg) : "#", target: "_blank", rel: "noopener",
        title: "تذكير على واتساب", on: { click: (e) => {
          if (!phone) { e.preventDefault(); toast("مفيش رقم لولي الأمر", { type: "warn", sub: "ضيف رقمه من تعديل بيانات الطالب" }); }
        } },
      }, icon("whatsapp"));
      listEl.append(h("div", { class: "list-row" },
        h("div", { class: "avatar sm" }, initials(st.name)),
        h("div", { class: "grow" },
          h("b", {}, st.name),
          h("div", { class: "meta" }, group.name, "·", money(amount), st.parentPhone ? h("span", { dir: "ltr" }, st.parentPhone) : "مفيش رقم")
        ),
        wa,
        h("button", { class: "pay-pill", type: "button", on: { click: async () => {
          try {
            await setPaid(st, group, month, true);
            toast("اتسجل الدفع", { sub: `${st.name} · ${money(amount)}`, ms: 1600 });
            paint();
          } catch (e) {
            toast("مقدرتش أسجل الدفع", { type: "err", sub: "جرّب تاني" });
          }
        } } }, icon("money"), "دفع")
      ));
    });
    card.append(listEl);
    return card;
  }

  function paint() {
    body.innerHTML = "";
    if (!groups.length) {
      body.append(h("div", { class: "card card-pad" }, emptyState("لسه مفيش مجاميع", "اعمل مجموعة وضيف طلاب، وبعدها الفلوس هتظهر هنا")));
      return;
    }
    const sum = summarize(groups, students, month);
    body.append(monthBar(), statTiles(sum.totals), chips());
    const gc = groupCards(sum.perGroup);
    if (gc) body.append(gc);
    body.append(unpaidCard(sum.unpaid));
  }

  paint();
  return wrap;
}
