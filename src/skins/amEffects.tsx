import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import "./amEffects.css";
import { CUE_OFFSET, crossed, useAudioClock, useCue } from "./amCue";
import {
  RING_N,
  activeTexts,
  finalAt,
  flameAt,
  planTexts,
  ringAt,
  type CTextEv,
  type CandleCue,
} from "./amCandle";
import { chapterAt, clockText, skyAt, type DawnCue } from "./amDawn";
import { DEFAULT_BAN_CUE, banAt, bnUpdate, stampCount, type BanCue } from "./amBan";
import { BF_COUNT, DEFAULT_BUTTERFLY_CUE, bfUpdate, type ButterflyCue } from "./amButterfly";
import { DEFAULT_TFX_CUE, tfxAt, tfxDraw } from "./amTomorrow";
import { DEFAULT_MINATO_CUE, minatoAt, mnDraw, type MinatoCue } from "./amMinato";
import { bfDraw, type BulletCue } from "./amBullet";
import { DEFAULT_SNOW_CUE, snowAt, tkDraw, type SnowCue } from "./amTokyo";
import { DEFAULT_UD_CUE, udAt, type UdCue } from "./amUd";
import { Bokuwo, TomorrowButterfly } from "./amBokuFx";
import { Sakura2 } from "./amSakuraFx";
import { playerTime, playerToggle, usePlayer } from "../player";

// Apple Music 播放特效
// 在 music.json 的 meta 寫 "effect": "名稱" 就會套用，名稱對照下面的 EFFECTS。
// 想新增一種特效：在 EFFECTS 多加一項（複製 snow 那段改），再到 skins.css 加對應的樣式。

function Fireworks() {
  return (
    <div className="fireworks-container">
      {[...Array(7)].map((_, i) => (
        <div key={i} className={`firework firework-${i}`} />
      ))}
    </div>
  );
}

function Snow() {
  return (
    <div className="snow-container">
      {Array.from({ length: 60 }, (_, i) => {
        const size = 4 + ((i * 7) % 7); // 4~10px
        return (
          <i
            key={i}
            style={{
              left: `${(i * 37) % 100}%`,
              width: size,
              height: size,
              opacity: 0.45 + size / 16,
              animationDuration: `${17 - size * 1.2 + ((i * 5) % 3)}s, ${3 + ((i * 3) % 4)}s`,
              animationDelay: `-${(i * 3) % 17}s, -${(i * 2) % 5}s`,
            }}
          />
        );
      })}
    </div>
  );
}

// 蝴蝶（butterfly2）：13 隻，每隻不同顏色（發光剪影），飛行與數量由 amButterfly.ts 計算
// 每隻蝴蝶的顏色：[翅膀根部, 翅尖]，翅膀由前者漸層到後者；身體每隻都是同一個固定色（amEffects.css 的 .b2-body）
const BUTTERFLY_COLORS: [string, string][] = [
  ["#0570c2", "#0570c2"], // 1：15/15
  ["#a63688", "#a63688"], // 2：7/7
  ["#8a51b3", "#8a51b3"], // 3：11/11
  ["#fff005", "#99d1fe"], // 4：4/6
  ["#ffc7d6", "#93ea75"], // 5：2/12
  ["#fb3ee0", "#0570c2"], // 6：13/15
  ["#99d1fe", "#99d1fe"], // 7：6/6
  ["#FEFFFD", "#8a51b3"], // 8：1/11
  ["#fc9b04", "#fc9b04"], // 9：14/14
  ["#00b710", "#fff005"], // 10：3/4
  ["#e12531", "#0570c2"], // 11：5/15
  ["#fff005", "#ff94e1"], // 12：4/8
  ["#FEFFFD", "#00b710"], // 13：1/3
];

// 一隻蝴蝶的翅膀（右半邊，左半邊用鏡像）
const WING_UPPER = "M50 41 C50 31 57 15 72 7 C83 1 94 2 97 6 C99 11 95 21 89 29 C82 36 69 40 56 42.5 Z";
const WING_LOWER = "M50 43 C60 42 73 45 80 53 C84 58 85 66 79 69.5 C76 66 74 71 70 69 C66 71 62 65 58 58 C54 52 51 48 50 46 Z";
// 翅脈：從翅膀根部呈放射狀散開的細線（讓翅膀看起來有質感，不像塗色的圖案）
const VEINS_UPPER = "M50 41 C62 30 78 14 93 6 M50 41.500 C66 31 82 20 96 11 M50 42 C68 34 84 28 94 20 M50 42.500 C66 38 80 36 90 30 M50 43 C62 41 72 40 80 37";
const VEINS_LOWER = "M50 44 C62 46 74 49 83 56 M50 44.500 C60 49 72 57 80 66 M50 45 C56 52 63 61 70 68.500 M50 45.500 C54 51 57 57 61 63";
const pale = (hex: string) => hex; // 顏色照你指定的，不調淡

// ======================================================================
// 流れ弾：中彈裂痕、流彈、紅色暗角
// 用法：music.json 的 meta 寫 "effect": "bullet,vignette"
//   bullet   = 子彈從畫面外飛來，打中某處 → 白閃光 → 玻璃裂痕＋畫面震動
//   vignette = 畫面四周紅色暗角，像心跳一樣脈動
//   bulletcrack / bulletstreak = 單獨的裂痕、單獨的流彈劃過（不互相連動）
// ======================================================================

// 讓元件每隔一段隨機時間冒出一個新東西，存活一段時間後消失
function useSpawn<T extends { id: number }>(
  make: (id: number) => T,
  minMs: number,
  maxMs: number,
  lifeMs: number,
  max: number,
  onSpawn?: (item: T) => void,
  firstMs = 300,
) {
  const [items, setItems] = useState<T[]>([]);
  useEffect(() => {
    let alive = true;
    let id = 0;
    const timers: number[] = [];
    const spawn = () => {
      if (!alive) return;
      const item = make(++id);
      setItems((prev) => [...prev.slice(-(max - 1)), item]);
      if (onSpawn) onSpawn(item);
      timers.push(
        window.setTimeout(
          () => setItems((prev) => prev.filter((x) => x.id !== item.id)),
          lifeMs,
        ),
      );
      timers.push(window.setTimeout(spawn, minMs + Math.random() * (maxMs - minMs)));
    };
    timers.push(window.setTimeout(spawn, firstMs));
    return () => {
      alive = false;
      timers.forEach((x) => window.clearTimeout(x));
    };
  }, []);
  return items;
}

const rr = (a: number, b: number) => a + Math.random() * (b - a);
const f1 = (n: number) => n.toFixed(1);

// 讓整個播放頁（封面、文字、按鈕）抖一下，像被打到
function shake(from: HTMLElement | null, big = false) {
  const el = from?.closest<HTMLElement>(".am-np");
  if (!el) return;
  const cls = big ? "am-shake-big" : "am-shake";
  el.classList.remove("am-shake", "am-shake-big");
  void el.offsetWidth; // 讓動畫可以重新開始
  el.classList.add(cls);
  window.setTimeout(() => el.classList.remove(cls), big ? 650 : 400);
}

// ---- 裂痕的形狀：長裂紋（前粗後細）＋小分支＋局部環線＋半透明碎片面 ----
type Crack = {
  rot: number;
  main: string;
  tip: string;
  ring: string;
  branch: string;
  facets: string[];
};
function makeCrack(): Crack {
  const n = Math.floor(rr(7, 11));
  const rays: [number, number][][] = [];
  let main = "";
  let tip = "";
  let branch = "";
  const pt = (p: [number, number]) => `${f1(p[0])} ${f1(p[1])}`;
  for (let k = 0; k < n; k++) {
    let ang = (k / n) * Math.PI * 2 + rr(-0.25, 0.25);
    const len = rr(70, 170);
    const pts: [number, number][] = [[0, 0]];
    let rad = 0;
    for (let j = 1; j <= 6; j++) {
      ang += rr(-0.08, 0.08); // 裂紋輕微彎折
      rad += (len / 6) * rr(0.7, 1.3);
      pts.push([Math.cos(ang) * rad, Math.sin(ang) * rad]);
    }
    rays.push(pts);
    main += "M" + pts.slice(0, 4).map(pt).join(" L");
    tip += "M" + pts.slice(3).map(pt).join(" L");
    if (Math.random() < 0.6) {
      const b = pts[2 + Math.floor(Math.random() * 2)];
      const ba = ang + rr(-1, 1);
      const bl = rr(18, 50);
      branch += `M${pt(b)} L${f1(b[0] + Math.cos(ba) * bl)} ${f1(b[1] + Math.sin(ba) * bl)}`;
    }
  }
  // 環線：只連一部分相鄰裂紋，而且微微往外彎，不要像封閉的網
  let ring = "";
  const levels: [number, number][] = [[2, 0.65], [4, 0.4]];
  for (const [lv, chance] of levels) {
    for (let k = 0; k < n; k++) {
      if (Math.random() > chance) continue;
      const a = rays[k][lv];
      const b = rays[(k + 1) % n][lv];
      const mx = ((a[0] + b[0]) / 2) * 1.12;
      const my = ((a[1] + b[1]) / 2) * 1.12;
      ring += `M${pt(a)} Q${f1(mx)} ${f1(my)} ${pt(b)}`;
    }
  }
  // 碎片面：幾塊半透明的白色，模擬玻璃反光
  const facets: string[] = [];
  for (let k = 0; k < n; k++) {
    if (Math.random() < 0.45) {
      facets.push(`M0 0 L${pt(rays[k][3])} L${pt(rays[(k + 1) % n][3])} Z`);
    }
  }
  return { rot: rr(0, 360), main, tip, ring, branch, facets };
}

