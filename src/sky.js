// Faith & Time — day-cycle sky.
// Renders the real sky for the selected place and time (sun, moon with its true phase, stars,
// clouds, rain / snow from the weather code, layered hills) on a canvas behind the glass UI,
// and publishes CSS variables + data-phase so the whole interface follows the time of day.
import { sunLon, moonLon, mod } from "./calc.js";

const RAD = Math.PI / 180, DEG = 180 / Math.PI;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const rgba = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const mulberry = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// [sun altitude in degrees, zenith colour, horizon colour] — dawn and dusk have their own warm tones.
const key = rows => rows.map(([a, top, bot]) => ({ a, top: hex(top), bot: hex(bot) }));
const DAWN = key([[-18, "#03050d", "#0b1226"], [-12, "#070d22", "#18264b"], [-6, "#1a2456", "#7a5a86"], [0, "#35508f", "#f2a07a"], [6, "#4a74b8", "#f6cf94"], [15, "#3f84d4", "#a9d3f2"], [40, "#1f6fd1", "#8fd0f5"]]);
const DUSK = key([[-18, "#03050d", "#0b1226"], [-12, "#070d22", "#1a2147"], [-6, "#1a1f4d", "#8a4f7a"], [0, "#2f3f86", "#f0803c"], [6, "#4466b0", "#f5b15e"], [15, "#3f84d4", "#a9d3f2"], [40, "#1f6fd1", "#8fd0f5"]]);

function skyColors(alt, rising) {
  const T = rising ? DAWN : DUSK;
  if (alt <= T[0].a) return [T[0].top, T[0].bot];
  for (let i = 1; i < T.length; i++) {
    if (alt <= T[i].a) {
      const p = T[i - 1], q = T[i], t = smooth((alt - p.a) / (q.a - p.a));
      return [mix(p.top, q.top, t), mix(p.bot, q.bot, t)];
    }
  }
  const l = T[T.length - 1];
  return [l.top, l.bot];
}

// Positions of the Sun and Moon above the horizon for a place and an instant (decorative accuracy, ~1°).
function astro(ms, lat, lon) {
  const d = ms / 86400000 + 2440587.5 - 2451545.0;
  const eps = (23.439291 - 0.0130042 * d / 36525) * RAD;
  const lst = (mod(18.697374558 + 24.06570982441908 * d, 24) * 15 + lon) * RAD;
  const phi = lat * RAD;
  const pos = lamDeg => {
    const lam = lamDeg * RAD;
    const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam));
    const dec = Math.asin(Math.sin(eps) * Math.sin(lam));
    let H = lst - ra; H = Math.atan2(Math.sin(H), Math.cos(H));
    const alt = Math.asin(clamp(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H), -1, 1)) * DEG;
    return { alt, H };
  };
  const sl = sunLon(ms), ml = moonLon(ms);
  return { sun: pos(sl), moon: pos(ml), elong: mod(ml - sl, 360) };
}

const wxKind = c => c >= 95 ? "storm" : (c >= 71 && c <= 77) || c === 85 || c === 86 ? "snow"
  : (c >= 51 && c <= 67) || (c >= 80 && c <= 82) ? "rain" : c === 45 || c === 48 ? "fog" : c === 3 ? "overcast" : c >= 1 ? "partly" : "clear";
const COVER = { clear: .22, partly: .55, overcast: 1, fog: .9, rain: 1, snow: 1, storm: 1 };
const GREY = { clear: 0, partly: .08, overcast: .45, fog: .3, rain: .7, snow: .25, storm: .85 };

