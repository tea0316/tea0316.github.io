// ======================================================================
// 「明天」升級特效（tomorrowfx）：加在原本 tomorrow 特效上的四個元素
// 用的是原本的 tomorrow.cue.json（midnight／sunStart／dawnEnd／chapters），不用另外做資料
// music.json 的 effect 要寫 "tomorrow,tomorrowfx"（兩個一起）
//
//   流星     ：深夜偶爾劃過一顆，午夜換檔時一小群，之後隨副歌變多；橋段與天亮時停
//   城市剪影 ：底部一排很暗的高樓，窗戶隨時間一格格熄滅；天亮時屋頂被晨光描上金邊
//   地平線光 ：換檔前，高樓後面一條橘色細線慢慢變寬變亮，像日出前的天邊
//   日曆翻頁 ：右上角一張日曆，午夜 00:00 的瞬間翻到明天
// 全部是播放時間的函數，拖進度條也正確
// ======================================================================

import { skyAt, type DawnCue } from "./amDawn";

export const DEFAULT_TFX_CUE: DawnCue = {
  midnight: 59,
  sunStart: 211.5,
  dawnEnd: 258.5,
  chapters: [
    [59, "I"],
    [124, "II"],
    [194, "III"],
    [211.5, "IV"],
  ],
};

const ss = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const frac = (x: number) => x - Math.floor(x);
const hh = (i: number, k = 0) => frac(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453);

export type TfxState = {
  mid: number;
  flip: number; // 日曆翻頁進度 0~1
  lit: number; // 還亮著的窗戶比例 0~1
  glow: number; // 地平線的光 0~1
  sun: number; // 晨光 0~1
  stars: number;
};

export function tfxAt(t: number, c: DawnCue): TfxState {
  const mid = c.midnight;
  const end = c.dawnEnd;
  const sunStart = c.sunStart ?? end - 47;
  const sky = skyAt(t, c);
  const flip = ss((t - mid) / 0.55);

  let lit: number;
  if (t < mid) lit = 0.7 - 0.65 * ss((t - 8) / Math.max(1, mid - 8));
  else lit = 0.05;
  lit += 0.3 * ss((t - sunStart) / Math.max(1, end - sunStart));

  // 換檔前一條細線慢慢變寬；換檔後維持；天亮時隨晨光再升高
  let glow = 0.08 + 0.4 * ss((t - (mid - 40)) / 40);
  if (t >= mid) glow = Math.max(glow, 0.5);
  glow += 0.5 * sky.sun;
  glow = clamp(glow);
  return { mid, flip, lit: clamp(lit), glow, sun: sky.sun, stars: sky.stars };
}

// ---------------------------------------------------------------- 流星

type Meteor = { t: number; x: number; y: number; ang: number; len: number; dur: number; run: number };
const meteorCache = new WeakMap<DawnCue, Meteor[]>();
function meteorsOf(c: DawnCue): Meteor[] {
  let r = meteorCache.get(c);
  if (r) return r;
  r = [];
  const mid = c.midnight;
  const sun = c.sunStart ?? c.dawnEnd - 47;
  const c3 = c.chapters?.[2]?.[0] ?? sun - 17;
  let n = 0;
  const add = (t: number) => {
    const i = n++;
    r!.push({
      t,
      x: 0.35 + 0.8 * hh(i, 1),
      y: 0.03 + 0.34 * hh(i, 2),
      ang: Math.PI * (0.78 + 0.14 * hh(i, 3)), // 往左下
      len: 110 + 110 * hh(i, 4),
      dur: 0.7 + 0.5 * hh(i, 5),
      run: 230 + 200 * hh(i, 6),
    });
  };
  for (let t = 9; t < mid - 3; t += 7.2) add(t + hh(n, 7) * 2);
  for (let k = 0; k < 6; k++) add(mid + 0.3 + k * 0.28 + hh(k, 8) * 0.1);
  for (let t = mid + 4; t < c3; t += 2.6) add(t + hh(n, 9) * 1.2);
  r.sort((a, b) => a.t - b.t);
  meteorCache.set(c, r);
  return r;
}

type Ctx = CanvasRenderingContext2D;

