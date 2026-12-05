// ======================================================================
// 「明天」（tomorrow）特效的計算：給一個播放時間，算出天空顏色、時鐘、章節
// 全部由時間算出來，所以拖動進度條畫面也會跟著對。不含 React，只是純數學。
// ======================================================================

// 資料檔（tomorrow.cue.json）的格式
export type DawnCue = {
  midnight: number; // 時鐘走到 00:00 的瞬間，也就是「換檔」（秒）
  dawnEnd: number; // 天亮的時間：晨光升到最高、時鐘走到 06:00（秒）
  sunStart?: number; // 晨光開始升起（秒），預設是 dawnEnd 前 47 秒
  chapters?: [number, string][]; // [開始時間, 樂章編號]，例如 [59, "I"]
};

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (x: number) => {
  const v = clamp(x);
  return v * v * (3 - 2 * v);
};

type RGB = [number, number, number];
const hex = (h: string): RGB => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];
const mix = (a: RGB, b: RGB, k: number): RGB => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];
const css = (c: RGB) =>
  `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`;
// 亮度 0~1
const lum = (c: RGB) => (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;

// ---- 每個階段的天空顏色：[上方, 下方]，想換顏色改這裡 ----
const NIGHT: [string, string] = ["#050818", "#0a1030"]; // 深夜
const A: [string, string] = ["#1a2c86", "#3f63d6"]; // 換檔後：有亮度的藍
const B: [string, string] = ["#2c2f94", "#7a5fd0"]; // 第二樂章：藍紫
const C: [string, string] = ["#3a2f98", "#b564c8"]; // 第三樂章開始：紫粉
const LULL: [string, string] = ["#222a66", "#44509a"]; // 橋段：安靜、稍暗
const D: [string, string] = ["#2a3a9e", "#8a6ad8"]; // 轉調：重新亮起
const E: [string, string] = ["#4a62c0", "#f08a9a"]; // 天快亮：粉橘
const F: [string, string] = ["#8fc4f0", "#ffe2b8"]; // 天亮

export type Sky = {
  top: string; // 天空上方顏色
  bottom: string; // 天空下方顏色
  stars: number; // 星星亮度 0~1
  sun: number; // 晨光升起的程度 0~1
  light: boolean; // 天空夠亮了，文字要改成深色
};

type Stop = [number, [string, string], number];

export function skyAt(t: number, cue: DawnCue | null): Sky {
  const mid = cue?.midnight ?? 59;
  const end = cue?.dawnEnd ?? 258.5;
  const sun = cue?.sunStart ?? end - 47;
  const ch = cue?.chapters ?? [];
  const c2 = ch[1]?.[0] ?? mid + 65;
  const c3 = ch[2]?.[0] ?? sun - 17;

  const stops: Stop[] = [
    [0, NIGHT, 1],
    [mid - 1, NIGHT, 1],
    [mid + 0.5, A, 1],
    [c2, B, 1],
    [c3, C, 1],
    [c3 + 8, LULL, 1],
    [sun - 0.1, LULL, 1],
    [sun + 1.5, D, 0.9],
    [sun + (end - sun) * 0.5, E, 0.35],
    [end, F, 0],
  ];

  let i = 0;
  while (i < stops.length - 2 && t >= stops[i + 1][0]) i++;
  const [t0, c0, s0] = stops[i];
  const [t1, c1, s1] = stops[i + 1];
  const k = t <= t0 ? 0 : t >= t1 ? 1 : ss((t - t0) / (t1 - t0));
  const top = mix(hex(c0[0]), hex(c1[0]), k);
  const bot = mix(hex(c0[1]), hex(c1[1]), k);
  const avg = mix(top, bot, 0.5);
  return {
    top: css(top),
    bottom: css(bot),
    stars: s0 + (s1 - s0) * k,
    sun: ss((t - sun) / (end - sun)),
    light: lum(avg) > 0.5,
  };
}

const pad = (n: number) => String(n).padStart(2, "0");

// 時鐘文字：換檔前是真實的秒數倒數到 00:00；換檔後快轉，到天亮剛好是 06:00
export function clockText(t: number, cue: DawnCue | null): string {
  const mid = cue?.midnight ?? 59;
  const end = cue?.dawnEnd ?? 258.5;
  if (t < mid) {
    const total = 86400 - Math.ceil(mid - t); // 距離午夜還有幾秒
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    return `${pad(h)}:${pad(m)}:${pad(total % 60)}`;
  }
  if (t < mid + 1) return "00:00:00";
  const secs = 21600 * ss((t - mid) / (end - mid));
  return `${pad(Math.floor(secs / 3600))}:${pad(Math.floor((secs % 3600) / 60))}`;
}

// 現在是第幾樂章（還沒到就是空字串）
export function chapterAt(t: number, cue: DawnCue | null): string {
  let out = "";
  for (const [s, name] of cue?.chapters ?? []) if (t >= s) out = name;
  return out;
}