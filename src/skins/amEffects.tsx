import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import "./amEffects.css";
import { CUE_OFFSET, crossed, useAudioClock, useCue } from "./amCue";
import { flameAt, type CandleCue } from "./amCandle";
import { chapterAt, clockText, skyAt, type DawnCue } from "./amDawn";
import { DEFAULT_NIGHT_CUE, NIGHT_WORDS, clockAt, msgGap, nightAt, wordSet, type NightCue } from "./amNight";
import { DEFAULT_BAN_CUE, banAt, type BanCue } from "./amBan";
import { DEFAULT_UD_CUE, udAt, type UdCue } from "./amUd";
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

// 蝴蝶：13 隻，每隻不同顏色（發光剪影）
// 飛行方式：每隻都是「隨機亂飛」——一邊前進、一邊隨機轉彎，飛出畫面邊緣會自己轉回來，
// 沒有固定路線，不會重複折返。
const BUTTERFLY_COLORS = [
  "#f19db5", "#7ec8ff", "#b58bff", "#ffd166", "#7be0b0", "#ff9f6b", "#6ea8ff",
  "#ff7eb6", "#9be564", "#c7a6ff", "#5fd4e8", "#ffb3c7", "#f6c453",
];
const SIZES = BUTTERFLY_COLORS.map((_, i) => 30 + ((i * 7) % 7) * 6); // 30~66px，大小不一

// 一隻蝴蝶的翅膀（右半邊，左半邊用鏡像）
const WING_UPPER = "M50 38 C56 20 70 6 90 3 C99 3 96 18 88 30 C82 38 66 42 50 42 Z";
const WING_LOWER = "M50 42 C64 44 80 48 84 58 C86 69 72 75 64 66 C58 60 54 52 50 46 Z";