function CrackSvg({ c, style }: { c: Crack; style: CSSProperties }) {
  return (
    <svg className="bc" viewBox="-180 -180 360 360" style={style}>
      {c.facets.map((f, i) => (
        <path key={i} className="bc-facet" d={f} />
      ))}
      <path className="bc-dark" d={c.main + c.ring + c.branch} />
      <path className="bc-dark thin" d={c.tip} />
      <path className="bc-white" d={c.main} />
      <path className="bc-white thin" d={c.tip + c.ring + c.branch} />
      <circle className="bc-ring" r="14" />
      <circle className="bc-hole" r="4.5" />
    </svg>
  );
}

// ---- 單獨的裂痕：隨機位置冒出 ----
type CrackItem = { id: number; x: number; y: number; crack: Crack };
const makeCrackItem = (id: number): CrackItem => ({
  id,
  x: rr(15, 85),
  y: rr(15, 80),
  crack: makeCrack(),
});
function BulletCrack() {
  const box = useRef<HTMLDivElement>(null);
  const items = useSpawn(makeCrackItem, 1800, 3200, 3700, 3, () => shake(box.current));
  return (
    <div className="bc-container" ref={box}>
      {items.map((c) => (
        <CrackSvg
          key={c.id}
          c={c.crack}
          style={{ left: `${c.x}%`, top: `${c.y}%`, rotate: `${c.crack.rot}deg` }}
        />
      ))}
    </div>
  );
}

