// Faith & Time — main application: clock, international calendar, sacred texts, day-cycle sky, optional cloud registration.
import { DILLER, SAG_SOL, ANAHTAR, CEV, HAVA, GUNES6, DIN_AD, RENK, MEZHEPLER } from "./i18n.js";
import { ANAHTAR_EK, CEV_EK } from "./i18n2.js";
import { SEHIRLER, ILCELER } from "./places.js";
import { OLAYLAR } from "./events.js";
import { yilOlaylari, isoUTC, addDays, iki } from "./calc.js";
import { createSky } from "./sky.js";
import { initBooks } from "./books.js";
import { initReligions } from "./religions.js";
import { cloudReady, saveRegistration, deleteRegistration, MIN_CLOUD_AGE } from "./cloud.js";

const $ = id => document.getElementById(id);
const depo = {
  oku(k){ try { return localStorage.getItem(k); } catch { return null; } },
  yaz(k, v){ try { localStorage.setItem(k, v); return true; } catch { return false; } },
  sil(k){ try { localStorage.removeItem(k); } catch { /* private mode */ } }
};
const sky = createSky($("sky"));
let books = null;
let dinBilgi;

// ---------- DİL ----------
const DESTEKLI = Object.keys(DILLER);
const dilTahmini = () => {
  const s = depo.oku("ft_lang"); if (DESTEKLI.includes(s)) return s;
  const n = String(navigator.language || "en").toLowerCase().split("-")[0];
  return DESTEKLI.includes(n) ? n : "en";
};
let dil = dilTahmini();
const CEVD = {}, HAVAD = {}, GUN6D = {}, IDX = {};
for (const k in CEV) CEVD[k] = CEV[k].split("|").concat(CEV_EK[k] || CEV_EK.en);
for (const k in HAVA) HAVAD[k] = HAVA[k].split("|");
for (const k in GUNES6) GUN6D[k] = GUNES6[k].split("|");
ANAHTAR.concat(ANAHTAR_EK).forEach((k, i) => IDX[k] = i);
const t = k => (CEVD[dil] || CEVD.en)[IDX[k]] || CEVD.en[IDX[k]];
const KOD = () => dil === "zh" ? "zh-CN" : dil;
const LOC = () => KOD() + "-u-nu-latn";
const dinAdi = d => (DIN_AD[d] || DIN_AD.none)[dil] || DIN_AD[d].en;

// ---------- PROFİL (cihazda saklanır; buluta yalnızca açık onayla gider) ----------
let profil = null;   // {ad, soyad, yas, din, mezhep}
try { profil = JSON.parse(depo.oku("ft_profil")); } catch { profil = null; }
const bulutOnayi = () => depo.oku("ft_onay") === "1";
const zamanAsimi = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("timeout")), ms))]);
let bildirimZamani = 0;
function bildir(metin){
  $("konumMesaj").textContent = metin;
  clearTimeout(bildirimZamani);
  bildirimZamani = setTimeout(() => { if ($("konumMesaj").textContent === metin) $("konumMesaj").textContent = ""; }, 6000);
}
const dinKodu = () => profil && profil.din && profil.din !== "none" ? profil.din : "none";
const mezhepGrubu = () => { const m = profil && (MEZHEPLER[profil.din] || []).find(x => x[0] === profil.mezhep); return m ? m[1] : null; };
const mezhepAdi = m => dil === "tr" ? m[2] : m[3];

// ---------- ZAMAN ----------
let konum, saatDilimi = "Europe/Istanbul", vakit = null, istekNo = 0;

function simdi(){
  const p = {};
  new Intl.DateTimeFormat("en-GB", {timeZone: saatDilimi, year:"numeric", month:"2-digit", day:"2-digit", hour:"2-digit", minute:"2-digit", second:"2-digit", hourCycle:"h23"})
    .formatToParts(new Date()).forEach(x => p[x.type] = x.value);
  return { gun: `${p.year}-${p.month}-${p.day}`, saniye: p.hour*3600 + p.minute*60 + +p.second, saat: `${p.hour}:${p.minute}:${p.second}` };
}

const ALT_TAKVIM = {islam:"islamic-umalqura", judaism:"hebrew", buddhism:"buddhist", hindu:"indian", eastasian:"chinese"};
function altTarihYaz(){
  const ta = ALT_TAKVIM[dinKodu()];
  if (!ta){ $("hicri").textContent = ""; return; }
  try {
    const kayma = dinKodu() === "islam" ? +$("hicriKayma").value : 0;
    $("hicri").textContent = new Intl.DateTimeFormat(`${KOD()}-u-ca-${ta}-nu-latn`, {timeZone: saatDilimi, day:"numeric", month:"long", year:"numeric"}).format(Date.now() + kayma * 864e5);
  } catch { $("hicri").textContent = ""; }
}

function saatiGuncelle(){
  const s = simdi();
  $("saat").textContent = s.saat;
  $("tarih").textContent = new Date().toLocaleDateString(LOC(), {timeZone: saatDilimi, weekday:"long", day:"numeric", month:"long", year:"numeric"});
  if (vakit){
    if (vakit.gun !== s.gun){ vakit = null; yukle(); altTarihYaz(); takvimiCiz(); }
    else { geriSayimiGuncelle(s); ezanKontrol(s); }
  }
  skyBarGuncelle();
}

