import { AudioPlayer } from "../audio";
import { useSkinState } from "../skinState";
import { useVolume } from "../volume";
import {
  Bookmark,
  Check,
  ChevronDown,
  Compass,
  Heart,
  Bell,
  Home,
  MessageCircle,
  Music,
  Pause,
  Play,
  Plus,
  Repeat,
  Repeat1,
  Search,
  House,
  Clapperboard,
  CirclePlus,
  CircleUserRound,
  Shuffle,
  SkipBack,
  SkipForward,
  ChevronLeft,
  Library,
  User,
  Forward,
  Users,
} from "lucide-react";
import { useState, useEffect, useRef, type CSSProperties } from "react";
import { safeMedia, withBase, type Item } from "../schema";
import {
  chooseTrack,
  coverUrl,
  fmtTime,
  playerNext,
  playerPrev,
  playerRepeat,
  playerSeek,
  playerShuffle,
  playerToggle,
  usePlayer,
} from "../player";
import {
  Add,
  Avatar,
  Empty,
  groupItems,
  Header,
  Media,
  meta,
  SearchBox,
  Tabs,
  useContent,
  type Props,
} from "./shared";

// ==========================================
// 共用元件：底部迷你播放列（TrackPlayer）
// ==========================================
// 從封面圖抓主色（抓不到就回傳空字串，用原本的樣式）
const colorCache = new Map<string, string>();
export function useCoverColor(url: string): string {
  const [color, setColor] = useState(() => colorCache.get(url) ?? "");
  useEffect(() => {
    if (!url) {
      setColor("");
      return;
    }
    const cached = colorCache.get(url);
    if (cached) {
      setColor(cached);
      return;
    }
    let alive = true;
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 24;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, 24, 24);
        const d = ctx.getImageData(0, 0, 24, 24).data;
        let r = 0;
        let g = 0;
        let b = 0;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] < 200) continue;
          const lum = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000;
          if (lum < 25 || lum > 235) continue; // 略過接近純黑、純白的像素
          r += d[i];
          g += d[i + 1];
          b += d[i + 2];
          n++;
        }
        if (!n) return;
        r /= n;
        g /= n;
        b /= n;
        // 太亮的壓暗，白色文字才看得清楚
        const lum = (r * 299 + g * 587 + b * 114) / 1000;
        const k = lum > 90 ? 90 / lum : 1;
        const out = `rgb(${Math.round(r * k)}, ${Math.round(g * k)}, ${Math.round(b * k)})`;
        colorCache.set(url, out);
        if (alive) setColor(out);
      } catch {
        /* 讀不到圖片就用預設顏色 */
      }
    };
    img.src = url;
    return () => {
      alive = false;
    };
  }, [url]);
  return color;
}
function TrackPlayer({
  p,
  items,
  onOpen,
}: {
  p: Props;
  items: Item[];
  onOpen?: () => void;
}) {
  const { item } = usePlayer();

  // 若目前沒有播放曲目，或目前曲目不屬於此清單，則不顯示迷你播放器
  if (!item || !items.some((i) => i.id === item.id)) return null;

  return (
    <div className="track-player">
      {/* 點擊曲目資訊區：開啟全螢幕播放頁或進入項目詳情 */}
      <button onClick={() => (onOpen ? onOpen() : p.onItem(item))}>
        {coverUrl(item.avatar) ? (
          <Avatar name={item.title} src={item.avatar} round={false} />
        ) : (
          <Music size={20} />
        )}
        <span>
          {item.title}
          <small>{item.sender}</small>
        </span>
      </button>

      {/* 音訊控制元件 */}
      <AudioPlayer />

      {/* 下一首按鈕 */}
      <button aria-label="下一首" onClick={playerNext}>
        <SkipForward size={19} />
      </button>
    </div>
  );
}

