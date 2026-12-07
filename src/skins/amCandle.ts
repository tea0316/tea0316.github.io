// ======================================================================
// 蠟燭（candle）：Unhappy birthday 構文 用的計算
// 全部由「播放時間」算出來，所以拖動進度條、重新播放，畫面都會跟著對。
// 不含任何 React，只是純數學。
//   flameAt   ：中央火焰有多亮、往哪邊歪、副歌時的呼吸
//   ringAt    ：封面四周一圈小火焰（副歌亮起，最後一根一根被吹熄）
//   finalAt   ：最後一句「Un」碎掉、變成「Happy birthday to me」的文字
//   planTexts ：浮上來的句子（主歌＝Happy、副歌＝Unhappy），事先排好時間表
// ======================================================================

// 節拍資料檔（unhappy.cue.json）的格式
export type CandleCue = {
  flare?: number[]; // 音樂炸進來的瞬間：火猛然亮一下（秒）
  bend?: [number, number][]; // [開始, 結束]：火被吹歪、縮小的段落（秒）
  out?: number[]; // 吹熄的時間點（秒）
  chorus?: [number, number][]; // 副歌 [開始, 結束]（秒）：小火焰亮起、火光呼吸、文字換成 Unhappy
  pops?: number[]; // 拉炮「啪」一聲的時間點（秒）
  lights?: [number, number][]; // 每段副歌小火焰「開始亮 → 全部亮完」的秒（可省略，預設從副歌開始、約 1.8 秒亮完）
  show?: number; // 中央「Unhappy birthday to me」淡淡浮出、同時最後一根蠟燭熄滅的秒（可省略，預設 = flip - 5）
  flip?: number; // 最後一句「Happy birthday to me」開始的秒：Un 碎掉、火猛然亮起
  end?: number; // 最後那行字完全消失的秒（可省略）
};

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
// 平滑的 0→1
const ss = (x: number) => {
  const v = clamp(x);
  return v * v * (3 - 2 * v);
};

// ---------------------------------------------------------------- 中央火焰

export type Flame = {
  level: number; // 火的亮度：0 = 熄滅，1 = 正常，大於 1 = 猛然亮一下
  lean: number; // 光往左右歪多少（畫面寬度的 %）
  flutter: number; // 0~1，火被吹時抖得比較兇
  chorus: number; // 0~1，現在是不是副歌（慢慢進、慢慢出）
  breath: number; // 副歌時火光一明一暗的倍率（約 0.9 ~ 1.1），用來放大/縮小光圈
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
  const choruses = cue?.chorus ?? [];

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

  // 副歌：火光像不安的呼吸，一明一暗
  let chorus = 0;
  for (const [a, b] of choruses) {
    chorus = Math.max(chorus, ss((t - a) / 0.8) * (1 - ss((t - b) / 1.2)));
  }
  const breath = 1 + chorus * (0.1 * Math.sin(nt * 2.4) + 0.04 * Math.sin(nt * 5.3 + 1));
  level *= breath;
  flutter = Math.max(flutter, chorus * 0.35);

  // 最後一句：Un 碎掉的瞬間，火猛然亮起來
  const flip = cue?.flip;
  if (flip != null && t >= flip) {
    const d = t - flip;
    level += 0.34 * Math.exp(-d / 0.8) * (1 - Math.exp(-d / 0.04));
    level *= 1 + 0.1 * ss(d / 1.5); // 之後比前面稍微亮一點，像是真的點亮了
  }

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

  return { level, lean, flutter, chorus, breath };
}

// ---------------------------------------------------------------- 封面四周的小火焰

export const RING_N = 12; // 一圈幾根

export type RingFlame = {
  o: number; // 0~1 看得到的程度
  s: number; // 大小倍率（含閃動）
  lean: number; // 往左右歪幾度
};

/**
 * 副歌開始：小火焰一根根亮起，副歌結束時被一口氣吹滅。
 * 最後一段副歌：每隔一陣子熄掉一根，到最後一句只剩一根。
 */