// ---- 單獨的流彈：紅色光束斜著快速劃過畫面 ----
type Streak = {
  id: number;
  ang: number;
  len: number;
  sx: number;
  sy: number;
  ex: number;
  ey: number;
  dur: number;
};
function makeStreak(id: number): Streak {
  const W = 393;
  const H = 852;
  const ang = rr(0, Math.PI * 2);
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  const px = -dy;
  const py = dx;
  // 沿著「垂直於飛行方向」的位置隨機，確保一定會穿過畫面
  const ext = Math.abs(px) * (W / 2) + Math.abs(py) * (H / 2);
  const off = rr(-ext, ext) * 0.9;
  const reach = 620;
  return {
    id,
    ang,
    len: rr(90, 190),
    sx: -dx * reach + px * off,
    sy: -dy * reach + py * off,
    ex: dx * reach + px * off,
    ey: dy * reach + py * off,
    dur: rr(0.55, 0.95),
  };
}
function BulletStreak() {
  const streaks = useSpawn(makeStreak, 700, 2000, 1000, 3);
  return (
    <div className="bs-container">
      {streaks.map((s) => (
        <i
          key={s.id}
          className="bs"
          style={
            {
              width: s.len,
              rotate: `${s.ang}rad`,
              animationDuration: `${s.dur}s`,
              "--sx": `${s.sx}px`,
              "--sy": `${s.sy}px`,
              "--ex": `${s.ex}px`,
              "--ey": `${s.ey}px`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

// ---- 連動版：子彈飛來 → 命中 → 閃光 → 裂痕 → 畫面震動 ----
type Shot = {
  id: number;
  tx: number; // 命中位置（畫面 %）
  ty: number;
  ang: number; // 子彈飛行方向
  len: number;
  dur: number; // 飛行時間（秒），也是命中的時間
  crack: Crack;
};
const makeShot = (id: number, dur?: number): Shot => ({
  id,
  tx: rr(14, 86),
  ty: rr(14, 84),
  ang: rr(0, Math.PI * 2),
  len: rr(110, 200),
  dur: dur ?? rr(0.35, 0.55),
  crack: makeCrack(),
});
// 一發子彈的畫面：飛行的光束 → 命中閃光 → 裂痕
function ShotView({ s }: { s: Shot }) {
  const dx = Math.cos(s.ang);
  const dy = Math.sin(s.ang);
  // 光束中心停在「彈頭剛好碰到命中點」的位置
  const ex = (-dx * s.len) / 2;
  const ey = (-dy * s.len) / 2;
  const pos = { left: `${s.tx}%`, top: `${s.ty}%` };
  return (
    <Fragment>
      <i
        className="bs hit"
        style={
          {
            ...pos,
            width: s.len,
            rotate: `${s.ang}rad`,
            animationDuration: `${s.dur}s`,
            "--sx": `${ex - dx * 700}px`,
            "--sy": `${ey - dy * 700}px`,
            "--ex": `${ex}px`,
            "--ey": `${ey}px`,
          } as CSSProperties
        }
      />
      <i className="bs-flash" style={{ ...pos, animationDelay: `${s.dur}s` }} />
      <CrackSvg
        c={s.crack}
        style={
          {
            ...pos,
            rotate: `${s.crack.rot}deg`,
            "--hit": `${s.dur}s`,
          } as CSSProperties
        }
      />
    </Fragment>
  );
}

function BulletShot() {
  const box = useRef<HTMLDivElement>(null);
  const shots = useSpawn(makeShot, 1600, 3000, 4400, 3, (s) => {
    window.setTimeout(() => shake(box.current), s.dur * 1000);
  });
  return (
    <div className="bs-container" ref={box}>
      {shots.map((s) => (
        <ShotView key={s.id} s={s} />
      ))}
    </div>
  );
}

// ---- 跟著節拍版：讀「節拍資料檔」，每一拍暗角脈動、每 4 拍打一發，
//      靜音段落安靜下來，音樂重新進來時大爆發 ----
function BulletBeat({ cueUrl, noShots = false }: { cueUrl: string; noShots?: boolean }) {
  const cue = useCue(cueUrl);
  const box = useRef<HTMLDivElement>(null);
  const [shots, setShots] = useState<Shot[]>([]);
  const [flash, setFlash] = useState(0);
  const idRef = useRef(0);
  const flip = useRef(false);
  const quiet = useRef(false);

  const screen = () => box.current?.closest<HTMLElement>(".phone-screen") ?? null;

  // 啟用暗角，離開時清掉
  useEffect(() => {
    const s = screen();
    s?.classList.add("am-vg");
    return () => s?.classList.remove("am-vg", "am-quiet", "beat-a", "beat-b");
  }, []);

  const addShot = (dur: number, big = false) => {
    if (noShots) {
      // 升級版（bulletfx）：不畫隨機裂痕，只保留命中時的震動
      window.setTimeout(() => shake(box.current, big), dur * 1000);
      return;
    }
    const s = makeShot(++idRef.current, dur);
    setShots((prev) => [...prev.slice(-5), s]);
    window.setTimeout(() => shake(box.current, big), dur * 1000);
    window.setTimeout(
      () => setShots((prev) => prev.filter((x) => x.id !== s.id)),
      dur * 1000 + 3800,
    );
  };

  useAudioClock((t, prev) => {
    if (!cue) return;
    const a = prev + CUE_OFFSET;
    const b = t + CUE_OFFSET;
    const s = screen();

    // 每一拍：暗角脈動一下（a、b 兩個動畫輪流，才能每拍重新開始）
    if (s && crossed(cue.beats, a, b).length) {
      flip.current = !flip.current;
      s.classList.remove("beat-a", "beat-b");
      s.classList.add(flip.current ? "beat-a" : "beat-b");
    }

    // 靜音段落：暗角淡掉、整個安靜下來
    const q = cue.breaks.some(([x, y]) => t >= x && t < y);
    if (q !== quiet.current) {
      quiet.current = q;
      s?.classList.toggle("am-quiet", q);
    }

    // 每 4 拍打一發：子彈要「提早 dur 秒」出發，才能剛好在拍子上命中
    const dur = 0.45;
    const nShots = crossed(cue.accents, a + dur, b + dur).length;
    for (let i = 0; i < nShots; i++) addShot(dur);

    // 音樂重新進來：全畫面閃光、強烈震動、同時好幾發
    if (crossed(cue.drops, a, b).length) {
      setFlash((n) => n + 1);
      shake(box.current, true);
      for (let i = 0; i < 5; i++) addShot(rr(0.2, 0.5), true);
    }
  });

  return (
    <div className="bs-container" ref={box}>
      {shots.map((s) => (
        <ShotView key={s.id} s={s} />
      ))}
      {flash > 0 && <div key={flash} className="drop-flash" />}
    </div>
  );
}

// ---- 紅色暗角：鋪在「整個手機畫面」上（含狀態列、Home 條），所以全頁顏色一致 ----
function Vignette() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const screen = ref.current?.closest<HTMLElement>(".phone-screen");
    screen?.classList.add("am-vg");
    return () => screen?.classList.remove("am-vg");
  }, []);
  return <span ref={ref} />;
}

// ======================================================================
// 桜月：櫻花瓣飄落（sakura）＋ 月光（moon）
// 用法：music.json 的 meta 寫 "effect": "sakura,moon"
//   sakura = 花瓣一直慢慢飄落；每隔一陣子吹起一陣風，大量花瓣斜斜飛過畫面
//   moon   = 畫面上方一輪柔和發光的月亮
// ======================================================================

// 花瓣的形狀（上緣有一個小缺口）
const PETAL = "M10 22 C3 19 1 11 5 5 C7 2 9 4 10 6 C11 4 13 2 15 5 C19 11 17 19 10 22 Z";
// 花瓣顏色（淡淡的粉色，差別很小）
const PETAL_COLORS = ["#ffd3de", "#ffc8d6", "#ffdbe5", "#fcc2d2", "#ffd0dc"];

function PetalSvg({ color }: { color: string }) {
  return (
    <svg className="sk-svg" viewBox="0 0 20 24" style={{ color }}>
      <path d={PETAL} fill="currentColor" />
    </svg>
  );
}

// 一陣風：一群花瓣從一側快速飛到另一側
type GustPetal = {
  y: number;
  size: number;
  dx: number;
  dy: number;
  delay: number;
  dur: number;
  color: string;
};
type Gust = { id: number; dir: 1 | -1; petals: GustPetal[] };
function makeGust(id: number): Gust {
  const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
  const petals = Array.from({ length: 26 }, (_, i) => ({
    y: rr(-5, 75),
    size: rr(8, 17),
    dx: dir * rr(520, 640),
    dy: rr(120, 420),
    delay: rr(0, 1.4),
    dur: rr(2.2, 3.6),
    color: PETAL_COLORS[i % PETAL_COLORS.length],
  }));
  return { id, dir, petals };
}

function Sakura() {
  // 一直飄落的花瓣：32 片，位置、大小、速度都不同
  const base = Array.from({ length: 32 }, (_, i) => ({
    left: (i * 37 + 9) % 100,
    size: 7 + ((i * 7) % 6) * 2, // 7~17px
    fall: 11 + ((i * 5) % 9), // 掉落一輪要幾秒
    delay: -((i * 3.7) % 18),
    sway: 3 + ((i * 3) % 4),
    swayAmp: 24 + ((i * 11) % 40),
    spin: 4 + ((i * 3) % 6),
    color: PETAL_COLORS[i % PETAL_COLORS.length],
  }));
  const gusts = useSpawn(makeGust, 9000, 15000, 6500, 2, undefined, 4000);
  return (
    <div className="sk-container">
      {base.map((p, i) => (
        <i
          key={i}
          className="sk"
          style={
            {
              left: `${p.left}%`,
              width: p.size,
              height: p.size * 1.2,
              animationDuration: `${p.fall}s, ${p.sway}s`,
              animationDelay: `${p.delay}s, ${-i}s`,
              "--amp": `${p.swayAmp}px`,
              "--spin": `${p.spin}s`,
              "--flip": `${1.6 + ((i * 3) % 4) * 0.5}s`,
            } as CSSProperties
          }
        >
          <PetalSvg color={p.color} />
        </i>
      ))}
      {gusts.map((g) =>
        g.petals.map((p, i) => (
          <i
            key={`${g.id}-${i}`}
            className="sk-gust"
            style={
              {
                top: `${p.y}%`,
                left: g.dir > 0 ? "-8%" : "108%",
                width: p.size,
                height: p.size * 1.2,
                animationDuration: `${p.dur}s`,
                animationDelay: `${p.delay}s`,
                "--dx": `${p.dx}px`,
                "--dy": `${p.dy}px`,
                "--spin": `${rr(0.8, 1.8)}s`,
                "--flip": `${rr(0.4, 0.9)}s`,
              } as CSSProperties
            }
          >
            <PetalSvg color={p.color} />
          </i>
        )),
      )}
    </div>
  );
}

function Moon() {
  return (
    <div className="moon-container">
      <div className="moon-halo" />
      <div className="moon" />
    </div>
  );
}

// ======================================================================
// 蠟燭（candle）：Unhappy birthday 構文
// 用法：music.json 的 meta 寫
//   "effect": "candle", "cue": "/applemusic/unhappy.cue.json"
// 畫面：燈「啪」一聲關掉 → 封面中央亮起搖晃的燭光，灰色彩帶慢慢掉
//   主歌：淡淡的「Happy birthday」一句句浮上來、一個字一個字消失
//   副歌：封面四周亮起一圈小火焰、火光像不安的呼吸，浮上來的句子變成「Unhappy…」
//         （開頭的 Un 會閃一下）；副歌結束被一口氣吹滅，中間的火被吹歪
//   拉炮那一句：兩邊「啪」地噴出彩帶，馬上褪成灰色、軟軟垂下來
//   最後一段副歌：小火焰一根根熄掉，只剩一根；
//   最後一句：封面上「Unhappy birthday to me」的 Un 碎掉、變成「Happy birthday to me」，火猛然亮起
//   音樂停止：火被吹熄、一縷白煙，再慢慢重新點亮；暫停時火焰與動畫都凝住
// 所有時間（吹歪、吹熄、副歌、拉炮、最後一句）都寫在 cue 檔，見 amCandle.ts 開頭的說明
// ======================================================================

// 掉落的彩帶、紙花的顏色（灰、黑灰、暗紅）
const DEBRIS_COLORS = ["#A4378A", "#0073C6", "#d63030", "#9a9aa0"];
// 拉炮彩帶一開始的顏色（會很快褪成灰色）
const POP_COLORS = ["#c9a14a", "#b4527a", "#4c8fb8", "#a8a8ad"];

function CandleText({ ev }: { ev: CTextEv }) {
  const chars = Array.from(ev.text);
  const step = 2.6 / chars.length; // 字與字消失的間隔
  const un = ev.kind === "un";
  return (
    <div className="cd-text" style={{ left: `${f1(ev.x)}%`, top: `${f1(ev.y)}%`, fontSize: ev.size }}>
      {chars.map((ch, i) => (
        <b
          key={i}
          className={un && i < 2 ? "cd-un" : undefined}
          style={{ "--d": `${f1(3.4 + i * step)}s` } as CSSProperties}
        >
          {ch}
        </b>
      ))}
    </div>
  );
}

// 掉在地上、飄下來的彩帶與紙花：24 片
function CandleDebris() {
  const bits = Array.from({ length: 24 }, (_, i) => {
    const dot = i % 3 === 0;
    return {
      left: (i * 41 + 7) % 100,
      w: dot ? 6 : 5 + ((i * 3) % 3),
      h: dot ? 6 : 14 + ((i * 5) % 10),
      dot,
      fall: 16 + ((i * 7) % 12), // 掉一輪要幾秒（越大越慢）
      delay: -((i * 5.3) % 24),
      amp: 14 + ((i * 9) % 26),
      spin: 3 + ((i * 3) % 5),
      color: DEBRIS_COLORS[i % DEBRIS_COLORS.length],
    };
  });
  return (
    <>
      {bits.map((b, i) => (
        <span
          key={i}
          className="cd-bit"
          style={
            {
              left: `${b.left}%`,
              width: b.w,
              height: b.h,
              color: b.color,
              animationDuration: `${b.fall}s, ${4 + (i % 4)}s`,
              animationDelay: `${b.delay}s, ${-i}s`,
              "--amp": `${b.amp}px`,
              "--spin": `${b.spin}s`,
            } as CSSProperties
          }
        >
          <i style={b.dot ? { borderRadius: "50%" } : undefined} />
        </span>
      ))}
    </>
  );
}

// 拉炮：左右兩邊各噴一把彩帶，往中間飛一下就軟掉、褪成灰色垂下來
const POP_BITS = Array.from({ length: 44 }, (_, i) => {
  const r = (k: number) => {
    const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };
  const side = i % 2 ? 1 : -1; // -1 = 左邊的拉炮，1 = 右邊的
  return {
    side,
    dx: -side * (50 + r(1) * 170), // 往中間噴
    up: 200 + r(2) * 190, // 衝多高
    down: 90 + r(3) * 170, // 最後垂到起點下面多少
    w: 4 + r(4) * 4,
    h: 10 + r(5) * 12,
    rot: (r(6) - 0.5) * 900,
    color: POP_COLORS[i % POP_COLORS.length],
    dur: 3.4 + r(7) * 1.6,
  };
});

function CandlePop() {
  return (
    <>
      {POP_BITS.map((b, i) => (
        <span
          key={i}
          className="cd-pb"
          style={
            {
              left: b.side < 0 ? "7%" : "93%",
              top: "84%",
              "--dx": `${f1(b.dx)}px`,
              "--up": `${f1(-b.up)}px`,
              "--dn": `${f1(b.down)}px`,
              "--rot": `${f1(b.rot)}deg`,
              "--dur": `${f1(b.dur)}s`,
            } as CSSProperties
          }
        >
          <i style={{ width: b.w, height: b.h, color: b.color }} />
        </span>
      ))}
    </>
  );
}

type Smoke = { id: number; x: number; y: number; big: boolean };

// 封面四周的小火焰座標：沿著封面外面一圈的長方形等距排開（從正上方開始，順時針）
function perimPoint(d: number, W: number, H: number): [number, number] {
  const per = 2 * (W + H);
  let s = (((d + W / 2) % per) + per) % per;
  if (s < W) return [s, 0];
  s -= W;
  if (s < H) return [W, s];
  s -= H;
  if (s < W) return [W - s, H];
  s -= W;
  return [0, H - s];
}

function Candle({ cueUrl }: { cueUrl: string }) {
  const cue = useCue<CandleCue>(cueUrl);
  const { playing } = usePlayer();
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const cueRef = useRef(cue);
  cueRef.current = cue;
  const plan = useMemo(() => planTexts(cue), [cue]);
  const planRef = useRef(plan);
  planRef.current = plan;
  const box = useRef<HTMLDivElement>(null);
  const idRef = useRef(0);
  const ringRef = useRef<HTMLDivElement>(null);
  const finalRef = useRef<HTMLDivElement>(null);
  const [smokes, setSmokes] = useState<Smoke[]>([]);
  const [pops, setPops] = useState<number[]>([]);
  const [shards, setShards] = useState<{ id: number; x: number; y: number; src: string }[]>([]);
  const haloRef = useRef<HTMLDivElement>(null);
  const [texts, setTexts] = useState<CTextEv[]>([]);
  const [screenEl, setScreenEl] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const el = box.current;
    const screen = el?.closest<HTMLElement>(".phone-screen") ?? null;
    if (!el || !screen) return;
    screen.classList.add("am-cd"); // 啪：整個畫面變暗
    setScreenEl(screen);

    // 白煙從封面上緣冒出來
    const puff = (big: boolean) => {
      // 座標是相對於整個手機畫面（煙要畫在黑暗的上面，才看得到）
      const er = screen.getBoundingClientRect();
      const sx = er.width / (screen.offsetWidth || 1);
      let x = screen.offsetWidth / 2;
      let y = screen.offsetHeight * 0.3;
      const cover = screen.querySelector<HTMLElement>(".am-np-cover");
      if (cover) {
        const r = cover.getBoundingClientRect();
        x = (r.left + r.width / 2 - er.left) / sx;
        y = (r.top + r.height * 0.3 - er.top) / sx;
      }
      const s: Smoke = { id: ++idRef.current, x, y, big };
      setSmokes((prev) => [...prev.slice(-3), s]);
      window.setTimeout(
        () => setSmokes((prev) => prev.filter((v) => v.id !== s.id)),
        big ? 7000 : 4200,
      );
    };

    // 拉炮：噴一把彩帶，6 秒後收掉
    const pop = () => {
      const id = ++idRef.current;
      setPops((prev) => [...prev.slice(-1), id]);
      window.setTimeout(() => setPops((prev) => prev.filter((v) => v !== id)), 6000);
    };

    // 愛心按鈕的位置（相對於整個手機畫面）
    const heartPos = (h: HTMLElement) => {
      const er = screen.getBoundingClientRect();
      const sx = er.width / (screen.offsetWidth || 1);
      const r = h.getBoundingClientRect();
      return { x: (r.left + r.width / 2 - er.left) / sx, y: (r.top + r.height / 2 - er.top) / sx };
    };
    const born = performance.now();
    let last = born;
    let nt = 0; // 火焰搖晃用的時鐘，暫停時不走，火就凝住
    let prevT = playerTime() + CUE_OFFSET;
    let textKey = "";
    let raf = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (playingRef.current) nt += dt;
      const t = playerTime() + CUE_OFFSET;
      const c = cueRef.current;

      // 吹歪開始、吹熄的瞬間：冒煙；拉炮的瞬間：噴彩帶
      if (c) {
        if (c.out && crossed(c.out, prevT, t).length) puff(true);
        if (c.bend && crossed(c.bend.map((b) => b[0]), prevT, t).length) puff(false);
        if (c.pops && crossed(c.pops, prevT, t).length) pop();
      }
      prevT = t;

      // 浮上來的句子：照時間表，現在該出現哪幾句（拖動進度條也會對）
      const act = activeTexts(planRef.current, t);
      const key = act.map((e) => e.id).join(",");
      if (key !== textKey) {
        textKey = key;
        setTexts(act);
      }

      const flame = flameAt(t, (now - born) / 1000, nt, c);

      // 光源放在封面中央；順便量出封面位置（小火焰、最後一句都跟著封面）
      let cx = 50;
      let cy = 38;
      const cover = screen.querySelector<HTMLElement>(".am-np-cover");
      const sr = screen.getBoundingClientRect();
      const sx = sr.width / (screen.offsetWidth || 1);
      let cl = 0;
      let ct = 0;
      let cw = 0;
      let ch = 0;
      if (cover && sr.width) {
        const r = cover.getBoundingClientRect();
        cx = ((r.left + r.width / 2 - sr.left) / sr.width) * 100;
        cy = ((r.top + r.height / 2 - sr.top) / sr.height) * 100;
        cl = (r.left - sr.left) / sx;
        ct = (r.top - sr.top) / sx;
        cw = r.width / sx;
        ch = r.height / sx;
      }
      const L = flame.level;
      const st = screen.style;
      st.setProperty("--cd-x", f1(cx + flame.lean) + "%");
      st.setProperty("--cd-y", f1(cy) + "%");
      st.setProperty("--cd-r", f1(420 * Math.pow(L, 0.75)) + "px"); // 光照範圍（副歌時跟著呼吸）
      st.setProperty("--cd-a", (0.95 - 0.31 * Math.min(1, L)).toFixed(3)); // 暗處有多暗
      st.setProperty("--cd-i", L.toFixed(3)); // 暖色光暈的強度

      // 封面四周的小火焰
      const ringEl = ringRef.current;
      if (ringEl && cw) {
        const ring = ringAt(t, nt, c);
        const pad = 24;
        const W = cw + pad * 2;
        const H = ch + pad * 2;
        const per = 2 * (W + H);
        for (let i = 0; i < ring.length; i++) {
          const node = ringEl.children[i] as HTMLElement | undefined;
          if (!node) continue;
          const [px, py] = perimPoint((i / ring.length) * per, W, H);
          node.style.transform = `translate(${f1(cl - pad + px)}px, ${f1(ct - pad + py)}px)`;
          const fl = node.firstElementChild as HTMLElement | null;
          if (fl) {
            fl.style.opacity = ring[i].o.toFixed(3);
            fl.style.transform = `rotate(${f1(ring[i].lean)}deg) scale(${ring[i].s.toFixed(3)})`;
          }
        }
      }

      // 最後一句
      const fin = finalRef.current;
      if (fin) {
        const f = finalAt(t, c);
        fin.style.opacity = f.op.toFixed(3);
        fin.style.left = `${f1(cl + cw / 2)}px`;
        fin.style.top = `${f1(ct + ch / 2)}px`;
        fin.classList.toggle("flipped", f.flipped);
      }

      // 愛心按鈕：music.json 的 egg 設成 /ubh2.png（笑臉），這裡讓它跟著歌詞換臉：
      // 副歌＝哭臉（ubh1），其他＝笑臉（ubh2）；每次換臉彈一下。最後一句 Un 碎掉那一刻變回笑臉
      const heart = screen.querySelector<HTMLImageElement>(".am-np-heart img");
      if (heart) {
        if (!heart.dataset.ubh) {
          heart.dataset.ubh = heart.src;
          heart.style.width = "40px";
          heart.style.height = "40px";
          for (const n of [1, 2]) new Image().src = heart.src.replace(/ubh[12]/, `ubh${n}`); // 先載入，換臉不會閃
        }
        const face = (c?.chorus ?? []).some(([x, y]) => t >= x && t < y) ? 1 : 2;
        if (heart.dataset.face !== String(face)) {
          const first = heart.dataset.face === undefined;
          heart.dataset.face = String(face);
          const oldSrc = heart.src;
          heart.src = (heart.dataset.ubh as string).replace(/ubh[12]/, `ubh${face}`);
          if (!first) {
            heart.classList.remove("cd-heart-pop", "cd-heart-in");
            void heart.offsetWidth; // 讓動畫可以重新播放
            if (face === 1) {
              // 笑臉碎掉：碎片往四周飛、掉下去，哭臉稍後浮出來
              const p = heartPos(heart);
              const id = ++idRef.current;
              setShards((prev) => [...prev.slice(-1), { id, x: p.x, y: p.y, src: oldSrc }]);
              window.setTimeout(() => setShards((prev) => prev.filter((v) => v.id !== id)), 1200);
              heart.classList.add("cd-heart-in");
            } else {
              heart.classList.add("cd-heart-pop");
            }
            // 最後一句 Un 碎掉、哭臉變回笑臉的那一刻：暖色光暈從愛心擴散出去
            const halo = haloRef.current;
            if (halo && face === 2 && c?.flip != null && Math.abs(t - c.flip) < 2) {
              const p = heartPos(heart);
              halo.style.left = `${f1(p.x)}px`;
              halo.style.top = `${f1(p.y)}px`;
              halo.classList.remove("go");
              void halo.offsetWidth;
              halo.classList.add("go");
            }
          }
        }
        // 燈被吹熄時，臉跟著暗下去；火慢慢重新點亮時再亮回來
        const dim = 0.28 + 0.72 * Math.min(1, L);
        heart.style.filter = dim < 0.995 ? `brightness(${dim.toFixed(3)})` : "";
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      const heart = screen.querySelector<HTMLImageElement>(".am-np-heart img");
      if (heart && heart.dataset.ubh) {
        heart.style.filter = "";
        heart.src = heart.dataset.ubh;
        heart.style.width = "32px";
        heart.style.height = "32px";
        heart.classList.remove("cd-heart-pop", "cd-heart-in");
        delete heart.dataset.ubh;
        delete heart.dataset.face;
      }
      screen.classList.remove("am-cd");
      ["--cd-x", "--cd-y", "--cd-r", "--cd-a", "--cd-i"].forEach((k) =>
        screen.style.removeProperty(k),
      );
    };
  }, []);

  const paused = playing ? "" : " cd-paused";
  return (
    <div className={"cd-container" + paused} ref={box}>
      <CandleDebris />
      {texts.map((e) => (
        <CandleText key={e.id} ev={e} />
      ))}
      {screenEl &&
        createPortal(
          <>
            <div className="cd-glow" />
            <div className={"cd-fx-layer" + paused}>
              <div className="cd-ring" ref={ringRef}>
                {Array.from({ length: RING_N }, (_, i) => (
                  <div key={i} className="cd-rf">
                    <i />
                  </div>
                ))}
              </div>
              {pops.map((id) => (
                <CandlePop key={id} />
              ))}
              <div ref={haloRef} className="cd-halo" />
              {shards.map((sh) => (
                <div key={sh.id} className="cd-shatter" style={{ left: sh.x, top: sh.y }}>
                  {Array.from({ length: 6 }, (_, i) => {
                    const a0 = (i / 6) * Math.PI * 2;
                    const a1 = ((i + 1) / 6) * Math.PI * 2;
                    const mid = (a0 + a1) / 2;
                    const pt = (a: number) => `${Math.round(50 + Math.cos(a) * 90)}% ${Math.round(50 + Math.sin(a) * 90)}%`;
                    return (
                      <i
                        key={i}
                        style={
                          {
                            backgroundImage: `url("${sh.src}")`,
                            clipPath: `polygon(50% 50%, ${pt(a0)}, ${pt(a1)})`,
                            "--dx": `${Math.round(Math.cos(mid) * (14 + (i % 3) * 5))}px`,
                            "--dy": `${Math.round(Math.sin(mid) * (14 + (i % 3) * 5)) + 34}px`,
                            "--rot": `${(i % 2 ? 1 : -1) * (40 + i * 22)}deg`,
                          } as CSSProperties
                        }
                      />
                    );
                  })}
                </div>
              ))}
              <div className="cd-final" ref={finalRef}>
                <span className="cd-fu">Un</span>
                <span className="cd-fh">
                  <b className="lo">h</b>
                  <b className="up">H</b>
                </span>
                <span>appy birthday to me</span>
              </div>
            </div>
            <div className={"cd-smoke-layer" + paused}>
              {smokes.map((s) => (
                <div
                  key={s.id}
                  className={"cd-smoke" + (s.big ? " big" : "")}
                  style={{ left: s.x, top: s.y }}
                >
                  {Array.from({ length: s.big ? 7 : 3 }, (_, i) => (
                    <i
                      key={i}
                      style={{ "--i": i, "--sw": `${(i % 2 ? -1 : 1) * (8 + i * 5)}px` } as CSSProperties}
                    />
                  ))}
                </div>
              ))}
            </div>
          </>,
          screenEl,
        )}
    </div>
  );
}

// ======================================================================
// 明天（tomorrow）：I want tomorrow to come
// 用法：music.json 的 meta 寫
//   "effect": "tomorrow", "cue": "/applemusic/tomorrow.cue.json"
// 畫面：深夜星空、小時鐘從 23:59 走起 → 走到 00:00 的瞬間「轟」一下換檔
//       （星星被拉成光線、封面放大、天空變亮）→ 時鐘快轉，每個段落浮現樂章編號
//       → 轉調後晨光從底部升起，天亮、文字變深色 → 暫停時時鐘與星星凝住、畫面稍暗
// 換檔、章節、天亮的時間寫在 cue 檔（midnight / chapters / sunStart / dawnEnd）
// ======================================================================

const TW_STARS = Array.from({ length: 46 }, (_, i) => ({
  x: (i * 53 + 11) % 100,
  y: (i * 37 + 5) % 100,
  s: 1 + ((i * 7) % 4) * 0.55, // 星星大小 1~2.7px
  tw: 5 + ((i * 3) % 5), // 閃一輪要幾秒（越大越慢）
  delay: -((i * 1.7) % 9),
}));

type TwStreak = { a: number; d0: number; len: number; delay: number; dur: number };
type TwWarp = { id: number; x: number; y: number; streaks: TwStreak[] };
const makeStreaks = (): TwStreak[] =>
  Array.from({ length: 64 }, (_, i) => ({
    a: (i * 137.5) % 360,
    d0: rr(20, 70),
    len: rr(14, 40),
    delay: rr(0, 0.35),
    dur: rr(0.9, 1.5),
  }));

const pad2 = (n: number) => String(n).padStart(2, "0");
const dayText = (d: Date) =>
  `${d.toLocaleDateString("en-US", { weekday: "short" }).toUpperCase()} ${pad2(d.getMonth() + 1)}.${pad2(d.getDate())}`;

function Tomorrow({ cueUrl }: { cueUrl: string }) {
  const cue = useCue<DawnCue>(cueUrl);
  const { playing } = usePlayer();
  const cueRef = useRef(cue);
  cueRef.current = cue;
  const box = useRef<HTMLDivElement>(null);
  const clockRef = useRef<HTMLSpanElement>(null);
  const dateRef = useRef<HTMLSpanElement>(null);
  const idRef = useRef(0);
  const [chapter, setChapter] = useState("");
  const [warp, setWarp] = useState<TwWarp | null>(null);

  // 暫停：時鐘與星星凝住（動畫停）、畫面稍微變暗
  useEffect(() => {
    const s = box.current?.closest<HTMLElement>(".phone-screen");
    s?.classList.toggle("tw-paused", !playing);
  }, [playing]);

  useEffect(() => {
    const el = box.current;
    const screen = el?.closest<HTMLElement>(".phone-screen") ?? null;
    const np = el?.closest<HTMLElement>(".am-np") ?? null;
    if (!el || !screen || !np) return;
    screen.classList.add("am-tw");
    const cover = np.querySelector<HTMLElement>(".am-np-cover");

    const today = new Date();
    const tomorrow = new Date(today.getTime() + 86400000);
    const born = performance.now();
    let prevT = playerTime() + CUE_OFFSET;
    let lastCh = "";
    let lastClock = "";
    let lastDate = "";
    let lastLight: boolean | null = null;
    let raf = 0;
    let warpTimer = 0;

    const loop = (now: number) => {
      const age = (now - born) / 1000;
      const t = playerTime() + CUE_OFFSET;
      const c = cueRef.current;
      const mid = c?.midnight ?? 59;
      const sky = skyAt(t, c);

      const st = screen.style;
      st.setProperty("--tw-top", sky.top);
      st.setProperty("--tw-bot", sky.bottom);
      st.setProperty("--tw-sun", sky.sun.toFixed(3));
      st.setProperty("--tw-stars", sky.stars.toFixed(3));
      if (sky.light !== lastLight) {
        lastLight = sky.light;
        screen.classList.toggle("am-tw-dark", sky.light); // 天亮了：文字改深色
      }

      // 封面：一開始慢慢浮現；換檔的瞬間放大一下再縮回來
      if (cover) {
        const k = Math.min(1, age / 3);
        cover.style.opacity = String(k * k * (3 - 2 * k));
        const d = t - mid;
        cover.style.scale = c && d >= 0 ? String(1 + 0.14 * Math.exp(-d / 0.7)) : "1";
      }

      // 時鐘與日期
      const ct = c ? clockText(t, c) : "";
      if (ct !== lastClock && clockRef.current) {
        lastClock = ct;
        clockRef.current.textContent = ct;
      }
      const dt = c ? dayText(t >= mid ? tomorrow : today) : "";
      if (dt !== lastDate && dateRef.current) {
        lastDate = dt;
        dateRef.current.textContent = dt;
      }

      // 樂章編號
      const ch = chapterAt(t, c);
      if (ch !== lastCh) {
        lastCh = ch;
        setChapter(ch);
      }

      // 換檔：星星被拉成光線往外飛
      if (c && crossed([c.midnight], prevT, t).length) {
        const er = np.getBoundingClientRect();
        const sx = er.width / (np.offsetWidth || 1);
        let x = np.offsetWidth / 2;
        let y = np.offsetHeight * 0.38;
        if (cover) {
          const r = cover.getBoundingClientRect();
          x = (r.left + r.width / 2 - er.left) / sx;
          y = (r.top + r.height / 2 - er.top) / sx;
        }
        setWarp({ id: ++idRef.current, x, y, streaks: makeStreaks() });
        window.clearTimeout(warpTimer);
        warpTimer = window.setTimeout(() => setWarp(null), 2400);
      }
      prevT = t;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(warpTimer);
      screen.classList.remove("am-tw", "am-tw-dark", "tw-paused");
      ["--tw-top", "--tw-bot", "--tw-sun", "--tw-stars"].forEach((k) =>
        screen.style.removeProperty(k),
      );
      if (cover) {
        cover.style.removeProperty("opacity");
        cover.style.removeProperty("scale");
      }
    };
  }, []);

  const paused = playing ? "" : " cd-paused";
  return (
    <>
      <div className="tw-sun" />
      <div className={"tw-stars" + (warp ? " zoom" : "") + paused}>
        {TW_STARS.map((s, i) => (
          <i
            key={i}
            style={{
              left: `${s.x}%`,
              top: `${s.y}%`,
              width: s.s,
              height: s.s,
              animationDuration: `${s.tw}s`,
              animationDelay: `${s.delay}s`,
            }}
          />
        ))}
      </div>
      <div className={"tw-container" + paused} ref={box}>
        <div className="tw-hud">
          <span className="tw-clock" ref={clockRef} />
          <span className="tw-date" ref={dateRef} />
        </div>
        {chapter && (
          <div key={chapter} className="tw-chap">
            {chapter}
          </div>
        )}
        {warp && (
          <div key={warp.id} className="tw-warp">
            <div className="tw-flash" />
            {warp.streaks.map((s, i) => (
              <i
                key={i}
                className="tw-streak"
                style={
                  {
                    left: warp.x,
                    top: warp.y,
                    "--a": `${f1(s.a)}deg`,
                    "--d0": `${f1(s.d0)}px`,
                    "--len": f1(s.len),
                    "--delay": `${f1(s.delay)}s`,
                    "--dur": `${f1(s.dur)}s`,
                  } as CSSProperties
                }
              />
            ))}
          </div>
        )}
      </div>
    </>
  );
}

// ======================================================================
// BAN：「この曲は制限されています」
//   "effect": "ban", "cue": "/applemusic/ban.cue.json"
// 開場：警告畫面擋住播放頁，按「それでも再生」才會碎開並開始播放
// 播放中：硬白光＋封鎖膠帶＋飄浮的問號，重擊時閃白、封面猛放大；中段配色換深紅
// 高潮：膠帶被扯斷飛走、問號炸開。暫停：禁止符號淡淡蓋在封面上
// ======================================================================
const BAN_QM = Array.from({ length: 16 }, (_, i) => ({
  x: (i * 37 + 9) % 88,
  y: 18 + ((i * 29) % 62),
  s: 16 + (i % 4) * 9,
  d: 6 + (i % 5) * 1.2,
  o: -i * 0.9,
  dx: (((i * 53) % 90) - 45) * 5,
  dy: (((i * 31) % 80) - 40) * 5,
}));

function BanSymbol() {
  return (
    <svg viewBox="0 0 100 100" className="bn-sym" aria-hidden="true">
      <circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" strokeWidth="9" />
      <line x1="22" y1="78" x2="78" y2="22" stroke="currentColor" strokeWidth="9" strokeLinecap="round" />
    </svg>
  );
}

function BanGateFace({ onGo }: { onGo?: () => void }) {
  return (
    <div className="bn-face">
      <BanSymbol />
      <b>この曲は制限されています</b>
      <small>BAN</small>
      <button type="button" onClick={onGo}>
        それでも再生
      </button>
    </div>
  );
}

function Ban({ cueUrl }: { cueUrl: string }) {
  const cueData = useCue<BanCue>(cueUrl);
  const { playing } = usePlayer();
  const cueRef = useRef<BanCue>(DEFAULT_BAN_CUE);
  cueRef.current = cueData ?? DEFAULT_BAN_CUE;
  const box = useRef<HTMLDivElement>(null);
  // 剛開始播放（0 秒附近）才出現警告畫面；中途回到播放頁不會再擋
  const [gate, setGate] = useState<"on" | "break" | "off">(() => (playerTime() < 2 ? "on" : "off"));
  const gateRef = useRef(gate);
  gateRef.current = gate;

  useEffect(() => {
    if (gateRef.current === "on") playerToggle(); // 先暫停，等玩家按按鈕
  }, []);

  const go = () => {
    if (gateRef.current !== "on") return;
    setGate("break");
    playerToggle();
    window.setTimeout(() => setGate("off"), 1000);
  };

  useEffect(() => {
    const el = box.current;
    const screen = el?.closest<HTMLElement>(".phone-screen") ?? null;
    const np = el?.closest<HTMLElement>(".am-np") ?? null;
    if (!el || !screen || !np) return;
    screen.classList.add("am-tw");
    const cover = np.querySelector<HTMLElement>(".am-np-cover");
    let raf = 0;
    const loop = () => {
      const t = playerTime() + CUE_OFFSET;
      const s = banAt(t, cueRef.current);
      const st = screen.style;
      st.setProperty("--tw-top", s.top);
      st.setProperty("--tw-bot", s.bottom);
      const es = el.style;
      es.setProperty("--bn-hit", s.hit.toFixed(3));
      es.setProperty("--bn-bar", s.bar.toFixed(3));
      es.setProperty("--bn-tapein", s.tapeIn.toFixed(3));
      es.setProperty("--bn-fly", s.tapeFly.toFixed(3));
      es.setProperty("--bn-qm", s.qm.toFixed(3));
      es.setProperty("--bn-scat", s.scat.toFixed(3));
      es.setProperty("--bn-outro", s.outro.toFixed(3));
      es.setProperty("--bn-ended", s.ended.toFixed(3));
      es.setProperty("--bn-red", s.red.toFixed(3));
      if (cover) {
        const k = 1 + 0.075 * s.hit + 0.025 * s.bar + 0.1 * s.boom;
        cover.style.scale = k > 1.001 ? k.toFixed(4) : "";
      }
      bnUpdate(el, np, t, cueRef.current, s);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      screen.classList.remove("am-tw");
      ["--tw-top", "--tw-bot"].forEach((k) => screen.style.removeProperty(k));
      if (cover) cover.style.scale = "";
    };
  }, []);

  const paused = !playing && gate === "off";
  return (
    <div ref={box} className={`bn${paused ? " bn-paused" : ""}`}>
      <div className="bn-spot" />
      <div className="bn-tape bn-tape-a" />
      <div className="bn-tape bn-tape-b" />
      <div className="bn-qms">
        {BAN_QM.map((q, i) => (
          <span
            key={i}
            style={
              {
                left: `${q.x}%`,
                top: `${q.y}%`,
                fontSize: q.s,
                "--d": `${q.d}s`,
                "--o": `${q.o}s`,
                "--dx": `${q.dx}px`,
                "--dy": `${q.dy}px`,
              } as CSSProperties
            }
          >
            ?
          </span>
        ))}
      </div>
      {Array.from({ length: stampCount(cueRef.current) }, (_, i) => (
        <div key={i} className="bn-st" style={{ opacity: 0 }}>
          <BanSymbol />
        </div>
      ))}
      <div className="bn-xa" />
      <div className="bn-xb" />
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="bn-cb" />
      ))}
      <div className="bn-tb" />
      <div className="bn-ab" />
      <div className="bn-flash" />
      <div className="bn-mark">
        <BanSymbol />
      </div>
      {gate !== "off" && (
        <div className={`bn-gate${gate === "break" ? " bn-break" : ""}`}>
          <div className="bn-half bn-l">
            <BanGateFace onGo={go} />
          </div>
          <div className="bn-half bn-r">
            <BanGateFace onGo={go} />
          </div>
        </div>
      )}
    </div>
  );
}

