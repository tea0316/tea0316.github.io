// ======================================================================
// 流れ弾 升級特效（bulletfx）：全部是「播放時間」的函數，拖進度條也正確
// 用的是原本的 nagaredama.cue.json（beats／accents／breaks／drops），不用重新做節拍資料
//
// 畫面由四個元素組成：
//   彈孔累積 ：每打中一發，封面（偶爾是歌名、歌手名）就多一個彈孔與裂痕，越打越多
//   子彈軌跡 ：命中前一瞬間，一條細長的光線從畫面外飛來
//   瞄準鏡   ：每隔幾發，紅色準星從外面慢慢縮小、鎖定目標，鎖定瞬間開火
//   玻璃碎裂 ：音樂重新進來（drops）的瞬間，整個畫面像被打碎的玻璃，碎片一片片掉落
// ======================================================================

export type BulletCue = {
  beats: number[];
  accents: number[]; // 每 4 拍的第一拍
  breaks: [number, number][]; // 幾乎無聲的段落（這裡不開火）
  drops: number[]; // 音樂重新進來的瞬間（玻璃碎裂）
  hitEvery?: number; // 每幾個重拍打一發（預設 2）
  lockEvery?: number; // 每幾發出現一次瞄準鏡（預設 4）
  fadeAt?: number; // 結尾：彈孔開始淡掉的時間
};

const ss = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const frac = (x: number) => x - Math.floor(x);
const h = (i: number, k = 0) => frac(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453);

export type Hit = {
  t: number; // 命中時間
  kind: 0 | 1 | 2; // 0 = 封面，1 = 歌名，2 = 歌手
  u: number; // 命中位置（目標範圍內 0~1）
  v: number;
  ang: number; // 子彈從哪個方向飛來
  lock: boolean; // 這發有瞄準鏡
  clear: number; // 這個彈孔在什麼時間被玻璃碎裂帶走
};

const hitCache = new WeakMap<BulletCue, Hit[]>();
export function hitsOf(c: BulletCue): Hit[] {
  let r = hitCache.get(c);
  if (r) return r;
  const every = c.hitEvery ?? 2;
  const lockEvery = c.lockEvery ?? 4;
  r = [];
  let n = 0;
  c.accents.forEach((a, k) => {
    if (k % every !== 0 || a < 2) return;
    if (c.breaks.some(([x, y]) => a >= x - 0.2 && a < y)) return;
    const m = n++;
    const kind = m % 14 === 4 ? 1 : m % 14 === 11 ? 2 : 0;
    r!.push({
      t: a,
      kind,
      u: kind === 0 ? 0.1 + 0.8 * h(m, 1) : 0.12 + 0.76 * h(m, 1),
      v: kind === 0 ? 0.1 + 0.8 * h(m, 2) : 0.5,
      ang: h(m, 3) * Math.PI * 2,
      lock: m % lockEvery === 0 && a > 6,
      clear: c.drops.find((d) => d > a) ?? Infinity,
    });
  });
  hitCache.set(c, r);
  return r;
}

// 一個東西從 t0 開始存在，到 clear 被玻璃碎裂帶走，結尾再整體淡掉
function life(t: number, t0: number, clear: number, fadeAt: number): number {
  if (t < t0) return 0;
  let a = 1;
  if (t >= clear) a = 1 - ss((t - clear) / 1.2);
  return a * (1 - ss((t - fadeAt) / 6));
}

// ---------------------------------------------------------------- 畫面

type Ctx = CanvasRenderingContext2D;
type R = { l: number; t: number; w: number; h: number };

function fitCanvas(cv: HTMLCanvasElement, w: number, hh: number) {
  const k = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  const pw = Math.round(w * k);
  const ph = Math.round(hh * k);
  if (cv.width !== pw || cv.height !== ph) {
    cv.width = pw;
    cv.height = ph;
  }
  const ctx = cv.getContext("2d");
  if (!ctx) return null;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.clearRect(0, 0, w, hh);
  return ctx;
}

