import { useEffect, useRef } from "react";
import "./amBoku.css";
import { CUE_OFFSET, useCue } from "./amCue";
import type { DawnCue } from "./amDawn";
import { playerTime, usePlayer } from "../player";
import { DEFAULT_BOKU_CUE, bokuAt, bokuDraw, bokuReset, dawnButterflyDraw, type BokuCue } from "./amBoku";

// ======================================================================
// 僕は僕を好きになれない：標本
//   music.json 的 meta：
//     "effect": "bokuwo", "cue": "/applemusic/bokuwo.cue.json"
// ======================================================================
export function Bokuwo({ cueUrl }: { cueUrl: string }) {
  const cueData = useCue<BokuCue>(cueUrl);
  const cueRef = useRef<BokuCue>(DEFAULT_BOKU_CUE);
  cueRef.current = cueData ?? DEFAULT_BOKU_CUE;
  const { playing } = usePlayer();
  const playRef = useRef(playing);
  playRef.current = playing;
  const box = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLCanvasElement>(null);
  const front = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = box.current;
    const screen = el?.closest<HTMLElement>(".phone-screen") ?? null;
    const np = el?.closest<HTMLElement>(".am-np") ?? null;
    const cb = back.current;
    const cf = front.current;
    if (!el || !screen || !np || !cb || !cf) return;
    screen.classList.add("am-tw");
    let raf = 0;
    let pauseK = 0; // 暫停時慢慢變成 1
    let last = performance.now();
    const loop = () => {
      const now = performance.now();
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      pauseK += ((playRef.current ? 0 : 1) - pauseK) * Math.min(1, dt * 4);
      const t = playerTime() + CUE_OFFSET;
      const s = bokuAt(t, cueRef.current);
      screen.style.setProperty("--tw-top", s.top);
      screen.style.setProperty("--tw-bot", s.bottom);
      bokuDraw(el, np, cb, cf, t, cueRef.current, s, pauseK);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      bokuReset(np);
      screen.classList.remove("am-tw");
      ["--tw-top", "--tw-bot"].forEach((k) => screen.style.removeProperty(k));
    };
  }, []);

  return (
    <div ref={box} className="bk">
      <canvas ref={back} className="bk-back" />
      <canvas ref={front} className="bk-front" />
    </div>
  );
}

// ======================================================================
// 彩蛋：《I want tomorrow to come》天亮的時候，那隻黑蝴蝶再飛過畫面
//   預設在晨光開始升起後 3 秒出現。想改時間：在 tomorrow.cue.json 加 "bf": 秒數
// ======================================================================
export function TomorrowButterfly({ cueUrl }: { cueUrl: string }) {
  const cue = useCue<DawnCue & { bf?: number }>(cueUrl);
  const cueRef = useRef(cue);
  cueRef.current = cue;
  const box = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = box.current;
    const c = cv.current;
    if (!el || !c) return;
    let raf = 0;
    const loop = () => {
      const t = playerTime() + CUE_OFFSET;
      const d = cueRef.current;
      const start = d ? (d.bf ?? (d.sunStart ?? d.dawnEnd - 47) + 3) : -1000;
      dawnButterflyDraw(c, el, t, start);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div ref={box} className="bk">
      <canvas ref={cv} className="bk-front" />
    </div>
  );
}