// ======================================================================
// UDAGAWA GENERATION：馬戲團舞台 × 澀谷拍貼
//   "effect": "udagawa", "cue": "/applemusic/udagawa.cue.json"
// 開場：紅白布幕拉開、聚光燈「咚」打在封面 → 燈泡招牌亮起 → 畫面翻成鮮豔漸層、封面被貼上貼紙
// 播放中：漸層流動、封面跟拍子彈、封面四周跑燈、底部跑馬燈。到點時兩側射出彩帶禮炮
// 「れなぁ砲」：一門小大砲把愛心射出去。暫停：白光快門＋拍貼框定格。放完：布幕拉上、招牌熄滅
// ======================================================================
type UdBurst = { id: number };
const UD_COLORS = ["#e63946", "#ffd166", "#3a86ff", "#ffffff", "#ff6fa8", "#5ee0b0"];
const UD_STICKERS: { t: string; bg: string; fg: string; x: number; y: number; r: number }[] = [
  { t: "★", bg: "#ffd166", fg: "#7a4a00", x: -5, y: -6, r: -14 },
  { t: "♥", bg: "#ff6fa8", fg: "#fff", x: 84, y: -7, r: 12 },
  { t: "UDA", bg: "#3a86ff", fg: "#fff", x: -7, y: 84, r: 9 },
  { t: "✿", bg: "#5ee0b0", fg: "#06503a", x: 87, y: 86, r: -11 },
];

