import type { Item } from "./schema";
import type { LineStory } from "./lineStory";


export type Contact = {
  name: string;
  avatar?: string;
  avatars?: Record<string, string>;
  pinned?: boolean;
  status?: string;   // 狀態消息（可不寫）
  history?: string;  // 舊訊息（可不寫，不寫就只出現在好友名單）
  story?: LineStory;
  members?: number; // 群組人數（含你自己）。有寫就一定當群組，人數就是這個數字
};

// ==================== 在這裡加好友與群組 ====================
export const CONTACTS: Contact[] = [
  { name: "村井優", avatar: "/avatar/2.jpg" },
  { name: "谷口愛季", avatar: "/avatar/1.jpg" },
  { name: "石森璃花", avatar: "/avatar/5.jpg" },
  { name: "的野美青", avatar: "/avatar/6.jpg" },
  { name: "小田倉麗奈", avatar: "/avatar/3.jpg" },
  { name: "遠藤理子", avatar: "/avatar/4.jpg" },
  { name: "向井純葉", avatar: "/avatar/7.jpg" },
  { name: "小島凪紗", avatar: "/avatar/8.jpg" },
  { name: "中嶋優月", avatar: "/avatar/9.jpg" },
  { name: "村山美羽", avatar: "/avatar/10.jpg" },
  {
    name: "三期生永久不滅☆",
    avatar: "/avatar/33333333333.jpg",
    members: 11,    
    avatars: {
      谷口愛季: "/avatar/1.jpg",
      村井優: "/avatar/2.jpg",
      小田倉麗奈: "/avatar/3.jpg",
      遠藤理子: "/avatar/4.jpg",
      石森璃花: "/avatar/5.jpg",
      的野美青: "/avatar/6.jpg",
      向井純葉: "/avatar/7.jpg",
      小島凪紗: "/avatar/8.jpg",
      中嶋優月: "/avatar/9.jpg",
      卡比巴拉: "/avatar/10.jpg",
    },
    history: `
      ## 2026-12-01
      12:00 村井優：嗨
      12:01 小島凪紗：嗨
    `,
  },
  // ↓ 下面是原本的範例，先保留
  {
    name: "對方",
    history: `
      ## 2026-10-25
      12:00 對方：你好
    `,
    story: {
      timing: {
        firstMessageDelay: 1000,
        readDelay: 800,
        replyDelay: 1200,
      },
      opening: [
        "你在嗎？",
        { type: "image", src: "/chat/1.png" },
        { type: "voice", src: "/chat/hello.mp3", seconds: 7 },
        "我有事想跟你說",
      ],
      rounds: [
        {
          mine: ["在啊", "怎麼了？"],
          incoming: ["我今天看到一個東西", "有點嚇到"],
        },
        {
          mine: ["看到什麼？"],
          readDelay: 5000, // 這一輪對方很晚才已讀
          replyDelay: 4000,
          incoming: ["見面再說吧", "晚點聯絡你"],
        },
      ],
    },
  },
];
// ============================================================

const MEDIA = /^\[(圖片|貼圖|語音)\s+(\S+?)(?:\s+(\d+))?\]$/;

function parse(c: Contact): Item[] {
  const out: Item[] = [];
  let day = "";
  let n = 0;
  for (const raw of (c.history ?? "").split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("//")) continue;
    const head = line.match(/^##\s*(\d{4}-\d{2}-\d{2})$/);
    if (head) {
      day = head[1];
      continue;
    }
    const m = line.match(/^(\d{4}-\d{2}-\d{2}\s+)?(\d{1,2}:\d{2})\s+(.*)$/);
    if (!m) continue;
    if (m[1]) day = m[1].trim();
    const time = `${day} ${m[2].padStart(5, "0")}`;
    const rest = m[3];

    let sender = c.name;
    let body = "";
    let kind: Item["kind"] = "text";
    let media = "";
    let meta: Record<string, string> = {};
    let outgoing = false;

    if (rest.startsWith("[系統]")) {
      kind = "system";
      body = rest.slice(4).trim();
    } else {
      const s = rest.match(/^(.+?)[：:]\s*(.*)$/);
      if (!s) continue;
      sender = s[1].trim();
      outgoing = sender === "我";
      const content = s[2].trim();
      const mm = content.match(MEDIA);
      if (mm) {
        media = mm[2];
        if (mm[1] === "語音") {
          kind = "audio";
          meta = { voice: "1", seconds: mm[3] ?? "5" };
        } else {
          kind = "image";
          if (mm[1] === "貼圖") meta = { sticker: "1" };
        }
      } else {
        body = content;
      }
    }

    if (c.pinned && n === 0) meta = { ...meta, pinned: "1" };
    out.push({
      id: `h-${c.name}-${n++}`,
      title: c.name,
      body,
      richText: "",
      meta,
      time,
      sender,
      avatar: outgoing ? "" : (c.avatars?.[sender] ?? c.avatar ?? ""),
      kind,
      media,
      hidden: false,
      unlock: "",
      password: "",
      folder: "",
      favorite: false,
      outgoing,
      read: true,
      likes: 0,
      comments: [],
    });
  }
  return out;
}

// 所有舊訊息（給聊天室、聊天列表、好友列表用）
export const HISTORY_ITEMS: Item[] = CONTACTS.flatMap(parse);

// 通知用的頭像：聊天室名稱 → 圖片
export const CONTACT_AVATARS: Record<string, string> = Object.fromEntries(
  CONTACTS.flatMap((c) => {
    const a = c.avatar ?? Object.values(c.avatars ?? {})[0];
    return a ? [[c.name, a] as [string, string]] : [];
  }),
);
// 群組人數（手動指定）：聊天室名稱 → 人數
export const GROUP_SIZES: Record<string, number> = Object.fromEntries(
  CONTACTS.flatMap((c) => (c.members ? [[c.name, c.members] as [string, number]] : [])),
);
// 好友名單用（包含沒有對話紀錄的人）
export const FRIENDS = CONTACTS.map((c) => ({
  name: c.name,
  avatar: c.avatar,
  status: c.status,
}));