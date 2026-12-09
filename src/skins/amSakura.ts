// ======================================================================
// 桜月：月夜的櫻吹雪（sakura2）
//
//   開場：畫面從黃昏色慢慢暗成深藍夜空，月亮從上方淡入，花瓣在月光下帶一點銀白反光
//   播放中：花瓣的多寡與飄落速度跟著音量；封面上有一道淡淡的月光
//   封面上緣：偶爾停幾片花瓣，慢慢累積，下一陣風來時被吹走
//   櫻吹雪：副歌的大風。一條斜線的風鋒面由左上掃向右下，被掃到的花瓣才被捲起；
//          所有花瓣共用同一個風場（含亂流），近景大而模糊、遠景小而淡；風過去後花瓣慢慢從上方補回來，月亮特別亮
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

// ---------------------------------------------------------------- 風
// 風從左上往右下吹（DIRA 是往下偏的角度）。風鋒面是一條斜線，由左上掃向右下
const DIRA = 0.42;
const CD = Math.cos(DIRA);
const SD = Math.sin(DIRA);
type Gust = { t0: number; pow: number; dur: number; umax: number; sweep: number };
const gustCache = new WeakMap<SakuraCue, Gust[]>();
function gustsOf(c: SakuraCue): Gust[] {
  let r = gustCache.get(c);
  if (r) return r;
  r = c.gusts
    .map(([t0, pow]) => ({ t0, pow, dur: gustDur(pow), umax: 140 + 140 * pow, sweep: gustDur(pow) * 0.6 }))
    .sort((a, b) => a.t0 - b.t0);
  gustCache.set(c, r);
  return r;
}
// 風的強弱：很快吹起來，吹一陣子，再慢慢停
const windEnv = (g: Gust, t: number) => ss((t - g.t0 + 0.3) / 0.9) * (1 - ss((t - g.t0 - g.dur) / (g.dur * 0.7)));
// 一個位置離風鋒面起點有多遠（0 = 左上角、1 = 右下角）
const frontP = (x: number, y: number, W: number, H: number) => clamp((x * 0.85 + y * 0.45) / (W * 0.85 + H * 0.45), -0.1, 1);

const baseDens = (t: number, c: SakuraCue) => clamp(0.08 + 0.92 * Math.pow(energyAt(t, c), 1.1));
const baseWind = (t: number, c: SakuraCue) => clamp(Math.pow(energyAt(t, c), 2) * 1.1 + 0.12 * Math.sin(t * 0.37), 0, 1.6);

// 一片花瓣被風帶著飛：從 (x0,y0) 開始、有速度、受共用的風場影響（含亂流）。
// 每個畫面從頭積分一次，所以結果只跟時間有關，拖進度條也對
function fly(g: Gust, x0: number, y0: number, vx0: number, vy0: number, t0: number, t: number, dp: number, ph: number, fall: number, out: { x: number; y: number }) {
  let x = x0;
  let y = y0;
  let vx = vx0;
  let vy = vy0;
  const age = t - t0;
  const DT = 0.15;
  const n = Math.floor(age / DT);
  let tt = t0;
  for (let i = 0; i <= n; i++) {
    const dt = i < n ? DT : age - n * DT;
    if (dt <= 0) break;
    const s = windEnv(g, tt);
    const U = g.umax * s;
    const tvx = U * CD * dp + s * dp * (70 * Math.sin(y * 0.013 + tt * 1.3 + ph) + 40 * Math.sin(x * 0.021 - tt * 0.9 + ph * 1.7)) + (1 - s) * 18 * Math.sin(tt * 0.9 + ph);
    const tvy = U * SD * dp * 0.55 + s * dp * (120 * Math.cos(x * 0.012 + tt * 1.1 + ph) + 50 * Math.sin(y * 0.02 + tt * 1.7 + ph * 0.6)) - s * 30 + fall * (1.1 - 0.7 * s);
    const a = Math.min(1, dt / 0.45);
    vx += (tvx - vx) * a;
    vy += (tvy - vy) * a;
    x += vx * dt;
    y += vy * dt;
    tt += dt;
  }
  out.x = x;
  out.y = y;
}
const offscreen = (x: number, y: number, W: number, H: number) => x > W + 90 || y > H + 90 || x < -140 || y < -140;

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
  let boost = 0;
  for (const g of gustsOf(c)) {
    gustK = Math.max(gustK, g.pow * ss((t - g.t0 + 1) / 1.5) * (1 - ss((t - g.t0 - g.dur) / 1.5)));
    // 大風過後：月亮特別亮
    if (g.pow > 0.6) boost = Math.max(boost, ss((t - g.t0 - g.dur) / 2.5) * (1 - ss((t - g.t0 - g.dur - 14) / 6)));
  }
  const dens = baseDens(t, c);
  const wind = baseWind(t, c);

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