function Udagawa({ cueUrl }: { cueUrl: string }) {
  const cueData = useCue<UdCue>(cueUrl);
  const { playing } = usePlayer();
  const cueRef = useRef<UdCue>(DEFAULT_UD_CUE);
  cueRef.current = cueData ?? DEFAULT_UD_CUE;
  const box = useRef<HTMLDivElement>(null);
  const idRef = useRef(0);
  const [bursts, setBursts] = useState<UdBurst[]>([]);
  const [cannon, setCannon] = useState<UdBurst | null>(null);
  const [snap, setSnap] = useState(0);
  const wasPlaying = useRef(playing);

  // 暫停：白光快門一閃
  useEffect(() => {
    if (wasPlaying.current && !playing) setSnap((n) => n + 1);
    wasPlaying.current = playing;
  }, [playing]);

  useEffect(() => {
    const el = box.current;
    const screen = el?.closest<HTMLElement>(".phone-screen") ?? null;
    const np = el?.closest<HTMLElement>(".am-np") ?? null;
    if (!el || !screen || !np) return;
    screen.classList.add("am-tw");
    const cover = np.querySelector<HTMLElement>(".am-np-cover");
    let prevT = playerTime() + CUE_OFFSET;
    let raf = 0;
    let frame = 0;
    const timers = new Set<number>();
    const later = (fn: () => void, ms: number) => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        fn();
      }, ms);
      timers.add(id);
    };
    const loop = () => {
      const t = playerTime() + CUE_OFFSET;
      const c = cueRef.current;
      const s = udAt(t, c);
      const st = screen.style;
      st.setProperty("--tw-top", s.top);
      st.setProperty("--tw-bot", s.bottom);
      const es = el.style;
      es.setProperty("--ud-curtain", s.curtain.toFixed(3));
      es.setProperty("--ud-spot", s.spot.toFixed(3));
      es.setProperty("--ud-thud", s.thud.toFixed(3));
      es.setProperty("--ud-sign", s.sign.toFixed(2));
      es.setProperty("--ud-marq", s.marquee.toFixed(3));
      es.setProperty("--ud-ring", s.ring.toFixed(3));
      s.stickers.forEach((v, i) => es.setProperty(`--ud-s${i}`, v.toFixed(3)));
      if (cover) {
        cover.style.scale = s.bounce > 0.0005 ? (1 + s.bounce).toFixed(4) : "";
        if (frame++ % 20 === 0) {
          const er = np.getBoundingClientRect();
          const sx = er.width / (np.offsetWidth || 1);
          const r = cover.getBoundingClientRect();
          es.setProperty("--ud-x", `${(r.left - er.left) / sx}px`);
          es.setProperty("--ud-y", `${(r.top - er.top) / sx}px`);
          es.setProperty("--ud-w", `${r.width / sx}px`);
        }
      }
      // 禮炮、大砲
      if (crossed(c.salvos, prevT, t).length) {
        const id = ++idRef.current;
        setBursts((a) => [...a.slice(-2), { id }]);
        later(() => setBursts((a) => a.filter((b) => b.id !== id)), 3600);
      }
      if (crossed([c.cannon], prevT, t).length) {
        const id = ++idRef.current;
        setCannon({ id });
        later(() => setCannon((x) => (x && x.id === id ? null : x)), 5000);
      }
      prevT = t;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      timers.forEach((x) => window.clearTimeout(x));
      screen.classList.remove("am-tw");
      ["--tw-top", "--tw-bot"].forEach((k) => screen.style.removeProperty(k));
      if (cover) cover.style.scale = "";
    };
  }, []);

  return (
    <div ref={box} className={`ud${playing ? "" : " ud-paused"}`}>
      <div className="ud-spot" />
      <div className="ud-cover">
        <div className="ud-ring">
          {Array.from({ length: 32 }, (_, i) => {
            const side = Math.floor(i / 8);
            const k = (i % 8) / 8;
            const pos: CSSProperties =
              side === 0 ? { left: `${k * 100}%`, top: -9 } : side === 1 ? { left: "calc(100% + 3px)", top: `${k * 100}%` } : side === 2 ? { left: `${(1 - k) * 100}%`, top: "calc(100% + 3px)" } : { left: -9, top: `${(1 - k) * 100}%` };
            return <i key={i} style={{ ...pos, "--dl": `${-i * 0.05}s` } as CSSProperties} />;
          })}
        </div>
        {UD_STICKERS.map((s, i) => (
          <b
            key={i}
            className="ud-stk"
            style={
              {
                left: `${s.x}%`,
                top: `${s.y}%`,
                background: s.bg,
                color: s.fg,
                "--r": `${s.r}deg`,
                "--k": `var(--ud-s${i}, 0)`,
              } as CSSProperties
            }
          >
            {s.t}
          </b>
        ))}
        <div className="ud-frame">
          <span className="ud-cap">♡ UDAGAWA GENERATION ♡</span>
          <i className="ud-c1">★</i>
          <i className="ud-c2">♥</i>
          <i className="ud-c3">✿</i>
          <i className="ud-c4">★</i>
        </div>
      </div>
      <div className="ud-sign">
        <span>UDAGAWA</span>
        <span>GENERATION</span>
      </div>
      <div className="ud-marq">
        <div>
          {Array.from({ length: 2 }, (_, k) => (
            <span key={k}>
              UDAGAWA GENERATION ★ 櫻坂46 ★ 宇田川 ★ 渋谷 ★ UDAGAWA GENERATION ★ 櫻坂46 ★ 宇田川 ★ 渋谷 ★{" "}
            </span>
          ))}
        </div>
      </div>
      {bursts.map((b) => (
        <div key={b.id} className="ud-burst">
          {Array.from({ length: 40 }, (_, i) => {
            const left = i % 2 === 0;
            const a = 35 + ((i * 37) % 45); // 發射角（度）
            const v = 260 + ((i * 53) % 220);
            return (
              <u
                key={i}
                style={
                  {
                    [left ? "left" : "right"]: 6,
                    background: UD_COLORS[i % UD_COLORS.length],
                    "--vx": `${Math.cos((a * Math.PI) / 180) * v * (left ? 1 : -1)}px`,
                    "--vy": `${-Math.sin((a * Math.PI) / 180) * v}px`,
                    "--r": `${(i * 97) % 360}deg`,
                    "--d": `${2 + (i % 5) * 0.25}s`,
                    width: 5 + (i % 3) * 3,
                    height: 8 + (i % 4) * 2,
                  } as CSSProperties
                }
              />
            );
          })}
        </div>
      ))}
      {cannon && (
        <div key={cannon.id} className="ud-cannon">
          <div className="ud-barrel" />
          <div className="ud-wheel" />
          <div className="ud-smoke" />
    {Array.from({ length: 1 }, (_, i) => (
            <img
              key={i}
              src="/cannon.png"
              alt=""
              draggable={false}
              style={{ "--hx": "170px", "--hy": "-260px", "--hd": "0s", "--hr": "-8deg" } as CSSProperties}
            />
          ))}
        </div>
      )}
      <div className="ud-curtain ud-cl" />
      <div className="ud-curtain ud-cr" />
      {snap > 0 && <div key={snap} className="ud-snap" />}
    </div>
  );
}