// ==========================================
// 共用元件：全螢幕正在播放頁（NowPlaying）
// ==========================================
export function NowPlaying({ p, close }: { p: Props; close: () => void }) {
  const { item, queue, playing, pos, dur, shuffle, repeat } = usePlayer();
  const [liked, setLiked] = useSkinState<string[]>(p, "likes", []); // 收藏/喜歡歌曲 ID 清單
  const [isPopped, setIsPopped] = useState(false); // 特定彩蛋圖示縮放狀態
  const egg = SONG_EGGS[item?.id ?? ""]; // 這首歌有沒有彩蛋圖

  if (!item) return null;

  const isLiked = liked.includes(item.id);
  const cover = coverUrl(item.avatar);

  return (
    <div className="np-page">
      {/* 頂部列：收起播放頁按鈕與專輯/資料夾標題 */}
      <div className="np-top">
        <button aria-label="收起播放頁" onClick={close}>
          <ChevronDown size={26} />
        </button>
        <div>
          <small>正在播放</small>
          <strong>{item.folder || meta(item, "album", "我的音樂")}</strong>
        </div>
        <span />
      </div>

      {/* 專輯／曲目封面 */}
      <div className="np-cover">
        {cover ? <img src={cover} alt="" /> : <Music size={80} />}
      </div>

      {/* 歌曲資訊與喜歡／彩蛋按鈕 */}
      <div className="np-info">
        <div>
          <strong>{item.title}</strong>
          <small>{item.sender}</small>
        </div>
        <button
          aria-label={isLiked ? "取消喜歡" : "喜歡"}
          onClick={() =>
            setLiked(
              isLiked ? liked.filter((x) => x !== item.id) : [...liked, item.id],
            )
          }
          style={{
            background: "transparent",
            border: "none",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
          }}
        >
          {/* 特定曲目（spotify-rec-7）顯示長頸鹿彩蛋圖示，點擊放大 2 秒 */}
          {egg ? (
            <img
              src={withBase(egg)}
              alt="彩蛋"
              onClick={(e) => {
                e.stopPropagation();
                setIsPopped(true);
                setTimeout(() => {
                  setIsPopped(false);
                }, 2000);
              }}
              style={{
                width: `${SONG_EGG_SIZE[item?.id ?? ""] ?? 38}px`,
                height: `${SONG_EGG_SIZE[item?.id ?? ""] ?? 38}px`,
                objectFit: "contain",
                transform: isPopped ? "scale(1.5)" : "scale(1)",
                transition: "transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)",
                cursor: "pointer",
              }}
            />
          ) : (
            <Heart
              size={24}
              fill={isLiked ? "#1ed760" : "none"}
              color={isLiked ? "#1ed760" : "#fff"}
            />
          )}
        </button>
      </div>

      {/* 播放進度條與時間顯示 */}
      <div className="np-progress">
        <input
          className="np-seek"
          type="range"
          aria-label="播放進度"
          min={0}
          max={dur || 0}
          step={0.1}
          value={pos}
          style={{ "--pct": dur ? (pos / dur) * 100 + "%" : "0%" } as CSSProperties}
          onChange={(e) => playerSeek(Number(e.target.value))}
        />
        <div>
          <span>{fmtTime(pos)}</span>
          <span>{fmtTime(dur)}</span>
        </div>
      </div>

      {/* 播放控制列：隨機、上一首、播放/暫停、下一首、重複 */}
      <div className="np-controls">
        <button
          className={shuffle ? "on" : ""}
          aria-label="隨機播放"
          aria-pressed={shuffle}
          onClick={playerShuffle}
        >
          <Shuffle size={22} />
        </button>
        <button aria-label="上一首" onClick={playerPrev}>
          <SkipBack size={30} fill="currentColor" />
        </button>
        <button
          className="np-play"
          aria-label={playing ? "暫停" : "播放"}
          onClick={playerToggle}
        >
          {playing ? (
            <Pause size={28} fill="currentColor" />
          ) : (
            <Play size={28} fill="currentColor" />
          )}
        </button>
        <button aria-label="下一首" onClick={playerNext}>
          <SkipForward size={30} fill="currentColor" />
        </button>
        <button
          className={repeat !== "off" ? "on" : ""}
          aria-label="重複播放"
          onClick={playerRepeat}
        >
          {repeat === "one" ? <Repeat1 size={22} /> : <Repeat size={22} />}
        </button>
      </div>

      {/* 目前播放佇列清單 */}
      <div className="np-queue">
        <h4>播放清單</h4>
        {queue.map((q) => (
          <button
            key={q.id}
            className={q.id === item.id ? "on" : ""}
            onClick={() => chooseTrack(p, q, queue)}
          >
            <Avatar name={q.title} src={q.avatar} round={false} />
            <span>
              <b>{q.title}</b>
              <small>
                {q.sender}
                {meta(q, "duration", "") ? " · " + meta(q, "duration", "") : ""}
              </small>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ==========================================
// App 1：Spotify 介面（SpotifySkin）
// ==========================================
// 取得歌曲所屬資料夾，預設為「我的音樂」
const spFolder = (i: Item) => i.folder || "我的音樂";

// Spotify 封面元件
function SpCover({ name, src }: { name: string; src?: string }) {
  return (
    <span className="sp-cover">
      {src ? (
        <Avatar name={name} src={src} round={false} />
      ) : (
        <span className="catalog-avatar">
          <Music size={22} />
        </span>
      )}
    </span>
  );
}

// 彩蛋圖示對照表：左邊是歌曲 id，右邊是 public 資料夾裡的圖片路徑
// 沒列在這裡的歌，就顯示普通愛心
const SONG_EGGS: Record<string, string> = {
  "spotify-rec-7": "/button icon/giraffe.png",
  "spotify-8": "/button icon/yushi.png",
  "spotify-xmas-4": "/button icon/yu.png",
  "spotify-xmas-5": "/button icon/yu.png",
  "spotify-xmas-6": "/button icon/yu.png",
  "spotify-xmas-1": "/button icon/shi.png",
  "spotify-xmas-2": "/button icon/shi.png",
  "spotify-xmas-3": "/button icon/shi.png",
};
// 彩蛋圖示大小（像素）：沒列在這裡的歌用預設 38
const SONG_EGG_SIZE: Record<string, number> = {
  "spotify-8": 54,
  "spotify-xmas-1": 48,
  "spotify-xmas-2": 48,
  "spotify-xmas-3": 48,
};

// Spotify 單曲列元件
function SpSong({
  p,
  item,
  queue,
  current,
}: {
  p: Props;
  item: Item;
  queue: Item[];
  current?: string;
}) {
  const album = meta(item, "album", "");
  return (
    <button
      className={"sp-song" + (current === item.id ? " playing" : "")}
      onClick={() => chooseTrack(p, item, queue)}
    >
      <SpCover name={item.title} src={item.avatar} />
      <div>
        <strong>{item.title}</strong>
        <small>
          {item.sender}
          {album ? " · " + album : ""}
        </small>
      </div>
      <small>{meta(item, "duration", "")}</small>
    </button>
  );
}

export function SpotifySkin(p: Props) {
  const { tab, setTab, q, setQ, items } = useContent(p, "首頁");
  const [playlist, setPlaylist] = useState(""); // 目前開啟的歌單名稱（空字串代表在音樂庫總覽）
  const [full, setFull] = useState(false); // 是否展開全螢幕 NowPlaying
  const { item: current, playing } = usePlayer();
    // 把目前歌曲的封面主色交給 CSS（迷你播放列、播放頁、狀態列共用）
  const spColor = useCoverColor(current ? coverUrl(current.avatar) : "");
  const rootRef = useRef<HTMLDivElement>(null);
useEffect(() => {
    const screen = rootRef.current?.closest<HTMLElement>(".phone-screen");
    if (!screen) return;
    if (spColor) screen.style.setProperty("--sp-color", spColor);
    else screen.style.removeProperty("--sp-color");
    return () => {
      screen.style.removeProperty("--sp-color");
    };
  }, [spColor]);

  // 還沒做的功能：點了跳出小提示
  const [tip, setTip] = useState("");
  useEffect(() => {
    if (!tip) return;
    const timer = setTimeout(() => setTip(""), 1000);
    return () => clearTimeout(timer);
  }, [tip]);


  // 依資料夾分類內容
  const RECO = "聖誕節";
  const PODCAST = "Podcast";
  const recommended = items.filter((i) => i.folder === RECO);
  const podcasts = items.filter((i) => i.folder === PODCAST);
    const library = items.filter((i) => i.folder !== PODCAST);

  // 音樂庫歌單分組與封面查找
  const groups = groupItems(library, "我的音樂");
  const inPlaylist = (g: string) => library.filter((i) => spFolder(i) === g);
  const coverOf = (g: string) => inPlaylist(g).find((i) => i.avatar)?.avatar;

  // 記錄最近點擊播放的歌曲 ID（最多保留最近 3 首）
  const [recentIds, setRecentIds] = useState<string[]>([]);

  useEffect(() => {
    if (current?.id && items.some((i) => i.id === current.id)) {
      setRecentIds((prev) => {
        const filtered = prev.filter((id) => id !== current.id);
        return [...filtered, current.id].slice(-3);
      });
    }
  }, [current?.id]);

  // 進入 Spotify 時，若目前正在播放其他來源的曲目則自動暫停
  useEffect(() => {
    if (playing && current && !items.some((i) => i.id === current.id)) {
      playerToggle();
    }
  }, []);

  // 將 recentIds 轉回 Item 物件陣列
  const recent = recentIds
    .map((id) => items.find((i) => i.id === id))
    .filter((i): i is Item => i !== undefined);

  return (
    <div className="catalog-skin spotify-ui" ref={rootRef}>
      <Header p={p} />
      <div className="catalog-scroll">
        {/* 頂部列：使用者頭像 + 首頁/音樂庫膠囊切換 */}
        <div className="sp-greet">
          <Avatar name={p.owner ?? "我"} />
          <div style={{ display: "flex", gap: "8px", marginLeft: "8px" }}>
            <button
              className={tab === "首頁" ? "selected" : ""}
              onClick={() => {
                setTab("首頁");
                setPlaylist("");
              }}
            >
              首頁
            </button>
            <button
              className={tab === "音樂庫" ? "selected" : ""}
              onClick={() => {
                setTab("音樂庫");
                setPlaylist("");
              }}
            >
              音樂庫
            </button>
          </div>
        </div>

        {/* 分頁 1：首頁 */}
        {tab === "首頁" && (
          <>
            {/* 近期播放區塊 */}
            {recent.length > 0 && (
              <section>
                <h3 className="sp-section">近期播放</h3>
                <div className="sp-shelf">
                  {recent.map((i) => (
                    <button key={i.id} onClick={() => chooseTrack(p, i, items)}>
                      <SpCover name={i.title} src={i.avatar} />
                      <strong>{i.title}</strong>
                      <small>{i.sender}</small>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Podcast 區塊 */}
            {podcasts.length > 0 && (
              <section>
                <h3 className="sp-section">Podcast</h3>
                {podcasts.map((i) => (
                  <SpSong
                    key={i.id}
                    p={p}
                    item={i}
                    queue={podcasts}
                    current={current?.id}
                  />
                ))}
              </section>
            )}

            {/* 聖誕節區塊 */}
            <section>
              <h3 className="sp-section">聖誕節</h3>
              {recommended.length > 0 ? (
                recommended.map((i) => (
                  <SpSong
                    key={i.id}
                    p={p}
                    item={i}
                    queue={recommended}
                    current={current?.id}
                  />
                ))
              ) : (
                <div className="sp-empty-reco">目前沒有聖誕節歌曲</div>
              )}
            </section>

            <Empty items={items} />
          </>
        )}

        {/* 分頁 2：搜尋 */}
        {tab === "搜尋" && (
          <>
            <h1>搜尋</h1>
            <SearchBox value={q} set={setQ} placeholder="想聽什麼?" />
            {items.map((i) => (
              <SpSong
                key={i.id}
                p={p}
                item={i}
                queue={items}
                current={current?.id}
              />
            ))}
            <Empty items={items} />
          </>
        )}

        {/* 分頁 3a：音樂庫（歌單列表） */}
        {tab === "音樂庫" && !playlist && (
          <>
            <div className="sp-library">
              {groups.map((g) => (
                <button key={g} onClick={() => setPlaylist(g)}>
                  <SpCover name={g} src={coverOf(g)} />
                  <div>
                    <strong>{g}</strong>
                    <small>播放清單 · {inPlaylist(g).length} 首歌曲</small>
                  </div>
                </button>
              ))}
            </div>
            <Empty items={items} />
          </>
        )}

        {/* 分頁 3b：音樂庫（單一歌單內歌曲） */}
        {tab === "音樂庫" && playlist && (
          <>
            <button className="playlist-back" onClick={() => setPlaylist("")}>
              <ChevronLeft size={18} />
              音樂庫
            </button>
            <div className="sp-playlist-head">
              <SpCover name={playlist} src={coverOf(playlist)} />
              <h1>{playlist}</h1>
              <small>{inPlaylist(playlist).length} 首歌曲</small>
            </div>
            {inPlaylist(playlist).map((i) => (
              <SpSong
                key={i.id}
                p={p}
                item={i}
                queue={inPlaylist(playlist)}
                current={current?.id}
              />
            ))}
          </>
        )}

        {/* 分頁 4：建立 */}
        {tab === "建立" && (
          <div className="sp-create">
            <h1>建立</h1>
            <button>
              <span className="catalog-avatar">
                <Music size={22} />
              </span>
              <div>
                <strong>播放清單</strong>
                <small>使用歌曲建立播放清單</small>
              </div>
            </button>
            <button>
              <span className="catalog-avatar">
                <Users size={22} />
              </span>
              <div>
                <strong>合輯</strong>
                <small>和朋友一起建立播放清單</small>
              </div>
            </button>
            <Add p={p} label="新增歌曲" />
          </div>
        )}
      </div>

      {/* 迷你播放器與全螢幕播放頁 */}
      <TrackPlayer p={p} items={items} onOpen={() => setFull(true)} />
            {full && <NowPlaying p={p} close={() => setFull(false)} />}

      {tip && (
        <div
          style={{
            position: "absolute",
            left: "50%",
            bottom: 130,
            transform: "translateX(-50%)",
            background: "rgba(255,255,255,0.95)",
            color: "#333",
            padding: "8px 16px",
            borderRadius: 18,
            fontSize: 13,
            zIndex: 30,
            pointerEvents: "none",
            whiteSpace: "nowrap",
          }}
        >
          {tip}
        </div>
      )}

      {/* 底部導覽列 */}
      <Tabs
        tabs={["首頁", "搜尋", "音樂庫", "建立"]}
        value={tab}
        set={(t) => {
           if (t === "搜尋" || t === "建立") {
            setTip(`${t}尚未開放`);
            return;
          }
          setTab(t);
          setPlaylist("");
        }}
        icons={[<Home />, <Search />, <Library />, <Plus />]}
      />
    </div>
  );
}

// ==========================================
// App 2：網易雲音樂介面（NeteaseSkin）
// ==========================================
export function NeteaseSkin(p: Props) {
  const { tab, setTab, q, setQ, items } = useContent(p, "發現");
  const [folder, setFolder] = useState(""); // 選取的歌單資料夾

  // 若有選擇歌單則篩選該資料夾，否則顯示全部
  const list = folder
    ? items.filter((i) => (i.folder || "我的歌單") === folder)
    : items;

  return (
    <div className="catalog-skin netease-ui">
      <Header p={p} />
      <div className="catalog-scroll">
        {/* 搜尋列 */}
        <SearchBox value={q} set={setQ} />

        {/* 發現頁：推薦歌單入口與歌單卡片 */}
        {tab === "發現" ? (
          <>
            <div className="netease-feature">
              <Music size={44} />
              <h2>推薦歌單</h2>
            </div>
            <div className="netease-shelves">
              {groupItems(items, "我的歌單").map((g) => (
                <button
                  key={g}
                  onClick={() => {
                    setFolder(g);
                    setTab("我的");
                  }}
                >
                  <Music size={33} />
                  <strong>{g}</strong>
                </button>
              ))}
            </div>
          </>
        ) : (
          /* 我的頁：個人資訊與目前歌單標題 */
          <>
            <div className="netease-profile">
              <Avatar name={p.owner ?? "我"} />
              <h2>{p.owner ?? "我的音樂"}</h2>
            </div>
            <h3>{folder || "我的歌單"}</h3>
          </>
        )}

        {/* 歌曲列表（點擊播放，右側按鈕查看詳情） */}
        {list.map((i, n) => (
          <div className="netease-track" key={i.id}>
            <button onClick={() => chooseTrack(p, i, items)}>
              <span>{n + 1}</span>
              <div>
                <strong>{i.title}</strong>
                <small>
                  {i.sender} · {meta(i, "album")}
                </small>
              </div>
            </button>
            <button
              aria-label={`歌曲詳情${i.title}`}
              onClick={() => p.onItem(i)}
            >
              <MessageCircle size={18} />
            </button>
          </div>
        ))}
        <Empty items={list} />
      </div>

      {/* 迷你播放器與底部導覽列 */}
      <TrackPlayer p={p} items={items} />
      <Tabs
        tabs={["發現", "我的"]}
        value={tab}
        set={(t) => {
          setTab(t);
          setFolder("");
        }}
        icons={[<Compass />, <Music />]}
      />
    </div>
  );
}

// ==========================================
// App 3：YouTube 介面（YouTubeSkin）
// ==========================================
// Shorts 的影片：目前這支自動播放、循環、沒有控制列，點一下暫停／播放
function ShortVideo({ src, active }: { src: string; active: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (active) {
      v.currentTime = 0;
      setPaused(false);
      void v.play().catch(() => {
        v.muted = true; // 瀏覽器不讓有聲自動播放時，先靜音播
        void v.play().catch(() => {});
      });
    } else {
      v.pause();
    }
    return () => v.pause();
  }, [active]);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    v.muted = false;
    if (v.paused) {
      void v.play();
      setPaused(false);
    } else {
      v.pause();
      setPaused(true);
    }
  };

  return (
    <div
      onClick={toggle}
      style={{ position: "absolute", inset: 0, cursor: "pointer" }}
    >
      <video
        ref={ref}
        src={src}
        loop
        playsInline
        preload="auto"
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
      />
      {paused && (
        <span
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            width: 64,
            height: 64,
            borderRadius: "50%",
            background: "rgba(0,0,0,0.5)",
            display: "grid",
            placeItems: "center",
            color: "#fff",
          }}
        >
          <Play size={30} fill="currentColor" />
        </span>
      )}
    </div>
  );
}

// 首頁縮圖：只放圖片（影片就顯示第一格），不帶播放控制列
function Thumb({ item }: { item: Item }) {
  const src = safeMedia(item.media);
  const style: CSSProperties = {
    width: "100%",
    height: "100%",
    objectFit: "cover",
    display: "block",
  };
  if (!src) return <div style={{ ...style, background: "#222" }} />;
  return item.kind === "video" ? (
    <video
      src={src + "#t=0.1"}
      muted
      playsInline
      preload="metadata"
      style={style}
    />
  ) : (
    <img src={src} alt="" loading="lazy" style={style} />
  );
}
export function YouTubeSkin(p: Props) {
  const { tab, setTab, q, setQ, items } = useContent(p, "首頁");
  const [category, setCategory] = useState("全部"); // 影片分類標籤
  const [isSearching, setIsSearching] = useState(false); // 頂部搜尋框展開狀態
  const [activeShortIndex, setActiveShortIndex] = useState(0); // 目前滑動到的 Shorts 索引

  const isShorts = tab === "Shorts";
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const shortCardRefs = useRef<Record<string, HTMLDivElement | null>>({});
    // 還沒做的功能：點了跳出小提示
  const [tip, setTip] = useState("");
  useEffect(() => {
    if (!tip) return;
    const timer = setTimeout(() => setTip(""), 700);
    return () => clearTimeout(timer);
  }, [tip]);
  const soon = (what: string) => () => setTip(`${what}尚未開放`);

  // 依分頁（首頁 / Shorts）、搜尋關鍵字與分類篩選影片
  const matched = items.filter((i) => {
    const keyword = q.trim().toLowerCase();
    const matchQuery =
      !keyword ||
      i.title.toLowerCase().includes(keyword) ||
      i.sender.toLowerCase().includes(keyword);

    if (!matchQuery) return false;

    if (isShorts) {
      return i.folder === "Shorts";
    }

    if (i.folder === "Shorts") return false;
    if (category === "全部") return true;

    const rawCategories = meta(i, "categories", "");
    const extraCategories = Array.isArray(rawCategories)
      ? rawCategories
      : String(rawCategories)
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);

    return i.folder === category || extraCategories.includes(category);
  });

  // Shorts 每次打開 YouTube 都隨機排序；首頁影片維持原本順序
  const rank = useRef(new Map<string, number>());
  const rankOf = (id: string) => {
    if (!rank.current.has(id)) rank.current.set(id, Math.random());
    return rank.current.get(id)!;
  };
  const list = isShorts
    ? [...matched].sort((a, b) => rankOf(String(a.id)) - rankOf(String(b.id)))
    : matched;
  const chips = ["全部", "UsagiNeko", "Vlog", "音樂", "紀錄片"];

  // 開啟影片：若有 youtubeId 則開新分頁前往 YouTube，否則走內部 onItem
  const handleOpenItem = (i: Item) => {
    const ytId = meta(i, "youtubeId", "");
    if (ytId) {
      window.open(
        `https://www.youtube.com/watch?v=${ytId}`,
        "_blank",
        "noopener,noreferrer",
      );
    } else {
      p.onItem(i);
    }
  };

  // 離開 Shorts 或切換篩選條件時，暫停所有 Shorts 影片並回到頂端
  useEffect(() => {
    if (!isShorts) {
      Object.values(shortCardRefs.current).forEach((cardEl) => {
        const videoEl = cardEl?.querySelector("video") as HTMLVideoElement | null;
        if (videoEl) {
          videoEl.pause();
        }
      });
      return;
    }

    setActiveShortIndex(0);
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ top: 0, behavior: "auto" });
    }
  }, [isShorts, q, category]);

  // Shorts 滑動切換時，暫停非目前顯示的影片避免聲音重疊
  useEffect(() => {
    if (!isShorts) return;

    list.forEach((item, idx) => {
      if (idx === activeShortIndex) return;
      const cardEl = shortCardRefs.current[String(item.id)];
      const videoEl = cardEl?.querySelector("video") as HTMLVideoElement | null;
      if (videoEl && !videoEl.paused) {
        videoEl.pause();
      }
    });
  }, [isShorts, activeShortIndex, list]);

  // 監聽 Shorts 垂直捲動位置，計算目前停留在哪一支影片
  const handleShortsScroll = () => {
    if (!isShorts || !scrollRef.current) return;
    const { scrollTop, clientHeight } = scrollRef.current;
    if (clientHeight <= 0) return;
    const nextIdx = Math.round(scrollTop / clientHeight);
    const clampedIdx = Math.max(0, Math.min(list.length - 1, nextIdx));
    if (clampedIdx !== activeShortIndex) {
      setActiveShortIndex(clampedIdx);
    }
  };

  return (
    <div
      className="catalog-skin youtube-ui"
      style={{
        background: "#0f0f0f",
        color: "#fff",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* 頂部導覽列（Shorts 模式下隱藏） */}
      {!isShorts && (
        <header
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "12px 16px",
            minHeight: "52px",
            flexShrink: 0,
          }}
        >
          {isSearching ? (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                width: "100%",
              }}
            >
              <button
                onClick={() => {
                  setIsSearching(false);
                  setQ("");
                }}
                style={{
                  background: "none",
                  border: "none",
                  color: "#fff",
                  fontSize: "16px",
                  padding: "0 4px",
                  cursor: "pointer",
                }}
              >
                ←
              </button>
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="搜尋 YouTube"
                autoFocus
                style={{
                  flex: 1,
                  background: "#272727",
                  border: "none",
                  borderRadius: "18px",
                  padding: "6px 14px",
                  color: "#fff",
                  fontSize: "14px",
                  outline: "none",
                }}
              />
              {q && (
                <button
                  onClick={() => setQ("")}
                  style={{
                    background: "none",
                    border: "none",
                    color: "#aaa",
                    fontSize: "14px",
                    padding: "0 4px",
                    cursor: "pointer",
                  }}
                >
                  ✕
                </button>
              )}
            </div>
          ) : (
            <>
              <img
                src={withBase("/logo/youtube-logo.png")}
                alt="YouTube"
                style={{ height: "30px", width: "auto", display: "block" }}
              />

              <div style={{ display: "flex", gap: "16px", alignItems: "center" }}>
                <button
                  style={{
                    background: "none",
                    border: "none",
                    color: "#fff",
                    padding: 0,
                    cursor: "pointer",
                  }}
                  onClick={soon("通知")}
                >
                  <Bell size={22} />
                </button>
                <button
                  style={{
                    background: "none",
                    border: "none",
                    color: "#fff",
                    padding: 0,
                    cursor: "pointer",
                  }}
                  onClick={() => setIsSearching(true)}
                >
                  <Search size={22} />
                </button>
              </div>
            </>
          )}
        </header>
      )}

      {/* 分類標籤列（Shorts 模式下隱藏，支援滑鼠滾輪橫向捲動） */}
      {!isShorts && (
        <div
          className="youtube-chips"
          onWheel={(e) => {
            e.currentTarget.scrollLeft += e.deltaY;
          }}
          style={{
            display: "flex",
            gap: "8px",
            overflowX: "auto",
            padding: "0 10px 12px",
            scrollbarWidth: "none",
            flexShrink: 0,
          }}
        >
          {chips.map((c) => {
            const active = category === c;
            return (
              <button
                key={c}
                onClick={() => setCategory(c)}
                className={active ? "selected" : ""}
                style={{
                  flex: "1 0 auto",
                  textAlign: "center",
                  background: active ? "#fff" : "#272727",
                  color: active ? "#000" : "#fff",
                  border: "none",
                  padding: "6px 10px",
                  borderRadius: "8px",
                  fontSize: "13px",
                  fontWeight: "500",
                  whiteSpace: "nowrap",
                  cursor: "pointer",
                }}
              >
                {c}
              </button>
            );
          })}
        </div>
      )}

      {/* 影片主內容區：空狀態 / Shorts 全螢幕滑動 / 首頁影片列表 */}
      <div
        ref={scrollRef}
        onScroll={handleShortsScroll}
        className="catalog-scroll youtube-videos"
        style={{
          flex: 1,
          overflowY: "auto",
          scrollSnapType: isShorts ? "y mandatory" : "none",
          paddingBottom: isShorts ? "0px" : "76px",
        }}
      >
        {list.length === 0 ? (
          <div
            style={{
              textAlign: "center",
              color: "#717171",
              padding: "48px 16px",
              fontSize: "14px",
            }}
          >
            找不到相關影片
          </div>
        ) : isShorts ? (
          // Shorts 全螢幕上下吸附滑動模式
          list.map((i, idx) => (
            <div
              key={i.id}
              ref={(el) => {
                shortCardRefs.current[String(i.id)] = el;
              }}
              style={{
                height: "100%",
                width: "100%",
                scrollSnapAlign: "start",
                scrollSnapStop: "always",
                position: "relative",
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
                background: "#000",
                cursor: "pointer",
                overflow: "hidden",
              }}
            >
              <div
                className="shorts-media-frame"
                style={{
                  position: "absolute",
                  inset: 0,
                  width: "100%",
                  height: "100%",
                }}
              >
                <ShortVideo
                  src={safeMedia(i.media)}
                  active={idx === activeShortIndex}
                />
              </div>

              <div
                style={{
                  position: "absolute",
                  bottom: 0,
                  left: 0,
                  right: 0,
                  padding: "36px 16px 76px",
                  background:
                    "linear-gradient(to top, rgba(0, 0, 0, 0.8), transparent)",
                  zIndex: 10,
                  pointerEvents: "none",
                }}
              >
                <strong
                  style={{
                    display: "block",
                    fontSize: "16px",
                    color: "#fff",
                    lineHeight: "1.4",
                  }}
                >
                  {i.title}
                </strong>
                <p
                  style={{
                    fontSize: "13px",
                    color: "#ddd",
                    marginTop: "6px",
                    marginBottom: 0,
                  }}
                >
                  @{i.sender}
                </p>
              </div>
            </div>
          ))
        ) : (
          // 首頁一般影片卡片列表
          list.map((i) => (
            <article key={i.id} style={{ marginBottom: "20px" }}>
              {/* 16:9 縮圖與時長角標 */}
              <button
                className="youtube-thumb"
                onClick={() => handleOpenItem(i)}
                style={{
                  width: "100%",
                  aspectRatio: "16 / 9",
                  padding: 0,
                  margin: 0,
                  border: "none",
                  background: "#222",
                  display: "block",
                  position: "relative",
                  overflow: "hidden",
                  cursor: "pointer",
                }}
              >
                <Thumb item={i} />
                {meta(i, "duration") && (
                  <span
                    style={{
                      position: "absolute",
                      bottom: "8px",
                      right: "8px",
                      background: "rgba(0, 0, 0, 0.8)",
                      color: "#fff",
                      padding: "3px 6px",
                      borderRadius: "4px",
                      fontSize: "12px",
                      fontWeight: "bold",
                      zIndex: 2,
                    }}
                  >
                    {meta(i, "duration")}
                  </span>
                )}
              </button>

              {/* 影片標題與頻道資訊 */}
              <div
                onClick={() => handleOpenItem(i)}
                style={{ padding: "12px 16px", cursor: "pointer" }}
              >
                <strong
                  style={{
                    display: "-webkit-box",
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: "vertical",
                    overflow: "hidden",
                    fontSize: "16px",
                    fontWeight: "600",
                    lineHeight: "1.4",
                    color: "#fff",
                  }}
                >
                  {i.title}
                </strong>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    marginTop: "10px",
                  }}
                >
                  <Avatar name={i.sender} src={meta(i, "avatar", "")} />
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "10px",
                      minWidth: 0,
                      fontSize: "13px",
                    }}
                  >
                    <span
                      style={{
                        color: "#aaa",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        maxWidth: "130px",
                      }}
                    >
                      @{i.sender}
                    </span>
                    <span style={{ color: "#717171", whiteSpace: "nowrap" }}>
                      {meta(i, "views", "0")}次觀看
                    </span>
                  </div>
                </div>
              </div>
            </article>
          ))
        )}
      </div>

      {/* 小提示 */}
      {tip && (
        <div
          style={{
            position: "absolute",
            left: "50%",
            bottom: 76,
            transform: "translateX(-50%)",
            background: "rgba(255,255,255,0.95)",
            color: "#333",
            padding: "8px 16px",
            borderRadius: 18,
            fontSize: 13,
            zIndex: 30,
            pointerEvents: "none",
            whiteSpace: "nowrap",
          }}
        >
          {tip}
        </div>
      )}

      {/* 底部導覽列：首頁 / Shorts / 建立 / 你 */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: "62px",
          background: "#0f0f0f",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-around",
          borderTop: "1px solid #272727",
          zIndex: 10,
        }}
      >
        {[
          {
            label: "首頁",
            icon: <House size={26} />,
            on: tab === "首頁",
            go: () => {
              setTab("首頁");
              setCategory("全部");
              setIsSearching(false);
              setQ("");
            },
          },
          {
            label: "Shorts",
            icon: <Clapperboard size={26} />,
            on: tab === "Shorts",
            go: () => {
              setTab("Shorts");
              setIsSearching(false);
              setQ("");
            },
          },
          {
            label: "",
            icon: <CirclePlus size={28} />,
            on: false,
            go: soon("建立"),
          },
          {
            label: "你",
            icon: <CircleUserRound size={26} />,
            on: false,
            go: soon("個人頁面"),
          },
        ].map((b, n) => (
          <button
            key={n}
            onClick={b.go}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              minWidth: 56,
              padding: "10px",
              color: b.on ? "#fff" : "#717171",
              background: "none",
              border: "none",
              cursor: "pointer",
            }}
          >
            {b.icon}
          </button>
        ))}
      </div>
    </div>
  );
}

