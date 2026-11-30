import { useRef, useState, type ReactNode, type PointerEvent } from "react";
import {
  Search,
  Plus,
  Minus,
  ChevronLeft,
  Grip,
  CloudSun,
  Battery,
  Download,
  Upload,
} from "lucide-react";
import { motion } from "motion/react";
import { AppDock } from "../vendor/ios-web/Launcher";
import { category } from "../apps";
import type { Work } from "../schema";
import {
  homeEntries,
  packHome,
  moveHome,
  type HomeEntry,
  type DeviceLayout,
  type AppConfig,
  type Widget,
} from "./layout";
type Props = {
  work: Work;
  storeOpen?: boolean;
  closeStore?: () => void;
  layout: DeviceLayout;
  change: (fn: (l: DeviceLayout) => void) => void;
  importLayout: (v: unknown) => void;
  error: string;
  open: (id: string) => void;
  onFolder: (name: string) => void;
  search: () => void;
  icon: (app: AppConfig, small?: boolean) => ReactNode;
  time: string;
  battery?: number; // 目前電量（從 Phone.tsx 傳進來）
  charging?: boolean; // 是否充電中
  clearApp: (id: string) => void;
};
const widgetLabels = {
  calendar: "日曆",
  clock: "時鐘",
  weather: "天氣",
  notes: "備忘錄",
  battery: "電池",
};
const widgetApp = {
  calendar: "calendar",
  clock: "clock",
  weather: "weather",
  notes: "notes",
  battery: "settings",
};
// 日本「今天」的年月日（不受電腦時區影響，跟手機狀態列一致）
const tokyoToday = () => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(new Date());
  const get = (t: string) => Number(parts.find((x) => x.type === t)?.value);
  return { y: get("year"), m: get("month"), d: get("day") };
};

// 指針式時鐘（顏色跟著文字顏色走，深淺色背景都看得到）
function AnalogClock({ time, px }: { time: string; px: number }) {
  const [h, m] = time.split(":").map((n) => Number(n) || 0);
  const hourDeg = ((h % 12) + m / 60) * 30;
  const minDeg = m * 6;
  return (
    <svg
      viewBox="0 0 100 100"
      width={px}
      height={px}
      aria-hidden="true"
      style={{ display: "block" }}
    >
      <circle
        cx="50"
        cy="50"
        r="46"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
      />
      {Array.from({ length: 12 }, (_, i) => (
        <line
          key={i}
          x1="50"
          y1="9"
          x2="50"
          y2={i % 3 === 0 ? 18 : 14}
          stroke="currentColor"
          strokeWidth={i % 3 === 0 ? 3 : 2}
          opacity="0.8"
          transform={`rotate(${i * 30} 50 50)`}
        />
      ))}
      <line
        x1="50"
        y1="50"
        x2="50"
        y2="27"
        stroke="currentColor"
        strokeWidth="5"
        strokeLinecap="round"
        transform={`rotate(${hourDeg} 50 50)`}
      />
      <line
        x1="50"
        y1="50"
        x2="50"
        y2="14"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinecap="round"
        transform={`rotate(${minDeg} 50 50)`}
      />
      <circle cx="50" cy="50" r="4" fill="#ff9500" />
    </svg>
  );
}

