// ===== TAKVİM HESAPLARI (tarayıcıda ve node'da çalışır) =====
const DAY = 86400000, rad = Math.PI / 180;
const mod = (a, n) => ((a % n) + n) % n;
const jc = ms => (ms / DAY + 2440587.5 - 2451545) / 36525;

function sunLon(ms){
  const T = jc(ms), L0 = 280.46646 + 36000.76983 * T, M = (357.52911 + 35999.05029 * T) * rad;
  const C = (1.914602 - 0.004817 * T) * Math.sin(M) + 0.019993 * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M);
  return mod(L0 + C - 0.00569 - 0.00478 * Math.sin((125.04 - 1934.136 * T) * rad), 360);
}
function moonLon(ms){
  const T = jc(ms);
  const Lp = 218.3164477 + 481267.88123421 * T, D = (297.8501921 + 445267.1114034 * T) * rad,
        M = (357.5291092 + 35999.0502909 * T) * rad, Mp = (134.9633964 + 477198.8675055 * T) * rad,
        F = (93.2720950 + 483202.0175233 * T) * rad, s = Math.sin;
  const sum = 6288774 * s(Mp) + 1274027 * s(2 * D - Mp) + 658314 * s(2 * D) + 213618 * s(2 * Mp) - 185116 * s(M)
    - 114332 * s(2 * F) + 58793 * s(2 * D - 2 * Mp) + 57066 * s(2 * D - M - Mp) + 53322 * s(2 * D + Mp)
    + 45758 * s(2 * D - M) - 40923 * s(M - Mp) - 34720 * s(D) - 30383 * s(M + Mp) + 15327 * s(2 * D - 2 * F)
    - 12528 * s(Mp + 2 * F) + 10980 * s(Mp - 2 * F) + 10675 * s(4 * D - Mp) + 10034 * s(3 * Mp)
    + 8548 * s(4 * D - 2 * Mp) - 7888 * s(2 * D + M - Mp) - 6766 * s(2 * D + M) - 5163 * s(D - Mp)
    + 4987 * s(D + M) + 4036 * s(2 * D - M + Mp) + 3994 * s(2 * D + 2 * Mp);
  return mod(Lp + sum / 1e6, 360);
}
const elong = ms => mod(moonLon(ms) - sunLon(ms), 360);
const sgn = ms => mod(elong(ms) + 180, 360) - 180;   // -180..180, yeni ayda 0'dan geçer

// [from, to] aralığındaki yeni ay anları (ms)
function yeniAylar(from, to){
  const out = []; let t = from, prev = sgn(t);
  for (t += 6 * 3600e3; t < to; t += 6 * 3600e3){
    const cur = sgn(t);
    if (prev < 0 && cur >= 0 && cur - prev < 90){
      let a = t - 6 * 3600e3, b = t;
      for (let i = 0; i < 30; i++){ const m = (a + b) / 2; if (sgn(m) < 0) a = m; else b = m; }
      out.push((a + b) / 2);
    }
    prev = cur;
  }
  return out;
}

const isoUTC = ms => new Date(ms).toISOString().slice(0, 10);
const isoZone = (ms, offH) => new Date(ms + offH * 3600e3).toISOString().slice(0, 10);
const addDays = (iso, n) => isoUTC(Date.parse(iso + "T00:00:00Z") + n * DAY);

// ---------- HİNDU AY-GÜNEŞ TAKVİMİ ----------
const HM = ["Chaitra","Vaishakha","Jyeshtha","Ashadha","Shravana","Bhadrapada","Ashvin","Kartik","Margashirsha","Pausha","Magha","Phalguna"];
function hinduAylari(y){ y = +y;
  const nm = yeniAylar(Date.UTC(y - 1, 9, 1), Date.UTC(y + 1, 2, 15));
  const rashi = ms => Math.floor(mod(sunLon(ms) - (23.853 + 0.01397 * (y - 2000)), 360) / 30);
  const ay = [];
  for (let i = 0; i < nm.length - 1; i++){
    const r = rashi(nm[i]), r2 = rashi(nm[i + 1]);
    ay.push({bas: nm[i], son: nm[i + 1], ad: HM[(r + 1) % 12], adhik: r === r2});
  }
  return ay;
}
const REF = {R: 6, M: 12, E: 18.5, N: 23.75};   // Hindistan saati (IST) referans anları
function hinduGun(y, kural){   // kural: "Kartik-S-15@E"
  const [ad, pak, t, ref] = kural.split(/[-@]/), hedef = (pak === "S" ? 0 : 15) + +t, bulunan = [];
  for (const a of hinduAylari(y)){
    if (a.ad !== ad || a.adhik) continue;
    const d0 = Math.floor((a.bas + 5.5 * 3600e3) / DAY) - 1;
    let onceki = null;
    for (let d = d0; d < d0 + 33; d++){
      const ms = d * DAY + REF[ref || "R"] * 3600e3 - 5.5 * 3600e3;
      if (ms < a.bas || ms >= a.son) continue;
      const t0 = Math.floor(elong(ms) / 12) + 1, mt = (a.son - a.bas) > 0 ? t0 + (elong(ms) < 0 ? 0 : 0) : t0;
      const tt = (Math.floor(((elong(ms) - elong(a.bas + 1) + 360) % 360) / 12)) + 1;  // aya göre tithi (1-30)
      if (tt === hedef){ bulunan.push(isoUTC(d * DAY)); break; }
      if (tt > hedef){ bulunan.push(isoUTC((onceki === null ? d : d - 1) * DAY)); break; }
      onceki = d;
    }
  }
  return bulunan.filter(x => x.startsWith(String(y)));
}

