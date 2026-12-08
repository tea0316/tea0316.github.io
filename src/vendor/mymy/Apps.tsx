
/* React/data adapters for dudwo5/Mymy UI templates: kt/ktn/KHD/bub,
 * igHome/igProfile/igDM/igSheet, xHome. See NOTICE.txt for permission.
 * Author content, DOM globals, timers and media dependencies are excluded. */
import { useEffect, useRef, useState } from "react";
import { InstagramSkin } from "../../AppSkins";
import {
  ArrowLeft,
  Search,
  Plus,
  Settings,
  Users,
  MessageCircle,
  MoreHorizontal,
  Heart,
  Home,
  Grid,
  Bookmark,
  Repeat2,
  BarChart2,
  Share,
  User,
  Bell,
  Smile,
  Menu,
  Compass,
} from "lucide-react";
import type { SkinProps } from "../../AppSkins";
import { Avatar, Media } from "../../skins/shared";
import { useSkinState } from "../../skinState";
import { makeItem, type Item } from "../../schema";
import "./ui.css";
import "./adapter.css";
import "./x.css";
import {
  ALL_KEYWORDS,
  HIGHLIGHT_WORDS,
  MAX_RULES,
  PER_RULE,
  REPLY_DELAY,
  X_FALLBACK,
  X_ME,
  X_RECENT_TERMS,
  X_RULES,
  type XReply,
} from "../../xRules";

function grouped(items: Item[]) {
  return [...new Set(items.map((i) => i.title))].map((title) => ({
    title,
    items: items.filter((i) => i.title === title),
  }));
}

export function messageRun(items: Item[], index: number) {
  const m = items[index],
    previous = items[index - 1],
    next = items[index + 1];
  return {
    first:
      !previous ||
      previous.outgoing !== m.outgoing ||
      previous.sender !== m.sender,
    last: !next || next.outgoing !== m.outgoing || next.sender !== m.sender,
  };
}

const read = (p: SkinProps, i: Item) =>
  p.creator || i.password ? p.onItem(i) : p.onRead(i.id);

function Blank() {
  return <p className="mymy-empty">目前沒有內容</p>;
}

function Back({ onClick }: { onClick: () => void }) {
  return (
    <button aria-label="返回" onClick={onClick}>
      <ArrowLeft size={22} />
    </button>
  );
}

