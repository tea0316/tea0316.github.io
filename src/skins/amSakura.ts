// ======================================================================
// 桜月：月夜的櫻吹雪（sakura2）
//
//   開場：畫面從黃昏色慢慢暗成深藍夜空，月亮從上方淡入，花瓣在月光下帶一點銀白反光
//   播放中：花瓣的多寡與飄落速度跟著音量；封面上有一道淡淡的月光
//   封面上緣：偶爾停幾片花瓣，慢慢累積，下一陣風來時被吹走
//   櫻吹雪：副歌的大風，花瓣多到幾乎蓋住整個畫面；風過去後畫面變乾淨，月亮特別亮
//   暫停：花瓣定在半空（時間停住就會停），月光與月亮稍微變暗
//
//   所有畫面都只由「音樂的時間」決定，所以拖曳進度條也不會錯亂。
// ======================================================================

export type SakuraCue = {
  night: number; // 夜完全降臨的時間（秒）
  moon: [number, number]; // 月亮淡入的起訖（秒）
  chorus: [number, number][]; // 副歌：畫面稍微亮一點
  gusts: [number, number][]; // 陣風 [時間, 力道 0~1]；力道大於 0.6 就是「櫻吹雪」
  end: number; // 音樂結束：封面上的花瓣被輕輕吹走
  energy?: { step: number; data: string }; // 音量資料：每 step 秒一格（A-Za-z0-9+/ 代表 0~63）
};

export const DEFAULT_SAKURA_CUE: SakuraCue = {
  night: 24,
  moon: [3, 16],
  chorus: [
    [20.75, 36.25],
    [76, 125],
    [171.5, 217],
    [239.5, 290.5],
  ],
  gusts: [
    [20.75, 0.45],
    [76, 0.5],
    [171.5, 0.5],
    [239.5, 1],
  ],
  end: 290.5,
};

