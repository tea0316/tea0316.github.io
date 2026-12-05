// ======================================================================
// 港区パセリ・夜景特效：根據「播放時間」算出每個畫面的強度
// 全部是時間的函數，所以拖動進度條也會正確。時間點放在 minato.cue.json
// ======================================================================

export type NightCue = {
  chorus: [number, number][]; // 副歌（霓虹、車燈、氣泡全開）
  bridge: [number, number]; // 間奏：只剩兩扇窗亮著
  drop: [number, number]; // 全部靜音：整個熄燈
  outro: [number, number]; // 尾奏：慢慢暗下去
  quiet: number; // 這個秒數之前不出現訊息通知（開頭的前奏）
  beat: [number, number]; // [一拍幾秒, 第一拍的位置]
  fast: [number, number][]; // 訊息跳得特別快的段落（預設是副歌）
};

export const DEFAULT_NIGHT_CUE: NightCue = {
  chorus: [
    [67.25, 107.4],
    [143.5, 167],
    [201.8, 230],
  ],
  bridge: [167, 200.25],
  drop: [200.25, 201.8],
  outro: [231.4, 244],
  quiet: 8,
  beat: [0.4762, 0.09],
  fast: [],
};

const ss = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};
const win = (t: number, a: number, b: number, f: number) =>
  ss((t - a) / f) * (1 - ss((t - b + f) / f));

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
const rgb = (c: RGB) => `rgb(${c.map((v) => Math.round(v)).join(",")})`;

export type NightState = {
  top: string;
  bottom: string;
  chorus: number;
  bridge: number;
  black: number;
  outro: number;
  dens: number; // 亮著的窗戶比例 0~1
  bubbles: number;
  pulse: number; // 隨拍子閃一下，只在副歌
};

export function nightAt(t: number, c: NightCue): NightState {
  let chorus = 0;
  for (const [a, b] of c.chorus) chorus = Math.max(chorus, win(t, a, b, 0.7));
  const bridge = win(t, c.bridge[0], c.bridge[1], 2.2);
  const [d0, d1] = c.drop;
  let black = 0;
  if (t >= d0 && t < d1) black = Math.min(1, (t - d0) / 0.15);
  else if (t >= d1 && t < d1 + 0.7) black = 1 - ss((t - d1) / 0.7);
  const outro = ss((t - c.outro[0]) / (c.outro[1] - c.outro[0]));

  const top = rgb(mix(mix(hex("#0b0b24"), hex("#2a0f45"), chorus), hex("#17101a"), bridge));
  const bottom = rgb(mix(mix(hex("#1b1140"), hex("#4a1257"), chorus), hex("#241216"), bridge));

  const dens = (0.42 + 0.4 * chorus) * (1 - bridge) * (1 - outro * 0.8);
  const bubbles = (0.3 + 0.7 * chorus) * (1 - bridge) * (1 - black) * (1 - outro);

  const [per, ph] = c.beat;
  const since = (((t - ph) % per) + per) % per;
  const pulse = chorus * Math.exp(-since / 0.16);

  return { top, bottom, chorus, bridge, black, outro, dens, bubbles, pulse };
}

// 現在每隔幾秒跳一則訊息（0 = 不跳）
export function msgGap(t: number, c: NightCue): number {
  if (t < c.quiet) return 0;
  if (t >= c.bridge[0] && t < c.drop[1] + 0.5) return 0;
  if (t >= c.outro[0] - 4) return 0;
  for (const [a, b] of [...c.chorus, ...c.fast]) if (t >= a && t < b) return 3.2;
  if (t >= 46 && t < 67.25) return 5;
  return 7;
}

// 畫面上方的時鐘：開頭 23:40，慢慢走到靜音空白那一刻剛好 0:00
export function clockAt(t: number, c: NightCue): string {
  const end = c.drop[0];
  if (t >= end) return "0:00";
  const m = Math.min(19, Math.floor((Math.max(0, t) / end) * 20));
  return `23:${String(40 + m).padStart(2, "0")}`;
}

// 現在該用哪一類文字：0 = 曖昧訊息（前奏、主歌）、1 = 夜晚的地點（過門、第二段主歌）、2 = 刪除（副歌）
export function wordSet(t: number, c: NightCue): 0 | 1 | 2 {
  for (const [a, b] of c.chorus) if (t >= a && t < b) return 2;
  return t < 46 ? 0 : 1;
}

export const NIGHT_WORDS: string[][] = [
  ["今どこ？", "着いたよ", "内緒ね", "また今度", "今夜だけ"],
  ["麻布十番", "タクシー待ってる", "乾杯", "六本木", "もう少しだけ"],
  ["送信を取り消しました", "削除しました", "既読をつけないで", "通知オフ", "非表示にしました"],
];