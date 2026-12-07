// ======================================================================
// BAN 特效：根據「播放時間」算出畫面該長什麼樣子（全部是時間的函數，拖進度條也正確）
// 時間點放在 ban.cue.json，覺得位置不準就改那個檔
//
// 畫面由這幾個元素組成：
//   審查黑條 ：歌名、歌手名、封面都被黑條蓋住，隨歌一條條被撕掉，高潮時剩下的全部飛走
//   禁止蓋章 ：重擊的時間點，紅色「禁止」印章一個個蓋在封面上，越蓋越多、越歪
//   封鎖炸開 ：高潮前封面被兩條膠帶貼成 X，高潮瞬間炸開
// ======================================================================

export type BanCue = {
  beat: [number, number]; // [一拍幾秒, 第一拍的位置]
  hits: number[]; // 舞蹈的「重擊」：閃白＋封面猛放大＋蓋一個印章
  loud: [number, number][]; // 很大聲的段落：每小節（4 拍）輕輕閃一下
  red: [number, number]; // 配色換成深紅的區間（對應 MV 的第二套服裝）
  climax: number; // 高潮：膠帶被扯斷飛走、問號全部散掉、剩下的黑條與印章全部炸開
  quiet: number; // 前奏（比較安靜）的結束時間；這之前沒有膠帶和問號
  outro: [number, number]; // 尾奏：慢慢暗下去
  ended: number; // 音樂結束：禁止符號蓋回封面，歌名又被黑條蓋住
  bars?: number[]; // 封面 5 條黑條被撕掉的時間（秒）
  titleBar?: number; // 歌名黑條被撕掉的時間
  artistBar?: number; // 歌手黑條被撕掉的時間
  xtape?: [number, number]; // 封面兩條 X 膠帶「啪」地貼上的時間
  xburst?: number; // X 膠帶炸開的時間（沒填就跟高潮同一刻）
};

export const DEFAULT_BAN_CUE: BanCue = {
  beat: [0.4646, 0.18],
  hits: [
    20.53, 26.08, 38.59, 42.7, 46.39, 48.69, 50.09, 53.78, 62.55, 67.18, 71.33, 71.8, 72.26, 72.72, 76.42,
    114.92, 116.56, 118.86, 120.26, 122.55, 123.95, 124.41, 128.1, 166.86, 179.77, 196.84, 222.7,
  ],
  loud: [
    [84, 114],
    [134, 174],
    [184, 220],
  ],
  red: [114.9, 179.77],
  climax: 179.77,
  quiet: 18,
  outro: [220, 234],
  ended: 235,
  bars: [],
  titleBar: 128,
  artistBar: 129,
  xtape: [166.86, 174.0],
  xburst: 189,
};

const ss = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};
const frac = (x: number) => x - Math.floor(x);

// 最後一個 <= t 的元素
function lastBefore(arr: number[], t: number): number {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (arr[m] <= t) lo = m + 1;
    else hi = m;
  }
  return lo > 0 ? arr[lo - 1] : -1e9;
}

type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const rgb = (c: RGB) => `rgb(${c.map((v) => Math.round(v)).join(",")})`;

export type BanState = {
  top: string;
  bottom: string;
  red: number; // 0 黑白 ~ 1 深紅
  hit: number; // 重擊的衝擊（會很快消退）
  bar: number; // 每小節的輕閃
  tapeIn: number; // 膠帶滑進來的程度
  tapeFly: number; // 膠帶被扯斷飛走的程度（0 = 還在）
  qm: number; // 問號的濃度
  scat: number; // 問號炸開的程度
  outro: number;
  ended: number; // 禁止符號蓋回封面
  // ---- 新增 ----
  coverBars: number[]; // 封面 5 條黑條：0 = 蓋著，1 = 已撕走
  title: number; // 歌名黑條：0 = 蓋著，1 = 已撕走
  artist: number; // 歌手黑條
  xt: [number, number]; // 兩條 X 膠帶貼上的程度（0 = 還沒貼，1 = 貼好）
  xtFly: number; // X 膠帶炸開飛走的程度
  boom: number; // 高潮瞬間的衝擊（很快消退）
};

