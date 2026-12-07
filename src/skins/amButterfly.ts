// ======================================================================
// 紋白蝶 升級特效（butterfly2）：全部是「播放時間」的函數，拖進度條也正確
// 時間點放在 butterfly.cue.json，想調就改那個檔
//
//   數量與速度跟著音樂 ：安靜時只有幾隻慢慢飛，大聲時越來越多、飛得越快、拍翅越快
//   停在封面上         ：偶爾有一隻飛到封面邊緣停下來，翅膀慢慢開合，過幾秒再飛走
//   遠近層次           ：遠的小、淡、有點模糊，飛在封面後面；近的大、清楚，飛在封面前面
//   光斑               ：背景有幾塊柔和的光斑慢慢移動；蝴蝶飛過光斑時會被照亮
// ======================================================================

export type ButterflyCue = {
  end: number; // 音樂尾聲：這之後蝴蝶陸續飛走
  // 停在封面上：[出現時間, 停留幾秒, 哪一隻（0~12）, 位置 u（封面橫向 0~1）, 位置 v（0 = 上緣，1 = 下緣）]
  lands: [number, number, number, number, number][];
  energy?: { step: number; data: string }; // 音量資料（已經拉開對比：0 = 最安靜，1 = 最激烈）
};

export const DEFAULT_BUTTERFLY_CUE: ButterflyCue = {
  end: 203,
  lands: [
    [29, 10, 5, 0.2, 0],
    [33, 8, 7, 0.82, 0.02],
    [161, 12, 8, 0.5, 0],
    [165, 9, 2, 0.88, 0.04],
    [202.5, 8.5, 12, 0.5, 0],
  ],
};

export const BF_COUNT = 13;

// 結尾 13 個停靠位置（封面四周）：上緣 4、下緣 3、左緣 3、右緣 3
const FINAL_SPOTS: [number, number][] = [
  [0.12, 0], [1.03, 0.3], [0.5, 1], [-0.03, 0.55],
  [0.64, 0], [0.2, 1], [1.03, 0.8], [-0.03, 0.25],
  [0.38, 0], [0.82, 1], [1.03, 0.55], [-0.03, 0.85],
  [0.9, 0],
];

const ss = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const frac = (x: number) => x - Math.floor(x);
const hh = (i: number, k = 0) => frac(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453);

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

// 這一刻的激烈程度 0~1（前後 1 秒平均）
export function bfEnergy(t: number, c: ButterflyCue): number {
  const e = c.energy;
  if (!e || !e.data) return 0.5;
  const arr = decode(e.data);
  const at = (x: number) => {
    const f = clamp(x / e.step, 0, arr.length - 1);
    const i = Math.floor(f);
    const k = f - i;
    return (arr[i] * (1 - k) + arr[Math.min(arr.length - 1, i + 1)] * k) / 63;
  };
  return (at(t - 1) + at(t - 0.5) + at(t) + at(t + 0.5) + at(t + 1)) / 5;
}

// 「飛行時鐘」：音樂越激烈，走得越快（= 飛得越快、拍翅越快）。是時間的積分，所以拖進度條也對。
const tauCache = new WeakMap<ButterflyCue, Float32Array>();
const TAU_STEP = 0.25;
function tauTable(c: ButterflyCue): Float32Array {
  let a = tauCache.get(c);
  if (a) return a;
  const n = Math.ceil(300 / TAU_STEP);
  a = new Float32Array(n + 1);
  for (let i = 1; i <= n; i++) a[i] = a[i - 1] + TAU_STEP * (0.55 + 0.9 * bfEnergy(i * TAU_STEP, c));
  tauCache.set(c, a);
  return a;
}
export function bfTau(t: number, c: ButterflyCue): number {
  const a = tauTable(c);
  const f = clamp(t / TAU_STEP, 0, a.length - 1);
  const i = Math.floor(f);
  return a[i] + (a[Math.min(a.length - 1, i + 1)] - a[i]) * (f - i);
}

// ---------------------------------------------------------------- 每隻蝴蝶的設定

