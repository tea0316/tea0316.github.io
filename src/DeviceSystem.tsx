/*模擬 iPhone 的系統介面與操作功能*/
import { SystemNotifications } from "./SystemNotifications";
import {
  ConnectivityModule,
  SliderModule,
} from "./vendor/ios-web/ControlModules";
import { UnlockHandle } from "./vendor/ios-web/UnlockHandle";
import { useState, useEffect, createContext, useContext } from "react";
import { useVolume } from "./volume";
import { playKeyTick } from "./lockSound";
import { coverUrl as _coverUrl, playerNext, playerPrev, playerToggle, usePlayer } from "./player";
import {
  composerTap,
  getDraft,
  isLocked,
  sendDraft,
  setDraft,
  useDraft,
  useCanSend,
} from "./draftStore";
import {
  LockKeyhole,
  Flashlight,
  Camera,
  Delete,
  ChevronDown,
  Play,
  Pause,
  ArrowUp,
  SkipForward,
  Moon,
  RotateCcw,
  Monitor,
  Timer,
  Calculator,
  Globe,
  Mic,
  ChevronUp,
  Plus,
  Power,
  Signal,
  House,
  ScanLine,
  Circle,
  Radio,
  Wifi,
  Battery,
  Heart,
  Music2,
  Airplay,
  ChevronRight,
  Lock,
} from "lucide-react";
import { motion } from "motion/react";
import type { Work } from "./schema";
export const KeyboardContext = createContext<(open: boolean) => void>(() => {});
export function NativeComposer({
  creator,
  onAdd,
}: {
  creator: boolean;
  onAdd: () => void;
}) {
  const open = useContext(KeyboardContext);
  const draft = useDraft();
  return (
    <button
      className="native-compose-field"
      aria-label={creator ? "新增訊息" : "輸入訊息"}
            onClick={() => {
        if (creator) onAdd();
        else {
          open(true);
          composerTap();
        }
      }}
    >
      {creator ? "添加訊息" : draft}
    </button>
  );
}
export function DeviceLock({
  work,
  time,
  notices,
  onDismiss,
  pinOpen,
  setPinOpen,
  error,
  onUnlock,
  onCamera,
  onLight,
  disabledUntil = 0,
}: {
  work: Work;
  time: string;
  notices: string[];
  onDismiss: (index: number) => void;
  pinOpen: boolean;
  setPinOpen: (v: boolean) => void;
  error: string;
  onUnlock: (v: string) => void;
  onCamera: () => void;
  onLight: () => void;
  disabledUntil?: number; // 輸錯太多次：到這個時間點之前，手機停用
}) {
  const [code, setCode] = useState("");
  // 停用倒數：每秒更新一次，倒數到 0 才讓玩家再輸入
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (disabledUntil <= Date.now()) return undefined;
    setNow(Date.now());
    const timer = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= disabledUntil) clearInterval(timer); // 倒數結束就停止
    }, 500);
    return () => clearInterval(timer);
  }, [disabledUntil]);
  const left = Math.max(0, Math.ceil((disabledUntil - now) / 1000));
  const leftText = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  useEffect(() => {
    if (error) setCode("");
  }, [error]);
  useEffect(() => {
    if (!pinOpen) setCode("");
  }, [pinOpen]);
  const digit = (key: string) => {
    if (left > 0) return;
    playKeyTick();
    const value = key === "⌫" ? code.slice(0, -1) : (code + key).slice(0, 12);
    setCode(value);
    if (
      /^\d+$/.test(work.phone.passcode) &&
      value.length === work.phone.passcode.length
    ) {
      onUnlock(value);
      setCode("");
    }
  };
  const open = () => (work.phone.passcode ? setPinOpen(true) : onUnlock(""));
  return (
    <motion.div
      className={"lock-screen device-lock " + (pinOpen ? "pin-open" : "")}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ y: -852, opacity: 0 }}
      transition={{ duration: 0.48, ease: [0.32, 0.72, 0, 1] }}
    >
      {!pinOpen ? (
        <>
          <div className="lock-clock-block">
            <LockKeyhole size={18} />
            <p>
              {new Intl.DateTimeFormat("ja-JP", {
                month: "long",
                day: "numeric",
                weekday: "long",
                timeZone: "Asia/Tokyo",
              }).format(
                new Date((work.phone.date || "2026-09-01") + "T12:00:00Z"),
              )}
            </p>
            <h1>{time}</h1>
          </div>
          <div className="lock-notifications">
            {work.phone.notifications && (
              <SystemNotifications
                compact
                notices={notices}
                apps={work.apps}
                onOpen={open}
                onDismiss={onDismiss}
              />
            )}
          </div>
          <UnlockHandle onUnlock={open} />

          <div className="lock-tools">
            <button onClick={onLight} aria-label="手電筒">
              <Flashlight size={23} />
            </button>
            <button
              onClick={onCamera}
              disabled={
                !work.apps.some((a) => a.installed && a.id === "camera")
              }
              aria-label="相機"
            >
              <Camera size={25} />
            </button>
          </div>
        </>
      ) : left > 0 ? (
        <div className="device-passcode device-disabled">
          <LockKeyhole size={22} />
          <h2>iPhone 已停用</h2>
          <p style={{ margin: "14px 0 0", fontSize: 17, opacity: 0.85 }}>
            請於 {leftText} 後再試一次
          </p>
          <div className="pin-footer">
            <button onClick={() => setPinOpen(false)}>取消</button>
            <span />
          </div>
        </div>
      ) : (
        <div className="device-passcode">
          <LockKeyhole size={22} />
          <h2>輸入密碼</h2>
          <div
            key={error}
            className={"passcode-dots " + (error ? "pin-shake" : "")}
            aria-label={"已輸入" + code.length + "位密碼"}
          >
            {Array.from({ length: work.phone.passcode.length }, (_, i) => (
              <i key={i} className={i < code.length ? "filled" : ""} />
            ))}
          </div>
          <input
            className={
              /^\d+$/.test(work.phone.passcode)
                ? "accessible-pin"
                : "legacy-passcode"
            }
            aria-label="鎖定畫面密碼"
            autoComplete="off"
            inputMode="numeric"
            type="password"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && onUnlock(code)}
          />
          <div className="pin-keypad">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", ""].map(
              (n, i) =>
                n ? (
                  <button
                    key={i}
                    aria-label={"密碼鍵盤" + n}
                    onClick={() => digit(n)}
                  >
                    <b>{n}</b>
                    <small>
                      {
                        [
                          "",
                          "",
                          "ABC",
                          "DEF",
                          "GHI",
                          "JKL",
                          "MNO",
                          "PQRS",
                          "TUV",
                          "WXYZ",
                        ][Number(n)]
                      }
                    </small>
                  </button>
                ) : (
                  <span key={i} />
                ),
            )}
          </div>
          <span role="status" className="pin-error">
            {error}
          </span>
          {!/^[0-9]+$/.test(work.phone.passcode) && (
            <button onClick={() => onUnlock(code)}>解鎖</button>
          )}
          <div className="pin-footer">
            <button onClick={() => setPinOpen(false)}>取消</button>
            <button
              aria-label="刪除一位密碼"
              onClick={() => (code ? digit("⌫") : setPinOpen(false))}
            >
              {code ? "刪除" : "取消"}
            </button>
          </div>
        </div>
      )}
    </motion.div>
  );
}
export function ControlCenter({
  battery = 94,
  network,
  close,
  open,
  openPanel,
}: {
  battery?: number;
  network: string;
  close: () => void;
  open: (id: string) => void;
  openPanel: (id: string) => void;
}) {

   const [rotation, setRotation] = useState(true),
    [focus, setFocus] = useState(false);
  const [brightness, setBrightness] = useState(50);
const [sharedVolume, setSharedVolume] = useVolume();
  const player = usePlayer();
  const [tool, setTool] = useState("");
  return (
    <motion.div
      className="system-panel device-control"
      initial={{ y: -70, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: -100, opacity: 0 }}
    >
      <button className="cc-close" aria-label="關閉控制中心" onClick={close}>
        <Power />
      </button>
      <button
        className="cc-edit"
        aria-label="控制中心編輯"
        onClick={() => setTool("編輯控制中心")}
      >
        <Plus />
      </button>
      <div className="cc-current">
        <span>
          <Airplay size={13} />
        </span>
        控制中心 <ChevronRight size={16} />
      </div>
      <div className="cc-status" aria-label={"行動數據 " + network}>
        <div>
          <span>
            <Signal size={18} />
            <small>主</small> Sony電信 <Wifi size={17} />
          </span>
          <span>
            <Signal size={18} />
            <small>副</small> 種子花電信
          </span>
        </div>
        <span>
          <Lock size={13} /> {battery}% <Battery size={27} />
        </span>
      </div>
      <nav className="cc-page-rail" aria-label="控制中心分類">
        {[Heart, Music2, House, Radio].map((Icon, i) => (
          <button
            key={i}
            aria-label={["常用", "影音", "家庭", "連線"][i]}
            onClick={() =>
              document
                .querySelector(
                  [".cc-grid", ".cc-music", ".cc-home", ".cc-connect"][i],
                )
                ?.scrollIntoView({ block: "nearest", behavior: "smooth" })
            }
          >
            <Icon fill={i === 0 ? "currentColor" : "none"} />
          </button>
        ))}
      </nav>
      <div className="cc-grid">
        <ConnectivityModule />
<div className="cc-music">
  <div className="cc-media-top">
  <span>
    <Music2 size={28} />
  </span>
  <Airplay size={21} />
</div>
  <div className="cc-media-title">
    <strong>{player.item ? player.item.title : "未播放"}</strong>
    <small>{player.item ? player.item.sender : "音樂"}</small>
  </div>
  <div>
    <button aria-label="上一首" onClick={playerPrev}>
      <SkipForward style={{ transform: "rotate(180deg)" }} />
    </button>
    <button
      aria-label={player.playing ? "暫停" : "播放"}
      onClick={playerToggle}
    >
      {player.playing ? (
        <Pause fill="currentColor" />
      ) : (
        <Play fill="currentColor" />
      )}
    </button>
    <button aria-label="下一首" onClick={playerNext}>
      <SkipForward />
    </button>
  </div>
</div>
        <button
          className={"cc-square " + (rotation ? "cc-white" : "")}
          aria-label="螢幕鎖定"
          aria-pressed={rotation}
          onClick={() => setRotation(!rotation)}
        >
          <span className="cc-rotation">
            <RotateCcw />
            <Lock size={14} />
          </span>
        </button>
        <button
          className="cc-square"
          onClick={() => setTool(tool ? "" : "螢幕鏡像")}
          aria-label="螢幕鏡像"
        >
          <Monitor />
        </button>
        <SliderModule
          type="brightness"
          value={brightness}
          onChange={setBrightness}
        />
        <SliderModule
  type="volume"
  value={Math.round(sharedVolume * 100)}
  onChange={(v) => setSharedVolume(v / 100)}
/>
        <button
          className={"cc-focus " + (focus ? "cc-white" : "")}
          aria-pressed={focus}
          onClick={() => setFocus(!focus)}
        >
          <Moon />
          <span>專注模式</span>
          <ChevronDown size={14} />
        </button>
        <button className="cc-home" onClick={() => setTool("家庭")}>
          <House size={38} />
          <span>What's "KAZOKU"?</span>
        </button>
{[
          { icon: Flashlight, label: "手電筒", run: () => openPanel("light") },
          { icon: Timer, label: "計時器", run: () => open("clock") },
          { icon: Calculator, label: "計算機", run: () => open("calculator") },
          { icon: Camera, label: "相機", run: () => open("camera") },
        ].map((t, i) => (
          <button
            className={"cc-square cc-tool-" + i}
            aria-label={t.label}
            key={i}
            onClick={t.run}
          >
            <t.icon />
          </button>
        ))}
        {[ScanLine, Circle, Radio].map((Icon, i) => (
          <button
            key={i}
            className={"cc-square cc-bottom-tool cc-bottom-" + i}
            aria-label={["掃碼", "螢幕錄影", "聲音辨識"][i]}
            onClick={() => setTool(["掃碼", "螢幕錄影", "聲音辨識"][i])}
          >
            <Icon />
          </button>
        ))}
      </div>
      {tool === "螢幕鏡像" && (
        <div className="cc-tool">
          <strong>{tool}</strong>
          <p>正在搜索設備…</p>
          <button onClick={() => setTool("")}>完成</button>
        </div>
      )}
      <button className="cc-dismiss" onClick={close}>
        向上滑動以關閉
        <ChevronUp size={16} />
      </button>
    </motion.div>
  );
}
function typeInto(t: string) {
  if (isLocked()) return;
  setDraft(getDraft() + t);
}

