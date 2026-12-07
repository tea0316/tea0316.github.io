// ======================================================================
// TOKYO SNOW 特效：根據「播放時間」算出畫面（全部是時間的函數，拖進度條也正確）
// 時間點放在 tokyosnow.cue.json，覺得位置不準就改那個檔
//
// 畫面由三個元素組成：
//   雪   ：從上面飄下來，歌越大聲雪越多、越斜，像暴風雪；安靜的地方只剩幾片
//   玻璃 ：像隔著結霜的窗戶，邊緣一直是霧的；安靜的段落霧蓋滿畫面，還有水珠慢慢滑下
//   積雪 ：封面上緣慢慢堆起一層雪，到最後一段被風整排吹散
// ======================================================================

export type SnowCue = {
  start: number; // 雪開始變多的時間（前奏安靜，之前只有零星幾片）
  pile: [number, number]; // 封面積雪開始堆、堆到最高的時間
  blow: number; // 積雪被吹散的時間
  end: number; // 音樂結束，雪慢慢停
  fog: [number, number][]; // 玻璃起霧最濃的區間（通常是安靜的段落）
  energy?: { step: number; data: string }; // 音量資料：每 step 秒一格（A-Za-z0-9+/ 代表 0~63）
};

export const DEFAULT_SNOW_CUE: SnowCue = {
  start: 10,
  pile: [14, 262],
  blow: 265.8,
  end: 271,
  fog: [
    [104, 113.8],
    [186, 202],
  ],
};

const ss = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const frac = (x: number) => x - Math.floor(x);

type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const rgb = (c: RGB) => `rgb(${c.map((v) => Math.round(v)).join(",")})`;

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