// ==========================================
// App 4：Bilibili 介面（BilibiliSkin）
// ==========================================
export function BilibiliSkin(p: Props) {
  const { tab, setTab, q, setQ, items } = useContent(p, "首頁");
  const [category, setCategory] = useState("推薦"); // 分區篩選狀態

  // 依底部頁籤（歷史 / 動態）或頂部分區（推薦 / 其他資料夾）篩選項目
  const list =
    tab === "歷史"
      ? items.filter((i) => i.folder === "歷史")
      : tab === "動態"
        ? items.filter((i) => i.folder === "動態")
        : category === "推薦"
          ? items
          : items.filter((i) => i.folder === category);

  return (
    <div className="catalog-skin bilibili-ui">
      <Header p={p} />

      {/* 搜尋列與使用者頭像 */}
      <div className="bili-search">
        <Avatar name={p.owner ?? "我"} />
        <SearchBox value={q} set={setQ} />
      </div>

      {/* 分區切換列 */}
      <div className="bili-categories">
        {["推薦", "動畫", "音樂", "生活"].map((c) => (
          <button
            key={c}
            className={category === c ? "selected" : ""}
            onClick={() => setCategory(c)}
          >
            {c}
          </button>
        ))}
      </div>

      {/* 影片網格列表 */}
      <div className="catalog-scroll">
        <div className="bili-grid">
          {list.map((i) => (
            <button key={i.id} onClick={() => p.onItem(i)}>
              <div>
                <Media item={i} />
                <small>
                  <Play size={10} />
                  {meta(i, "views", "0")}
                </small>
              </div>
              <strong>{i.title}</strong>
              <small>{i.sender}</small>
            </button>
          ))}
        </div>
        <Empty items={list} />
      </div>

      {/* 底部導覽列：首頁 / 動態 / 歷史 */}
      <Tabs
        tabs={["首頁", "動態", "歷史"]}
        value={tab}
        set={setTab}
        icons={[<Home />, <Users />, <Bookmark />]}
      />
    </div>
  );
}
function VerticalVideo({ p, item }: { p: Props; item: Item }) {
   const [liked, setLiked] = useSkinState<boolean>(p, `liked-${item.id}`, false),
      [saved, setSaved] = useSkinState<boolean>(p, `saved-${item.id}`, false);
   return (
      <article className="vertical-video">
         <Media item={item} />
         <div className="vertical-actions">
            <button
               aria-label={`作者${item.sender}`}
               onClick={() => p.onItem(item)}
            >
               <Avatar name={item.sender} />
            </button>
            <button
               aria-label={`喜歡${item.title}`}
               onClick={() => setLiked(!liked)}
            >
               <Heart size={29} fill={liked ? "#f44368" : "white"} />
               <small>{item.likes + (liked ? 1 : 0)}</small>
            </button>
            <button aria-label={`留言${item.title}`} onClick={() => p.onItem(item)}>
               <MessageCircle size={29} />
               <small>{item.comments.length}</small>
            </button>
            <button
               aria-label={`收藏${item.title}`}
               onClick={() => setSaved(!saved)}
            >
               <Bookmark size={27} fill={saved ? "#f8cc55" : "none"} />
            </button>
         </div>
         <button className="vertical-caption" onClick={() => p.onItem(item)}>
            <strong>@{item.sender}</strong>
            <p>{item.body}</p>
            <small>
               <Music size={11} />
               {item.title}
            </small>
         </button>
      </article>
   );
}