// ---------- GÜN DÖNGÜSÜ ÇUBUĞU ----------
let skyOnizleme = null;   // null = canlı; sayı = o yerel dakikaya önizleme
function skyBarGuncelle(){
  if (skyOnizleme != null) return;
  const sn = simdi().saniye;
  $("skyScrub").value = Math.floor(sn / 60);
  $("skyTime").textContent = hhmm(sn);
}
$("skyScrub").oninput = e => {
  skyOnizleme = +e.target.value;
  $("skyTime").textContent = hhmm(skyOnizleme * 60);
  sky.setTime(Date.now() - simdi().saniye * 1000 + skyOnizleme * 60000);
};
$("skyLive").onclick = () => { skyOnizleme = null; sky.setTime(null); skyBarGuncelle(); };

// ---------- VAKİTLER ----------
const saniyeye = tm => { const [s, d] = tm.slice(0, 5).split(":").map(Number); return s*3600 + d*60; };
const sinir = x => Math.max(0, Math.min(86399, Math.round(x)));
const hhmm = sn => `${iki(Math.floor(sn/3600))}:${iki(Math.floor(sn%3600/60))}`;

function turet(mod, R, S){
  const N = (R + S) / 2, D = S - R, gece = 86400 - D;
  const l = mod === "christian" ? [R, R + D/4, N, R + D*3/4, S, S + gece/4]
    : mod === "hindu" ? [R - 5760, R, N, N + D/4, S, S + 2880]
    : mod === "judaism" ? [R - 4320, R, N, N + 1800, S, S + 3000]
    : [R - 2700, R, N, N + D/4, S, S + 5400];
  return l.map(sinir);
}

function etiketler(mod){
  if (mod === "islam") return dil === "tr" ? ["İmsak","Güneş","Öğle","İkindi","Akşam","Yatsı"]
    : (dil === "ar" || dil === "ur") ? ["الفجر","الشروق","الظهر","العصر","المغرب","العشاء"]
    : ["Fajr", t("sunrise"), "Dhuhr", "Asr", "Maghrib", "Isha"];
  if (mod === "christian") return ["Lauds","Terce","Sext","None","Vespers","Compline"];
  if (mod === "hindu") return ["Brahma Muhurta","Sūryodaya","Madhyāhna","Aparāhna","Sandhyā","Pradoṣa"];
  if (mod === "judaism") return ["Alot HaShachar","Netz HaChama","Chatzot","Mincha Gedola","Shkiah","Tzeit HaKochavim"];
  return GUN6D[dil] || GUN6D.en;
}

async function json(url){ const r = await fetch(url); if (!r.ok) throw new Error(r.status); return r.json(); }
const konumQ = () => `latitude=${konum.enlem}&longitude=${konum.boylam}`;

async function vakitleriYukle(no){
  const mod = dinKodu();
  try {
    let gun = simdi().gun, sn, yarinIlk;
    if (mod === "islam"){
      const al = g => { const [y,a,d] = g.split("-"); return json(`https://api.aladhan.com/v1/timings/${d}-${a}-${y}?${konumQ()}&method=13`); };
      const yarinki = g => { const d = new Date(g + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0,10); };
      let bugun = (await al(gun)).data;
      if (no !== istekNo) return;
      saatDilimi = bugun.meta.timezone;
      if (simdi().gun !== gun){ gun = simdi().gun; bugun = (await al(gun)).data; }
      const yarin = (await al(yarinki(gun))).data;
      if (no !== istekNo) return;
      sn = ["Fajr","Sunrise","Dhuhr","Asr","Maghrib","Isha"].map(k => saniyeye(bugun.timings[k]));
      yarinIlk = saniyeye(yarin.timings.Fajr);
    } else {
      const v = await json(`https://api.open-meteo.com/v1/forecast?${konumQ()}&daily=sunrise,sunset&timezone=auto&forecast_days=3`);
      if (no !== istekNo) return;
      saatDilimi = v.timezone || saatDilimi;
      gun = simdi().gun;
      let i = v.daily.time.indexOf(gun); if (i < 0) i = 0;
      const g = x => saniyeye(x.slice(11, 16)), d = v.daily;
      sn = turet(mod, g(d.sunrise[i]), g(d.sunset[i]));
      yarinIlk = turet(mod, g(d.sunrise[i + 1] || d.sunrise[i]), g(d.sunset[i + 1] || d.sunset[i]))[0];
      if (mod === "judaism"){
        try {
          const z = (await json(`https://www.hebcal.com/zmanim?cfg=json&${konumQ()}&tzid=${encodeURIComponent(saatDilimi)}&date=${gun}`)).times;
          ["alotHaShachar","sunrise","chatzot","minchaGedola","sunset","tzeit85deg"].forEach((k, j) => { if (z && z[k]) sn[j] = saniyeye(z[k].slice(11, 16)); });
        } catch {}
        if (no !== istekNo) return;
      }
    }
    vakit = {gun, mod, sn, yarinIlk};
    altTarihYaz();
    geriSayimiGuncelle(simdi());
  } catch {
    if (no === istekNo) $("geriSayim").textContent = t("bilgiHatasi");
  }
}

const GOKYUZU = [["#2a2455","#6d5a8e"],["#2f6690","#b9785a"],["#14538a","#2384a8"],["#155a73","#8a7a45"],["#5b2a4e","#b55a3c"],["#0d1730","#2c4270"]];
let sonCizim = "";