// ---------------------------------------------------------------- 小工具
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (x: number) => {
  const k = clamp(x);
  return k * k * (3 - 2 * k);
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const frac = (x: number) => x - Math.floor(x);
const hh = (i: number, k = 0) => frac(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453);
const win = (t: number, a: number, b: number, fin = 1.2, fout = 1.2) => ss((t - a) / fin) * (1 - ss((t - b) / fout));

type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mixc = (a: RGB, b: RGB, k: number): RGB => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const rgb = (c: RGB) => `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`;

// 黃昏 → 夜
const DUSK_TOP = hex("#3a2a55");
const DUSK_BOT = hex("#9a5468");
const NIGHT_TOP = hex("#060b1e");
const NIGHT_BOT = hex("#101c42");
const LIFT_TOP = hex("#0e1a45");
const LIFT_BOT = hex("#1f3a78");

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const eqCache = new Map<string, Uint8Array>();
function decode(data: string): Uint8Array {
  let a = eqCache.get(data);
  if (!a) {
    a = new Uint8Array(data.length);
    for (let i = 0; i < data.length; i++) a[i] = Math.max(0, B64.indexOf(data[i]));
    eqCache.set(data, a);
  }
  return a;
}

// 這一刻的音量（0~1），前後 1.5 秒平均，所以花瓣的變化是慢慢的
export function energyAt(t: number, c: SakuraCue): number {
  const e = c.energy;
  if (!e || !e.data) return t > 8 && t < c.end ? 0.5 : 0.08;
  const arr = decode(e.data);
  const at = (x: number) => {
    const f = clamp(x / e.step, 0, arr.length - 1);
    const i = Math.floor(f);
    const k = f - i;
    return (arr[i] * (1 - k) + arr[Math.min(arr.length - 1, i + 1)] * k) / 63;
  };
  let sum = 0;
  for (let d = -1.5; d <= 1.5; d += 0.5) sum += at(t + d);
  return sum / 7;
}

// 飛行時鐘：音量越大走得越快（花瓣落得越快）。是時間的積分，所以拖進度條也對
const TAU_STEP = 0.25;
const tauCache = new WeakMap<SakuraCue, Float32Array>();
function tauTable(c: SakuraCue): Float32Array {
  let a = tauCache.get(c);
  if (a) return a;
  const n = Math.ceil(400 / TAU_STEP);
  a = new Float32Array(n + 1);
  for (let i = 1; i <= n; i++) a[i] = a[i - 1] + TAU_STEP * (0.5 + 0.9 * energyAt(i * TAU_STEP, c));
  tauCache.set(c, a);
  return a;
}
function tauAt(t: number, c: SakuraCue): number {
  const a = tauTable(c);
  const f = clamp(t / TAU_STEP, 0, a.length - 1.001);
  const i = Math.floor(f);
  return a[i] + (a[i + 1] - a[i]) * (f - i);
}

const gustDur = (pow: number) => (pow > 0.6 ? 7.5 : 3.5);

export type SakuraState = {
  top: string;
  bottom: string;
  e: number; // 音量
  dens: number; // 花瓣的多寡 0~1
  wind: number; // 風：花瓣被吹斜的程度
  chorus: number;
  night: number; // 夜的程度 0~1
  moonA: number; // 月亮出現的程度
  boost: number; // 櫻吹雪過後月亮特別亮
  gustK: number; // 陣風正在吹的程度
  tau: number;
};

export function sakuraAt(t: number, c: SakuraCue): SakuraState {
  const e = energyAt(t, c);
  const night = ss(t / Math.max(1, c.night));
  const chorus = c.chorus.reduce((m, r) => Math.max(m, win(t, r[0], r[1], 1.5, 1.5)), 0);
  const moonA = ss((t - c.moon[0]) / Math.max(0.1, c.moon[1] - c.moon[0]));

  let gustK = 0;
  let clean = 1;
  let boost = 0;
  for (const [t0, pow] of c.gusts) {
    const dur = gustDur(pow);
    gustK = Math.max(gustK, pow * ss((t - t0 + 1) / 1.5) * (1 - ss((t - t0 - dur) / 1.5)));
    const ge = t0 + dur;
    // 風過去之後花瓣變少、畫面變乾淨，再慢慢回來
    clean = Math.min(clean, 1 - pow * 0.85 * ss((t - ge) / 1.5) * (1 - ss((t - ge - 1.5) / (5 + 8 * pow))));
    if (pow > 0.6) boost = Math.max(boost, ss((t - ge) / 2.5) * (1 - ss((t - ge - 14) / 6)));
  }
  const dens = clamp((0.08 + 0.92 * Math.pow(e, 1.1)) * clean + 0.55 * gustK);
  const wind = clamp(e * e * 1.1 + 0.12 * Math.sin(t * 0.37) + gustK * 1.1, 0, 1.6);

  let top = mixc(DUSK_TOP, NIGHT_TOP, night);
  let bot = mixc(DUSK_BOT, NIGHT_BOT, night);
  top = mixc(top, LIFT_TOP, chorus * 0.55 * night);
  bot = mixc(bot, LIFT_BOT, chorus * 0.55 * night);
  top = mixc(top, LIFT_TOP, boost * 0.4);
  bot = mixc(bot, LIFT_BOT, boost * 0.4);
  return { top: rgb(top), bottom: rgb(bot), e, dens, wind, chorus, night, moonA, boost, gustK, tau: tauAt(t, c) };
}

// ---------------------------------------------------------------- 畫布
function fitCanvas(cv: HTMLCanvasElement, w: number, h: number) {
  const k = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  const pw = Math.round(w * k);
  const ph = Math.round(h * k);
  if (cv.width !== pw || cv.height !== ph) {
    cv.width = pw;
    cv.height = ph;
  }
  const ctx = cv.getContext("2d");
  if (!ctx) return null;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return ctx;
}

function rrect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// 一片花瓣（有缺口的水滴形）。flip = 翻面（1 正面、接近 0 是側面）
function petal(ctx: CanvasRenderingContext2D, x: number, y: number, rot: number, s: number, flip: number, fill: string, alpha: number) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(flip, 1);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, s);
  ctx.bezierCurveTo(s * 0.95, s * 0.5, s * 0.8, -s * 0.7, s * 0.14, -s);
  ctx.lineTo(0, -s * 0.8);
  ctx.lineTo(-s * 0.14, -s);
  ctx.bezierCurveTo(-s * 0.8, -s * 0.7, -s * 0.95, s * 0.5, 0, s);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// 花瓣顏色：白天偏粉，夜裡在月光下偏銀白
