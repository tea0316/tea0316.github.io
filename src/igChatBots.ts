/* ===== 聊天室自動回覆規則 =====
   key 要跟私訊列表上顯示的帳號（item.sender）完全一樣
   rules：依序比對，輸入的文字「包含」任一關鍵字就回覆 reply，先符合的優先
   fallback：沒有任何關鍵字符合時，固定回覆這句 */
// Instagram 私訊：每個聊天對象的自動回覆設定
// 新增對象時，照下面格式複製一組，鍵（冒號前）要和貼文資料的 sender 一模一樣

export type ChatRule = { keywords: string[]; reply: string };
export type ChatBot = { rules: ChatRule[]; fallback: string };

export const CHAT_BOTS: Record<string, ChatBot> = {
  村井優: {
    rules: [
      { keywords: ["你好", "嗨"], reply: "A：你好呀" },
      { keywords: ["吃飯", "晚餐"], reply: "A：我還沒吃" },
    ],
    fallback: "1",
  },
  石森璃花: {
    rules: [
      { keywords: ["在嗎"], reply: "B：在" },
      { keywords: ["晚安"], reply: "B：晚安，好夢" },
      { keywords: ["照片", "圖"], reply: "[image]/ig/rika.jpg" },
      { keywords: ["愛你", "港區"], reply: "[audio]/ig/rika.mp3" },
    ],
    fallback: "來看看我的 IG：https://www.instagram.com/rika.ishimori.official/",
  },
  // 之後新增 C、D 就照這個格式再加一組：
  // 對象C的名字: { rules: [{ keywords: ["..."], reply: "..." }], fallback: "3" },
};

// 沒有設定規則的聊天對象（避免空白）
export const DEFAULT_BOT: ChatBot = { rules: [], fallback: "🌸" };