export function banAt(t: number, c: BanCue): BanState {
  const red = ss((t - c.red[0]) / 1.2) * (1 - ss((t - c.red[1]) / 0.4));
  const top = rgb(mix(hex("#0b0b0f"), hex("#2e0609"), red));
  const bottom = rgb(mix(hex("#17171d"), hex("#52090f"), red));

  const hitT = lastBefore(c.hits, t);
  const hit = t - hitT < 0.4 ? Math.exp(-(t - hitT) / 0.11) : 0;

  let bar = 0;
  if (c.loud.some(([a, b]) => t >= a && t < b)) {
    const [per, ph] = c.beat;
    const bp = per * 4;
    const since = (((t - ph) % bp) + bp) % bp;
    bar = Math.exp(-since / 0.18);
  }

  const tapeIn = ss((t - c.quiet) / 3);
  const tapeFly = t >= c.climax ? ss((t - c.climax) / 0.9) : 0;

  let qm = ss((t - c.quiet - 2) / 6) * (1 - ss((t - c.outro[0]) / (c.outro[1] - c.outro[0])));
  let scat = 0;
  if (t >= c.climax) {
    scat = t < c.climax + 3 ? ss((t - c.climax) / 0.7) : 0;
    qm *= ss((t - c.climax - 8) / 10) * 0.6;
  }
  const outro = ss((t - c.outro[0]) / (c.outro[1] - c.outro[0]));
  const ended = ss((t - c.ended) / 1.2);

  // 審查黑條：到了時間就被撕走；高潮時還蓋著的全部一起飛走；音樂結束時歌名又被蓋回去
  const burst = ss((t - c.climax) / 0.5);
  const peel = (at: number | undefined) => Math.max(at == null ? 0 : ss((t - at) / 0.45), burst);
  const bars = c.bars ?? DEFAULT_BAN_CUE.bars!;
  const coverBars = bars.map((a) => peel(a));
  const back = ss((t - c.ended) / 0.5);
  const title = peel(c.titleBar ?? DEFAULT_BAN_CUE.titleBar) * (1 - back);
  const artist = peel(c.artistBar ?? DEFAULT_BAN_CUE.artistBar) * (1 - back);

  // X 膠帶：兩條先後「啪」地貼上封面，高潮瞬間炸開
  const xs = c.xtape ?? DEFAULT_BAN_CUE.xtape!;
  const xt: [number, number] = [ss((t - xs[0]) / 0.14), ss((t - xs[1]) / 0.14)];
  const xb = c.xburst ?? c.climax;
  const xtFly = t >= xb ? ss((t - xb) / 0.7) : 0;
  const boom = t >= xb ? Math.exp(-(t - xb) / 0.35) : 0;

  return {
    top,
    bottom,
    red,
    hit,
    bar,
    tapeIn,
    tapeFly,
    qm,
    scat,
    outro,
    ended,
    coverBars,
    title,
    artist,
    xt,
    xtFly,
    boom,
  };
}

// ---------------------------------------------------------------- 印章

export const STAMP_LIFE = 9; // 印章停留幾秒

export function stampCount(c: BanCue): number {
  return c.hits.length;
}

// 第 i 個印章：蓋下去的瞬間（t = 重擊時間）、位置（封面內 0~1）、大小、傾斜
export function stampSpec(i: number) {
  return {
    x: 0.16 + 0.68 * frac(i * 0.618 + 0.13),
    y: 0.14 + 0.7 * frac(i * 0.382 + 0.37),
    size: 64 + ((i * 7) % 36) + i * 0.9,
    rot: (i % 2 ? 1 : -1) * (3 + i * 1.1),
    kind: i % 2, // 0 = 圓框「禁止」，1 = 禁止符號
  };
}

export function stampState(t: number, c: BanCue, i: number): { o: number; sc: number } {
  const at = c.hits[i];
  if (at == null || at >= c.climax) return { o: 0, sc: 1 }; // 高潮之後不再蓋章
  const age = t - at;
  if (age < 0 || age > STAMP_LIFE) return { o: 0, sc: 1 };
  let o = 0.88 * ss(age / 0.04) * (1 - ss((age - (STAMP_LIFE - 2)) / 2));
  let sc = 1 + 0.9 * Math.exp(-age / 0.07);
  const burst = ss((t - c.climax) / 0.5);
  o *= 1 - burst;
  sc *= 1 + 0.7 * burst;
  return { o, sc };
}

// ---------------------------------------------------------------- 更新畫面