export function MymyKakao(p: SkinProps) {
  const [tab, setTab] = useSkinState<string>(p, "mymyTab", "聊天"),
    [sent, setSent] = useSkinState<string[]>(p, "mymyKktSent", []),
    [draft, setDraft] = useState(""),
    [query, setQuery] = useState(""),
    [menu, setMenu] = useState(false);

  const list = grouped(p.items),
    messages = [
      ...p.items.filter((i) => i.title === p.thread),
      ...sent.flatMap((raw, index) => {
        try {
          const entry: unknown = JSON.parse(raw);
          if (
            !Array.isArray(entry) ||
            entry.length !== 3 ||
            !entry.every((v) => typeof v === "string") ||
            entry[0] !== p.thread
          )
            return [];
          return [
            makeItem({
              id: "local-kkt-" + index,
              title: entry[0],
              body: entry[1],
              time: entry[2],
              sender: p.owner || "機主",
              outgoing: true,
              meta: { local: "true" },
            }),
          ];
        } catch {
          return [];
        }
      }),
    ],
    scroll = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = scroll.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [p.thread, messages.length]);

  return (
    <div className="mymy-ui mymy-kakao" data-mymy="kakao">
      {p.thread ? (
        <>
          <header className="kzth">
            <Back onClick={() => p.onThread("")} />
            <span className="kzname">{p.thread}</span>
            <span className="kzpill">
              <button aria-label="聊天選單" onClick={() => setMenu(!menu)}>
                <Menu size={21} />
              </button>
            </span>
          </header>
          <div className="msgs kk" ref={scroll}>
            {messages.map((m, i) => {
              const run = messageRun(messages, i);
              return (
                <div
                  key={m.id}
                  className={
                    "kzm " +
                    (m.outgoing ? "kzmy" : "kzot") +
                    (run.first ? " first" : "")
                  }
                >
                  {!m.outgoing && run.first && (
                    <>
                      <div className="kzmav">
                        <Avatar name={m.sender} src={m.avatar} />
                      </div>
                      <div className="kzmn">{m.sender}</div>
                    </>
                  )}
                  {m.outgoing && run.last && (
                    <span className="kzt">
                      {m.meta.unread || ""}
                      <br />
                      {m.time.slice(-5)}
                    </span>
                  )}
                  <button
                    className={"kzbub" + (m.media ? " kzimg" : "")}
                    onClick={() => m.meta.local !== "true" && read(p, m)}
                  >
                    {m.media ? <Media item={m} /> : m.body}
                  </button>
                  {!m.outgoing && run.last && (
                    <span className="kzt">{m.time.slice(-5)}</span>
                  )}
                </div>
              );
            })}
            {!messages.length && <Blank />}
          </div>
          <form
            className="kzinp"
            onSubmit={(e) => {
              e.preventDefault();
              if (draft.trim()) {
                setSent([
                  ...sent,
                  JSON.stringify([
                    p.thread,
                    draft.trim(),
                    p.virtualTime || "09:41",
                  ]),
                ]);
                setDraft("");
              }
            }}
          >
            <button
              type="button"
              aria-label="新增聊天內容"
              onClick={() => (p.creator ? p.onAdd() : setMenu(!menu))}
            >
              <Plus size={21} />
            </button>
            <input
              aria-label="聊天訊息"
              placeholder="輸入訊息"
              value={draft}
              maxLength={2000}
              onChange={(e) => setDraft(e.target.value)}
            />
            <Smile size={22} />
            <button
              className={draft.trim() ? "go" : ""}
              aria-label="傳送聊天訊息"
              disabled={!draft.trim()}
            >
              ↑
            </button>
          </form>
          {menu && (
            <div className="mymy-local-menu">
              <strong>{p.thread}</strong>
              <p>
                群組成員：{[...new Set(messages.map((m) => m.sender))].join("、")}
              </p>
              <button onClick={() => setMenu(false)}>完成</button>
            </div>
          )}
        </>
      ) : (
        <div className="kzkk">
          <div className="kzhd">
            <header className="kzkh">
              <b className="kzti">
                {tab === "好友" ? p.owner || "好友" : "聊天"}
              </b>
              <span className="kzic">
                <button
                  aria-label="搜尋聊天"
                  onClick={() => setQuery(query ? "" : " ")}
                >
                  <Search size={21} />
                </button>
                {p.creator && (
                  <button aria-label="新增內容" onClick={p.onAdd}>
                    <Plus />
                  </button>
                )}
                <button aria-label="聊天設定" onClick={() => setMenu(!menu)}>
                  <Settings size={21} />
                </button>
              </span>
            </header>
            <div className="kzkc2">
              {["好友", "聊天"].map((t) => (
                <button
                  key={t}
                  className={"kzkpl " + (t === tab ? "on" : "")}
                  onClick={() => setTab(t)}
                >
                  {t}
                </button>
              ))}
            </div>
            {query !== "" && (
              <input
                className="mymy-search"
                aria-label="搜尋聊天"
                value={query.trimStart()}
                onChange={(e) => setQuery(e.target.value || " ")}
                placeholder="搜尋"
              />
            )}
          </div>
          <div className="kzkb">
            <div className="kzksec">
              {tab === "好友" ? "好友" : "所有聊天"} {list.length}
            </div>
            {list
              .filter((g) => g.title.includes(query.trim()))
              .map((g) => {
                const last = g.items.at(-1)!;
                return (
                  <button
                    className="kzkr kzkcr"
                    key={g.title}
                    onClick={() => p.onThread(g.title)}
                  >
                    <Avatar name={last.sender || g.title} src={last.avatar} />
                    <span className="kzkn">
                      <b>{g.title}</b>
                      <small>{tab === "好友" ? last.sender : last.body}</small>
                    </span>
                    <span className="kzkmt">
                      {last.time.slice(-5)}
                      {last.meta.unread && (
                        <i className="kzkbd">{last.meta.unread}</i>
                      )}
                    </span>
                  </button>
                );
              })}
            {!list.length && <Blank />}
          </div>
          <nav className="kzknv">
            {[Users, MessageCircle, Compass, Grid, MoreHorizontal].map(
              (Icon, i) => (
                <button
                  key={i}
                  aria-label={["好友", "聊天", "探索", "更多功能", "設定"][i]}
                  className={(tab === "好友" ? 0 : 1) === i ? "on" : ""}
                  onClick={() =>
                    i < 2 ? setTab(["好友", "聊天"][i]) : setMenu(true)
                  }
                >
                  <Icon />
                </button>
              ),
            )}
          </nav>
          {menu && (
            <div className="mymy-local-menu">
              <strong>KakaoTalk</strong>
              <p>作品內聊天</p>
              <button onClick={() => setMenu(false)}>完成</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function MymyInstagram(p: SkinProps) {
  return <InstagramSkin {...p} />;
}




/* ================= X ================= */
const XI = {
  rep: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 5h16v11H11l-4 4v-4H4Z"/></svg>',
  rt: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m17 3 4 4-4 4M3 11V9a2 2 0 0 1 2-2h16M7 21l-4-4 4-4m14 0v2a2 2 0 0 1-2 2H3"/></svg>',
  lk: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 20.5S3 15.4 3 8.9A4.9 4.9 0 0 1 12 6.4a4.9 4.9 0 0 1 9 2.5c0 6.500-9 11.600-9 11.600Z"/></svg>',
  vw: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 20V10M12 20V4M19 20v-7"/></svg>',
    sh: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>',
};
const XLOGO =
  '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M17.7 3h3.1l-6.8 7.700L22 21h-6.200l-4.900-6.400L5.300 21H2.200l7.300-8.300L2 3h6.400l4.400 5.800ZM16.600 19.100h1.700L7.500 4.800H5.700Z"/></svg>';

function XIcon({ html }: { html: string }) {
  return <span className="x-ico" dangerouslySetInnerHTML={{ __html: html }} />;
}

type MyPost = { id: string; text: string; time: string };
type MyComment = {
  pid: string;
  name: string;
  handle: string;
  avatar?: string;
  ago?: string;
  text: string;
};

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// 依貼文內容，照順序挑出要留的言
function makeReplies(text: string): XReply[] {
  const low = text.toLowerCase();
  const hit = X_RULES.filter((r) =>
    r.keywords.some((k) => low.includes(k.toLowerCase())),
  ).slice(0, MAX_RULES);
  const take = (list: XReply[]) => (PER_RULE > 0 ? list.slice(0, PER_RULE) : list);
  const out = hit.flatMap((r) => take(r.replies));
  return out.length ? out : take(X_FALLBACK);
}
// ===== X：影片進畫面自動播放、離開暫停、沒有播放列 =====
function XVideo({ src }: { src: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && e.intersectionRatio >= 0.6) {
          v.play().catch(() => {
            v.muted = true;
            v.play().catch(() => {});
          });
        } else {
          v.pause();
        }
      },
      { threshold: [0, 0.6, 1] },
    );
    io.observe(v);
    return () => io.disconnect();
  }, [src]);
  return (
    <video
      ref={ref}
      src={src}
      loop
      playsInline
      preload="metadata"
      onClick={(e) => {
        e.stopPropagation();
        const v = e.currentTarget;
        if (v.paused) v.play().catch(() => {});
        else v.pause();
      }}
    />
  );
}

// ===== X：貼文順序，每次重新整理網頁會重新洗牌 =====
const xRand = new Map<string, number>();
const xRank = (id: string) => {
  if (!xRand.has(id)) xRand.set(id, Math.random());
  return xRand.get(id)!;
};
// 時間顯示：meta.ago 優先；沒寫就顯示日期（11月28日）；time 只有時間就顯示時間
const postAgo = (i: Item) => {
  if (i.meta?.ago) return i.meta.ago;
  const m = (i.time ?? "").match(/^\d{4}-(\d{2})-(\d{2})/);
  return m
    ? Number(m[1]) + "月" + Number(m[2]) + "日"
    : (i.time ?? "").slice(-5);
};

// 數字縮寫：12000 → 1.2萬
const fmt = (n: number) =>
  n >= 10000 ? (n / 10000).toFixed(1).replace(/\.0$/, "") + "萬" : String(n);

// 留言文字：HIGHLIGHT_WORDS 開啟時，關鍵字變成可點
function XText({ text, onPick }: { text: string; onPick: (w: string) => void }) {
  if (!HIGHLIGHT_WORDS || !ALL_KEYWORDS.length) return <>{text}</>;
  const re = new RegExp("(" + ALL_KEYWORDS.map(escapeRe).join("|") + ")", "g");
  return (
    <>
      {text.split(re).map((part, n) =>
        ALL_KEYWORDS.includes(part) ? (
          <button key={n} type="button" className="x-kw" onClick={() => onPick(part)}>
            {part}
          </button>
        ) : (
          <span key={n}>{part}</span>
        ),
      )}
    </>
  );
}

export function MymyX(p: SkinProps) {
  const [dark, setDark] = useSkinState<boolean>(p, "x-dark", true);
  const [tab, setTab] = useSkinState<string>(p, "mymyTab", "為你推薦");
  const [query, setQuery] = useState("");
  const [recentOn, setRecentOn] = useState(true);
  const [detailId, setDetailId] = useState("");
  const [rep, setRep] = useState("");

  /* ===== 愛心、轉發、收藏：存在 p.ui（離開再回來還在），沒有 p.ui 時用本地備援 ===== */
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const flag = (key: string, base = false): boolean =>
    typeof p.ui?.[key] === "boolean"
      ? Boolean(p.ui[key])
      : key in flags
        ? flags[key]
        : base;
  const toggleFlag = (key: string, base = false) => {
    const next = !flag(key, base);
    setFlags((f) => ({ ...f, [key]: next }));
    p.onUi?.(key, next);
  };

  /* ===== 玩家自己發的貼文 + 自動留言（只存在這次開啟 X 的期間，離開就清空）===== */
  const [postLog, setPostLog] = useState<string[]>([]);
  const [cmLog, setCmLog] = useState<string[]>([]);
  const postRef = useRef(postLog);
  postRef.current = postLog;
  const cmRef = useRef(cmLog);
  cmRef.current = cmLog;
  const feedRef = useRef<HTMLDivElement>(null);

  // 離開 X 時，把還沒出現的留言計時器清掉
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => {
    return () => {
      timers.current.forEach((t) => clearTimeout(t));
    };
  }, []);

  // 最新的貼文排最上面
  const myPosts: MyPost[] = postLog.map((s) => JSON.parse(s)).reverse();
  const commentsOf = (pid: string): MyComment[] =>
    cmLog.map((s) => JSON.parse(s) as MyComment).filter((c) => c.pid === pid);

  /* ===== 新增貼文視窗 ===== */
  const [open, setOpen] = useState(false);
  const [txt, setTxt] = useState("");
  const [toast, setToast] = useState(false);
  const taRef = useRef<HTMLTextAreaElement>(null);

  const startNew = (prefill = "") => {
    setTxt(prefill);
    setOpen(true);
    setTimeout(() => taRef.current?.focus(), 0);
  };
  const cancel = () => setOpen(false);

  // 發出貼文，然後讓大家一則一則留言（固定順序）
  const publishPost = (text: string) => {
    const pid = "my-" + Date.now();
    const nextPosts = [
      ...postRef.current,
      JSON.stringify({ id: pid, text, time: "剛剛" }),
    ];
    postRef.current = nextPosts;
    setPostLog(nextPosts);
    feedRef.current?.scrollTo({ top: 0, behavior: "smooth" });

    makeReplies(text).forEach((r, n) => {
      const t = setTimeout(() => {
        const c: MyComment = {
          pid,
          name: r.name,
          handle: r.handle,
          avatar: r.avatar,
          ago: n === 0 ? "剛剛" : n + " 分鐘",
          text: r.text,
        };
        const next = [...cmRef.current, JSON.stringify(c)];
        cmRef.current = next;
        setCmLog(next);
      }, REPLY_DELAY * (n + 1));
      timers.current.push(t);
    });
  };

  const send = () => {
    const body = txt.trim();
    if (!body) return;
    p.fireEv?.("xsend", { subject: "新貼文", text: body });
    setOpen(false);
    publishPost(body);
    setToast(true);
    setTimeout(() => setToast(false), 1400);
  };

  if (tab === "搜尋" && !detailId) {
    const q = query.trim();
    return (
      <div
        className={"mymy-ui mymy-x " + (dark ? "x-reference-dark" : "")}
        data-mymy="twitter"
      >
        <div className="x-sp">
          <div className="x-sp-bar">
            <button
              aria-label="返回"
              onClick={() => {
                setQuery("");
                setTab("為你推薦");
              }}
            >
              <ArrowLeft size={22} />
            </button>
            <Search size={22} />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜尋"
            />
          </div>

          {q === "" && recentOn && (
            <>
              {X_RECENT_TERMS.map((t) => (
                <button key={t} className="x-sp-t" onClick={() => setQuery(t)}>
                  <span>{t}</span>
                  <em>↖</em>
                </button>
              ))}
            </>
          )}

          {q !== "" &&
            p.items
              .filter((i) => (i.title + i.body + i.sender).includes(q))
              .map((i) => (
                 <button key={i.id} className="x-sp-r" onClick={() => setDetailId(i.id)}>
                  <Avatar name={i.sender} src={i.avatar} />
                  <div>
                    <b>{i.sender}</b>
                    <small> @{i.meta?.handle || "user"}</small>
                    <div>{i.body}</div>
                  </div>
                </button>
              ))}
        </div>
      </div>
    );
  }
  const storyItem = p.items.find((i) => i.id === detailId);
  if (storyItem) {
    const i = storyItem;
    const baseLk = String(i.meta?.liked) === "true";
    const baseRt = String(i.meta?.reposted) === "true";
    const lk = flag("liked-" + i.id, baseLk);
    const rt = flag("rt-" + i.id, baseRt);
    const sv = flag("saved-" + i.id);
    const likeCount = (i.likes ?? 0) + (lk ? 1 : 0) - (baseLk ? 1 : 0);
    const rtCount =
      (Number(i.meta?.reposts) || 0) + (rt ? 1 : 0) - (baseRt ? 1 : 0);
    const replyCount = Number(i.meta?.replies) || i.comments?.length || 0;
    return (
      <div
        className={"mymy-ui mymy-x " + (dark ? "x-reference-dark" : "")}
        data-mymy="twitter"
      >
        <div className="x-dt">
          <div className="x-dt-bar">
            <button aria-label="返回" onClick={() => setDetailId("")}>
              <ArrowLeft size={22} />
            </button>
            <b>貼文</b>
            <span />
          </div>
          <div className="x-dt-body">
            <div className="x-dt-main">
              <div className="x-dt-au">
                <Avatar name={i.sender} src={i.avatar} />
                <div>
                  <b>{i.sender}</b>
                  <small>@{i.meta?.handle || "user"}</small>
                </div>
              </div>
              <div className="x-dt-tx">{i.body}</div>
              {i.media && (
  <div className="kzxv">
    {i.kind === "video" ? (
      <XVideo
        src={
          i.media.startsWith("/")
            ? import.meta.env.BASE_URL + i.media.slice(1)
            : i.media
        }
      />
    ) : (
      <Media item={i} />
    )}
  </div>
)}
              <div className="x-dt-meta">
  {postAgo(i)}
              </div>
              <div className="x-dt-stat">
                <span><b>{fmt(replyCount)}</b> 回覆</span>
                <span><b>{fmt(rtCount)}</b> 轉發</span>
                <span><b>{fmt(likeCount)}</b> 喜歡</span>
              </div>
              <div className="x-dt-act">
                <XIcon html={XI.rep} />
                <button
                  aria-label="轉發"
                  aria-pressed={rt}
                  className={rt ? "on rt" : ""}
                  onClick={() => toggleFlag("rt-" + i.id, baseRt)}
                >
                  <XIcon html={XI.rt} />
                </button>
                <button
                  aria-label="按讚"
                  aria-pressed={lk}
                  className={lk ? "on lk" : ""}
                  onClick={() => toggleFlag("liked-" + i.id, baseLk)}
                >
                  <XIcon html={XI.lk} />
                </button>
                <button
                  aria-label="收藏"
                  aria-pressed={sv}
                  onClick={() => toggleFlag("saved-" + i.id)}
                >
                  <Bookmark size={18} fill={sv ? "currentColor" : "none"} />
                </button>
                <Share size={18} />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
  const detail = myPosts.find((m) => m.id === detailId);
  if (detail) {
    const cms = commentsOf(detail.id);
    const dRt = flag("rt-" + detail.id);
    const dLk = flag("liked-" + detail.id);
    const addMine = () => {
      const t = rep.trim();
      if (!t) return;
      const c: MyComment = {
        pid: detail.id,
        name: p.owner ?? "我",
        handle: "me",
        avatar: X_ME,
        ago: "剛剛",
        text: t,
      };
      const next = [...cmRef.current, JSON.stringify(c)];
      cmRef.current = next;
      setCmLog(next);
      setRep("");
    };
    return (
      <div
        className={"mymy-ui mymy-x " + (dark ? "x-reference-dark" : "")}
        data-mymy="twitter"
      >
        <div className="x-dt">
          <div className="x-dt-bar">
            <button aria-label="返回" onClick={() => setDetailId("")}>
              <ArrowLeft size={22} />
            </button>
            <b>貼文</b>
            <span />
          </div>
          <div className="x-dt-body">
            <div className="x-dt-main">
              <div className="x-dt-au">
                <Avatar name={p.owner ?? "我"} src={X_ME} />
                <div>
                  <b>{p.owner ?? "我"}</b>
                  <small>@me</small>
                </div>
              </div>
              <div className="x-dt-tx">{detail.text}</div>
              <div className="x-dt-meta">{detail.time} · 1 次查看</div>
              <div className="x-dt-stat">
                <span><b>{cms.length}</b> 回覆</span>
                <span><b>{dRt ? 1 : 0}</b> 轉發</span>
                <span><b>{dLk ? 1 : 0}</b> 喜歡</span>
              </div>
              <div className="x-dt-act">
                <XIcon html={XI.rep} />
                <button
                  aria-label="轉發"
                  aria-pressed={dRt}
                  className={dRt ? "on rt" : ""}
                  onClick={() => toggleFlag("rt-" + detail.id)}
                >
                  <XIcon html={XI.rt} />
                </button>
                <button
                  aria-label="按讚"
                  aria-pressed={dLk}
                  className={dLk ? "on lk" : ""}
                  onClick={() => toggleFlag("liked-" + detail.id)}
                >
                  <XIcon html={XI.lk} />
                </button>
                <Bookmark size={18} />
                <Share size={18} />
              </div>
            </div>
            {cms.map((c, n) => (
              <div className="x-dt-c" key={n}>
                <Avatar name={c.name} src={c.avatar} />
                <div className="x-dt-cb">
                  <div className="x-dt-ch">
                    <b>{c.name}</b>
                    <small>@{c.handle} · {c.ago ?? "剛剛"}</small>
                  </div>
                  <div className="x-dt-ct">
                    <XText
                      text={c.text}
                      onPick={(w) => {
                        setDetailId("");
                        startNew(w);
                      }}
                    />
                  </div>
                  <div className="kzxac">
                    <span><XIcon html={XI.rep} /></span>
                    <span><XIcon html={XI.rt} /></span>
                    <span><XIcon html={XI.lk} /></span>
                    <span><XIcon html={XI.vw} /></span>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="x-dt-reply">
            <Avatar name={p.owner ?? "我"} src={X_ME} />
            <input
              value={rep}
              onChange={(e) => setRep(e.target.value)}
              placeholder="貼出你的回覆"
            />
            <button onClick={addMine}>回覆</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={"mymy-ui mymy-x " + (dark ? "x-reference-dark" : "")}
      data-mymy="twitter"
    >
      <div className="kzxw">
        <header className="kzxh">
          <button className="x-me" aria-label="關閉目前 App" onClick={p.onBack}>
            <Avatar name={p.owner ?? "我"} src={X_ME} />
          </button>
          <button
            className="kzxlg"
            aria-label="切換 X 外觀"
            onClick={() => setDark(!dark)}
            dangerouslySetInnerHTML={{ __html: XLOGO }}
          />
          <span className="x-up">升級</span>
        </header>
        <div className="kzxtb">
          {["為你推薦", "正在追蹤", "新增 +"].map((t) => (
            <button
              className={t === "為你推薦" ? "on" : ""}
              key={t}
              disabled={t === "正在追蹤"}
              onClick={() => (t === "新增 +" ? startNew() : setTab(t))}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="kzxfd" ref={feedRef}>
          {myPosts.map((m) => {
            const rt = flag("rt-" + m.id);
            const lk = flag("liked-" + m.id);
            return (
              <article className="kzxt" key={m.id} id={"x-post-" + m.id}>
                <Avatar name={p.owner ?? "我"} src={X_ME} />
                <div className="kzxb">
                  <div className="kzxn">
                    <b>{p.owner ?? "我"}</b>
                    <small>@me · {m.time}</small>
                  </div>
                  <button className="kzxx" onClick={() => setDetailId(m.id)}>
                    {m.text}
                  </button>
                  <div className="kzxac">
                    <button aria-label="查看留言" onClick={() => setDetailId(m.id)}>
                      <XIcon html={XI.rep} />
                      {commentsOf(m.id).length}
                    </button>
                    <button
                      aria-label="轉發"
                      aria-pressed={rt}
                      className={rt ? "on rt" : ""}
                      onClick={() => toggleFlag("rt-" + m.id)}
                    >
                      <XIcon html={XI.rt} />
                      {rt ? 1 : 0}
                    </button>
                    <button
                      aria-label="按讚"
                      aria-pressed={lk}
                      className={lk ? "on lk" : ""}
                      onClick={() => toggleFlag("liked-" + m.id)}
                    >
                      <XIcon html={XI.lk} />
                      {lk ? 1 : 0}
                    </button>
                    <span><XIcon html={XI.vw} />1</span>
                  </div>
                </div>
              </article>
            );
          })}
{p.items
  .filter((i) => (i.title + i.body).includes(query))
  .sort((a, b) => xRank(a.id) - xRank(b.id))
  .map((i) => {
              // meta.liked / meta.reposted 寫 true：一開始就是按過的狀態
              const baseLk = String(i.meta?.liked) === "true";
              const baseRt = String(i.meta?.reposted) === "true";
              const lk = flag("liked-" + i.id, baseLk);
              const rt = flag("rt-" + i.id, baseRt);
              const sv = flag("saved-" + i.id);
              const likeCount = (i.likes ?? 0) + (lk ? 1 : 0) - (baseLk ? 1 : 0);
              const rtCount =
                (Number(i.meta?.reposts) || 0) + (rt ? 1 : 0) - (baseRt ? 1 : 0);
              const replyCount = Number(i.meta?.replies) || i.comments?.length || 0;
              return (
                <article className="kzxt" key={i.id} id={"x-post-" + i.id}>
                  <Avatar name={i.sender} src={i.avatar} />
                  <div className="kzxb">
                    <div className="kzxn">
                      <b>{i.sender}</b>
                     <small>@{i.meta?.handle || "user"}</small>
                      <em>
                        <MoreHorizontal size={18} />
                      </em>
                    </div>
                    <div className="kzxx">{i.body}</div>
                                       {i.media && (
                      <div className="kzxv">
                        {i.kind === "video" ? (
                          <XVideo
                            src={
                              i.media.startsWith("/")
                                ? import.meta.env.BASE_URL + i.media.slice(1)
                                : i.media
                            }
                          />
                        ) : (
                          <Media item={i} />
                        )}
                      </div>
                    )}
                    <div className="kzxac others">
                      <button aria-label={"留言" + i.title}>
                        <XIcon html={XI.rep} />
                        {replyCount ? fmt(replyCount) : ""}
                      </button>
                      <button
                        aria-label={"轉發" + i.title}
                        aria-pressed={rt}
                        className={rt ? "on rt" : ""}
                        onClick={() => toggleFlag("rt-" + i.id, baseRt)}
                      >
                        <XIcon html={XI.rt} />
                        {fmt(rtCount)}
                      </button>
                      <button
                        aria-label={"對" + i.title + "按讚"}
                        aria-pressed={lk}
                        className={lk ? "on lk" : ""}
                        onClick={() => toggleFlag("liked-" + i.id, baseLk)}
                      >
                        <XIcon html={XI.lk} />
                        {fmt(likeCount)}
                      </button>
                      <button
                        aria-label={"收藏" + i.title}
                        aria-pressed={sv}
                        onClick={() => toggleFlag("saved-" + i.id)}
                      >
                        <Bookmark />
                      </button>
                      <button aria-label="分享">
                        <XIcon html={XI.sh} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          {!p.items.length && <Blank />}
        </div>
        <button className="x-fab" aria-label="新增貼文" onClick={() => startNew()}>
          <svg
            width="26"
            height="26"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>
        <nav className="kzxnav">
          {[Home, Search, Bell, MessageCircle].map((Icon, n) => (
            <button
              key={n}
              aria-label={["動態", "搜尋", "通知", "私訊"][n]}
              onClick={() => n < 2 && setTab(n ? "搜尋" : "為你推薦")}
            >
              <Icon />
            </button>
          ))}
        </nav>

        {open && (
          <div className="x-comp">
            <div className="x-comp-h">
              <button onClick={cancel}>取消</button>
              <strong>新貼文</strong>
              <button
                className={"x-send" + (txt.trim() ? " ready" : "")}
                onClick={send}
              >
                傳送
              </button>
            </div>
            <textarea
              ref={taRef}
              value={txt}
              onChange={(e) => setTxt(e.target.value)}
              placeholder="有什麼新鮮事？"
            />
          </div>
        )}
        <div className="x-toast" hidden={!toast}>已傳送</div>
      </div>
    </div>
  );
}