// 彈孔：黑洞＋白色邊緣＋放射狀裂痕
function holeAt(ctx: Ctx, x: number, y: number, i: number, a: number, age: number, sc = 1) {
  const grow = ss(age / 0.08);
  const r = (3.6 + 3.2 * h(i, 5)) * (0.5 + 0.5 * grow) * sc;
  const n = 6 + Math.floor(h(i, 6) * 4);
  const rot = h(i, 7) * Math.PI * 2;
  ctx.lineCap = "round";
  for (let k = 0; k < n; k++) {
    const an = rot + (k / n) * Math.PI * 2 + (h(i * 31 + k, 8) - 0.5) * 0.5;
    const len = (10 + 26 * h(i * 17 + k, 9)) * grow * sc;
    const c = Math.cos(an);
    const s = Math.sin(an);
    ctx.strokeStyle = `rgba(255,255,255,${0.5 * a})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x + c * r, y + s * r);
    ctx.lineTo(x + c * (r + len), y + s * (r + len));
    ctx.stroke();
    if (len > 18 && k % 2 === 0) {
      const bx = x + c * (r + len * 0.6);
      const by = y + s * (r + len * 0.6);
      const ba = an + (k % 4 === 0 ? 0.6 : -0.6);
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(ba) * len * 0.4, by + Math.sin(ba) * len * 0.4);
      ctx.stroke();
    }
  }
  ctx.fillStyle = `rgba(4,4,7,${0.95 * a})`;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `rgba(255,255,255,${0.7 * a})`;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  if (age < 0.18) {
    const f = 1 - age / 0.18;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 26);
    g.addColorStop(0, `rgba(255,255,255,${0.9 * f * a})`);
    g.addColorStop(1, "rgba(255,120,120,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.fill();
  }
}

// 子彈軌跡：命中前 0.12 秒，一條光線從畫面外射進來
function streak(ctx: Ctx, x: number, y: number, ang: number, left: number) {
  const s = left / 0.12; // 1 → 0（越接近命中越小）
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  const hx = x - dx * s * 520;
  const hy = y - dy * s * 520;
  const g = ctx.createLinearGradient(hx - dx * 150, hy - dy * 150, hx, hy);
  g.addColorStop(0, "rgba(255,255,255,0)");
  g.addColorStop(1, "rgba(255,245,235,0.95)");
  ctx.strokeStyle = g;
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(hx - dx * 150, hy - dy * 150);
  ctx.lineTo(hx, hy);
  ctx.stroke();
}

// 瞄準鏡：從外面縮小鎖定，鎖定瞬間環向外炸開
function reticle(ctx: Ctx, x: number, y: number, p: number, after: number) {
  // p：0~1 接近進度；after：命中之後經過的秒數
  if (after > 0) {
    const k = after / 0.3;
    if (k >= 1) return;
    ctx.strokeStyle = `rgba(255,70,80,${0.9 * (1 - k)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 24 + k * 50, 0, Math.PI * 2);
    ctx.stroke();
    return;
  }
  const e = ss(p);
  const r = 150 - 126 * e;
  const a = ss(p / 0.2) * 0.9;
  const rot = (1 - e) * 1.1;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.strokeStyle = `rgba(255,70,80,${a})`;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
  ctx.stroke();
  for (let k = 0; k < 4; k++) {
    const an = (k * Math.PI) / 2;
    const c = Math.cos(an);
    const s = Math.sin(an);
    ctx.beginPath();
    ctx.moveTo(c * (r - 12), s * (r - 12));
    ctx.lineTo(c * (r + 14), s * (r + 14));
    ctx.stroke();
  }
  ctx.fillStyle = `rgba(255,70,80,${a})`;
  ctx.beginPath();
  ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- 玻璃碎裂

const RAYS = 16;
const RINGS = [0, 55, 130, 240, 400, 620, 1100];
const rayAngle = (i: number) => ((i + 0.6 * (h(i, 21) - 0.5)) / RAYS) * Math.PI * 2;
const ringPt = (i: number, k: number, ox: number, oy: number): [number, number] => {
  const a = rayAngle(i % RAYS) + (h(i * 7 + k, 22) - 0.5) * 0.08;
  const r = RINGS[k] * (k === 0 ? 0 : 0.86 + 0.28 * h(i * 5 + k, 23));
  return [ox + Math.cos(a) * r, oy + Math.sin(a) * r];
};

function shatter(ctx: Ctx, tau: number, ox: number, oy: number, W: number, H: number) {
  if (tau < 0) return;
  // 撞擊瞬間的白光
  if (tau < 0.35) {
    const f = 1 - tau / 0.35;
    const g = ctx.createRadialGradient(ox, oy, 0, ox, oy, 120 + tau * 700);
    g.addColorStop(0, `rgba(255,255,255,${0.95 * f})`);
    g.addColorStop(1, "rgba(255,80,80,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  const rf = 1200 * (1 - Math.exp(-tau / 0.16)); // 裂痕向外擴散
  ctx.save();
  ctx.beginPath();
  ctx.arc(ox, oy, rf, 0, Math.PI * 2);
  ctx.clip();
  for (let k = 0; k < RINGS.length - 1; k++) {
    for (let i = 0; i < RAYS; i++) {
      const cell = i * 10 + k;
      const fallAt = 1.8 + 5 * h(cell, 24) + (RINGS.length - k) * 0.12;
      const s = Math.max(0, tau - fallAt);
      if (s > 1.6) continue;
      const a = ringPt(i, k, ox, oy);
      const b = ringPt(i, k + 1, ox, oy);
      const c = ringPt(i + 1, k + 1, ox, oy);
      const d = ringPt(i + 1, k, ox, oy);
      const cx = (a[0] + b[0] + c[0] + d[0]) / 4;
      const cy = (a[1] + b[1] + c[1] + d[1]) / 4;
      ctx.save();
      if (s > 0) {
        ctx.translate(cx + (h(cell, 25) - 0.5) * 90 * s, cy + 0.5 * 1500 * s * s);
        ctx.rotate((h(cell, 26) - 0.5) * 3 * s);
        ctx.translate(-cx, -cy);
      }
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.lineTo(c[0], c[1]);
      if (k > 0) ctx.lineTo(d[0], d[1]);
      ctx.closePath();
      ctx.fillStyle = "rgba(215,232,255,0.07)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.6)";
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------- 總更新

export function bfDraw(root: HTMLElement, np: HTMLElement, cv: HTMLCanvasElement, t: number, c: BulletCue) {
  const W = root.offsetWidth;
  const H = root.offsetHeight;
  if (!W || !H) return;
  const ctx = fitCanvas(cv, W, H);
  if (!ctx) return;
  const er = root.getBoundingClientRect();
  const sx = er.width / W;
  const rect = (r: DOMRect): R => ({
    l: (r.left - er.left) / sx,
    t: (r.top - er.top) / sx,
    w: r.width / sx,
    h: r.height / sx,
  });
  const cvEl = np.querySelector<HTMLElement>(".am-np-cover");
  const cov = cvEl ? rect(cvEl.getBoundingClientRect()) : { l: W * 0.1, t: 90, w: W * 0.8, h: W * 0.8 };
  const textR = (sel: string): R => {
    const el = np.querySelector<HTMLElement>(sel);
    if (el && el.textContent) {
      const rg = document.createRange();
      rg.selectNodeContents(el);
      const r = rg.getBoundingClientRect();
      if (r.width) return rect(r);
    }
    return { l: cov.l, t: cov.t + cov.h + 20, w: cov.w * 0.5, h: 20 };
  };
  const tr = [cov, textR(".am-np-info strong"), textR(".am-np-info span")];
  const fadeAt = c.fadeAt ?? 243;
  const hits = hitsOf(c);

  // 彈孔、子彈軌跡、瞄準鏡
  hits.forEach((ht, i) => {
    const r = tr[ht.kind];
    const x = r.l + r.w * ht.u;
    const y = r.t + r.h * ht.v;
    const left = ht.t - t;
    if (left > 0 && left < 0.12) streak(ctx, x, y, ht.ang, left);
    if (ht.lock) {
      if (left > 0 && left < 0.9) reticle(ctx, x, y, 1 - left / 0.9, 0);
      else if (left <= 0 && left > -0.3) reticle(ctx, x, y, 1, -left);
    }
    const a = life(t, ht.t, ht.clear, fadeAt);
    if (a > 0.01) holeAt(ctx, x, y, i, a, t - ht.t, ht.kind === 0 ? 1 : 0.55);
  });

  // 音樂重新進來：先瞄準封面中央，然後整個畫面碎掉
  const ox = cov.l + cov.w / 2;
  const oy = cov.t + cov.h / 2;
  c.drops.forEach((d) => {
    const left = d - t;
    if (left > 0 && left < 6) reticle(ctx, ox, oy, 1 - left / 6, 0);
    else if (left <= 0 && left > -0.3) reticle(ctx, ox, oy, 1, -left);
    shatter(ctx, t - d, ox, oy, W, H);
  });
}