function geriSayimiGuncelle(s){
  if (!vakit) return;
  const ad = etiketler(vakit.mod);
  let sira = vakit.sn.findIndex(x => x > s.saniye), kalan, sonrakiAd;
  if (sira === -1){ kalan = 86400 - s.saniye + vakit.yarinIlk; sonrakiAd = ad[0]; sira = 0; }
  else { kalan = vakit.sn[sira] - s.saniye; sonrakiAd = ad[sira]; }
  const aktif = (sira + 5) % 6;

  const imza = [vakit.mod, dil, vakit.gun, aktif].join("|");
  if (imza !== sonCizim){
    sonCizim = imza;
    $("vakitler").replaceChildren(...vakit.sn.map((x, i) => {
      const li = document.createElement("li");
      if (i === aktif) li.className = "aktif";
      const a = document.createElement("span"), b = document.createElement("strong");
      a.textContent = ad[i]; b.textContent = hhmm(x);
      li.append(a, b);
      return li;
    }));
    $("cizelge").replaceChildren(...vakit.sn.map(x => { const i = document.createElement("i"); i.style.left = (x / 864) + "%"; return i; }));
    $("gok").style.setProperty("--gok1", GOKYUZU[aktif][0]);
    $("gok").style.setProperty("--gok2", GOKYUZU[aktif][1]);
  }
  let nokta = $("cizelge").querySelector("b");
  if (!nokta){ nokta = document.createElement("b"); $("cizelge").append(nokta); }
  nokta.style.left = (s.saniye / 864) + "%";
  const buyuk = document.createElement("strong");
  buyuk.textContent = `${iki(Math.floor(kalan/3600))}:${iki(Math.floor(kalan%3600/60))}:${iki(kalan%60)}`;
  $("geriSayim").replaceChildren(dil === "tr" ? `${sonrakiAd} ${t("vaktineKalan")}` : `${sonrakiAd} · ${t("vaktineKalan")}`, buyuk);
}

// ---------- EZAN SESİ (yalnızca İslam profili) ----------
let sesAcik = false, sonEzan = "";
function ezanCal(){
  $("ezan").currentTime = 0;
  $("ezan").play().catch(() => $("sesMesaj").textContent = "⚠ ezan.mp3");
}
function ezanKontrol(s){
  if (!sesAcik || vakit.mod !== "islam") return;
  const ad = etiketler("islam");
  vakit.sn.forEach((x, i) => {
    if (i === 1) return;   // güneş vaktinde ezan okunmaz
    const fark = s.saniye - x, anahtar = s.gun + i;
    if (fark >= 0 && fark < 60 && sonEzan !== anahtar){ sonEzan = anahtar; $("sesMesaj").textContent = ad[i]; ezanCal(); }
  });
}
$("ses").onclick = () => {
  sesAcik = !sesAcik;
  $("ses").textContent = t("ses") + (sesAcik ? " ✓" : "");
  $("sesMesaj").textContent = "";
  if (sesAcik) ezanCal(); else $("ezan").pause();
};
$("durdur").onclick = () => $("ezan").pause();

// ---------- HAVA DURUMU ----------
const HAVA_IKON = ["☀️","🌤️","☁️","🌫️","🌦️","🌧️","🌨️","🌧️","🌨️","⛈️"];
function havaIdx(k){ return k === 0 ? 0 : k <= 2 ? 1 : k === 3 ? 2 : k <= 48 ? 3 : k <= 57 ? 4 : k <= 67 ? 5 : k <= 77 ? 6 : k <= 82 ? 7 : k <= 86 ? 8 : 9; }
const havaAd = k => (HAVAD[dil] || HAVAD.en)[havaIdx(k)];
let sonHava = null;

async function havaYukle(no){
  try {
    const v = await json(`https://api.open-meteo.com/v1/forecast?${konumQ()}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=5`);
    if (no !== istekNo) return;
    sonHava = v; havaCiz(); sky.setWeather(v.current.weather_code);
  } catch {
    if (no === istekNo) $("hava").textContent = t("bilgiHatasi");
  }
}
function havaCiz(){
  const v = sonHava; if (!v) return;
  const c = v.current;
  $("hava").innerHTML = `<div class="simdi"><div class="ikon">${HAVA_IKON[havaIdx(c.weather_code)]}</div><div><div class="derece">${Math.round(c.temperature_2m)}°C</div><div>${havaAd(c.weather_code)}</div></div></div>
    <p class="soluk">${t("hissedilen")} ${Math.round(c.apparent_temperature)}°C · ${t("nem")} %${Math.round(c.relative_humidity_2m)} · ${t("ruzgar")} ${Math.round(c.wind_speed_10m)} km/h</p>`;
  $("gunler").innerHTML = v.daily.time.map((d, i) => {
    const gunAdi = new Date(d + "T12:00:00Z").toLocaleDateString(LOC(), {weekday:"long", timeZone:"UTC"});
    return `<div>${gunAdi}<span title="${havaAd(v.daily.weather_code[i])}">${HAVA_IKON[havaIdx(v.daily.weather_code[i])]}</span><strong>${Math.round(v.daily.temperature_2m_max[i])}° / ${Math.round(v.daily.temperature_2m_min[i])}°</strong></div>`;
  }).join("");
}

