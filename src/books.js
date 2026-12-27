// Faith & Time — sacred-text reader.
// Every book is an adapter with two methods:
//   prepare(lang, edition) -> { sections?, chapters?, editions, edition, notice? }   (what can be picked)
//   load({ lang, edition, section, chapter, orig })  -> { title?, verses:[{n,o,x,t,h}], dirT, langT, dirO, langO, credit:[...] }
// Texts are rendered with textContent only (never innerHTML), so remote data cannot inject markup.
import { BOOKS, BOOK_NAMES, QURAN_ED, QURAN_ORIGINAL, TANAKH, SEFARIA_LANG, LANG_CODES, RTL_LANGS } from "./books-data.js";
import { RENK } from "./i18n.js";

const QURAN_CDN = ["https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/", "https://fastly.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/", "https://raw.githubusercontent.com/fawazahmed0/quran-api/1/editions/"];
const HELLO = "https://bible.helloao.org/api";
const SEFARIA = "https://www.sefaria.org/api/v3/texts/";
const BANIDB = "https://api.banidb.com/v2/angs/";

const cache = new Map();
async function getJSON(urls, timeout = 15000) {
  const list = Array.isArray(urls) ? urls : [urls], key = list[0];
  if (cache.has(key)) return cache.get(key);
  let err = new Error("no url");
  for (const u of list) {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), timeout);
    try {
      const r = await fetch(u, { signal: ctl.signal });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const j = await r.json();
      cache.set(key, j);
      return j;
    } catch (e) { err = e; } finally { clearTimeout(timer); }
  }
  throw err;
}

const range = n => Array.from({ length: n }, (_, i) => i + 1);
const ED_LANG = { tur: "tr", eng: "en", zho: "zh", hin: "hi", spa: "es", fra: "fr", ara: "ar", ben: "bn", por: "pt", rus: "ru", urd: "ur", ind: "id", deu: "de", jpn: "ja", kor: "ko" };
const normLang = tag => { const b = String(tag || "").toLowerCase().split(/[-_]/)[0]; return Object.keys(LANG_CODES).find(k => LANG_CODES[k].includes(b)) || b; };
const dirOf = l => (RTL_LANGS.includes(l) ? "rtl" : "ltr");
const plain = s => String(s ?? "").replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").trim();
const link = (a, href) => ({ a, href });

// ---------- Quran ----------
const quran = {
  async prepare(lang, edition) {
    const surahs = await getJSON("books/quran/surahs.json");
    const editions = (QURAN_ED[lang] || QURAN_ED.en).map(([v, label]) => ({ v, label }));
    return {
      chapters: surahs.map(s => ({ v: s.n, label: `${s.n}. ${s.name} · ${s.ar} (${s.v})` })),
      editions, edition: editions.some(e => e.v === edition) ? edition : editions[0].v,
      notice: QURAN_ED[lang] ? null : "dilYok"
    };
  },
  async load({ edition, chapter, orig }) {
    const get = id => getJSON(QURAN_CDN.map(b => `${b}${id}/${chapter}.json`));
    const [tr, ar] = await Promise.all([get(edition), orig ? get(QURAN_ORIGINAL) : null]);
    const o = ar ? Object.fromEntries(ar.chapter.map(v => [v.verse, v.text])) : {};
    const lang = ED_LANG[edition.slice(0, 3)] || "en";
    return {
      verses: tr.chapter.map(v => ({ n: v.verse, t: v.text, o: o[v.verse] || "" })),
      dirT: dirOf(lang), langT: lang, dirO: "rtl", langO: "ar",
      credit: ["Arabic: King Fahd Complex (Uthmani, Hafs) · ", "data: ", link("fawazahmed0/quran-api", "https://github.com/fawazahmed0/quran-api"), " · edition: " + edition]
    };
  }
};

