import { StatusGlyph } from "./ios/StatusGlyph";
import { SocialDetail, socialDetailApps } from "./skins/SocialDetails";
import { NativeCalculator } from "./ios/Calculator";
import { HomeLauncher } from "./launcher/HomeLauncher";
import { useDeviceLayout } from "./launcher/layout";
import "./launcher/launcher.css";
import { NativeDetail, nativeDetailApps } from "./ios/Details";
import { setPhoneItems } from "./phoneData";
import { bootLineStories, useLiveUnread } from "./useLineStory";
import { CONTACT_AVATARS } from "./lineContacts";
import {
  dismissBanner,
  dismissNotice as dismissLineNotice,
  getLineAvatar,
  setLineAvatars,
  requestOpen,
  useLineBanner,
  useLineNotices,
  usePendingThread,
} from "./lineNotify";
import { useCallInfo, fmtCall } from "./phoneCall";
import { playWrongBuzz } from "./lockSound";
import "./ios/details.css";
import {
  SystemNotifications,
  notificationContent,
} from "./SystemNotifications";
import {
  readLauncherOrigin,
  AppWindow,
  screenOrigin,
} from "./vendor/ios-web/Launcher";
import {
  DeviceLock,
  ControlCenter,
  DeviceKeyboard,
  KeyboardContext,
  NativeSettings,
} from "./DeviceSystem";
import { AppArtwork, hasNativeArtwork } from "./AppArtwork";
import { PHONE_ITEMS } from "./phoneContacts";
import { getFields } from "./fields";
import { catalogSkins } from "./skins/catalog";
import "./skins/skins.css";
import "./ios18.css";
import "./device-system.css";
import "./ios/tokens.css";
import "./ios/reference.css";
import "./ios/status-bar.css";
import { WeChatSkin, WhatsAppSkin } from "./AppSkins";
import { RichText } from "./RichText";
import {
  useEffect,
  useState,
  useRef,
  Suspense,
  type CSSProperties,
} from "react";
import {
  coverUrl,
  playerNext,
  playerPrev,
  playerToggle,
  stopPlayer,
  usePlayer,
} from "./player";
import {
  Music2 as IslandNote,
  Pause as IslandPause,
  Play as IslandPlay,
  SkipBack as IslandPrev,
  SkipForward as IslandNext,
} from "lucide-react";
const LINE_APP = "line";
const PHONE_TZ = "Asia/Tokyo";
const phoneNow = (d: Date = new Date()) => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: PHONE_TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  return {
    time: `${parts.hour}:${parts.minute}`,
    date: `${parts.year}-${parts.month}-${parts.day}`,
  };
};
const realNow = () => phoneNow();
const ago = (at: number) => {
  const s = Math.floor((Date.now() - at) / 1000);
  if (s < 60) return "剛剛";
  if (s < 3600) return `${Math.floor(s / 60)} 分鐘前`;
  return phoneNow(new Date(at)).time;
};
// 通知上的對象頭像：有照片就用照片，沒有就顯示名字第一個字
function NoticeAvatar({
  thread,
  className,
}: {
  thread: string;
  className: string;
}) {
  const src = getLineAvatar(thread);
  return src ? (
    <img className={className} src={src} alt="" />
  ) : (
    <span className={className}>{thread.slice(0, 1)}</span>
  );
}
// 通知卡片往左滑就清除（跟 iPhone 一樣）。直接改元素樣式，滑動時不會讓整支手機重畫
const swipeProps = (onClear: () => void) => ({
  onPointerDown: (e: { currentTarget: HTMLElement; clientX: number }) => {
    const el = e.currentTarget;
    const x0 = e.clientX;
    let dx = 0;
    let moved = false;
    el.style.transition = "none";
    const move = (ev: PointerEvent) => {
      const d = ev.clientX - x0;
      if (Math.abs(d) > 6) moved = true;
      dx = Math.min(0, d);
      el.style.transform = `translateX(${dx}px)`;
      el.style.setProperty("--sw", String(dx));
    };
    const stopClick = (ev: Event) => {
      ev.stopPropagation();
      ev.preventDefault();
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      el.style.transition = "transform .2s ease";
      if (dx < -90) {
        el.style.transform = "translateX(-420px)";
        setTimeout(onClear, 180);
      } else {
        el.style.transform = "";
        el.style.setProperty("--sw", "0");
      }
      if (moved) {
        // 滑動結束時不要誤觸「點開通知」
        el.addEventListener("click", stopClick, true);
        setTimeout(() => el.removeEventListener("click", stopClick, true), 50);
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  },
});
import { AnimatePresence } from "motion/react";
import {
  ChevronLeft,
  Plus,
  Search,
  LockKeyhole,
  Heart,
  MessageCircle,
  Phone as CallIcon,
  MoreHorizontal,
  ArrowUp,
  Folder,
  Phone as PhoneIcon,
  X as CloseIcon,
} from "lucide-react";
import { getApp, type AppPlugin } from "./registry";
import {
  initialRuntime,
  safeMedia,
  type Work,
  type Item,
  type Runtime,
  type UiValue,
} from "./schema";
import { dispatch, choose, visible, advance } from "./engine";
import { db } from "./persistence";
export function AppIcon({
  id,
  name,
  small = false,
  custom = "",
  date,
  time,
  badge = 0,
}: {
  id: string;
  name?: string;
  small?: boolean;
  custom?: string;
  date?: string;
  time?: string;
  badge?: number;
}) {
  const a = getApp(id);
  const Icon = a.icon;
  return (
    <span className={`app-icon-wrap ${small ? "small" : ""}`}>
      <span className="app-icon" style={{ background: a.color }}>
        {custom ? (
          safeMedia(custom) ? (
            <img src={safeMedia(custom)} alt="自訂意圖標" />
          ) : (
            <span>{custom.slice(0, 2)}</span>
          )
        ) : hasNativeArtwork(id) ? (
          <AppArtwork id={id} date={date} time={time} />
        ) : (
          <Icon size={small ? 21 : 28} strokeWidth={1.65} />
        )}
      </span>
      {name && <span className="app-name">{name}</span>}
            {badge > 0 && !small && (
        <b className="app-badge">{badge > 99 ? "99+" : badge}</b>
      )}
    </span>
  );
}
// 充電音效：用瀏覽器直接合成，不需要音檔
function playChargeSound() {
  try {
    const Ctx =
      window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new Ctx();
    [880, 1318.5].forEach((freq, i) => {
      const t = ctx.currentTime + i * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.65);
    });
    setTimeout(() => ctx.close(), 1500);
  } catch {
    /* 瀏覽器不支援就算了 */
  }
}
const DECOR_APPS = ["maps", "find", "messages","mail","reminders","files" ];
/* ===== 電量歸零：黑屏 + 把充電線插到電池左邊（平底那一端）===== */
function DeadScreen({
  level,
  charging,
  wake,
  onPlug,
}: {
  level: number;
  charging: boolean;
  wake: number; // 充到幾 % 開機（只用來決定電池填滿的比例）
  onPlug: () => void;
}) {
  const PLUG_W = 70; // 插頭長度
  const PLUG_H = 34; // 插頭高度
  const SNAP = 46; // 放開時離電池多近就算插上（數字越大越容易）
  const box = useRef<HTMLDivElement>(null);
  const bat = useRef<SVGSVGElement>(null);
  const raf = useRef(0);
  const cleanup = useRef<(() => void) | null>(null);
  const drag = useRef<{ dx: number; dy: number } | null>(null);
  const [size, setSize] = useState({ w: 393, h: 852 });
  const [target, setTarget] = useState({ x: 160, y: 340 }); // 電池左邊平底的位置
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null); // 插頭尖端位置
  const [flying, setFlying] = useState(false);

  // 量出畫面大小，和電池左邊平底在哪裡
  useEffect(() => {
    const measure = () => {
      const b = box.current,
        s = bat.current;
      if (!b || !s) return;
      const r = b.getBoundingClientRect(),
        br = s.getBoundingClientRect();
      const k = r.width / (b.offsetWidth || 1) || 1; // 手機畫面被縮放的比例
      setSize({ w: b.offsetWidth, h: b.offsetHeight });
      setTarget({
        x: (br.left - r.left) / k + ((2 / 96) * br.width) / k,
        y: (br.top - r.top + br.height / 2) / k,
      });
    };
    measure();
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("resize", measure);
      cancelAnimationFrame(raf.current);
      cleanup.current?.();
    };
  }, []);

  const rest = { x: size.w * 0.5 - 20, y: size.h - 150 }; // 插頭平常待的位置
  const tip = charging ? target : (pos ?? rest); // 插頭尖端（右邊那端）現在在哪
  const back = { x: tip.x - PLUG_W, y: tip.y }; // 插頭後端（線接的地方）
  const anchor = { x: size.w * 0.28, y: size.h + 12 }; // 線從畫面下方出來

  const toLocal = (cx: number, cy: number) => {
    const b = box.current!;
    const r = b.getBoundingClientRect();
    const k = r.width / (b.offsetWidth || 1) || 1;
    return { x: (cx - r.left) / k, y: (cy - r.top) / k };
  };

  // 插頭平滑飛到某個位置
  const fly = (
    from: { x: number; y: number },
    to: { x: number; y: number },
    ms: number,
    done: () => void,
  ) => {
    cancelAnimationFrame(raf.current);
    setFlying(true);
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      const e = 1 - Math.pow(1 - k, 3);
      setPos({ x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e });
      if (k < 1) raf.current = requestAnimationFrame(step);
      else {
        setFlying(false);
        done();
      }
    };
    raf.current = requestAnimationFrame(step);
  };
  const plugIn = (from: { x: number; y: number }) =>
    fly(from, target, 130, () => {
      navigator.vibrate?.(30);
      onPlug();
    });
  const springBack = (from: { x: number; y: number }) =>
    fly(from, rest, 220, () => setPos(null));

  const startDrag = (e: {
    clientX: number;
    clientY: number;
    preventDefault: () => void;
  }) => {
    if (charging || flying) return;
    e.preventDefault();
    const p0 = toLocal(e.clientX, e.clientY);
    const cur = pos ?? rest;
    drag.current = { dx: cur.x - p0.x, dy: cur.y - p0.y };
    const move = (ev: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      const p = toLocal(ev.clientX, ev.clientY);
      setPos({ x: p.x + d.dx, y: p.y + d.dy });
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      cleanup.current = null;
      const d = drag.current;
      drag.current = null;
      if (!d) return;
      const p = toLocal(ev.clientX, ev.clientY);
      const end = { x: p.x + d.dx, y: p.y + d.dy };
      if (Math.hypot(end.x - target.x, end.y - target.y) < SNAP) plugIn(end);
      else springBack(end);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    cleanup.current = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  };

  const color = charging ? "#34c759" : "#ff3b30";
  const cable = `M ${anchor.x} ${anchor.y} C ${anchor.x} ${anchor.y - 170}, ${back.x - 130} ${back.y}, ${back.x} ${back.y}`;

  return (
    <div
      ref={box}
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 99999,
        background: "#000",
        color: "#fff",
        overflow: "hidden",
        userSelect: "none",
      }}
    >
      {/* 電池：左邊平底是插線的地方，右邊凸起是電池頭 */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "40%",
          transform: "translate(-50%, -50%)",
        }}
      >
        <svg
          ref={bat}
          width="120"
          height="60"
          viewBox="0 0 96 48"
          aria-hidden="true"
          style={{ display: "block" }}
        >
          <rect
            x="2"
            y="4"
            width="84"
            height="40"
            rx="10"
            fill="none"
            stroke={color}
            strokeWidth="4"
          />
          <rect x="88" y="16" width="6" height="16" rx="3" fill={color} />
          {charging && (
            <rect
              x="8"
              y="10"
              width={Math.max(4, Math.min(1, level / wake) * 72)}
              height="28"
              rx="5"
              fill="#34c759"
            />
          )}
        </svg>
      </div>

      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "calc(40% + 56px)",
          transform: "translateX(-50%)",
          fontSize: 17,
          lineHeight: 1.6,
          textAlign: "center",
          whiteSpace: "nowrap",
        }}
      >
        {charging ? (
          `充電中 ${level}%`
        ) : (
          <>
            電量已耗盡
            <br />
            把充電線插到電池左邊
          </>
        )}
      </div>

      {/* 充電線 */}
      <svg
        viewBox={`0 0 ${size.w} ${size.h}`}
        preserveAspectRatio="none"
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          pointerEvents: "none",
        }}
      >
        <path d={cable} fill="none" stroke="#4a4a4f" strokeWidth="9" strokeLinecap="round" />
        <path d={cable} fill="none" stroke="#7b7b82" strokeWidth="3" strokeLinecap="round" />
      </svg>

      {/* 插頭（可以拖曳）*/}
      <div
        role="button"
        tabIndex={0}
        aria-label="把充電線插到電池左邊（拖曳，或按 Enter 直接插上）"
        onPointerDown={startDrag}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !charging && !flying) {
            e.preventDefault();
            plugIn(pos ?? rest);
          }
        }}
        style={{
          position: "absolute",
          left: tip.x - PLUG_W,
          top: tip.y - PLUG_H / 2,
          width: PLUG_W,
          height: PLUG_H,
          touchAction: "none",
          cursor: charging ? "default" : "grab",
          outline: "none",
        }}
      >
        <svg width={PLUG_W} height={PLUG_H} viewBox="0 0 70 34" aria-hidden="true">
          <rect x="0" y="0" width="52" height="34" rx="9" fill="#e4e4e8" />
          <rect x="0" y="0" width="52" height="34" rx="9" fill="none" stroke="#a9a9b0" strokeWidth="1.5" />
          <rect x="52" y="9" width="18" height="16" rx="2" fill="#9a9aa2" />
          <rect x="57" y="14" width="3" height="6" rx="1" fill="#2a2a2e" />
          <rect x="63" y="14" width="3" height="6" rx="1" fill="#2a2a2e" />
        </svg>
      </div>
    </div>
  );
}

