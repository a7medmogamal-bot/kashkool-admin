/* الحالة المشتركة والتنقل */
export const S = {
  profile: null,
  settings: null,
  groups: [],
  route: { name: "home" },
  booted: false,
};

let _render = null;
export function setRenderer(fn) { _render = fn; }
export function refresh() { return _render ? _render() : Promise.resolve(); }
export function go(hash) {
  if (location.hash === hash) return refresh();
  location.hash = hash;
}
export function parseRoute() {
  const raw = location.hash.replace(/^#\/?/, "");
  const parts = raw.split("/").filter(Boolean);
  if (!parts.length) return { name: "home" };
  if (parts[0] === "groups") return { name: "groups" };
  if (parts[0] === "students") return { name: "students" };
  if (parts[0] === "money") return { name: "money" };
  if (parts[0] === "enroll") return { name: "enroll", gid: parts[1] || "" };
  if (parts[0] === "nfc") return { name: "enroll", gid: "" };
  if (parts[0] === "settings") return { name: "settings" };
  if (parts[0] === "g" && parts[1]) return { name: "group", gid: parts[1], tab: parts[2] || "students" };
  return { name: "home" };
}
