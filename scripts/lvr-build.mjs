// scripts/lvr-build.ts
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// components/lvr/address.ts
var CN_DIGITS = {
  \u96F6: 0,
  "\u3007": 0,
  \u4E00: 1,
  \u4E8C: 2,
  \u5169: 2,
  \u4E09: 3,
  \u56DB: 4,
  \u4E94: 5,
  \u516D: 6,
  \u4E03: 7,
  \u516B: 8,
  \u4E5D: 9
};
function chineseToNumber(s) {
  if (/^\d+$/.test(s)) return Number(s);
  let total = 0;
  let cur = 0;
  for (const ch of s) {
    if (ch in CN_DIGITS) cur = CN_DIGITS[ch];
    else if (ch === "\u5341") {
      total += (cur || 1) * 10;
      cur = 0;
    } else if (ch === "\u767E") {
      total += (cur || 1) * 100;
      cur = 0;
    } else return NaN;
  }
  return total + cur;
}
function toHalfWidth(s) {
  return s.replace(/[０-９Ａ-Ｚａ-ｚ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 65248));
}
var CN_NUM = "[\u96F6\u3007\u4E00\u4E8C\u5169\u4E09\u56DB\u4E94\u516D\u4E03\u516B\u4E5D\u5341\u767E]+";
function normalizeAddress(s) {
  return toHalfWidth(s).replace(/\s+/g, "").replace(/台/g, "\u81FA").replace(new RegExp(`(${CN_NUM})(?=[\u6BB5\u5DF7\u5F04\u865F\u6A13\u5C64])`, "g"), (m) => {
    const n = chineseToNumber(m);
    return Number.isNaN(n) ? m : String(n);
  });
}
var CITY_RE = /^(..[市縣])/;
var DISTRICT_RE = /^(.{1,3}?[區鄉鎮市])(?=.*(?:路|街|大道|段|村|里))/;
var ROAD_RE = /([^\d市縣區鄉鎮里鄰]{1,12}?(?:路|街|大道)(?:\d+段)?)/;
function parseAddress(raw) {
  let s = normalizeAddress(raw);
  const out = {};
  const city = s.match(CITY_RE);
  if (city) {
    out.city = city[1];
    s = s.slice(city[1].length);
  }
  const district = s.match(DISTRICT_RE);
  if (district) {
    out.district = district[1];
    s = s.slice(district[1].length);
  }
  s = s.replace(/^.{1,4}?里/, "").replace(/^\d+鄰/, "");
  const road = s.match(ROAD_RE);
  if (road) {
    out.road = road[1];
    s = s.slice((road.index ?? 0) + road[1].length);
  }
  const lane = s.match(/^(\d+)巷/);
  if (lane) {
    out.lane = lane[1];
    s = s.slice(lane[0].length);
  }
  const alley = s.match(/^(\d+)弄/);
  if (alley) {
    out.alley = alley[1];
    s = s.slice(alley[0].length);
  }
  const num2 = s.match(/^(\d+(?:之\d+)?)號/);
  if (num2) {
    out.number = num2[1];
    s = s.slice(num2[0].length);
  }
  const floor = parseFloor(s);
  if (floor !== void 0) out.floor = floor;
  return out;
}
function parseFloor(raw) {
  const s = normalizeAddress(raw);
  const m = s.match(/(地下)?(\d+)[樓層F]/i);
  if (!m) return void 0;
  return m[1] ? -Number(m[2]) : Number(m[2]);
}
function roadKey(road) {
  return normalizeAddress(road);
}
function buildingKey(a) {
  if (!a.road || !a.number) return void 0;
  return [a.road, a.lane ?? "", a.alley ?? "", a.number.replace(/之\d+$/, "")].join("|");
}