type PhoneProps = Omit<Parameters<typeof PhoneRuntime>[0], "deviceLayout">;
export function Phone(props: PhoneProps) {
  const deviceLayout = useDeviceLayout(props.work, props.creator);
  return (
    <PhoneRuntime
      {...props}
      work={deviceLayout.work}
      deviceLayout={deviceLayout}
    />
  );
}
function PhoneRuntime({
  deviceLayout,
  work,
  creator = false,
  onEdit,
  onAdd,
  onSettings,
  onOpen,
  runtime: external,
  onRuntime,
}: {
  deviceLayout: ReturnType<typeof useDeviceLayout>;
  work: Work;
  creator?: boolean;
  onEdit?: (app: string, item: Item) => void;
  onAdd?: (app: string) => void;
  onSettings?: () => void;
  onOpen?: (app: string) => void;
  runtime?: Runtime;
  onRuntime?: (s: Runtime) => void;
}) {
  const [app, setApp] = useState("");
  const [homeRequest, setHomeRequest] = useState(0);
  const [locked, setLocked] = useState(!creator);
  const [pinOpen, setPinOpen] = useState(false);
  const [quickCamera, setQuickCamera] = useState(false);
  const [keyboard, setKeyboard] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const appSnapshots = useRef(new Map<string, HTMLElement>());
  const [banner, setBanner] = useState("");
  const noticesSeen = useRef(0);
  const [contextApp, setContextApp] = useState("");
  const [deviceScale, setDeviceScale] = useState(0.84);
  const shell = useRef<HTMLDivElement>(null);
  const gesture = useRef({ x: 0, y: 0, time: 0, zone: "" });
  const [launchOrigin, setLaunchOrigin] = useState(screenOrigin);

  const beginUnlock = () => {
    setPinError("");
    setQuickCamera(false);
    if (work.phone.passcode) setPinOpen(true);
    else unlock();
  };
  const pressTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const gestureConsumed = useRef(false);
  const [pinError, setPinError] = useState("");
  // 輸錯太多次的懲罰：想改次數或時間，改這兩個數字
  const MAX_TRIES = 5; // 連續輸錯幾次就停用
  const LOCK_SECONDS = 46; // 停用多久（秒）
  const [fails, setFails] = useState(0);
  const [disabledUntil, setDisabledUntil] = useState(0);
  const [folder, setFolder] = useState("");
    const [panel, setPanel] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  useEffect(() => {
    setConfirmClear(false);
  }, [panel]);
  const [own, setOwn] = useState(() => initialRuntime(work));
  const [ready, setReady] = useState(creator || !!external);
  const [loadError, setLoadError] = useState("");
  useEffect(() => {
    const el = shell.current;
    if (!el) return;
    const fit = () => {
      setDeviceScale(
        Math.max(
          0.4,
          Math.min(
            1,
            (el.parentElement!.clientWidth - 24) / 407,
            (window.innerHeight - (creator ? 170 : external ? 150 : 40)) / 866,
          ),
        ),
      );
    };
    const observer = new ResizeObserver(fit);
    observer.observe(el.parentElement!);
    window.addEventListener("resize", fit);
    fit();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [creator, ready]);
  const s = external ?? own;
  const runtimeRef = useRef(s);
  runtimeRef.current = s;
  const update = (next: Runtime) => {
    runtimeRef.current = next;
    setOwn(next);
    onRuntime?.(next);
  };
  useEffect(() => {
    let active = true;
    if (creator || external) return;
    void db.saves
      .get(work.id)
      .then((saved) => {
        if (!active) return;
        setReady(true);
      })
      .catch(() => {
        setOwn(dispatch(work, initialRuntime(work), "start"));
        setLoadError("無法讀取存檔。仍可遊玩。");
        setReady(true);
      });
    return () => {
      active = false;
    };
  }, [work.id, work.updatedAt, creator, external]);
  useEffect(() => {
    if (!creator && !external && ready)
      void db.saves
        .put({ id: work.id, state: own })
        .catch(() => setLoadError("存檔失敗，請檢查瀏覽器儲存權限。"));
  }, [own, creator, work.id, external, ready]);
  useEffect(() => {
    if (creator || !ready) return;
    const interval = setInterval(() => {
      const previous = runtimeRef.current;
      const next = advance(work, previous, 1000);
      runtimeRef.current = next;
      const changed =
        next.time !== previous.time ||
        next.trace.join() !== previous.trace.join() ||
        (next.scheduled?.length ?? 0) !== (previous.scheduled?.length ?? 0) ||
        (next.scheduled?.length ?? 0) > 0 ||
        Math.floor((next.elapsedMs ?? 0) / 5000) !==
          Math.floor((previous.elapsedMs ?? 0) / 5000);
      if (changed) update(next);
    }, 1000);
    return () => clearInterval(interval);
  }, [creator, ready, work.id, work.updatedAt]);
  const event = (event: string, target: string) => {
    if (!creator) update(dispatch(work, runtimeRef.current, event, target));
  };
  const captureApp = () => {
    if (!app) return;
    const current = shell.current?.querySelector<HTMLElement>(".app-screen");
    if (!current) return;
    const snapshot = current.cloneNode(true) as HTMLElement;
    snapshot.style.transform = "none";
    snapshot.style.opacity = "1";
    snapshot.style.filter = "none";
    snapshot.style.borderRadius = "0";
    snapshot.querySelectorAll("audio").forEach((el) => el.remove());
    snapshot.querySelectorAll("video").forEach((el) => {
      el.removeAttribute("autoplay");
      el.removeAttribute("src");
    });
    snapshot.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
    appSnapshots.current.set(app, snapshot);
    for (const id of appSnapshots.current.keys())
      if (!recent.includes(id) && id !== app) appSnapshots.current.delete(id);
  };
    const open = (id: string) => {
    if (dead) return; // 沒電黑屏時，什麼 App 都打不開
    if (DECOR_APPS.includes(id)) return;
    if (!work.apps.some((a) => a.id === id && a.installed)) return;
    setApp(id);
    setKeyboard(false);
    setRecent((v) => [id, ...v.filter((a) => a !== id)].slice(0, 8));
    setFolder("");
    setPanel("");
    onOpen?.(id);
    event("openApp", id);
  };
    // 聯絡人詳情頁按「通話」時，請手機打開電話 App
  useEffect(() => {
    const go = (e: Event) => open((e as CustomEvent<string>).detail);
    window.addEventListener("app-open", go);
    return () => window.removeEventListener("app-open", go);
  });
  const installedApps = work.apps.filter((a) => a.installed);
    // 點通知：打開 LINE 並進那個聊天室
  const openLineThread = (thread: string) => {
    requestOpen(thread);
    if (locked) beginUnlock();
  };
  const apps = installedApps.filter((a) => a.visible);
  const unlock = (pin = "") => {
    if (Date.now() < disabledUntil) return; // 停用中，什麼都不處理
    if (!work.phone.passcode || pin === work.phone.passcode) {
      setFails(0);
      setLocked(false);
      setPinOpen(false);
      event("password", pin);
    } else {
      playWrongBuzz();
      const n = fails + 1;
      if (n >= MAX_TRIES) {
        setFails(0);
        setPinError("");
        setDisabledUntil(Date.now() + LOCK_SECONDS * 1000);
      } else {
        setFails(n);
        setPinError(`密碼不正確，還可以嘗試 ${MAX_TRIES - n} 次`);
      }
      setPinOpen(true);
    }
  };
  useEffect(() => {
    if (app && !work.apps.some((a) => a.id === app && a.installed)) setApp("");
  }, [app, work.apps]);
  useEffect(() => () => stopPlayer(), []);
  const np = usePlayer();
  const callInfo = useCallInfo();
        const liveUnread = useLiveUnread();
  const lineNotices = useLineNotices();
  const lineBanner = useLineBanner();
  const lineBadge = creator
    ? 0
    : [...(work.data[LINE_APP] ?? []), ...(s.messages[LINE_APP] ?? [])].filter(
        (i) => !i.outgoing && visible(i, s) && !s.read.includes(i.id),
      ).length + liveUnread;
  // 手機一開機，LINE 劇本就開始計時
  useEffect(() => {
    if (creator || !ready) return;
    bootLineStories(work.phone.owner, () => {
      const n = phoneNow();
      return `${n.date} ${n.time}`;
    });
  }, [creator, ready]);
  // 通知橫幅 3 秒後收起
  useEffect(() => {
    if (!lineBanner) return;
    const timer = setTimeout(dismissBanner, 3000);
    return () => clearTimeout(timer);
  }, [lineBanner]);
    // 鎖定畫面已經看到的通知，解鎖後不要再跳橫幅
  useEffect(() => {
    if (locked && lineBanner) dismissBanner();
  }, [locked, lineBanner]);
    useEffect(() => {
    setPhoneItems([...(work.data.phone ?? []), ...PHONE_ITEMS]);
  }, [work.data.phone]);
    // 把 LINE 對象的頭像交給通知使用
  useEffect(() => {
   const map: Record<string, string> = { ...CONTACT_AVATARS };
    for (const i of work.data[LINE_APP] ?? []) {
      if (i.avatar && !i.outgoing && !map[i.title]) map[i.title] = i.avatar;
    }
    setLineAvatars(map);
  }, [work.data]);
 // 解鎖之後，如果有「要進聊天室」的要求，就打開 LINE
  const pendingThread = usePendingThread();
  useEffect(() => {
    if (locked || !pendingThread || app === LINE_APP) return;
    open(LINE_APP);
  }, [locked, pendingThread]);

  const [islandOpen, setIslandOpen] = useState(false);
  const inMusicApp = ["spotify", "netease", "music"].includes(app);
  const islandCompact = !!np.item && np.playing && !inMusicApp && !islandOpen;
  useEffect(() => {
    if (!np.item) setIslandOpen(false);
  }, [np.item]);
  useEffect(() => {
    if (!islandOpen) return;
    const timer = setTimeout(() => setIslandOpen(false), 3000);
    return () => clearTimeout(timer);
  }, [islandOpen]);
const [clock, setClock] = useState(() => new Date());
useEffect(() => {
  const timer = setInterval(() => setClock(new Date()), 1000);
  return () => clearInterval(timer);
}, []);
const { time: realTime, date: realDate } = phoneNow(clock);
const displayTime = creator ? work.phone.time : realTime;
const displayDate = creator ? work.phone.date : realDate;

/*電量消耗模擬*/

const FAST_CHARGE_MS = 600; // 沒電黑屏時的充電速度：每 0.6 秒 +1%（0→10% 約 6 秒）
const WAKE_LEVEL = 10; // 黑屏時充到幾 % 才開機

const [battery, setBattery] = useState(work.phone.battery);
const [charging, setCharging] = useState(false);
const [dead, setDead] = useState(false); // true = 沒電，黑屏中

useEffect(() => {
  if (creator) return undefined; //
  const timer = setInterval(
    () =>
      setBattery((v) =>
        charging ? Math.min(100, v + 1) : Math.max(0, v - 1),
      ),
    // 黑屏充電：很快；一般充電每 20 秒 +1%；放電每 45 秒 -1%
    dead && charging ? FAST_CHARGE_MS : charging ? 20000 : 45000,
  );

  return () => clearInterval(timer); //
}, [charging, creator, dead]);
const level = creator ? work.phone.battery : battery;
useEffect(() => {
  if (level >= 100 && charging) {
    setCharging(false); // 當電量達到 100% 且正在充電時，自動關閉充電狀態
  }
}, [level, charging]); // 只要電量或充電狀態改變，就會觸發檢查
// 從「沒充電」變成「充電中」的那一刻，播一次音效
const chargeWas = useRef(false);
useEffect(() => {
  if (!creator && charging && !chargeWas.current) playChargeSound();
  chargeWas.current = charging;
}, [charging, creator]);

// 電量到 0：黑屏；充到 WAKE_LEVEL：開機，回到鎖定畫面
useEffect(() => {
  if (creator) return;
 if (level <= 0 && !dead) {
    setDead(true);
    setCharging(false);
    // 沒電：App 全部關閉、音樂停止、面板收起
    setApp("");
    setFolder("");
    setPanel("");
    setKeyboard(false);
    setRecent([]);
    stopPlayer();
  } else if (dead && level >= WAKE_LEVEL) {
    setDead(false);
    setLocked(true);
  }
}, [level, dead, creator]);
const lowWarned = useRef(false);
useEffect(() => {
  if (creator) return;

  if (level > 20) lowWarned.current = false;

  if (level <= 20 && !charging && !lowWarned.current) {
    lowWarned.current = true;
    setBanner(`電量不足 ${level}%，請盡快充電`);

    const timer = setTimeout(() => setBanner(""), 4500);
    return () => clearTimeout(timer);
  }
}, [level, charging, creator]);


  const plugin = getApp(app);
  useEffect(() => {
    const count = s.notifications.length;
    if (!locked && work.phone.notifications && count > noticesSeen.current) {
      setBanner(s.notifications.at(-1) || "");
      const timer = setTimeout(() => setBanner(""), 4500);
      noticesSeen.current = count;
      return () => clearTimeout(timer);
    }
    noticesSeen.current = count;
  }, [s.notifications.length, locked, work.phone.notifications]);
  const dismissNotice = (index: number) =>
    update({
      ...runtimeRef.current,
      notifications: runtimeRef.current.notifications.filter(
        (_, i) => i !== index,
      ),
    });
    const clearLine = () => {
    lineNotices.forEach((n) => dismissLineNotice(n.id));
    setConfirmClear(false);
  };
  return (
    <div
      ref={shell}
      style={{ "--phone-scale": deviceScale } as CSSProperties}
      className={`phone-shell ios18 ${work.phone.theme === "dark" ? "dark-phone" : ""}`}
    >
      <KeyboardContext.Provider value={setKeyboard}>
        <div
          className={`phone-screen wallpaper-${work.phone.wallpaper} ${locked ? "is-locked" : ""} ${app ? "in-app" : ""} ${keyboard ? "keyboard-open" : ""}`}
          data-app={app}
          onDragStart={(e) => e.preventDefault()}
          onPointerDown={(e) => {
            gestureConsumed.current = false;
            const button = (e.target as HTMLElement).closest<HTMLElement>(
              "[data-app-id]",
            );
            if (button) {
              pressTimer.current = setTimeout(() => {
                gestureConsumed.current = true;
                setContextApp(button.dataset.appId || "");
              }, 550);
            }
            const box = e.currentTarget.getBoundingClientRect(),
              x = (e.clientX - box.left) / deviceScale,
              y = (e.clientY - box.top) / deviceScale;
            gesture.current = {
              x,
              y,
              time: Date.now(),
              zone: y < 58 ? "top" : y > 818 ? "bottom" : locked ? "lock" : "",
            };
          }}
          onPointerMove={(e) => {
            if (Math.abs(e.movementX) > 5 || Math.abs(e.movementY) > 5)
              clearTimeout(pressTimer.current);
          }}
          onPointerCancel={() => clearTimeout(pressTimer.current)}
          onPointerUp={(e) => {
            clearTimeout(pressTimer.current);
            const box = e.currentTarget.getBoundingClientRect(),
              y = (e.clientY - box.top) / deviceScale,
              g = gesture.current;
            const dy = y - g.y;
            if (g.zone === "top" && dy > 65)
              setPanel(g.x > 230 ? "control" : "notification");
            else if ((g.zone === "bottom" || g.zone === "lock") && dy < -55) {
              gestureConsumed.current = true;
              if (!locked) captureApp();
              setKeyboard(false);
              if (panel) {
                setPanel("");
              } else if (locked) {
                beginUnlock();
              } else if (g.zone === "bottom") {
                captureApp();
                setPanel("switcher");
              } else {
                setApp("");
                setPanel("");
                setFolder("");
              }
            }
          }}
          onClickCapture={(e) => {
            const target = (e.target as HTMLElement).closest(
              ".home-app-grid button,.dock button",
            );
            if (target) {
              setLaunchOrigin(
                readLauncherOrigin(target as HTMLElement, e.currentTarget),
              );
            }
          }}
        >
          <div className="wallpaper-orb orb-one" />
          <div className="wallpaper-orb orb-two" />
          <div className="status-bar">
            <button
              onClick={() =>
                setPanel(panel === "notification" ? "" : "notification")
              }
              className="status-time"
              aria-label="通知中心"
            >
{displayTime}
<span style={{ width: 16 }} />
</button>
<div
className={
    "dynamic-island" +
    (callInfo.active ? " isl-calling" : "") +
    (islandCompact && !callInfo.active ? " np-compact" : "") +
    (islandOpen && !callInfo.active ? " np-expanded" : "")
  }
  onClick={() => {
    if (callInfo.active) return;
    if (!np.item || (!np.playing && !islandOpen)) return;
    setIslandOpen((v) => !v);
  }}
>
{callInfo.active && (
  <span className="isl-call">
    <CallIcon size={14} />
    <span>
      {callInfo.phase === "in"
        ? fmtCall(callInfo.secs)
        : callInfo.phase === "none"
          ? "無人接聽"
          : "撥號中…"}
    </span>
  </span>
)}
{!callInfo.active && np.item && (islandCompact || islandOpen) && (
  <>
    {/* 只有展開時,才顯示專輯圖片 */}
    {islandOpen && (
      <span className="np-isl-art">
        {coverUrl(np.item.avatar) ? (
          <img src={coverUrl(np.item.avatar)} alt="" />
        ) : (
          <IslandNote size={26} />
        )}
      </span>
    )}

    {islandOpen ? (
      <div className="np-isl-body">
        <div className="np-isl-text">
          <strong>{np.item.title}</strong>
          <small>{np.item.sender}</small>
        </div>
        <div className="np-isl-ctrl">
          <button
            aria-label="上一首"
            onClick={(e) => {
              e.stopPropagation();
              playerPrev();
            }}
          >
            <IslandPrev size={20} fill="currentColor" />
          </button>
          <button
            aria-label={np.playing ? "暫停" : "播放"}
            onClick={(e) => {
              e.stopPropagation();
              playerToggle();
            }}
          >
            {np.playing ? (
              <IslandPause size={22} fill="currentColor" />
            ) : (
              <IslandPlay size={22} fill="currentColor" />
            )}
          </button>
          <button
            aria-label="下一首"
            onClick={(e) => {
              e.stopPropagation();
              playerNext();
            }}
          >
            <IslandNext size={20} fill="currentColor" />
          </button>
        </div>
      </div>
    ) : (
      <span className="np-isl-bars">
        <i />
        <i />
        <i />
      </span>
    )}
  </>
)}
</div>
            <button
              className="signals"
              onClick={() => setPanel(panel === "control" ? "" : "control")}
              aria-label="控制中心"
            >
              <StatusGlyph kind="cellular" />
              <StatusGlyph kind="wifi" />
 <span
    className={`ios-battery${level <= 20 ? " low-battery" : ""}`}
onClick={(e) => {
  e.stopPropagation();

  //  當電量已滿（>= 100%）
  if (level >= 100) {
    setCharging(false); 
    return;              
  }

  //  未滿電時
  setCharging((v) => !v);
}}
  >
    <span
      style={{
        width: `${level}%`,
        background: charging
          ? "#34c759"
          : level <= 10 // 電量極低 (<=10%)：警告紅色
            ? "#ff3b30"
            : undefined,
      }}
    />
<b
  style={{
    color: charging ? "#34c759" : undefined,
  }}
>
  {level}
  {charging && (
    <i
      style={{
        fontSize: 9,
        fontStyle: "normal",
        marginLeft: 1,
        verticalAlign: "1px",
      }}
    >
      ⚡
    </i>
  )}
  {level === 18 && !charging && (
    <i
      style={{
        fontSize: 9,
        fontStyle: "normal",
        marginLeft: 1,
        verticalAlign: "1px",
      }}
    >
      🐰
    </i>
  )}
  {level === 22 && !charging && (
    <i
      style={{
        fontSize: 9,
        fontStyle: "normal",
        marginLeft: 1,
        verticalAlign: "1px",
      }}
    >
      🐱
    </i>
  )}
  {level === 46 && !charging && (
    <i
      style={{
        fontSize: 9,
        fontStyle: "normal",
        marginLeft: 1,
        verticalAlign: "1px",
      }}
    >
      🌸
    </i>
  )}
</b>
              </span>
            </button>
          </div>
          <AnimatePresence mode="wait">
            {locked && !(quickCamera && app === "camera") ? (
              <DeviceLock
                work={
                  s.date
                    ? { ...work, phone: { ...work.phone, date: displayDate } }
                    : work
                }
                time={displayTime}
                notices={s.notifications}
                onDismiss={dismissNotice}
                pinOpen={pinOpen}
                setPinOpen={setPinOpen}
                error={pinError}
                onUnlock={unlock}
                disabledUntil={disabledUntil}
                onLight={() => setPanel("light")}
                onCamera={() => {
                  setQuickCamera(true);
                  open("camera");
                }}
              />
            ) : app && app !== "appstore" ? (
              <AppWindow
                key={app}
                className={`app-screen engine-${plugin.engine} skin-${app}`}
                creator={creator}
                origin={launchOrigin}
              >
                <AppContent
                  app={plugin}
                  name={
                    work.apps.find((a) => a.id === app)?.name ?? plugin.name
                  }
                    items={[
                    ...(work.data[app] ?? []),
                    ...(app === "phone" ? PHONE_ITEMS : []),
                    ...(s.messages[app] ?? []),
                  ]}
                  creator={creator}
                  state={s}
                  onRead={(id) => {
                    if (id === "ig-chat") {
                      setBanner("以 Buddies 視角自由對話，觸發彩蛋");
                      setTimeout(() => setBanner(""), 6000);
                      return;
                    }
                    event("read", id);
                  }}
                  onEdit={(item) => onEdit?.(app, item)}
                  onAdd={() => onAdd?.(app)}
                  onBack={() => setApp("")}
                  onSettings={onSettings}
                  onUi={(key, value) => {
                    const current = runtimeRef.current;
                    update(
                      dispatch(
                        work,
                        {
                          ...current,
                          ui: {
                            ...current.ui,
                            [app]: { ...current.ui?.[app], [key]: value },
                          },
                        },
                        "variable",
                        `ui:${app}:${key}`,
                      ),
                    );
                  }}
                  work={work}
                />
              </AppWindow>
            ) : (
              <HomeLauncher
                key={
                  "home-" + homeRequest + (app === "appstore" ? "store" : "")
                }
                storeOpen={app === "appstore"}
                closeStore={() => setApp("")}
                work={work}
                layout={deviceLayout.layout}
                change={deviceLayout.change}
                importLayout={deviceLayout.importLayout}
                error={deviceLayout.error}
                open={open}
                onFolder={setFolder}
                search={() => setPanel("search")}
                time={displayTime}
                battery={level}
                charging={charging}
                icon={(a, small) => (
                  <AppIcon
                    key={a.id}
                    id={a.id}
                    name={small ? undefined : a.name}
                    small={small}
                    custom={a.icon}
                    date={displayDate}
                    time={displayTime}
                    badge={a.id === LINE_APP ? lineBadge : 0}
                  />
                )}
                clearApp={(id) =>
                  update({
                    ...runtimeRef.current,
                    messages: Object.fromEntries(
                      Object.entries(runtimeRef.current.messages).filter(
                        ([app]) => app !== id,
                      ),
                    ),
                  })
                }
              />
            )}
          </AnimatePresence>
          {dead && (
            <DeadScreen
              level={level}
              charging={charging}
              wake={WAKE_LEVEL}
              onPlug={() => setCharging(true)}
            />
          )}
          {folder && (
            <div className="folder-overlay" onClick={() => setFolder("")}>
              <h2>{folder}</h2>
              <div className="folder-apps" onClick={(e) => e.stopPropagation()}>
                {apps
                  .filter((a) => a.folder === folder)
                  .map((a) => (
                    <button key={a.id} onClick={() => open(a.id)}>
                      <AppIcon id={a.id} name={a.name} custom={a.icon} />
                    </button>
                  ))}
              </div>
              <button className="glass-btn" onClick={() => setFolder("")}>
                關閉資料夾
              </button>
            </div>
          )}
          {panel === "control" && (
            <ControlCenter
              battery={level}
              network={work.phone.network}
              close={() => setPanel("")}
              open={open}
              openPanel={(id) => setPanel(id)}
            />
          )}
          {panel && panel !== "control" && panel !== "switcher" && (
            <div
             className={`system-panel ${panel === "light" ? "flash-on" : ""} ${panel === "notification" ? "notif-center" : ""}`}
            >
                           {panel === "notification" ? (
                <header className="nc-head">
                  <h2>通知中心</h2>
                  <button
                    className="nc-close"
                    aria-label="關閉"
                    onClick={() => setPanel("")}
                  >
                    <CloseIcon size={20} />
                  </button>
                </header>
              ) : (
                <button className="panel-close" onClick={() => setPanel("")}>
                  關閉 <ChevronLeft size={14} />
                </button>
              )}
              {panel === "notification" ? (
                <>
                  {lineNotices.length > 0 && (
                    <>
                      <div className="nc-group">
                        <span>LINE</span>
                                                <small>{lineNotices.length} 條通知</small>
                        {confirmClear ? (
                          <button className="nc-clear on" onClick={clearLine}>
                            清除全部
                          </button>
                        ) : (
                          <button
                            className="nc-clear"
                            aria-label="清除 LINE 通知"
                            onClick={() => setConfirmClear(true)}
                          >
                            <CloseIcon size={14} />
                          </button>
                        )}
                      </div>
                      <div className="nc-list">
                        {[...lineNotices].reverse().map((n) => (
                          <div
                            key={n.id}
                            className="nc-card"
                            {...swipeProps(() => dismissLineNotice(n.id))}
                          >
                            <button
                              className="nc-card-main"
                              onClick={() => {
                                setPanel("");
                                openLineThread(n.thread);
                              }}
                            >
                              <span className="nc-app">
                                <AppIcon id={LINE_APP} small />
                                <b>LINE</b>
                                <small>{ago(n.at)}</small>
                              </span>
                              <span className="nc-body">
                                <span className="nc-text">
                                  <strong>{n.thread}</strong>
                                  <span>{n.text}</span>
                                </span>
                                <NoticeAvatar
                                  thread={n.thread}
                                  className="nc-avatar"
                                />
                              </span>
                            </button>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
{work.phone.notifications && s.notifications.length > 0 && (
  <SystemNotifications
    notices={s.notifications}
    apps={work.apps}
    onOpen={() => {
      setPanel("");
      if (locked) beginUnlock();
      else if (installedApps.some((a) => a.id === "messages"))
        open("messages");
    }}
    onDismiss={dismissNotice}
  />
)}
                </>
              ) : panel === "search" ? (
                <>
                  <h2>搜尋 App</h2>
                  <AppSearch apps={installedApps} open={open} />
                </>
              ) : (
                <h2>手電筒已打開</h2>
              )}
            </div>
          )}
          {!creator && s.choices.length > 0 && !locked && (
            <div className="story-overlay">
              <span className="eyebrow">故事來到一个岔路口</span>
              <h3>你會如何選擇？</h3>
              {s.choices.map((c) => (
                <button
                  key={c.target}
                  onClick={() => update(choose(work, s, c.target))}
                >
                  {c.label}
                  <ArrowUp size={15} />
                </button>
              ))}
            </div>
          )}
          {!creator && s.endings.length > 0 && !locked && (
            <div className="story-overlay ending">
              <span className="eyebrow">ENDING · {s.endings.length}</span>
              <h2>故事在這裡停泊。</h2>
              <p>{s.endings[s.endings.length - 1]}</p>
              <button
                onClick={() => {
                  stopPlayer();
                  update(dispatch(work, initialRuntime(work), "start"));
                  setApp("");
                  setLocked(true);
                }}
              >
                重新開始
              </button>
            </div>
          )}
          {!creator && s.incomingCall && (
            <div className="incoming-call-screen">
              <small>
                {s.incomingCall.status === "ringing" ? "来電" : "通話中"} ·
                作品内模擬
              </small>
              <div className="incoming-avatar">
                {s.incomingCall.caller.slice(0, 1)}
              </div>
              <h2>{s.incomingCall.caller}</h2>
              {s.incomingCall.status === "answered" &&
                (() => {
                  const record = work.data.phone?.find(
                    (i) => i.id === s.incomingCall?.target,
                  );
                  return record?.kind === "audio" && safeMedia(record.media) ? (
                    <audio controls src={safeMedia(record.media)} />
                  ) : (
                    <p>這是一通虛構來電。</p>
                  );
                })()}
              <div className="incoming-actions">
                <button
                  className="decline-call"
                  onClick={() => {
                    const call = runtimeRef.current.incomingCall;
                    if (call)
                      update(
                        dispatch(
                          work,
                          { ...runtimeRef.current, incomingCall: null },
                          call.status === "ringing"
                            ? "callDeclined"
                            : "callEnded",
                          call.target || call.caller,
                        ),
                      );
                  }}
                >
                  <PhoneIcon size={25} />
                  <span>
                    {s.incomingCall.status === "ringing" ? "拒接" : "掛斷"}
                  </span>
                </button>
                {s.incomingCall.status === "ringing" && (
                  <button
                    className="accept-call"
                    onClick={() => {
                      const call = runtimeRef.current.incomingCall;
                      if (call)
                        update(
                          dispatch(
                            work,
                            {
                              ...runtimeRef.current,
                              incomingCall: { ...call, status: "answered" },
                            },
                            "callAnswered",
                            call.target || call.caller,
                          ),
                        );
                    }}
                  >
                    <PhoneIcon size={25} />
                    <span>接聽</span>
                  </button>
                )}
              </div>
            </div>
          )}
          {banner && !locked && (
            <button
              className="device-banner"
              onClick={() => {
                setBanner("");
                setPanel("notification");
              }}
            >
              <AppIcon
                id={notificationContent(banner, work.apps).appId}
                small
              />
              <span>
                <strong>{notificationContent(banner, work.apps).title}</strong>
                <span>{notificationContent(banner, work.apps).body}</span>
              </span>
            </button>
          )}
                              {locked &&
            lineNotices.length > 0 &&
            !pinOpen &&
            (() => {
              const last = lineNotices[lineNotices.length - 1];
              const one = lineNotices.length === 1;
              const when = ago(last.at) === "剛剛" ? "現在" : ago(last.at);
              return (
                <div className="lock-line-notices">
                  <button
                    className="lock-line-notice"
                    onClick={() => openLineThread(last.thread)}
                  >
                                     <span className="ll-avatar">
                      <NoticeAvatar
                        thread={last.thread}
                        className="ll-photo"
                      />
                      <span className="ll-badge">
                        <AppIcon id={LINE_APP} small />
                      </span>
                    </span>
                    <span className="ll-main">
                      <strong>{one ? last.thread : "LINE"}</strong>
                      <span>
                        {one ? last.text : `${lineNotices.length}則訊息`}
                      </span>
                    </span>
                    <small>{when}</small>
                  </button>
                </div>
              );
            })()}
             {lineBanner && !locked && (
            <button
              className="device-banner line-banner"
              onClick={() => {
                const thread = lineBanner.thread;
                dismissBanner();
                openLineThread(thread);
              }}
            >
              <AppIcon id={LINE_APP} small />
              <span>
                <strong>{lineBanner.thread}</strong>
                <span>{lineBanner.text}</span>
              </span>
            </button>
          )}
          {panel === "switcher" && (
            <div className="device-switcher">
              <div
  className="switcher-cards"
  onWheel={(e) => {
    e.currentTarget.scrollLeft += (e.deltaX || e.deltaY) / deviceScale;
  }}
  onPointerDown={(e) => {
    const el = e.currentTarget;
    const x0 = e.clientX;
    const left0 = el.scrollLeft;
    let moved = false;
    const move = (ev: PointerEvent) => {
      const d = ev.clientX - x0;
      if (Math.abs(d) > 6 && !moved) {
        moved = true;
        el.style.scrollSnapType = "none";
      }
      if (moved) el.scrollLeft = left0 - d / deviceScale;
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      el.style.scrollSnapType = "";
      if (moved) {
        // 拖完放開時，不要誤觸「打開 App」
        const stop = (ev: Event) => {
          ev.stopPropagation();
          ev.preventDefault();
        };
        el.addEventListener("click", stop, true);
        setTimeout(() => el.removeEventListener("click", stop, true), 50);
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }}
>
                {recent
                  .filter(
                    (id) =>
                      installedApps.some((a) => a.id === id) &&
                      appSnapshots.current.has(id),
                  )
                  .map((id) => (
                    <button
                      className="recent-app-card"
                      key={id}
                      onClick={() => open(id)}
                    >
                      <span className="recent-app-label">
                        <AppIcon id={id} small />
                        <strong>
                          {work.apps.find((a) => a.id === id)?.name}
                        </strong>
                      </span>
                      <span className="recent-app-window">
                        <span
                          className="recent-app-snapshot"
                          aria-hidden="true"
                          inert
                          ref={(el) => {
                            const snapshot = appSnapshots.current.get(id);
                            if (el && snapshot)
                              el.replaceChildren(snapshot.cloneNode(true));
                          }}
                        />
                      </span>
                    </button>
                  ))}
              </div>
              <button className="switcher-done" onClick={() => setPanel("")}>
                完成
              </button>
            </div>
          )}
          {contextApp && (
            <div
              className="home-context-shade"
              onClick={() => setContextApp("")}
            >
              <div className="home-context-menu">
                <AppIcon id={contextApp} />
                <strong>
                  {work.apps.find((a) => a.id === contextApp)?.name}
                </strong>
                <button
                  onClick={() => {
                    open(contextApp);
                    setContextApp("");
                  }}
                >
                  打開 App
                </button>
                <button
                  onClick={() => {
                    setContextApp("");
                    setPanel("search");
                  }}
                >
                  在 App 庫中查看
                </button>
                <button onClick={() => setContextApp("")}>取消</button>
              </div>
            </div>
          )}
          {keyboard && <DeviceKeyboard close={() => setKeyboard(false)} />}
          {loadError && (
            <button className="runtime-error" onClick={() => setLoadError("")}>
              {loadError}
            </button>
          )}
          <button
            className="home-indicator"
            aria-label="返回桌面"
            onClick={() => {
              if (gestureConsumed.current) return;
              if (locked) {
                beginUnlock();
                return;
              }
              captureApp();
              setHomeRequest((n) => n + 1);
              setKeyboard(false);
              setApp("");
              setFolder("");
              setPanel("");
            }}
          />
          <div className="screen-dimmer" />
          <div className="hardware-reflection" />
        </div>
      </KeyboardContext.Provider>
    </div>
  );
}
function AppSearch({
  apps,
  open,
}: {
  apps: Work["apps"];
  open: (id: string) => void;
}) {
  const [q, set] = useState("");
  return (
    <>
      <input
        autoFocus
        value={q}
        placeholder="App 名稱"
        onChange={(e) => set(e.target.value)}
      />
      {apps
        .filter((a) => a.name.toLowerCase().includes(q.toLowerCase()))
        .map((a) => (
          <button
            className="search-result"
            key={a.id}
            onClick={() => open(a.id)}
          >
            <AppIcon id={a.id} small />
            {a.name}
          </button>
        ))}
    </>
  );
}
function Media({ item }: { item: Item }) {
  const src = safeMedia(item.media);
  return src ? (
    item.kind === "audio" ? (
      <audio controls src={src} />
    ) : item.kind === "video" ? (
      <video controls playsInline src={src} />
    ) : (
      <img loading="lazy" src={src} alt={item.title} />
    )
  ) : (
    <div
      className={`original-art art-${item.id.includes("ticket") ? "ticket" : "rain"}`}
    >
      <span>
        {item.id.includes("ticket") ? "城南 / SOUTHBOUND" : "after the rain"}
      </span>
      <strong>{item.id.includes("ticket") ? "09 · 01" : "雨 後"}</strong>
      <small>
        {item.id.includes("ticket")
          ? "16:30 · 一張未完成的約定"
          : "a little moment of quiet"}
      </small>
    </div>
  );
}
function AppContent({
  app,
  name,
  items,
  creator,
  state,
  onRead,
  onEdit,
  onAdd,
  onBack,
  onSettings,
  onUi,
  work,
}: {
  app: AppPlugin;
  name: string;
  items: Item[];
  creator: boolean;
  state: Runtime;
  onRead: (id: string) => void;
  onEdit: (item: Item) => void;
  onAdd: () => void;
  onBack: () => void;
  onSettings?: () => void;
  onUi?: (key: string, value: UiValue) => void;
  work: Work;
}) {
  const [detail, setDetail] = useState<Item | null>(null);
  const [thread, setThread] = useState("");
  const [tab, setTab] = useState(app.tabs[0]);
  const [q, setQ] = useState("");
  const [pw, setPw] = useState("");
  const [unlocks, setUnlocks] = useState<string[]>([]);
  const [pwError, setPwError] = useState("");
  const [likes, setLikes] = useState<string[]>([]);
  const shown = items
    .filter((i) => creator || visible(i, state))
    .filter((i) =>
      (i.title + i.body + i.sender).toLowerCase().includes(q.toLowerCase()),
    );
  const filtered =
    tab === "收藏"
      ? shown.filter((i) => i.favorite)
      : tab === app.tabs[0]
        ? shown
        : shown.filter((i) => i.folder === tab);
  const read = (i: Item) => {
    if (creator) {
      onEdit(i);
      return;
    }
    setDetail(i);
    if (!i.password || unlocks.includes(i.id)) onRead(i.id);
  };
  const chats = [...new Set(shown.map((i) => i.title))];
  const back = () => {
    if (detail) setDetail(null);
    else if (thread) setThread("");
    else onBack();
  };
  const Skin =
    app.id === "wechat"
      ? WeChatSkin
      : app.id === "whatsapp"
        ? WhatsAppSkin
        : (catalogSkins[app.id as keyof typeof catalogSkins] ?? null);
  const detailView = detail ? (
    <div className="phone-content detail-content">
      {detail.password && !creator && !unlocks.includes(detail.id) ? (
        <div className="locked-note">
          <LockKeyhole size={36} />
          <h3>這條內容已鎖定</h3>
          <input
            type="password"
            placeholder="內容密碼"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
          />
          <button
            onClick={() => {
              if (pw === detail.password) {
                setUnlocks([...unlocks, detail.id]);
                onRead(detail.id);
                setPwError("");
              } else setPwError("密碼不正確");
            }}
          >
            解鎖内容
          </button>
          <small>{pwError}</small>
        </div>
      ) : (
        <>
          <small className="detail-meta">
            {detail.time} · {detail.sender}
          </small>
          <h2>{detail.title}</h2>
          {(detail.media || ["media", "social"].includes(app.engine)) && (
            <Media item={detail} />
          )}
          <RichText value={detail.richText} fallback={detail.body} />
          <dl className="item-metadata">
            {getFields(app.id)
              .filter((f) => detail.meta?.[f.key])
              .map((f) => (
                <div key={f.key}>
                  <dt>{f.label}</dt>
                  <dd>{detail.meta[f.key]}</dd>
                </div>
              ))}
          </dl>
          {detail.folder && (
            <span className="folder-label">
              <Folder size={12} />
              {detail.folder}
            </span>
          )}
          {detail.comments.map((c, i) => (
            <p key={i} className="comment">
              {c}
            </p>
          ))}
        </>
      )}
    </div>
  ) : null;
  if (Skin)
    return (
      <>
        <div className="catalog-slot" hidden={!!detail}>
          <Suspense fallback={<div className="catalog-loading">正在打開…</div>}>
            <Skin
              appId={app.id}
              owner={work.phone.owner}
              virtualTime={realNow().time}
              virtualDate={realNow().date}
              ui={state.ui?.[app.id]}
              onUi={creator ? undefined : onUi}
              name={name}
              items={shown.map((i) =>
               i.outgoing ? i : { ...i, read: state.read.includes(i.id) },
               )}
              creator={creator}
              onRead={onRead}
              onItem={read}
              onAdd={onAdd}
              onBack={onBack}
              thread={thread}
              onThread={setThread}
            />
          </Suspense>
        </div>
        {detail &&
          (socialDetailApps.has(app.id) &&
          (!detail.password || unlocks.includes(detail.id)) ? (
            <SocialDetail
              app={app.id}
              item={detail}
              back={back}
              owner={work.phone.owner}
              ui={state.ui?.[app.id]}
              onUi={onUi}
            />
          ) : nativeDetailApps.has(app.id) &&
            (!detail.password || unlocks.includes(detail.id)) ? (
            <NativeDetail app={app.id} item={detail} back={back} />
          ) : (
            <>
              <div className="app-nav">
                <button aria-label="返回" onClick={back}>
                  <ChevronLeft size={23} />
                </button>
                <strong>{detail.title}</strong>
                <span />
              </div>
              {detailView}
            </>
          ))}
      </>
    );
  return (
    <>
      <div className="app-nav">
        <button onClick={back} aria-label="返回">
          <ChevronLeft size={23} />
          {detail || thread ? "返回" : ""}
        </button>
        <strong>{thread || name}</strong>
        <button
          onClick={
            creator
              ? onAdd
              : () =>
                  document
                    .querySelector<HTMLInputElement>(
                      ".app-screen .phone-search input",
                    )
                    ?.focus()
          }
          aria-label={creator ? "新增内容" : "搜尋内容"}
        >
          {creator ? <Plus size={22} /> : <Search size={20} />}
        </button>
      </div>
      {app.id === "settings" && !detail ? (
        <NativeSettings
          work={work}
          items={items}
          creator={creator}
          onItem={read}
          onSettings={onSettings}
        />
      ) : app.id === "calculator" && !detail ? (
        <NativeCalculator
          items={shown}
          onRead={read}
          ui={state.ui?.[app.id]}
          onUi={onUi}
        />
      ) : detail ? (
        detailView
      ) : app.engine === "messaging" && thread ? (
        <div className="chat-content">
          <div className="chat-time">2026 年 9 月 1 日</div>
          {shown
            .filter((i) => i.title === thread)
            .map((i) => (
              <button
                key={i.id}
                className={`message-row ${i.outgoing ? "outgoing" : ""}`}
                onClick={() => (creator ? onEdit(i) : onRead(i.id))}
              >
                <span className="avatar">{i.sender.slice(0, 1)}</span>
                <span className="bubble">
                  {i.kind === "image" ||
                  i.kind === "audio" ||
                  i.kind === "video" ? (
                    <Media item={i} />
                  ) : i.kind === "transfer" ? (
                    <span className="transfer">
                      ¥ {i.body}
                      <small>虛構轉帳紀錄</small>
                    </span>
                  ) : (
                    i.body
                  )}
                  <small>
                    {i.time.slice(-5)} {i.read ? "✓✓" : ""}
                  </small>
                  {creator && (i.hidden || i.unlock) && (
                    <LockKeyhole size={12} />
                  )}
                </span>
              </button>
            ))}
          {creator ? (
            <button className="chat-compose" onClick={onAdd}>
              ＋ 添加一條消息
            </button>
          ) : (
            <div className="chat-compose muted">
              隨著劇情推進，互動回覆將於此處顯示。
            </div>
          )}
        </div>
      ) : (
        <div
          className={`phone-content ${app.engine === "social" ? "feed-content" : ""}`}
        >
          {app.engine !== "media" && (
            <div className="phone-search">
              <Search size={15} />
              <input
                placeholder={`搜尋${name}`}
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
          )}
          {app.engine === "messaging" ? (
            chats.map((t) => {
              const list = shown.filter((i) => i.title === t),
                last = list[list.length - 1];
              return (
                <button
                  className="contact-row"
                  key={t}
                  onClick={() => {
                    setThread(t);
                    onRead(t);
                  }}
                >
                  <span className="avatar" style={{ background: app.color }}>
                    {t.slice(0, 1)}
                  </span>
                  <span>
                    <strong>{t}</strong>
                    <p>{last.body}</p>
                  </span>
                  <small>{last.time.slice(-5)}</small>
                </button>
              );
            })
          ) : app.engine === "media" ? (
            <>
              <div className="media-heading">
                <h1>{tab}</h1>
                <p>{filtered.length} 故事片段</p>
              </div>
              <div className="media-grid">
                {filtered.map((i) => (
                  <button key={i.id} onClick={() => read(i)}>
                    <Media item={i} />
                    <span>
                      {i.title} {creator && i.hidden ? "· 隱藏" : ""}
                    </span>
                  </button>
                ))}
              </div>
            </>
          ) : app.engine === "social" ? (
            filtered.map((i) => (
              <article className="social-post" key={i.id}>
                <div className="post-author">
                  <span className="avatar" style={{ background: app.color }}>
                    {i.sender.slice(0, 1)}
                  </span>
                  <div>
                    <strong>{i.sender}</strong>
                    <small>{i.time}</small>
                  </div>
                  <button aria-label="查看貼文詳情" onClick={() => read(i)}>
                    <MoreHorizontal size={20} />
                  </button>
                </div>
                <button className="post-image" onClick={() => read(i)}>
                  <Media item={i} />
                </button>
                <div className="post-actions">
                  <button
                    aria-label="虛構點讚"
                    onClick={() =>
                      setLikes(
                        likes.includes(i.id)
                          ? likes.filter((id) => id !== i.id)
                          : [...likes, i.id],
                      )
                    }
                  >
                    <Heart
                      size={22}
                      fill={likes.includes(i.id) ? "#d67670" : "none"}
                    />
                  </button>
                  <button aria-label="查看評論" onClick={() => read(i)}>
                    <MessageCircle size={22} />
                  </button>
                  <small>
                    {i.likes + (likes.includes(i.id) ? 1 : 0)} 次虛構喜歡
                  </small>
                </div>
                <button className="post-text" onClick={() => read(i)}>
                  <strong>{i.title}</strong>
                  <p>{i.body}</p>
                </button>
              </article>
            ))
          ) : (
            filtered.map((i) => (
              <button
                key={i.id}
                className={`record-row ${app.engine === "document" ? "document-row" : ""}`}
                onClick={() => read(i)}
              >
                <div className="record-symbol">
                  {app.engine === "records" ? (
                    <app.icon size={20} />
                  ) : (
                    <span>{i.title.slice(0, 1)}</span>
                  )}
                </div>
                <div>
                  <strong>{i.title}</strong>
                  <p>{i.body.split("\n")[0]}</p>
                  <small>
                    {i.time} {i.folder && `· ${i.folder}`}
                  </small>
                </div>
                {i.password || i.hidden ? (
                  <LockKeyhole size={14} />
                ) : (
                  <ChevronLeft className="chevron-right" size={16} />
                )}
              </button>
            ))
          )}
          {!filtered.length && app.engine !== "messaging" && (
            <div className="empty-app">
              <app.icon size={36} />
              <h3>這一頁還很安靜</h3>
              <p>
                {creator
                  ? "添加屬於這個 App 的故事内容。"
                  : "暂时没有可瀏覽的内容。"}
              </p>
            </div>
          )}
          {creator && (
            <button className="phone-add" onClick={onAdd}>
              <Plus size={15} />
              添加
              {app.engine === "messaging"
                ? "聊天"
                : app.engine === "social"
                  ? "貼文"
                  : app.engine === "media"
                    ? "素材"
                    : "内容"}
            </button>
          )}
        </div>
      )}
      {!detail &&
        !thread &&
        app.id !== "calculator" &&
        app.id !== "settings" && (
          <div className="app-tabs">
            {app.tabs.map((t, i) => (
              <button
                key={t}
                className={tab === t ? "selected" : ""}
                onClick={() => setTab(t)}
              >
                {i === 0 ? (
                  <MessageCircle size={17} />
                ) : i === 1 ? (
                  <Search size={17} />
                ) : (
                  <UsersIcon />
                )}
                <span>{t}</span>
              </button>
            ))}
          </div>
        )}
    </>
  );
}
function UsersIcon() {
  return <PhoneIcon size={17} />;
}