function Butterflies() {
  const box = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const nodes = Array.from(el.children) as HTMLElement[];
    // 位置用「畫面的百分比」(0~1) 記錄，不管手機被縮放成多大都一樣；
    // 速度以手機原始尺寸 393×852 計算。
    const PW = 393;
    const PH = 852;
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);

    // 每隻的狀態：位置 x,y（0~1）、飛行方向 a（弧度）、速度、目前轉彎的快慢
    const s = nodes.map(() => ({
      x: rnd(0, 1),
      y: rnd(0, 1),
      a: rnd(0, Math.PI * 2),
      speed: rnd(28, 60), // 每秒飛幾個 px
      turn: 0,
      turnLeft: 0,
      phase: rnd(0, 10),
    }));

    const place = (i: number, t: number) => {
      const o = s[i];
      // 身體朝向 = 飛行方向，再加一點左右晃動
      const face = o.a + Math.PI / 2 + Math.sin(t * 3 + o.phase) * 0.25;
      nodes[i].style.left = `${o.x * 100}%`;
      nodes[i].style.top = `${o.y * 100}%`;
      nodes[i].style.transform = `translate(-50%, -50%) rotate(${face}rad)`;
    };
    s.forEach((_, i) => place(i, 0));

    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      s.forEach((o, i) => {
        // 每隔一小段時間，隨機決定往左或往右轉多少
        o.turnLeft -= dt;
        if (o.turnLeft <= 0) {
          o.turn = rnd(-2.2, 2.2); // 轉彎速度（弧度/秒）
          o.turnLeft = rnd(0.4, 1.6);
          o.speed = rnd(28, 60);
        }
        o.a += o.turn * dt;
        // 飛太靠近或超出邊緣時，慢慢轉回畫面中央
        const mx = 30 / PW;
        const my = 30 / PH;
        if (o.x < -mx || o.x > 1 + mx || o.y < -my || o.y > 1 + my) {
          const want = Math.atan2((0.5 - o.y) * PH, (0.5 - o.x) * PW);
          let d = want - o.a;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          o.a += Math.max(-3 * dt, Math.min(3 * dt, d));
        }
        o.x += (Math.cos(o.a) * o.speed * dt) / PW;
        o.y += (Math.sin(o.a) * o.speed * dt) / PH;
        place(i, now / 1000);
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="bf-container" ref={box}>
      {BUTTERFLY_COLORS.map((color, i) => {
        const size = SIZES[i];
        const style = {
          width: size,
          height: size * 0.8,
          color,
          "--flap": `${0.5 + ((i * 3) % 5) * 0.08}s`,
        } as CSSProperties;
        return (
          <div key={i} className="bf" style={style}>
            <svg className="bf-svg" viewBox="0 0 100 80" fill="currentColor">
              <g className="bf-wing">
                <path d={WING_UPPER} />
                <path d={WING_LOWER} />
              </g>
              <g className="bf-wing" transform="translate(100 0) scale(-1 1)">
                <path d={WING_UPPER} />
                <path d={WING_LOWER} />
              </g>
            </svg>
          </div>
        );
      })}
    </div>
  );
}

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
function BulletBeat({ cueUrl }: { cueUrl: string }) {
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
// 畫面：燈「啪」一聲關掉 → 封面周圍亮起搖晃的燭光 → 灰色彩帶慢慢掉、
//       「Happy birthday」一句句浮上來再一個字一個字消失（偶爾閃成 Unhappy）
//       → 指定的時間火被吹歪 → 最後一個時間點吹熄，一縷白煙，再慢慢重新點亮
//       → 暫停時火焰凝住不動
// 吹歪、吹熄的時間寫在 cue 檔（flare / bend / out）
// ======================================================================

// 掉落的彩帶、紙花的顏色（灰、黑灰、暗紅）
const DEBRIS_COLORS = ["#A4378A", "#0073C6", "#d63030", "#9a9aa0"];
// 浮上來的句子，想加就加
const CANDLE_TEXTS = ["Happy birthday", "Happy birthday to you", "Happy birthday…"];
const GLITCH_TEXT = "Unhappy birthday";

type CText = { id: number; text: string; glitch: boolean; x: number; y: number; size: number };
const makeCText = (id: number): CText => ({
  id,
  text: CANDLE_TEXTS[(id - 1) % CANDLE_TEXTS.length],
  glitch: id % 3 === 0, // 每第 3 句會閃成 Unhappy
  x: rr(6, 46),
  y: rr(14, 76),
  size: rr(15, 21),
});

function CandleText({ c }: { c: CText }) {
  const chars = Array.from(c.glitch ? GLITCH_TEXT : c.text);
  const step = 2.6 / chars.length; // 字與字消失的間隔
  return (
    <div className="cd-text" style={{ left: `${f1(c.x)}%`, top: `${f1(c.y)}%`, fontSize: c.size }}>
      {chars.map((ch, i) => (
        <b
          key={i}
          className={c.glitch && i < 2 ? "cd-un" : undefined}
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

type Smoke = { id: number; x: number; y: number; big: boolean };

function Candle({ cueUrl }: { cueUrl: string }) {
  const cue = useCue<CandleCue>(cueUrl);
  const { playing } = usePlayer();
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const cueRef = useRef(cue);
  cueRef.current = cue;
  const box = useRef<HTMLDivElement>(null);
  const idRef = useRef(0);
  const [smokes, setSmokes] = useState<Smoke[]>([]);
  const [screenEl, setScreenEl] = useState<HTMLElement | null>(null);
  const texts = useSpawn(makeCText, 3500, 6500, 7600, 3, undefined, 1500);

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

    const born = performance.now();
    let last = born;
    let nt = 0; // 火焰搖晃用的時鐘，暫停時不走，火就凝住
    let prevT = playerTime() + CUE_OFFSET;
    let raf = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (playingRef.current) nt += dt;
      const t = playerTime() + CUE_OFFSET;
      const c = cueRef.current;

      // 吹歪開始、吹熄的瞬間：冒煙
      if (c) {
        if (c.out && crossed(c.out, prevT, t).length) puff(true);
        if (c.bend && crossed(c.bend.map((b) => b[0]), prevT, t).length) puff(false);
      }
      prevT = t;

      const flame = flameAt(t, (now - born) / 1000, nt, c);

      // 光源放在封面中央
      let cx = 50;
      let cy = 38;
      const cover = screen.querySelector<HTMLElement>(".am-np-cover");
      const sr = screen.getBoundingClientRect();
      if (cover && sr.width) {
        const r = cover.getBoundingClientRect();
        cx = ((r.left + r.width / 2 - sr.left) / sr.width) * 100;
        cy = ((r.top + r.height / 2 - sr.top) / sr.height) * 100;
      }
      const L = flame.level;
      const st = screen.style;
      st.setProperty("--cd-x", f1(cx + flame.lean) + "%");
      st.setProperty("--cd-y", f1(cy) + "%");
      st.setProperty("--cd-r", f1(420 * Math.pow(L, 0.75)) + "px"); // 光照範圍
      st.setProperty("--cd-a", (0.95 - 0.31 * Math.min(1, L)).toFixed(3)); // 暗處有多暗
      st.setProperty("--cd-i", L.toFixed(3)); // 暖色光暈的強度
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      screen.classList.remove("am-cd");
      ["--cd-x", "--cd-y", "--cd-r", "--cd-a", "--cd-i"].forEach((k) =>
        screen.style.removeProperty(k),
      );
    };
  }, []);

  return (
    <div className={"cd-container" + (playing ? "" : " cd-paused")} ref={box}>
      <CandleDebris />
      {texts.map((c) => (
        <CandleText key={c.id} c={c} />
      ))}
      {screenEl &&
        createPortal(
          <>
            <div className="cd-glow" />
            <div className={"cd-smoke-layer" + (playing ? "" : " cd-paused")}>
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
// 港區夜景：夜景高樓＋手機訊息被刪除＋香檳氣泡／霓虹（港区パセリ）
//   "effect": "minato", "cue": "/applemusic/minato.cue.json"
// ======================================================================
type NightMsg = { id: number; word: string; x: number; y: number; life: number; strike: number; w: number[] };

const CITY = (() => {
  const out: { x: number; w: number; h: number; wins: { c: number; r: number; v: number; two: number }[] }[] = [];
  let x = -2;
  let i = 0;
  while (x < 100) {
    const w = 7 + ((i * 5) % 6);
    const h = 70 + ((i * 53) % 120);
    const rows = Math.floor(h / 15);
    const wins: { c: number; r: number; v: number; two: number }[] = [];
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < 2; c++) {
        const v = ((i * 131 + r * 37 + c * 71) % 100) / 100;
        wins.push({ c, r, v, two: 0 });
      }
    out.push({ x, w, h, wins });
    x += w + 0.6;
    i++;
  }
  // 間奏時只剩兩扇窗還亮著
  const pick = (b: number, k: number) => {
    const w = out[b % out.length].wins;
    w[k % w.length].two = 1;
  };
  pick(3, 4);
  pick(8, 7);
  return out;
})();

function MinatoNight({ cueUrl }: { cueUrl: string }) {
  const cueData = useCue<NightCue>(cueUrl);
  const { playing } = usePlayer();
  const cueRef = useRef<NightCue>(DEFAULT_NIGHT_CUE);
  cueRef.current = cueData ?? DEFAULT_NIGHT_CUE;
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const box = useRef<HTMLDivElement>(null);
  const clockRef = useRef<HTMLDivElement>(null);
  const [msgs, setMsgs] = useState<NightMsg[]>([]);

  useEffect(() => {
    const el = box.current;
    const screen = el?.closest<HTMLElement>(".phone-screen") ?? null;
    const np = el?.closest<HTMLElement>(".am-np") ?? null;
    if (!el || !screen || !np) return;
    screen.classList.add("am-tw"); // 沿用「明天」的深色版面
    const cover = np.querySelector<HTMLElement>(".am-np-cover");
    let prevT = playerTime() + CUE_OFFSET;
    let nextMsg = 0;
    let n = 0;
    const wordIdx = [0, 2, 1];
    let lastClock = "";
    let raf = 0;
    const timers = new Set<number>();
    let lastDens = -1;
    const loop = () => {
      const t = playerTime() + CUE_OFFSET;
      const c = cueRef.current;
      const s = nightAt(t, c);
      const st = screen.style;
      st.setProperty("--tw-top", s.top);
      st.setProperty("--tw-bot", s.bottom);
      const es = el.style;
      const dd = Math.round(s.dens * 50) / 50;
      if (dd !== lastDens) {
        lastDens = dd;
        es.setProperty("--pk-dens", String(dd));
      }
      es.setProperty("--pk-two", s.bridge.toFixed(3));
      es.setProperty("--pk-chorus", s.chorus.toFixed(3));
      es.setProperty("--pk-bub", s.bubbles.toFixed(3));
      es.setProperty("--pk-pulse", s.pulse.toFixed(3));
      es.setProperty("--pk-black", s.black.toFixed(3));
      es.setProperty("--pk-outro", s.outro.toFixed(3));
      if (cover) {
        cover.style.boxShadow =
          s.chorus > 0.01
            ? `0 0 ${(24 + s.pulse * 46).toFixed(0)}px rgba(255,70,180,${(0.3 + 0.45 * s.pulse).toFixed(2)})`
            : "";
      }

      const ck = clockAt(t, c);
      if (ck !== lastClock && clockRef.current) {
        lastClock = ck;
        clockRef.current.textContent = ck;
      }

      // 訊息通知：時間往前跳（拖進度條）就重新計時
      if (Math.abs(t - prevT) > 0.5) nextMsg = t + 0.4;
      const gap = msgGap(t, c);
      if (gap > 0 && playingRef.current && t >= nextMsg) {
        const fast = gap < 4;
        const id = ++n;
        const left = id % 2 === 0;
        const set = wordSet(t, c);
        wordIdx[set] = (wordIdx[set] + 1) % NIGHT_WORDS[set].length;
        const m: NightMsg = {
          id,
          word: NIGHT_WORDS[set][wordIdx[set]],
          x: left ? 8 + ((id * 13) % 22) : 52 + ((id * 17) % 10),
          y: 92 + ((id * 61) % 230),
          life: fast ? 1.8 : 3.6,
          strike: fast ? 0.75 : 2.0,
          w: [34 + ((id * 7) % 40), 22 + ((id * 11) % 50), 40 + ((id * 3) % 30)],
        };
        setMsgs((a) => [...a.slice(-5), m]);
        const tm = window.setTimeout(() => {
          timers.delete(tm);
          setMsgs((a) => a.filter((x) => x.id !== id));
        }, m.life * 1000 + 100);
        timers.add(tm);
        nextMsg = t + gap * (0.8 + ((id * 7) % 5) * 0.1);
      } else if (gap === 0) nextMsg = t + 0.4;
      prevT = t;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      timers.forEach((x) => window.clearTimeout(x));
      screen.classList.remove("am-tw");
      ["--tw-top", "--tw-bot"].forEach((k) => screen.style.removeProperty(k));
      if (cover) cover.style.boxShadow = "";
    };
  }, []);

  return (
    <div ref={box} className={`pk${playing ? "" : " pk-paused"}`}>
      <div className="pk-city">
        <div className="pk-far" />
        <svg className="pk-tower" viewBox="0 0 60 200" aria-hidden="true">
          <path
            d="M30 0 L31 40 L34 40 L34 46 L32 46 L36 90 L40 90 L40 96 L35 96 L48 200 L40 200 L30 140 L20 200 L12 200 L25 96 L20 96 L20 90 L24 90 L28 46 L26 46 L26 40 L29 40 Z"
            className="pk-tw-body"
          />
          <path d="M26 46 L32 46 M24 90 L36 90 M25 96 L35 96 M28 60 L32 74 M32 60 L28 74 M27 110 L34 130 M33 110 L26 130" className="pk-tw-lace" />
          <circle cx="30" cy="1.5" r="1.6" className="pk-tw-beacon" />
        </svg>
        {CITY.map((b, i) => (
          <div key={i} className="pk-bld" style={{ left: `${b.x}%`, width: `${b.w}%`, height: b.h }}>
            {b.wins.map((w, k) => (
              <span
                key={k}
                className={w.two ? "pk-win pk-two" : "pk-win"}
                style={{ left: `${14 + w.c * 46}%`, bottom: 8 + w.r * 15, "--h": w.v, "--dl": `${(k * 0.7) % 5}s` } as CSSProperties}
              />
            ))}
          </div>
        ))}
        {[0, 1, 2, 3, 4].map((i) => (
          <i
            key={i}
            className={`pk-car${i % 2 ? " pk-red" : ""}`}
            style={{ bottom: 4 + i * 9, "--sp": `${2.4 + i * 0.5}s`, "--dl": `${-i * 0.9}s` } as CSSProperties}
          />
        ))}
      </div>
      <div className="pk-neon" />
      <div className="pk-bokeh">
        {Array.from({ length: 9 }, (_, i) => (
          <i
            key={i}
            className={i % 3 === 0 ? "pk-b1" : i % 3 === 1 ? "pk-b2" : "pk-b3"}
            style={
              {
                left: `${(i * 41 + 6) % 92}%`,
                top: `${30 + ((i * 23) % 55)}%`,
                width: 26 + (i % 4) * 11,
                height: 26 + (i % 4) * 11,
                "--d": `${7 + (i % 4)}s`,
                "--s": `${-i * 1.3}s`,
              } as CSSProperties
            }
          />
        ))}
      </div>
      <div className="pk-bubs">
        {Array.from({ length: 16 }, (_, i) => (
          <i
            key={i}
            style={
              {
                left: `${(i * 37 + 8) % 96}%`,
                width: 3 + (i % 4) * 1.5,
                height: 3 + (i % 4) * 1.5,
                "--d": `${5 + (i % 5) * 1.1}s`,
                "--s": `${-i * 0.8}s`,
                "--vis": i < 6 ? 0.45 : i < 11 ? 0.75 : 1,
              } as CSSProperties
            }
          />
        ))}
      </div>
      {msgs.map((m) => (
        <div
          key={m.id}
          className="pk-msg"
          style={
            { left: `${m.x}%`, top: m.y, "--life": `${m.life}s`, "--strike": `${m.strike}s` } as CSSProperties
          }
        >
          <span>{m.word}</span>
        </div>
      ))}
      <div className="pk-black" />
      <div ref={clockRef} className="pk-clock">
        23:40
      </div>
    </div>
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
        const k = 1 + 0.075 * s.hit + 0.025 * s.bar;
        cover.style.scale = k > 1.001 ? k.toFixed(4) : "";
      }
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
        later(() => setCannon((x) => (x && x.id === id ? null : x)), 3600);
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
          {Array.from({ length: 7 }, (_, i) => (
            <em
              key={i}
              style={{ "--hx": `${150 + i * 26}px`, "--hy": `${-(170 + ((i * 41) % 90))}px`, "--hd": `${0.05 * i}s` } as CSSProperties}
            >
              ♥
            </em>
          ))}
        </div>
      )}
      <div className="ud-curtain ud-cl" />
      <div className="ud-curtain ud-cr" />
      {snap > 0 && <div key={snap} className="ud-snap" />}
    </div>
  );
}

const EFFECTS: Record<string, (cueUrl: string) => ReactNode> = {
  fireworks: () => <Fireworks />,
  snow: () => <Snow />,
  butterfly: () => <Butterflies />,
  bulletcrack: () => <BulletCrack />,
  bulletstreak: () => <BulletStreak />,
  bullet: () => <BulletShot />,
  vignette: () => <Vignette />,
  sakura: () => <Sakura />,
  moon: () => <Moon />,
  bulletbeat: (cueUrl) => <BulletBeat cueUrl={cueUrl} />,
  candle: (cueUrl) => <Candle cueUrl={cueUrl} />,
  tomorrow: (cueUrl) => <Tomorrow cueUrl={cueUrl} />,
  minato: (cueUrl) => <MinatoNight cueUrl={cueUrl} />,
  ban: (cueUrl) => <Ban cueUrl={cueUrl} />,
  udagawa: (cueUrl) => <Udagawa cueUrl={cueUrl} />,
};

// 暫停時也要留著（自己處理暫停）的特效。其他特效暫停就會消失
const KEEP_ON_PAUSE = new Set(["candle", "tomorrow", "minato", "ban", "udagawa"]);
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