// ---------- Bible (bible.helloao.org: free-to-use and public-domain translations) ----------
const bible = {
  async prepare(lang, edition) {
    const all = (await getJSON(`${HELLO}/available_translations.json`)).translations || [];
    let cand = all.filter(x => normLang(x.language) === lang), notice = null;
    if (!cand.length) { cand = all.filter(x => normLang(x.language) === "en"); notice = "dilYok"; }
    if (!cand.length) throw new Error("no translations");
    cand = cand.slice(0, 60);
    const chosen = cand.find(x => x.id === edition) || cand[0];
    const books = (await getJSON(`${HELLO}/${chosen.id}/books.json`)).books || [];
    return {
      sections: books.map(b => ({ v: b.id, label: b.name || b.commonName, chapters: b.numberOfChapters })),
      editions: cand.map(x => ({ v: x.id, label: x.name || x.englishName || x.id, meta: x })),
      edition: chosen.id, notice
    };
  },
  async load({ edition, section, chapter }, meta) {
    const j = await getJSON(`${HELLO}/${edition}/${section}/${chapter}.json`);
    const tr = (meta.editions.find(e => e.v === edition) || {}).meta || j.translation || {};
    const lang = normLang(tr.language);
    const verses = []; let heading = null;
    for (const c of j.chapter.content || []) {
      if (c.type === "heading") heading = (c.content || []).join(" ");
      else if (c.type === "verse") {
        const text = (c.content || []).map(x => typeof x === "string" ? x : x && x.text ? (x.poem ? "\n" : "") + x.text : "").join("").replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
        verses.push({ n: c.number, t: text, h: heading }); heading = null;
      }
    }
    return {
      verses, dirT: tr.textDirection === "rtl" ? "rtl" : dirOf(lang), langT: lang,
      credit: [`${tr.name || tr.englishName || edition} · `, tr.licenseUrl ? link("license", tr.licenseUrl) : "", " · ", link("bible.helloao.org", "https://bible.helloao.org")]
    };
  }
};

// ---------- Tanakh (Sefaria) ----------
const tanakh = {
  async prepare(lang) {
    const sl = SEFARIA_LANG[lang];
    const editions = [{ v: sl || "english", label: sl ? sl[0].toUpperCase() + sl.slice(1) : "English" }];
    return { sections: TANAKH.map((b, i) => ({ v: String(i), label: `${b[1]} · ${b[2]}`, chapters: b[3] })), editions, edition: editions[0].v, notice: sl ? null : "dilYok" };
  },
  async load({ edition, section, chapter, orig }) {
    const b = TANAKH[+section], ref = `${b[0].replace(/ /g, "_")}.${chapter}`;
    const url = `${SEFARIA}${ref}?version=source&version=${encodeURIComponent(edition)}&return_format=text_only&fill_in_missing_segments=1`;
    const j = await getJSON(url, 20000), vs = j.versions || [];
    const src = vs.find(v => v.isSource || v.actualLanguage === "he" || v.language === "he") || vs[0];
    const trv = vs.find(v => v !== src) || null;
    const flat = x => (Array.isArray(x) ? x.flat(Infinity) : x == null ? [] : [x]).map(plain);
    const hs = src ? flat(src.text) : [], ts = trv ? flat(trv.text) : [];
    const n = Math.max(hs.length, ts.length);
    if (!n) throw new Error("empty");
    const lang = trv ? (trv.actualLanguage || trv.language || "en") : "en";
    return {
      verses: range(n).map(i => ({ n: i, o: orig ? hs[i - 1] || "" : "", t: ts[i - 1] || (trv ? "" : "") })),
      dirT: dirOf(lang), langT: lang, dirO: "rtl", langO: "he",
      credit: ["Sefaria · ", src ? `${src.versionTitle || "source"} (${src.license || "—"})` : "", trv ? " · " + `${trv.versionTitle || ""} (${trv.license || "—"})` : "", " · ", link("sefaria.org", "https://www.sefaria.org")]
    };
  }
};