// ======================================================================
// TOKYO SNOW：結霜的窗外下著雪，封面上緣慢慢積雪，最後被風吹散
//   "effect": "tokyosnow", "cue": "/applemusic/tokyosnow.cue.json"
// ======================================================================
function TokyoSnow({ cueUrl }: { cueUrl: string }) {
  const cueData = useCue<SnowCue>(cueUrl);
  const cueRef = useRef<SnowCue>(DEFAULT_SNOW_CUE);
  cueRef.current = cueData ?? DEFAULT_SNOW_CUE;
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
    const loop = () => {
      const t = playerTime() + CUE_OFFSET;
      const s = snowAt(t, cueRef.current);
      screen.style.setProperty("--tw-top", s.top);
      screen.style.setProperty("--tw-bot", s.bottom);
      el.style.setProperty("--sn-fog", s.fog.toFixed(3));
      tkDraw(el, np, cb, cf, t, s);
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
    <div ref={box} className="tk">
      <canvas ref={back} className="tk-back" />
      <div className="tk-fog" />
      <canvas ref={front} className="tk-front" />
    </div>
  );
}

// ======================================================================
// 流れ弾 升級版：在節拍暗角上加彈孔累積、子彈軌跡、瞄準鏡、彈殼、玻璃碎裂
//   "effect": "bulletfx", "cue": "/applemusic/nagaredama.cue.json"
// ======================================================================
function BulletFx({ cueUrl }: { cueUrl: string }) {
  const cueData = useCue<BulletCue>(cueUrl);
  const cueRef = useRef<BulletCue | null>(null);
  cueRef.current = cueData ?? null;
  const box = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const note = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current;
    const np = el?.closest<HTMLElement>(".am-np") ?? null;
    const canvas = cv.current;
    if (!el || !np || !canvas) return;
    let raf = 0;
    const loop = () => {
      const c = cueRef.current;
      if (c) bfDraw(el, np, canvas, playerTime() + CUE_OFFSET, c);
      // 小字跟著封面位置：貼在封面正下方
      const nt = note.current;
      const cover = np.querySelector<HTMLElement>(".am-np-cover");
      if (nt && cover) {
        const er = el.getBoundingClientRect();
        const sx = er.width / (el.offsetWidth || 1);
        const r = cover.getBoundingClientRect();
        nt.style.left = `${((r.left - er.left) / sx).toFixed(1)}px`;
        nt.style.top = `${((r.bottom - er.top) / sx + 4).toFixed(1)}px`;
        nt.style.width = `${(r.width / sx).toFixed(1)}px`;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <>
      <BulletBeat cueUrl={cueUrl} noShots />
      <div ref={box} className="bf">
        <canvas ref={cv} />
        <div ref={note} className="bf-note">
          ※ 畫面僅為特效效果，絕無惡意或攻擊成員之意
        </div>
      </div>
    </>
  );
}

// ======================================================================
// 港区パセリ 新版（寫實夜景）：城市光點、東京鐵塔、霓虹倒影、唇印、窗上人影、門縫的光
//   "effect": "minato2", "cue": "/applemusic/minato2.cue.json"
// ======================================================================
function Minato2({ cueUrl }: { cueUrl: string }) {
  const cueData = useCue<MinatoCue>(cueUrl);
  const cueRef = useRef<MinatoCue>(DEFAULT_MINATO_CUE);
  cueRef.current = cueData ?? DEFAULT_MINATO_CUE;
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
    const black = el.querySelector<HTMLElement>(".mn-black");
    let raf = 0;
    const loop = () => {
      const t = playerTime() + CUE_OFFSET;
      const s = minatoAt(t, cueRef.current);
      screen.style.setProperty("--tw-top", s.top);
      screen.style.setProperty("--tw-bot", s.bottom);
      mnDraw(el, np, cb, cf, t, cueRef.current, s);
      // 全部靜音：封面、歌名、按鈕全部一起黑掉
      if (black) black.style.opacity = s.dark.toFixed(3);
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
    <div ref={box} className="mn">
      <canvas ref={back} className="mn-back" />
      <canvas ref={front} className="mn-front" />
      <div className="mn-black" />
    </div>
  );
}

// ======================================================================
// 「明天」升級版：流星、城市剪影、地平線的光、日曆翻頁（要和 tomorrow 一起用）
//   "effect": "tomorrow,tomorrowfx", "cue": "/applemusic/tomorrow.cue.json"
// ======================================================================
// ===== 紋白蝶 升級版（butterfly2）：用 music.json 的
//   "effect": "butterfly2", "cue": "/applemusic/butterfly.cue.json"
function Butterflies2({ cueUrl }: { cueUrl: string }) {
  const cueData = useCue<ButterflyCue>(cueUrl);
  const cueRef = useRef<ButterflyCue>(DEFAULT_BUTTERFLY_CUE);
  cueRef.current = cueData ?? DEFAULT_BUTTERFLY_CUE;
  const box = useRef<HTMLDivElement>(null);
  const light = useRef<HTMLCanvasElement>(null);
  const tree = useRef<HTMLCanvasElement>(null);
  const nodes = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const el = box.current;
    const lc = light.current;
    if (!el || !lc) return;
    const np = (el.closest(".am-np") as HTMLElement | null) ?? el;
    // 夜晚的草地：深藍綠色背景（沿用「明天」的暗色主題），光斑和光束才看得到
    const screen = el.closest<HTMLElement>(".phone-screen");
    screen?.classList.add("am-tw");
    screen?.style.setProperty("--tw-top", "#0c2a2e");
    screen?.style.setProperty("--tw-bot", "#06151c");
    const colors = BUTTERFLY_COLORS.map(([c1]) => c1);
    let raf = 0;
    const loop = () => {
      const t = playerTime() + CUE_OFFSET;
      bfUpdate(el, np, nodes.current, colors, lc, tree.current, t, cueRef.current);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      screen?.classList.remove("am-tw");
      screen?.style.removeProperty("--tw-top");
      screen?.style.removeProperty("--tw-bot");
    };
  }, []);

  return (
    <div ref={box} className="b2">
      <canvas ref={tree} className="b2-tree" />
      <canvas ref={light} className="b2-light" />
      {BUTTERFLY_COLORS.slice(0, BF_COUNT).map(([c1, c2], i) => {
        const far = false; // 不分遠近層次
        return (
          <div
            key={i}
            ref={(n) => {
              nodes.current[i] = n;
            }}
            className="b2-bf"
            style={{ zIndex: far ? -1 : 99, display: "none", color: c1 }}
          >
            <svg className="b2-svg" viewBox="0 0 100 80">
              <defs>
                <linearGradient id={`b2g-${i}`} gradientUnits="userSpaceOnUse" x1="50" y1="0" x2="97" y2="0">
                  <stop offset="0" stopColor={pale(c1)} />
                  <stop offset="0.35" stopColor={pale(c1)} />
                  <stop offset="0.85" stopColor={pale(c2)} />
                  <stop offset="1" stopColor={pale(c2)} />
                </linearGradient>
                {/* 翅膀邊緣偏透明、根部偏深：像真的翅膀 */}
                <radialGradient id={`b2r-${i}`} gradientUnits="userSpaceOnUse" cx="50" cy="43" r="52">
                  <stop offset="0" stopColor="#2a1820" stopOpacity="0.38" />
                  <stop offset="0.35" stopColor="#2a1820" stopOpacity="0.06" />
                  <stop offset="0.8" stopColor="#fff" stopOpacity="0" />
                  <stop offset="1" stopColor="#fff" stopOpacity="0.3" />
                </radialGradient>
              </defs>
              <g className="b2-wings">
                {[false, true].map((mirror) => (
                  <g key={String(mirror)} transform={mirror ? "translate(100 0) scale(-1 1)" : undefined}>
                    <path className="b2-w" d={WING_UPPER} fill={`url(#b2g-${i})`} />
                    <path className="b2-w" d={WING_LOWER} fill={`url(#b2g-${i})`} />
                    <path d={WING_UPPER} fill={`url(#b2r-${i})`} />
                    <path d={WING_LOWER} fill={`url(#b2r-${i})`} />
                    <path className="b2-vein" d={VEINS_UPPER} />
                    <path className="b2-vein" d={VEINS_LOWER} />
                  </g>
                ))}
              </g>
              <path className="b2-body" d="M50 30 C51.800 32 52 38 51.400 46 C51 52 50.500 56 50 58 C49.500 56 49 52 48.600 46 C48 38 48.200 32 50 30 Z" />
              <ellipse cx="50" cy="29" rx="1.900" ry="2.200" className="b2-body" />
              <path className="b2-ant" d="M49.300 27.500 C48 22 45 19 41.500 17.500 M50.700 27.500 C52 22 55 19 58.500 17.500" />
            </svg>
          </div>
        );
      })}
    </div>
  );
}