// 一片花瓣（有缺口的水滴形）。flip = 翻面（1 正面、接近 0 是側面）。blur > 0 = 近景失焦的柔邊
function petal(ctx: CanvasRenderingContext2D, x: number, y: number, rot: number, s: number, flip: number, fill: string, alpha: number, blur = 0) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(flip, 1);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = fill;
  if (blur > 0) {
    ctx.shadowColor = fill;
    ctx.shadowBlur = blur;
  }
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

// 花瓣顏色：白天偏粉，夜裡在月光下偏銀白；正面朝向月亮時亮、側面時暗（才有立體感）
const PINK: RGB = [250, 203, 218];
const DEEP: RGB = [240, 170, 195];
const SILVER: RGB = [228, 238, 255];
const SHADE: RGB = [96, 102, 160];
function tone(night: number, id: number, lit: number): string {
  const base = mixc(id % 3 === 0 ? DEEP : PINK, SILVER, night * (0.55 + 0.25 * hh(id, 9)));
  let c = mixc(base, SHADE, (1 - lit) * 0.5 * (0.4 + 0.6 * night));
  if (lit > 0.8) c = mixc(c, [255, 255, 255], (lit - 0.8) * night);
  return rgb(c);
}

// ---------------------------------------------------------------- 封面位置
export type Geom = { W: number; H: number; cl: number; ct: number; cw: number; ch: number; cr: number };

// ---------------------------------------------------------------- 平常飄落的花瓣（風來時被掃到的才會被捲走）
const N_BACK = 64;
const N_FRONT = 44;
const N_BASE = N_BACK + N_FRONT;
type BaseSpec = { id: number; front: boolean; r: number; d: number; v: number; x0: number; y0: number; amp: number; f: number };
const specCache: BaseSpec[] = [];
function baseSpec(j: number): BaseSpec {
  let sp = specCache[j];
  if (sp) return sp;
  const front = j >= N_BACK;
  const id = front ? 977 + (j - N_BACK) : j;
  const d = 0.3 + 0.7 * frac(id * 0.5698403 + 0.47);
  sp = {
    id,
    front,
    r: frac(id * 0.6180339 + 0.31),
    d,
    v: front ? 46 + 40 * d : 22 + 30 * d,
    x0: frac(id * 0.7548776 + 0.11),
    y0: frac(id * 0.381966 + 0.53),
    amp: 10 + 26 * frac(id * 0.912 + 0.2),
    f: 0.3 + 0.5 * frac(id * 0.447 + 0.7),
  };
  specCache[j] = sp;
  return sp;
}
// 正常飄落時的位置（wc = 已經繞了第幾圈，從上面重新進來才算一圈）
function basePos(sp: BaseSpec, t: number, tau: number, wind: number, W: number, H: number) {
  const yy = sp.y0 * (H + 60) + tau * sp.v;
  const wc = Math.floor(yy / (H + 60));
  const y = yy - wc * (H + 60) - 30;
  let x = sp.x0 * W + Math.sin(t * sp.f + sp.id) * sp.amp + wind * 100 * sp.d * (0.3 + y / H);
  x = (((x % (W + 60)) + (W + 60)) % (W + 60)) - 30;
  return { x, y, wc };
}

// 每陣風、每片平常花瓣：什麼時候被風鋒面掃到、被掃到時的位置。尺寸改變才重算
type Sweep = { ta: number; x: number; y: number; wc: number; ok: boolean };
const sweepCache = new WeakMap<SakuraCue, { key: string; tab: Sweep[][] }>();
function sweepTable(c: SakuraCue, W: number, H: number): Sweep[][] {
  const key = `${Math.round(W)}x${Math.round(H)}`;
  const hit = sweepCache.get(c);
  if (hit && hit.key === key) return hit.tab;
  const gs = gustsOf(c);
  const prevWc: number[] = new Array(N_BASE).fill(-1);
  const prevTa: number[] = new Array(N_BASE).fill(-1e9);
  const tab: Sweep[][] = gs.map((g) => {
    const row: Sweep[] = [];
    for (let j = 0; j < N_BASE; j++) {
      const sp = baseSpec(j);
      const p0 = basePos(sp, g.t0, tauAt(g.t0, c), baseWind(g.t0, c), W, H);
      const ta = g.t0 + frontP(p0.x, p0.y, W, H) * g.sweep;
      const p = basePos(sp, ta, tauAt(ta, c), baseWind(ta, c), W, H);
      const onScreen = p.x > -10 && p.x < W + 10 && p.y > -10 && p.y < H + 10;
      // 前一陣風掃走的花瓣，還沒從上面補回來就不會再被掃
      const deadFromBefore = prevTa[j] > -1e8 && p.wc <= prevWc[j];
      const ok = onScreen && sp.r < baseDens(ta, c) - 0.02 && !deadFromBefore;
      if (ok) {
        prevWc[j] = p.wc;
        prevTa[j] = ta;
      }
      row.push({ ta, x: p.x, y: p.y, wc: p.wc, ok });
    }
    return row;
  });
  sweepCache.set(c, { key, tab });
  return tab;
}