export function ringAt(t: number, nt: number, cue: CandleCue | null): RingFlame[] {
  const res: RingFlame[] = Array.from({ length: RING_N }, () => ({ o: 0, s: 1, lean: 0 }));
  const choruses = cue?.chorus ?? [];
  if (!choruses.length) return res;
  const bends = cue?.bend ?? [];
  const outs = cue?.out ?? [];
  const flip = cue?.flip;

  // 風：被吹歪時整圈火焰一起歪、縮小
  let wind = 0;
  bends.forEach(([a, b]) => {
    wind = Math.max(wind, ss((t - a) / 0.25) * (1 - ss((t - b) / 0.7)));
  });

  // 吹熄後：所有小火焰（包括最後一根）都消失，不會再亮回來
  let outLast = 1;
  let outOthers = 1;
  for (const o of outs) {
    const d = t - o;
    if (d < 0) continue;
    if (d < 0.15) outLast = outOthers = 1 - ss(d / 0.15);
    else outLast = outOthers = 0;
  }

  choruses.forEach(([a, b], k) => {
    const L = cue?.lights?.[k];
    const ls = L ? L[0] : a;
    const gap = L ? Math.max(0, (L[1] - L[0] - 0.5) / (RING_N - 1)) : 0.12;
    const isFinal = flip != null && flip >= a && flip <= b + 8;
    for (let i = 0; i < RING_N; i++) {
      const last = i === RING_N - 1;
      const on = ss((t - (ls + gap * i)) / 0.5); // 一根根亮起來
      let off = 1;
      if (isFinal) {
        // 最後一段：從副歌中間開始，一根根熄掉；最後一根撐到最後一句的瞬間，
        // 跟中央「Unhappy birthday to me」浮出同時消失（show）
        const f = flip as number;
        const show = cue?.show ?? f - 5;
        if (last) {
          off = 1 - ss((t - show) / 0.6);
        } else {
          const from = a + 12;
          const to = show - 1.5;
          const at = from + (i * (to - from)) / (RING_N - 1);
          off = 1 - ss((t - at) / 0.45);
        }
      } else {
        off = 1 - ss((t - (b + 0.05 * i)) / 0.3); // 副歌結束：一口氣吹滅
      }
      const o = on * off * (last ? outLast : outOthers);
      if (o > res[i].o) res[i].o = o;
    }
  });

  for (let i = 0; i < RING_N; i++) {
    const r = res[i];
    const fl =
      0.1 * Math.sin(nt * (7 + i * 0.9) + i * 1.7) + 0.06 * Math.sin(nt * 13 + i * 2.3);
    r.s = (0.92 + fl) * (1 - 0.35 * wind);
    r.lean = 5 * Math.sin(nt * 2.1 + i) + wind * (i % 2 ? -1 : 1) * 14;
    r.o *= 1 - 0.5 * wind;
  }
  return res;
}

// ---------------------------------------------------------------- 最後一句

export type Final = {
  op: number; // 整行字的透明度
  flipped: boolean; // true = Un 已經碎掉、變成 Happy
};

/**
 * 最後一句開始前 5 秒，封面上淡淡浮現「Unhappy birthday to me」；
 * 到最後一句的瞬間，Un 碎掉、h 變成大寫 H，字變成暖色發光。
 * 音樂停止、火被吹熄時一起暗掉，再跟著火慢慢亮起，最後淡出。
 */
export function finalAt(t: number, cue: CandleCue | null): Final {
  const f = cue?.flip;
  if (f == null) return { op: 0, flipped: false };
  const show = cue?.show ?? f - 5;
  const outs = cue?.out ?? [];
  const o = outs.length ? outs[outs.length - 1] : Infinity;
  const end = cue?.end ?? o + 15;

  let op =
    t < f ? 0.6 * ss((t - show) / 1.4) : 0.6 + 0.4 * ss((t - f) / 0.3);
  if (t >= o) {
    const d = t - o;
    op *= d < 0.3 ? 1 - ss(d / 0.3) : d < 2.6 ? 0 : 0.85 * ss((d - 2.6) / 3.6);
  }
  op *= 1 - ss((t - end) / 2.5);
  return { op, flipped: t >= f };
}

// ---------------------------------------------------------------- 浮上來的句子

export type CTextEv = {
  id: number;
  t: number; // 出現的時間（秒）
  kind: "happy" | "un"; // happy = 主歌的淡淡祝福；un = 副歌，開頭 Un 會閃一下
  text: string;
  x: number; // 左邊位置 %
  y: number; // 上方位置 %
  size: number; // 字體大小 px
};

export const TEXT_LIFE = 7.6; // 每句停留幾秒（要跟 CSS 的 cd-rise 動畫一樣長）

const HAPPY_TEXTS = ["Happy birthday", "Happy birthday to you", "Happy birthday…"];
const UN_TEXT = "Unhappy birthday to me";

// 固定種子的亂數：每次重新整理，句子出現的位置都一樣，不會亂跳
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function planTexts(cue: CandleCue | null): CTextEv[] {
  const choruses = cue?.chorus ?? [];
  const bends = cue?.bend ?? [];
  const flip = cue?.flip;
  const stop = (flip ?? 262) - 5.5; // 最後一句出現前就不再冒新句子
  const inRange = (t: number, rs: [number, number][], pad = 0) =>
    rs.some(([a, b]) => t >= a - pad && t <= b);
  const rand = rng(20261206);
  const evs: CTextEv[] = [];
  let t = 9;
  let n = 0;
  while (t < stop) {
    if (inRange(t, bends, 1.2)) {
      t += 1;
      continue;
    }
    const un = inRange(t, choruses);
    const side = n % 2 === 0;
    evs.push({
      id: ++n,
      t,
      kind: un ? "un" : "happy",
      text: un ? UN_TEXT : HAPPY_TEXTS[n % HAPPY_TEXTS.length],
      x: side ? 4 + rand() * 12 : 28 + rand() * 18,
      y: 12 + rand() * 66,
      size: 15 + rand() * 6,
    });
    t += un ? 3.4 : 5.6;
  }
  return evs;
}

export function activeTexts(plan: CTextEv[], t: number): CTextEv[] {
  return plan.filter((e) => t >= e.t && t < e.t + TEXT_LIFE);
}