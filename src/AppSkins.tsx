/*ig、微信、WhatsAppApp 的模擬介面*/
import { NativeComposer } from "./DeviceSystem";
import { useSkinState } from "./skinState";
import { useVolume } from "./volume";
import { usePlayer, playerToggle } from "./player";
import { useEffect, useMemo, useRef, useState } from "react";
import { CHAT_BOTS, DEFAULT_BOT } from "./igChatBots";
import { createPortal } from "react-dom";
import { coverUrl } from "./player";
import {
  ChevronLeft,
  Plus,
  CirclePlus,
  Search,
  MessageCircle,
  Users,
  Compass,
  User,
  Camera,
  Phone,
  Video,
  Settings,
  Heart,
  Send,
  Repeat2,
  Play,
  Bookmark,
  MoreHorizontal,
  Mic,
  Smile,
  Grid,
  CheckCheck,
  Star,
  Music,
  Volume2, 
  VolumeX, 
  Image as ImageIcon,
  Layers,
  House, 
  Lock, 
  Menu,
  CirclePlay, 
  ShoppingBag,
  ArrowLeft, 
  ChevronRight, 
  Image,
} from "lucide-react";
import { safeMedia, type Item, type UiValue } from "./schema";
export type SkinProps = {
  ui?: Record<string, UiValue>;
  onUi?: (key: string, value: UiValue) => void;
  appId?: string;
  owner?: string;
  virtualTime?: string;
  virtualDate?: string;
  name: string;
  items: Item[];
  creator: boolean;
  onRead: (id: string) => void;
  onItem: (i: Item) => void;
  onAdd: () => void;
  onBack: () => void;
  thread: string;
  onThread: (s: string) => void;
  fireEv?: (name: string, data: { subject: string; text: string }) => void; 
};
function Avatar({
  name,
  round = false,
  src = "",
}: {
  name: string;
  round?: boolean;
  src?: string;
}) {
  return (
    <span className={`skin-avatar ${round ? "round" : ""}`}>
      {/^(\.\/|\/|data:image\/)/.test(safeMedia(src)) ? (
        <img src={safeMedia(src)} alt="" />
      ) : (
        name.slice(0, 1)
      )}
    </span>
  );
}
function ItemMedia({ item }: { item: Item }) {
  const src = safeMedia(item.media);
  return src ? (
    item.kind === "audio" ? (
      <audio controls src={src} />
    ) : item.kind === "video" ? (
      <video controls playsInline src={src} />
    ) : (
      <img loading="lazy" alt={item.title} src={src} />
    )
  ) : (
    <div className="skin-photo">
      <span>{item.title}</span>
    </div>
  );
}
function MessageList({
  items,
  creator,
  onItem,
  onRead,
  whatsapp = false,
}: {
  items: Item[];
  creator: boolean;
  onItem: (i: Item) => void;
  onRead: (id: string) => void;
  whatsapp?: boolean;
}) {
  return (
    <div className={`skin-messages ${whatsapp ? "wa-wallpaper" : ""}`}>
      <div className="skin-date">{items[0]?.time.slice(0, 10)}</div>
      {items.map((i) => (
        <div
          key={i.id}
          className={`skin-message ${i.outgoing ? "outgoing" : ""}`}
        >
          {!whatsapp && !i.outgoing && (
            <Avatar name={i.sender} src={i.avatar} />
          )}
          <button
            className="skin-bubble"
            onClick={() => (creator ? onItem(i) : onRead(i.id))}
          >
            {["image", "audio", "video"].includes(i.kind) ? (
              <ItemMedia item={i} />
            ) : i.kind === "transfer" ? (
              <div className="skin-transfer">
                ¥ {i.body}
                <small>轉帳紀錄 · 虛構</small>
              </div>
            ) : (
              i.body
            )}
            <small className={whatsapp ? undefined : "wx-message-time"}>
              {i.time.slice(-5)}{" "}
              {whatsapp && i.outgoing && <CheckCheck size={11} />}
            </small>
          </button>
          {!whatsapp && i.outgoing && <Avatar name={i.sender} src={i.avatar} />}
        </div>
      ))}
    </div>
  );
}
function Compose({
  creator,
  onAdd,
  wa = false,
}: {
  creator: boolean;
  onAdd: () => void;
  wa?: boolean;
}) {
  return (
    <div className={`skin-compose ${wa ? "wa-compose" : ""}`}>
      {wa ? <Plus size={20} /> : <Mic size={20} />}
      <NativeComposer creator={creator} onAdd={onAdd} />

      <Smile size={21} />
      {wa ? <Mic size={20} /> : <Plus size={22} />}
    </div>
  );
}
export function WeChatSkin(p: SkinProps) {
  const [tab, setTab] = useState("微信"),
    [query, setQuery] = useState(""),
    [moments, setMoments] = useState(false),
    [menu, setMenu] = useState(false),
    [searchOpen, setSearchOpen] = useState(false),
    [utility, setUtility] = useState("");
  const [readThreads, setReadThreads] = useSkinState<string[]>(
    p,
    "readThreads",
    [],
  );
  const conversations = [
    ...new Set(
      p.items
        .filter((i) => !["朋友圈", "我"].includes(i.folder))
        .map((i) => i.title),
    ),
  ];
  const contacts = [
    ...new Set(p.items.map((i) => i.sender).filter((s) => s !== "我")),
  ];
  const posts = p.items.filter(
    (i) => i.folder === "朋友圈" || i.kind === "post",
  );
  return (
    <div
      className="wechat-ui independent-skin"
      data-tab={tab}
      data-thread={!!p.thread}
      data-moments={moments}
      data-utility={!!utility}
    >
      <div className="app-nav wx-nav">
        <button
          aria-label={utility || p.thread || moments ? "返回" : "收藏"}
          onClick={() =>
            utility
              ? setUtility("")
              : p.thread
                ? p.onThread("")
                : moments
                  ? setMoments(false)
                  : setUtility("收藏")
          }
        >
          {utility || p.thread || moments ? (
            <ChevronLeft size={22} />
          ) : (
            <Star size={22} />
          )}
        </button>
        <strong>
          {utility ||
            p.thread ||
            (moments ? "朋友圈" : tab === "微信" ? p.name : tab)}
        </strong>
        <button
          aria-label={
            p.creator ? "新增內容" : p.thread ? "聊天詳情" : "微信菜單"
          }
          onClick={
            p.creator
              ? p.onAdd
              : () => (p.thread ? setUtility("聊天訊息") : setMenu(!menu))
          }
        >
          {p.thread ? <MoreHorizontal size={22} /> : <CirclePlus size={22} />}
        </button>
      </div>
      {menu && (
        <div className="wx-popup-menu" role="menu">
          {["搜尋", "發起群組聊天", "新增好友", "掃一掃", "收付款"].map((label) => (
            <button
              role="menuitem"
              key={label}
              onClick={() => {
                setMenu(false);
                if (label === "搜尋") {
                  setSearchOpen(true);
                } else setUtility(label);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {utility ? (
        <div className="skin-scroll wx-utility">
          {utility === "聊天訊息" && (
            <div className="wx-members">
              {[
                ...new Set(
                  p.items
                    .filter((i) => i.title === p.thread)
                    .map((i) => i.sender),
                ),
              ].map((name) => (
                <div key={name}>
                  <Avatar
                    name={name}
                    src={p.items.find((i) => i.sender === name)?.avatar}
                  />
                  <small>{name}</small>
                </div>
              ))}
            </div>
          )}
          {p.items
            .filter((i) => i.folder === utility)
            .map((i) => (
              <button
                key={i.id}
                className="wx-discovery"
                onClick={() => p.onItem(i)}
              >
                {i.title}
                <span>›</span>
              </button>
            ))}
          {!p.items.some((i) => i.folder === utility) &&
            utility !== "聊天訊息" && <p className="skin-empty">暫無內容</p>}
        </div>
      ) : p.thread ? (
        <>
          <MessageList
            items={p.items.filter((i) => i.title === p.thread)}
            creator={p.creator}
            onItem={p.onItem}
            onRead={p.onRead}
          />
          <Compose creator={p.creator} onAdd={p.onAdd} />
        </>
      ) : moments ? (
        <div className="wx-moments">
          <div className="wx-moment-cover">
            <Camera size={32} />
            <span>朋友圈</span>
          </div>
          {posts.map((i) => (
            <button
              key={i.id}
              className="wx-moment-post"
              onClick={() => p.onItem(i)}
            >
              <Avatar name={i.sender} />
              <div>
                <strong>{i.sender}</strong>
                <p>{i.body}</p>
                {i.media && <ItemMedia item={i} />}
                <small>{i.time}</small>
              </div>
            </button>
          ))}
          {!posts.length && <p className="skin-empty">暫無朋友圈動態</p>}
          {p.creator && (
            <button className="phone-add" onClick={p.onAdd}>
              添加朋友圈動態
            </button>
          )}
        </div>
      ) : (
        <div className="skin-scroll">
          {tab === "微信" ? (
            <>
              {searchOpen && (
                <label className="wx-search">
                  <Search size={14} />
                  <input
                    aria-label="搜尋微信內容"
                    placeholder="搜尋"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </label>
              )}
              {conversations
                .filter(
                  (t) =>
                    t.includes(query) ||
                    p.items.some(
                      (i) => i.title === t && i.body.includes(query),
                    ),
                )
                .map((t) => {
                  const list = p.items.filter((i) => i.title === t),
                    last = list.at(-1)!;
                  return (
                    <button
                      className="wx-chat-row"
                      key={t}
                      onClick={() => {
                        setReadThreads((v) => (v.includes(t) ? v : [...v, t]));
                        p.onThread(t);
                        p.onRead(t);
                      }}
                    >
                      <span className="wx-chat-avatar">
                        <Avatar name={t} src={last.avatar} />
                        {!readThreads.includes(t) &&
                          list.some((i) => !i.read) && (
                            <b className="wx-unread">
                              {list.filter((i) => !i.read).length}
                            </b>
                          )}
                      </span>
                      <div>
                        <strong>{t}</strong>
                        <p>{last.body}</p>
                      </div>
                      <time>{last.time.slice(-5)}</time>
                    </button>
                  );
                })}
              {!conversations.length && <p className="skin-empty">暫無聊天</p>}
            </>
          ) : tab === "聯絡人" ? (
            <>
              <div className="wx-section-label">聯絡人</div>
              {contacts.map((c) => (
                <button
                  key={c}
                  className="wx-contact"
                  onClick={() => {
                    const item = p.items.find((i) => i.sender === c);
                    if (item) {
                      p.onThread(item.title);
                      p.onRead(item.title);
                    }
                  }}
                >
                  <Avatar
                    name={c}
                    src={p.items.find((i) => i.sender === c)?.avatar}
                  />
                  {c}
                </button>
              ))}
            </>
          ) : tab === "發現" ? (
            <div className="wx-discover-groups">
              {[
                [Camera, "朋友圈", "#26a958"],
                [Play, "視頻號", "#fa9d3b"],
                [Music, "聽一聽", "#fa5151"],
              ].map(([Icon, label, color]) => {
                const Glyph = Icon as typeof Camera;
                return (
                  <button
                    key={String(label)}
                    className="wx-discovery"
                    onClick={() =>
                      label === "朋友圈"
                        ? setMoments(true)
                        : setUtility(String(label))
                    }
                  >
                    <Glyph size={22} style={{ color: String(color) }} />
                    {String(label)}
                    <span>›</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <>
              <div className="wx-profile">
                <Avatar name={p.owner || "機主"} />
                <div>
                  <h2>{p.owner || "機主"}</h2>
                  <small>微信號：未設置</small>
                  <button
                    className="wx-profile-status"
                    onClick={() => setUtility("狀態")}
                  >
                    ＋ 狀態
                  </button>
                </div>
              </div>
              <div className="wx-profile-menu">
                {[
                  [MessageCircle, "服務", "#07c160"],
                  [Layers, "收藏", "#e8a828"],
                  [ImageIcon, "朋友圈", "#3a9bd9"],
                  [Layers, "作品", "#329dd8"],
                  [ShoppingBag, "小店與卡包", "#ed7c59"],
                  [Smile, "表情", "#f7b900"],
                  [Settings, "設置", "#1696d2"],
                ].map(([Icon, label, color]) => {
                  const Glyph = Icon as typeof Settings;
                  return (
                    <button
                      key={String(label)}
                      className="wx-discovery"
                      onClick={() =>
                        label === "朋友圈"
                          ? setMoments(true)
                          : setUtility(String(label))
                      }
                    >
                      <Glyph size={22} style={{ color: String(color) }} />
                      {String(label)}
                      <span>›</span>
                    </button>
                  );
                })}
              </div>
              {p.items
                .filter((i) => i.folder === "我")
                .map((i) => (
                  <button
                    className="wx-discovery"
                    key={i.id}
                    onClick={() => p.onItem(i)}
                  >
                    <User size={18} />
                    {i.title}
                    <span>›</span>
                  </button>
                ))}
              {p.creator && (
                <button className="phone-add" onClick={p.onAdd}>
                  編輯個人檔案內容
                </button>
              )}
            </>
          )}
        </div>
      )}
      {!p.thread && !moments && !utility && (
        <nav className="wx-bottom">
          {[
            { label: "微信", icon: MessageCircle },
            { label: "聯絡人", icon: Users },
            { label: "發現", icon: Compass },
            { label: "我", icon: User },
          ].map((t) => (
            <button
              className={tab === t.label ? "selected" : ""}
              key={t.label}
              onClick={() => setTab(t.label)}
            >
              <t.icon size={21} />
              <span>{t.label}</span>
            </button>
          ))}
        </nav>
      )}
    </div>
  );
}
export function WhatsAppSkin(p: SkinProps) {
  const [tab, setTab] = useState("聊天"),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState("全部");
  const tabs = [
    { label: "動態", icon: Compass },
    { label: "通話", icon: Phone },
    { label: "社區", icon: Users },
    { label: "聊天", icon: MessageCircle },
    { label: "設置", icon: Settings },
  ];
  const conversations = [
    ...new Set(
      p.items
        .filter((i) => !["動態", "通話", "社區", "設置"].includes(i.folder))
        .filter((i) => filter !== "未讀" || !i.read)
        .map((i) => i.title),
    ),
  ];
  const name = tab === "聊天" ? p.name : tab;
  return (
    <div className="whatsapp-ui independent-skin">
      <div className="app-nav wa-nav">
        <button
          aria-label="返回"
          onClick={() => (p.thread ? p.onThread("") : p.onBack())}
        >
          <ChevronLeft size={22} />
        </button>
        <strong>{p.thread || name}</strong>
        <button
          aria-label={p.creator ? "新增內容" : "搜尋內容"}
          onClick={
            p.creator
              ? p.onAdd
              : () =>
                  document
                    .querySelector<HTMLInputElement>(".wa-search input")
                    ?.focus()
          }
        >
          {p.creator ? <Plus size={21} /> : <Search size={20} />}
        </button>
      </div>
      {p.thread ? (
        <>
          <div className="wa-thread-profile">
            <button aria-label="返回聊天列表" onClick={() => p.onThread("")}>
              <ChevronLeft size={23} />
            </button>
            <Avatar
              name={p.thread}
              src={p.items.find((i) => i.title === p.thread)?.avatar}
              round
            />
            <div>
              <strong>{p.thread}</strong>
              <small>聯絡人</small>
            </div>
            <Video size={18} />
            <Phone size={17} />
          </div>
          <MessageList
            items={p.items.filter((i) => i.title === p.thread)}
            creator={p.creator}
            onItem={p.onItem}
            onRead={p.onRead}
            whatsapp
          />
          <Compose creator={p.creator} onAdd={p.onAdd} wa />
        </>
      ) : (
        <div className="skin-scroll">
          <h1 className="wa-large-title">{tab}</h1>
          {tab === "聊天" ? (
            <>
              <label className="wa-search">
                <Search size={16} />
                <input
                  placeholder="搜尋"
                  aria-label="搜尋WhatsApp"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <div className="wa-filters">
                {["全部", "未讀", "群組"].map((f) => (
                  <button
                    key={f}
                    className={filter === f ? "selected" : ""}
                    onClick={() => setFilter(f)}
                  >
                    {f}
                  </button>
                ))}
              </div>
              {conversations
                .filter((t) => t.includes(query))
                .filter(
                  (t) =>
                    filter !== "群組" ||
                    p.items.some((i) => i.title === t && i.folder === "群組"),
                )
                .map((t) => {
                  const last = p.items.filter((i) => i.title === t).at(-1)!;
                  return (
                    <button
                      className="wa-chat-row"
                      key={t}
                      onClick={() => {
                        p.onThread(t);
                        p.onRead(t);
                      }}
                    >
                      <Avatar name={t} src={last.avatar} round />
                      <div>
                        <strong>{t}</strong>
                        <p>
                          {last.outgoing && <CheckCheck size={12} />}{" "}
                          {last.body}
                        </p>
                      </div>
                      <time>{last.time.slice(-5)}</time>
                    </button>
                  );
                })}
            </>
          ) : tab === "設置" ? (
            <>
              <div className="wa-settings-profile">
                <Avatar name="我" round />
                <h2>個人資料</h2>
              </div>
              {p.items
                .filter((i) => i.folder === "設置")
                .map((i) => (
                  <button
                    key={i.id}
                    className="wa-record"
                    onClick={() => p.onItem(i)}
                  >
                    {i.title}
                    <span>›</span>
                  </button>
                ))}
            </>
          ) : (
            <>
              {tab === "動態" && (
                <div className="wa-status">
                  <Avatar name="我" round />
                  <span>我的狀態</span>
                  {p.creator && (
                    <button aria-label="添加狀態" onClick={p.onAdd}>
                      <Plus size={17} />
                    </button>
                  )}
                </div>
              )}
              {p.items
                .filter(
                  (i) =>
                    i.folder === tab || (tab === "通話" && i.kind === "call"),
                )
                .map((i) => (
                  <button
                    className="wa-record"
                    key={i.id}
                    onClick={() => p.onItem(i)}
                  >
                    <Avatar name={i.sender} src={i.avatar} round />
                    <div>
                      <strong>{i.title}</strong>
                      <p>{i.body}</p>
                    </div>
                    <span>
                      {tab === "通話" ? (
                        <Phone size={17} />
                      ) : (
                        <ChevronLeft size={15} />
                      )}
                    </span>
                  </button>
                ))}
              {!p.items.some((i) => i.folder === tab) && (
                <p className="skin-empty">暫無{tab}內容</p>
              )}
            </>
          )}
          {p.creator && (
            <button className="phone-add" onClick={p.onAdd}>
              添加{tab === "聊天" ? "聊天" : tab}內容
            </button>
          )}
        </div>
      )}
      {!p.thread && (
        <nav className="wa-bottom">
          {tabs.map((t) => (
            <button
              className={tab === t.label ? "selected" : ""}
              key={t.label}
              onClick={() => setTab(t.label)}
            >
              <t.icon size={20} />
              <span>{t.label}</span>
            </button>
          ))}
        </nav>
      )}
    </div>
  );
}

// Reels 每次重新整理都隨機排序（同一次開啟期間順序固定）
const reelKeys = new Map<string, number>();
const reelKey = (id: string) => {
  if (!reelKeys.has(id)) reelKeys.set(id, Math.random());
  return reelKeys.get(id)!;
};

const IG_OTHER = [
  "限時動態", "Story", "私訊", "私信", "Reels", "個人主頁", "个人主页", "珍藏",
];

function IgAvatar({
  name,
  src = "",
  size = 32,
  ghost = false,
}: {
  name: string;
  src?: string;
  size?: number;
  ghost?: boolean;
}) {
  const u = coverUrl(src);
  return (
    <span
      className="igx-avatar"
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      {u ? (
        <img src={u} alt="" />
      ) : ghost ? (
        <User size={size * 0.62} fill="currentColor" strokeWidth={0} />
      ) : (
        name.slice(0, 1).toUpperCase()
      )}
    </span>
  );
}
function IgCarousel({ item }: { item: Item }) {
  const list = item.meta?.images
    ? item.meta.images.split(",").map((s) => s.trim()).filter(Boolean)
    : [item.media];
  const [n, setN] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const go = (d: number) => {
    const el = track.current;
    if (el) el.scrollTo({ left: (n + d) * el.clientWidth, behavior: "smooth" });
  };
  return (
    <div className="igx-car">
      <div
        className="igx-car-track"
        ref={track}
        onScroll={(e) => {
          const el = e.currentTarget;
          setN(Math.round(el.scrollLeft / el.clientWidth));
        }}
      >
        {list.map((src, k) => (
          <div key={k} className="igx-car-slide">
            <ItemMedia item={{ ...item, media: src }} />
          </div>
        ))}
      </div>
      {list.length > 1 && (
        <>
          <span className="igx-car-count">
            {n + 1}/{list.length}
          </span>
          {n > 0 && (
            <button
              className="igx-car-arrow l"
              aria-label="上一張"
              onClick={() => go(-1)}
            >
              <ChevronLeft size={18} />
            </button>
          )}
          {n < list.length - 1 && (
            <button
              className="igx-car-arrow r"
              aria-label="下一張"
              onClick={() => go(1)}
            >
              <ChevronRight size={18} />
            </button>
          )}
          <div className="igx-dots">
            {list.map((_, k) => (
              <i key={k} className={k === n ? "on" : ""} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
const igCount = (n: number) =>
  n >= 1000000
    ? (n / 1000000).toFixed(1).replace(/\.0$/, "") + "M"
    : n >= 1000
      ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "k"
      : String(n);

function IgReel({
  item,
  liked,
  onLike,
}: {
  item: Item;
  liked: boolean;
  onLike: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const vid = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(false);
  const [vol] = useVolume();
  const isVideo =
    item.kind === "video" || /\.(mp4|webm|mov)$/i.test(item.media);
useEffect(() => {
    if (vid.current) vid.current.muted = muted;
  }, [muted]);
  useEffect(() => {
    if (vid.current)
      vid.current.volume = Math.min(1, Math.max(0, Number(vol)));
  }, [vol]);
  // 進入畫面才播放，離開就暫停
  useEffect(() => {
    const v = vid.current;
    const b = box.current;
    if (!v || !b) return;
    const io = new IntersectionObserver(
      ([e]) => {
                if (e.isIntersecting)
          v.play().catch(() => {
            v.muted = true;
            setMuted(true);
            v.play().catch(() => {});
          });
        else {
          v.pause();
          v.currentTime = 0;
        }
      },
      { threshold: 0.6 },
    );
    io.observe(b);
    return () => io.disconnect();
  }, []);

    const likes = Math.max(
  0,
  item.likes + (liked ? 1 : 0) - (item.meta?.liked !== "0" ? 1 : 0),
);
   return (
    <div className="igr" ref={box}>
      {isVideo ? (
        <video
          ref={vid}
          className="igr-video"
          src={item.media}
          loop
          playsInline
          onClick={() => setMuted(!muted)}
        />
      ) : (
        <ItemMedia item={item} />
      )}
      <div className="igr-shade" />
      {isVideo && (
        <span className="igr-mute">
          {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
        </span>
      )}
      <div className="igr-side">
        <button aria-label="喜歡" onClick={onLike}>
          <Heart
            size={28}
            fill={liked ? "#ed4956" : "none"}
            color={liked ? "#ed4956" : "#fff"}
          />
          {igCount(likes)}
        </button>
        <button aria-label="轉發">
          <Repeat2 size={30} />
        </button>
        <button aria-label="分享">
          <Send size={26} />
        </button>
        <button aria-label="珍藏">
          <Bookmark size={26} />
        </button>
        <button aria-label="選項">
          <MoreHorizontal size={26} />
        </button>
      </div>
      <div className="igr-info">
        <div className="igr-user">
          <IgAvatar name={item.sender} src={item.avatar} size={40} />
          <strong>{item.sender}</strong>
        </div>
        {item.body && <p>{item.body}</p>}
      </div>
    </div>
  );
}
// 👇 放在 IgAvatar 外面，不要包在 IgAvatar 裡面
function IgVoiceBubble({
  src,
  isSent,
}: {
  src: string;
  isSent: boolean;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0); // 0 ~ 1
  const [duration, setDuration] = useState(0);

  const bars = [
    0.35, 0.6, 0.85, 0.45, 0.95, 0.7, 0.4, 0.8, 1, 0.55,
    0.75, 0.5, 0.9, 0.65, 0.35, 0.7, 0.85, 0.5, 0.4, 0.65,
  ];

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  };

  const formatTime = (sec: number) => {
    if (!Number.isFinite(sec) || sec <= 0) return "0:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  const bubbleBg = isSent ? "#3797f0" : "#efefef";
  const activeBarColor = isSent ? "#ffffff" : "#111111";
  const inactiveBarColor = isSent
    ? "rgba(255, 255, 255, 0.42)"
    : "rgba(0, 0, 0, 0.22)";
  const textColor = isSent ? "#ffffff" : "#262626";

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "10px",
        padding: "8px 12px",
        minWidth: "205px",
        maxWidth: "250px",
        borderRadius: "20px",
        background: bubbleBg,
        color: textColor,
        userSelect: "none",
      }}
    >
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setProgress(0);
        }}
        onLoadedMetadata={() => {
          if (audioRef.current) setDuration(audioRef.current.duration);
        }}
        onTimeUpdate={() => {
          const el = audioRef.current;
          if (!el || !el.duration) return;
          setProgress(el.currentTime / el.duration);
        }}
      />

      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? "暫停語音" : "播放語音"}
        style={{
          width: "28px",
          height: "28px",
          borderRadius: "50%",
          border: isSent ? "1.5px solid rgba(255,255,255,0.85)" : "1.5px solid #262626",
          background: "transparent",
          color: textColor,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
          flexShrink: 0,
          padding: 0,
        }}
      >
        {playing ? (
          <span style={{ display: "inline-flex", gap: "2.5px" }}>
            <i
              style={{
                width: "2.5px",
                height: "10px",
                background: "currentColor",
                borderRadius: "1px",
              }}
            />
            <i
              style={{
                width: "2.5px",
                height: "10px",
                background: "currentColor",
                borderRadius: "1px",
              }}
            />
          </span>
        ) : (
          <span
            style={{
              width: 0,
              height: 0,
              marginLeft: "2px",
              borderTop: "5.5px solid transparent",
              borderBottom: "5.5px solid transparent",
              borderLeft: "9px solid currentColor",
            }}
          />
        )}
      </button>

      <div
        onClick={(e) => {
          const el = audioRef.current;
          if (!el || !el.duration) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
          el.currentTime = ratio * el.duration;
          setProgress(ratio);
        }}
        style={{
          display: "flex",
          alignItems: "center",
          gap: "2.5px",
          height: "24px",
          flex: 1,
          cursor: "pointer",
        }}
      >
        {bars.map((h, idx) => {
          const barRatio = idx / bars.length;
          const isPlayed = barRatio <= progress;
          const heightPx = Math.max(5, Math.round(h * 20));
          return (
            <span
              key={idx}
              style={{
                width: "2.5px",
                height: `${heightPx}px`,
                borderRadius: "999px",
                background: isPlayed ? activeBarColor : inactiveBarColor,
                transition: "background 0.12s ease",
                flexShrink: 0,
              }}
            />
          );
        })}
      </div>

      <span
        style={{
          fontSize: "11px",
          opacity: 0.85,
          fontVariantNumeric: "tabular-nums",
          flexShrink: 0,
        }}
      >
        {formatTime(duration)}
      </span>
    </div>
  );
}
// ===== 限時動態播放畫面 =====
// 圖片播 IG_STORY_MS 毫秒；影片播完自動下一則。點右邊下一則、點左邊上一則、按住暫停。
const IG_STORY_MS = 8000;
const igIsVideo = (i: Item) =>
  i.kind === "video" || /\.(mp4|webm|mov)$/i.test(i.media);

function IgStoryViewer({
  user,
  list,
  onClose,
}: {
  user: Item;
  list: Item[];
  onClose: () => void;
}) {
  const [idx, setIdx] = useState(0);
  const [prog, setProg] = useState(0);
  const paused = useRef(false);
  const vid = useRef<HTMLVideoElement>(null);
  const down = useRef({ t: 0 });
  const [vol] = useVolume();
  const { playing: musicOn } = usePlayer();
  const cur = list[idx];
  const isVideo = !!cur && igIsVideo(cur);
  const label = user.title || user.sender;

  const next = () => {
    if (idx < list.length - 1) setIdx(idx + 1);
    else onClose();
  };
  const prev = () => {
    if (idx > 0) setIdx(idx - 1);
    else setProg(0);
  };

  // 圖片：自己算 8 秒；按住時暫停計時
  useEffect(() => {
    setProg(0);
    if (!cur || isVideo) return;
    let last = performance.now();
    let acc = 0;
    let raf = 0;
    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      if (!paused.current) acc += dt;
      const pr = Math.min(1, acc / IG_STORY_MS);
      setProg(pr);
      if (pr >= 1) {
        next();
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [idx]);

  // 影片：有聲音就先把音樂暫停（跟 Reels 一樣）；音量跟著全域音量
  useEffect(() => {
    if (isVideo && musicOn) playerToggle();
  }, [idx]);
  useEffect(() => {
    if (vid.current) vid.current.volume = Math.min(1, Math.max(0, Number(vol)));
  }, [vol, idx]);

  if (!cur) return null;
  const src = isVideo ? cur.media : coverUrl(cur.media) || cur.media;

  const node = (
    <div
      className="igx-story-view"
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 60,
        background: "#000",
        color: "#fff",
        display: "flex",
        flexDirection: "column",
        userSelect: "none",
      }}
    >
      {/* 畫面：點左右切換、按住暫停 */}
      <div
        style={{ position: "absolute", inset: 0, touchAction: "none" }}
        onPointerDown={() => {
          down.current.t = performance.now();
          paused.current = true;
          vid.current?.pause();
        }}
        onPointerUp={(e) => {
          const held = performance.now() - down.current.t;
          paused.current = false;
          vid.current?.play().catch(() => {});
          if (held < 250) {
            const r = e.currentTarget.getBoundingClientRect();
            if (e.clientX - r.left < r.width * 0.35) prev();
            else next();
          }
        }}
        onPointerLeave={() => {
          if (paused.current) {
            paused.current = false;
            vid.current?.play().catch(() => {});
          }
        }}
      >
        {isVideo ? (
          <video
            key={cur.id}
            ref={vid}
            src={src}
            autoPlay
            playsInline
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
            onLoadedMetadata={(e) => {
              e.currentTarget.volume = Math.min(1, Math.max(0, Number(vol)));
              e.currentTarget.play().catch(() => {
                e.currentTarget.muted = true;
                e.currentTarget.play().catch(() => {});
              });
            }}
            onTimeUpdate={(e) => {
              const v = e.currentTarget;
              if (v.duration) setProg(v.currentTime / v.duration);
            }}
            onEnded={next}
          />
        ) : (
          <img
            key={cur.id}
            src={src}
            alt=""
            draggable={false}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        )}
        {/* 上下的暗角，讓白字看得清楚 */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            background:
              "linear-gradient(rgba(0,0,0,.45), transparent 18%, transparent 78%, rgba(0,0,0,.5))",
          }}
        />
        {cur.body && (
          <p
            style={{
              position: "absolute",
              left: 24,
              right: 24,
              bottom: 96,
              margin: 0,
              textAlign: "center",
              fontSize: 17,
              fontWeight: 600,
              lineHeight: 1.45,
              textShadow: "0 1px 6px rgba(0,0,0,.6)",
              pointerEvents: "none",
              whiteSpace: "pre-wrap",
            }}
          >
            {cur.body}
          </p>
        )}
      </div>

      {/* 上方：進度條 + 帳號 */}
      <div style={{ position: "relative", padding: "54px 10px 0", pointerEvents: "none" }}>
        <div style={{ display: "flex", gap: 4 }}>
          {list.map((s, k) => (
            <div
              key={s.id}
              style={{
                flex: 1,
                height: 2.5,
                borderRadius: 2,
                background: "rgba(255,255,255,.35)",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  height: "100%",
                  width: (k < idx ? 100 : k === idx ? prog * 100 : 0) + "%",
                  background: "#fff",
                }}
              />
            </div>
          ))}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 12 }}>
          <IgAvatar name={label} src={user.avatar} size={32} />
          <strong style={{ fontSize: 14 }}>{label}</strong>
          {cur.meta?.ago ? <span style={{ fontSize: 13, opacity: 0.75 }}>{cur.meta.ago}</span> : null}
          <span style={{ flex: 1 }} />
          <button
            aria-label="關閉"
            onClick={onClose}
            style={{
              pointerEvents: "auto",
              background: "none",
              border: 0,
              color: "#fff",
              fontSize: 26,
              lineHeight: 1,
              padding: "0 4px",
              cursor: "pointer",
            }}
          >
            ✕
          </button>
        </div>
      </div>

      <span style={{ flex: 1 }} />

      {/* 下方：傳送訊息（裝飾用，點了沒反應） */}
      <div
        style={{
          position: "relative",
          display: "flex",
          alignItems: "center",
          gap: 14,
          padding: "10px 14px 34px",
          pointerEvents: "none",
        }}
      >
        <div
          style={{
            flex: 1,
            height: 42,
            display: "flex",
            alignItems: "center",
            padding: "0 16px",
            borderRadius: 22,
            border: "1px solid rgba(255,255,255,.6)",
            color: "rgba(255,255,255,.85)",
            fontSize: 14,
          }}
        >
          傳送訊息
        </div>
        <Heart size={26} />
        <Send size={24} />
      </div>
    </div>
  );
  const screen = document.querySelector(".phone-screen");
  return screen ? createPortal(node, screen) : node;
}

//ig//

type ChatMsg = { from: "me" | "them"; text: string; at?: string };

/* ===== 聊天室時間標籤 ===== */
// 日本現在時間，格式 "YYYY-MM-DD HH:MM"
const tokyoStamp = () => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const g = (t: string) => parts.find((x) => x.type === t)?.value ?? "00";
  return `${g("year")}-${g("month")}-${g("day")} ${g("hour")}:${g("minute")}`;
};
const STAMP_RE = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/;
const stampMs = (s: string) =>
  Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10), +s.slice(11, 13), +s.slice(14, 16));
// 今天只顯示時間，其他天顯示「月日 時間」
const stampLabel = (s: string) =>
  s.slice(0, 10) === tokyoStamp().slice(0, 10)
    ? s.slice(11, 16)
    : `${+s.slice(5, 7)}月${+s.slice(8, 10)}日 ${s.slice(11, 16)}`;
// 兩則訊息間隔超過幾分鐘，就在中間顯示時間
const STAMP_GAP_MIN = 15;

export function InstagramSkin(p: SkinProps) {
  
  const [tab, setTab] = useState("首頁");
  const [dm, setDm] = useState(false);
  const [chatWith, setChatWith] = useState<string | null>(null);
  const [chatAvatar, setChatAvatar] = useState<string>("");
  // 聊天室是從哪裡進來的：追蹤列表 / 私訊分頁（決定按返回後回到哪裡）
  const [chatFrom, setChatFrom] = useState<"following" | "dm">("following");
  const [query, setQuery] = useState("");
  const [pTab, setPTab] = useState("grid");
const [unliked, setUnliked] = useSkinState<string[]>(p, "unliked", []);
const isLiked = (id: string) => !unliked.includes(id);
const [flipped, setFlipped] = useSkinState<string[]>(p, "reelFlip", []);
const reelLiked = (i: Item) => (i.meta.liked !== "0") !== flipped.includes(i.id);
  const [followList, setFollowList] = useState<"followers" | "following" | null>(null);
  const [chatLog, setChatLog] = useSkinState<string[]>(p, "chats", []);
  const { playing: musicOn } = usePlayer();
  useEffect(() => {
    if (tab === "Reels" && musicOn) playerToggle();
  }, [tab, musicOn]);
  const [draft, setDraft] = useState("");
    const storyDrag = useRef({ down: false, x: 0, left: 0 });
      const [story, setStory] = useState<{ user: Item; list: Item[] } | null>(null);
  const [storySeen, setStorySeen] = useSkinState<string[]>(p, "storySeen", []);
  const storiesOf = (u: Item) =>
    p.items.filter(
      (s) =>
        ["限時動態", "Story"].includes(s.folder) &&
        (s.sender === u.title || s.sender === u.sender),
    );
  const logRef = useRef(chatLog);
  logRef.current = chatLog;
  const msgBox = useRef<HTMLDivElement>(null);

  // 取出某個對象的所有訊息
  const chatOf = (who: string): ChatMsg[] =>
    chatLog
      .filter((l) => l.startsWith(who + "\t"))
      .map((l) => {
        const [, from, ...rest] = l.split("\t");
        // 新版訊息開頭帶有時間；舊的存檔沒有，照樣可以讀
        const at = rest[0] && STAMP_RE.test(rest[0]) ? rest.shift() : undefined;
        return { from: from === "me" ? "me" : "them", text: rest.join("\t"), at };
      });

  const pushChat = (who: string, msg: ChatMsg) => {
    const next = [
      ...logRef.current,
      who + "\t" + msg.from + "\t" + tokyoStamp() + "\t" + msg.text,
    ];
    logRef.current = next;
    setChatLog(next);
  };
  const timer = useRef<number | undefined>(undefined);

  const clearChat = (who: string) => {
    window.clearTimeout(timer.current); // 取消還沒送出的自動回覆
    const next = logRef.current.filter((l) => !l.startsWith(who + "\t"));
    logRef.current = next;
    setChatLog(next);
    setDraft("");
  };
  const sendChat = () => {
    const text = draft.trim();
    if (!text || !chatWith) return;
    const who = chatWith;
    const bot = CHAT_BOTS[who] ?? DEFAULT_BOT;
    const lower = text.toLowerCase();
    const hit = bot.rules.find((r) =>
      r.keywords.some((k) => lower.includes(k.toLowerCase())),
    );
    const reply = hit ? hit.reply : bot.fallback;
    pushChat(who, { from: "me", text });
    setDraft("");
        timer.current = window.setTimeout(
      () => pushChat(who, { from: "them", text: reply }),
      750,
    );
  };

  useEffect(() => {
    const el = msgBox.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chatLog, chatWith]);
   // 每次打開 IG App，第一次切到「私訊」頁面時，通知手機顯示提示橫幅
  useEffect(() => {
    if (tab === "私訊") {
      p.onRead("ig-chat");
    }
  }, [tab]);

  const inFolder = (i: Item, names: string[]) => names.includes(i.folder);
  const dms = p.items.filter((i) => inFolder(i, ["私訊", "私信"]));
    const reels = p.items
    .filter((i) => inFolder(i, ["Reels"]))
    .sort((a, b) => reelKey(a.id) - reelKey(b.id));
  const savedPosts = p.items.filter((i) => inFolder(i, ["珍藏"]));
  const profile = p.items.find((i) => inFolder(i, ["個人主頁", "个人主页"]));
  const posts = p.items.filter(
  (i) =>
    !inFolder(i, IG_OTHER) &&
    i.folder !== "追蹤中"
);

  const name = profile?.title || p.owner || "我";
  const handle = profile?.sender || name;
  const me = profile?.avatar || "";
  const followingList = p.items.filter((i) => i.folder === "追蹤中");
    // 私訊列表：資料夾「私訊」裡的項目 + 追蹤中且有設定自動回覆（CHAT_BOTS）的人
  const dmList = [
    ...dms.map((i) => ({
      key: i.id,
      who: i.sender,
      name: i.sender,
      avatar: i.avatar,
      preview: i.body,
      time: i.time.slice(5, 10),
    })),
    ...followingList
      .filter(
        (u) =>
          u.sender &&
          !dms.some((d) => d.sender === u.sender),
      )
      .map((u) => ({
        key: u.id,
        who: u.sender,
        name: u.sender,
        avatar: u.avatar,
        preview: u.title,
        time: "",
      })),
  ];
  // 自己發布的貼文
const myPosts = posts.filter((i) => i.sender === handle);
  const storyOrder = useMemo(() => {
    const pin = (u: (typeof followingList)[number]) =>
      u.title === "yu.murai_official" || u.sender === "yu.murai_official";
    const first = followingList.filter(pin);
    const rest = followingList
      .filter((u) => !pin(u))
      .sort(() => Math.random() - 0.5);
    return [...first, ...rest];
  }, [followingList.length]);

  const toggle = (list: string[], set: (v: string[]) => void, id: string) =>
    set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  const found = query.trim()
    ? posts.filter((i) =>
        (i.title + i.body + i.sender).toLowerCase().includes(query.toLowerCase()),
      )
    : [];
  const mine = pTab === "saved" ? savedPosts : myPosts;

    const post = (i: Item) => (
    <article className="igx-post" key={i.id}>
      <div className="igx-post-head">
        <IgAvatar name={i.sender} src={i.avatar} size={32} />
        <strong>{i.sender}</strong>
        <MoreHorizontal size={20} />
      </div>
<IgCarousel item={i} />
      <div className="igx-actions">
        <button
          aria-label="喜歡"
          onClick={() => toggle(unliked, setUnliked, i.id)}
        >
          <Heart
            size={25}
            fill={isLiked(i.id) ? "#ed4956" : "none"}
            color={isLiked(i.id) ? "#ed4956" : "currentColor"}
          />
        </button>
        <button aria-label="轉發">
          <Repeat2 size={26} />
        </button>
        <button aria-label="分享">
          <Send size={23} />
        </button>
        <button aria-label="收藏" className="igx-save">
          <Bookmark size={24} />
        </button>
      </div>
      <div className="igx-caption">
        <p>
          <b>{i.sender}</b> {i.body}
        </p>
      </div>
    </article>
  );

  const grid = (list: Item[]) => (
    <div className="igx-grid">
      {list.map((i) => (
        <div key={i.id}>
          <ItemMedia item={i} />
        </div>
      ))}
    </div>
  );

  const nav = [
    { key: "首頁", icon: House },
    { key: "Reels", icon: CirclePlay },
    { key: "私訊", icon: Send },
    { key: "搜尋", icon: Search },
    { key: "個人", icon: null },
  ];

  return (
    <div
      className={
        "instagram-ui independent-skin igx" + (tab === "Reels" ? " dark" : "")
      }
    >
      {(tab === "首頁" || tab === "私訊" || dm) && !chatWith && (
        <header className="igx-top">
          {/* 左側按鈕 */}
          <div style={{ width: 30, display: "flex", alignItems: "center" }}>
            {dm ? (
              <button aria-label="返回" onClick={() => setDm(false)}>
                <ChevronLeft size={26} />
              </button>
            ) : tab === "首頁" ? (
              <button aria-label="新增內容" onClick={() => p.onAdd?.()}>
                <Plus size={28} strokeWidth={1.5} />
              </button>
            ) : null}
          </div>

          {/* 中間標題 */}
          <div className={"igx-logo" + (dm || tab === "私訊" ? " plain" : "")}>
            {dm || tab === "私訊" ? (
              handle
            ) : (
              <img
                src={import.meta.env.BASE_URL + "logo/ig.header.png"}
                alt="Instagram"
                style={{ height: "38px", objectFit: "contain" }}
              />
            )}
          </div>

          {/* 右側按鈕 */}
          <div style={{ width: 30, display: "flex", alignItems: "center", justifyContent: "flex-end" }}>
            {tab === "首頁" && (
              <button
                aria-label="通知"
                style={{ position: "relative", background: "none", border: "none", padding: 0 }}
              >
                <Heart size={26} strokeWidth={1.5} />
              </button>
            )}
          </div>
        </header>
      )}

      <div className="skin-scroll igx-scroll">
        {dm ? (
          chatWith ? (
            // 👇 專屬聊天室畫面
<div className="igx-chat-room">
  <div className="igx-chat-header">
    <button
      aria-label="返回"
      onClick={() => {
        if (chatWith) clearChat(chatWith);
        setChatWith(null);
        setDm(false);
        if (chatFrom === "following") setFollowList("following");
      }}
    >
      <ArrowLeft size={26} />
    </button>
    <span className="igx-online-wrap">
      <IgAvatar name={chatWith || ""} src={chatAvatar} size={42} />
      <i className="igx-online" />
    </span>
    <div className="igx-chat-title">
      <strong>
        {chatWith}
        <ChevronRight size={16} color="#8e8e93" />
      </strong>
      <small>目前在線上</small>
    </div>
    <div className="igx-chat-tools">
      <Phone size={24} />
      <Video size={24} />
    </div>
  </div>

  <div className="igx-chat-messages" ref={msgBox}>
    {(() => {
const first = dms.find((d) => d.sender === chatWith);
    const history: ChatMsg[] = [
      ...(first?.body
        ? [
            {
              from: "them" as const,
              text: first.body,
              at: STAMP_RE.test((first.time || "").slice(0, 16))
                ? first.time.slice(0, 16)
                : undefined,
            },
          ]
        : []),
      ...chatOf(chatWith ?? ""),
    ];
      return (
        <>

          {history.flatMap((m, n) => {
            const isFirst = history[n - 1]?.from !== m.from;
            const isLast = history[n + 1]?.from !== m.from;
            const cls = m.from === "me" ? "sent" : "received";
            // 第一則，或跟上一則間隔太久，就在上方顯示時間
            const prev = history[n - 1];
            const showTime =
              !!m.at &&
              (!prev?.at ||
                stampMs(m.at) - stampMs(prev.at) >= STAMP_GAP_MIN * 60000);
            const stamp = showTime ? (
              <div
                key={"t" + n}
                style={{
                  textAlign: "center",
                  fontSize: 12,
                  color: "#8e8e93",
                  margin: "10px 0 6px",
                }}
              >
                {stampLabel(m.at!)}
              </div>
            ) : null;
            const row = (
              <div
                key={n}
                className={
                  "igx-row " + cls + (isFirst ? " first" : "") + (isLast ? " last" : "")
                }
              >
                {m.from === "them" && (
                  <IgAvatar name={chatWith || ""} src={chatAvatar} size={40} />
                )}
<div
                  className={"igx-msg " + cls}
                  style={{
                    padding:
                      m.text.startsWith("[image]") || m.text.startsWith("[audio]")
                        ? 0
                        : undefined,
                    background:
                      m.text.startsWith("[image]") || m.text.startsWith("[audio]")
                        ? "transparent"
                        : undefined,
                  }}
                >
                  {(() => {
                    // 1. 圖片訊息
                    if (m.text.startsWith("[image]")) {
                      const rawUrl = m.text.replace("[image]", "");
                      const srcUrl = coverUrl(rawUrl) || rawUrl;
                      return (
                        <img
                          src={srcUrl}
                          alt="圖片"
                          style={{
                            maxWidth: "220px",
                            borderRadius: "16px",
                            display: "block",
                          }}
                        />
                      );
                    }

                    // 2. 仿 IG 聲波語音訊息
                    if (m.text.startsWith("[audio]")) {
                      const rawUrl = m.text.replace("[audio]", "");
                      const srcUrl = coverUrl(rawUrl) || rawUrl;
                      return (
                        <IgVoiceBubble
                          src={srcUrl}
                          isSent={m.from === "me"}
                        />
                      );
                    }

                    // 3. 一般文字與網址
                    return m.text.split(/(https?:\/\/[^\s]+)/g).map((part, index) => {
                      if (part.match(/^https?:\/\//)) {
                        return (
                          <a
                            key={index}
                            href={part}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              color: cls === "sent" ? "#fff" : "#0095f6",
                              textDecoration: "underline",
                            }}
                          >
                            {part}
                          </a>
                        );
                      }
                      return <span key={index}>{part}</span>;
                    });
                  })()}
                </div>
                </div>
              );
            return [stamp, row];
          })}
          </>
        );
      })()}
    </div>

  <form
    className="igx-chat-form"
    onSubmit={(e) => {
      e.preventDefault();
      sendChat();
    }}
  >
    <span className="cam">
      <Camera size={22} />
    </span>
    <input
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      placeholder="發送訊息......"
      aria-label="輸入訊息"
    />
    {draft.trim() ? (
      <button type="submit" className="send">
        傳送
      </button>
    ) : (
      <span className="tools">
        <Mic size={20} />
        <Image size={20} />
        <Smile size={20} />
        <Plus size={20} />
      </span>
    )}
  </form>
</div>

          ) : (
            // 👇 私訊列表
            <>
              {dms.map((i) => (
                <button
                  key={i.id}
                  className="igx-dm"
                  onClick={() => {
                    setChatWith(i.sender);
                    setChatAvatar(i.avatar);
                  }}
                >
                  <IgAvatar name={i.sender} src={i.avatar} size={52} />
                  <div>
                    <strong>{i.sender}</strong>
                    <p>{i.body}</p>
                  </div>
                  <time>{i.time.slice(5, 10)}</time>
                </button>
              ))}
              {!dms.length && <p className="igx-empty">還沒有訊息</p>}
            </>
          )
        ) : tab === "首頁" ? (
          <>
                        <div
              className="igx-stories"
              onPointerDown={(e) => {
                storyDrag.current = {
                  down: true,
                  x: e.clientX,
                  left: e.currentTarget.scrollLeft,
                };
              }}
              onPointerMove={(e) => {
                const d = storyDrag.current;
                if (d.down)
                  e.currentTarget.scrollLeft = d.left - (e.clientX - d.x);
              }}
              onPointerUp={() => (storyDrag.current.down = false)}
              onPointerLeave={() => (storyDrag.current.down = false)}
              onPointerCancel={() => (storyDrag.current.down = false)}
            >
              <button
                className="igx-story mine"
                onClick={p.creator ? p.onAdd : undefined}
              >
                <span className="ring none">
                  <IgAvatar name={name} src={me} size={58} />
                  <i>
                    <Plus size={12} strokeWidth={3} />
                  </i>
                </span>
                <small>你的限時動態</small>
              </button>
{storyOrder.map((i) => {
                const list = storiesOf(i);
                const seen = storySeen.includes(i.id);
                return (
                  <button
                    key={i.id}
                    className="igx-story"
                    onClick={
                      list.length
                        ? () => {
                            setStory({ user: i, list });
                            if (!seen) setStorySeen([...storySeen, i.id]);
                          }
                        : undefined
                    }
                  >
                    <span
                      className={
                        "ring" + (list.length ? (seen ? " live seen" : " live") : "")
                      }
                    >
                      <IgAvatar
                        name={i.title || i.sender}
                        src={i.avatar}
                        size={58}
                      />
                    </span>
                    <small>{i.title || i.sender}</small>
                  </button>
                );
              })}
            </div>
            {posts.map(post)}
            {!posts.length && <p className="igx-empty">還沒有貼文</p>}
          </>
        ) : tab === "搜尋" ? (
          <>
            <label
              className="igx-search"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                height: 38,
                margin: "12px 12px 8px",
                padding: "0 12px",
                background: "#efefef",
                borderRadius: 10,
              }}
            >
              <Search size={16} />
              <input
                value={query}
                placeholder="搜尋"
                aria-label="搜尋"
                onChange={(e) => setQuery(e.target.value)}
                style={{
                  flex: 1,
                  minWidth: 0,
                  background: "none",
                  border: 0,
                  outline: "none",
                  fontSize: 15,
                  padding: 0,
                }}
              />
            </label>
            {grid(found)}
                     {query.trim() && !found.length && (
              <p className="igx-empty">沒有符合的內容</p>
            )}
          </>
                ) : tab === "Reels" ? (
          <div className="igr-wrap">
            <div className="igr-top">
              <strong>Reels</strong>
              <Camera size={26} />
            </div>
            <div className="igr-list">
              {reels.map((i) => (
  <IgReel
    key={i.id}
    item={i}
    liked={reelLiked(i)}
    onLike={() => toggle(flipped, setFlipped, i.id)}
  />
))}
              {!reels.length && <p className="igx-empty">還沒有 Reels</p>}
            </div>
          </div>
                ) : tab === "私訊" ? (
          <>
          <div style={{ padding: "8px 16px 4px", fontSize: 16, fontWeight: 700 }}>
              訊息
            </div>
            {dmList.map((d) => (
              <button
                key={d.key}
                className="igx-dm"
                style={{ marginBottom: 6 }}
                onClick={() => {
                  setChatFrom("dm");
                  setChatWith(d.who);
                  setChatAvatar(d.avatar);
                  setDm(true);
                }}
              >
                <IgAvatar name={d.name} src={d.avatar} size={52} />
                <div>
                  <strong>{d.name}</strong>
                  {d.preview && <p>{d.preview}</p>}
                </div>
                {d.time && <time>{d.time}</time>}
              </button>
            ))}
            {!dmList.length && <p className="igx-empty">還沒有訊息</p>}
          </>
        ) : (
          // 👇 個人主頁
          <>
            <div className="igx-ptop">
              <button aria-label="新增" onClick={p.creator ? p.onAdd : undefined}>
                <Plus size={30} strokeWidth={1.6} />
              </button>
              <strong>
                <Lock size={15} /> {handle}
              </strong>
              <button aria-label="選單">
                <Menu size={30} strokeWidth={1.6} />
              </button>
            </div>
            <div className="igx-phead">
  <IgAvatar name={name} src={me} size={90} ghost />

  <div className="igx-pinfo">
    <div className="igx-display-name">{name}</div>

    <div className="igx-stats">
      <span>
        <b>{myPosts.length}</b>
        貼文
      </span>

      <span>
        <b>{profile?.meta?.followers ?? "0"}</b>
        粉絲
      </span>

      <span
        onClick={() => setFollowList("following")}
        style={{ cursor: "pointer" }}
      >
        <b>{profile?.meta?.following ?? "0"}</b>
        追蹤中
      </span>
    </div>
  </div>
            </div>

            <div className="igx-pbtns">
              <button>編輯個人檔案</button>
              <button>分享個人檔案</button>
            </div>
            <div className="igx-ptabs">
              <button
                aria-label="貼文"
                className={pTab === "grid" ? "on" : ""}
                onClick={() => setPTab("grid")}
              >
                <Grid size={22} />
              </button>
              <button
                aria-label="已收藏"
                className={pTab === "saved" ? "on" : ""}
                onClick={() => setPTab("saved")}
              >
                <Bookmark size={22} />
              </button>
            </div>
            {grid(mine)}
            {!mine.length && <p className="igx-empty">還沒有貼文</p>}
          </>
        )}
      </div>
       {/* 👇 只有不在聊天室時，才顯示底部導覽列 */}
      {!chatWith && (
        <nav className="igx-nav">
          {nav.map((n) => {
            const isActive = tab === n.key;
            return (
              <button
                key={n.key}
                aria-label={n.key}
                className={isActive ? "on" : ""}
                onClick={() => {
                   if (n.key === "搜尋") return;
                  setTab(n.key);
                  setDm(false);
                }}
              >
                {n.icon ? (
                  <n.icon size={26} strokeWidth={isActive ? 2.8 : 1.9} />
                ) : (
                  <IgAvatar name={name} src={me} size={26} />
                )}
              </button>
            );
          })}
        </nav>
      )}
      {story && (
        <IgStoryViewer
          user={story.user}
          list={story.list}
          onClose={() => setStory(null)}
        />
      )}
      {/* 👇 追蹤列表的彈出畫面 */}
      {followList && (
        <div className="igx-follow-overlay">
          <div className="igx-follow-header">
            <button onClick={() => setFollowList(null)}>
              <ChevronLeft size={24} />
            </button>
            <strong>
              {followList === "following" ? "追蹤中" : "粉絲"}
            </strong>
            <span style={{ width: 24 }} />
          </div>
          <div style={{ padding: "16px 16px 4px", fontSize: "14px", color: "#6a6a70" }}>
            排設依據 追蹤日期：由近到遠
          </div>
          <div className="igx-follow-list">
            {followingList.map((user) => (
              <div key={user.id} className="igx-follow-row">
                <IgAvatar name={user.title} src={user.avatar} size={44} />
                <div className="igx-follow-info" style={{ display: "flex", flexDirection: "column", gap: "2px", marginLeft: "12px" }}>
                  <strong style={{ fontSize: "14px", fontWeight: "600", color: "#000" }}>
                    {user.title}
                  </strong>
                  {user.sender && (
                    <small style={{ fontSize: "13px", color: "#8e8e93" }}>
                      {user.sender}
                    </small>
                  )}
                </div>
                <button
                  onClick={() => {
                    setFollowList(null);
                    setChatFrom("following");
                    setChatWith(user.sender);
                    setChatAvatar(user.avatar);
                    setDm(true);
                  }}
                >
                  發送訊息
                </button>
              </div>
            ))}
            {followingList.length === 0 && (
              <p className="igx-empty" style={{ padding: "20px", textAlign: "center", color: "#8e8e93" }}>
                還沒有追蹤任何人
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}