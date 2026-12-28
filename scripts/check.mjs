// Static checks that need no browser and no network:  npm run check
// Translations complete, event data valid, calendar regression dates, sacred-text data present, HTML ids/keys wired.
import { readFileSync, existsSync } from "node:fs";
import { DILLER, SAG_SOL, ANAHTAR, CEV, HAVA, GUNES6, DIN_AD, RENK, MEZHEPLER } from "../src/i18n.js";
import { ANAHTAR_EK, CEV_EK } from "../src/i18n2.js";
import { OLAYLAR } from "../src/events.js";
import { yilOlaylari } from "../src/calc.js";
import { BOOKS, BOOK_NAMES, QURAN_ED, QURAN_ORIGINAL, TANAKH, LANG_CODES } from "../src/books-data.js";
import { cloudConfigured } from "../src/firebase-config.js";

let failed = 0, passed = 0;
const ok = (cond, msg) => { if (cond) passed++; else { failed++; console.error("✘ " + msg); } };
const section = name => console.log("\n" + name);
const langs = Object.keys(DILLER);
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const json = f => JSON.parse(read(f));

section("languages");
ok(langs.length === 15, `expected 15 languages, found ${langs.length}`);
ok(SAG_SOL.every(l => langs.includes(l)), "RTL list contains an unknown language");
for (const l of langs) {
  ok(CEV[l] && CEV[l].split("|").length === ANAHTAR.length, `CEV.${l}: expected ${ANAHTAR.length} strings, got ${CEV[l] ? CEV[l].split("|").length : "none"}`);
  ok(CEV_EK[l] && CEV_EK[l].length === ANAHTAR_EK.length, `CEV_EK.${l}: expected ${ANAHTAR_EK.length} strings, got ${CEV_EK[l] ? CEV_EK[l].length : "none"}`);
  ok(CEV_EK[l] && CEV_EK[l].every(x => typeof x === "string" && x.trim() !== ""), `CEV_EK.${l}: empty string`);
  ok(HAVA[l] && HAVA[l].split("|").length === 10, `HAVA.${l}: expected 10 weather names`);
  ok(GUNES6[l] && GUNES6[l].split("|").length === 6, `GUNES6.${l}: expected 6 time-of-day names`);
  ok(Object.keys(DIN_AD).every(d => DIN_AD[d][l]), `DIN_AD: a religion has no name in ${l}`);
}
ok(new Set(ANAHTAR.concat(ANAHTAR_EK)).size === ANAHTAR.length + ANAHTAR_EK.length, "duplicate translation key");
ok(Object.keys(RENK).every(d => DIN_AD[d]), "RENK has an unknown religion");
ok(Object.keys(MEZHEPLER).every(d => DIN_AD[d]), "MEZHEPLER has an unknown religion");

section("religious calendar data");
const religions = Object.keys(DIN_AD).filter(d => d !== "none");
const ids = OLAYLAR.map(o => o.id);
ok(new Set(ids).size === ids.length, "duplicate event id");
for (const o of OLAYLAR) {
  ok(religions.includes(o.rel), `${o.id}: unknown religion '${o.rel}'`);
  ok(o.ad && o.ad.en && o.ad.tr && o.ac && o.ac.en && o.ac.tr, `${o.id}: missing English/Turkish name or explanation`);
}
for (const rel of religions) ok(OLAYLAR.some(o => o.rel === rel), `no events for ${rel}`);
const years = {};
for (const y of [2025, 2026, 2027, 2028]) {
  years[y] = yilOlaylari(y, OLAYLAR, 0);
  ok(years[y].length >= 120, `${y}: only ${years[y].length} occurrences`);
  ok(years[y].every(o => /^\d{4}-\d\d-\d\d$/.test(o.tarih)), `${y}: malformed date`);
}
const date = (y, id) => (years[y].find(o => o.id === id) || {}).tarih;   // tarih = first day; n = length in days
// Regression dates (verified against published calendars when the engine was written; ±1 day is documented in the UI)
const expect = [
  [2026, "easter", "2026-04-05"], [2026, "orthodox_easter", "2026-04-12"], [2026, "christmas", "2026-12-25"], [2026, "pentecost", "2026-05-24"],
  [2026, "rosh", "2026-09-12"], [2026, "hanukkah", "2026-12-05"], [2026, "pesach", "2026-04-02"],
  [2026, "hijri", "2026-06-16"],
  [2026, "diwali", "2026-11-08"], [2026, "ganesh", "2026-09-14"], [2026, "shivaratri", "2026-02-15"],
  [2026, "cny", "2026-02-17"], [2026, "midautumn", "2026-09-25"],
  [2027, "easter", "2027-03-28"]
];
for (const [y, id, want] of expect) ok(date(y, id) === want, `${y} ${id}: expected ${want}, got ${date(y, id)}`);

