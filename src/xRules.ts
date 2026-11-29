/* ====================================================
   X（MymyX）的自動留言、搜尋資料

   【自動留言怎麼寫】在下面 RAW 裡：
   1. 先用 @ 定義留言的人（要放在用到他之前）
        @名字 帳號 頭像路徑(可省略)
   2. 用 # 開頭寫關鍵字，用逗號分隔；貼文含任一個詞就觸發
        # 咖啡,coffee
   3. 底下每一行是一則留言，格式「名字: 內容」，會照順序出現
   4. # * 是「沒有任何關鍵字符合」時的通用留言
   5. 開頭是 // 的行是註解，會被忽略
   ==================================================== */

export const MAX_RULES = 3; // 一則貼文最多觸發幾組規則
export const PER_RULE = 2; // 每組規則最多留幾則（照順序，從上面數）；0 = 全部
export const REPLY_DELAY = 1500; // 每則留言間隔（毫秒）
export const HIGHLIGHT_WORDS = false; // true = 留言裡的關鍵字變成可點的連結

export const X_ME = "/avatar/ig.jpg"; // 自己的頭像（放 public/ 底下）

// 搜尋頁「最近」的帳號和關鍵字
export const X_RECENT_USERS = [
  { name: "でんでん", handle: "1636fafa", lock: true },
  { name: "サクラミ…", handle: "sakura__", lock: false },
  { name: "サクコ…", handle: "sakukoio", lock: false },
  { name: "ぽーた", handle: "t46_sakura", lock: false },
];
export const X_RECENT_TERMS = [
  "ヌオー壁紙",
  "壁紙",
  "村井優 山下瞳月",
  "村井優不仲",
  "兔貓不仲",
];

const RAW = `
@小圓 yuan_0
@阿倫 alun88
@夜貓子 nightcat
@Mia mia_daily
@路過的人 passerby

# 咖啡,coffee
阿倫: 我只喝美式，你有試過手沖嗎？
小圓: 巷口新開了一間貓咖啡，聽說店貓超黏人
夜貓子: 咖啡喝多了晚上會睡不著欸

# 手沖
Mia: 手沖我推薦淺焙，花香很明顯
路過的人: 我家有磨豆機，但一直沒拿出來用
小圓: 下雨天手沖特別有氣氛

# 貓,貓咪
夜貓子: 你家貓會不會在你喝咖啡時跳上桌？
阿倫: 我家貓最近只吃罐罐，其他都不理我
Mia: 牠半夜跑酷害我睡不著

# 睡不著,失眠
小圓: 睡不著的話我都半夜煮宵夜
路過的人: 數羊沒有用，要不要試試聽雨聲？
阿倫: 失眠的夜晚最適合發廢文

# 宵夜,夜宵
Mia: 宵夜我選泡麵加蛋
夜貓子: 半夜吃火鍋才是王道
小圓: 吃完宵夜明天又要後悔了

# 下雨,雨天
阿倫: 下雨天最適合窩在家喝咖啡
路過的人: 我今天沒帶傘，整個人濕透
Mia: 雨聲配貓呼嚕聲，完美

# 火鍋
小圓: 火鍋一定要有芝麻醬
夜貓子: 冬天來一鍋，什麼煩惱都沒了
阿倫: 吃完火鍋還想喝杯咖啡

# *
路過的人: ⋯⋯？
Mia: 我好像沒看懂 XD
阿倫: 這個話題沒什麼人在聊欸
小圓: +1
`;

/* ===== 以下是解析程式，不用改 ===== */
export type XReply = { name: string; handle: string; avatar: string; text: string };
export type XRule = { keywords: string[]; replies: XReply[] };

const users: Record<string, { handle: string; avatar: string }> = {};
export const X_RULES: XRule[] = [];
let fallback: XReply[] = [];
let cur: XReply[] | null = null;

for (const raw of RAW.split("\n")) {
  const line = raw.trim();
  if (!line || line.startsWith("//")) continue;
  if (line.startsWith("@")) {
    const [name, handle, avatar] = line.slice(1).trim().split(/\s+/);
    if (name) users[name] = { handle: handle || name, avatar: avatar || "" };
    continue;
  }
  if (line.startsWith("#")) {
    const kws = line
      .slice(1)
      .split(/[,，]/)
      .map((s) => s.trim())
      .filter(Boolean);
    cur = [];
    if (kws.length === 1 && kws[0] === "*") fallback = cur;
    else X_RULES.push({ keywords: kws, replies: cur });
    continue;
  }
  const m = line.match(/^(.+?)\s*[:：]\s*(.+)$/);
  if (m && cur) {
    const u = users[m[1]];
    cur.push({
      name: m[1],
      handle: u?.handle ?? m[1],
      avatar: u?.avatar ?? "",
      text: m[2],
    });
  }
}

export const X_FALLBACK: XReply[] = fallback;
export const ALL_KEYWORDS = X_RULES.flatMap((r) => r.keywords);