export type BfSpec = {
  id: number;
  depth: 0 | 1 | 2; // 0 = 遠，1 = 中，2 = 近
  size: number; // 手機寬 393 時的寬度（px）
  sp: number; // 飛行速度倍率
  rank: number; // 數量增減時的順序（越小越早出現、越晚消失）
  cx: number;
  cy: number;
  ax: number;
  ay: number;
  fr: number[]; // 飛行路線的 4 個頻率
  ph: number[]; // 4 個相位
  flap: number; // 拍翅頻率倍率
  // 飛行性格：每隻不同
  turnGain: number; // 轉向靈活度：大 = 反應快，小 = 大弧度慢慢轉
  turnMax: number; // 最大轉彎速度（rad/s）
  wobAmp: number; // 左右搖擺幅度
  wobFreq: number; // 搖擺頻率
  speedBase: number; // 基礎速度（px/s）
  speedVar: number; // 拍翅時往前衝的幅度
  reach: number; // 離航點多近就換下一個（越大越常轉向、越小飛得越遠）
};

const FAR: number[] = []; // 不分遠近：全部同一層（想恢復遠近層次，在這裡填蝴蝶編號 0~12）
const NEAR: number[] = [];
export function bfSpec(i: number): BfSpec {
  const depth: 0 | 1 | 2 = FAR.includes(i) ? 0 : NEAR.includes(i) ? 2 : 1;
  const d = [0.5, 1, 1.55][depth];
  return {
    id: i,
    depth,
    size: (30 + 8 * (i % 3)) * d,
    sp: [0.7, 1, 1.3][depth] * (0.9 + 0.2 * hh(i, 1)),
    rank: [0.0, 0.5, 0.08, 0.62, 0.3, 0.2, 0.74, 0.12, 0.38, 0.85, 0.46, 0.93, 0.55][i] ?? hh(i, 2),
    cx: 0.2 + 0.6 * hh(i, 3),
    cy: 0.2 + 0.6 * hh(i, 4),
    ax: (depth === 2 ? 0.55 : 0.28) + 0.16 * hh(i, 5),
    ay: (depth === 2 ? 0.42 : 0.26) + 0.14 * hh(i, 6),
    fr: [0.2 + 0.22 * hh(i, 7), 0.45 + 0.35 * hh(i, 8), 0.17 + 0.2 * hh(i, 9), 0.5 + 0.4 * hh(i, 10)],
    ph: [hh(i, 11) * 6.28, hh(i, 12) * 6.28, hh(i, 13) * 6.28, hh(i, 14) * 6.28],
    flap: 0.85 + 0.3 * hh(i, 15),
    turnGain: 0.9 + 1.1 * hh(i, 40),
    turnMax: 0.8 + 0.5 * hh(i, 41),
    wobAmp: 0.1 + 0.4 * hh(i, 42),
    wobFreq: 0.6 + 1.2 * hh(i, 43),
    speedBase: 22 + 14 * hh(i, 45),
    speedVar: 30 + 30 * hh(i, 46),
    reach: 70 + 40 * hh(i, 47),
  };
}

