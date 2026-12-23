/* ============================================================
   قراية ملف إكسل (.xlsx) من غير أي مكتبة
   ملف الإكسل أصلاً ملف مضغوط جواه XML، فبنفك الضغط بالمتصفح
   نفسه (DecompressionStream) وبنقرا أول شيت.
   ============================================================ */

const decoder = new TextDecoder("utf-8");

function u16(dv, i) { return dv.getUint16(i, true); }
function u32(dv, i) { return dv.getUint32(i, true); }

/* ---------- فك الضغط ---------- */
async function inflateRaw(bytes) {
  if (typeof DecompressionStream === "undefined") throw new Error("no-inflate");
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const out = await new Response(stream).arrayBuffer();
  return new Uint8Array(out);
}

async function unzip(buffer) {
  const dv = new DataView(buffer);
  const len = dv.byteLength;
  // آخر علامة لنهاية الفهرس (EOCD)
  let eocd = -1;
  for (let i = len - 22; i >= Math.max(0, len - 65558); i--) {
    if (u32(dv, i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error("not-zip");
  const count = u16(dv, eocd + 10);
  let p = u32(dv, eocd + 16);
  const files = {};
  for (let n = 0; n < count; n++) {
    if (u32(dv, p) !== 0x02014b50) break;
    const method = u16(dv, p + 10);
    const compSize = u32(dv, p + 20);
    const nameLen = u16(dv, p + 28);
    const extraLen = u16(dv, p + 30);
    const commentLen = u16(dv, p + 32);
    const localOff = u32(dv, p + 42);
    const name = decoder.decode(new Uint8Array(buffer, p + 46, nameLen));
    const lhNameLen = u16(dv, localOff + 26);
    const lhExtraLen = u16(dv, localOff + 28);
    const dataStart = localOff + 30 + lhNameLen + lhExtraLen;
    files[name] = { method, data: new Uint8Array(buffer, dataStart, compSize) };
    p += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}

async function readEntry(files, name) {
  const f = files[name];
  if (!f) return "";
  const bytes = f.method === 0 ? f.data : await inflateRaw(f.data);
  return decoder.decode(bytes);
}

/* ---------- XML ---------- */
function unescapeXml(s) {
  return String(s)
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (m, d) => String.fromCharCode(Number(d)))
    .replace(/&#x([0-9a-fA-F]+);/g, (m, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&amp;/g, "&");
}

/* نصوص الخلايا المشتركة */
function parseSharedStrings(xml) {
  const out = [];
  const re = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  let m;
  while ((m = re.exec(xml))) {
    const parts = [];
    const t = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
    let tm;
    while ((tm = t.exec(m[1]))) parts.push(unescapeXml(tm[1]));
    out.push(parts.join(""));
  }
  return out;
}

const colIndex = (letters) => {
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
};

/* أول شيت في الملف */
function sheetName(files) {
  const names = Object.keys(files).filter((n) => /^xl\/worksheets\/[^/]+\.xml$/.test(n));
  if (!names.length) return "";
  names.sort((a, b) => {
    const na = Number((a.match(/(\d+)\.xml$/) || [])[1] || 0);
    const nb = Number((b.match(/(\d+)\.xml$/) || [])[1] || 0);
    return na - nb;
  });
  return names[0];
}

function parseSheet(xml, shared) {
  const rows = [];
  const rowRe = /<row\b([^>]*)>([\s\S]*?)<\/row>/g;
  let rm;
  while ((rm = rowRe.exec(xml))) {
    const rNum = (rm[1].match(/\br="(\d+)"/) || [])[1];
    const rowNum = rNum ? Number(rNum) - 1 : rows.length;
    const cells = [];
    const cellRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
    let cm;
    while ((cm = cellRe.exec(rm[2]))) {
      const attrs = cm[1] || "";
      const body = cm[2] || "";
      const ref = (attrs.match(/\br="([A-Z]+)\d+"/) || [])[1];
      const type = (attrs.match(/\bt="([^"]+)"/) || [])[1] || "n";
      const col = ref ? colIndex(ref) : cells.length;
      let value = "";
      if (type === "s") {
        const v = (body.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
        value = v === undefined ? "" : (shared[Number(v)] || "");
      } else if (type === "inlineStr") {
        const parts = [];
        const t = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
        let tm;
        while ((tm = t.exec(body))) parts.push(unescapeXml(tm[1]));
        value = parts.join("");
      } else {
        const v = (body.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
        value = v === undefined ? "" : unescapeXml(v);
      }
      cells[col] = value;
    }
    for (let i = 0; i < cells.length; i++) if (cells[i] === undefined) cells[i] = "";
    rows[rowNum] = cells;
  }
  for (let i = 0; i < rows.length; i++) if (!rows[i]) rows[i] = [];
  return rows;
}

/* ---------- الواجهة ---------- */
export async function readXlsx(buffer) {
  const files = await unzip(buffer);
  const sharedXml = await readEntry(files, "xl/sharedStrings.xml");
  const shared = sharedXml ? parseSharedStrings(sharedXml) : [];
  const sheet = sheetName(files);
  if (!sheet) throw new Error("no-sheet");
  const xml = await readEntry(files, sheet);
  return parseSheet(xml, shared);
}
