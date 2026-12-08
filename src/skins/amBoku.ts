// ======================================================================
// 僕は僕を好きになれない：標本
//
//   封面被裝進一個黑漆木框的標本盒，一隻黑色蝴蝶被大頭針釘在正中央。
//   - 開場：暗色木格紙門從中間拉開，門縫透出庭院的綠光
//   - 播放中：蝴蝶偶爾抽動翅膀，玻璃上有一道緩緩掃過的暖光
//   - 玻璃的裂痕隨著副歌、舞蹈段、橋段一次比一次多
//   - 橋段結束（最後一次副歌開始）：玻璃碎開、針掉落，蝴蝶飛出盒子，在畫面裡飛一圈後離開
//   - 結尾：顏色回到開頭的冷綠，留下盒子和玻璃的殘片，非常安靜
//   - 舞蹈段與最後副歌：淡粉色的碎花瓣緩緩飄落，封面微微傾斜、跟著鼓點震動
//   - 暫停：蝴蝶靜止
//   - 彩蛋：飛出去的那隻黑蝴蝶，會在《I want tomorrow to come》天亮後約 3 秒再出現
//
//   所有畫面都只由「音樂的時間」決定，所以拖曳進度條也不會錯亂。
// ======================================================================

export type BokuCue = {
  beat: [number, number]; // 拍長(秒)、第一拍的相位(秒)
  beatIn: number; // 從這個時間點開始跟著鼓點震動
  doors: [number, number]; // 紙門拉開的起訖
  crack: number[]; // 每一批裂痕出現的時間（5 批）
  shatter: number; // 玻璃碎開的時間
  exitAt: number; // 蝴蝶飛離畫面的時間
  chorus: [number, number][];
  dance: [number, number][];
  hush: [number, number][];
  bridge: [number, number];
  outro: [number, number];
  end: number;
  pin?: [number, number]; // 大頭針位置（相對封面中心，單位=封面邊長）
  bfSize?: number; // 被釘住的蝴蝶大小（相對封面邊長）
};