// ---------- ŞEHİR VE KONUM ----------
function yukle(){
  const no = ++istekNo;
  vakitleriYukle(no);
  havaYukle(no);
}
function konumDegistir(yeni){
  konum = yeni; vakit = null; sonCizim = "";
  sky.setLocation(+yeni.enlem, +yeni.boylam);
  $("geriSayim").textContent = $("hava").textContent = t("yukleniyor");
  $("vakitler").replaceChildren(); $("cizelge").replaceChildren(); $("gunler").replaceChildren(); $("hicri").textContent = "";
  yukle();
}
const ilKaydi = ad => SEHIRLER.find(x => x[0] === ad) || SEHIRLER.find(x => x[0] === "İstanbul");
function ilceleriDoldur(il){
  if (!ILCELER[il]){ $("ilce").replaceChildren(); return; }
  $("ilce").replaceChildren(new Option(t("merkez"), ""), ...ILCELER[il].split("|").filter(x => x !== "Merkez").map(x => new Option(x, x)));
}
async function ilceKonumu(il, ilce){
  const anahtar = `ft_k_${il}_${ilce}`;
  try { const k = JSON.parse(depo.oku(anahtar)); if (k) return k; } catch {}
  const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=tr&q=${encodeURIComponent(ilce + ", " + il)}`);
  if (!r.ok) throw new Error(r.status);
  const [s] = await r.json();
  if (!s) throw new Error("bulunamadı");
  const k = {enlem: (+s.lat).toFixed(4), boylam: (+s.lon).toFixed(4)};
  depo.yaz(anahtar, JSON.stringify(k));
  return k;
}
let yerAdi = "", seciliIl = "İstanbul", seciliIlce = "";
async function yerSec(ilAdi, ilce){
  const [il, enlem, boylam] = ilKaydi(ilAdi);
  if ($("il").value !== il || !$("ilce").options.length){ $("il").value = il; ilceleriDoldur(il); }
  $("ilce").value = ilce;
  if ($("ilce").selectedIndex < 0){ $("ilce").selectedIndex = 0; ilce = ""; }
  seciliIl = il; seciliIlce = ilce;
  depo.yaz("ft_sehir", il); depo.yaz("ft_ilce", ilce); depo.sil("ft_dunya");
  $("konumMesaj").textContent = "";
  const no = ++istekNo;
  vakit = null;
  let hedef = {enlem, boylam}, ad = il;
  if (ilce){
    $("geriSayim").textContent = t("yukleniyor");
    try { hedef = await ilceKonumu(il, ilce); ad = `${ilce}, ${il}`; }
    catch { if (no === istekNo) $("konumMesaj").textContent = `${ilce}: ${t("bilgiHatasi")}`; }
  }
  if (no !== istekNo) return;
  yerAdi = ad;
  $("yer").textContent = ad;
  konumDegistir(hedef);
}
SEHIRLER.forEach(([ad]) => $("il").add(new Option(ad, ad)));
$("il").onchange = e => yerSec(e.target.value, "");
$("ilce").onchange = e => yerSec($("il").value, e.target.value);
// Any place in the world: a searched city or a GPS fix (the province pickers above stay for Türkiye).
function dunyaYeri(ad, enlem, boylam, gps){
  ++istekNo; vakit = null;
  $("il").selectedIndex = -1; $("ilce").replaceChildren();
  seciliIl = ""; seciliIlce = "";
  yerAdi = ad; $("yer").textContent = ad; $("konumMesaj").textContent = "";
  depo.yaz("ft_dunya", JSON.stringify({ad, enlem, boylam, gps: !!gps}));
  konumDegistir({enlem, boylam});
}
function gpsIste(sessiz){
  if (!navigator.geolocation){ if (!sessiz) bildir(t("bilgiHatasi")); return; }
  if (!sessiz) $("konumMesaj").textContent = t("yukleniyor");
  navigator.geolocation.getCurrentPosition(
    p => { const e = p.coords.latitude.toFixed(4), b = p.coords.longitude.toFixed(4); dunyaYeri(`📍 ${(+e).toFixed(2)}°, ${(+b).toFixed(2)}°`, e, b, true); },
    () => { if (!sessiz) bildir(t("bilgiHatasi")); },
    {timeout: 10000, maximumAge: 600000}
  );
}
$("konum").onclick = () => gpsIste(false);

// City search (Open-Meteo geocoding; no key, CORS-enabled).
let aramaZamani = 0, aramaNo = 0;
const sonuclariKapat = () => { $("yerSonuc").hidden = true; $("yerSonuc").replaceChildren(); $("yerAra").setAttribute("aria-expanded", "false"); };
async function yerAra(q){
  const no = ++aramaNo;
  try {
    const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&format=json&language=${KOD().split("-")[0]}`);
    if (!r.ok) throw new Error(r.status);
    const liste = ((await r.json()).results || []).filter(p => isFinite(+p.latitude) && isFinite(+p.longitude));
    if (no !== aramaNo) return;
    const ogeler = liste.map(p => {
      const ad = [p.name, p.admin1, p.country].filter((x, i, a) => x && a.indexOf(x) === i).join(", ");
      const li = document.createElement("li"), b = document.createElement("button");
      li.setAttribute("role", "option"); b.type = "button"; b.textContent = ad;
      b.onclick = () => { sonuclariKapat(); $("yerAra").value = ""; dunyaYeri(ad, (+p.latitude).toFixed(4), (+p.longitude).toFixed(4), false); };
      li.append(b); return li;
    });
    if (!ogeler.length){ const li = document.createElement("li"); li.className = "yok"; li.textContent = t("yerYok"); ogeler.push(li); }
    $("yerSonuc").replaceChildren(...ogeler); $("yerSonuc").hidden = false; $("yerAra").setAttribute("aria-expanded", "true");
  } catch { if (no === aramaNo) sonuclariKapat(); }
}
$("yerAra").addEventListener("input", e => {
  clearTimeout(aramaZamani);
  const q = e.target.value.trim();
  if (q.length < 2){ aramaNo++; sonuclariKapat(); return; }
  aramaZamani = setTimeout(() => yerAra(q), 350);
});
$("yerAra").addEventListener("keydown", e => {
  if (e.key === "Escape") sonuclariKapat();
  else if (e.key === "Enter"){ e.preventDefault(); const b = $("yerSonuc").querySelector("button"); if (b) b.click(); }
  else if (e.key === "ArrowDown"){ const b = $("yerSonuc").querySelector("button"); if (b){ e.preventDefault(); b.focus(); } }
});
$("yerSonuc").addEventListener("keydown", e => {
  const bs = [...$("yerSonuc").querySelectorAll("button")], i = bs.indexOf(document.activeElement);
  if (e.key === "ArrowDown" && i < bs.length - 1){ e.preventDefault(); bs[i + 1].focus(); }
  else if (e.key === "ArrowUp"){ e.preventDefault(); (i > 0 ? bs[i - 1] : $("yerAra")).focus(); }
  else if (e.key === "Escape"){ sonuclariKapat(); $("yerAra").focus(); }
});
document.addEventListener("click", e => { if (!e.target.closest(".yerara")) sonuclariKapat(); });

