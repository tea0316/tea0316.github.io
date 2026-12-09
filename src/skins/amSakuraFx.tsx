import { useEffect, useRef } from "react";
import "./amSakura.css";
import { CUE_OFFSET, useCue } from "./amCue";
import { playerTime, usePlayer } from "../player";
import { DEFAULT_SAKURA_CUE, sakuraAt, sakuraDraw, type SakuraCue } from "./amSakura";

// ======================================================================
// 桜月：月夜的櫻吹雪
//   music.json 的 meta：
//     "effect": "sakura2", "cue": "/applemusic/sakura.cue.json"
// ======================================================================
export function Sakura2({ cueUrl }: { cueUrl: string }) {
  const cueData = useCue<SakuraCue>(cueUrl);
  const cueRef = useRef<SakuraCue>(DEFAULT_SAKURA_CUE);
  cueRef.current = cueData ?? DEFAULT_SAKURA_CUE;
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
      const s = sakuraAt(t, cueRef.current);
      screen.style.setProperty("--tw-top", s.top);
      screen.style.setProperty("--tw-bot", s.bottom);
      sakuraDraw(el, np, cb, cf, t, cueRef.current, s, pauseK);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      screen.classList.remove("am-tw");
      ["--tw-top", "--tw-bot"].forEach((k) => screen.style.removeProperty(k));
    };
  }, []);

  return (
    <div ref={box} className="sk2">
      <canvas ref={back} className="sk2-back" />
      <canvas ref={front} className="sk2-front" />
    </div>
  );
}