export const DEFAULT_BOKU_CUE: BokuCue = {
  beat: [0.4444, 0.36],
  beatIn: 24,
  doors: [2.0, 7.4],
  crack: [55, 129, 166, 179, 186],
  shatter: 197,
  exitAt: 224,
  chorus: [
    [37, 54],
    [97, 129],
    [197, 226],
  ],
  dance: [
    [84, 97],
    [166, 178],
  ],
  hush: [
    [157, 166],
    [178, 187],
  ],
  bridge: [183.5, 197],
  outro: [226, 243.6],
  end: 243.6,
  pin: [0, -0.24],
  bfSize: 0.25,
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
const winAny = (t: number, rs: [number, number][], fin = 1.2, fout = 1.2) => {
  let m = 0;
  for (const r of rs) m = Math.max(m, win(t, r[0], r[1], fin, fout));
  return m;
};

type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mixc = (a: RGB, b: RGB, k: number): RGB => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const rgb = (c: RGB) => `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`;

// 暗的深綠、漆器紅、金褐色（MV 的色調）
const G_TOP = hex("#0c1e19");
const G_BOT = hex("#060f0c");
const R_TOP = hex("#2e1310");
const R_BOT = hex("#51201a");
const Y_TOP = hex("#35210e");
const Y_BOT = hex("#6e3d16");
const H_TOP = hex("#07130f");
const H_BOT = hex("#020706");
const O_TOP = hex("#16342a");
const O_BOT = hex("#0e231b");

export type BokuState = {
  chorus: number;
  dance: number;
  hush: number;
  bridge: number;
  outro: number;
  kick: number;
  top: string;
  bottom: string;
};

export function bokuAt(t: number, c: BokuCue): BokuState {
  const chorus = winAny(t, c.chorus, 1.5, 1.5);
  const dance = winAny(t, c.dance, 1.5, 1.5);
  const hush = winAny(t, c.hush, 1.5, 1.5);
  const bridge = win(t, c.bridge[0], c.bridge[1], 2, 0.2);
  const outro = win(t, c.outro[0], c.end + 20, 3, 1);
  let kick = 0;
  if (t >= c.beatIn) kick = Math.exp(-frac((t - c.beat[1]) / c.beat[0]) * 5);
  let top = G_TOP;
  let bot = G_BOT;
  top = mixc(top, R_TOP, chorus * 0.85);
  bot = mixc(bot, R_BOT, chorus * 0.85);
  top = mixc(top, Y_TOP, dance * 0.9);
  bot = mixc(bot, Y_BOT, dance * 0.9);
  const q = clamp(hush * 0.7 + bridge * 0.55);
  top = mixc(top, H_TOP, q);
  bot = mixc(bot, H_BOT, q);
  top = mixc(top, O_TOP, outro);
  bot = mixc(bot, O_BOT, outro);
  const pk = kick * (0.012 + 0.025 * chorus + 0.035 * dance) * (1 - hush);
  top = mixc(top, [255, 200, 140], pk);
  bot = mixc(bot, [255, 170, 110], pk);
  return { chorus, dance, hush, bridge, outro, kick, top: rgb(top), bottom: rgb(bot) };
}

// ---------------------------------------------------------------- 蝴蝶（向量路徑）
const WING_UPPER = "M50 41 C50 31 57 15 72 7 C83 1 94 2 97 6 C99 11 95 21 89 29 C82 36 69 40 56 42.5 Z";
const WING_LOWER = "M50 43 C60 42 73 45 80 53 C84 58 85 66 79 69.5 C76 66 74 71 70 69 C66 71 62 65 58 58 C54 52 51 48 50 46 Z";
const VEINS_UPPER =
  "M50 41 C62 30 78 14 93 6 M50 41.500 C66 31 82 20 96 11 M50 42 C68 34 84 28 94 20 M50 42.500 C66 38 80 36 90 30 M50 43 C62 41 72 40 80 37";
const VEINS_LOWER =
  "M50 44 C62 46 74 49 83 56 M50 44.500 C60 49 72 57 80 66 M50 45 C56 52 63 61 70 68.500 M50 45.500 C54 51 57 57 61 63";
const BODY =
  "M50 30 C51.800 32 52 38 51.400 46 C51 52 50.500 56 50 58 C49.500 56 49 52 48.600 46 C48 38 48.200 32 50 30 Z";
const ANT = "M49.300 27.500 C48 22 45 19 41.500 17.500 M50.700 27.500 C52 22 55 19 58.500 17.500";

let P: { wu: Path2D; wl: Path2D; vu: Path2D; vl: Path2D; body: Path2D; ant: Path2D } | null = null;
function paths() {
  if (!P)
    P = {
      wu: new Path2D(WING_UPPER),
      wl: new Path2D(WING_LOWER),
      vu: new Path2D(VEINS_UPPER),
      vl: new Path2D(VEINS_LOWER),
      body: new Path2D(BODY),
      ant: new Path2D(ANT),
    };
  return P;
}

// 蝴蝶的「大頭針位置」是 (50,43)：畫的時候 (x,y) 就是這一點
export function drawBf(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  ang: number,
  size: number,
  sc: number,
  c1: string,
  c2: string,
  glow: string,
  alpha: number,
) {
  const p = paths();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  const k = size / 100;
  ctx.scale(k, k);
  ctx.translate(-50, -43);
  ctx.globalAlpha = alpha;
  const gr = ctx.createLinearGradient(50, 0, 97, 0);
  gr.addColorStop(0, c1);
  gr.addColorStop(0.4, c1);
  gr.addColorStop(1, c2);
  ctx.shadowColor = glow;
  ctx.shadowBlur = 9;
  ctx.fillStyle = gr;
  for (const sgn of [1, -1]) {
    ctx.save();
    ctx.translate(50, 0);
    ctx.scale(sgn * sc, 1);
    ctx.translate(-50, 0);
    ctx.fill(p.wu);
    ctx.fill(p.wl);
    ctx.restore();
  }
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(190,215,200,0.22)";
  ctx.lineWidth = 0.7;
  for (const sgn of [1, -1]) {
    ctx.save();
    ctx.translate(50, 0);
    ctx.scale(sgn * sc, 1);
    ctx.translate(-50, 0);
    ctx.stroke(p.vu);
    ctx.stroke(p.vl);
    ctx.restore();
  }
  ctx.fillStyle = "#0a0908";
  ctx.fill(p.body);
  ctx.beginPath();
  ctx.ellipse(50, 29, 1.9, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#0a0908";
  ctx.lineWidth = 0.8;
  ctx.stroke(p.ant);
  ctx.restore();
}

// 黑色蝴蝶：深黑帶一點青綠的光澤；halo 讓它在暗背景也看得到輪廓
const BLACK: [string, string] = ["#0b0b0c", "#2a3d34"];
const HALO = "rgba(255,236,200,0.55)";

function drawBlack(ctx: CanvasRenderingContext2D, x: number, y: number, ang: number, size: number, sc: number, alpha: number) {
  drawBf(ctx, x, y, ang, size, sc, BLACK[0], BLACK[1], HALO, alpha);
}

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

// ---------------------------------------------------------------- 玻璃的裂痕與碎片
type Pt2 = [number, number];
type Shard = { pts: Pt2[]; cx: number; cy: number; outer: boolean; h: number };
type Edge = { a: Pt2; b: Pt2; stage: number; jag: number; ring: boolean };
type Glass = { hw: number; hh: number; shards: Shard[]; edges: Edge[] };
const glassCache = new Map<string, Glass>();
const RAYS = 16;

function glassGraph(hw: number, hh2: number, ox: number, oy: number): Glass {
  const key = `${Math.round(hw)}x${Math.round(hh2)}@${Math.round(ox)},${Math.round(oy)}`;
  const hit = glassCache.get(key);
  if (hit) return hit;
  const cw = Math.min(hw, hh2) * 2;
  const ringR = [0.11, 0.25, 0.4];
  const V: Pt2[][] = [];
  for (let i = 0; i < RAYS; i++) {
    const a = ((i + (hh(i, 1) - 0.5) * 0.55) / RAYS) * Math.PI * 2 + 0.2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const ddx = ca > 0 ? (hw - ox) / Math.max(1e-3, ca) : (hw + ox) / Math.max(1e-3, -ca);
    const ddy = sa > 0 ? (hh2 - oy) / Math.max(1e-3, sa) : (hh2 + oy) / Math.max(1e-3, -sa);
    const d = Math.min(ddx, ddy);
    const row: Pt2[] = [[0, 0]];
    for (let j = 0; j < 3; j++) {
      const r = Math.min(ringR[j] * cw * (0.84 + 0.32 * hh(i * 7 + j, 2)), d * [0.3, 0.55, 0.8][j]);
      row.push([ca * r, sa * r]);
    }
    row.push([ca * d, sa * d]);
    V.push(row);
  }
  const shards: Shard[] = [];
  const edges: Edge[] = [];
  for (let i = 0; i < RAYS; i++) {
    const n = (i + 1) % RAYS;
    for (let j = 0; j < 4; j++) {
      const pts: Pt2[] = j === 0 ? [V[i][0], V[i][1], V[n][1]] : [V[i][j], V[n][j], V[n][j + 1], V[i][j + 1]];
      let cx = 0;
      let cy = 0;
      for (const p of pts) {
        cx += p[0];
        cy += p[1];
      }
      cx /= pts.length;
      cy /= pts.length;
      shards.push({ pts, cx, cy, outer: j === 3, h: hh(i * 13 + j, 5) });
      // 射線方向的裂痕
      const h1 = hh(i * 5 + j, 6);
      const st = j === 0 ? (h1 < 0.65 ? 1 : 2) : j === 1 ? (h1 < 0.55 ? 2 : 3) : j === 2 ? (h1 < 0.5 ? 3 : 4) : 5;
      edges.push({ a: V[i][j], b: V[i][j + 1], stage: st, jag: (hh(i * 3 + j, 7) - 0.5) * 8, ring: false });
      // 環狀的裂痕
      if (j >= 1 && hh(i * 11 + j, 8) < 0.82) {
        const h2 = hh(i * 9 + j, 9);
        const rs = j === 1 ? (h2 < 0.4 ? 2 : 3) : j === 2 ? (h2 < 0.45 ? 3 : 4) : 5;
        edges.push({ a: V[i][j], b: V[n][j], stage: rs, jag: (hh(i * 17 + j, 10) - 0.5) * 6, ring: true });
      }
    }
  }
  const g = { hw, hh: hh2, shards, edges };
  glassCache.set(key, g);
  return g;
}

// ---------------------------------------------------------------- 封面的位置
export type Geom = { W: number; H: number; cl: number; ct: number; cw: number; ch: number };

function rrect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// 蝴蝶被釘住時的抽動：偶爾翅膀快速拍幾下，想飛卻動不了
function twitch(t: number, power: number) {
  const SL = 3.1;
  const slot = Math.floor(t / SL);
  if (hh(slot, 11) > power) return 0;
  const u = (t - slot * SL - hh(slot, 12) * 2.2) / 0.75;
  if (u < 0 || u > 1) return 0;
  return (0.5 + 0.5 * Math.cos(u * Math.PI * 2 * 3.2)) * Math.sin(u * Math.PI);
}

// 飛出盒子之後的路徑：先從針的位置升起，在畫面裡繞一圈，最後飄出右上角
function flightPos(t: number, c: BokuCue, g: Geom, ox: number, oy: number): { x: number; y: number; vx: number; vy: number; a: number } {
  const x0 = g.cl + g.cw / 2 + ox;
  const y0 = g.ct + g.ch / 2 + oy;
  const f = (tt: number): [number, number, number] => {
    const k = clamp((tt - c.shatter) / (c.exitAt - c.shatter));
    const lx = g.W * (0.5 + 0.34 * Math.sin(Math.PI * 2 * 1.55 * k + 0.9)) + 10 * Math.sin(tt * 2.7);
    const ly = g.H * (0.4 + 0.24 * Math.sin(Math.PI * 2 * 2.1 * k + 0.4) * (1 - 0.35 * k)) + 8 * Math.sin(tt * 3.3 + 1);
    const rise = ss(k / 0.1);
    let x = lerp(x0, lx, rise);
    let y = lerp(y0, ly, rise);
    const ex = ss((k - 0.88) / 0.12);
    x = lerp(x, g.W * 1.18, ex);
    y = lerp(y, -g.H * 0.08, ex);
    return [x, y, k];
  };
  const [x, y, k] = f(t);
  const [x2, y2] = f(t + 0.05);
  return { x, y, vx: (x2 - x) / 0.05, vy: (y2 - y) / 0.05, a: (1 - ss((k - 0.94) / 0.06)) * ss((t - c.shatter) / 0.3 + 0.2) };
}

// 花瓣
const PETALS = 22;
function drawPetals(ctx: CanvasRenderingContext2D, W: number, H: number, t: number, w: number) {
  if (w < 0.01) return;
  for (let i = 0; i < PETALS; i++) {
    const sp = 22 + 26 * hh(i, 2);
    const x = ((hh(i, 0) * W + 30 * Math.sin(t * 0.7 + i * 1.7) + t * (6 + 9 * hh(i, 3))) % (W + 40)) - 20;
    const y = ((hh(i, 1) * H + t * sp) % (H + 40)) - 20;
    const sz = 3.5 + 4 * hh(i, 4);
    const rot = t * (0.6 + hh(i, 5)) + i;
    const flip = 0.25 + 0.75 * Math.abs(Math.cos(t * 1.3 + i * 2.1));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = (0.45 + 0.4 * hh(i, 6)) * w;
    ctx.fillStyle = i % 3 === 0 ? "#e9a9b8" : "#f6cdd5";
    ctx.beginPath();
    ctx.ellipse(0, 0, sz, sz * 0.55 * flip + 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// ---------------------------------------------------------------- 主要繪製
export function bokuReset(np: HTMLElement) {
  const cv = np.querySelector<HTMLElement>(".am-np-cover");
  if (cv) cv.style.transform = "";
}

export function bokuDraw(
  root: HTMLElement,
  np: HTMLElement,
  back: HTMLCanvasElement,
  front: HTMLCanvasElement,
  t: number,
  c: BokuCue,
  s: BokuState,
  pauseK: number,
) {
  const W = root.offsetWidth;
  const H = root.offsetHeight;
  if (!W || !H) return;
  const cb = fitCanvas(back, W, H);
  const cf = fitCanvas(front, W, H);
  if (!cb || !cf) return;
  const cv = np.querySelector<HTMLElement>(".am-np-cover");
  let g: Geom = { W, H, cl: W * 0.12, ct: H * 0.16, cw: W * 0.76, ch: W * 0.76 };
  if (cv) g = { W, H, cl: cv.offsetLeft, ct: cv.offsetTop, cw: cv.offsetWidth, ch: cv.offsetHeight };
  const cx = g.cl + g.cw / 2;
  const cy = g.ct + g.ch / 2;
  const ox = (c.pin ?? [0, -0.24])[0] * g.cw;
  const oy = (c.pin ?? [0, -0.24])[1] * g.ch;
  const broken = t >= c.shatter;
  const dt = t - c.shatter;
  const pre = ss((t - (c.shatter - 0.6)) / 0.6) * (broken ? 0 : 1); // 碎開前最後一道裂光
  const sk = dt >= 0 && dt < 1.6 ? Math.exp(-dt * 3.6) : 0;
  const shx = sk * 24 * (hh(Math.floor(t * 50), 30) - 0.5) * 2;
  const shy = sk * 24 * (hh(Math.floor(t * 50), 32) - 0.5) * 2;
  const crackLv = clamp(c.crack.filter((x) => t >= x).length / Math.max(1, c.crack.length));
  // 掙扎：偶爾猛地一拉（蝴蝶抽動、封面也被扯一下），不是打鼓式的規律震動
  const slot = Math.floor(t / 3.1);
  const dir = hh(slot, 13) > 0.5 ? 1 : -1;
  const tw0 = broken
    ? 0
    : twitch(t, Math.min(1, (0.3 + 0.55 * crackLv + 0.25 * s.chorus + 0.3 * s.dance) * (1 - 0.85 * s.hush) + pre)) * (1 - 0.6 * pauseK);
  // 最後一批裂痕到碎開：越來越劇烈的掙扎
  const sT0 = c.crack[c.crack.length - 1] ?? c.shatter - 11;
  const strug = broken ? 0 : win(t, sT0, c.shatter, 1.2, 0.02) * (1 - 0.85 * pauseK);
  const sPr = ss((t - sT0) / Math.max(1, c.shatter - sT0));
  const burst = Math.pow(0.5 + 0.5 * Math.sin(t * 6.3 + 2 * Math.sin(t * 2.3)), 1.5);
  const tw = Math.max(tw0, strug * (0.35 + 0.65 * burst) * (0.6 + 0.4 * sPr));
  const fx = hh(Math.floor(t * 7), 40) - 0.5;
  const fy = hh(Math.floor(t * 7), 41) - 0.5;
  const tugX = tw * (2 + 4 * crackLv) * dir + strug * burst * (4 + 9 * sPr) * fx * 2;
  const tugY = -tw * (1 + 2 * crackLv) + strug * burst * (2 + 5 * sPr) * fy * 2;

  // 跟著鼓點震、舞蹈段微微傾斜（只動封面，文字和按鈕不動）
  const kickK = s.kick * (0.25 + 0.35 * s.chorus + 0.5 * s.dance) * (1 - 0.85 * s.hush);
  const tiltW = clamp(s.dance + 0.45 * win(t, c.shatter, c.chorus[2]?.[1] ?? c.end, 1.5, 1.5));
  const theta = tiltW * (0.03 * Math.sin(t * 0.9) + 0.012 * Math.sin(t * 2.3)) + kickK * 0.004 * (hh(Math.floor((t - c.beat[1]) / c.beat[0]), 31) - 0.5) * 2 + tw * 0.014 * dir + strug * burst * (0.012 + 0.03 * sPr) * fx * 2 + sk * 0.04 * Math.sin(dt * 42);
  const shake = kickK * 1.3;
  const pulse = 1 + 0.005 * kickK + (dt >= 0 ? 0.09 * Math.exp(-dt * 6) : 0);
  const tx = shx + tugX;
  const ty = shy + tugY - shake;
  if (cv) {
    const tr =
      Math.abs(theta) > 1e-4 || shake > 0.02 || sk > 0.01 || Math.abs(tugX) > 0.02
        ? `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px) rotate(${theta.toFixed(4)}rad) scale(${pulse.toFixed(4)})`
        : "";
    if (cv.style.transform !== tr) cv.style.transform = tr;
  }

  const glassHW = g.cw / 2 + 4;
  const glassHH = g.ch / 2 + 4;
  const frameHW = glassHW + 10;
  const frameHH = glassHH + 10;
  const gl = glassGraph(glassHW, glassHH, ox, oy);

  // ================= 後層：結尾的綠光 + 木框（在封面後面） =================
  if (s.outro > 0.001) {
    const glow = ss((t - (c.outro[0] + 5)) / 12) * s.outro;
    if (glow > 0.001) {
      const gr = cb.createRadialGradient(W / 2, H * 1.02, 10, W / 2, H * 1.02, H * 0.66);
      gr.addColorStop(0, `rgba(205,228,160,${(0.42 * glow).toFixed(3)})`);
      gr.addColorStop(0.5, `rgba(120,185,130,${(0.2 * glow).toFixed(3)})`);
      gr.addColorStop(1, "rgba(100,170,120,0)");
      cb.fillStyle = gr;
      cb.fillRect(0, 0, W, H);
    }
  }
  cb.save();
  cb.translate(cx + tx, cy + ty);
  cb.rotate(theta);
  cb.scale(pulse, pulse);
  // 外影
  cb.shadowColor = "rgba(0,0,0,0.55)";
  cb.shadowBlur = 22;
  cb.shadowOffsetY = 8;
  const wg = cb.createLinearGradient(-frameHW, -frameHH, frameHW, frameHH);
  wg.addColorStop(0, "#2a1411");
  wg.addColorStop(0.5, "#170b09");
  wg.addColorStop(1, "#24110e");
  cb.fillStyle = wg;
  rrect(cb, -frameHW, -frameHH, frameHW * 2, frameHH * 2, 5);
  cb.fill();
  cb.shadowColor = "transparent";
  cb.shadowBlur = 0;
  cb.shadowOffsetY = 0;
  // 漆面高光 + 金線
  cb.strokeStyle = "rgba(255,215,170,0.2)";
  cb.lineWidth = 1;
  rrect(cb, -frameHW + 0.5, -frameHH + 0.5, frameHW * 2 - 1, frameHH * 2 - 1, 5);
  cb.stroke();
  cb.strokeStyle = `rgba(196,150,82,${Math.min(1, 0.7 + 0.3 * kickK).toFixed(3)})`;
  cb.lineWidth = 1.2 + 1.2 * kickK;
  rrect(cb, -glassHW - 3, -glassHH - 3, (glassHW + 3) * 2, (glassHH + 3) * 2, 3);
  cb.stroke();
  // 襯底（封面圓角後面露出的金褐色）
  cb.fillStyle = "#6b4a28";
  rrect(cb, -glassHW, -glassHH, glassHW * 2, glassHH * 2, 2);
  cb.fill();
  cb.restore();

  // ================= 前層 =================
  // 碎開前一瞬間：畫面壓暗，裂光更突出
  if (pre > 0.01) {
    cf.globalAlpha = 0.36 * pre;
    cf.fillStyle = "#000";
    cf.fillRect(0, 0, W, H);
    cf.globalAlpha = 1;
  }
  // --- 被釘住的蝴蝶 + 玻璃（會跟著封面一起傾斜） ---
  const bfSize = g.cw * (c.bfSize ?? 0.25);
  if (!broken) {
    cf.save();
    cf.translate(cx + tx, cy + ty);
    cf.rotate(theta);
    cf.scale(pulse, pulse);
    const sc = clamp(1 - 0.6 * tw - 0.22 * kickK * (0.4 + crackLv) - 0.45 * strug * (0.5 + 0.5 * Math.sin(t * 34)), 0.15, 1);
    const jx = tw * 1.4 * Math.sin(t * 38);
    const bAng = -0.12 + strug * burst * 0.2 * Math.sin(t * 21);
    drawBf(cf, 5 + ox + jx, 8 + oy, bAng, bfSize, sc, "#000000", "#000000", "rgba(0,0,0,0)", 0.34); // 影子
    drawBlack(cf, ox + jx, oy, bAng, bfSize, sc, 1);
    // 針頭
    const pg = cf.createRadialGradient(ox + jx - 1, oy - 1.2, 0.5, ox + jx, oy, 4.2);
    pg.addColorStop(0, "#fff2c4");
    pg.addColorStop(0.5, "#d3a24e");
    pg.addColorStop(1, "#6d4a1a");
    cf.fillStyle = pg;
    cf.beginPath();
    cf.arc(ox + jx, oy, 3.8, 0, Math.PI * 2);
    cf.fill();

    // 玻璃反光：一道暖光緩緩掃過
    cf.save();
    rrect(cf, -glassHW, -glassHH, glassHW * 2, glassHH * 2, 2);
    cf.clip();
    const span = glassHW * 2 + glassHH * 2;
    const pos = frac(t * 0.032 + 0.15) * (span * 1.5) - span * 0.25 - glassHH;
    const ra = (0.2 + 0.07 * pauseK + 0.1 * kickK) * (1 - 0.6 * s.hush);
    const lg = cf.createLinearGradient(pos - 50, -glassHH, pos + 50 + glassHH * 0.6, glassHH);
    lg.addColorStop(0, "rgba(255,226,170,0)");
    lg.addColorStop(0.45, `rgba(255,226,170,${ra.toFixed(3)})`);
    lg.addColorStop(0.55, `rgba(255,240,205,${(ra * 1.3).toFixed(3)})`);
    lg.addColorStop(1, "rgba(255,226,170,0)");
    cf.fillStyle = lg;
    cf.fillRect(-glassHW, -glassHH, glassHW * 2, glassHH * 2);
    // 固定的邊緣反光
    const eg = cf.createLinearGradient(-glassHW, -glassHH, glassHW * 0.2, glassHH * 0.2);
    eg.addColorStop(0, "rgba(255,245,225,0.14)");
    eg.addColorStop(1, "rgba(255,245,225,0)");
    cf.fillStyle = eg;
    cf.fillRect(-glassHW, -glassHH, glassHW * 2, glassHH * 2);
    // 玻璃淡淡的色澤、第二道細光、
    cf.fillStyle = "rgba(190,225,215,0.07)";
    cf.fillRect(-glassHW, -glassHH, glassHW * 2, glassHH * 2);
    const p2 = frac(t * 0.032 + 0.15 + 0.07) * (span * 1.5) - span * 0.25 - glassHH;
    const lg2 = cf.createLinearGradient(p2 - 8, -glassHH, p2 + 8 + glassHH * 0.6, glassHH);
    lg2.addColorStop(0, "rgba(255,240,205,0)");
    lg2.addColorStop(0.5, `rgba(255,240,205,${(ra * 1.1).toFixed(3)})`);
    lg2.addColorStop(1, "rgba(255,240,205,0)");
    cf.fillStyle = lg2;
    cf.fillRect(-glassHW, -glassHH, glassHW * 2, glassHH * 2);
    cf.restore();
    cf.strokeStyle = "rgba(255,245,225,0.6)";
    cf.lineWidth = 1;
    cf.beginPath();
    cf.moveTo(-glassHW + 3, -glassHH + 0.5);
    cf.lineTo(glassHW - 3, -glassHH + 0.5);
    cf.moveTo(-glassHW + 0.5, -glassHH + 3);
    cf.lineTo(-glassHW + 0.5, glassHH - 3);
    cf.stroke();
    cf.strokeStyle = "rgba(0,0,0,0.4)";
    cf.beginPath();
    cf.moveTo(-glassHW + 3, glassHH - 0.5);
    cf.lineTo(glassHW - 3, glassHH - 0.5);
    cf.moveTo(glassHW - 0.5, -glassHH + 3);
    cf.lineTo(glassHW - 0.5, glassHH - 3);
    cf.stroke();
    cf.strokeStyle = "rgba(255,245,225,0.16)";
    rrect(cf, -glassHW + 2.5, -glassHH + 2.5, glassHW * 2 - 5, glassHH * 2 - 5, 2);
    cf.stroke();

    // 裂痕：一次比一次多
    cf.lineCap = "round";
    cf.save();
    cf.translate(ox, oy);
    for (const e of gl.edges) {
      const age = t - (c.crack[e.stage - 1] ?? 1e9);
      if (age < 0) continue;
      const prog = e.ring ? clamp((age - 0.25) / 0.9) : clamp(age / 0.9);
      if (prog <= 0) continue;
      const bx = lerp(e.a[0], e.b[0], prog);
      const by = lerp(e.a[1], e.b[1], prog);
      const mx = (e.a[0] + bx) / 2;
      const my = (e.a[1] + by) / 2;
      const dx = bx - e.a[0];
      const dy = by - e.a[1];
      const L = Math.hypot(dx, dy) || 1;
      const jx2 = mx + (-dy / L) * e.jag;
      const jy2 = my + (dx / L) * e.jag;
      const flash = Math.exp(-Math.max(0, age) * 4);
      cf.strokeStyle = "rgba(0,0,0,0.38)";
      cf.lineWidth = 2.2;
      cf.beginPath();
      cf.moveTo(e.a[0] + 0.8, e.a[1] + 1);
      cf.quadraticCurveTo(jx2 + 0.8, jy2 + 1, bx + 0.8, by + 1);
      cf.stroke();
      const lit = Math.max(flash, pre);
      cf.strokeStyle = `rgba(255,248,230,${Math.min(1, 0.62 + 0.38 * lit).toFixed(3)})`;
      cf.lineWidth = 1 + 0.6 * lit + 0.9 * pre;
      cf.beginPath();
      cf.moveTo(e.a[0], e.a[1]);
      cf.quadraticCurveTo(jx2, jy2, bx, by);
      cf.stroke();
    }
    cf.restore();
    // 新裂痕出現那一下，玻璃閃一下
    let fl = 0;
    for (const x of c.crack) if (t >= x) fl = Math.max(fl, Math.exp(-(t - x) * 5));
    fl = Math.max(fl, pre * 0.9);
    if (fl > 0.02) {
      cf.fillStyle = `rgba(255,240,210,${(0.16 * fl).toFixed(3)})`;
      rrect(cf, -glassHW, -glassHH, glassHW * 2, glassHH * 2, 2);
      cf.fill();
    }
    cf.restore();
  } else {
    // ---- 玻璃碎開 ----
    cf.save();
    cf.translate(cx + tx, cy + ty);
    cf.rotate(theta);
    cf.scale(pulse, pulse);
    for (const sh of gl.shards) {
      let sdx = 0;
      let sdy = 0;
      let rot = 0;
      let a = 1;
      {
        const L = Math.hypot(sh.cx, sh.cy) || 1;
        const sp = 260 + 520 * sh.h;
        sdx = (sh.cx / L) * sp * dt;
        sdy = (sh.cy / L) * sp * dt - 120 * dt + 700 * dt * dt;
        rot = (sh.h - 0.5) * 7 * dt;
        a = 1 - ss((dt - (sh.outer ? 0.2 : 0.3)) / (sh.outer ? 0.9 : 1.3));
      }
      if (a < 0.01) continue;
      cf.save();
      cf.translate(sh.cx + sdx + ox, sh.cy + sdy + oy);
      cf.rotate(rot);
      cf.globalAlpha = a;
      cf.beginPath();
      sh.pts.forEach((p, i) => {
        const px = p[0] - sh.cx;
        const py = p[1] - sh.cy;
        if (i === 0) cf.moveTo(px, py);
        else cf.lineTo(px, py);
      });
      cf.closePath();
      cf.fillStyle = "rgba(255,240,215,0.1)";
      cf.fill();
      cf.strokeStyle = "rgba(255,246,228,0.6)";
      cf.lineWidth = 1;
      cf.stroke();
      cf.restore();
    }
    // 針掉落
    if (dt < 1.4) {
      const pa = 1 - ss((dt - 0.8) / 0.6);
      cf.save();
      cf.translate(ox + 7 * dt, oy + 450 * dt * dt);
      cf.rotate(dt * 5);
      cf.globalAlpha = pa;
      cf.strokeStyle = "#c9c2b4";
      cf.lineWidth = 1.2;
      cf.beginPath();
      cf.moveTo(0, 0);
      cf.lineTo(0, 24);
      cf.stroke();
      const pg = cf.createRadialGradient(-1, -1.2, 0.5, 0, 0, 4.2);
      pg.addColorStop(0, "#fff2c4");
      pg.addColorStop(0.5, "#d3a24e");
      pg.addColorStop(1, "#6d4a1a");
      cf.fillStyle = pg;
      cf.beginPath();
      cf.arc(0, 0, 3.8, 0, Math.PI * 2);
      cf.fill();
      cf.restore();
    }
    // 衝擊波 + 碎屑
    if (dt < 0.9) {
      for (const [v, dl] of [[900, 0], [520, 0.1]]) {
        const d2 = dt - dl;
        if (d2 < 0) continue;
        cf.strokeStyle = `rgba(255,240,210,${(0.8 * Math.exp(-d2 * 4.5)).toFixed(3)})`;
        cf.lineWidth = 0.6 + 4 * Math.exp(-d2 * 4);
        cf.beginPath();
        cf.arc(ox, oy, d2 * v, 0, Math.PI * 2);
        cf.stroke();
      }
    }
    if (dt < 1.4) {
      for (let i = 0; i < 110; i++) {
        const an = hh(i, 20) * Math.PI * 2;
        const sp = 120 + 420 * hh(i, 21);
        const r = (sp * (1 - Math.exp(-dt * 3))) / 2.4;
        cf.globalAlpha = (1 - dt / 1.4) * 0.8;
        cf.fillStyle = i % 4 === 0 ? "#ffd9a0" : "#fff4dc";
        cf.beginPath();
        cf.arc(ox + Math.cos(an) * r, oy + Math.sin(an) * r + 90 * dt * dt, 0.8 + 2 * hh(i, 22), 0, Math.PI * 2);
        cf.fill();
      }
      cf.globalAlpha = 1;
    }
    // 碎開的瞬間：一閃
    if (dt < 0.6) {
      cf.globalAlpha = 0.4 * Math.exp(-dt * 7);
      cf.fillStyle = "rgb(255,240,210)";
      rrect(cf, -glassHW, -glassHH, glassHW * 2, glassHH * 2, 2);
      cf.fill();
    }
    cf.restore();

    // 整個畫面閃一下
    if (dt < 0.7) {
      cf.globalAlpha = 0.72 * Math.exp(-dt * 7);
      cf.fillStyle = "rgb(255,236,200)";
      cf.fillRect(0, 0, W, H);
      cf.globalAlpha = 1;
    }
    // ---- 飛出去的蝴蝶 ----
    if (t < c.exitAt + 0.5) {
      const fp = flightPos(t, c, g, ox, oy);
      if (fp.a > 0.01) {
        const ang = Math.atan2(fp.vy, fp.vx) + Math.PI / 2;
        const sc = 0.22 + 0.78 * (0.5 + 0.5 * Math.cos(t * Math.PI * 2 * 5.4));
        drawBlack(cf, fp.x, fp.y, ang, g.cw * 0.22, sc, clamp(fp.a));
      }
    }
  }

  // --- 花瓣：舞蹈段與最後一次副歌 ---
  const finalCh = win(t, c.shatter, c.chorus[2]?.[1] ?? c.end, 2, 3);
  drawPetals(cf, W, H, t, clamp(Math.max(s.dance, 0.85 * finalCh)));
  cf.globalAlpha = 1;

  // --- 紙門：開場時從中間拉開，門縫透出庭院的綠光 ---
  const open = ss((t - c.doors[0]) / (c.doors[1] - c.doors[0]));
  if (open < 0.999) {
    const vw = W * (0.5 - 0.44 * open);
    const gap = W - 2 * vw;
    if (gap > 0.5) {
      const gapA = clamp((0.55 - open) / 0.5);
      const gg = cf.createLinearGradient(vw, 0, W - vw, 0);
      gg.addColorStop(0, `rgba(150,215,150,${(0.55 * gapA).toFixed(3)})`);
      gg.addColorStop(0.5, `rgba(200,235,170,${(0.85 * gapA).toFixed(3)})`);
      gg.addColorStop(1, `rgba(150,215,150,${(0.55 * gapA).toFixed(3)})`);
      cf.fillStyle = gg;
      cf.fillRect(vw, 0, gap, H);
    }
    for (const left of [true, false]) {
      const x0 = left ? vw - W / 2 : W - vw;
      cf.save();
      cf.beginPath();
      cf.rect(left ? 0 : W - vw, 0, vw, H);
      cf.clip();
      // 紙面：暗綠的和紙，被庭院的光從後面照亮
      const pg = cf.createLinearGradient(x0, 0, x0 + W / 2, 0);
      const edgeLit = left ? 1 : 0;
      pg.addColorStop(edgeLit, "#31453a");
      pg.addColorStop(1 - edgeLit, "#16221b");
      cf.fillStyle = pg;
      cf.fillRect(x0, 0, W / 2, H);
      // 木格
      cf.strokeStyle = "#0a0706";
      cf.lineWidth = 3;
      cf.beginPath();
      const cols = 3;
      const rows = 8;
      for (let i = 0; i <= cols; i++) {
        const x = x0 + (i * W) / 2 / cols;
        cf.moveTo(x, 0);
        cf.lineTo(x, H);
      }
      for (let j = 0; j <= rows; j++) {
        const y = (j * H * 0.86) / rows;
        cf.moveTo(x0, y);
        cf.lineTo(x0 + W / 2, y);
      }
      cf.stroke();
      // 漆紅的橫木
      cf.fillStyle = "#5b1c16";
      cf.fillRect(x0, 0, W / 2, 7);
      // 下方的木板
      cf.fillStyle = "#1b0f0b";
      cf.fillRect(x0, H * 0.86, W / 2, H * 0.14);
      cf.fillStyle = "rgba(196,150,82,0.35)";
      cf.fillRect(x0, H * 0.86, W / 2, 1.5);
      // 內側邊緣的陰影
      const ex = left ? vw : W - vw;
      const sg = cf.createLinearGradient(ex - (left ? 16 : -16), 0, ex, 0);
      sg.addColorStop(0, "rgba(0,0,0,0)");
      sg.addColorStop(1, "rgba(0,0,0,0.55)");
      cf.fillStyle = sg;
      cf.fillRect(left ? ex - 16 : ex, 0, 16, H);
      cf.restore();
    }
  }
}

// ======================================================================
// 彩蛋：《I want tomorrow to come》天亮的時候，那隻從玻璃裡飛出去的黑蝴蝶再次飛過畫面
// ======================================================================
export function dawnButterflyDraw(cv: HTMLCanvasElement, root: HTMLElement, t: number, start: number, dur = 9) {
  const W = root.offsetWidth;
  const H = root.offsetHeight;
  if (!W || !H) return;
  const ctx = fitCanvas(cv, W, H);
  if (!ctx) return;
  const k = (t - start) / dur;
  if (k < 0 || k > 1) return;
  const pos = (kk: number): [number, number] => {
    const u = -0.1 + 1.2 * kk;
    const v = 0.34 - 0.1 * kk + 0.07 * Math.sin(kk * Math.PI * 3.1) + 0.03 * Math.sin(kk * 17);
    return [u * W, v * H];
  };
  const [x, y] = pos(k);
  const [x2, y2] = pos(Math.min(1, k + 0.01));
  const ang = Math.atan2(y2 - y, x2 - x) + Math.PI / 2;
  const sc = 0.2 + 0.8 * (0.5 + 0.5 * Math.cos(t * Math.PI * 2 * 5.4));
  const a = ss(k / 0.08) * (1 - ss((k - 0.92) / 0.08));
  drawBf(ctx, x, y, ang, 32, sc, BLACK[0], BLACK[1], "rgba(255,226,190,0.6)", a);
}