export function createSky(canvas) {
  const ctx = canvas.getContext("2d", { alpha: false });
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const rnd = mulberry(20260612);
  const stars = Array.from({ length: 260 }, () => ({ x: rnd(), y: Math.pow(rnd(), 1.35) * .8, r: .35 + rnd() * 1.25, tw: .7 + rnd() * 2.6, ph: rnd() * 6.28 }));
  const clouds = Array.from({ length: 9 }, () => ({ x: rnd(), y: .06 + rnd() * .46, s: .55 + rnd() * 1.15, v: .004 + rnd() * .011, k: rnd() }));
  const drops = Array.from({ length: 170 }, () => ({ x: rnd(), y: rnd(), v: .55 + rnd() * .6, l: .5 + rnd() }));
  const flakes = Array.from({ length: 120 }, () => ({ x: rnd(), y: rnd(), v: .06 + rnd() * .1, r: .8 + rnd() * 1.8, ph: rnd() * 6.28 }));
  const ridges = [
    { base: .80, amp: .055, f: [1.7, 3.9, 8.3], p: [.4, 2.1, 4.7], mixTo: [22, 34, 66], k: .34 },
    { base: .865, amp: .05, f: [2.3, 5.1, 11.2], p: [1.9, .3, 3.3], mixTo: [10, 18, 38], k: .58 },
    { base: .94, amp: .035, f: [3.1, 7.7, 15.3], p: [3.7, 5.2, 1.1], mixTo: [5, 9, 20], k: .8 }
  ];

  let W = 0, H = 0, lat = 41.01, lon = 28.97, wx = "clear", fixedMs = null, raf = 0, last = 0, themeAt = 0, shoot = null;
  let state = { alt: 30, phase: "day", moonAlt: -20, moonLit: 0 };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth || window.innerWidth; H = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const now = () => fixedMs ?? Date.now();

  function drawMoon(x, y, r, elong, alpha) {
    const phase = elong > 180 ? 360 - elong : elong, waning = elong > 180;
    ctx.save(); ctx.translate(x, y); if (waning) ctx.scale(-1, 1);
    ctx.globalAlpha = alpha;
    const glow = ctx.createRadialGradient(0, 0, r * .6, 0, 0, r * 4);
    glow.addColorStop(0, "rgba(220,230,255,.35)"); glow.addColorStop(1, "rgba(220,230,255,0)");
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, r * 4, 0, 6.2832); ctx.fill();
    ctx.fillStyle = "rgba(30,40,70,.55)"; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.2832); ctx.fill();   // earthshine
    const rx = r * Math.cos(phase * RAD);
    ctx.fillStyle = "#f4f1e4"; ctx.beginPath();
    ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false);
    if (rx >= 0) ctx.ellipse(0, 0, rx, r, 0, Math.PI / 2, -Math.PI / 2, true);
    else ctx.ellipse(0, 0, -rx, r, 0, Math.PI / 2, 3 * Math.PI / 2, false);
    ctx.fill();
    ctx.restore();
  }

  function ridgeY(rg, x, i) {
    const u = x / W;
    return H * (rg.base - rg.amp * (.5 * Math.sin(u * rg.f[0] * 3 + rg.p[0]) + .3 * Math.sin(u * rg.f[1] * 3 + rg.p[1]) + .2 * Math.sin(u * rg.f[2] * 3 + rg.p[2])));
  }

  function frame(t) {
    const ms = now();
    const a = astro(ms, lat, lon), alt = a.sun.alt, rising = astro(ms + 300000, lat, lon).sun.alt > alt;
    const [top, bot] = skyColors(alt, rising);
    const night = smooth(clamp((-alt - 2) / 14, 0, 1)), day = smooth(clamp((alt + 4) / 20, 0, 1));
    const kind = wx, cover = COVER[kind], grey = GREY[kind];
    const horizon = H * .78;

    // sky
    const g = ctx.createLinearGradient(0, 0, 0, horizon + H * .1);
    const topC = mix(top, [70, 78, 92], grey * .55 * day), botC = mix(bot, [150, 158, 170], grey * .5 * day);
    g.addColorStop(0, rgba(topC)); g.addColorStop(1, rgba(botC));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    // stars
    const starVis = night * (1 - cover * .85);
    if (starVis > .02) {
      for (const s of stars) {
        const tw = reduce ? 1 : .55 + .45 * Math.sin(t / 1000 * s.tw + s.ph);
        ctx.fillStyle = `rgba(255,255,255,${(starVis * tw * (.5 + s.r / 2)).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(s.x * W, s.y * H, s.r, 0, 6.2832); ctx.fill();
      }
      if (!reduce && night > .6 && cover < .5) {
        if (!shoot && rnd() < .004) shoot = { x: rnd() * W * .8 + W * .1, y: rnd() * H * .3, t0: t, dx: (rnd() < .5 ? -1 : 1) * (240 + rnd() * 160) };
        if (shoot) {
          const p = (t - shoot.t0) / 700;
          if (p > 1) shoot = null;
          else {
            const x = shoot.x + shoot.dx * p, y = shoot.y + Math.abs(shoot.dx) * .45 * p;
            const grad = ctx.createLinearGradient(x, y, x - shoot.dx * .18, y - Math.abs(shoot.dx) * .08);
            grad.addColorStop(0, `rgba(255,255,255,${(1 - p).toFixed(2)})`); grad.addColorStop(1, "rgba(255,255,255,0)");
            ctx.strokeStyle = grad; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - shoot.dx * .18, y - Math.abs(shoot.dx) * .08); ctx.stroke();
          }
        }
      }
    }

    // sun
    const sx = W * (.5 + clamp(a.sun.H / Math.PI, -.7, .7) * .94), sy = horizon - (a.sun.alt / 90) * horizon * .86;
    if (alt > -9) {
      const warm = 1 - clamp(alt / 22, 0, 1), sc = mix([255, 246, 214], [255, 128, 52], warm);
      const R = Math.max(W, H) * (.5 + warm * .25), vis = clamp((alt + 9) / 9, 0, 1) * (1 - cover * .65);
      const halo = ctx.createRadialGradient(sx, sy, 0, sx, sy, R);
      halo.addColorStop(0, rgba(sc, .55 * vis)); halo.addColorStop(.12, rgba(sc, .22 * vis)); halo.addColorStop(1, rgba(sc, 0));
      ctx.fillStyle = halo; ctx.fillRect(0, 0, W, H);
      if (alt > -1.5) {
        const r = 20 + warm * 8;
        ctx.fillStyle = rgba(sc, clamp((alt + 1.5) / 3, 0, 1) * (1 - cover * .75));
        ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.2832); ctx.fill();
      }
    }

    // moon (faint in daylight)
    const mx = W * (.5 + clamp(a.moon.H / Math.PI, -.7, .7) * .94), my = horizon - (a.moon.alt / 90) * horizon * .86;
    const moonVis = clamp((a.moon.alt + 2) / 8, 0, 1) * (.3 + .7 * night) * (1 - cover * .7);
    if (moonVis > .02) drawMoon(mx, my, 22, a.elong, moonVis);

    // clouds
    const nC = Math.ceil(cover * clouds.length);
    const lightC = mix([255, 255, 255], [128, 138, 158], grey);
    const tint = mix(mix(lightC, mix(bot, [255, 255, 255], .35), .35 * (1 - night)), mix(bot, [20, 28, 50], .6), night * .85);
    for (let i = 0; i < nC; i++) {
      const c = clouds[i];
      const x = ((c.x + (reduce ? 0 : t / 1000 * c.v)) % 1.3 - .15) * W, y = c.y * horizon, w = (150 + 170 * c.s) * (W < 600 ? .7 : 1);
      const alpha = (.2 + .25 * c.k) * (.5 + cover * .8) * (1 - night * .45);
      for (let j = 0; j < 5; j++) {
        const cx = x + (j - 2) * w * .22, cy = y + Math.sin(j * 1.7 + c.k * 9) * w * .06, r = w * (.26 + .1 * ((j + c.k * 5) % 2));
        const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        cg.addColorStop(0, rgba(tint, alpha)); cg.addColorStop(1, rgba(tint, 0));
        ctx.fillStyle = cg; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      }
    }

    // hills + pines
    const near = mix(bot, [8, 12, 24], .74);
    ridges.forEach((rg, i) => {
      const col = mix(mix(bot, rg.mixTo, rg.k), rg.mixTo, night * .35);
      ctx.fillStyle = rgba(col); ctx.beginPath(); ctx.moveTo(0, H);
      for (let x = 0; x <= W + 8; x += 8) ctx.lineTo(x, ridgeY(rg, x, i));
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
      if (i === 2) {
        ctx.fillStyle = rgba(mix(near, rg.mixTo, .4));
        for (let x = 6; x < W; x += 19 + ((x * 7) % 11)) {
          const yb = ridgeY(rg, x, i), h = 14 + ((x * 13) % 26);
          ctx.beginPath(); ctx.moveTo(x, yb - h); ctx.lineTo(x + h * .22, yb + 2); ctx.lineTo(x - h * .22, yb + 2); ctx.closePath(); ctx.fill();
        }
      }
    });

    // haze near the horizon, vignette
    const haze = ctx.createLinearGradient(0, horizon - H * .14, 0, horizon + H * .04);
    haze.addColorStop(0, rgba(botC, 0)); haze.addColorStop(.78, rgba(botC, .22 + (kind === "fog" ? .35 : 0))); haze.addColorStop(1, rgba(botC, 0));
    ctx.fillStyle = haze; ctx.fillRect(0, horizon - H * .14, W, H * .18);
    const vg = ctx.createRadialGradient(W / 2, H * .45, Math.min(W, H) * .35, W / 2, H * .5, Math.max(W, H) * .8);
    vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.28)");
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);

    // precipitation
    if (kind === "rain" || kind === "storm") {
      ctx.strokeStyle = `rgba(190,205,230,${night > .5 ? .28 : .4})`; ctx.lineWidth = 1; ctx.beginPath();
      for (const d of drops) {
        const y = ((d.y + (reduce ? 0 : t / 1000 * d.v)) % 1) * (H + 40) - 20, x = ((d.x * W + y * .18) % W);
        ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 11 * d.l);
      }
      ctx.stroke();
    } else if (kind === "snow") {
      ctx.fillStyle = "rgba(255,255,255,.8)"; ctx.beginPath();
      for (const f of flakes) {
        const y = ((f.y + (reduce ? 0 : t / 1000 * f.v)) % 1) * H, x = (f.x * W + Math.sin(t / 1500 + f.ph) * 14 + W) % W;
        ctx.moveTo(x + f.r, y); ctx.arc(x, y, f.r, 0, 6.2832);
      }
      ctx.fill();
    }

    // publish theme (about once a second)
    const phase = alt < -8 ? "night" : alt > 8 ? "day" : rising ? "dawn" : "dusk";
    state = { alt, phase, moonAlt: a.moon.alt, moonLit: (1 - Math.cos(a.elong * RAD)) / 2, rising, top: topC, bot: botC };
    if (t - themeAt > 900 || fixedMs != null) { themeAt = t; publish(); }
  }

  const ACCENT = { night: "#9db8ff", dawn: "#ffb38a", day: "#5eead4", dusk: "#ffb15e" };
  function publish() {
    const s = document.documentElement.style, st = state;
    s.setProperty("--sky-top", rgba(st.top)); s.setProperty("--sky-bot", rgba(st.bot));
    s.setProperty("--glass-a", (lerp(.3, .5, smooth(clamp((st.alt + 10) / 30, 0, 1)))).toFixed(2));
    s.setProperty("--accent", ACCENT[st.phase]);
    document.documentElement.dataset.phase = st.phase;
    canvas.dispatchEvent(new CustomEvent("skychange", { detail: st }));
  }

  function loop(t) {
    raf = requestAnimationFrame(loop);
    if (document.hidden) return;
    if (t - last < (reduce ? 20000 : 33)) return;
    last = t; frame(t);
  }

  resize();
  window.addEventListener("resize", () => { resize(); frame(performance.now()); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { last = 0; } });
  frame(performance.now());
  raf = requestAnimationFrame(loop);

  return {
    setLocation(la, lo) { lat = +la; lon = +lo; frame(performance.now()); },
    setWeather(code) { wx = wxKind(+code || 0); },
    setTime(ms) { fixedMs = ms; frame(performance.now()); },
    getState: () => state,
    stop() { cancelAnimationFrame(raf); }
  };
}