function drawMeteors(ctx: Ctx, t: number, c: DawnCue, s: TfxState, W: number, H: number) {
  const vis = s.stars; // 天亮之後星星淡掉，流星也停
  if (vis <= 0.05) return;
  for (const m of meteorsOf(c)) {
    const k = (t - m.t) / m.dur;
    if (k < 0 || k > 1.25) continue;
    const e = 1 - Math.pow(1 - clamp(k), 2);
    const hx = m.x * W + Math.cos(m.ang) * m.run * e;
    const hy = m.y * H + Math.sin(m.ang) * m.run * e;
    const tail = m.len * (k < 0.15 ? k / 0.15 : 1);
    const a = vis * (k < 0.1 ? k / 0.1 : 1 - ss((k - 0.6) / 0.65)) * 0.95;
    if (a <= 0.01) continue;
    const dx = Math.cos(m.ang);
    const dy = Math.sin(m.ang);
    const g = ctx.createLinearGradient(hx - dx * tail, hy - dy * tail, hx, hy);
    g.addColorStop(0, "rgba(200,220,255,0)");
    g.addColorStop(1, `rgba(235,245,255,${a})`);
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(hx - dx * tail, hy - dy * tail);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.fillStyle = `rgba(255,255,255,${a})`;
    ctx.beginPath();
    ctx.arc(hx, hy, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------------------------------------------------------------- 城市剪影

type Bld = { x: number; w: number; h: number };
const BUILDINGS: Bld[] = (() => {
  const out: Bld[] = [];
  let x = -6;
  let i = 0;
  while (x < 420) {
    const w = 26 + Math.floor(hh(i, 11) * 30);
    const h = 70 + Math.floor(hh(i, 12) * 150);
    out.push({ x, w, h });
    x += w + 1 + Math.floor(hh(i, 13) * 3);
    i++;
  }
  return out;
})();

function drawGlow(ctx: Ctx, s: TfxState, W: number, H: number) {
  const hy = H - 96;
  const hgt = 3 + 70 * s.glow;
  const a = 0.25 + 0.6 * s.glow;
  const g = ctx.createRadialGradient(W / 2, hy, 0, W / 2, hy, W * 0.75);
  g.addColorStop(0, `rgba(255,170,90,${a})`);
  g.addColorStop(0.5, `rgba(255,130,80,${a * 0.4})`);
  g.addColorStop(1, "rgba(255,120,80,0)");
  ctx.save();
  ctx.translate(0, hy);
  ctx.scale(1, hgt / (W * 0.75));
  ctx.translate(0, -hy);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  // 地平線上那條細線
  ctx.fillStyle = `rgba(255,214,160,${0.35 + 0.5 * s.glow})`;
  ctx.fillRect(0, hy - 0.5, W, 1.2 + 1.5 * s.glow);
}

function drawSkyline(ctx: Ctx, t: number, s: TfxState, W: number, H: number) {
  const body = `rgba(${Math.round(4 + 40 * s.sun)},${Math.round(6 + 44 * s.sun)},${Math.round(16 + 60 * s.sun)},0.94)`;
  BUILDINGS.forEach((b, i) => {
    const top = H - b.h;
    ctx.fillStyle = body;
    ctx.fillRect(b.x, top, b.w, b.h);
    // 窗戶
    const cols = Math.floor((b.w - 6) / 8);
    const rows = Math.floor((b.h - 12) / 12);
    for (let r = 0; r < rows; r++) {
      for (let k = 0; k < cols; k++) {
        const id = i * 997 + r * 31 + k;
        if (hh(id, 14) > s.lit) continue;
        const flick = 0.85 + 0.15 * Math.sin(t * 0.7 + id);
        ctx.fillStyle = `rgba(255,208,130,${0.55 * flick})`;
        ctx.fillRect(b.x + 4 + k * 8, top + 8 + r * 12, 4, 6);
      }
    }
    // 屋頂的金邊（晨光）
    if (s.sun > 0.02) {
      ctx.fillStyle = `rgba(255,200,120,${0.85 * s.sun})`;
      ctx.fillRect(b.x, top, b.w, 1.6);
    }
  });
}

// ---------------------------------------------------------------- 畫面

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

export function tfxDraw(
  root: HTMLElement,
  back: HTMLCanvasElement,
  front: HTMLCanvasElement,
  t: number,
  c: DawnCue,
  s: TfxState,
) {
  const W = root.offsetWidth;
  const H = root.offsetHeight;
  if (!W || !H) return;
  const cb = fitCanvas(back, W, H);
  const cf = fitCanvas(front, W, H);
  if (cb) {
    drawGlow(cb, s, W, H);
    drawSkyline(cb, t, s, W, H);
  }
  if (cf) drawMeteors(cf, t, c, s, W, H);
}