function eraseOne() {
  if (isLocked()) return;
  setDraft(getDraft().slice(0, -1));
}

function pressEnter() {
  sendDraft();
}
export function DeviceKeyboard({ close }: { close: () => void }) {
  const canSend = useCanSend();
  const [shift, setShift] = useState(false),
    [numbers, setNumbers] = useState(false);
  return (
    <div
      className="device-keyboard"
      role="dialog"
      aria-label="螢幕鍵盤"
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className="keyboard-draft">
        <button aria-label="收起鍵盤" onClick={close}>
          <ChevronDown />
        </button>
      </div>
      <div className="keyboard-candidates">
        {["我", "你", "好的"].map((v) => (
          <button key={v} onClick={() => typeInto(v)}>
            {v}
          </button>
        ))}
      </div>
      {(numbers
        ? ["1234567890", "-/:;()¥&@", ".,?!'"]
        : ["qwertyuiop", "asdfghjkl", "zxcvbnm"]
      ).map((row, i) => (
        <div className="keyboard-row" key={i}>
          {i === 2 && (
            <button
              className="key-special"
              aria-label="切換大小寫"
              onClick={() => setShift(!shift)}
            >
              <ArrowUp size={19} />
            </button>
          )}
          {[...row].map((k) => (
            <button
              key={k}
              onClick={() => {
                typeInto(shift ? k.toUpperCase() : k);
                if (shift) setShift(false);
              }}
            >
              {shift ? k.toUpperCase() : k}
            </button>
          ))}
          {i === 2 && (
            <button className="key-special" aria-label="退格" onClick={eraseOne}>
              <Delete size={20} />
            </button>
          )}
        </div>
      ))}
      <div className="keyboard-row keyboard-bottom">
        <button onClick={() => setNumbers(!numbers)}>
          {numbers ? "ABC" : "123"}
        </button>
        <button className="key-space" onClick={() => typeInto(" ")}>
          空格
        </button>
           <button className={canSend ? "key-ready" : ""} onClick={pressEnter}>
          傳送
        </button>
      </div>
      <div className="keyboard-accessories">
        <Globe size={24} />
        <Mic size={23} />
      </div>
    </div>
  );
}
export { NativeSettings } from "./ios/Settings";