section("sacred texts");
ok(BOOKS.length === 7, "expected 7 books");
for (const b of BOOKS) {
  ok(religions.includes(b.rel), `book ${b.id}: unknown religion ${b.rel}`);
  for (const l of langs) ok(BOOK_NAMES[b.id] && BOOK_NAMES[b.id][l], `book ${b.id}: no name in ${l}`);
}
for (const l of langs) {
  ok(Array.isArray(QURAN_ED[l]) && QURAN_ED[l].length > 0, `Quran: no edition for ${l}`);
  for (const [id, label] of QURAN_ED[l] || []) ok(/^[a-z]{3}-[a-z0-9]+$/.test(id) && label, `Quran: bad edition entry ${l}/${id}`);
  ok(LANG_CODES[l], `LANG_CODES missing ${l}`);
}
ok(/^ara-/.test(QURAN_ORIGINAL), "Quran original edition must be Arabic");
ok(TANAKH.length === 39, `Tanakh: expected 39 books, got ${TANAKH.length}`);
{
  const files = ["quran/surahs.json", "gita/index.json", "dhammapada/index.json", "tao/legge.json"];
  for (const f of files) ok(existsSync(new URL("../public/books/" + f, import.meta.url)), `missing public/books/${f}`);
  const surahs = json("public/books/quran/surahs.json");
  ok(surahs.length === 114 && surahs.reduce((a, s) => a + s.v, 0) === 6236, "Quran surah index: expected 114 surahs / 6236 verses");
  let verses = 0;
  for (let n = 1; n <= 18; n++) { const c = json(`public/books/gita/${n}.json`); verses += c.verses.length; ok(c.verses.every(v => v.sa && v.en), `Gita ${n}: verse without text`); }
  ok(verses === 701, `Gita: expected 701 verses, got ${verses}`);
  verses = 0;
  for (let n = 1; n <= 26; n++) { const c = json(`public/books/dhammapada/${n}.json`); verses += c.verses.length; ok(c.verses.every(v => v.pli && v.en), `Dhammapada ${n}: verse without text`); }
  ok(verses === 423, `Dhammapada: expected 423 verses, got ${verses}`);
  const tao = json("public/books/tao/legge.json");
  ok(tao.length === 81 && tao.every(c => c.blocks.length > 0), "Tao Te Ching: expected 81 non-empty chapters");
}

section("HTML wiring");
{
  const html = read("public/index.html"), admin = read("public/admin.html");
  const htmlIds = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
  const adminIds = new Set([...admin.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
  ok(htmlIds.size === [...html.matchAll(/\bid="([^"]+)"/g)].length, "duplicate id in index.html");
  const used = f => [...read(f).matchAll(/\$\("([A-Za-z0-9_]+)"\)/g)].map(m => m[1]);
  for (const l of "tr en zh hi es fr ar bn pt ru ur id de ja ko".split(" ")) ok(existsSync(new URL(`../public/religions/${l}.json`, import.meta.url)), `missing religion guide for ${l}`);
for (const f of ["src/main.js", "src/books.js", "src/religions.js"]) for (const id of new Set(used(f))) ok(htmlIds.has(id), `${f}: #${id} is not in index.html`);
  for (const id of new Set(used("src/admin.js"))) ok(adminIds.has(id), `src/admin.js: #${id} is not in admin.html`);
  const keys = new Set(ANAHTAR.concat(ANAHTAR_EK));
  for (const m of html.matchAll(/data-t="([^"]+)"/g)) ok(keys.has(m[1]), `index.html: unknown data-t key '${m[1]}'`);
  for (const m of read("src/main.js").matchAll(/\bt\("([A-Za-z0-9_]+)"\)/g)) ok(keys.has(m[1]), `main.js: unknown t() key '${m[1]}'`);
  for (const m of read("src/books.js").matchAll(/\bt\("([A-Za-z0-9_]+)"\)/g)) ok(keys.has(m[1]), `books.js: unknown t() key '${m[1]}'`);
  for (const f of [...html.matchAll(/(?:href|src)="([^"#:?]+)"/g)].map(m => m[1])) {
    if (f === "app.js" || f.startsWith("fonts/")) continue;   // build output
    if (f === "ezan.mp3") continue;                           // optional: the operator supplies a licensed recording
    ok(existsSync(new URL("../public/" + f, import.meta.url)), `index.html references a missing file: ${f}`);
  }
  ok(read("firestore.rules").includes("registrations"), "firestore.rules must protect registrations");
}

section("manifest");
{
  const mf = json("public/manifest.webmanifest");
  ok(mf.name === "Faith & Time" && mf.icons.length >= 3, "manifest: name or icons missing");
  for (const i of mf.icons) ok(existsSync(new URL("../public/" + i.src, import.meta.url)), `manifest icon missing: ${i.src}`);
  ok(existsSync(new URL("../assets/icon-only.png", import.meta.url)), "assets/icon-only.png (1024px App Store icon) is missing");
  const cap = json("capacitor.config.json");
  ok(cap.webDir === "public" && /^[a-z]+(\.[a-z0-9]+)+$/.test(cap.appId), "capacitor.config.json: bad webDir or appId");
}

section("launch checklist (warnings only)");
{
  const warn = m => console.log("  ⚠ " + m);
  if (!cloudConfigured()) warn("Firebase is not configured yet (src/firebase-config.js has placeholder values): the app runs in local-only mode and no registration is uploaded.");
  const left = [...new Set([...read("public/privacy.html").matchAll(/<mark>(\[[^\]]+\])<\/mark>/g)].map(m => m[1]))];
  if (left.length) warn(`public/privacy.html still has ${left.length} placeholder(s) to fill in: ${left.join(" ")}`);
  if (!existsSync(new URL("../public/ezan.mp3", import.meta.url))) warn("public/ezan.mp3 is missing: the adhan button will show a warning until you add a recording you have the rights to use.");
  if (/\bfaith-time\b/.test(read(".firebaserc"))) warn(".firebaserc still points to the default project id 'faith-time' (change it if your Firebase project id differs).");
}

console.log(`\n${passed} checks passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