// ---------- ULUSLARARASI DİNİ TAKVİM ----------
const TK_DINLER = Object.keys(DIN_AD).filter(d => d !== "none");
const PAZAR_ILK = ["en","hi","ja","ko","pt","zh"];
let gorunen, secili, filtre = new Set(TK_DINLER);
const onbellek = {};
const kayma = () => +$("hicriKayma").value;
const yilOlay = y => onbellek[y + "|" + kayma()] ||= yilOlaylari(y, OLAYLAR, kayma());
const olayAdi = o => dil === "tr" ? o.ad.tr : o.ad.en;
const bugunIso = () => simdi().gun;
const fmtTarih = (iso, uzun) => new Intl.DateTimeFormat(LOC(), {timeZone:"UTC", weekday: uzun ? "long" : undefined, day:"numeric", month:"long", year:"numeric"}).format(Date.parse(iso + "T00:00:00Z"));

function gunHaritasi(y){
  const h = {};
  for (const yy of [y - 1, y, y + 1]) for (const o of yilOlay(yy)) for (let i = 0; i < o.n; i++) (h[addDays(o.tarih, i)] ||= []).push({o, ilk: i === 0});
  return h;
}
const benimMi = o => profil && profil.din !== "none" && o.rel === profil.din;
const mezhepOzelMi = o => { const g = mezhepGrubu(); return !!(g && o.rel === profil.din && o.grp.length && o.grp.includes(g)); };

function ciplariCiz(){
  const k = $("cipler"); k.replaceChildren();
  const yap = (metin, renk, aktif, tikla) => {
    const b = document.createElement("button"); b.type = "button"; b.className = "cip" + (aktif ? " on" : "");
    if (renk){ b.style.setProperty("--r", renk); const i = document.createElement("i"); b.append(i); }
    b.append(metin); b.onclick = tikla; k.append(b);
  };
  yap(t("tumu"), null, filtre.size === TK_DINLER.length, () => { filtre = new Set(TK_DINLER); takvimiCiz(); });
  const dinSec = d => { filtre = new Set([d]); takvimiCiz(); dinBilgi.ac(d); };
  if (dinKodu() !== "none") yap(t("benim"), RENK[profil.din], filtre.size === 1 && filtre.has(profil.din), () => dinSec(profil.din));
  TK_DINLER.forEach(d => yap(dinAdi(d), RENK[d], filtre.has(d) && filtre.size < TK_DINLER.length, () => dinSec(d)));
}

function olayDugmesi(x, gun){
  const o = x.o, b = document.createElement("button");
  b.type = "button"; b.className = "olay"; b.style.setProperty("--r", RENK[o.rel]);
  const nk = document.createElement("span"); nk.className = "nk";
  const ic = document.createElement("span"), alt = document.createElement("small");
  ic.textContent = (mezhepOzelMi(o) ? "★ " : "") + olayAdi(o);
  const bit = addDays(o.tarih, o.n - 1);
  alt.textContent = `${dinAdi(o.rel)} · ${o.n > 1 ? fmtTarih(o.tarih) + " → " + fmtTarih(bit) : fmtTarih(o.tarih)}`;
  ic.append(alt); b.append(nk, ic);
  b.onclick = () => olayAc(o);
  return b;
}

