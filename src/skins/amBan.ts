// ======================================================================
// BAN 特效：根據「播放時間」算出畫面該長什麼樣子（全部是時間的函數，拖進度條也正確）
// 時間點放在 ban.cue.json，覺得位置不準就改那個檔
// ======================================================================

export type BanCue = {
  beat: [number, number]; // [一拍幾秒, 第一拍的位置]
  hits: number[]; // 舞蹈的「重擊」：閃白＋封面猛放大
  loud: [number, number][]; // 很大聲的段落：每小節（4 拍）輕輕閃一下
  red: [number, number]; // 配色換成深紅的區間（對應 MV 的第二套服裝）
  climax: number; // 高潮：膠帶被扯斷飛走、問號全部散掉
  quiet: number; // 前奏（比較安靜）的結束時間；這之前沒有膠帶和問號
  outro: [number, number]; // 尾奏：慢慢暗下去
  ended: number; // 音樂結束：禁止符號蓋回封面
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
};

const ss = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};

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
  return { top, bottom, red, hit, bar, tapeIn, tapeFly, qm, scat, outro, ended };
}