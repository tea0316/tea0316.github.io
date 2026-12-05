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
石森璃花 | 090-0113-3110
遠藤理子 | 090-0109-9010
小田倉麗奈 | 090-0725-5270
小島凪紗 | 090-0707-7070
谷口愛季 | 090-0412-2140
中嶋優月 | 090-0217-7120
的野美青 | 090-1108-8011 | 接聽=10
  欸？
  瞳月？
  有什麼事嗎？
  （停1.5秒）
  我：明天排練結束後
  我：要不要一起去吃一蘭？
  （停1秒）
  一蘭？
  欸————
  好啊！
  （停1.5秒）
  不過……
  （停1秒）
  妳是不是已經想好要點什麼了？
  （停1秒）
  我：……還沒
  真的嗎？
  怎麼覺得妳已經想好了（笑）
  （停1秒）
  我：美青才是吧
  欸？
  我？
  我可是很隨便的喔！
  （停3秒）
  我：……所以美青要加幾球麵？
  （停1秒）
  噗（笑）
  妳果然已經想好了嘛！
  （停1秒）
  我：吵死了
  哈哈哈哈！
  好啦好啦
  （停1.5秒）
  我：……那明天排練結束後見
  嗯！明天見～
  啊，對了！
  （停1秒）
  我：……又怎麼了？
  明天記得留點肚子喔！
  我：…………
  （停1秒）
向井純葉 | 090-0509-9050
村井優 | 090-0818-8180 | 接聽=3
  瞳月？
  怎麼突然打電話給我？
  （停1.5秒）
  我：……是我
  （停1秒）
  我知道呀（笑）
  怎麼了？
  我：妳現在在家嗎？
  在呀！
  剛洗完澡，正準備躺下來呢
  （停2秒）
  瞳月呢？
  瞳月也回到家了嗎？
  （停1秒）
  我：嗯
  那就好！
  瞳月也要早點休息喔
  （停1.5秒）
  我：……妳也是
  （短暫的沉默）
  （停2秒）
  嗯？
  還不掛電話嗎？
  （停1秒）
  我：……妳先掛
  為什麼？
  （停1.5秒）
  我：沒有為什麼
  （以下放慢）
  好吧
  那我數321喔！
  （停1秒）
  我：……嗯。
  （停1.5秒）
  3
  2
  1
  （兩人都沒有掛電話）
  （停4秒）
  噗……
  （停1秒）
  我：……笑什麼
  沒什麼（笑）
  （停1.5秒）
  我：……笨蛋。
  （停3秒）
  我：優
  （停1.5秒）
  嗯？
  （停2秒）
  我：妳送我的那個炸雞君娃娃……
  （停2秒）
  我：……它好像有點寂寞
  （停2秒）
  欸？炸雞君嗎？
  （停1秒）
  炸雞君是想優了嗎？
  那要不要帶它來優家裡玩？
  （停2.5秒）
  我：……可以嗎？
  （停1秒）
  當然可以！
  （停2秒）
  我：……那我帶它過去找妳
  好呀！我等妳～
  （停2秒）
  我：……是炸雞君
  （停1秒）
  我：不要睡著了
  我：先掛了
村山美羽 | 090-0215-5120
馬內甲桑A | 090-4101-0202
馬內甲桑B | 090-6206-2024
媽媽 | 090-0122-5002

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
const AUDIO = /^音檔\s*=\s*(.+)$/;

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
      const audio = e.cells.map((x) => AUDIO.exec(x)?.[1]).find(Boolean);
      out.push(
        mk({
          id: `pc-contact-${n}`,
          title: a,
          sender: a,
          folder: "聯絡人",
          avatar: ANSWER.test(c) || AUDIO.test(c) ? "" : c,
          time: "2026-11-23 00:00",
          body: e.body.join("\n"),
          meta: { number: b, ...(answer ? { answer } : {}), ...(audio ? { audio } : {}) },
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