function takvimiCiz(){
  if (!gorunen) return;
  const {y, m} = gorunen, h = gunHaritasi(y), bugun = bugunIso();
  $("ayAdi").textContent = new Intl.DateTimeFormat(LOC(), {month:"long", year:"numeric", timeZone:"UTC"}).format(Date.UTC(y, m, 1));
  ciplariCiz();
  const ilkGun = new Date(Date.UTC(y, m, 1)).getUTCDay(), basla = PAZAR_ILK.includes(dil) ? 0 : 1;
  const bosluk = (ilkGun - basla + 7) % 7, ig = [];
  for (let i = 0; i < 7; i++){
    const d = document.createElement("div"); d.className = "hg";
    d.textContent = new Intl.DateTimeFormat(LOC(), {weekday:"short", timeZone:"UTC"}).format(Date.UTC(2023, 0, 1 + ((basla + i) % 7)));
    ig.push(d);
  }
  const gunSayisi = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(), toplam = Math.ceil((bosluk + gunSayisi) / 7) * 7;
  for (let i = 0; i < toplam; i++){
    const tarih = isoUTC(Date.UTC(y, m, 1 - bosluk + i)), ayIci = new Date(tarih + "T00:00:00Z").getUTCMonth() === m;
    const b = document.createElement("button"); b.type = "button";
    b.className = "gunk" + (ayIci ? "" : " diger") + (tarih === bugun ? " bugun" : "") + (tarih === secili ? " secili" : "");
    b.append(String(+tarih.slice(8)));
    const liste = (h[tarih] || []).filter(x => filtre.has(x.o.rel));
    if (liste.length){
      const n = document.createElement("div"); n.className = "noktalar";
      const goruldu = new Set();
      liste.forEach(x => { if (goruldu.has(x.o.rel)) return; goruldu.add(x.o.rel); const p = document.createElement("i"); p.style.setProperty("--r", RENK[x.o.rel]); if (benimMi(x.o)) p.className = "benim"; n.append(p); });
      b.append(n);
      b.setAttribute("aria-label", `${fmtTarih(tarih)}: ${liste.map(x => olayAdi(x.o)).join(", ")}`);
    }
    b.onclick = () => { secili = tarih; if (!ayIci){ gorunen = {y: +tarih.slice(0, 4), m: +tarih.slice(5, 7) - 1}; } takvimiCiz(); };
    ig.push(b);
  }
  $("izgara").replaceChildren(...ig);

  // sağ liste: seçili gün + ayın tüm özel günleri
  const sag = [], baslik = s => { const e = document.createElement("h3"); e.textContent = s; return e; };
  const gunListe = secili ? (h[secili] || []).filter(x => filtre.has(x.o.rel)) : [];
  sag.push(baslik(fmtTarih(secili || bugun, true)));
  if (gunListe.length) gunListe.forEach(x => sag.push(olayDugmesi(x, secili)));
  else { const e = document.createElement("div"); e.className = "bos"; e.textContent = t("bugunYok"); sag.push(e); }
  const ayPrefix = `${y}-${iki(m + 1)}`;
  const ayListe = Object.entries(h).filter(([d]) => d.startsWith(ayPrefix)).flatMap(([d, l]) => l.filter(x => x.ilk && filtre.has(x.o.rel)).map(x => [d, x])).sort((a, b) => a[0] < b[0] ? -1 : 1);
  if (ayListe.length){
    sag.push(baslik($("ayAdi").textContent));
    ayListe.forEach(([d, x]) => sag.push(olayDugmesi(x, d)));
  }
  $("liste").replaceChildren(...sag);
  $("yaklasik").textContent = t("yaklasik");
}

$("oncekiAy").onclick = () => { gorunen = gorunen.m ? {y: gorunen.y, m: gorunen.m - 1} : {y: gorunen.y - 1, m: 11}; takvimiCiz(); };
$("sonrakiAy").onclick = () => { gorunen = gorunen.m < 11 ? {y: gorunen.y, m: gorunen.m + 1} : {y: gorunen.y + 1, m: 0}; takvimiCiz(); };
$("bugunBtn").onclick = () => { const b = bugunIso(); secili = b; gorunen = {y: +b.slice(0, 4), m: +b.slice(5, 7) - 1}; takvimiCiz(); };
$("hicriKayma").onchange = () => { altTarihYaz(); takvimiCiz(); };