// 這一刻的音量（0~1），前後 1.5 秒平均，所以雪的變化是慢慢的、不會抖
export function energyAt(t: number, c: SnowCue): number {
  const e = c.energy;
  if (!e || !e.data) return t > 12 && t < c.end ? 0.5 : 0.1;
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

export type SnowState = {
  top: string;
  bottom: string;
  e: number; // 音量 0~1
  dens: number; // 雪的多寡 0~1
  wind: number; // 風：雪被吹斜的程度 0~1
  fog: number; // 玻璃的霧 0~1
  pile: number; // 封面積雪的高度 0~1
  blow: number; // 積雪被吹散的進度 0~1
};

export function snowAt(t: number, c: SnowCue): SnowState {
  const e = energyAt(t, c);
  const tail = 1 - ss((t - c.end) / 3);
  const dens = (0.06 + 0.94 * e) * (0.35 + 0.65 * ss(t / Math.max(1, c.start))) * tail;
  const wind = clamp(e * e * 1.1 + 0.12 * Math.sin(t * 0.37), 0, 1) * tail;

  let fog = 0.3 - 0.14 * e;
  for (const [a, b] of c.fog) fog = Math.max(fog, 0.95 * ss((t - a) / 2.5) * (1 - ss((t - b) / 2.5)));
  fog = clamp(fog);

  const lit = ss((t - c.blow) / 3); // 吹散後天色稍微亮一點
  const top = rgb(mix(mix(hex("#070d1a"), hex("#12243d"), e), hex("#26384f"), lit * 0.6));
  const bottom = rgb(mix(mix(hex("#0f1c30"), hex("#1f3a5c"), e), hex("#344c69"), lit * 0.6));

  const pile = Math.pow(ss((t - c.pile[0]) / Math.max(1, c.pile[1] - c.pile[0])), 0.9);
  const blow = ss((t - c.blow) / 1.8);
  return { top, bottom, e, dens, wind, fog, pile, blow };
}

// ---------------------------------------------------------------- 畫面

const N_BACK = 260;
const N_FRONT = 34;
const N_DROP = 14;
const N_LUMP = 30;

type Ctx = CanvasRenderingContext2D;

function fit(cv: HTMLCanvasElement, w: number, h: number) {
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

function flakes(ctx: Ctx, t: number, s: SnowState, W: number, H: number, n: number, front: boolean) {
  for (let i = 0; i < n; i++) {
    const salt = front ? 977 : 0;
    const r = frac((i + salt) * 0.6180339 + 0.31);
    const k = clamp((s.dens - r) * 9);
    if (k <= 0.01) continue;
    const d = 0.3 + 0.7 * frac((i + salt) * 0.5698403 + 0.47);
    const v = front ? 60 + 55 * d : 24 + 46 * d;
    const x0 = frac((i + salt) * 0.7548776 + 0.11) * W;
    const y0 = frac((i + salt) * 0.3819660 + 0.53) * (H + 40);
    const y = ((y0 + t * v) % (H + 40)) - 20;
    const amp = 8 + 20 * frac(i * 0.912 + 0.2);
    const f = 0.3 + 0.5 * frac(i * 0.447 + 0.7);
    let x = x0 + Math.sin(t * f + i) * amp + s.wind * 110 * d * (0.4 + y / H);
    x = ((x % (W + 20)) + (W + 20)) % (W + 20) - 10;
    const size = front ? 2.6 + 3.6 * d : 1 + 2.1 * d;
    const a = (front ? 0.55 : 0.3 + 0.5 * d) * k;
    if (front) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, size * 1.6);
      g.addColorStop(0, `rgba(240,247,255,${a})`);
      g.addColorStop(1, "rgba(240,247,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, size * 1.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = `rgba(236,244,255,${a})`;
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// 玻璃上的水珠：長出來、停一下、再慢慢滑下去
function drops(ctx: Ctx, t: number, s: SnowState, W: number, H: number) {
  const kf = clamp((s.fog - 0.35) / 0.4);
  if (kf <= 0.01) return;
  for (let i = 0; i < N_DROP; i++) {
    const T = 9 + 7 * frac(i * 0.7071 + 0.3);
    const p = frac(t / T + frac(i * 0.618 + 0.2));
    const R = 3 + 4 * frac(i * 0.414 + 0.6);
    const x = W * (0.08 + 0.84 * frac(i * 0.7548 + 0.17));
    const y0 = H * (0.12 + 0.62 * frac(i * 0.5698 + 0.41));
    const grow = ss(p / 0.12);
    const slide = ss((p - 0.55) / 0.45);
    const y = y0 + slide * (70 + 150 * frac(i * 0.3183 + 0.5));
    const rad = R * grow * (1 - 0.4 * slide);
    if (rad < 0.3) continue;
    const a = kf * (1 - ss((p - 0.92) / 0.08));
    if (slide > 0.01) {
      const g = ctx.createLinearGradient(x, y0, x, y);
      g.addColorStop(0, "rgba(210,230,255,0)");
      g.addColorStop(1, `rgba(210,230,255,${0.18 * a})`);
      ctx.strokeStyle = g;
      ctx.lineWidth = rad * 0.8;
      ctx.beginPath();
      ctx.moveTo(x, y0);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    ctx.fillStyle = `rgba(200,225,255,${0.12 * a})`;
    ctx.strokeStyle = `rgba(255,255,255,${0.32 * a})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(x, y, rad, rad * 1.25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = `rgba(255,255,255,${0.7 * a})`;
    ctx.beginPath();
    ctx.arc(x - rad * 0.3, y - rad * 0.4, Math.max(0.6, rad * 0.22), 0, Math.PI * 2);
    ctx.fill();
  }
}

// 封面上緣的積雪：一排小雪丘，吹散時一丘一丘被風帶走
function pileOn(ctx: Ctx, s: SnowState, cov: { l: number; t: number; w: number; h: number }) {
  if (s.pile <= 0.01 || s.blow >= 0.999) return;
  const hmax = cov.h * 0.12;
  const span = cov.w - 16;
  const rx = (span / N_LUMP) * 1.5;
  const base = cov.t + 2;
  for (let i = 0; i < N_LUMP; i++) {
    const u = (i + 0.5) / N_LUMP;
    const edge = 0.45 + 0.55 * Math.sin(Math.PI * u); // 兩端矮、中間高
    const noise = 0.55 + 0.45 * frac(i * 0.7548 + 0.3);
    const ry = s.pile * hmax * edge * noise;
    if (ry < 0.4) continue;
    const del = frac(i * 0.37 + 0.1) * 0.5;
    const b = clamp((s.blow - del) / 0.5);
    const cx0 = cov.l + 8 + span * u;
    const dx = b * b * (cov.w * 0.9 + 80) * (0.6 + 0.8 * frac(i * 0.531));
    const cx = cx0 + dx;
    const cy = base - b * 26 * frac(i * 0.29 + 0.2);
    const a = 1 - b;
    if (a <= 0.01) continue;
    if (b > 0.02) {
      ctx.strokeStyle = `rgba(240,247,255,${0.55 * Math.sin(Math.PI * b)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - 34 * b, cy - ry * 0.4);
      ctx.lineTo(cx, cy - ry * 0.4);
      ctx.stroke();
    }
    const g = ctx.createLinearGradient(0, cy - ry, 0, cy);
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    g.addColorStop(1, `rgba(206,223,245,${a})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry * (1 - 0.4 * b), 0, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
  }
}

// root = .tk 元素，np = 播放頁 .am-np。封面位置是量出來的，所以縮放顯示也會跟著對。
export function tkDraw(
  root: HTMLElement,
  np: HTMLElement,
  back: HTMLCanvasElement,
  front: HTMLCanvasElement,
  t: number,
  s: SnowState,
) {
  const W = root.offsetWidth;
  const H = root.offsetHeight;
  if (!W || !H) return;
  const cb = fit(back, W, H);
  const cf = fit(front, W, H);
  if (cb) flakes(cb, t, s, W, H, N_BACK, false);
  if (!cf) return;
  const er = root.getBoundingClientRect();
  const sx = er.width / W;
  const cv = np.querySelector<HTMLElement>(".am-np-cover");
  if (cv) {
    const r = cv.getBoundingClientRect();
    pileOn(cf, s, { l: (r.left - er.left) / sx, t: (r.top - er.top) / sx, w: r.width / sx, h: r.height / sx });
  }
  drops(cf, t, s, W, H);
  flakes(cf, t, s, W, H, N_FRONT, true);
}