// 飛行路線：真的「模擬」一隻蝴蝶在飛——有朝向、有速度，朝向會慢慢地、不規則地轉，
// 飛到畫面邊緣時自己轉彎回來；速度跟著拍翅一下快一下慢（拍一下往前衝、滑翔時變慢）。
// 不是飛向哪個目標，就是隨意地晃著飛。模擬結果存起來，所以仍然是「時間的函數」，拖進度條也正確。
const PW = 393;
const PH = 852;
const SIM_DT = 0.05;
const SIM_MAX = 520; // 模擬到多長（飛行時鐘單位）
const PATH_VER = 9; // 改了 bfSpec 的性格參數就加 1
const pathCache = new Map<string, Float32Array>();
function flightTable(sp: BfSpec): Float32Array {
  const key = `${sp.id}:${PATH_VER}`;
  let a = pathCache.get(key);
  if (a) return a;
  const i = sp.id;
  const n = Math.ceil(SIM_MAX / SIM_DT);
  a = new Float32Array((n + 1) * 2);
  let x = PW * (0.15 + 0.7 * hh(i, 3));
  let y = PH * (0.1 + 0.8 * hh(i, 4));
  let th = hh(i, 5) * Math.PI * 2;
  const p = sp.ph;
  // 航點：每隻蝴蝶有自己的一串航點，平均分散在整個畫面（不同蝴蝶的航點錯開，所以不會全擠在一塊）。
  // 蝴蝶朝目前的航點慢慢轉過去、飛近了就換下一個，路線是一段一段大弧線。
  const way = (k: number): [number, number] => {
    const fx = frac(k * 0.6180339 + hh(i, 30));
    const fy = frac(k * 0.4142136 + hh(i, 31) + 0.15 * hh(i + k, 32));
    // 約四成的航點在畫面外面：蝴蝶會飛出去、繞一圈再從別的地方飛進來（左右比上下多，不然只會上下飛）
    const r = hh(i * 31 + k, 33);
    if (r < 0.18) {
      const side = hh(i * 31 + k, 34);
      const along = hh(i * 31 + k, 35);
      const out = 110;
      if (side < 0.35) return [-out, PH * (0.05 + 0.9 * along)];
      if (side < 0.7) return [PW + out, PH * (0.05 + 0.9 * along)];
      if (side < 0.85) return [PW * (0.1 + 0.8 * along), -out];
      return [PW * (0.1 + 0.8 * along), PH + out];
    }
    return [PW * (0.1 + 0.8 * fx), PH * (0.08 + 0.84 * fy)];
  };
  let wk = 0;
  let wt = 0;
  const queue: [number, number][] = [];
  let [wx, wy] = way(0);
  a[0] = x / PW;
  a[1] = y / PH;
  for (let k = 1; k <= n; k++) {
    const u = k * SIM_DT;
    // 拍翅節奏：拍的時候往前衝，滑翔時慢下來
    const beat = 0.5 + 0.5 * Math.sin(u * 5.4 * sp.flap + p[0]);
    const speed = sp.speedBase + sp.speedVar * beat * beat + 10 * (0.5 + 0.5 * Math.sin(0.23 * u + p[1]));
    wt += SIM_DT;
    // 飛出畫面外、完全看不見之後：沿著畫面外面繞過去，從另一個地方飛進來（全程連續，沒有瞬間移位）
    const goneL = wx < 0 && x < -62;
    const goneR = wx > PW && x > PW + 62;
    const goneT = wy < 0 && wx >= 0 && wx <= PW && y < -62;
    const goneB = wy > PH && wx >= 0 && wx <= PW && y > PH + 62;
    if (queue.length === 0 && (goneL || goneR || goneT || goneB)) {
      const r1 = hh(i * 31 + wk, 37);
      const r2 = hh(i * 31 + wk, 38);
      const O = 110;
      if (goneL || goneR) {
        const sx = goneL ? -O : PW + O;
        const up = r2 < 0.5; // 往上繞還是往下繞
        const cy = up ? -O : PH + O;
        // 繞過角落 → 沿著上緣或下緣 → 從那邊飛進來
        queue.push([sx, cy], [PW * (goneL ? 0.35 + 0.5 * r1 : 0.65 - 0.5 * r1), cy]);
      } else {
        const sy = goneT ? -O : PH + O;
        const left = r2 < 0.5;
        const cx = left ? -O : PW + O;
        queue.push([cx, sy], [cx, PH * (goneT ? 0.35 + 0.5 * r1 : 0.65 - 0.5 * r1)]);
      }
      // 進來之後的下一個航點一定在畫面裡
      do {
        wk++;
        [wx, wy] = way(wk);
      } while ((wx < 0 || wx > PW || wy < 0 || wy > PH) && wk < 100000);
      queue.push([wx, wy]);
      [wx, wy] = queue.shift() as [number, number];
      wt = 0;
    } else if (Math.hypot(wx - x, wy - y) < sp.reach || wt > 16) {
      wt = 0;
      if (queue.length) {
        [wx, wy] = queue.shift() as [number, number];
      } else {
        wk++;
        [wx, wy] = way(wk);
      }
    }
    const want = Math.atan2(wy - y, wx - x);
    const diff = Math.atan2(Math.sin(want - th), Math.cos(want - th));
    // 轉彎有上限（轉不過去就繞大圈），再加一點點慢慢的左右搖擺
    const wob = Math.sin(sp.wobFreq * u + p[0]) * sp.wobAmp + Math.sin(sp.wobFreq * 2.3 * u + p[1]) * sp.wobAmp * 0.5;
    const turn = clamp(diff * sp.turnGain + wob, -sp.turnMax, sp.turnMax);
    th += turn * SIM_DT;
    x += Math.cos(th) * speed * SIM_DT;
    y += Math.sin(th) * speed * SIM_DT;
    a[k * 2] = x / PW;
    a[k * 2 + 1] = y / PH;
  }
  pathCache.set(key, a);
  return a;
}
function flightPos(sp: BfSpec, tau: number): [number, number] {
  const a = flightTable(sp);
  const f = clamp((tau * sp.sp) / SIM_DT, 0, a.length / 2 - 1.001);
  const k = Math.floor(f);
  const r = f - k;
  // 從畫面一側換到另一側的那一步（在畫面外）不能內插，不然會有一瞬間從畫面中間穿過去
  if (Math.abs(a[k * 2 + 2] - a[k * 2]) > 0.2 || Math.abs(a[k * 2 + 3] - a[k * 2 + 1]) > 0.2) {
    const j = r < 0.5 ? k : k + 1;
    return [a[j * 2], a[j * 2 + 1]];
  }
  return [a[k * 2] + (a[k * 2 + 2] - a[k * 2]) * r, a[k * 2 + 1] + (a[k * 2 + 3] - a[k * 2 + 1]) * r];
}