// components/lvr/records.ts
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((f) => f !== ""));
}
function rocToIso(s) {
  const m = s.trim().match(/^(\d{2,3})(\d{2})(\d{2})$/);
  if (!m) return void 0;
  const y = Number(m[1]) + 1911;
  return `${y}-${m[2]}-${m[3]}`;
}
var CITY_CODES = {
  a: "\u81FA\u5317\u5E02",
  b: "\u81FA\u4E2D\u5E02",
  c: "\u57FA\u9686\u5E02",
  d: "\u81FA\u5357\u5E02",
  e: "\u9AD8\u96C4\u5E02",
  f: "\u65B0\u5317\u5E02",
  g: "\u5B9C\u862D\u7E23",
  h: "\u6843\u5712\u5E02",
  i: "\u5609\u7FA9\u5E02",
  j: "\u65B0\u7AF9\u7E23",
  k: "\u82D7\u6817\u7E23",
  m: "\u5357\u6295\u7E23",
  n: "\u5F70\u5316\u7E23",
  o: "\u65B0\u7AF9\u5E02",
  p: "\u96F2\u6797\u7E23",
  q: "\u5609\u7FA9\u7E23",
  t: "\u5C4F\u6771\u7E23",
  u: "\u82B1\u84EE\u7E23",
  v: "\u81FA\u6771\u7E23",
  w: "\u91D1\u9580\u7E23",
  x: "\u6F8E\u6E56\u7E23",
  z: "\u9023\u6C5F\u7E23"
};
var num = (s) => {
  const n = Number((s ?? "").trim());
  return Number.isFinite(n) ? n : 0;
};
var shortType = (s) => s.replace(/\(.*\)$/, "").trim();
function parseSalesCsv(text, city) {
  const rows = parseCsv(text.replace(/^\uFEFF/, ""));
  if (rows.length < 2) return [];
  const header = rows[0];
  const col = (name) => header.indexOf(name);
  const idx = {
    district: col("\u9109\u93AE\u5E02\u5340"),
    target: col("\u4EA4\u6613\u6A19\u7684"),
    addr: col("\u571F\u5730\u4F4D\u7F6E\u5EFA\u7269\u9580\u724C"),
    date: col("\u4EA4\u6613\u5E74\u6708\u65E5"),
    floor: col("\u79FB\u8F49\u5C64\u6B21"),
    total: col("\u7E3D\u6A13\u5C64\u6578"),
    type: col("\u5EFA\u7269\u578B\u614B"),
    built: col("\u5EFA\u7BC9\u5B8C\u6210\u5E74\u6708"),
    area: col("\u5EFA\u7269\u79FB\u8F49\u7E3D\u9762\u7A4D\u5E73\u65B9\u516C\u5C3A"),
    room: col("\u5EFA\u7269\u73FE\u6CC1\u683C\u5C40-\u623F"),
    hall: col("\u5EFA\u7269\u73FE\u6CC1\u683C\u5C40-\u5EF3"),
    bath: col("\u5EFA\u7269\u73FE\u6CC1\u683C\u5C40-\u885B"),
    price: col("\u7E3D\u50F9\u5143"),
    parkArea: col("\u8ECA\u4F4D\u79FB\u8F49\u7E3D\u9762\u7A4D\u5E73\u65B9\u516C\u5C3A"),
    parkPrice: col("\u8ECA\u4F4D\u7E3D\u50F9\u5143"),
    note: col("\u5099\u8A3B"),
    id: col("\u7DE8\u865F")
  };
  if (idx.addr < 0 || idx.price < 0) throw new Error("unexpected CSV header");
  const out = [];
  for (const r of rows.slice(1)) {
    if (/^[A-Za-z ]+$/.test(r[idx.district] ?? "")) continue;
    if (!(r[idx.target] ?? "").includes("\u5EFA\u7269")) continue;
    const date = rocToIso(r[idx.date] ?? "");
    const parsed = parseAddress(r[idx.addr] ?? "");
    if (!date || !parsed.road) continue;
    const district = (r[idx.district] ?? "").trim() || parsed.district || "";
    const flText = (r[idx.floor] ?? "").trim();
    const built = rocToIso((r[idx.built] ?? "").trim().padStart(7, "0"));
    const rm = [idx.room, idx.hall, idx.bath].map((i) => num(r[i])).join("/");
    const record = {
      d: date,
      a: stripCityDistrict(r[idx.addr] ?? "", city, district),
      r: roadKey(parsed.road),
      t: shortType(r[idx.type] ?? ""),
      p: num(r[idx.price]),
      ba: num(r[idx.area]),
      id: (r[idx.id] ?? "").trim()
    };
    const b = buildingKey(parsed);
    if (b) record.b = b;
    const f = /[，,]/.test(flText) ? void 0 : parseFloor(flText);
    if (f !== void 0) record.f = f;
    if (flText) record.fl = flText;
    const tf = parseFloor(r[idx.total] ?? "");
    if (tf) record.tf = tf;
    if (num(r[idx.parkPrice])) record.pp = num(r[idx.parkPrice]);
    if (num(r[idx.parkArea])) record.pa = num(r[idx.parkArea]);
    if (built && built.slice(0, 4) > "1911") record.y = Number(built.slice(0, 4));
    if (rm !== "0/0/0") record.rm = rm;
    const note = (r[idx.note] ?? "").trim();
    if (note) record.n = note;
    out.push({ district, record });
  }
  return out;
}
function stripCityDistrict(addr, city, district) {
  let s = addr.trim();
  for (const c of [city, city.replace("\u81FA", "\u53F0")]) if (s.startsWith(c)) s = s.slice(c.length);
  if (district && s.startsWith(district)) s = s.slice(district.length);
  return s;
}

