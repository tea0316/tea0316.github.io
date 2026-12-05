import { useEffect, useRef, useState } from "react";
import { playerTime } from "../player";
import { withBase } from "../schema";

// ======================================================================
// 跟著音樂節奏的特效用的工具
//  - useCue：讀取一首歌的「節拍資料檔」（.cue.json）
//  - useAudioClock：每一個畫面都讀一次「精準的播放時間」，回報剛剛經過了哪段時間
//  - crossed：找出這段時間裡剛好經過了哪幾個時間點（拍子）
// ======================================================================

// 特效比聲音「早」多少秒出現（補償喇叭、藍牙的延遲）。覺得特效慢半拍就調大，太早就調小
export const CUE_OFFSET = 0.10;

export type Cue = {
  beats: number[]; // 每一拍（秒）
  accents: number[]; // 每 4 拍的第一拍（秒）
  breaks: [number, number][]; // 幾乎無聲的段落 [開始, 結束]（秒）
  drops: number[]; // 音樂重新進來的瞬間（秒）
};

const cache = new Map<string, unknown>();

// T 預設是節拍資料；別種特效可以傳自己的格式，例如 useCue<CandleCue>(url)
export function useCue<T = Cue>(url: string): T | null {
  const [cue, setCue] = useState<T | null>((cache.get(url) as T) ?? null);
  useEffect(() => {
    if (!url || cache.has(url)) return;
    let alive = true;
    fetch(withBase(url))
      .then((r) => r.json())
      .then((j: T) => {
        cache.set(url, j);
        if (alive) setCue(j);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [url]);
  return cue;
}

// 回傳 arr 裡「大於 a 且小於等於 b」的元素。時間差太大（拖動進度條、切回分頁）就當作沒有經過
export function crossed(arr: number[], a: number, b: number): number[] {
  if (b <= a || b - a > 0.5) return [];
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid] <= a) lo = mid + 1;
    else hi = mid;
  }
  const out: number[] = [];
  for (let i = lo; i < arr.length && arr[i] <= b; i++) out.push(arr[i]);
  return out;
}

// 每個畫面呼叫一次 cb(現在時間, 上一次時間)
export function useAudioClock(cb: (t: number, prev: number) => void) {
  const ref = useRef(cb);
  ref.current = cb;
  useEffect(() => {
    let raf = 0;
    let prev = playerTime();
    const loop = () => {
      const t = playerTime();
      if (t !== prev) {
        ref.current(t, prev);
        prev = t;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
}