import type { Item } from "./schema";

/* ======================================================================
   電話資料：以後電話的聯絡人、通話紀錄、語音信箱都只改這裡
   寫法：
   ## 聯絡人      名字 | 號碼 | 頭像路徑(可空) | 接聽=幾秒(可省略)
                  下面「縮排」的每一行，是通話台詞（一行一句）
   ## 通話紀錄    時間 | 未接/撥出/來電 | 名字 | 號碼(可省略，會自動找聯絡人)
   ## 語音信箱    時間 | 名字 | 時長
                  下面「縮排」的每一行，是文字稿
   台詞規則：「我：」開頭＝手機主人說的；（停5秒）＝停頓；（以下放慢）＝之後放慢
   以 // 開頭的行是註解，不會顯示
   ====================================================================== */
const RAW = `
## 聯絡人
村井優 | 090-0818-6012 | /phone/yu.jpg

測試A（秒接） | 0911111111 | | 接聽=1
  喂？
  聽得到嗎？
  （停2秒）
  我：聽得到。
  （以下放慢）
  那就好，我只是想確認一下。

測試B（響很久、沒人說話） | 0922222222 | | 接聽=5

## 通話紀錄
2026-11-22 21:30 | 未接 | 村井優

## 語音信箱
2026-11-22 20:30 | 村井優 | 0:18
  我是優。
  你有空的時候回我電話。
`;

const mk = (o: Record<string, unknown>) =>
  ({
    body: "",
    avatar: "",
    media: "",
    kind: "call",
    folder: "",
    meta: {},
    likes: 0,
    comments: [],
    read: true,
    favorite: false,
    hidden: false,
    ...o,
  }) as unknown as Item;

type Entry = { sec: string; cells: string[]; body: string[] };

const ANSWER = /^接聽\s*=\s*(\d+(?:\.\d+)?)$/;

function parse(src: string): Item[] {
  const entries: Entry[] = [];
  let sec = "";
  for (const raw of src.split("\n")) {
    const t = raw.trim();
    if (!t || t.startsWith("//")) continue;
    if (t.startsWith("##")) {
      sec = t.replace(/^#+/, "").trim();
      continue;
    }
    const last = entries[entries.length - 1];
    if (/^\s/.test(raw) && last && last.sec === sec) {
      last.body.push(t); // 縮排的行 = 上一筆的台詞／文字稿
      continue;
    }
    entries.push({ sec, cells: t.split("|").map((s) => s.trim()), body: [] });
  }

  const contacts = entries.filter((e) => e.sec === "聯絡人");
  const numberOf = (name: string) =>
    contacts.find((c) => c.cells[0] === name)?.cells[1] ?? "";

  const out: Item[] = [];
  entries.forEach((e, n) => {
    const [a = "", b = "", c = "", d = ""] = e.cells;
    if (e.sec === "聯絡人") {
      const answer = e.cells.map((x) => ANSWER.exec(x)?.[1]).find(Boolean);
      out.push(
        mk({
          id: `pc-contact-${n}`,
          title: a,
          sender: a,
          folder: "聯絡人",
          avatar: ANSWER.test(c) ? "" : c,
          time: "2026-11-23 00:00",
          body: e.body.join("\n"),
          meta: { number: b, ...(answer ? { answer } : {}) },
        }),
      );
    } else if (e.sec === "通話紀錄") {
      // 時間 | 狀態 | 名字 | 號碼
      out.push(
        mk({
          id: `pc-call-${n}`,
          title: c,
          sender: c,
          time: a,
          read: b !== "未接",
          meta: { number: d || numberOf(c), status: b },
        }),
      );
    } else if (e.sec === "語音信箱") {
      // 時間 | 名字 | 時長
      out.push(
        mk({
          id: `pc-vm-${n}`,
          title: b,
          sender: b,
          folder: "語音信箱",
          time: a,
          body: e.body.join("\n"),
          meta: { duration: c },
        }),
      );
    }
  });
  return out;
}

export const PHONE_ITEMS: Item[] = parse(RAW);