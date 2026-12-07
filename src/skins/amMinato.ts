// ======================================================================
// 港区パセリ 夜景特效（minato2）：全部是「播放時間」的函數，拖進度條也正確
// 時間點放在 minato2.cue.json，覺得位置不準就改那個檔
//
// 畫面由這些元素組成（全部寫實、不卡通）：
//   城市光點 ：少量暖色的失焦燈光，副歌時跟著拍子亮一下
//   東京鐵塔 ：右邊一座很淡的橘紅色鐵塔，副歌時跟著拍子明暗
//   唇印     ：封面上慢慢出現淡淡的唇印，副歌結束時被手指抹開
//   窗上人影 ：遠處亮著燈的窗戶裡，兩個靠得很近的模糊人影，一閃就沒
//   門縫的光 ：左邊一條細細的暖色光線，間奏時慢慢變寬，「全部靜音」時被關上
// ======================================================================

export type MinatoCue = {
  beat: [number, number]; // [一拍幾秒, 第一拍的位置]
  chorus: [number, number][]; // 副歌：光點、霓虹全開，跟著拍子閃
  whisper: [number, number]; // 很輕的段落：光線變暗變柔
  bridge: [number, number]; // 間奏：門縫的光慢慢變寬
  drop: [number, number]; // 全部靜音：整個熄燈
  outro: [number, number]; // 尾奏：慢慢暗下去
  // 唇印：[出現的時間, 被抹開的時間, 位置 u, 位置 v（封面內 0~1）, 傾斜角度, 大小]
  marks: [number, number, number, number, number, number][];
  windows: [number, number][]; // 窗上人影出現的 [時間, 持續幾秒]
  energy?: { step: number; data: string }; // 音量資料
};

export const DEFAULT_MINATO_CUE: MinatoCue = {
  beat: [0.4762, 0.09],
  chorus: [
    [67.25, 107.4],
    [143.5, 167],
    [201.8, 230],
  ],
  whisper: [107.5, 121],
  bridge: [167, 200.25],
  drop: [200.25, 201.8],
  outro: [231.4, 244],
  marks: [
    [36, 52, 0.5, 0.86, -12, 1],
    [67.25, 107.4, 0.8, 0.8, 14, 1.1],
    [87, 107.4, 0.18, 0.3, -20, 0.9],
    [143.5, 167, 0.22, 0.24, -16, 1.1],
    [201.8, 230, 0.72, 0.28, 10, 1.2],
  ],
  windows: [
    [24, 5.5],
    [78, 5],
    [128, 6],
    [176, 8],
    [214, 5],
  ],
};

const ss = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const frac = (x: number) => x - Math.floor(x);
const hh = (i: number, k = 0) => frac(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453);

type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const rgb = (c: RGB) => `rgb(${c.map((v) => Math.round(v)).join(",")})`;
const inAny = (t: number, arr: [number, number][]) => arr.some(([a, b]) => t >= a && t < b);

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