export function DouyinSkin(p: Props) {
   const { tab, setTab, items } = useContent(p, "推薦");
   const list = tab === "推薦" ? items : items.filter((i) => i.folder === tab);
   return (
      <div className="catalog-skin douyin-ui">
         <Header p={p} />
         <div className="douyin-top">
            {["同城", "關注", "推薦"].map((t) => (
               <button
                  className={tab === t ? "selected" : ""}
                  key={t}
                  onClick={() => setTab(t)}
               >
                  {t}
               </button>
            ))}
         </div>
         <div className="vertical-feed">
            {list.map((i) => (
               <VerticalVideo key={i.id} p={p} item={i} />
            ))}
            <Empty items={list} />
         </div>
         <Tabs
            tabs={["推薦", "關注", "我"]}
            value={tab}
            set={setTab}
            icons={[<Home />, <Users />, <User />]}
         />
      </div>
   );
}

//TikTok//

const fmtCount = (n: number) =>
  n >= 10000 ? (n / 10000).toFixed(1) + "萬" : String(n);

function TikVideo({ p, item }: { p: Props; item: Item }) {
  const box = useRef<HTMLElement>(null);
  const ref = useRef<HTMLVideoElement>(null);
  const [vol] = useVolume();
  const [paused, setPaused] = useState(false);
  // 預設每支影片都已按讚；只有資料裡 meta.liked 寫 "false" 的才是沒按
  const baseLiked = String(item.meta?.liked) !== "false";
  const [liked, setLiked] = useSkinState<boolean>(
    p,
    `liked-${item.id}`,
    baseLiked,
  );
  const [saved, setSaved] = useSkinState<boolean>(p, `saved-${item.id}`, false);
  // 資料裡 meta.saved 寫 "true" 的影片：一直是已收藏，玩家點不掉
  const savedLocked = String(item.meta?.saved) === "true";
  const isSaved = savedLocked || saved;
  const src = safeMedia(item.media);
  const isVideo = item.kind === "video" && !!src;

  useEffect(() => {
    if (ref.current) ref.current.volume = vol;
  }, [vol]);

  // 滑到這支影片超過 60% 才播放，滑走就暫停
  useEffect(() => {
    const v = ref.current,
      el = box.current;
    if (!v || !el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && e.intersectionRatio > 0.6) {
          v.currentTime = 0;
          v.play().catch(() => {
            v.muted = true;
            v.play().catch(() => {});
          });
          setPaused(false);
        } else {
          v.pause();
        }
      },
      { threshold: [0, 0.6, 1] },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      v.pause();
    };
  }, [src]);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => {});
      setPaused(false);
    } else {
      v.pause();
      setPaused(true);
    }
  };

  return (
    <article className="tt-item" ref={box}>
      {isVideo ? (
        <video
          ref={ref}
          className="tt-video"
          src={src}
          loop
          playsInline
          preload="metadata"
          onClick={toggle}
        />
      ) : (
        <Media item={item} className="tt-video" />
      )}
      {paused && (
        <div className="tt-paused">
          <Play size={54} fill="currentColor" />
        </div>
      )}
      <div className="tt-actions">
<button className="tt-avatar" aria-label={`作者${item.sender}`}>
          <Avatar name={item.sender} src={item.avatar} />
          <i>
            <Plus size={11} strokeWidth={3} />
          </i>
        </button>
        <button aria-label="喜歡" onClick={() => setLiked(!liked)}>
          <Heart size={32} fill={liked ? "#fe2c55" : "white"} stroke="none" />
             <small>
            {fmtCount(item.likes + (liked ? 1 : 0) - (baseLiked ? 1 : 0))}
          </small>
        </button>
        <button aria-label="留言">
          <MessageCircle size={31} fill="white" stroke="none" />
          <small>{fmtCount(Number(item.meta.comments) || item.comments.length)}</small>
        </button>
           <button
          aria-label="收藏"
          onClick={() => {
            if (!savedLocked) setSaved(!saved);
          }}
        >
          <Bookmark size={30} fill={isSaved ? "#ffc933" : "white"} stroke="none" />
          <small>{isSaved ? "已收藏" : "收藏"}</small>
        </button>
        <button aria-label="分享">
          <Forward size={30} fill="white" stroke="none" />
          <small>分享</small>
        </button>
      </div>
      <div className="tt-caption">
        <strong>@{item.sender}</strong>
        <p>{item.body}</p>
      </div>
    </article>
  );
}