const tmp = { x: 0, y: 0 };
function basePetals(cb: CanvasRenderingContext2D, cf: CanvasRenderingContext2D, t: number, c: SakuraCue, s: SakuraState, W: number, H: number) {
  const tab = sweepTable(c, W, H);
  const gs = gustsOf(c);
  for (let j = 0; j < N_BASE; j++) {
    const sp = baseSpec(j);
    const ctx = sp.front ? cf : cb;
    const k = clamp((s.dens - sp.r) * 9);
    const size = sp.front ? 4.6 + 4.6 * sp.d : 2.6 + 3.2 * sp.d;
    const spin = 0.5 + hh(sp.id, 5);
    const flipRate = 1 + hh(sp.id, 6) * 2.5;
    // 被最近一陣風掃過了嗎
    let gi = -1;
    for (let q = gs.length - 1; q >= 0; q--) {
      if (tab[q][j].ok && tab[q][j].ta <= t) {
        gi = q;
        break;
      }
    }
    let x: number;
    let y: number;
    let alpha = (sp.front ? 0.92 : 0.5) * k;
    let rot = t * spin + sp.id;
    let flip = 0.3 + 0.7 * Math.abs(Math.cos(t * flipRate + sp.id));
    let blown = false;
    const pos = basePos(sp, t, s.tau, s.wind, W, H);
    x = pos.x;
    y = pos.y;
    if (gi >= 0) {
      const sw = tab[gi][j];
      if (pos.wc <= sw.wc) {
        // 還沒從上面補回來：這片正在被風帶著飛，飛出畫面就不見
        const age = t - sw.ta;
        if (age > 16) continue;
        const g = gs[gi];
        const ph = hh(sp.id, 20) * 6.28;
        fly(g, sw.x, sw.y, 0, sp.v * 0.8, sw.ta, t, 0.55 + 0.9 * sp.d, ph, sp.v * 1.3, tmp);
        if (offscreen(tmp.x, tmp.y, W, H)) continue;
        x = tmp.x;
        y = tmp.y;
        alpha = sp.front ? 0.92 : 0.5; // 飛的時候不淡出
        rot = ph + age * (2 + 3 * hh(sp.id, 7));
        flip = 0.15 + 0.85 * Math.abs(Math.cos(age * (4 + 5 * hh(sp.id, 8)) + ph));
        blown = true;
      }
    }
    if (!blown && k <= 0.01) continue;
    petal(ctx, x, y, rot, size, flip, tone(s.night, sp.id, flip), alpha);
    // 月光下的反光：偶爾一閃
    if (s.night > 0.3 && sp.front && !blown) {
      const tw = Math.pow(0.5 + 0.5 * Math.sin(t * 1.7 + sp.id * 2.3), 8);
      if (tw > 0.08) {
        const g2 = ctx.createRadialGradient(x, y, 0, x, y, size * 2.4);
        g2.addColorStop(0, `rgba(255,255,255,${(0.5 * tw * s.night * k).toFixed(3)})`);
        g2.addColorStop(1, "rgba(255,255,255,0)");
        ctx.globalAlpha = 1;
        ctx.fillStyle = g2;
        ctx.beginPath();
        ctx.arc(x, y, size * 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  cb.globalAlpha = 1;
  cf.globalAlpha = 1;
}

// ---------------------------------------------------------------- 櫻吹雪：風鋒面帶來的整團花瓣
// 從畫面左上外面進來，跟著風鋒面一起被捲過畫面。遠、中、近三層：近景大而模糊、快；遠景小而淡
const LAYER_SIZE = [3.4, 7.2, 15];
const LAYER_DP = [0.6, 1, 1.5];
function cloudPetals(cb: CanvasRenderingContext2D, cf: CanvasRenderingContext2D, t: number, c: SakuraCue, s: SakuraState, W: number, H: number) {
  gustsOf(c).forEach((g, gi) => {
    if (t < g.t0 - 1 || t > g.t0 + g.sweep + 22) return;
    const n = Math.round(40 + 520 * g.pow * g.pow);
    for (let i = 0; i < n; i++) {
      const id = gi * 1000 + i;
      const edge = hh(id, 1) > 0.42; // 從上緣進來，或從左緣進來
      const sx = edge ? -80 + (W * 0.95 + 80) * hh(id, 2) : -40 - 50 * hh(id, 2);
      const sy = edge ? -30 - 50 * hh(id, 3) : -60 + (H * 0.75 + 60) * hh(id, 3);
      const ts = g.t0 + frontP(sx, sy, W, H) * g.sweep * 0.9 + hh(id, 4) * 1.4 - 0.2;
      const age = t - ts;
      if (age < 0 || age > 16) continue;
      const rd = hh(id, 5);
      const d = rd < 0.3 ? 0 : rd < 0.78 ? 1 : 2;
      const dp = LAYER_DP[d];
      const ph = hh(id, 20) * 6.28;
      fly(g, sx, sy, 120 * dp, 40 * dp, ts, t, dp, ph, 70 * dp, tmp);
      if (offscreen(tmp.x, tmp.y, W, H)) continue;
      if (age > 1.5 && (tmp.x < -20 || tmp.y < -20) && age > 4) continue;
      const size = LAYER_SIZE[d] * (0.8 + 0.5 * hh(id, 6));
      const rot = ph + age * (1.5 + 3.5 * hh(id, 7));
      const flip = 0.15 + 0.85 * Math.abs(Math.cos(age * (4 + 6 * hh(id, 8)) + ph));
      const ctx = d === 0 ? cb : cf;
      petal(ctx, tmp.x, tmp.y, rot, size, flip, tone(s.night, id, flip), d === 0 ? 0.55 : d === 1 ? 0.92 : 0.8, d === 2 ? 7 + size * 0.35 : 0);
    }
  });
  cb.globalAlpha = 1;
  cf.globalAlpha = 1;
}

// ---------------------------------------------------------------- 封面上緣：停下來的花瓣
const PILE_MAX = 12;
function pilePetals(ctx: CanvasRenderingContext2D, t: number, c: SakuraCue, s: SakuraState, g: Geom) {
  const cuts: { t: number; g: Gust | null }[] = [{ t: 0, g: null }, ...gustsOf(c).map((x) => ({ t: x.t0, g: x })), { t: c.end, g: null }];
  for (let ci = 0; ci < cuts.length - 1; ci++) {
    const a = cuts[ci].t;
    const b = cuts[ci + 1].t;
    const gb = cuts[ci + 1].g;
    if (t < a || t > b + 8) continue;
    const m = clamp(Math.round((b - a) / 6), 2, PILE_MAX);
    const isEnd = !gb;
    for (let j = 0; j < m; j++) {
      const id = ci * 40 + j;
      const ux = 0.04 + 0.92 * ((j + 0.15 + 0.7 * hh(id, 3)) / m);
      const x0 = g.cl + g.cw * ux;
      const y0 = g.ct + 1;
      // 被吹走的時間：風鋒面掃到這個位置的瞬間（音樂結束時則是輕輕吹走）
      const tb = gb ? gb.t0 + frontP(x0, y0, g.W, g.H) * gb.sweep + 0.12 * hh(id, 2) : c.end + 2.4 * hh(id, 2);
      const ta = Math.min(a + 5 + Math.max(2, b - a - 9) * hh(id, 1), tb - 1);
      if (t < ta) continue;
      const rest = (hh(id, 4) - 0.5) * 1.6;
      const size = 4.2 + 2.6 * hh(id, 5);
      const fall = ss((t - ta) / 0.9);
      let x = x0 + (1 - fall) * 14 * (hh(id, 6) - 0.5);
      let y = y0 - (1 - fall) * 46 - size * 0.25;
      let rot = rest + (1 - fall) * 2.2;
      let al = clamp((t - ta) / 0.3);
      let flip = 0.55 + 0.4 * hh(id, 7);
      if (t > tb) {
        const u = (t - tb) / 2.2;
        const e = u * u;
        x += e * (isEnd ? 110 : 520) * (0.6 + 0.8 * hh(id, 8));
        y += -70 * Math.sin(Math.min(1, u) * Math.PI * 0.9) * hh(id, 9) + e * 150 * hh(id, 10);
        rot += u * 6;
        flip = 0.2 + 0.8 * Math.abs(Math.cos(u * 11 + id));
        if (offscreen(x, y, g.W, g.H) || u > 3) continue;
        if (isEnd) al *= 1 - ss(u - 0.4);
      }
      petal(ctx, x, y, rot, size, flip, tone(s.night, id, flip), 0.95 * al);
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
  basePetals(cb, cf, t, c, s, W, H);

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
  cloudPetals(cb, cf, t, c, s, W, H);
}