// ---------- Bhagavad Gita (gita/gita dataset, bundled) ----------
const gita = {
  async prepare(lang, edition) {
    const idx = await getJSON("books/gita/index.json");
    const editions = [{ v: "en", label: "English — Swami Sivananda" }, { v: "hi", label: "हिन्दी — Swami Tejomayananda" }];
    const want = edition && editions.some(e => e.v === edition) ? edition : lang === "hi" ? "hi" : "en";
    return { chapters: idx.map(c => ({ v: c.n, label: `${c.n}. ${c.tr} · ${c.sa} — ${c.en} (${c.v})` })), editions, edition: want, notice: lang === "en" || lang === "hi" ? null : "dilYok" };
  },
  async load({ edition, chapter, orig }) {
    const d = await getJSON(`books/gita/${chapter}.json`);
    return {
      title: `${d.name.sa} — ${d.name.en}`,
      verses: d.verses.map(v => ({ n: v.n, o: orig ? v.sa : "", x: orig ? v.tr : "", t: v[edition] || v.en })),
      dirT: "ltr", langT: edition, dirO: "ltr", langO: "sa",
      credit: ["Sanskrit & IAST: ", link("gita/gita", "https://github.com/gita/gita"), " (Unlicense) · English: Swami Sivananda · Hindi: Swami Tejomayananda"]
    };
  }
};

// ---------- Dhammapada (SuttaCentral bilara-data, CC0, bundled) ----------
const dhammapada = {
  async prepare(lang, edition) {
    const idx = await getJSON("books/dhammapada/index.json");
    const editions = [{ v: "en", label: "English — Bhikkhu Sujato" }, { v: "de", label: "Deutsch — Sabbamitta" }];
    const want = edition && editions.some(e => e.v === edition) ? edition : lang === "de" ? "de" : "en";
    return { chapters: idx.map(c => ({ v: c.n, label: `${c.n}. ${c.pli} — ${c.en} (${c.from}–${c.to})` })), editions, edition: want, notice: lang === "en" || lang === "de" ? null : "dilYok" };
  },
  async load({ edition, chapter, orig }) {
    const d = await getJSON(`books/dhammapada/${chapter}.json`);
    return {
      title: `${d.title.pli} — ${d.title[edition] || d.title.en}`,
      verses: d.verses.map(v => ({ n: v.n, o: orig ? v.pli : "", t: v[edition] || v.en })),
      dirT: "ltr", langT: edition, dirO: "ltr", langO: "pi", pre: true,
      credit: ["SuttaCentral · Pāli: Mahāsaṅgīti · ", edition === "de" ? "Deutsch: Sabbamitta" : "English: Bhikkhu Sujato", " · CC0 · ", link("suttacentral.net", "https://suttacentral.net")]
    };
  }
};

// ---------- Guru Granth Sahib (BaniDB) ----------
const firstText = o => {
  if (o == null) return "";
  if (typeof o === "string") return o;
  if (typeof o === "object") {
    for (const k of ["default", "unicode", "text"]) if (typeof o[k] === "string") return o[k];
    for (const k of Object.keys(o)) { const s = firstText(o[k]); if (s) return s; }
  }
  return "";
};
const ggs = {
  async prepare(lang, edition) {
    const editions = [{ v: "en", label: "English" }, { v: "es", label: "Español" }];
    const want = edition && editions.some(e => e.v === edition) ? edition : lang === "es" ? "es" : "en";
    return { chapters: range(1430).map(n => ({ v: n, label: `Ang ${n}` })), editions, edition: want, notice: lang === "en" || lang === "es" ? null : "dilYok" };
  },
  async load({ edition, chapter, orig }) {
    const j = await getJSON(`${BANIDB}${chapter}/G`);
    const lines = j.page || j.verses || [];
    if (!lines.length) throw new Error("empty");
    const pick = l => {
      const tr = l.translation && l.translation[edition];
      if (!tr) return "";
      if (typeof tr === "string") return tr;
      for (const k of ["bdb", "ms", "ssk", "sn", "ss"]) if (tr[k]) return firstText(tr[k]);
      return firstText(tr);
    };
    return {
      verses: lines.map((l, i) => ({ n: i + 1, o: orig ? firstText(l.verse && (l.verse.unicode || l.verse.gurmukhi)) : "", t: pick(l) })),
      dirT: "ltr", langT: edition, dirO: "ltr", langO: "pa-Guru",
      credit: ["Ang " + chapter + " · ", link("BaniDB (Khalis Foundation)", "https://www.banidb.com")]
    };
  }
};