function WidgetFace({
  widget,
  work,
  time,
  battery,
  charging,
}: {
  widget: Widget;
  work: Work;
  time: string;
  battery?: number;
  charging?: boolean;
}) {
  // 日本今天
  const t = tokyoToday();
  const todayKey = `${t.y}-${String(t.m).padStart(2, "0")}-${String(t.d).padStart(2, "0")}`;
  const date = new Date(Date.UTC(t.y, t.m - 1, t.d, 12));
  // 只列出「今天」的行程；小工具越大列越多
  const todayEvents = (work.data.calendar || []).filter((i) =>
    i.time.startsWith(todayKey),
  );
  const eventLimit = widget.size === "small" ? 1 : widget.size === "medium" ? 2 : 4;
  const level = battery ?? work.phone.battery;
  const weather = work.data.weather?.[0];
  return (
    <div className={"widget-face widget-" + widget.type}>
      {widget.type === "calendar" ? (
        <>
          <span className="widget-red">
            {new Intl.DateTimeFormat("ja-JP", {
              weekday: "long",
              timeZone: "Asia/Tokyo",
            }).format(date)}
          </span>
          <b className="widget-day">{date.getUTCDate()}</b>
          {todayEvents.length === 0 ? (
            <small className="widget-empty">今天沒有行程</small>
          ) : (
            todayEvents.slice(0, eventLimit).map((i) => (
              <small className="widget-ev" key={i.id}>
                {i.title}
              </small>
            ))
          )}
        </>
      ) : widget.type === "clock" ? (
        <>
          <AnalogClock
            time={time}
            px={widget.size === "large" ? 140 : widget.size === "medium" ? 84 : 76}
          />
          <small>{time}</small>
        </>
      ) : widget.type === "weather" ? (
        <>
          <small>{weather?.title || "尚未新增城市"}</small>
          <b>{weather?.meta.temperature || "—"}°</b>
          <CloudSun size={27} />
          <small>{weather?.meta.condition || "暫無天氣資訊"}</small>
        </>
      ) : widget.type === "notes" ? (
        <>
          <strong>備忘錄</strong>
          {(work.data.notes || [])
            .filter((i) => !i.hidden && !i.password)
            .slice(0, 3)
            .map((i) => (
              <small key={i.id}>{i.title}</small>
            ))}
          {!(work.data.notes || []).some((i) => !i.hidden && !i.password) && (
            <small>無備忘錄</small>
          )}
        </>
      ) : (
        <>
          <Battery size={44} />
          <b>{level}%</b>
          <small>{charging ? "充電中" : "電池"}</small>
        </>
      )}
    </div>
  );
}
export function HomeLauncher(p: Props) {
  const [editing, setEditing] = useState(false),
    [sheet, setSheet] = useState(p.storeOpen ? "library" : ""),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState("全部"),
    [selected, setSelected] = useState(""),
    [uninstall, setUninstall] = useState(false),
    [keep, setKeep] = useState(true),
    [page, setPage] = useState(0),
    [error, setError] = useState(""),
    [ghost, setGhost] = useState<{
      entry: HomeEntry;
      x: number;
      y: number;
    } | null>(null),
    [widgetType, setWidgetType] = useState<Widget["type"]>("calendar"),
    [size, setSize] = useState<Widget["size"]>("small");
  const root = useRef<HTMLDivElement>(null),
    pager = useRef<HTMLDivElement>(null),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
    edge = useRef<ReturnType<typeof setTimeout> | undefined>(undefined),
    drag = useRef<{
      entry: HomeEntry;
      x: number;
      y: number;
      started: number;
      active: boolean;
      target: string;
      hover: number;
      pointer: number;
    } | null>(null),
    suppress = useRef(false),
    swipe = useRef<{
      pointer: number;
      x: number;
      y: number;
      left: number;
      started: number;
      active: boolean;
    } | null>(null);
  const pages = packHome(homeEntries(p.layout), p.layout.positions),
    apps = p.layout.apps,
    active = apps.find((a) => a.id === selected);
  if (editing && pages.length < 20) pages.push([]);
  const beginSwipe = (e: PointerEvent<HTMLDivElement>) => {
    if (
      editing ||
      e.button !== 0 ||
      !(e.target as HTMLElement).closest(".home-pages")
    )
      return;
    const el = pager.current;
    if (!el) return;
    swipe.current = {
      pointer: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      left: el.scrollLeft,
      started: Date.now(),
      active: false,
    };
    el.setPointerCapture(e.pointerId);
  };
  const moveSwipe = (e: PointerEvent<HTMLDivElement>) => {
    const gesture = swipe.current,
      el = pager.current;
    if (!gesture || !el || gesture.pointer !== e.pointerId || editing) return;
    const dx = e.clientX - gesture.x,
      dy = e.clientY - gesture.y;
    if (!gesture.active) {
      if (Date.now() - gesture.started >= 450) return;
      if (Math.abs(dx) < 10 || Math.abs(dx) <= Math.abs(dy) * 1.2) return;
      gesture.active = true;
      clearTimeout(timer.current);
      drag.current = null;
      suppress.current = true;
      el.style.scrollSnapType = "none";
      el.style.scrollBehavior = "auto";
    }
    e.preventDefault();
    e.stopPropagation();
    const scale = el.getBoundingClientRect().width / el.clientWidth;
    el.scrollLeft = gesture.left - dx / scale;
  };
  const finishSwipe = (e: PointerEvent<HTMLDivElement>, cancelled = false) => {
    const gesture = swipe.current,
      el = pager.current;
    if (!gesture || gesture.pointer !== e.pointerId) return;
    swipe.current = null;
    if (!gesture.active || !el) return;
    clearTimeout(timer.current);
    e.stopPropagation();
    const dx = e.clientX - gesture.x;
    const origin = Math.round(gesture.left / el.clientWidth);
    const step =
      !cancelled && Math.abs(dx) > el.getBoundingClientRect().width * 0.14
        ? dx < 0
          ? 1
          : -1
        : 0;
    const next = Math.max(0, Math.min(pages.length - 1, origin + step));
    el.style.scrollSnapType = "";
    el.style.scrollBehavior = "";
    el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
    setPage(next);
  };
  const patch = (id: string, fn: (a: AppConfig) => void) =>
    p.change((l) => {
      const a = l.apps.find((a) => a.id === id);
      if (a) fn(a);
    });

  const start = (e: PointerEvent<HTMLButtonElement>, entry: HomeEntry) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    suppress.current = false;
    drag.current = {
      entry,
      x: e.clientX,
      y: e.clientY,
      started: Date.now(),
      active: false,
      target: "",
      hover: 0,
      pointer: e.pointerId,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    timer.current = setTimeout(() => {
      setEditing(true);
      suppress.current = true;
    }, 500);
  };
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const d = drag.current;
    if (!d) return;
    const distance = Math.hypot(e.clientX - d.x, e.clientY - d.y);
    if (distance > 7 && (editing || Date.now() - d.started > 450)) {
      d.active = true;
      suppress.current = true;
      clearTimeout(timer.current);
      setEditing(true);
      const r = root.current!.getBoundingClientRect(),
        scale = r.width / 393;
      setGhost({
        entry: d.entry,
        x: (e.clientX - r.left) / scale,
        y: (e.clientY - r.top) / scale,
      });
      const hit = document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest<HTMLElement>("[data-home-key],[data-drop-zone]");
      let target = hit?.dataset.homeKey || hit?.dataset.dropZone || "";
      if (target.startsWith("page:") && hit) {
        const box = hit.getBoundingClientRect();
        const x = Math.max(
            0,
            Math.min(
              3,
              Math.floor(
                (e.clientX - box.left - 16 * scale) / ((361 / 4) * scale),
              ),
            ),
          ),
          y = Math.max(
            0,
            Math.min(5, Math.floor((e.clientY - box.top) / (99 * scale))),
          );
        target = `cell:${target.slice(5)}:${x}:${y}`;
      }
      if (target !== d.target) {
        d.target = target;
        d.hover = Date.now();
      }
      const near =
        e.clientX < r.left + 22 ? -1 : e.clientX > r.right - 22 ? 1 : 0;
      if (near && !edge.current)
        edge.current = setTimeout(() => {
          const next = Math.max(0, Math.min(pages.length - 1, page + near));
          pager.current?.scrollTo({
            left: next * pager.current.clientWidth,
            behavior: "smooth",
          });
          setPage(next);
          if (drag.current) {
            drag.current.target = "";
            drag.current.hover = Date.now();
          }
          edge.current = undefined;
        }, 550);
      if (!near) {
        clearTimeout(edge.current);
        edge.current = undefined;
      }
    } else if (distance > 10) clearTimeout(timer.current);
  };
  const end = (e: PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    clearTimeout(timer.current);
    clearTimeout(edge.current);
    edge.current = undefined;
    const d = drag.current;
    drag.current = null;
    setGhost(null);
    if (!d?.active) return;
    const target = d.target;
    if (!target || target === d.entry.key) return;
    if (
      (target === "dock" || target.startsWith("dock:")) &&
      !apps.find((a) => a.id === d.entry.key)?.dock &&
      apps.filter((a) => a.dock && a.visible && a.installed).length >= 3
    ) {
      setError("Dock 最多只能放 3 個 App");
      return;
    }
    p.change((l) => {
      const a = l.apps.find((a) => a.id === d.entry.key);
      if (target.startsWith("cell:")) {
        const [, pg, cx, cy] = target.split(":").map(Number);
        const w = d.entry.widget
            ? d.entry.widget.size === "small"
              ? 2
              : 4
            : 1,
          h = d.entry.widget ? (d.entry.widget.size === "large" ? 4 : 2) : 1;
        if (pg > 19 || cx + w > 4 || cy + h > 6) return;
        const other =
          packHome(
            homeEntries(l).filter((e) => e.key !== d.entry.key),
            l.positions,
          )[pg] || [];
        if (
          other.some(
            (e) =>
              cx < e.x + e.w && cx + w > e.x && cy < e.y + e.h && cy + h > e.y,
          )
        )
          return;
        if (a) {
          a.dock = false;
          a.folder = "";
        }
        l.positions[d.entry.key] = { page: pg, x: cx, y: cy };
        return;
      }
      if (target === "dock" || target.startsWith("dock:")) {
        if (!a) return;
        const count = l.apps.filter(
          (x) => x.dock && x.visible && x.installed,
        ).length;
        if (!a.dock && count >= 3) {
          return;
        }
        delete l.positions[d.entry.key];
        a.dock = true;
        a.folder = "";
        a.visible = true;
        if (target.startsWith("dock:")) {
          const from = l.apps.findIndex((x) => x.id === a.id),
            to = l.apps.findIndex((x) => x.id === target.slice(5));
          if (from >= 0 && to >= 0 && from !== to) {
            const [moved] = l.apps.splice(from, 1);
            l.apps.splice(to, 0, moved);
          }
        }
        return;
      }
      if (a) {
        a.dock = false;
        a.folder = "";
      }
      if (target.startsWith("folder:") && a) {
        a.folder = target.slice(7);
        delete l.positions[a.id];
        return;
      }
      const other = l.apps.find((x) => x.id === target);
      if (a && other && Date.now() - d.hover > 650) {
        const folder = "資料夾";
        a.folder = folder;
        other.folder = folder;
        other.dock = false;
        delete l.positions[a.id];
        delete l.positions[other.id];
        return;
      }
      delete l.positions[d.entry.key];
      delete l.positions[target];
      moveHome(l, d.entry.key, target);
    });
  };
  const click = (entry: HomeEntry) => {
    if (suppress.current) {
      suppress.current = false;
      return;
    }
    if (editing) {
      if (entry.app) {
        setSelected(entry.app.id);
        setSheet("actions");
      } else if (entry.widget) {
        setSelected(entry.widget.id);
        setSheet("widget-actions");
      } else p.onFolder(entry.folder!);
      return;
    }
    if (entry.app?.id === "appstore" && p.storeOpen) {
      setSheet("library");
      return;
    }
    if (entry.app) p.open(entry.app.id);
    else if (entry.folder) p.onFolder(entry.folder);
    else if (entry.widget) p.open(widgetApp[entry.widget.type]);
  };
  const cell = (entry: HomeEntry, dock = false) => (
    <button
      key={entry.key}
      className={"launcher-cell " + (entry.widget ? "launcher-widget" : "")}
      data-home-key={dock ? "dock:" + entry.key : entry.key}
      data-app-id={entry.app?.id}
      aria-label={
        entry.app
          ? "開啟" + entry.app.name
          : entry.folder
            ? "開啟資料夾" + entry.folder
            : widgetLabels[entry.widget!.type] + "小工具"
      }
      onPointerDown={(e) => start(e, entry)}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={() => {
        clearTimeout(timer.current);
        drag.current = null;
        setGhost(null);
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        setEditing(true);
        if (entry.app) {
          setSelected(entry.app.id);
          setSheet("actions");
        }
      }}
      onClick={() => click(entry)}
    >
      {entry.app ? (
        p.icon({ ...entry.app, ...(dock ? { name: "" } : {}) })
      ) : entry.widget ? (
        <WidgetFace
          widget={entry.widget}
          work={p.work}
          time={p.time}
          battery={p.battery}
          charging={p.charging}
        />
      ) : (
        <span className="app-icon-wrap">
          <span className="folder-icon">
            {apps
              .filter((a) => a.installed && a.folder === entry.folder)
              .slice(0, 9)
              .map((a) => p.icon(a, true))}
          </span>
          <span className="app-name">{entry.folder}</span>
        </span>
      )}
      {editing && (
        <span className="launcher-remove">
          <Minus size={12} />
        </span>
      )}
    </button>
  );
  const addWidget = () => {
    if (p.layout.widgets.length >= 24) {
      setError("最多新增 24 個小工具");
      return;
    }
    p.change((l) => {
      const widget = {
        id: "widget-" + crypto.randomUUID(),
        type: widgetType,
        size,
      };
      l.widgets.push(widget);
      l.order = [
        widget.id,
        ...homeEntries(l)
          .map((e) => e.key)
          .filter((k) => k !== widget.id),
      ];
      const app = l.apps.find((a) => a.id === widgetApp[widgetType]);
      if (app) {
        app.installed = true;
        app.visible = true;
      }
    });
    setSheet("");
    setEditing(true);
  };
  const download = () => {
    const blob = new Blob([JSON.stringify(p.layout, null, 2)], {
        type: "application/json",
      }),
      url = URL.createObjectURL(blob),
      a = document.createElement("a");
    a.href = url;
    a.download = "phone-layout.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <motion.div
      ref={root}
      className={
        "home-screen interactive-home " + (editing ? "home-editing" : "")
      }
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      onPointerDownCapture={beginSwipe}
      onPointerMoveCapture={moveSwipe}
      onPointerUpCapture={(e) => finishSwipe(e)}
      onPointerCancelCapture={(e) => finishSwipe(e, true)}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest("button,input,select,label"))
          return;
        timer.current = setTimeout(() => setEditing(true), 600);
      }}
      onPointerUp={() => clearTimeout(timer.current)}
      onPointerMove={(e) => {
        if (Math.abs(e.movementX) + Math.abs(e.movementY) > 8)
          clearTimeout(timer.current);
      }}
    >