function TomorrowFx({ cueUrl }: { cueUrl: string }) {
  const cueData = useCue<DawnCue>(cueUrl);
  const cueRef = useRef<DawnCue>(DEFAULT_TFX_CUE);
  cueRef.current = cueData ?? DEFAULT_TFX_CUE;
  const box = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLCanvasElement>(null);
  const front = useRef<HTMLCanvasElement>(null);
  const flapA = useRef<HTMLDivElement>(null);
  const flapB = useRef<HTMLDivElement>(null);
  const topNew = useRef<HTMLDivElement>(null);
  const botOld = useRef<HTMLDivElement>(null);
  const [days] = useState(() => {
    const today = new Date();
    const next = new Date(today.getTime() + 86400000);
    const f = (d: Date) => ({
      m: d.toLocaleDateString("en-US", { month: "short" }).toUpperCase(),
      d: String(d.getDate()),
    });
    return { a: f(today), b: f(next) };
  });

  useEffect(() => {
    const el = box.current;
    const cb = back.current;
    const cf = front.current;
    if (!el || !cb || !cf) return;
    let raf = 0;
    const loop = () => {
      const t = playerTime() + CUE_OFFSET;
      const s = tfxAt(t, cueRef.current);
      // 翻頁：舊日期的上半先收起來，再展開新日期的下半
      if (flapA.current) flapA.current.style.transform = `scaleY(${Math.max(0, 1 - 2 * s.flip).toFixed(3)})`;
      // 半透明的兩層不能疊在一起（會看到兩個數字重疊），所以被蓋住的那一半先藏起來
      if (topNew.current) topNew.current.style.opacity = s.flip >= 0.5 ? "1" : "0";
      if (botOld.current) botOld.current.style.opacity = s.flip >= 0.5 ? "0" : "1";
      if (flapB.current) flapB.current.style.transform = `scaleY(${Math.max(0, 2 * s.flip - 1).toFixed(3)})`;
      tfxDraw(el, cb, cf, t, cueRef.current, s);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  // 數字用 SVG 畫：上半和下半是同一個座標系，所以一定對得齊（不受字型、行高影響）
  const face = (v: { m: string; d: string }, top: boolean) => (
    <>
      {top && <em>{v.m}</em>}
      <svg viewBox={top ? "0 0 44 26" : "0 26 44 26"} preserveAspectRatio="none" aria-hidden="true">
        <text x="22" y="35" textAnchor="middle" fontSize="26" fontWeight="700" fill="currentColor">
          {v.d}
        </text>
      </svg>
    </>
  );
  return (
    <div ref={box} className="tf">
      <canvas ref={back} className="tf-back" />
      <canvas ref={front} className="tf-front" />
      <div className="tf-cal">
        <div ref={topNew} className="cf-half cf-top" style={{ opacity: 0 }}>
          {face(days.b, true)}
        </div>
        <div ref={botOld} className="cf-half cf-bot">
          {face(days.a, false)}
        </div>
        <div
          ref={flapA}
          className="cf-face cf-f"
          style={{ top: 0, bottom: "auto", transformOrigin: "50% 100%", transform: "scaleY(1)" }}
        >
          {face(days.a, true)}
        </div>
        <div
          ref={flapB}
          className="cf-face cf-b"
          style={{ bottom: 0, top: "auto", transformOrigin: "50% 0", transform: "scaleY(0)" }}
        >
          {face(days.b, false)}
        </div>
      </div>
    </div>
  );
}

const EFFECTS: Record<string, (cueUrl: string) => ReactNode> = {
  fireworks: () => <Fireworks />,
  snow: () => <Snow />,
  butterfly2: (cueUrl) => <Butterflies2 cueUrl={cueUrl} />,
  bulletcrack: () => <BulletCrack />,
  bulletstreak: () => <BulletStreak />,
  bullet: () => <BulletShot />,
  vignette: () => <Vignette />,
  sakura: () => <Sakura />,
  moon: () => <Moon />,
  bulletbeat: (cueUrl) => <BulletBeat cueUrl={cueUrl} />,
  bulletfx: (cueUrl) => <BulletFx cueUrl={cueUrl} />,
  candle: (cueUrl) => <Candle cueUrl={cueUrl} />,
    tomorrow: (cueUrl) => (
    <>
      <Tomorrow cueUrl={cueUrl} />
      <TomorrowButterfly cueUrl={cueUrl} />
    </>
  ),
  bokuwo: (cueUrl) => <Bokuwo cueUrl={cueUrl} />,
  tomorrowfx: (cueUrl) => <TomorrowFx cueUrl={cueUrl} />,
  minato2: (cueUrl) => <Minato2 cueUrl={cueUrl} />,
  ban: (cueUrl) => <Ban cueUrl={cueUrl} />,
  tokyosnow: (cueUrl) => <TokyoSnow cueUrl={cueUrl} />,
  udagawa: (cueUrl) => <Udagawa cueUrl={cueUrl} />,
  sakura2: (cueUrl) => <Sakura2 cueUrl={cueUrl} />,
};

// 暫停時也要留著（自己處理暫停）的特效。其他特效暫停就會消失
const KEEP_ON_PAUSE = new Set(["butterfly2", "candle", "tomorrow", "tomorrowfx", "minato2", "ban", "bulletfx", "tokyosnow", "udagawa","bokuwo", "sakura2"]);
export function fxStaysOnPause(names: string): boolean {
  return names.split(",").some((n) => KEEP_ON_PAUSE.has(n.trim()));
}

// effect 可以寫多個，用逗號隔開，例如 "bulletcrack,bulletstreak"
// cueUrl：跟著節拍的特效用的節拍資料檔路徑（music.json 的 meta.cue）
export function renderEffect(names: string, cueUrl = ""): ReactNode {
  return names
    .split(",")
    .map((n) => n.trim())
    .filter(Boolean)
    .map((n) => {
      const make = EFFECTS[n];
      return make ? <span key={n}>{make(cueUrl)}</span> : null;
    });
}