// ---------- Tao Te Ching (James Legge 1891, public domain; bundled) ----------
const tao = {
  async prepare(lang) {
    return { chapters: range(81).map(n => ({ v: n, label: `${n}` })), editions: [{ v: "en", label: "English — James Legge (1891)" }], edition: "en", notice: lang === "en" ? null : "dilYok" };
  },
  async load({ chapter }) {
    const all = await getJSON("books/tao/legge.json"), c = all[chapter - 1];
    return {
      verses: c.blocks.map((b, i) => ({ n: i ? "" : chapter, t: b.p || b.poem, poem: !!b.poem })),
      dirT: "ltr", langT: "en", pre: true,
      credit: ["James Legge (1891), public domain · ", link("Standard Ebooks", "https://standardebooks.org/ebooks/laozi/tao-te-ching/james-legge")]
    };
  }
};

const ADAPTERS = { quran, bible, tanakh, gita, dhammapada, ggs, tao };

// ---------- interface ----------
export function initBooks(ctx) {
  const { $, t, getLang, getRel, langs } = ctx;
  const store = { get: () => { try { return JSON.parse(localStorage.getItem("ft_read")) || {}; } catch { return {}; } }, set: v => { try { localStorage.setItem("ft_read", JSON.stringify(v)); } catch { /* private mode */ } } };
  const saved = store.get();
  const st = { book: saved.book || "", section: saved.section ?? null, chapter: saved.chapter || 1, edition: saved.edition || null, readLang: getLang(), orig: saved.orig !== false, size: saved.size || 1.05 };
  let userBook = !!saved.ub, meta = null, req = 0;
  const persist = () => store.set({ book: st.book, ub: userBook, section: st.section, chapter: st.chapter, edition: st.edition, orig: st.orig, size: st.size });

  const box = $("kMetin"), fill = (sel, items, value) => { sel.replaceChildren(...items.map(i => new Option(i.label, i.v))); sel.value = String(value); if (sel.value !== String(value) && sel.options.length) sel.selectedIndex = 0; };
  const bookName = id => (BOOK_NAMES[id] || {})[getLang()] || BOOK_NAMES[id].en;

  function chips() {
    const wrap = $("kitapCipler"); wrap.replaceChildren();
    const mine = getRel(), order = [...BOOKS].sort((a, b) => (b.rel === mine) - (a.rel === mine));
    order.forEach(b => {
      const el = document.createElement("button"); el.type = "button"; el.className = "cip" + (b.id === st.book ? " on" : "");
      el.style.setProperty("--r", RENK[b.rel] || "#fff");
      const dot = document.createElement("i"); el.append(dot, bookName(b.id));
      el.onclick = () => { userBook = true; st.book = b.id; st.section = null; st.chapter = 1; st.edition = null; chips(); persist(); load(); };
      wrap.append(el);
    });
  }

  function langSelect() {
    const sel = $("kDil"); sel.replaceChildren(...Object.entries(langs).map(([k, n]) => new Option(n, k))); sel.value = st.readLang;
  }

  function status(msg, retry) {
    box.replaceChildren();
    const p = document.createElement("p"); p.className = "bos"; p.textContent = msg; box.append(p);
    if (retry) { const b = document.createElement("button"); b.className = "ikincil"; b.textContent = t("tekrar"); b.onclick = () => load(); box.append(b); }
  }

  function sectionChapters() {
    if (meta.sections) { const s = meta.sections.find(x => String(x.v) === String(st.section)) || meta.sections[0]; return range(s.chapters); }
    return meta.chapters.map(c => c.v);
  }

  function selects() {
    const hasSec = !!meta.sections;
    $("kSecWrap").hidden = !hasSec;
    if (hasSec) {
      if (!meta.sections.some(s => String(s.v) === String(st.section))) st.section = meta.sections[0].v;
      fill($("kSec"), meta.sections, st.section);
    }
    const list = hasSec ? range((meta.sections.find(x => String(x.v) === String(st.section)) || meta.sections[0]).chapters).map(n => ({ v: n, label: String(n) })) : meta.chapters;
    if (!list.some(c => c.v === st.chapter)) st.chapter = list[0].v;
    fill($("kBolum"), list, st.chapter);
    fill($("kSurum"), meta.editions, st.edition);
    $("kSurumWrap").hidden = meta.editions.length < 2;
  }

  function render(d) {
    box.replaceChildren();
    if (meta.notice) { const n = document.createElement("p"); n.className = "kt-not"; n.textContent = t(meta.notice); box.append(n); }
    if (d.title) { const h = document.createElement("h3"); h.className = "kt-baslik"; h.textContent = d.title; box.append(h); }
    const frag = document.createDocumentFragment();
    for (const v of d.verses) {
      if (v.h) { const h = document.createElement("h4"); h.textContent = v.h; frag.append(h); }
      const row = document.createElement("div"); row.className = "kv" + (d.pre || v.poem ? " pre" : "");
      const num = document.createElement("span"); num.className = "kn"; num.textContent = v.n === "" ? "" : String(v.n);
      const body = document.createElement("div"); body.className = "kb";
      if (st.orig && v.o) { const o = document.createElement("div"); o.className = "ko"; o.dir = d.dirO || "ltr"; o.lang = d.langO || ""; o.textContent = v.o; body.append(o); }
      if (st.orig && v.x) { const x = document.createElement("div"); x.className = "kx"; x.lang = "sa-Latn"; x.textContent = v.x; body.append(x); }
      if (v.t) { const x = document.createElement("div"); x.className = "kt"; x.dir = d.dirT || "ltr"; x.lang = d.langT || ""; x.textContent = v.t; body.append(x); }
      row.append(num, body); frag.append(row);
    }
    box.append(frag);
    const src = $("kKaynak"); src.replaceChildren(document.createTextNode(t("kaynak") + ": "));
    for (const c of d.credit || []) {
      if (!c) continue;
      if (typeof c === "string") src.append(document.createTextNode(c));
      else { const a = document.createElement("a"); a.href = c.href; a.target = "_blank"; a.rel = "noopener"; a.textContent = c.a; src.append(a); }
    }
    box.scrollTop = 0;
  }

  async function load() {
    const my = ++req, ad = ADAPTERS[st.book];
    status(t("yukleniyor"));
    try {
      meta = await ad.prepare(st.readLang, st.edition);
      if (my !== req) return;
      st.edition = meta.edition; selects();
      const data = await ad.load({ lang: st.readLang, edition: st.edition, section: st.section, chapter: st.chapter, orig: st.orig }, meta);
      if (my !== req) return;
      render(data); persist();
    } catch (e) {
      if (my === req) status(t("yuklenemedi"), true);
    }
  }

  function step(dir) {
    if (!meta) return;
    const cs = sectionChapters(), i = cs.indexOf(st.chapter) + dir;
    if (i >= 0 && i < cs.length) st.chapter = cs[i];
    else if (meta.sections) {
      const si = meta.sections.findIndex(s => String(s.v) === String(st.section)) + dir;
      if (si < 0 || si >= meta.sections.length) return;
      st.section = meta.sections[si].v; st.chapter = dir > 0 ? 1 : meta.sections[si].chapters;
    } else return;
    persist(); load();
  }

  $("kSec").onchange = e => { st.section = e.target.value; st.chapter = 1; persist(); load(); };
  $("kBolum").onchange = e => { st.chapter = +e.target.value; persist(); load(); };
  $("kSurum").onchange = e => { st.edition = e.target.value; persist(); load(); };
  $("kDil").onchange = e => { st.readLang = e.target.value; st.edition = null; load(); };
  $("kOrj").checked = st.orig;
  $("kOrj").onchange = e => { st.orig = e.target.checked; persist(); load(); };
  $("kOnce").onclick = () => step(-1);
  $("kSonra").onclick = () => step(1);
  const size = d => { st.size = Math.max(.85, Math.min(1.8, +(st.size + d).toFixed(2))); box.style.setProperty("--kt-size", st.size + "rem"); persist(); };
  $("kKucuk").onclick = () => size(-.1);
  $("kBuyuk").onclick = () => size(.1);
  box.style.setProperty("--kt-size", st.size + "rem");

  const pickDefault = () => {
    if (userBook && st.book) return;
    const mine = BOOKS.find(b => b.rel === getRel());
    st.book = (mine || BOOKS[0]).id;
  };
  pickDefault();

  return {
    start() { chips(); langSelect(); load(); },
    onLanguage() { st.readLang = getLang(); st.edition = null; chips(); langSelect(); load(); },
    onProfile() { const before = st.book; pickDefault(); chips(); if (before !== st.book) { st.section = null; st.chapter = 1; st.edition = null; persist(); load(); } }
  };
}