<div className="launcher-toolbar">
        {editing ? (
          <>
            <button aria-label="加入小工具" onClick={() => setSheet("widgets")}>
              <Plus size={18} />
              小工具
            </button>
            <button onClick={() => setSheet("layout")}>版面配置</button>
            <button onClick={() => setEditing(false)}>完成</button>
          </>
        ) : null}
      </div>
      <div
        className="home-pages"
        ref={pager}
        onScroll={(e) =>
          setPage(
            Math.round(
              e.currentTarget.scrollLeft / e.currentTarget.clientWidth,
            ),
          )
        }
      >
        {pages.map((cells, n) => (
          <div
            className="home-app-grid"
            data-drop-zone={"page:" + n}
            role="group"
            aria-label={"桌面第" + (n + 1) + "頁"}
            key={n}
          >
            {cells.map(({ entry, x, y, w, h }) => (
              <div
                className="launcher-slot"
                key={entry.key}
                style={{
                  gridColumn: `${x + 1} / span ${w}`,
                  gridRow: `${y + 1} / span ${h}`,
                }}
              >
                {cell(entry)}
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="launcher-bottom-tools">
        {pages.length > 1 && (
          <div className="home-page-dots">
            {pages.map((_, i) => (
              <button
                key={i}
                aria-label={"前往桌面第" + (i + 1) + "頁"}
                aria-current={page === i ? "page" : undefined}
                onClick={() =>
                  pager.current?.scrollTo({
                    left: i * pager.current.clientWidth,
                    behavior: "smooth",
                  })
                }
              />
            ))}
          </div>
        )}
        <button className="home-search" onClick={p.search}>
          <Search size={12} />
          搜尋
        </button>
      </div>
      <div data-drop-zone="dock">
        <AppDock>
          {apps
            .filter((a) => a.installed && a.visible && a.dock)
            .map((a) => cell({ key: a.id, kind: "app", app: a }, true))}
        </AppDock>
      </div>
      {ghost && (
        <div className="launcher-ghost" style={{ left: ghost.x, top: ghost.y }}>
          {ghost.entry.app ? p.icon(ghost.entry.app) : <Grip size={45} />}
        </div>
      )}
      {(error || p.error) && (
        <button className="launcher-toast" onClick={() => setError("")}>
          {error || p.error}
        </button>
      )}
      {sheet && (
        <div
          className={"launcher-sheet " + (p.storeOpen ? "storefront" : "")}
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
        >
          <header>
            <button
              onClick={() => {
                if (p.storeOpen) p.closeStore?.();
                setSheet("");
                setSelected("");
                setUninstall(false);
              }}
              aria-label="關閉 App 管理"
            >
              <ChevronLeft />
              桌面
            </button>
            <strong>
              {sheet === "library"
                ? "App Store"
                : sheet === "widgets"
                  ? "小工具"
                  : sheet === "layout"
                    ? "儲存版面配置"
                    : active?.name || "小工具"}
            </strong>
          </header>
          <div className="launcher-sheet-scroll">
            {sheet === "library" ? (
              <>
                <div className="storefront-title">
                  <h1>搜尋</h1>
                  <span>App Store</span>
                </div>
                <label className="launcher-search">
                  <Search size={18} />
                  <input
                    placeholder="搜尋全部 App"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </label>
                <nav className="library-filters">
                  {[
                    "全部",
                    "系統",
                    "通訊",
                    "社群",
                    "影音",
                    "生活",
                    "工具",
                    "已安裝",
                  ].map((label) => (
                    <button
                      key={label}
                      aria-pressed={filter === label}
                      onClick={() => setFilter(label)}
                    >
                      {label}
                    </button>
                  ))}
                </nav>
                <p className="library-count">
                  已安裝 {apps.filter((a) => a.installed).length} / 全部
                  {apps.length} 個 App
                </p>
                {apps
                  .filter(
                    (a) =>
                      (a.name + a.id)
                        .toLowerCase()
                        .includes(query.toLowerCase()) &&
                      (filter === "全部" ||
                        (filter === "已安裝" && a.installed) ||
                        category(a.id) === filter),
                  )
                  .map((a) => (
                    <div className="runtime-library-row" key={a.id}>
                      {p.icon({ ...a, name: "" })}
                      <button
                        className="library-app-title"
                        onClick={() => {
                          setSelected(a.id);
                          setSheet("actions");
                        }}
                      >
                        <strong>{a.name}</strong>
                        <small>
                          {category(a.id)} ·{" "}
                          {a.installed
                            ? a.visible
                              ? "已在桌面"
                              : "僅 App 資料庫"
                            : "未安裝"}
                        </small>
                      </button>
                      <button
                        className="library-get"
                        onClick={() => {
                          if (a.id === "appstore") {
                            setSheet("library");
                            return;
                          }
                          if (a.installed && a.visible) {
                            setSheet("");
                            p.open(a.id);
                          } else
                            patch(a.id, (x) => {
                              x.installed = true;
                              x.visible = true;
                              x.folder = "";
                              x.dock = false;
                            });
                        }}
                      >
                        {a.installed
                          ? a.visible
                            ? "開啟"
                            : "加入桌面"
                          : "取得"}
                      </button>
                    </div>
                  ))}
              </>
            ) : sheet === "widgets" ? (
              <>
                <div className="widget-types">
                  {Object.entries(widgetLabels).map(([id, label]) => (
                    <button
                      key={id}
                      aria-pressed={widgetType === id}
                      onClick={() => setWidgetType(id as Widget["type"])}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className={"widget-preview widget-preview-" + size}>
                  <WidgetFace
                    widget={{ id: "preview", type: widgetType, size }}
                    work={p.work}
                    time={p.time}
                    battery={p.battery}
                    charging={p.charging}
                  />
                </div>
                <div className="widget-types">
                  {(["small", "medium", "large"] as const).map((s, i) => (
                    <button
                      key={s}
                      aria-pressed={size === s}
                      onClick={() => setSize(s)}
                    >
                      {["小", "中", "大"][i]}
                    </button>
                  ))}
                </div>
                <button className="launcher-primary" onClick={addWidget}>
                  加入{widgetLabels[widgetType]}小工具
                </button>
              </>
            ) : sheet === "layout" ? (
              <>
                <p>版面配置、安裝狀態與小工具會自動儲存於此瀏覽器中。</p>
                <button className="launcher-action" onClick={download}>
                  <Download />
                  匯出版面配置 JSON
                </button>
                <label className="launcher-action">
                  <Upload />
                  匯入版面配置 JSON
                  <input
                    aria-label="匯入桌面版面配置"
                    type="file"
                    accept=".json"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      try {
                        if (f.size > 4 * 1024 * 1024)
                          throw Error("版面配置檔案過大");
                        p.importLayout(JSON.parse(await f.text()));
                        setSheet("");
                      } catch (err) {
                        setError(String(err));
                      }
                    }}
                  />
                </label>
                <p>不改寫作者故事，不清除玩家劇情存檔。</p>
              </>
            ) : sheet === "widget-actions" ? (
              <>
                <div className="widget-types">
                  {(["small", "medium", "large"] as const).map((size, n) => (
                    <button
                      key={size}
                      aria-pressed={
                        p.layout.widgets.find((w) => w.id === selected)
                          ?.size === size
                      }
                      onClick={() =>
                        p.change((l) => {
                          const w = l.widgets.find((w) => w.id === selected);
                          if (w) {
                            w.size = size;
                            delete l.positions[selected];
                          }
                        })
                      }
                    >
                      {["小", "中", "大"][n]}
                    </button>
                  ))}
                </div>
                <button
                  className="launcher-action danger"
                  onClick={() => {
                    p.change((l) => {
                      l.widgets = l.widgets.filter((w) => w.id !== selected);
                      delete l.positions[selected];
                      l.order = l.order.filter((id) => id !== selected);
                    });
                    setSheet("");
                  }}
                >
                  移除小工具
                </button>
              </>
            ) : active ? (
              <>
                {!uninstall ? (
                  <>
                    <label className="launcher-field">
                      App 名稱
                      <input
                        aria-label="App 名稱"
                        maxLength={100}
                        value={active.name}
                        onChange={(e) =>
                          patch(active.id, (a) => {
                            a.name = e.target.value;
                          })
                        }
                      />
                    </label>
                    <label className="launcher-field">
                      資料夾
                      <input
                        aria-label="資料夾名稱"
                        maxLength={80}
                        placeholder="留空以移出資料夾"
                        value={active.folder}
                        onChange={(e) =>
                          patch(active.id, (a) => {
                            a.folder = e.target.value;
                            a.dock = false;
                          })
                        }
                      />
                    </label>
                    <label className="launcher-field">
                      自訂圖示文字
                      <input
                        aria-label="自訂圖示文字"
                        maxLength={2}
                        value={active.icon.length < 3 ? active.icon : ""}
                        onChange={(e) =>
                          patch(active.id, (a) => {
                            a.icon = e.target.value;
                          })
                        }
                      />
                    </label>
                    <label className="launcher-action">
                      上傳圖示
                      <input
                        aria-label="上傳 App 圖示"
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          try {
                            if (
                              file.size > 2 * 1024 * 1024 ||
                              !/^image\/(png|jpeg|webp|gif)$/.test(file.type)
                            )
                              throw Error("請選擇 2MB 以內的圖片");
                            const url = URL.createObjectURL(file);
                            try {
                              const image = new Image();
                              image.src = url;
                              await image.decode();
                              const canvas = document.createElement("canvas");
                              canvas.width = 128;
                              canvas.height = 128;
                              const context = canvas.getContext("2d")!;
                              const side = Math.min(
                                image.naturalWidth,
                                image.naturalHeight,
                              );
                              context.drawImage(
                                image,
                                (image.naturalWidth - side) / 2,
                                (image.naturalHeight - side) / 2,
                                side,
                                side,
                                0,
                                0,
                                128,
                                128,
                              );
                              const data = canvas.toDataURL("image/png");
                              patch(active.id, (a) => {
                                a.icon = data;
                              });
                            } finally {
                              URL.revokeObjectURL(url);
                            }
                          } catch (err) {
                            setError(String(err));
                          }
                        }}
                      />
                    </label>
                    <button
                      className="launcher-action"
                      onClick={() => {
                        if (
                          !active.dock &&
                          apps.filter((a) => a.installed && a.visible && a.dock)
                            .length >= 3
                        ) {
                          setError("Dock 最多只能放 3 個 App");
                          return;
                        }
                        patch(active.id, (a) => {
                          a.installed = true;
                          a.visible = true;
                          a.dock = !a.dock;
                          a.folder = "";
                        });
                        setSheet("");
                      }}
                    >
                      {active.dock ? "移出 Dock" : "放入 Dock"}
                    </button>
                    <button
                      className="launcher-action"
                      onClick={() => {
                        patch(active.id, (a) => {
                          if (a.id === "appstore") return;
                          a.visible = false;
                        });
                        setSheet("");
                      }}
                    >
                      從桌面移除
                    </button>
                    <button
                      className="launcher-action danger"
                      disabled={active.id === "appstore"}
                      onClick={() => {
                        setUninstall(true);
                        setKeep(true);
                      }}
                    >
                      解除安裝 App
                    </button>
                  </>
                ) : (
                  <div role="dialog" aria-label="確認解除安裝 App">
                    <h2>要解除安裝 {active.name} 嗎？</h2>
                    <label className="launcher-checkbox">
                      <input
                        type="checkbox"
                        checked={keep}
                        onChange={(e) => setKeep(e.target.checked)}
                      />
                      保留此 App 的本機資料
                    </label>
                    <p>取消勾選將會移除本機資料，原始故事腳本不受影響。</p>
                    <button
                      className="launcher-primary danger"
                      onClick={() => {
                        p.change((l) => {
                          const a = l.apps.find((a) => a.id === active.id)!;
                          a.installed = false;
                          a.visible = false;
                          a.dock = false;
                          if (!keep && !l.cleared.includes(a.id))
                            l.cleared.push(a.id);
                        });
                        if (!keep) p.clearApp(active.id);
                        setUninstall(false);
                        setSheet("");
                      }}
                    >
                      確認解除安裝
                    </button>
                    <button
                      className="launcher-action"
                      onClick={() => setUninstall(false)}
                    >
                      取消
                    </button>
                  </div>
                )}
              </>
            ) : null}
          </div>
        </div>
      )}
    </motion.div>
  );
}