// ---------------------------------------------------------------- 光斑

const N_PATCH = 7;
function patch(j: number, t: number, W: number, H: number) {
  return {
    x: W * (0.5 + 0.46 * Math.sin(0.037 * t * (1 + j * 0.3) + j * 1.7)),
    y: H * (0.5 + 0.42 * Math.sin(0.029 * t * (1 + j * 0.23) + j * 2.9)),
    r: 90 + 120 * hh(j, 21),
    a: 0.14 + 0.14 * hh(j, 22),
  };
}

type Ctx = CanvasRenderingContext2D;
function drawPatches(cv: HTMLCanvasElement, W: number, H: number, t: number, e: number) {
  const k = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  const pw = Math.round(W * k);
  const ph = Math.round(H * k);
  if (cv.width !== pw || cv.height !== ph) {
    cv.width = pw;
    cv.height = ph;
  }
  const ctx: Ctx | null = cv.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.globalCompositeOperation = "lighter";
  // 斜斜的光束：從左上往右下，慢慢飄
  for (let j = 0; j < 4; j++) {
    const cx = W * (0.15 + 0.3 * j + 0.1 * Math.sin(0.05 * t + j * 2));
    const wd = 46 + 30 * hh(j, 31);
    ctx.save();
    ctx.translate(cx, -40);
    ctx.rotate(-0.38);
    const g = ctx.createLinearGradient(-wd, 0, wd, 0);
    const a = (0.05 + 0.05 * hh(j, 32)) * (0.7 + 0.6 * e);
    g.addColorStop(0, "rgba(255,236,170,0)");
    g.addColorStop(0.5, `rgba(255,236,170,${a})`);
    g.addColorStop(1, "rgba(255,236,170,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-wd, 0, wd * 2, H * 1.4);
    ctx.restore();
  }
  for (let j = 0; j < N_PATCH; j++) {
    const p = patch(j, t, W, H);
    const a = p.a * (0.6 + 0.8 * e);
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
    g.addColorStop(0, `rgba(255,236,170,${a})`);
    g.addColorStop(1, "rgba(255,236,170,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------------------------------------------------------------- 背景：模糊的櫻花樹
// 只畫一次（畫面大小改變才重畫），模糊靠 CSS 的 blur，所以每個瀏覽器都有效

function branch(ctx: Ctx, x: number, y: number, ang: number, len: number, wd: number, d: number, seed: number, tips: [number, number][]) {
  const ex = x + Math.cos(ang) * len;
  const ey = y + Math.sin(ang) * len;
  ctx.strokeStyle = "rgba(88,54,48,0.9)";
  ctx.lineCap = "round";
  ctx.lineWidth = wd;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  if (d <= 0 || len < 14) {
    tips.push([ex, ey]);
    return;
  }
  const n = 2 + (hh(seed, 41) > 0.55 ? 1 : 0);
  for (let k = 0; k < n; k++) {
    const turn = (k - (n - 1) / 2) * (0.55 + 0.35 * hh(seed + k, 42)) + (hh(seed, 43) - 0.5) * 0.3;
    branch(ctx, ex, ey, ang + turn, len * (0.68 + 0.12 * hh(seed + k, 44)), wd * 0.68, d - 1, seed * 3 + k + 1, tips);
  }
}

// 一棵完整的櫻花樹：棕色樹幹、往上分枝，上面一大團圓圓的粉色花冠（枝條從花縫裡透出來）。
// 只畫一次，模糊靠 CSS 的 blur。想調：樹的位置 TREE_X、花冠大小 CROWN、花的濃度 BLOOM_N。
const TREE_X = 0.46; // 樹幹在畫面的水平位置（0~1）
const CROWN = 1; // 花冠大小倍率
const BLOOM_N = 1; // 花的數量倍率
const TONES = [
  [255, 224, 234], // 最淡
  [255, 205, 221],
  [255, 186, 208],
  [247, 160, 190], // 較深（花冠下方、內側）
  [255, 240, 246], // 亮點
];
export function drawTrees(cv: HTMLCanvasElement, W: number, H: number) {
  const key = `${Math.round(W)}x${Math.round(H)}`;
  if (cv.dataset.k === key) return;
  cv.dataset.k = key;
  cv.width = Math.round(W);
  cv.height = Math.round(H);
  const ctx: Ctx | null = cv.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, W, H);
  const bx = W * TREE_X;
  const by = H * 1.03;
  const fork = H * 0.82; // 樹幹分叉的高度
  const cy = H * 0.6; // 花冠中心
  const rx = W * 0.56 * CROWN;
  const ry = H * 0.165 * CROWN;
  const wood = "rgba(88,54,48,0.9)";

  const bloom = (x: number, y: number, r: number, a: number, t: number[]) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${t[0]},${t[1]},${t[2]},${a})`);
    g.addColorStop(0.6, `rgba(${t[0]},${t[1]},${t[2]},${a * 0.6})`);
    g.addColorStop(1, `rgba(${t[0]},${t[1]},${t[2]},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  // 在花冠（橢圓）裡撒花；hole = 下方中間留一些空隙讓樹枝透出來
  const scatter = (n: number, seed: number, rMin: number, rMax: number, aMin: number, aMax: number, hole: number) => {
    for (let j = 0; j < n; j++) {
      const ang = hh(seed + j, 71) * Math.PI * 2;
      // 花冠邊緣不是正橢圓：邊緣高高低低、有點不規則
      const edge = 0.9 + 0.1 * Math.sin(ang * 3 + 1) + 0.06 * Math.sin(ang * 5 + 2) + 0.04 * Math.sin(ang * 8);
      const rad = Math.sqrt(hh(seed + j, 72)) * edge;
      const x = bx + Math.cos(ang) * rad * rx + (hh(seed + j, 73) - 0.5) * 20;
      const y = cy + Math.sin(ang) * rad * ry + (hh(seed + j, 74) - 0.5) * 20;
      // 下方中間留空
      const lowMid = Math.max(0, (y - cy) / ry) * Math.max(0, 1 - Math.abs(x - bx) / (rx * 0.6));
      if (lowMid > 0.25 && hh(seed + j, 75) < hole * lowMid) continue;
      // 上面淡、下面和內側深
      const shade = clamp(0.5 + 0.55 * ((y - cy) / ry) * 0.6 + 0.25 * (hh(seed + j, 76) - 0.5) - 0.25 * (1 - rad), 0, 1);
      const t = hh(seed + j, 77) < 0.12 ? TONES[4] : TONES[Math.min(3, Math.floor(shade * 4))];
      bloom(x, y, rMin + (rMax - rMin) * hh(seed + j, 78), aMin + (aMax - aMin) * hh(seed + j, 79), t);
    }
  };

  // 1) 後層的花（比較淡，墊底）
  scatter(Math.round(300 * BLOOM_N), 100, 14, 26, 0.3, 0.5, 0);
  // 2) 樹幹：底下粗、往上稍微彎、變細，到分叉處
  ctx.lineCap = "round";
  ctx.strokeStyle = wood;
  const trunk = (w0: number, w1: number, x0: number, y0: number, x1: number, y1: number, cx1: number, cy1: number) => {
    const steps = 24;
    for (let q = 0; q < steps; q++) {
      const u0 = q / steps;
      const u1 = (q + 1) / steps;
      const pt = (u: number) => [(1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * cx1 + u * u * x1, (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * cy1 + u * u * y1];
      const a0 = pt(u0);
      const a1 = pt(u1);
      ctx.lineWidth = w0 + (w1 - w0) * u1;
      ctx.beginPath();
      ctx.moveTo(a0[0], a0[1]);
      ctx.lineTo(a1[0], a1[1]);
      ctx.stroke();
    }
  };
  trunk(44, 22, bx, by, bx + W * 0.015, fork, bx - W * 0.04, (by + fork) / 2);
  // 3) 分枝：從分叉處往上、往兩側伸進花冠
  const tips: [number, number][] = [];
  const fx = bx + W * 0.015;
  const mains = [-2.3, -1.95, -1.65, -1.35, -1.0, -2.55, -0.75];
  mains.forEach((ang, m) => branch(ctx, fx, fork, ang, H * (0.12 + 0.04 * hh(m, 81)), 16, 4, 11 + m * 7, tips));
  // 4) 前層的花：密一些，下方中間留縫讓枝條透出來
  scatter(Math.round(700 * BLOOM_N), 400, 9, 20, 0.45, 0.75, 0.95);
  // 5) 枝條末端再補一點花
  tips.forEach(([x, y], i) => {
    if (hh(i, 82) < 0.5) bloom(x + (hh(i, 83) - 0.5) * 20, y + (hh(i, 84) - 0.5) * 20, 14 + 12 * hh(i, 85), 0.6, TONES[Math.floor(hh(i, 86) * 3)]);
  });
}

// ---------------------------------------------------------------- 更新畫面

const angDiff = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// colors：每隻的主色（發光用）。nodes：每隻蝴蝶的外層 div，裡面要有 .b2-wings（兩片翅膀）。
export function bfUpdate(
  root: HTMLElement,
  np: HTMLElement,
  nodes: (HTMLElement | null)[],
  colors: string[],
  light: HTMLCanvasElement,
  tree: HTMLCanvasElement | null,
  t: number,
  c: ButterflyCue,
) {
  const W = root.offsetWidth;
  const H = root.offsetHeight;
  if (!W || !H) return;
  const er = root.getBoundingClientRect();
  const sx = er.width / W;
  const cvEl = np.querySelector<HTMLElement>(".am-np-cover");
  const cov = cvEl
    ? (() => {
        const r = cvEl.getBoundingClientRect();
        return { l: (r.left - er.left) / sx, t: (r.top - er.top) / sx, w: r.width / sx, h: r.height / sx };
      })()
    : { l: W * 0.1, t: 90, w: W * 0.8, h: W * 0.8 };

  const e = bfEnergy(t, c);
  const tau = bfTau(t, c);
  // 櫻花樹已拿掉（想要回來：把下一行開頭的 // 拿掉，並把 amEffects.css 的 .b2-tree 的 display:none 刪掉）
  // if (tree) drawTrees(tree, W, H);
  drawPatches(light, W, H, t, e);
  const patches = Array.from({ length: N_PATCH }, (_, j) => patch(j, t, W, H));

  // 數量：安靜時約 3~4 隻，最激烈時全部；尾聲陸續飛走
  const outro = 1;
  const dens = (0.22 + 0.78 * e) * outro;
  const scale = W / 393;
  const T_IN = 11; // 飛向封面花幾秒（一路在飛）
  const T_OUT = 11; // 離開封面飛回原本路線花幾秒
  // 結尾：13 隻陸續飛到封面四周停下來，一直停到歌結束。[u, v] 是封面的相對位置（0~1），超出一點點就是在封面外緣
  const lands: [number, number, number, number, number][] = c.lands.filter((L) => L[0] + L[1] < c.end);
  for (let i = 0; i < BF_COUNT; i++) {
    const [u, v] = FINAL_SPOTS[i % FINAL_SPOTS.length];
    lands.push([c.end - 1 + i * 0.5, 100000, i, u, v]);
  }

  nodes.forEach((el, i) => {
    if (!el) return;
    const sp = bfSpec(i);
    const ti = tau * sp.sp;
    // 某個時間點的位置：平常照飛行路線。要停在封面時，不是「滑過去」，而是從目前飛行的方向順著轉彎，
    // 一邊拍翅一邊繞一個弧、從封面上方慢慢降落；離開時先往上飛起來，再順著弧線接回自己的飛行路線。
    const flyAt = (tt: number): [number, number] => {
      const [fx, fy] = flightPos(sp, bfTau(tt, c));
      return [fx * W, fy * H];
    };
    const velAt = (tt: number): [number, number] => {
      const a = flyAt(tt - 0.2);
      const b = flyAt(tt + 0.2);
      return [(b[0] - a[0]) / 0.4, (b[1] - a[1]) / 0.4];
    };
    const bez = (p0: number[], p1: number[], p2: number[], p3: number[], s: number): [number, number] => {
      const k = 1 - s;
      const w0 = k * k * k;
      const w1 = 3 * k * k * s;
      const w2 = 3 * k * s * s;
      const w3 = s * s * s;
      return [w0 * p0[0] + w1 * p1[0] + w2 * p2[0] + w3 * p3[0], w0 * p0[1] + w1 * p1[1] + w2 * p2[1] + w3 * p3[1]];
    };
    // 蝴蝶不會直線飛：在弧線上再加左右來回的大幅擺盪（兩端收掉，所以接得回原本的飛行）
    const meander = (q: [number, number], from: number[], to: number[], s: number, ph: number): [number, number] => {
      const dx = to[0] - from[0];
      const dy = to[1] - from[1];
      const len = Math.hypot(dx, dy) || 1;
      const amp = clamp(len * 0.16, 28, 85) * scale;
      const o = Math.sin(Math.PI * s) * Math.sin(Math.PI * (2.4 + 1.2 * hh(i, 20)) * s + ph) * amp;
      return [q[0] - (dy / len) * o, q[1] + (dx / len) * o];
    };
    const inside = (p: [number, number]) => p[0] >= -10 && p[0] <= W + 10 && p[1] >= -10 && p[1] <= H + 10;
    const posAt = (tt: number) => {
      let [x, y] = flyAt(tt);
      let w = 0; // 看得見的程度（本來沒出現的蝴蝶要淡入）
      let la = 0; // 停好的程度（拍翅變慢、身體轉正）
      for (const L of lands) {
        if (L[2] !== i) continue;
        let t0 = L[0] - T_IN;
        const t1 = L[0] + L[1];
        let t2 = t1 + T_OUT;
        if (tt < t0 - 1 || tt > t2 + 1) continue;
        // 起點在畫面外：往後找第一個在畫面內的時刻當起點（不要從畫面外「飄」進來）
        if (!inside(flyAt(t0))) {
          for (let dt = 0.5; dt < T_IN - 2; dt += 0.5) {
            if (inside(flyAt(t0 + dt))) {
              t0 += dt;
              break;
            }
          }
        }
        // 終點在畫面外：往前找第一個在畫面內的時刻當終點（離開時不要「飄」出去）
        if (t2 < 1e5 && !inside(flyAt(t2))) {
          for (let dt = 0.5; dt < T_OUT - 2; dt += 0.5) {
            if (inside(flyAt(t2 - dt))) {
              t2 -= dt;
              break;
            }
          }
        }
        if (tt < t0 || tt > t2) continue;
        const tx = cov.l + cov.w * L[3];
        const ty = cov.t + cov.h * L[4] - sp.size * scale * 0.3;
        const up = 56 * scale;
        let q: [number, number];
        if (tt < L[0]) {
          const s = (tt - t0) / (L[0] - t0);
          const p0 = flyAt(t0);
          const v = velAt(t0);
          const e = s + s * s - s * s * s; // 起步速度接得上飛行，越靠近越慢，到了剛好停
          q = bez(p0, [p0[0] + v[0] * 1.3, p0[1] + v[1] * 1.3], [tx, ty - up], [tx, ty], e);
          q = meander(q, p0, [tx, ty], s, hh(i, 21) * 6.28 + L[0]);
          // 降落前最後一小段：在封面上方輕輕上下飄一下才落下
          const f = ss((s - 0.8) / 0.2);
          q[0] += Math.sin(tt * 5 + i) * 5 * scale * f * (1 - s) * 5;
          w = ss((tt - t0) / 1.5);
          la = ss((tt - (L[0] - 1.5)) / 1.5);
        } else if (tt <= t1) {
          q = [tx, ty];
          w = 1;
          la = 1;
        } else {
          const s = (tt - t1) / (t2 - t1);
          const p3 = flyAt(t2);
          const v = velAt(t2);
          const r = 1 - s;
          const e = 1 - (r + r * r - r * r * r); // 起飛先慢，最後速度接得上飛行
          q = bez([tx, ty], [tx, ty - up * 1.1], [p3[0] - v[0] * 1.3, p3[1] - v[1] * 1.3], p3, e);
          q = meander(q, [tx, ty], p3, s, hh(i, 22) * 6.28 + L[0]);
          w = 1 - ss((tt - (t2 - 2)) / 2);
          la = 1 - ss((tt - t1) / 1.2);
        }
        if (w > 0 || la > 0) {
          x = q[0];
          y = q[1];
        }
        return { x, y, w, la };
      }
      return { x, y, w, la };
    };
    const p0 = posAt(t);
    // 朝向用「前後一小段時間」的移動方向，比較平順，不會因為瞬間的快慢而抖動
    const pF = posAt(t + 0.45);
    const pB = posAt(t - 0.25);
    const px = p0.x;
    const py = p0.y;
    const perched = p0.la;
    // 身體朝向實際移動的方向（飛向封面的時候才不會橫著飄）；停下來時慢慢轉正
    const moved = Math.hypot(pF.x - pB.x, pF.y - pB.y);
    const heading = moved > 0.5 ? Math.atan2(pF.y - pB.y, pF.x - pB.x) : -Math.PI / 2;
    let face = heading + Math.PI / 2 + Math.sin(ti * 1.7 + i) * 0.1 * (1 - perched);
    const calm = ss((perched - 0.6) / 0.4);
    face += angDiff(face, Math.sin(t * 0.7 + i) * 0.08) * calm;

    // 拍翅：飛行時跟著音樂變快；停著時慢慢開合
    // 拍幾下、滑翔一下（像真的蝴蝶）：連拍 3 下，翅膀張開滑一小段，再拍
    const cyc = frac(ti * 0.42 * sp.flap + hh(i, 9));
    const flapping = cyc < 0.58;
    let flyOpen: number;
    let bob: number; // 拍翅時身體一上一下，滑翔時慢慢下沉
    if (flapping) {
      const ph = (cyc / 0.58) * Math.PI * 2 * 3;
      flyOpen = 0.62 + 0.38 * (0.5 + 0.5 * Math.cos(ph)); // 最窄也有 62% 寬，不會縮成一條
      bob = -Math.sin(ph) * 2;
    } else {
      const g = (cyc - 0.58) / 0.42;
      flyOpen = 0.9 + 0.08 * Math.sin(g * 6);
      bob = Math.sin(g * Math.PI) * 3;
    }
    bob *= scale * (1 - perched);
    const restOpen = 0.68 + 0.32 * (0.5 + 0.5 * Math.sin(t * 0.9 + i * 2));
    const landed = ss((perched - 0.9) / 0.1); // 真的停好了才慢慢開合；飛過去的路上一直在拍翅
    const open = flyOpen + (restOpen - flyOpen) * landed;

    // 可見程度
    const vis = Math.max(ss((dens - sp.rank) * 8), p0.w);
    const alpha = vis * [0.5, 1, 1][sp.depth];
    if (alpha < 0.02) {
      el.style.display = "none";
      return;
    }
    el.style.display = "block";

    // 光斑：飛過光的時候被照亮
    let lit = 0;
    for (const p of patches) {
      const d2 = (px - p.x) * (px - p.x) + (py - p.y) * (py - p.y);
      lit = Math.max(lit, Math.exp(-d2 / (2 * Math.pow(p.r * 0.6, 2))) * (p.a / 0.28));
    }

    const size = sp.size * scale;
    const col = colors[i];
    const blur = sp.depth === 0 ? "blur(1.2px) " : "";
    el.style.width = `${size}px`;
    el.style.height = `${size * 0.8}px`;
    el.style.opacity = alpha.toFixed(3);
    el.style.left = `${px.toFixed(1)}px`;
    el.style.top = `${(py + bob).toFixed(1)}px`;
    el.style.transform = `translate(-50%, -50%) rotate(${face.toFixed(3)}rad)`;
    // 不發光：只有一點很淡的陰影讓翅膀跟背景分開；飛過光斑時稍微變亮
    el.style.color = col;
    el.style.filter = `${blur}drop-shadow(0 0 5px currentColor) drop-shadow(0 2px 3px rgba(0,0,0,0.3)) brightness(${(1 + 0.3 * lit).toFixed(2)})`;
    // 翅膀往身體收合：左右收窄，同時上下微微縮一點，看起來有立體感；身體不動
    const wings = el.querySelector<SVGElement>(".b2-wings");
    if (wings) wings.style.transformOrigin = "0 0";
    if (wings) wings.setAttribute("transform", `translate(50 40) scale(${open.toFixed(3)} ${(0.9 + 0.1 * open).toFixed(3)}) translate(-50 -40)`);
  });
}