export function TikTokSkin(p: Props) {
  const { playing } = usePlayer();
  // 進入 TikTok 時，如果正在播放音樂，就自動暫停
  useEffect(() => {
    if (playing) {
      playerToggle();
    }
  }, []);
  const { items } = useContent(p, "為你推薦");
  const [tab, setTab] = useState("Usagineko");

  // 還沒做的功能：點了跳出小提示
  const [tip, setTip] = useState("");
  useEffect(() => {
    if (!tip) return;
    const timer = setTimeout(() => setTip(""), 500);
    return () => clearTimeout(timer);
  }, [tip]);
  const soon = (name: string) => () => setTip(`${name}尚未開放`);

  const isFollowing = (i: Item) =>
    i.folder === "Usagineko" || i.folder === "關注" || i.folder === "Following";
  // 每次打開 TikTok 都隨機排序；兩個分頁各排各的，影片不會跑到另一邊
  const rank = useRef(new Map<string, number>());
  const rankOf = (id: string) => {
    if (!rank.current.has(id)) rank.current.set(id, Math.random());
    return rank.current.get(id)!;
  };
  const tabItems =
    tab === "為你推薦"
      ? items.filter((i) => !isFollowing(i))
      : items.filter(isFollowing);
  const list = [...tabItems].sort((a, b) => rankOf(a.id) - rankOf(b.id));

  // 播完（或快播完）自動滑到下一支影片
  const feedRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const feed = feedRef.current;
    if (!feed) return;
    const goNext = (e: Event) => {
      const v = e.target;
      if (!(v instanceof HTMLVideoElement)) return;
      // 影片有設定循環播放時不會觸發「播完」，所以也用「快到結尾」判斷
      if (
        e.type === "timeupdate" &&
        !(v.duration > 1 && v.currentTime >= v.duration - 0.25)
      )
        return;
      const item = v.closest<HTMLElement>(".tt-item");
      // 最後一支播完，就回到第一支繼續播
      const wrap = !item?.nextElementSibling;
      const next = (item?.nextElementSibling ??
        item?.parentElement?.firstElementChild) as HTMLElement | null;
      if (!item || !next || next === item || item.dataset.advanced === "1")
        return;
      item.dataset.advanced = "1"; // 避免同一支影片重複觸發
      next.scrollIntoView({ behavior: wrap ? "auto" : "smooth", block: "start" });
      setTimeout(() => delete item.dataset.advanced, 2000);
    };
    feed.addEventListener("ended", goNext, true);
    feed.addEventListener("timeupdate", goNext, true);
    return () => {
      feed.removeEventListener("ended", goNext, true);
      feed.removeEventListener("timeupdate", goNext, true);
    };
  }, [tab]);

  return (
    <div className="catalog-skin tiktok-ui tt">
      <div className="tt-top">
        {["Usagineko", "為你推薦"].map((t) => (
          <button
            key={t}
            className={tab === t ? "selected" : ""}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="tt-feed" key={tab} ref={feedRef}>
        {list.map((i) => (
          <TikVideo key={i.id} p={p} item={i} />
        ))}
      </div>
      {list.length === 0 && (
        <div className="tt-empty">
          {tab === "Usagineko" ? "還沒有任何的內容" : "目前沒有影片"}
        </div>
      )}
      <div className="tt-nav" style={{ pointerEvents: "auto" }}>
        <span className="on" role="button" style={{ cursor: "pointer" }}>
          首頁
        </span>
        <span role="button" style={{ cursor: "pointer" }} onClick={soon("朋友")}>
          朋友
        </span>
        <span
          className="tt-plus"
          role="button"
          style={{ cursor: "pointer" }}
          onClick={soon("拍攝")}
        >
          <b />
        </span>
        <span
          role="button"
          style={{ cursor: "pointer" }}
          onClick={soon("信件匣")}
        >
          信件匣
        </span>
        <span
          role="button"
          style={{ cursor: "pointer" }}
          onClick={soon("個人資料")}
        >
          個人資料
        </span>
      </div>

      {tip && (
        <div
          style={{
            position: "absolute",
            left: "50%",
            bottom: 90,
            transform: "translateX(-50%)",
            background: "rgba(255,255,255,0.95)",
            color: "#333",
            padding: "8px 16px",
            borderRadius: 18,
            fontSize: 13,
            zIndex: 30,
            pointerEvents: "none",
            whiteSpace: "nowrap",
          }}
        >
          {tip}
        </div>
      )}
    </div>
  );
}

export function NetflixSkin(p: Props) {
  const { tab, setTab, q, setQ, items } = useContent(p, "首頁");
  const [saved, setSaved] = useSkinState<string[]>(p, "saved", []);
  const [playingVideo, setPlayingVideo] = useState<string | null>(null);
  
  const list =
    tab === "我的清單"
      ? items.filter((i) => i.favorite || saved.includes(i.id))
      : items;
      
  const featured = list[0];

  // 還沒有預告片時：跳出小提示
  const [tip, setTip] = useState("");
  useEffect(() => {
    if (!tip) return;
    const timer = setTimeout(() => setTip(""), 1000);
    return () => clearTimeout(timer);
  }, [tip]);

  // 影片列：點了跳轉到 YouTube（沒設定 youtubeId 就跳提示）
  const playVideo = (item: Item) => {
    const ytId = meta(item, "youtubeId", "");
    if (ytId) {
      window.open(`https://www.youtube.com/watch?v=${ytId}`, "_blank");
    } else {
      setTip("這部影片還沒有預告片");
    }
  };

  return (
    <div className="catalog-skin netflix-ui">
      {/* 👇 自訂頂部導航列 */}
      <div className="catalog-nav" style={{ 
        position: "relative", 
        display: "flex", 
        alignItems: "center", 
        justifyContent: "center", 
        padding: "12px 16px", 
        background: "#151515" 
      }}>
        {/* 返回鍵固定在左邊 */}
        <button 
          onClick={p.onBack} 
          style={{ 
            position: "absolute", 
            left: "16px", 
            background: "none", 
            border: "none", 
            color: "#d35050", 
            padding: 0 
          }}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
        </button>
        
        {/* 中間的 Logo 圖片 */}
        <img 
          src={withBase("/logo/netflix-logo.png")}
          alt="Netflix" 
          style={{ 
            height: "48px", 
            objectFit: "contain", 
            marginLeft: "18px" 
          }} 
        />
      </div>
      
      <div className="catalog-scroll">
        <SearchBox value={q} set={setQ} />
        
        {/* 首頁大圖 (Hero Banner) */}
        {featured && tab === "首頁" && (
          <div className="netflix-feature">
            {/* 👇 這裡永遠只顯示圖片，影片交給彈出視窗播放 */}
            <img 
              src={safeMedia(meta(featured, "banner")) || coverUrl(featured.avatar) || ""}
              alt={featured.title} 
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
            
            <div>
              <strong>{featured.title}</strong>
              <small>
                {meta(featured, "year")} · {meta(featured, "genre")} · {meta(featured, "duration")}
              </small>
              <div style={{ display: "flex", justifyContent: "center", gap: "10px", marginTop: "15px" }}>
                   <button onClick={() => {
                  const videoUrl = meta(featured, "videoUrl", "");
                  if (videoUrl) {
                    setPlayingVideo(videoUrl);
                  } else {
                    playVideo(featured);
                  }
                }}>
                  <Play size={16} /> 播放
                </button>
                <button
                  onClick={() =>
                    setSaved(
                      saved.includes(featured.id)
                        ? saved.filter((id) => id !== featured.id)
                        : [...saved, featured.id],
                    )
                  }
                >
                  {saved.includes(featured.id) ? <Check size={16} /> : <Plus size={16} />}
                  我的片單
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 橫向滑動影片架 (Shelves) */}
        {groupItems(list, "影片").map((g) => (
          <section className="netflix-shelf" key={g}>
            <h3>{g}</h3>
            <div
              onWheel={(e) => {
                if (e.deltaY !== 0) {
                  e.currentTarget.scrollLeft += e.deltaY;
                }
              }}
              style={{
                display: "flex",
                gap: "8px",
                overflowX: "auto",
                padding: "0 13px",
              }}
            >
              {list
                .filter((i) => (i.folder || "影片") === g)
                .map((i) => (
                  <button key={i.id} onClick={() => playVideo(i)}>
                    <Media item={i} />
                    <strong>{i.title}</strong>
                  </button>
                ))}
            </div>
          </section>
        ))}

        <Empty items={list} />
      </div>

      <Tabs
        tabs={["首頁", "我的清單"]}
        value={tab}
        set={setTab}
        icons={[<Home />, <Bookmark />]}
      />
            {tip && (
        <div
          style={{
            position: "absolute",
            left: "50%",
            bottom: 80,
            transform: "translateX(-50%)",
            background: "rgba(255,255,255,0.95)",
            color: "#333",
            padding: "8px 16px",
            borderRadius: 18,
            fontSize: 13,
            zIndex: 30,
            pointerEvents: "none",
            whiteSpace: "nowrap",
          }}
        >
          {tip}
        </div>
      )}
      {/* 👇 彈出式影片播放器 */}
      {playingVideo && (
        <div style={{
          position: "absolute", // 👈 改用 absolute 覆蓋整個 App
          inset: 0,
          zIndex: 100,
          background: "#000",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "center"
        }}>
          {/* 關閉按鈕 */}
          <button 
            onClick={() => setPlayingVideo(null)}
            style={{ 
              position: "absolute", 
              top: "20px", 
              right: "20px", 
              color: "#fff", 
              background: "rgba(0,0,0,0.5)", 
              border: "none", 
              borderRadius: "50%",
              width: "40px",
              height: "40px",
              fontSize: "20px", 
              cursor: "pointer", 
              zIndex: 101,
              display: "flex",
              alignItems: "center",
              justifyContent: "center"
            }}
          >
            ✕
          </button>
          
          {/* 影片播放器 */}
          <video 
            src={playingVideo} 
            controls 
            autoPlay 
            style={{ 
              width: "100%", 
              height: "100%", // 👈 讓影片填滿整個容器
              objectFit: "contain" // 👈 保持比例，不會變形
            }} 
          />
        </div>
      )}
    </div>
  );
}
