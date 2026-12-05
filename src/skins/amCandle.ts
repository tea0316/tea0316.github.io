// ======================================================================
// 蠟燭（candle）的火焰計算：給一個「播放時間」，算出火有多亮、往哪邊歪
// 全部由時間算出來，所以拖動進度條、重新播放，畫面都會跟著對。
// 不含任何 React，只是純數學。
// ======================================================================

// 節拍資料檔（unhappy.cue.json）的格式
export type CandleCue = {
  flare?: number[]; // 音樂炸進來的瞬間：火猛然亮一下（秒）
  bend?: [number, number][]; // [開始, 結束]：火被吹歪、縮小的段落（秒）
  out?: number[]; // 吹熄的時間點（秒）
};

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
// 平滑的 0→1
const ss = (x: number) => {
  const v = clamp(x);
  return v * v * (3 - 2 * v);
};

export type Flame = {
  level: number; // 火的亮度：0 = 熄滅，1 = 正常，大於 1 = 猛然亮一下
  lean: number; // 光往左右歪多少（畫面寬度的 %）
  flutter: number; // 0~1，火被吹時抖得比較兇
};

/**
 * t   ：歌的播放時間（秒）
 * age ：特效出現多久了（秒），用來做「啪一聲關燈，再慢慢亮起」
 * nt  ：搖晃用的時鐘（秒），暫停時停住，火就會凝在同一個形狀
 */
export function flameAt(
  t: number,
  age: number,
  nt: number,
  cue: CandleCue | null,
): Flame {
  const flares = cue?.flare ?? [];
  const bends = cue?.bend ?? [];
  const outs = cue?.out ?? [];

  // 前奏比較小一點，樂器進來後變正常
  let level = 1;
  if (flares.length) level = 0.78 + 0.22 * ss((t - (flares[0] - 0.1)) / 0.3);

  let lean = 0;
  let flutter = 0;

  // 音樂炸進來：猛然亮一下再慢慢回來
  for (const f of flares) {
    const d = t - f;
    if (d >= 0) level += 0.4 * Math.exp(-d / 0.45) * (1 - Math.exp(-d / 0.03));
  }

  // 被吹歪：縮小、往一邊歪、抖得比較兇；結束時彈回來
  bends.forEach(([a, b], i) => {
    const dir = i % 2 ? -1 : 1;
    const env = ss((t - a) / 0.25) * (1 - ss((t - b) / 0.7));
    if (env > 0) {
      level *= 1 - 0.5 * env;
      lean += dir * env * (5 + 2.5 * Math.sin(nt * 7 + i));
      flutter = Math.max(flutter, env);
    }
    const k = t - a;
    if (k >= 0 && k < 0.3) level *= 1 - 0.25 * Math.sin((Math.PI * k) / 0.3);
    const r = t - b;
    if (r >= 0) level += 0.3 * Math.exp(-r / 0.5) * (1 - Math.exp(-r / 0.05));
  });

  // 吹熄：很快滅掉，全暗一陣子，再慢慢重新點亮
  for (const o of outs) {
    const d = t - o;
    if (d < 0) continue;
    let f = 1;
    if (d < 0.15) {
      f = 1 - ss(d / 0.15);
      lean += 6 * (d / 0.15);
    } else if (d < 2.6) f = 0;
    else if (d < 6.2) f = ss((d - 2.6) / 3.6);
    level *= f;
  }

  // 一開始：啪一聲全暗，過一下火才亮起來
  level *= ss((age - 0.25) / 1.4);

  // 火焰自然的閃動
  const flick =
    0.05 * Math.sin(nt * 6.1) +
    0.035 * Math.sin(nt * 10.7 + 1.3) +
    0.025 * Math.sin(nt * 17.3 + 2.1);
  level = Math.max(0, level * (1 + flick * (1 + 1.5 * flutter)));

  lean += Math.sin(nt * 2.3) * 0.6 * Math.min(1, level);

  return { level, lean, flutter };
}