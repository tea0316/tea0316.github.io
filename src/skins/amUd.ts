// ======================================================================
// UDAGAWA GENERATION：馬戲團舞台 × 澀谷拍貼
// 根據「播放時間」算出每個畫面的樣子（全部是時間的函數，拖進度條也正確）
// 時間點放在 udagawa.cue.json，覺得位置不準就改那個檔
// ======================================================================

export type UdCue = {
  beat: [number, number]; // [一拍幾秒, 第一拍的位置]
  open: number; // 布幕拉開、聚光燈「咚」打在封面上
  sign: number; // 燈泡招牌（歌名）亮起
  flip: number; // 畫面翻成鮮豔漸層、封面被貼上貼紙
  salvos: number[]; // 彩帶禮炮
  cannon: number; // 「れなぁ砲」：大砲射出愛心
  soft: [number, number]; // 粉紅柔和段落（配色換成粉紅）
  close: number; // 放完：布幕開始拉上
  off: number; // 燈泡招牌閃兩下熄滅的時間
};

export const DEFAULT_UD_CUE: UdCue = {
  beat: [0.418, 0.1],
  open: 8.0,
  sign: 9.0,
  flip: 16.0,
  salvos: [16.0, 64.2, 100.9, 128.4, 144.0, 186.3, 212.9],
  cannon: 109.6,
  soft: [149, 181.7],
  close: 228.2,
  off: 232.0,
};

const ss = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};
// 彈出時稍微衝過頭再縮回來
const back = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  const c = 2.2;
  return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2);
};

type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const rgb = (c: RGB) => `rgb(${c.map((v) => Math.round(v)).join(",")})`;

// 馬戲團配色：藍 → 洋紅 → 紅 → 紫，每 12 秒換一組
const PAL: [string, string][] = [
  ["#101a4a", "#2748b8"],
  ["#3a0f4f", "#c0309a"],
  ["#4a0b14", "#d63a3a"],
  ["#241050", "#7a3ad0"],
];
const NIGHT: [string, string] = ["#0b0b18", "#161230"];
const SOFT: [string, string] = ["#5a2250", "#d0608e"];

export type UdState = {
  top: string;
  bottom: string;
  curtain: number; // 1 = 完全拉上，0 = 完全打開
  spot: number; // 聚光燈
  thud: number; // 聚光燈「咚」那一下的衝擊
  sign: number; // 燈泡招牌亮度（含閃爍）
  bounce: number; // 封面跟著拍子彈的程度
  stickers: number[]; // 4 張貼紙彈出的程度（可能超過 1 一點點）
  marquee: number; // 跑馬燈
  ring: number; // 封面四周的燈泡
};

export function udAt(t: number, c: UdCue): UdState {
  const closeK = t >= c.close ? ss((t - c.close) / 2.2) : 0;
  // 放完：布幕拉上，停一下，再拉開（不然沒辦法操作）
  const reopen = ss((t - c.close - 6.5) / 1.5);
  const curtain = t < c.close ? 1 - ss((t - c.open) / 1.5) : closeK * (1 - reopen);

  const thudT = t - (c.open + 0.15);
  const thud = thudT >= 0 && thudT < 1 ? Math.exp(-thudT / 0.2) : 0;
  const spot = ss((t - c.open - 0.1) / 0.2) * (1 - closeK);

  // 招牌：亮起前閃幾下；結束時閃兩下再熄滅
  let sign = 0;
  if (t >= c.sign) {
    const a = t - c.sign;
    sign = a < 0.9 ? (Math.floor(a * 10) % 2 === 0 ? 0.35 : 1) : 1;
  }
  if (t >= c.off - 1.2) {
    const a = t - (c.off - 1.2);
    sign = a < 1.2 ? (Math.floor(a / 0.3) % 2 === 0 ? 1 : 0.1) : 0;
  }

  const [per, ph] = c.beat;
  const since = (((t - ph) % per) + per) % per;
  const live = ss((t - c.open) / 1) * (1 - closeK);
  const strong = t >= c.flip ? 1 : 0.45;
  let boom = 0;
  for (const s of c.salvos) if (t >= s && t - s < 0.6) boom = Math.max(boom, Math.exp(-(t - s) / 0.18));
  const bounce = live * (strong * Math.exp(-since / 0.11) * 0.035 + boom * 0.06);

  const stickers = [0, 1, 2, 3].map((i) => (t >= c.flip ? back((t - c.flip - i * 0.42) / 0.3) : 0));

  // 配色
  let top: RGB = hex(NIGHT[0]);
  let bot: RGB = hex(NIGHT[1]);
  if (t >= c.flip - 0.3) {
    const kk = ss((t - c.flip + 0.3) / 0.5);
    const i = Math.floor((t - c.flip) / 12);
    const f = ss(((t - c.flip) % 12) / 12 > 0.75 ? (((t - c.flip) % 12) / 12 - 0.75) / 0.25 : 0);
    const a = PAL[((i % 4) + 4) % 4];
    const b = PAL[(((i + 1) % 4) + 4) % 4];
    let ct = mix(hex(a[0]), hex(b[0]), f);
    let cb = mix(hex(a[1]), hex(b[1]), f);
    const soft = ss((t - c.soft[0]) / 1.5) * (1 - ss((t - c.soft[1]) / 0.5));
    ct = mix(ct, hex(SOFT[0]), soft);
    cb = mix(cb, hex(SOFT[1]), soft);
    top = mix(top, ct, kk);
    bot = mix(bot, cb, kk);
  }
  const marquee = ss((t - c.flip) / 1) * (1 - closeK);
  const ring = live * (t >= c.flip ? 1 : 0.5);
  return { top: rgb(top), bottom: rgb(bot), curtain, spot, thud, sign, bounce, stickers, marquee, ring };
}