// 這一刻的音量（0~1），前後 1.5 秒平均
export function energyAt(t: number, c: MinatoCue): number {
  const e = c.energy;
  if (!e || !e.data) return 0.6;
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

export type MinatoState = {
  top: string;
  bottom: string;
  e: number; // 音量
  lit: number; // 整體亮度：全部靜音時趨近 0
  chorus: number; // 副歌程度 0~1
  pulse: number; // 副歌每拍的脈動 0~1（很快消退）
  door: number; // 門縫的寬度（px）
  flash: number; // 全部靜音結束、音樂回來的瞬間閃光
  dark: number; // 全部靜音時的黑屏程度 0~1（封面也跟著黑掉）
  outro: number;
};

export function minatoAt(t: number, c: MinatoCue): MinatoState {
  const e = energyAt(t, c);
  const ch = c.chorus.reduce((m, [a, b]) => Math.max(m, ss((t - a) / 0.8) * (1 - ss((t - b) / 0.8))), 0);
  const [d0, d1] = c.drop;
  const dropK = ss((t - d0) / 0.12) * (1 - ss((t - d1) / 0.25));
  const outro = ss((t - c.outro[0]) / (c.outro[1] - c.outro[0]));
  const whisper = ss((t - c.whisper[0]) / 1.5) * (1 - ss((t - c.whisper[1]) / 1.5));
  const lit = (1 - 0.95 * dropK) * (1 - 0.8 * outro) * (1 - 0.35 * whisper);

  let pulse = 0;
  if (ch > 0.05) {
    const [per, ph] = c.beat;
    const since = (((t - ph) % per) + per) % per;
    pulse = Math.exp(-since / 0.2) * ch;
  }
  const flash = t >= d1 ? Math.exp(-(t - d1) / 0.5) * 0.8 : 0;

  const [b0, b1] = c.bridge;
  let door = 1.5 + 3.5 * e;
  door += 15 * ss((t - b0) / (b1 - b0)) * (1 - ss((t - d0) / 0.1));
  door *= 1 - dropK;

  const warm = mix(hex("#05060c"), hex("#160a20"), ch);
  const warmB = mix(hex("#10081a"), hex("#2a0f2c"), ch);
  const lift = 1 - dropK * 0.9;
  const top = rgb(mix([2, 2, 5], warm, lift));
  const bottom = rgb(mix([3, 2, 6], warmB, lift));
  return { top, bottom, e, lit, chorus: ch, pulse, door, flash, dark: dropK, outro };
}

// ---------------------------------------------------------------- 畫面

type Ctx = CanvasRenderingContext2D;
type R = { l: number; t: number; w: number; h: number };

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

const WARM: RGB[] = [
  [255, 196, 120],
  [255, 224, 170],
  [255, 170, 90],
];
const N_BOKEH = 16;

// 城市光點：只留少量暖色的，很淡，副歌時跟著拍子亮一下
function bokeh(ctx: Ctx, t: number, s: MinatoState, W: number, H: number) {
  for (let i = 0; i < N_BOKEH; i++) {
    const r = 7 + 17 * Math.pow(hh(i, 1), 1.4);
    const x = hh(i, 2) * W;
    const y = H * (0.5 + 0.48 * hh(i, 3));
    const col = WARM[Math.floor(hh(i, 4) * WARM.length)];
    const tw = 0.6 + 0.4 * Math.sin(t * (0.4 + hh(i, 5) * 0.9) + i * 3.1);
    const a = (0.08 + 0.2 * s.e * tw + hh(i, 6) * 0.3 * s.pulse) * s.lit + s.flash * 0.2;
    if (a <= 0.01) continue;
    const c = `${col[0]},${col[1]},${col[2]}`;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${c},${a * 0.5})`);
    g.addColorStop(0.7, `rgba(${c},${a * 0.6})`);
    g.addColorStop(0.92, `rgba(${c},${a * 0.75})`);
    g.addColorStop(1, `rgba(${c},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

// 東京鐵塔：淡淡的橘紅色輪廓
function tower(ctx: Ctx, s: MinatoState, W: number, H: number) {
  const cx = W * 0.945;
  const base = H * 0.8;
  const ht = H * 0.6;
  const w0 = 70;
  const a = (0.16 + 0.12 * s.e + 0.45 * s.pulse) * s.lit;
  if (a <= 0.01) return;
  const hw = (z: number) => (w0 / 2) * Math.pow(1 - z, 1.7) + 1.2;
  ctx.save();
  ctx.strokeStyle = `rgba(255,110,60,${a})`;
  ctx.shadowColor = `rgba(255,90,40,${a})`;
  ctx.shadowBlur = 8;
  ctx.lineWidth = 1.3;
  const P = (z: number, side: number): [number, number] => [cx + side * hw(z), base - z * ht];
  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (let k = 0; k <= 40; k++) {
      const z = (k / 40) * 0.82;
      const [x, y] = P(z, side);
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  const levels = [0, 0.1, 0.2, 0.3, 0.4, 0.5];
  for (let k = 0; k < levels.length - 1; k++) {
    const z0 = levels[k];
    const z1 = levels[k + 1];
    ctx.beginPath();
    ctx.moveTo(...P(z0, -1));
    ctx.lineTo(...P(z1, 1));
    ctx.moveTo(...P(z0, 1));
    ctx.lineTo(...P(z1, -1));
    ctx.moveTo(...P(z1, -1));
    ctx.lineTo(...P(z1, 1));
    ctx.stroke();
  }
  // 展望台與天線
  for (const z of [0.3, 0.52]) {
    const [x0, y] = P(z, -1);
    const [x1] = P(z, 1);
    ctx.fillStyle = `rgba(255,120,70,${a * 0.7})`;
    ctx.fillRect(x0 - 3, y - 2, x1 - x0 + 6, 4);
  }
  ctx.beginPath();
  ctx.moveTo(cx, base - 0.5 * ht);
  ctx.lineTo(cx, base - ht);
  ctx.stroke();
  ctx.fillStyle = `rgba(255,70,50,${a * (0.6 + 0.8 * s.pulse)})`;
  ctx.beginPath();
  ctx.arc(cx, base - ht, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// 門縫的光：左邊一條細細的暖色光，地上拖出一小片光
function doorLight(ctx: Ctx, t: number, s: MinatoState, W: number, H: number) {
  if (s.door <= 0.2) return;
  const flick = 1 + 0.06 * Math.sin(t * 9) + 0.04 * Math.sin(t * 23);
  const w = s.door;
  const x = 7;
  const a = clamp(0.5 + 0.4 * s.e) * flick;
  const g = ctx.createLinearGradient(x, 0, x + w * 7, 0);
  g.addColorStop(0, `rgba(255,190,110,${0.18 * a})`);
  g.addColorStop(1, "rgba(255,190,110,0)");
  ctx.fillStyle = g;
  ctx.fillRect(x, 0, w * 7, H);
  ctx.fillStyle = `rgba(255,214,150,${0.95 * a})`;
  ctx.shadowColor = "rgba(255,170,90,0.9)";
  ctx.shadowBlur = 10 + w;
  ctx.fillRect(x - w / 2, H * 0.05, w, H * 0.86);
  ctx.shadowBlur = 0;
  // 地上的光
  const fl = ctx.createLinearGradient(x, H * 0.91, x + 90 + w * 6, H);
  fl.addColorStop(0, `rgba(255,190,110,${0.4 * a})`);
  fl.addColorStop(1, "rgba(255,190,110,0)");
  ctx.fillStyle = fl;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, H * 0.91);
  ctx.lineTo(x + w / 2, H * 0.91);
  ctx.lineTo(x + 120 + w * 8, H);
  ctx.lineTo(x - w / 2, H);
  ctx.closePath();
  ctx.fill();
}

// 遠處亮燈的窗戶裡，兩個靠得很近的模糊人影
function windowPair(ctx: Ctx, t: number, c: MinatoCue, s: MinatoState, W: number, H: number) {
  let a = 0;
  let idx = 0;
  c.windows.forEach(([t0, dur], i) => {
    const k = ss((t - t0) / 0.8) * (1 - ss((t - (t0 + dur - 0.9)) / 0.9));
    if (k > a) {
      a = k;
      idx = i;
    }
  });
  a *= s.lit;
  if (a <= 0.01) return;
  const x = W * 0.07 + W * 0.12 * hh(idx, 17);
  const y = H * 0.6;
  const w = 118;
  const h = 78;
  ctx.save();
  ctx.shadowColor = `rgba(255,170,90,${0.5 * a})`;
  ctx.shadowBlur = 22;
  ctx.fillStyle = `rgba(255,176,96,${0.5 * a})`;
  ctx.fillRect(x, y, w, h);
  ctx.shadowBlur = 0;
  // 窗框
  ctx.fillStyle = `rgba(20,10,10,${0.7 * a})`;
  ctx.fillRect(x + w / 2 - 1.2, y, 2.4, h);
  // 兩個人影：頭＋肩膀，靠得很近、微微靠向對方
  const sway = Math.sin(t * 0.6) * 1.5;
  const body = (cx: number, lean: number) => {
    ctx.fillStyle = `rgba(30,12,14,${0.92 * a})`;
    ctx.shadowColor = `rgba(30,12,14,${0.8 * a})`;
    ctx.shadowBlur = 7;
    ctx.beginPath();
    ctx.arc(cx + lean * 3, y + h * 0.38, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx, y + h * 0.88, 24, 22, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  };
  body(x + w * 0.4 + sway, 1);
  body(x + w * 0.6 - sway, -1);
  ctx.restore();
}

// ---------------------------------------------------------------- 唇印

function lips(ctx: Ctx, x: number, y: number, size: number, rot: number, a: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((rot * Math.PI) / 180);
  const s = size * 38;
  ctx.scale(s / 50, s / 50);
  ctx.globalAlpha = a;
  ctx.fillStyle = "#a3162f";
  ctx.beginPath();
  ctx.moveTo(-50, 0);
  ctx.bezierCurveTo(-36, -17, -20, -24, -9, -16);
  ctx.quadraticCurveTo(0, -11, 9, -16);
  ctx.bezierCurveTo(20, -24, 36, -17, 50, 0);
  ctx.bezierCurveTo(34, 21, 14, 27, 0, 27);
  ctx.bezierCurveTo(-14, 27, -34, 21, -50, 0);
  ctx.closePath();
  ctx.fill();
  // 中縫與紋路
  ctx.globalAlpha = a * 0.55;
  ctx.strokeStyle = "#3d0814";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-48, 1);
  ctx.bezierCurveTo(-24, 6, 24, 6, 48, 1);
  ctx.stroke();
  ctx.lineWidth = 0.8;
  for (let k = -6; k <= 6; k++) {
    if (k === 0) continue;
    ctx.beginPath();
    ctx.moveTo(k * 6.5, -8 + Math.abs(k));
    ctx.lineTo(k * 6.4, -2);
    ctx.moveTo(k * 6.2, 6);
    ctx.lineTo(k * 6, 12 - Math.abs(k) * 0.6);
    ctx.stroke();
  }
  ctx.restore();
}

// 被手指抹開：沿著一個方向拖長、變淡
function smear(ctx: Ctx, x: number, y: number, size: number, rot: number, k: number, a: number) {
  const len = 20 + 90 * k;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(((rot + 25) * Math.PI) / 180);
  const g = ctx.createLinearGradient(-20, 0, len, 0);
  g.addColorStop(0, `rgba(163,22,47,${0.5 * a})`);
  g.addColorStop(1, "rgba(163,22,47,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(len / 2 - 10, 0, len / 2 + 20, 14 * size * (1 - 0.4 * k), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function marks(ctx: Ctx, t: number, c: MinatoCue, cov: R, lit: number) {
  c.marks.forEach(([t0, t1, u, v, rot, sz]) => {
    const x = cov.l + cov.w * u;
    const y = cov.t + cov.h * v;
    const sc = cov.w / 300;
    if (t >= t0 && t < t1) {
      const a = ss((t - t0) / 1.6) * 0.5 * lit;
      lips(ctx, x, y, sz * sc, rot, a);
    } else if (t >= t1 && t < t1 + 4) {
      const k = ss((t - t1) / 1.2);
      const a = (1 - ss((t - t1 - 1) / 3)) * lit;
      lips(ctx, x, y, sz * sc, rot, 0.5 * (1 - k) * lit);
      smear(ctx, x, y, sz * sc, rot, k, a);
    }
  });
}

// ---------------------------------------------------------------- 總更新

export function mnDraw(
  root: HTMLElement,
  np: HTMLElement,
  back: HTMLCanvasElement,
  front: HTMLCanvasElement,
  t: number,
  c: MinatoCue,
  s: MinatoState,
) {
  const W = root.offsetWidth;
  const H = root.offsetHeight;
  if (!W || !H) return;
  const cb = fitCanvas(back, W, H);
  const cf = fitCanvas(front, W, H);
  if (cb) {
    bokeh(cb, t, s, W, H);
    tower(cb, s, W, H);
    windowPair(cb, t, c, s, W, H);
    doorLight(cb, t, s, W, H);
  }
  if (cf) {
    const er = root.getBoundingClientRect();
    const sx = er.width / W;
    const cv = np.querySelector<HTMLElement>(".am-np-cover");
    if (cv) {
      const r = cv.getBoundingClientRect();
      marks(cf, t, c, { l: (r.left - er.left) / sx, t: (r.top - er.top) / sx, w: r.width / sx, h: r.height / sx }, s.lit);
    }
    if (s.flash > 0.02) {
      cf.fillStyle = `rgba(255,220,180,${s.flash * 0.35})`;
      cf.fillRect(0, 0, W, H);
    }
  }
}