// scripts/lvr-build.ts
var KEEP_YEARS = 3;
function buildDistrictFiles(inputs, now) {
  const periods = [...new Set(inputs.map((i) => i.period))].sort(periodOrder);
  const cutoff = `${now.getUTCFullYear() - KEEP_YEARS}${now.toISOString().slice(4, 10)}`;
  const byId = /* @__PURE__ */ new Map();
  const anon = [];
  for (const input of [...inputs].sort((a, b) => periodOrder(a.period, b.period))) {
    const city = CITY_CODES[input.cityCode];
    if (!city) continue;
    for (const { district, record } of parseSalesCsv(input.text, city)) {
      if (record.d < cutoff || !district) continue;
      if (record.id) byId.set(record.id, { city, district, record });
      else anon.push({ city, district, record });
    }
  }
  const groups = /* @__PURE__ */ new Map();
  const updatedAt = now.toISOString();
  for (const { city, district, record } of [...byId.values(), ...anon]) {
    const key = `${city}/${district}`;
    let g = groups.get(key);
    if (!g) groups.set(key, g = { city, district, periods, updatedAt, records: [] });
    g.records.push(record);
  }
  for (const g of groups.values()) g.records.sort((a, b) => b.d.localeCompare(a.d));
  return { files: [...groups.values()], periods };
}
function periodOrder(a, b) {
  if (a === b) return 0;
  if (a === "current") return 1;
  if (b === "current") return -1;
  return a.localeCompare(b);
}
function main(inDir2, outDir2) {
  const inputs = [];
  for (const period of readdirSync(inDir2)) {
    for (const name of readdirSync(join(inDir2, period))) {
      const m = name.toLowerCase().match(/^([a-z])_lvr_land_a\.csv$/);
      if (m)
        inputs.push({
          period,
          cityCode: m[1],
          text: readFileSync(join(inDir2, period, name), "utf8")
        });
    }
  }
  if (!inputs.length) throw new Error(`no *_lvr_land_a.csv under ${inDir2}`);
  const { files, periods } = buildDistrictFiles(inputs, /* @__PURE__ */ new Date());
  const index = {};
  for (const f of files) {
    mkdirSync(join(outDir2, f.city), { recursive: true });
    const records = f.records.map(({ id: _id, ...r }) => r);
    writeFileSync(join(outDir2, f.city, `${f.district}.json`), JSON.stringify({ ...f, records }));
    (index[f.city] ??= []).push(f.district);
  }
  writeFileSync(
    join(outDir2, "index.json"),
    JSON.stringify({ updatedAt: (/* @__PURE__ */ new Date()).toISOString(), periods, districts: index })
  );
  console.log(
    `${files.length} districts, ${files.reduce((n, f) => n + f.records.length, 0)} records`
  );
}

// scripts/lvr-build-cli.ts
var [inDir, outDir] = process.argv.slice(2);
if (!inDir || !outDir) {
  console.error("usage: node lvr-build.mjs <input dir> <output dir>");
  process.exit(1);
}
main(inDir, outDir);