// ---------- ÖZEL GÜN AYRINTISI VE ÇEVİRİ ----------
const ceviriOnbellek = {};
async function cevir(metin, hedef){
  if (hedef === "en") return metin;
  const anahtar = hedef + "|" + metin;
  if (ceviriOnbellek[anahtar]) return ceviriOnbellek[anahtar];
  const r = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(metin)}&langpair=en|${hedef}`);
  if (!r.ok) throw new Error(r.status);
  const j = await r.json(), s = j.responseData && j.responseData.translatedText;
  if (!s || j.responseStatus != 200 || /MYMEMORY|QUERY LENGTH/i.test(s)) throw new Error("ceviri");
  return ceviriOnbellek[anahtar] = s;
}
let acikOlay = null;
function olayAc(o){
  acikOlay = o;
  $("oBar").style.setProperty("--r", RENK[o.rel]);
  $("oBaslik").textContent = olayAdi(o);
  const et = [], r = document.createElement("span"); r.className = "rozet"; r.textContent = dinAdi(o.rel); et.push(r);
  if (o.grp.length){
    const mz = (MEZHEPLER[o.rel] || []).filter(x => o.grp.includes(x[1])).map(mezhepAdi);
    if (mz.length && mz.length < (MEZHEPLER[o.rel] || []).length){ const g = document.createElement("span"); g.className = "rozet"; g.textContent = mz.join(", "); et.push(g); }
  }
  if (mezhepOzelMi(o)){ const g = document.createElement("span"); g.className = "rozet ozel"; g.textContent = "★ " + t("mezhepOzel"); et.push(g); }
  $("oEtiket").replaceChildren(...et);
  const bit = addDays(o.tarih, o.n - 1);
  $("oTarih").textContent = o.n > 1 ? `${fmtTarih(o.tarih, true)} → ${fmtTarih(bit, true)} · ${t("sure")}: ${o.n} ${t("gun")}` : fmtTarih(o.tarih, true);
  $("oCeviriNot").textContent = "";
  if (dil === "tr" || dil === "en"){ $("olayAciklama").textContent = o.ac[dil]; }
  else {
    $("olayAciklama").textContent = o.ac.en;
    $("oCeviriNot").textContent = t("cevriliyor");
    const o0 = o, kod = KOD();
    Promise.all([cevir(o.ad.en, kod), cevir(o.ac.en, kod)]).then(([ad, ac]) => {
      if (acikOlay !== o0 || KOD() !== kod) return;
      $("oBaslik").textContent = `${ad} (${o0.ad.en})`; $("olayAciklama").textContent = ac; $("oCeviriNot").textContent = "";
    }).catch(() => { if (acikOlay === o0) $("oCeviriNot").textContent = t("ceviriYok"); });
  }
  $("olayDg").showModal();
}
$("oKapat").onclick = () => $("olayDg").close();
$("olayDg").addEventListener("click", e => { if (e.target === $("olayDg")) $("olayDg").close(); });

// ---------- PROFİL FORMU ----------
function mezhepSecenekleri(){
  const din = $("pDin").value, liste = MEZHEPLER[din] || [];
  $("pMezhep").replaceChildren(new Option("— " + t("secin") + " —", ""), ...liste.map(m => new Option(mezhepAdi(m), m[0])));
  $("pMezhep").disabled = !liste.length;
}
function profilFormuDoldur(){
  const secDin = $("pDin").value || (profil && profil.din) || "none";
  $("pDin").replaceChildren(...Object.keys(DIN_AD).map(d => new Option(dinAdi(d), d)));
  $("pDin").value = secDin;
  mezhepSecenekleri();
  if (profil && profil.din === secDin) $("pMezhep").value = profil.mezhep || "";
}
function onayGuncelle(){
  const yas = $("pYas").value === "" ? null : +$("pYas").value;
  const kucuk = yas != null && yas < MIN_CLOUD_AGE;
  const kapali = kucuk || !cloudReady();
  $("pOnay").disabled = kapali;
  if (kapali) $("pOnay").checked = false;
  $("pOnayNot").textContent = kucuk ? t("onayYas") : t("veriNotu");
}
$("pDin").onchange = mezhepSecenekleri;
$("pYas").addEventListener("input", onayGuncelle);
function profilAc(){
  profilFormuDoldur();
  $("pAd").value = profil ? profil.ad : ""; $("pSoyad").value = profil ? profil.soyad : ""; $("pYas").value = profil ? profil.yas : "";
  $("pOnay").checked = bulutOnayi();
  onayGuncelle();
  $("pDurum").textContent = "";
  $("profilDg").showModal();
}
$("profilAc").onclick = profilAc;
$("pAtla").onclick = () => { depo.yaz("ft_atla", "1"); $("profilDg").close(); };
$("profilForm").addEventListener("submit", async () => {
  const eski = dinKodu(), oncekiOnay = bulutOnayi();
  profil = {ad: $("pAd").value.trim(), soyad: $("pSoyad").value.trim(), yas: $("pYas").value, din: $("pDin").value, mezhep: $("pMezhep").value};
  depo.yaz("ft_profil", JSON.stringify(profil));
  const onay = $("pOnay").checked && !$("pOnay").disabled;
  profilUygula(eski !== dinKodu());
  if (onay){
    depo.yaz("ft_onay", "1");
    try { await zamanAsimi(saveRegistration(profil, dil), 12000); bildir(t("bulutTamam")); }
    catch (e) { console.warn("cloud save failed", e); bildir(t("bulutHata")); }
  } else {
    depo.yaz("ft_onay", "0");
    if (oncekiOnay) await bulutuSil();
    bildir(t("yerelKayit"));
  }
});
// Cloud deletion is remembered until it succeeds, so withdrawing consent while offline is retried on the next start.
async function bulutuSil(){
  if (!cloudReady()) return true;
  depo.yaz("ft_sil_bekliyor", "1");
  try { await zamanAsimi(deleteRegistration(), 10000); depo.sil("ft_sil_bekliyor"); return true; }
  catch (e) { console.warn("cloud delete pending", e); return false; }
}
$("pSil").onclick = async () => {
  if (!confirm(t("verimiSilOnay"))) return;
  const eski = dinKodu();
  profil = null; depo.sil("ft_profil"); depo.sil("ft_onay"); depo.sil("ft_atla"); depo.sil("ft_dunya");
  $("profilDg").close();
  profilUygula(eski !== "none");
  bildir(t("silindi"));
  if (!(await bulutuSil())) bildir(t("silBekliyor"));
};
function profilUygula(vakitleriYenile){
  const ad = [profil && profil.ad, profil && profil.soyad].filter(Boolean).join(" ");
  $("selam").textContent = t("merhaba") + (ad ? ", " + ad : "");
  const mz = profil && (MEZHEPLER[profil.din] || []).find(x => x[0] === profil.mezhep);
  $("kimlik").textContent = profil ? [dinKodu() === "none" ? t("dinYok") : dinAdi(profil.din), mz && mezhepAdi(mz), profil.yas && `${profil.yas}`].filter(Boolean).join(" · ") : t("dinYok");
  $("ezanSerit").hidden = dinKodu() !== "islam";
  $("ses").textContent = t("ses") + (sesAcik ? " ✓" : "");
  if (books) books.onProfile();
  if (profil && dinKodu() !== "none") filtre = new Set(TK_DINLER);
  if (vakitleriYenile && konum){ sonCizim = ""; vakit = null; $("geriSayim").textContent = t("yukleniyor"); $("vakitler").replaceChildren(); yukle(); altTarihYaz(); }
  takvimiCiz();
}

// ---------- DİL DEĞİŞTİRME ----------
function dilUygula(){
  depo.yaz("ft_lang", dil);
  document.title = "Faith & Time";
  document.documentElement.lang = KOD();
  document.documentElement.dir = SAG_SOL.includes(dil) ? "rtl" : "ltr";
  document.querySelectorAll("[data-t]").forEach(e => e.textContent = t(e.dataset.t));
  $("notAlani").placeholder = t("notlar");
  $("yerAra").placeholder = t("yerAra") + "…";
  ilceleriDoldur($("il").value || seciliIl); $("ilce").value = seciliIlce;
  sonCizim = ""; yenidenCiz();
  if (books) books.onLanguage();
  if (dinBilgi) dinBilgi.onLanguage();
}
function yenidenCiz(){
  if (vakit) geriSayimiGuncelle(simdi());
  altTarihYaz(); havaCiz(); notListesiniCiz(); profilFormuDoldur(); onayGuncelle(); profilUygula(false); saatiGuncelle();
}
Object.entries(DILLER).forEach(([k, ad]) => $("dilSec").add(new Option(ad, k)));
$("dilSec").onchange = e => { dil = e.target.value; dilUygula(); };

// ---------- NOTLAR ----------
let notlar = {};
try { notlar = JSON.parse(depo.oku("ft_notlar")) || {}; } catch {}
const trTarih = tr => tr.split("-").reverse().join(".");
const mesaj = (metin, hata) => { $("mesaj").textContent = metin; $("mesaj").style.color = hata ? "#ffb3bb" : "#9be7a5"; };
function notlariKaydet(basari){
  if (depo.yaz("ft_notlar", JSON.stringify(notlar))) mesaj(basari); else mesaj("⚠", true);
  notListesiniCiz();
}
function tarihSecildi(){ $("notAlani").value = notlar[$("notTarihi").value] || ""; mesaj(""); }
function notListesiniCiz(){
  $("notListesi").replaceChildren(...Object.keys(notlar).sort().map(d => {
    const b = document.createElement("button"); b.className = "ikincil"; b.textContent = trTarih(d);
    b.onclick = () => { $("notTarihi").value = d; tarihSecildi(); };
    return b;
  }));
}
$("notTarihi").onchange = tarihSecildi;
$("kaydet").onclick = () => {
  const d = $("notTarihi").value, not = $("notAlani").value.trim();
  if (!d || !not || d in notlar) return mesaj("⚠", true);
  notlar[d] = not; notlariKaydet("✓ " + t("kaydet"));
};
$("degistir").onclick = () => {
  const d = $("notTarihi").value, not = $("notAlani").value.trim();
  if (!(d in notlar) || !not) return mesaj("⚠", true);
  notlar[d] = not; notlariKaydet("✓ " + t("degistir"));
};
$("sil").onclick = () => {
  const d = $("notTarihi").value;
  if (!(d in notlar)) return mesaj("⚠", true);
  if (!confirm(trTarih(d) + " — " + t("sil") + "?")) return;
  delete notlar[d]; $("notAlani").value = ""; notlariKaydet("✓ " + t("sil"));
};
$("yedekAl").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(notlar, null, 4)], {type:"application/json"}));
  a.download = "notlar.json"; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$("yedekYukle").onclick = () => $("dosya").click();
$("dosya").onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const gelen = JSON.parse(await f.text()); let sayi = 0;
    for (const [d, not] of Object.entries(gelen)){
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || typeof not !== "string" || d in notlar) continue;
      notlar[d] = not; sayi++;
    }
    notlariKaydet(`✓ ${sayi}`); $("notAlani").value = notlar[$("notTarihi").value] || "";
  } catch { mesaj("⚠", true); }
  e.target.value = "";
};

// ---------- BAŞLANGIÇ ----------
{
  const b = simdi().gun;
  gorunen = {y: +b.slice(0, 4), m: +b.slice(5, 7) - 1}; secili = b;
  $("notTarihi").value = b;
}
$("dilSec").value = dil;
dilUygula();
tarihSecildi();
{
  let d = null; try { d = JSON.parse(depo.oku("ft_dunya")); } catch {}
  if (d && Math.abs(+d.enlem) <= 90 && Math.abs(+d.boylam) <= 180 && d.enlem !== "" && d.boylam !== ""){
    dunyaYeri(String(d.ad || "📍").slice(0, 120), (+d.enlem).toFixed(4), (+d.boylam).toFixed(4), d.gps);
    // A saved GPS spot is refreshed silently, but only when location permission was already granted (no surprise prompt).
    if (d.gps && navigator.permissions) navigator.permissions.query({name: "geolocation"}).then(r => { if (r.state === "granted") gpsIste(true); }).catch(() => {});
  } else yerSec(depo.oku("ft_sehir") || "İstanbul", depo.oku("ft_ilce") || "");
}
setInterval(saatiGuncelle, 1000);
setInterval(() => havaYukle(istekNo), 15 * 60 * 1000);
dinBilgi = initReligions({$, t, getLang: () => dil, dinAdi, RENK});
books = initBooks({$, t, getLang: () => dil, getRel: () => dinKodu(), langs: DILLER});
setTimeout(() => books.start(), 300);
if (depo.oku("ft_sil_bekliyor") === "1") bulutuSil();
if (!profil && depo.oku("ft_atla") !== "1") profilAc();
window.__ft = {sky, t, get dil(){ return dil; }};
