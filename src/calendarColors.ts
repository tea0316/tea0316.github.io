// 日曆行程顏色設定
// 規則：每個行程的「標題 + 地點」只要包含某分類的關鍵字，就用那個分類的顏色。
// 由上往下比對，先符合的先用。都沒符合就用 DEFAULT_COLOR。
// 單一行程想特別指定顏色：在 calendar.json 該筆的 meta 加 "color": "#FF0000"（優先權最高）

export const DEFAULT_COLOR = "#eb4d4b"; // 其他（見面會、簽名會等）

export const CALENDAR_CATEGORIES = [
  {
    name: "生日",
    color: "#9F5DB4", // 紫
    words: ["生日"],
  },
  {
    name: "雜誌廣播",
     color: "#34C759", // 綠
    words: [
      "「anan」",
      "SWITCH",
      "TV LIFE",
      "ラジオ",
      "TBS",
      "WEB",
      "ダ・ヴィンチ",
      "生配信",
      "YouTube",
      "櫻坂ch",
    ],
  },
  {
    name: "巡演、音樂節、工作",
    color: "#2F80ED", // 藍
    words: [
      "TOUR",
      "LIVE",
      "ライブ",
      "コンサート",
      "FES",
      "FESTIVAL",
      "JAPAN JAM",
      "COUNTDOWN",
      "紅白",
      "AWARD",
      "EXPO",
      "GIGANTIC",
      "Clockenflap",
      "ANNIVERSARY",
      "ROCK",
      "学園祭",
      "TGC",
    ],
  },
];

type CalItem = { title: string; meta?: Record<string, string> };

export function calendarColor(item: CalItem): string {
  const m = item.meta || {};
  if (m.color) return m.color;
  const text = `${item.title} ${m.location || ""}`.toLowerCase();
  for (const c of CALENDAR_CATEGORIES) {
    if (c.words.some((w) => text.includes(w.toLowerCase()))) return c.color;
  }
  return DEFAULT_COLOR;
}