const PINK: RGB = [250, 203, 218];
const SILVER: RGB = [228, 238, 255];
const petalFill = (night: number, i: number) => {
  const k = night * (0.55 + 0.25 * hh(i, 9));
  return rgb(mixc(i % 3 === 0 ? [240, 170, 195] : PINK, SILVER, k));
};

// ---------------------------------------------------------------- 封面位置
export type Geom = { W: number; H: number; cl: number; ct: number; cw: number; ch: number; cr: number };

// ---------------------------------------------------------------- 飄落的花瓣
const N_BACK = 64;
const N_FRONT = 44;
function basePetals(ctx: CanvasRenderingContext2D, t: number, s: SakuraState, W: number, H: number, front: boolean) {
  const n = front ? N_FRONT : N_BACK;
  const salt = front ? 977 : 0;
  for (let i = 0; i < n; i++) {
    const id = i + salt;
    const r = frac(id * 0.6180339 + 0.31);
    const k = clamp((s.dens - r) * 9);
    if (k <= 0.01) continue;
    const d = 0.3 + 0.7 * frac(id * 0.5698403 + 0.47);
    const v = front ? 46 + 40 * d : 22 + 30 * d;
    const x0 = frac(id * 0.7548776 + 0.11) * W;
    const y0 = frac(id * 0.381966 + 0.53) * (H + 60);
    const y = ((y0 + s.tau * v) % (H + 60)) - 30;
    const amp = 10 + 26 * frac(id * 0.912 + 0.2);
    const f = 0.3 + 0.5 * frac(id * 0.447 + 0.7);
    let x = x0 + Math.sin(t * f + id) * amp + s.wind * 100 * d * (0.3 + y / H);
    x = (((x % (W + 60)) + (W + 60)) % (W + 60)) - 30;
    const size = front ? 4.6 + 4.6 * d : 2.6 + 3.2 * d;
    const rot = t * (0.5 + hh(id, 5)) + id;
    const flip = 0.3 + 0.7 * Math.abs(Math.cos(t * (1 + hh(id, 6)) + id));
    const a = (front ? 0.92 : 0.5) * k;
    petal(ctx, x, y, rot, size, flip, petalFill(s.night, id), a);
    // 月光下的反光：偶爾一閃
    if (s.night > 0.3 && front) {
      const tw = Math.pow(0.5 + 0.5 * Math.sin(t * 1.7 + id * 2.3), 8);
      if (tw > 0.08) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, size * 2.4);
        g.addColorStop(0, `rgba(255,255,255,${(0.5 * tw * s.night * k).toFixed(3)})`);
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.globalAlpha = 1;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, size * 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- 櫻吹雪：陣風吹過的花瓣
function gustPetals(ctx: CanvasRenderingContext2D, t: number, c: SakuraCue, s: SakuraState, W: number, H: number) {
  c.gusts.forEach(([t0, pow], gi) => {
    const dur = gustDur(pow);
    if (t < t0 - 0.2 || t > t0 + dur + 6) return;
    const n = pow > 0.6 ? 380 : 70;
    for (let i = 0; i < n; i++) {
      const id = gi * 1000 + i;
      const tk = t0 + hh(id, 1) * dur * 0.8;
      const life = 2.2 + 2.6 * hh(id, 2);
      const u = (t - tk) / life;
      if (u < 0 || u > 1) continue;
      const near = hh(id, 3);
      const size = (pow > 0.6 ? 6 : 5) + 8 * near;
      const x = lerp(-30 - 70 * hh(id, 4), W + 70, Math.pow(u, 0.85)) + 24 * Math.sin(u * 9 + hh(id, 5) * 6);
      const y = H * (-0.05 + 0.95 * hh(id, 6)) + 60 * Math.sin(u * Math.PI * 2 + hh(id, 7) * 6) + H * 0.2 * u * (hh(id, 8) - 0.3);
      const rot = (t - tk) * (2 + 4 * hh(id, 10)) + hh(id, 11) * 6;
      const flip = 0.25 + 0.75 * Math.abs(Math.cos((t - tk) * (3 + 3 * hh(id, 12)) + id));
      const a = ss(u / 0.1) * (1 - ss((u - 0.85) / 0.15)) * (0.65 + 0.3 * near);
      petal(ctx, x, y, rot, size, flip, petalFill(s.night, id), a);
    }
    // 風最強的時候，整個畫面蒙上一層淡淡的粉白
    if (pow > 0.6) {
      const a = 0.2 * pow * ss((t - t0 + 0.5) / 1.5) * (1 - ss((t - t0 - dur * 0.75) / (dur * 0.3)));
      if (a > 0.01) {
        ctx.globalAlpha = 1;
        ctx.fillStyle = `rgba(255,232,242,${a.toFixed(3)})`;
        ctx.fillRect(0, 0, W, H);
      }
    }
  });
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- 封面上緣：停下來的花瓣
const PILE_MAX = 12;
function pilePetals(ctx: CanvasRenderingContext2D, t: number, c: SakuraCue, s: SakuraState, g: Geom) {
  const cuts = [0, ...c.gusts.map((x) => x[0]).sort((a, b) => a - b), c.end];
  for (let ci = 0; ci < cuts.length - 1; ci++) {
    const a = cuts[ci];
    const b = cuts[ci + 1];
    if (t < a || t > b + 3) continue;
    const m = clamp(Math.round((b - a) / 6), 2, PILE_MAX);
    const isEnd = ci === cuts.length - 2;
    for (let j = 0; j < m; j++) {
      const id = ci * 40 + j;
      const ta = a + 5 + Math.max(2, b - a - 9) * hh(id, 1);
      const tb = b + 1.2 * hh(id, 2) * (isEnd ? 2 : 1); // 被吹走的時間（錯開）
      if (t < ta) continue;
      const ux = 0.04 + 0.92 * ((j + 0.15 + 0.7 * hh(id, 3)) / m);
      const x0 = g.cl + g.cw * ux;
      const y0 = g.ct + 1;
      const rest = (hh(id, 4) - 0.5) * 1.6; // 停下來的角度
      const size = 4.2 + 2.6 * hh(id, 5);
      const fall = ss((t - ta) / 0.9); // 從上方落下來
      let x = x0 + (1 - fall) * 14 * (hh(id, 6) - 0.5);
      let y = y0 - (1 - fall) * 46 - size * 0.25;
      let rot = rest + (1 - fall) * 2.2;
      let al = clamp((t - ta) / 0.3);
      let flip = 0.55 + 0.4 * hh(id, 7);
      if (t > tb) {
        const u = (t - tb) / 1.6;
        if (u >= 1) continue;
        x += u * u * (isEnd ? 90 : 360) * (0.6 + 0.8 * hh(id, 8));
        y -= 30 * Math.sin(u * Math.PI) * hh(id, 9);
        rot += u * 5;
        flip = 0.3 + 0.7 * Math.abs(Math.cos(u * 8 + id));
        al *= 1 - ss((u - 0.5) / 0.5);
      }
      petal(ctx, x, y, rot, size, flip, petalFill(s.night, id), 0.95 * al);
    }
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- 主要繪製
export function sakuraDraw(
  root: HTMLElement,
  np: HTMLElement,
  back: HTMLCanvasElement,
  front: HTMLCanvasElement,
  t: number,
  c: SakuraCue,
  s: SakuraState,
  pauseK: number,
) {
  const W = root.offsetWidth;
  const H = root.offsetHeight;
  if (!W || !H) return;
  const cb = fitCanvas(back, W, H);
  const cf = fitCanvas(front, W, H);
  if (!cb || !cf) return;
  const cv = np.querySelector<HTMLElement>(".am-np-cover");
  let g: Geom = { W, H, cl: W * 0.1, ct: H * 0.16, cw: W * 0.8, ch: W * 0.8, cr: 10 };
  if (cv) {
    const r = parseFloat(getComputedStyle(cv).borderTopLeftRadius || "10");
    g = { W, H, cl: cv.offsetLeft, ct: cv.offsetTop, cw: cv.offsetWidth, ch: cv.offsetHeight, cr: Number.isFinite(r) ? r : 10 };
  }

  // ===== 後層：黃昏的地平線、星星、月亮、遠處的花瓣 =====
  const dusk = 1 - s.night;
  if (dusk > 0.01) {
    const gr = cb.createLinearGradient(0, H * 0.5, 0, H);
    gr.addColorStop(0, "rgba(255,150,110,0)");
    gr.addColorStop(1, `rgba(255,160,120,${(0.4 * dusk).toFixed(3)})`);
    cb.fillStyle = gr;
    cb.fillRect(0, H * 0.5, W, H * 0.5);
  }
  const dim = 1 - 0.3 * pauseK;
  const starA = s.night * s.night * (1 - 0.5 * s.boost);
  if (starA > 0.02) {
    for (let i = 0; i < 30; i++) {
      const x = hh(i, 41) * W;
      const y = hh(i, 42) * H * 0.5;
      const tw = 0.45 + 0.55 * Math.sin(t * (0.5 + hh(i, 43)) + i * 3);
      cb.fillStyle = `rgba(225,235,255,${(0.55 * starA * tw * dim).toFixed(3)})`;
      cb.beginPath();
      cb.arc(x, y, 0.5 + 0.9 * hh(i, 44), 0, Math.PI * 2);
      cb.fill();
    }
  }
  // 月亮：從上方慢慢降下來、淡入。櫻吹雪過後特別亮
  const mR = W * 0.072;
  const mx = W * 0.74;
  const my = H * 0.066 - (1 - s.moonA) * 38;
  const lit = (0.8 + 0.1 * s.chorus + 0.35 * s.boost) * dim;
  const breath = 1 + 0.03 * Math.sin(t * 0.9);
  if (s.moonA > 0.01) {
    const gr = cb.createRadialGradient(mx, my, mR * 0.5, mx, my, mR * (4.4 + 2 * s.boost) * breath);
    gr.addColorStop(0, `rgba(255,238,185,${(0.5 * lit * s.moonA).toFixed(3)})`);
    gr.addColorStop(1, "rgba(255,225,160,0)");
    cb.fillStyle = gr;
    cb.beginPath();
    cb.arc(mx, my, mR * 7, 0, Math.PI * 2);
    cb.fill();
    const md = cb.createRadialGradient(mx - mR * 0.3, my - mR * 0.3, mR * 0.1, mx, my, mR);
    md.addColorStop(0, "#fffdf0");
    md.addColorStop(0.55, "#fff1bf");
    md.addColorStop(1, "#f6dc94");
    cb.globalAlpha = clamp(s.moonA * lit);
    cb.fillStyle = md;
    cb.beginPath();
    cb.arc(mx, my, mR * breath, 0, Math.PI * 2);
    cb.fill();
    cb.globalAlpha = 1;
  }
  basePetals(cb, t, s, W, H, false);

  // ===== 前層 =====
  // 月光：一道淡淡的光從右上斜斜灑在封面上
  if (s.moonA > 0.02) {
    const a = (0.05 + 0.04 * (0.5 + 0.5 * Math.sin(t * 0.8)) + 0.05 * s.chorus + 0.12 * s.boost) * s.moonA * (1 - 0.45 * pauseK);
    cf.save();
    rrect(cf, g.cl, g.ct, g.cw, g.ch, g.cr);
    cf.clip();
    const lg = cf.createLinearGradient(g.cl + g.cw, g.ct, g.cl + g.cw * 0.1, g.ct + g.ch * 0.9);
    lg.addColorStop(0, `rgba(215,228,255,${(a * 1.9).toFixed(3)})`);
    lg.addColorStop(0.5, `rgba(215,228,255,${(a * 0.6).toFixed(3)})`);
    lg.addColorStop(1, "rgba(215,228,255,0)");
    cf.fillStyle = lg;
    cf.fillRect(g.cl, g.ct, g.cw, g.ch);
    cf.restore();
    // 右上角的邊緣被月亮照亮
    cf.strokeStyle = `rgba(235,242,255,${(a * 2.4).toFixed(3)})`;
    cf.lineWidth = 1;
    cf.beginPath();
    cf.moveTo(g.cl + g.cw * 0.45, g.ct + 0.5);
    cf.lineTo(g.cl + g.cw - g.cr, g.ct + 0.5);
    cf.arcTo(g.cl + g.cw - 0.5, g.ct + 0.5, g.cl + g.cw - 0.5, g.ct + g.cr, g.cr);
    cf.lineTo(g.cl + g.cw - 0.5, g.ct + g.ch * 0.4);
    cf.stroke();
  }
  pilePetals(cf, t, c, s, g);
  basePetals(cf, t, s, W, H, true);
  gustPetals(cf, t, c, s, W, H);
}