// ---------- ÇİN AY TAKVİMİ (Çin saati UTC+8) ----------
function cinAyi(y){
  const nm = yeniAylar(Date.UTC(y - 1, 10, 1), Date.UTC(y + 1, 1, 28));
  const ilk = (ms) => { let k = -1; nm.forEach((x, i) => { if (x <= ms) k = i; }); return k; };
  const yerel = (ay, gun) => ay < 0 ? null : isoZone(nm[ay] + (gun - 1) * DAY, 8);
  const ekinoks = Date.UTC(y, 2, 20, 12), gunDonumu = Date.UTC(y, 5, 21, 12), sonbahar = Date.UTC(y, 8, 23, 6);
  const a2 = ilk(ekinoks), a5 = ilk(gunDonumu), a8 = ilk(sonbahar);
  return {
    "1": g => yerel(a2 - 1, g), "4": g => yerel(a5 - 1, g), "2": g => yerel(a2, g), "5": g => yerel(a5, g),
    "7": g => yerel(a8 - 1, g), "8": g => yerel(a8, g), "9": g => yerel(a8 + 1, g)
  };
}

// ---------- PASKALYA (Batı ve Ortodoks) ----------
function paskalya(y){
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4,
        f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30,
        i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const ay = Math.floor((h + l - 7 * m + 114) / 31), gun = ((h + l - 7 * m + 114) % 31) + 1;
  return `${y}-${iki(ay)}-${iki(gun)}`;
}
function paskalyaOrtodoks(y){
  const a = y % 4, b = y % 7, c = y % 19, d = (19 * c + 15) % 30, e = (2 * a + 4 * b - d + 34) % 7,
        ay = Math.floor((d + e + 114) / 31), gun = ((d + e + 114) % 31) + 1;   // Jülyen tarih
  return addDays(`${y}-${iki(ay)}-${iki(gun)}`, 13);   // 1900-2099 arası +13 gün
}
function iki(n){ return String(n).padStart(2, "0"); }
function adventBasi(y){
  const d = new Date(Date.UTC(y, 11, 25)), w = d.getUTCDay();
  return isoUTC(Date.UTC(y, 11, 25) - ((w === 0 ? 7 : w) + 21) * DAY);
}

// ---------- HİCRİ VE İBRANİ (Intl ile) ----------
function gunleriTara(y, takvim, cozumle){
  const f = new Intl.DateTimeFormat("en-u-ca-" + takvim + "-nu-latn", {timeZone: "UTC", day: "numeric", month: takvim === "hebrew" ? "long" : "numeric", year: "numeric"});
  const harita = {};
  for (let d = Date.UTC(y, 0, 1) - 3 * DAY; d < Date.UTC(y + 1, 0, 1) + 3 * DAY; d += DAY){
    const p = {}; f.formatToParts(d).forEach(x => p[x.type] = x.value);
    (harita[cozumle(p)] = harita[cozumle(p)] || []).push(isoUTC(d));
  }
  return harita;
}
const hicriHarita = y => gunleriTara(y, "islamic-umalqura", p => `${+p.month}-${+p.day}`);
const ibraniHarita = y => gunleriTara(y, "hebrew", p => `${p.month}-${+p.day}`);

// ---------- ANA ÜRETİCİ ----------
// kural dizgileri: F:12-25  H:9-1  J:Kislev-25  E:-46  OE:0  L:Kartik-S-15@E  C:8-15  X:advent
function yilOlaylari(y, tanimlar, hicriKayma){
  const hh = hicriHarita(y), jh = ibraniHarita(y), cin = cinAyi(y), pE = paskalya(y), oE = paskalyaOrtodoks(y), out = [];
  const ekle = (t, tarih) => { if (tarih && tarih.startsWith(String(y))) out.push({...t, tarih}); };
  for (const t of tanimlar){
    const [tur, ...r] = t.kural.split(":"), v = r.join(":");
    if (tur === "F"){ const [m, d] = v.split("-"); ekle(t, `${y}-${iki(m)}-${iki(d)}`); }
    else if (tur === "H"){ v.split("|").forEach(k => (hh[k] || []).forEach(x => ekle(t, addDays(x, hicriKayma || 0)))); }
    else if (tur === "HT"){ (hh["7-1"] || []).forEach(x => { const b = addDays(x, hicriKayma || 0); ekle(t, addDays(b, mod(4 - new Date(b + "T00:00:00Z").getUTCDay(), 7))); }); }
    else if (tur === "J"){ v.split("|").forEach(k => (jh[k] || []).forEach(x => ekle(t, x))); }
    else if (tur === "E") ekle(t, addDays(pE, +v));
    else if (tur === "OE") ekle(t, addDays(oE, +v));
    else if (tur === "L") hinduGun(String(y), v).forEach(x => ekle(t, x));
    else if (tur === "LP") hinduGun(String(y), v).forEach(x => ekle(t, addDays(x, 1)));
    else if (tur === "C"){ const [ay, g] = v.split("-"); if (cin[ay]) ekle(t, cin[ay](+g)); }
    else if (tur === "X" && v === "advent") ekle(t, adventBasi(y));
  }
  return out;
}
export {DAY, mod, sunLon, moonLon, elong, yeniAylar, isoUTC, isoZone, addDays, iki, hinduAylari, hinduGun, cinAyi, paskalya, paskalyaOrtodoks, hicriHarita, ibraniHarita, yilOlaylari};