// 把這一刻的畫面寫進 DOM：黑條、印章、X 膠帶。
// root = .bn 元素，np = 播放頁 .am-np。位置都是量出來的，所以封面放大、縮放顯示都會跟著對。
export function bnUpdate(root: HTMLElement, np: HTMLElement, t: number, c: BanCue, s: BanState) {
  const er = root.getBoundingClientRect();
  const sx = er.width / (root.offsetWidth || 1);
  const rect = (r: DOMRect) => ({
    l: (r.left - er.left) / sx,
    t: (r.top - er.top) / sx,
    w: r.width / sx,
    h: r.height / sx,
  });
  const q = <T extends Element>(sel: string) => Array.from(root.querySelectorAll<T>(sel));

  const cv = np.querySelector<HTMLElement>(".am-np-cover");
  const cov = cv ? rect(cv.getBoundingClientRect()) : null;

  // ---- 封面黑條 ----
  const cb = q<HTMLElement>(".bn-cb");
  if (cov) {
    const ys = [0.03, 0.23, 0.44, 0.64, 0.83];
    const ws = [1, 0.86, 1, 0.72, 1];
    const xs = [0, 0.14, 0, 0.28, 0];
    cb.forEach((el, i) => {
      const k = s.coverBars[i] ?? 1;
      el.style.display = k >= 0.999 ? "none" : "block";
      const dir = i % 2 ? 1 : -1;
      el.style.left = `${(cov.l + cov.w * xs[i]).toFixed(1)}px`;
      el.style.top = `${(cov.t + cov.h * ys[i]).toFixed(1)}px`;
      el.style.width = `${(cov.w * ws[i]).toFixed(1)}px`;
      el.style.height = `${(cov.h * 0.15).toFixed(1)}px`;
      el.style.transform = `translateX(${(dir * k * (cov.w + 60)).toFixed(1)}px) rotate(${(dir * k * 7).toFixed(2)}deg)`;
    });
  }

  // ---- 歌名、歌手黑條 ----
  const textRect = (sel: string) => {
    const el = np.querySelector<HTMLElement>(sel);
    if (!el || !el.textContent) return null;
    const rg = document.createRange();
    rg.selectNodeContents(el);
    const r = rg.getBoundingClientRect();
    return r.width ? rect(r) : null;
  };
  const fit = (el: HTMLElement | undefined, r: ReturnType<typeof textRect>, k: number, dir: number) => {
    if (!el) return;
    if (!r || k >= 0.999) {
      el.style.display = "none";
      return;
    }
    el.style.display = "block";
    el.style.left = `${(r.l - 3).toFixed(1)}px`;
    el.style.top = `${(r.t - 1).toFixed(1)}px`;
    el.style.width = `${(r.w + 6).toFixed(1)}px`;
    el.style.height = `${(r.h + 2).toFixed(1)}px`;
    el.style.transform = `translateX(${(dir * k * (r.w + 90)).toFixed(1)}px) rotate(${(dir * k * 5).toFixed(2)}deg)`;
  };
  fit(q<HTMLElement>(".bn-tb")[0], textRect(".am-np-info strong"), s.title, 1);
  fit(q<HTMLElement>(".bn-ab")[0], textRect(".am-np-info span"), s.artist, -1);

  // ---- 印章 ----
  const stamps = q<HTMLElement>(".bn-st");
  if (cov) {
    stamps.forEach((el, i) => {
      const st = stampState(t, c, i);
      const was = (el as HTMLElement & { _o?: number })._o ?? -1;
      if (st.o <= 0.001) {
        if (was !== 0) {
          el.style.opacity = "0";
          (el as HTMLElement & { _o?: number })._o = 0;
        }
        return;
      }
      (el as HTMLElement & { _o?: number })._o = st.o;
      const sp = stampSpec(i);
      el.style.opacity = st.o.toFixed(3);
      el.style.width = el.style.height = `${sp.size.toFixed(1)}px`;
      el.style.left = `${(cov.l + cov.w * sp.x).toFixed(1)}px`;
      el.style.top = `${(cov.t + cov.h * sp.y).toFixed(1)}px`;
      el.style.transform = `translate(-50%, -50%) rotate(${sp.rot.toFixed(1)}deg) scale(${st.sc.toFixed(3)})`;
    });
  }

  // ---- X 膠帶 ----
  if (cov) {
    const len = Math.hypot(cov.w, cov.h) * 1.18;
    const th = 30;
    const ang = (Math.atan2(cov.h, cov.w) * 180) / Math.PI;
    q<HTMLElement>(".bn-xa, .bn-xb").forEach((el, i) => {
      const k = s.xt[i];
      const fly = s.xtFly;
      const dir = i === 0 ? 1 : -1;
      const gone = k <= 0.001 || fly >= 0.999;
      el.style.display = gone ? "none" : "block";
      if (gone) return;
      el.style.width = `${len.toFixed(1)}px`;
      el.style.height = `${th}px`;
      el.style.left = `${(cov.l + cov.w / 2 - len / 2).toFixed(1)}px`;
      el.style.top = `${(cov.t + cov.h / 2 - th / 2).toFixed(1)}px`;
      const slide = (1 - k) * len * 0.8 * dir; // 貼上前從外面滑進來
      const away = fly * len * 1.1 * dir; // 炸開時沿著自己的方向飛走
      const rot = (i === 0 ? ang : -ang) + fly * dir * 22;
      el.style.transform = `rotate(${rot.toFixed(2)}deg) translateX(${(slide + away).toFixed(1)}px)`;
      el.style.opacity = (k * (1 - fly)).toFixed(3);
    });
  }
}