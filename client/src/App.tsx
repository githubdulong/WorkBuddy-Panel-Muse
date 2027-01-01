import { Component, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import {
  ChartColumn,
  ChartPie,
  Cpu,
  Gauge,
  ListChecks,
  Network,
  Moon,
  Plug,
  Radar,
  ScrollText,
  Settings,
  ShieldCheck,
  TrendingUp,
  Users,
  type LucideIcon,
} from "lucide-react";
import { api } from "./api";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any;

const LS_BASE = "wb_panel_base";
const LS_KEY = "wb_panel_key";
const LS_THEME_MODE = "wb_theme_mode";
const LS_LANG = "wb_lang";

/* ── 语言：中 / EN ─────────────────────────────────────── */
type Lang = "zh" | "en";
let LANG: Lang = "zh";
const t = (zh: string, en: string): string => (LANG === "zh" ? zh : en);

/* ── 明暗模式（无主题色，强调色固定系统蓝） ─────────────── */
type ThemeMode = "auto" | "light" | "dark";

/* iOS 系统扁平风：骨架黑白灰（浅 #F2F2F7+白卡 / 深纯黑+#1C1C1E），
   强调色固定 iOS 系统蓝，只作链接/主按钮/波浪点缀。 */
function buildTheme(dark: boolean): { vars: CSSProperties; accent: string; bg: string } {
  const accent = dark ? "#0a84ff" : "#007aff";
  const vars: Record<string, string> = dark
    ? {
        "--bg": "#000000",
        "--surface": "#1c1c1e",
        "--fill": "rgba(120, 120, 128, 0.24)",
        "--fill-strong": "rgba(120, 120, 128, 0.36)",
        "--selected": "rgba(120, 120, 128, 0.32)",
        "--thumb": "#636366",
        "--text": "#ffffff",
        "--dim": "rgba(235, 235, 245, 0.6)",
        "--border": "rgba(84, 84, 88, 0.4)",
        "--divider": "rgba(84, 84, 88, 0.4)",
        "--accent": accent,
        "--accent-soft": "rgba(10, 132, 255, 0.18)",
        "--on-accent": "#ffffff",
        "--track": "rgba(120, 120, 128, 0.32)",
        "--overlay": "rgba(0, 0, 0, 0.32)",
        "--ok": "#30d158",
        "--warn": "#ff9f0a",
        "--bad": "#ff453a",
        colorScheme: "dark",
      }
    : {
        "--bg": "#f2f2f7",
        "--surface": "#ffffff",
        "--fill": "rgba(120, 120, 128, 0.12)",
        "--fill-strong": "rgba(120, 120, 128, 0.2)",
        "--selected": "rgba(120, 120, 128, 0.16)",
        "--thumb": "#ffffff",
        "--text": "#000000",
        "--dim": "rgba(60, 60, 67, 0.6)",
        "--border": "rgba(60, 60, 67, 0.12)",
        "--divider": "rgba(60, 60, 67, 0.12)",
        "--accent": accent,
        "--accent-soft": "rgba(0, 122, 255, 0.12)",
        "--on-accent": "#ffffff",
        "--track": "rgba(120, 120, 128, 0.16)",
        "--overlay": "rgba(0, 0, 0, 0.16)",
        "--ok": "#34c759",
        "--warn": "#ff9500",
        "--bad": "#ff3b30",
        colorScheme: "light",
      };
  return { vars: vars as CSSProperties, accent, bg: vars["--bg"]! };
}

/* 侧边栏扁平图标：Lucide 线条图标 + iOS 式彩色圆角底砖 */
const SECTIONS: { id: string; labelZh: string; labelEn: string; groupZh: string; groupEn: string; icon: LucideIcon; color: string }[] = [
  { id: "accounts", labelZh: "账号池", labelEn: "Accounts", groupZh: "概览与资源", groupEn: "Overview & Resources", icon: Users, color: "#007aff" },
  { id: "usage", labelZh: "用量", labelEn: "Usage", groupZh: "概览与资源", groupEn: "Overview & Resources", icon: ChartColumn, color: "#5856d6" },
  { id: "packages", labelZh: "积分构成", labelEn: "Credit Packs", groupZh: "概览与资源", groupEn: "Overview & Resources", icon: ChartPie, color: "#ff9500" },
  { id: "balhist", labelZh: "余额趋势", labelEn: "Balance Trend", groupZh: "概览与资源", groupEn: "Overview & Resources", icon: TrendingUp, color: "#34c759" },
  { id: "tasks", labelZh: "任务中心", labelEn: "Tasks", groupZh: "概览与资源", groupEn: "Overview & Resources", icon: ListChecks, color: "#ff2d55" },
  { id: "models", labelZh: "模型与档位", labelEn: "Models & Tiers", groupZh: "模型与路由", groupEn: "Models & Routing", icon: Cpu, color: "#af52de" },
  { id: "modelRules", labelZh: "模型规则", labelEn: "Model Rules", groupZh: "模型与路由", groupEn: "Models & Routing", icon: ShieldCheck, color: "#30b0c7" },
  { id: "modelLimits", labelZh: "模型限流映射", labelEn: "Model Rate Limits", groupZh: "模型与路由", groupEn: "Models & Routing", icon: Gauge, color: "#8e8e93" },
  { id: "quotascan", labelZh: "额度扫描", labelEn: "Quota Scan", groupZh: "模型与路由", groupEn: "Models & Routing", icon: Radar, color: "#32ade6" },
  { id: "proxies", labelZh: "代理池", labelEn: "Proxies", groupZh: "模型与路由", groupEn: "Models & Routing", icon: Network, color: "#00c7be" },
  { id: "logs", labelZh: "运行日志", labelEn: "Logs", groupZh: "监控与配置", groupEn: "Monitoring & Config", icon: ScrollText, color: "#636366" },
  { id: "agents", labelZh: "客户端接入", labelEn: "Client Setup", groupZh: "监控与配置", groupEn: "Monitoring & Config", icon: Plug, color: "#ff3b30" },
  { id: "config", labelZh: "配置", labelEn: "Config", groupZh: "监控与配置", groupEn: "Monitoring & Config", icon: Settings, color: "#48484a" },
];

const ACC_COLORS = ["#007aff", "#ff9500", "#34c759", "#af52de", "#ff2d55", "#32ade6", "#ffcc00", "#5856d6"];

function Icon({ d, size = 18, sw = 1.5 }: { d: string; size?: number; sw?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

const num = (v: Any): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const fmt = (v: Any): string => Math.round(num(v)).toLocaleString(LANG === "zh" ? "zh-CN" : "en-US");
const fmt1 = (v: Any): string => num(v).toLocaleString(LANG === "zh" ? "zh-CN" : "en-US", { maximumFractionDigits: 1 });
const fmtK = (v: Any): string => {
  const n = num(v);
  if (LANG === "en") {
    if (Math.abs(n) >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
    if (Math.abs(n) >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
    if (Math.abs(n) >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
    return fmt(n);
  }
  if (Math.abs(n) >= 1e8) return `${(n / 1e8).toFixed(2)}亿`;
  if (Math.abs(n) >= 1e4) return `${(n / 1e4).toFixed(1)}万`;
  return fmt(n);
};
function fmtDate(v: Any): string {
  if (!v || typeof v !== "string" || v.startsWith("0001")) return "—";
  const d = new Date(v.replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return v.slice(0, 16);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
function fmtDay(v: Any): string {
  if (!v || typeof v !== "string" || v.startsWith("0001")) return "—";
  const d = new Date(v.replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return v.slice(0, 10);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function fmtDur(sec: Any): string {
  const s = num(sec);
  if (s <= 0) return "—";
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  return LANG === "zh"
    ? d > 0 ? `${d} 天 ${h} 时` : h > 0 ? `${h} 时 ${m} 分` : `${m} 分`
    : d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
}
const signed = (v: number): string => `${v > 0 ? "+" : ""}${fmt(v)}`;

function Chip({ tone, children }: { tone: "ok" | "warn" | "bad" | "dim" | "blue"; children: ReactNode }) {
  const colors: Record<string, { background: string; color: string }> = {
    ok: { background: "rgba(52,199,89,.15)", color: "var(--ok)" },
    warn: { background: "rgba(255,149,0,.15)", color: "var(--warn)" },
    bad: { background: "rgba(255,59,48,.13)", color: "var(--bad)" },
    dim: { background: "var(--fill)", color: "var(--dim)" },
    blue: { background: "var(--accent-soft)", color: "var(--accent)" },
  };
  return (
    <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap" style={colors[tone]}>
      {children}
    </span>
  );
}

function Card({ title, sub, right, children }: { title: string; sub?: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="card p-5">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-semibold tracking-tight">{title}</h2>
          {sub ? <p className="mt-0.5 text-[13px] text-[var(--dim)]">{sub}</p> : null}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="py-6 text-center text-sm text-[var(--dim)]">{text}</p>;
}

function KV({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <div className="divide-y divide-[var(--divider)]">
      {rows.map(([k, v]) => (
        <div key={k} className="flex items-baseline justify-between gap-4 py-1.5 text-sm">
          <span className="shrink-0 text-[var(--dim)]">{k}</span>
          <span className="num min-w-0 text-right font-medium break-all">{v}</span>
        </div>
      ))}
    </div>
  );
}

/* 任意接口字段完整展开：标量直显，对象/数组折叠展开，不丢字段 */
function fmtVal(v: Any): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? t("开", "On") : t("关", "Off");
  if (typeof v === "number") return Number.isInteger(v) ? fmt(v) : fmt1(v);
  return String(v);
}
function DeepKV({ data, depth = 0 }: { data: Any; depth?: number }) {
  if (!data || typeof data !== "object") return <span className="num text-sm">{fmtVal(data)}</span>;
  const entries = Array.isArray(data) ? data.map((v, i) => [String(i), v] as [string, Any]) : Object.entries(data);
  if (entries.length === 0) return <span className="text-sm text-[var(--dim)]">{t("空", "Empty")}</span>;
  return (
    <div className={depth > 0 ? "ml-3 border-l border-[var(--divider)] pl-3" : "divide-y divide-[var(--divider)]"}>
      {entries.map(([k, v]) =>
        v && typeof v === "object" ? (
          <details key={k} className="py-1.5" open={depth === 0 && !Array.isArray(v) && Object.keys(v).length <= 8}>
            <summary className="cursor-pointer text-sm">
              <span className="num font-medium">{k}</span>
              <span className="ml-2 text-xs text-[var(--dim)]">{Array.isArray(v) ? t(`${v.length} 项`, `${v.length} items`) : t(`${Object.keys(v).length} 项`, `${Object.keys(v).length} fields`)}</span>
            </summary>
            <DeepKV data={v} depth={depth + 1} />
          </details>
        ) : (
          <div key={k} className="flex items-baseline justify-between gap-4 py-1.5 text-sm">
            <span className="num shrink-0 text-[var(--dim)]">{k}</span>
            <span className="num min-w-0 text-right font-medium break-all">{fmtVal(v)}</span>
          </div>
        ),
      )}
    </div>
  );
}
function AllFields({ data, label }: { data: Any; label?: string }) {
  if (!data || typeof data !== "object" || Object.keys(data).length === 0) return null;
  return (
    <details className="mt-2">
      <summary className="cursor-pointer text-[13px] font-medium text-[var(--accent)]">{label ?? t("全部字段", "All fields")}</summary>
      <div className="mt-1"><DeepKV data={data} /></div>
    </details>
  );
}
function CopyBtn({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label={label}
      className="btn-gray rounded-full px-3.5 py-1.5 text-[13px] font-medium whitespace-nowrap"
      style={{ color: "var(--accent)" }}
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(() => {
          setDone(true);
          window.setTimeout(() => setDone(false), 1600);
        }).catch(() => undefined);
      }}
    >
      {done ? t("已复制", "Copied") : label}
    </button>
  );
}

function Bar({ value, max, color }: { value: number; max: number; color: string }) {
  const pct = max > 0 ? Math.max(2, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className="h-1 overflow-hidden rounded-full bg-[var(--track)]">
      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

/* 平滑波浪路径 */
function smoothPath(pts: { x: number; y: number }[]): string {
  if (pts.length < 2) return "";
  let d = `M ${pts[0]!.x} ${pts[0]!.y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]!;
    const p1 = pts[i]!;
    const p2 = pts[i + 1]!;
    const p3 = pts[Math.min(pts.length - 1, i + 2)]!;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function WaveChart({ values, height = 110, color = "var(--accent)", fill = true, fillOpacity = 0.05 }: { values: number[]; height?: number; color?: string; fill?: boolean; fillOpacity?: number }) {
  const W = 640;
  const H = height;
  if (values.length < 2) return <Empty text={t("暂无趋势数据", "No trend data yet")} />;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pad = (max - min) * 0.18 || 10;
  const lo = min - pad;
  const hi = max + pad;
  const pts = values.map((v, i) => ({
    x: (i / (values.length - 1)) * (W - 8) + 4,
    y: H - 8 - ((v - lo) / (hi - lo)) * (H - 20),
  }));
  const line = smoothPath(pts);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height }} preserveAspectRatio="none" role="img" aria-label={t("合计积分波浪走势", "Total credits wave trend")}>
      {fill ? <path d={`${line} L ${W - 4} ${H} L 4 ${H} Z`} style={{ fill: color }} fillOpacity={fillOpacity} /> : null}
      <path d={line} fill="none" style={{ stroke: color }} strokeWidth="1.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/* 合计序列：各账号点位前向填充后求和 */
function totalSeries(balhist: Any): number[] {
  const series: Any[] = Array.isArray(balhist?.series) ? balhist.series : [];
  const times = new Set<number>();
  for (const s of series) for (const p of s.points ?? []) times.add(num(p.t));
  const sorted = [...times].sort((a, b) => a - b);
  if (sorted.length < 2) return [];
  // 抽稀到至多 72 点
  const step = Math.max(1, Math.floor(sorted.length / 72));
  const picked = sorted.filter((_, i) => i % step === 0 || i === sorted.length - 1);
  const out: number[] = [];
  for (const t of picked) {
    let sum = 0;
    let complete = series.length > 0;
    for (const s of series) {
      let last: number | null = null;
      for (const p of s.points ?? []) {
        if (num(p.t) <= t) last = num(p.c);
        else break;
      }
      if (last === null) { complete = false; break; }
      sum += last;
    }
    if (complete) out.push(sum);
  }
  return out;
}

export function App() {
  const queryClient = useQueryClient();
  const [base, setBase] = useState(() => localStorage.getItem(LS_BASE) ?? "");
  const [key, setKey] = useState(() => localStorage.getItem(LS_KEY) ?? "");
  const [showCreds, setShowCreds] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [showTheme, setShowTheme] = useState(false);
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    const m = localStorage.getItem(LS_THEME_MODE);
    return m === "light" || m === "dark" ? m : "auto";
  });
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia("(prefers-color-scheme: dark)").matches,
  );
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem(LS_LANG) === "en" ? "en" : "zh"));
  LANG = lang;
  const dark = themeMode === "dark" || (themeMode === "auto" && systemDark);
  const theme = useMemo(() => buildTheme(dark), [dark]);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  // appliedRef：服务端设置已成功读回并应用。读失败不置位，后续重试成功还能恢复，
  // 不能像旧版那样一次失败就永久放弃恢复。
  const appliedRef = useRef(false);
  const dirtyPrefsRef = useRef(false); // 用户在恢复完成前改了外观/语言，以用户为准
  const credsDirtyRef = useRef(false); // 用户已手动填了地址密码，不被迟到的恢复覆盖
  const prefTimer = useRef<number | undefined>(undefined);
  const pendingPrefsRef = useRef<{ themeMode: ThemeMode; lang: Lang } | null>(null);
  const prefFailToastAt = useRef(0);
  const flushPrefs = () => {
    const p = pendingPrefsRef.current;
    if (!p) return;
    pendingPrefsRef.current = null;
    window.clearTimeout(prefTimer.current);
    void api.saveSettings(p).then((r) => {
      if (!r.ok && Date.now() - prefFailToastAt.current > 10000) {
        prefFailToastAt.current = Date.now();
        showToast(t("外观保存失败，下次打开可能恢复默认", "Appearance save failed — may reset next time"), false);
      }
    }).catch(() => {
      if (Date.now() - prefFailToastAt.current > 10000) {
        prefFailToastAt.current = Date.now();
        showToast(t("外观保存失败，下次打开可能恢复默认", "Appearance save failed — may reset next time"), false);
      }
    });
  };
  useEffect(() => {
    const onHide = () => flushPrefs();
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onHide);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    localStorage.setItem(LS_THEME_MODE, themeMode);
    localStorage.setItem(LS_LANG, lang);
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
    document.body.style.backgroundColor = theme.bg;
    if (appliedRef.current || dirtyPrefsRef.current) {
      // 防抖落库，关页面时 pagehide 立即补发，不丢最后一次。
      pendingPrefsRef.current = { themeMode, lang };
      window.clearTimeout(prefTimer.current);
      prefTimer.current = window.setTimeout(flushPrefs, 400);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [themeMode, lang, dark, theme.bg]);
  const pickThemeMode = (m: ThemeMode) => { dirtyPrefsRef.current = true; setThemeMode(m); };
  const pickLang = (l: Lang) => { dirtyPrefsRef.current = true; setLang(l); };

  // 持久化设置：服务端为准。服务端有地址密码就直接用（localStorage 被清也不丢）；
  // 服务端没有但本机旧存还在，就迁移上去；两边都没有才弹填写窗。
  const settingsQ = useQuery({
    queryKey: ["settings"],
    queryFn: () => api.getSettings({}),
    staleTime: Infinity,
    retry: 2,
    refetchOnWindowFocus: false,
  });
  useEffect(() => {
    if (appliedRef.current) return;
    if (settingsQ.isError) {
      // 不置 appliedRef：下次打开/重试成功后仍能恢复；先按本机缓存决定是否弹窗。
      if (!credsDirtyRef.current && (!localStorage.getItem(LS_BASE) || !localStorage.getItem(LS_KEY))) setShowCreds(true);
      return;
    }
    const sv = settingsQ.data;
    if (!sv) return;
    if (!sv.ok) {
      if (!credsDirtyRef.current && (!localStorage.getItem(LS_BASE) || !localStorage.getItem(LS_KEY))) setShowCreds(true);
      return;
    }
    appliedRef.current = true;
    const localBase = localStorage.getItem(LS_BASE) ?? "";
    const localKey = localStorage.getItem(LS_KEY) ?? "";
    const migrate: { base?: string; key?: string; themeMode?: ThemeMode; lang?: Lang } = {};
    if (!credsDirtyRef.current) {
      if (sv.base && sv.key) {
        setBase(sv.base);
        setKey(sv.key);
        localStorage.setItem(LS_BASE, sv.base);
        localStorage.setItem(LS_KEY, sv.key);
        setShowCreds(false);
      } else if (localBase && localKey) {
        migrate.base = localBase;
        migrate.key = localKey;
        setShowCreds(false);
      } else {
        setShowCreds(true);
      }
    }
    if (dirtyPrefsRef.current) {
      // 用户已先改了外观/语言：把当前选择落库，不被服务端旧值覆盖。
      migrate.themeMode = themeMode;
      migrate.lang = lang;
    } else {
      if (sv.themeMode === "light" || sv.themeMode === "dark" || sv.themeMode === "auto") setThemeMode(sv.themeMode);
      else migrate.themeMode = themeMode;
      if (sv.lang === "zh" || sv.lang === "en") setLang(sv.lang);
      else migrate.lang = lang;
    }
    if (Object.keys(migrate).length > 0) void api.saveSettings(migrate).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsQ.data, settingsQ.isError]);
  const [section, setSection] = useState("accounts");
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const sectionRef = useRef<HTMLDivElement>(null);
  const scrollBehavior = (): ScrollBehavior =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  const backToTop = () => window.scrollTo({ top: 0, behavior: scrollBehavior() });
  const goSection = (id: string) => {
    setSection(id);
    setDrawer(false);
    window.setTimeout(() => {
      const el = sectionRef.current;
      if (!el) return;
      const y = el.getBoundingClientRect().top + window.scrollY - 76;
      window.scrollTo({ top: Math.max(0, y), behavior: scrollBehavior() });
    }, 60);
  };
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setDrawer(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawer]);

  const showToast = (text: string, ok = true) => {
    setToast({ text, ok });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3600);
  };

  // 快速路径：核心只拉 overview，一到就判定已连接并渲染账号池；
  // 波浪（balhist 响应体大、隧道慢时能拖几十秒）和其余板块后台
  // 分批补齐、逐批合并，不再让慢板块堵住连接状态。
  // 客户端等待上限必须大于服务端批次预算（58 秒），否则服务端
  // 好不容易回来的部分结果会被客户端先放弃，永远显示未连接
  // （2027-01-01 实测：overview 22 秒、balhist 28~66 秒，
  // 旧版客户端 20 秒放弃、服务端 30 秒才回，就是这次故障）。
  const fetchStage = async (only: string[], timeoutMs: number) => {
    return Promise.race([
      api.fetchPanel({ base, key, only }),
      new Promise<never>((_, reject) =>
        window.setTimeout(() => reject(new Error("panel-timeout")), timeoutMs),
      ),
    ]);
  };
  const panel = useQuery({
    queryKey: ["panel", base, key],
    queryFn: () => fetchStage(["overview"], 68000),
    enabled: !!base && !!key && !showCreds,
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    placeholderData: (prev) => prev,
  });
  const [filling, setFilling] = useState(false);
  const fillTokenRef = useRef("");
  useEffect(() => {
    const d = panel.data;
    if (!d?.ok || !base || !key) return;
    const token = `${base}|${d.fetchedAt}`;
    if (fillTokenRef.current === token) return;
    fillTokenRef.current = token;
    let cancelled = false;
    const merge = (r: typeof d) => {
      queryClient.setQueryData<typeof d>(["panel", base, key], (old) => {
        if (!old) return r;
        const sectionErrors = { ...old.sectionErrors, ...r.sectionErrors };
        for (const name of Object.keys(r.sections)) delete sectionErrors[name];
        return {
          ...old,
          sections: { ...old.sections, ...r.sections },
          sectionErrors,
          elapsedMs: old.elapsedMs + r.elapsedMs,
        };
      });
    };
    void (async () => {
      setFilling(true);
      try {
        // 分批补齐、逐批合并：慢批次（如 balhist 大响应体）只拖
        // 自己，不堵其他板块；两批并发，隧道慢时也能渐进出数据。
        const chunks: string[][] = [
          ["update"],
          ["balhist"],
          ["usage", "packages", "tasks"],
          ["models", "modelRules", "modelLimits"],
          ["quotascan", "proxies", "config", "agents"],
          ["logs"],
        ];
        let next = 0;
        const worker = async () => {
          while (!cancelled && next < chunks.length) {
            const chunk = chunks[next++] ?? [];
            const r = await fetchStage(chunk, 68000).catch(() => null);
            if (!cancelled && r) merge(r);
          }
        };
        await Promise.all([worker(), worker()]);
      } finally {
        if (!cancelled) setFilling(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panel.data?.fetchedAt, panel.data?.ok, base, key]);
  const [refreshSecs, setRefreshSecs] = useState(0);
  useEffect(() => {
    if (!panel.isFetching) {
      setRefreshSecs(0);
      return;
    }
    const t0 = Date.now();
    setRefreshSecs(0);
    const iv = window.setInterval(() => setRefreshSecs(Math.floor((Date.now() - t0) / 1000)), 500);
    return () => window.clearInterval(iv);
  }, [panel.isFetching]);

  const data = panel.data;
  const S: Any = data?.sections ?? {};
  const ov: Any = S.overview;
  const accounts: Any[] = Array.isArray(ov?.accounts) ? ov.accounts : [];

  useEffect(() => {
    if (data && !data.ok && data.errorKind === "auth") setShowCreds(true);
  }, [data]);

  // 核心拉取网络失败/超时自动重试两次（隧道偶发慢或断时不用手动点）；
  // 成功或手动刷新后计数清零，面板真停了也不会无限重试。
  const autoRetryRef = useRef(0);
  const retryTokenRef = useRef("");
  useEffect(() => {
    if (data?.ok) {
      autoRetryRef.current = 0;
      return;
    }
    if (!base || !key || showCreds || panel.isFetching) return;
    const failed = panel.isError || (data && !data.ok && data.errorKind === "network");
    if (!failed || autoRetryRef.current >= 2) return;
    const token = panel.isError ? `err-${panel.errorUpdatedAt}` : `net-${data?.fetchedAt ?? ""}`;
    if (retryTokenRef.current === token) return;
    retryTokenRef.current = token;
    autoRetryRef.current += 1;
    const timer = window.setTimeout(() => void panel.refetch(), 4000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, panel.isError, panel.errorUpdatedAt, panel.isFetching, base, key, showCreds]);
  const manualRefresh = () => {
    autoRetryRef.current = 0;
    retryTokenRef.current = "";
    void panel.refetch();
  };

  // 操作执行：点了立刻有反馈（toast + 该按钮转「执行中」），只锁自己，
  // 不再一个慢操作把全部按钮锁死、点了像没反应。破坏性操作先确认。
  const [pendingOps, setPendingOps] = useState<string[]>([]);
  const [confirmBox, setConfirmBox] = useState<{ title: string; body: string; run: () => void } | null>(null);
  const opKeyOf = (opName: string, uid?: string, extra?: OpExtra) =>
    `${opName}|${uid ?? ""}|${extra?.code ?? ""}|${extra?.value ?? ""}`;
  const executeOp = async (opName: string, label: string, uid?: string, extra?: OpExtra) => {
    const k = opKeyOf(opName, uid, extra);
    if (pendingOps.includes(k)) return;
    setPendingOps((prev) => [...prev, k]);
    showToast(t(`${label} 执行中…`, `${label} running…`));
    try {
      const r = await api.panelAction({
        base, key, op: opName, uid: uid ?? "",
        code: extra?.code ?? "", value: extra?.value ?? "", value2: extra?.value2 ?? "",
        text: extra?.text ?? "", flag: extra?.flag ?? false,
        num: extra?.num ?? 0, num2: extra?.num2 ?? 0, num3: extra?.num3 ?? 0,
        list: extra?.list ?? [],
      });
      if (r.ok) {
        showToast(r.message ?? t(`${label}已执行`, `${label} done`));
        if (extra?.onData) extra.onData(r.data);
        window.setTimeout(() => void panel.refetch(), 1200);
      } else {
        showToast(r.error ?? t(`${label}失败`, `${label} failed`), false);
      }
    } catch (e) {
      showToast(e instanceof Error ? e.message : t("操作失败", "Action failed"), false);
    } finally {
      setPendingOps((prev) => prev.filter((x) => x !== k));
    }
  };
  const runOp: RunOp = (opName, label, uid, extra) => {
    if (extra?.confirm) {
      setConfirmBox({ title: label, body: extra.confirm, run: () => void executeOp(opName, label, uid, extra) });
    } else {
      void executeOp(opName, label, uid, extra);
    }
  };
  const isPending = (opName: string, uid?: string, extra?: OpExtra) =>
    pendingOps.includes(opKeyOf(opName, uid, extra));

  // 按需补拉板块专属接口（活动/券码/错误汇总等），不拖慢首屏快速路径。
  const mergeSections = (r: { sections: Record<string, unknown>; sectionErrors: Record<string, string> }) => {
    queryClient.setQueryData(["panel", base, key], (old: Any) => {
      if (!old) return old;
      const sectionErrors = { ...old.sectionErrors, ...r.sectionErrors };
      for (const name of Object.keys(r.sections)) delete sectionErrors[name];
      return { ...old, sections: { ...old.sections, ...r.sections }, sectionErrors };
    });
  };
  const fetchExtra = async (names: string[], opts?: { usageHours?: number; balhistDays?: number; agentClient?: string; agentModel?: string }) => {
    if (!base || !key || names.length === 0) return;
    const r = await fetchStage2(names, opts).catch(() => null);
    if (r?.ok) mergeSections(r);
  };
  const fetchStage2 = (only: string[], opts?: { usageHours?: number; balhistDays?: number; agentClient?: string; agentModel?: string }) =>
    Promise.race([
      api.fetchPanel({ base, key, only, usageHours: opts?.usageHours, balhistDays: opts?.balhistDays, agentClient: opts?.agentClient, agentModel: opts?.agentModel }),
      new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error("panel-timeout")), 68000)),
    ]);
  const [usageHours, setUsageHours] = useState(168);
  const [balhistDays, setBalhistDays] = useState(7);
  const pickUsageHours = (h: number) => { setUsageHours(h); void fetchExtra(["usage"], { usageHours: h }); };
  const pickBalhistDays = (d: number) => { setBalhistDays(d); void fetchExtra(["balhist"], { balhistDays: d }); };
  const SECTION_EXTRAS: Record<string, string[]> = {
    accounts: ["deviceToken", "transferBackups"],
    usage: ["conversations", "cacheStats", "creditHistory"],
    tasks: ["campaign", "vouchers", "tasksQueue", "tasksJobs", "tasksHistory"],
    models: ["modelProbes"],
    logs: ["requestLogs", "errorSummary", "requestMetrics"],
    config: ["deviceToken"],
  };
  useEffect(() => {
    const extras = SECTION_EXTRAS[section] ?? [];
    const missing = extras.filter((n) => !(n in (panel.data?.sections ?? {})));
    if (missing.length && panel.data?.ok) void fetchExtra(missing);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section, panel.data?.ok]);

  const total = accounts.reduce((a, c) => a + num(c.credits), 0);
  const healthy = num(ov?.healthy);
  const totalAcc = num(ov?.total) || accounts.length;
  const checkedIn = accounts.filter((a) => a.checkin_done).length;
  const wave = useMemo(() => totalSeries(S.balhist), [S.balhist]);
  const todayChange = useMemo(() => {
    const series: Any[] = Array.isArray(S.balhist?.series) ? S.balhist.series : [];
    let sum = 0;
    let found = false;
    for (const s of series) {
      const daily: Any[] = Array.isArray(s.daily) ? s.daily : [];
      const last = daily[daily.length - 1];
      if (last) {
        sum += num(last.change);
        found = true;
      }
    }
    return found ? sum : null;
  }, [S.balhist]);

  const version = (S.update?.current_version && S.update.current_version !== "dev" ? S.update.current_version : null) ?? ov?.version ?? "—";
  const latest = S.update?.latest_version ?? ov?.update?.latest_version;
  const refreshing = panel.isFetching;
  const currentSection = SECTIONS.find((s) => s.id === section);
  const currentLabel = currentSection ? t(currentSection.labelZh, currentSection.labelEn) : "";
  const panelError = panel.isError
    ? panel.error instanceof Error && panel.error.message === "panel-timeout"
      ? t("连接超时：确认面板在运行、Tailscale 已连接", "Timed out: check the panel and Tailscale")
      : t(`刷新失败：${panel.error instanceof Error ? panel.error.message : "未知错误"}`, `Refresh failed: ${panel.error instanceof Error ? panel.error.message : "unknown error"}`)
    : !data || data.ok ? null
    : data.errorKind === "auth" ? t("密码不对或已失效，重新填写", "Wrong or expired password — please re-enter it")
    : data.errorKind === "network" ? t("连不上：确认面板在运行、Tailscale 已连接、地址端口无误", "Unreachable: check the panel is running, Tailscale is connected, and the address/port are right")
    : data.errorKind === "bad_address" ? t("地址格式不对，填如 100.x.x.x:7863", "Bad address format, e.g. 100.x.x.x:7863")
    : data.errorKind === "forbidden" ? t("只有空间所有者能连接面板接口", "Only the space owner can connect to the panel")
    : data.error;

  const saveCreds = (b: string, k: string) => {
    credsDirtyRef.current = true;
    localStorage.setItem(LS_BASE, b);
    localStorage.setItem(LS_KEY, k);
    setBase(b);
    setKey(k);
    setShowCreds(false);
    void queryClient.invalidateQueries({ queryKey: ["panel"] });
    // 落库结果明确提示：成功说清下次自动连接，失败说清还要重填，不静默。
    void api.saveSettings({ base: b, key: k }).then((r) => {
      if (r.ok) {
        showToast(t("已保存，下次打开自动连接", "Saved — will auto-connect next time"));
        void queryClient.invalidateQueries({ queryKey: ["settings"] });
      } else {
        showToast(t(`保存失败（${r.error ?? "未知错误"}），下次打开可能还要重填`, `Save failed (${r.error ?? "unknown"}), you may need to re-enter next time`), false);
      }
    }).catch((e) => showToast(t(`保存失败（${e instanceof Error ? e.message : "未知错误"}），下次打开可能还要重填`, "Save failed, you may need to re-enter next time"), false));
  };
  const clearCreds = () => {
    setConfirmBox({
      title: t("清除保存的地址密码", "Clear saved address & password"),
      body: t("清除后下次打开要重新填写面板地址和密码。确认清除？", "You will need to re-enter the panel address and password next time. Clear anyway?"),
      run: doClearCreds,
    });
  };
  const doClearCreds = () => {
    credsDirtyRef.current = true;
    localStorage.removeItem(LS_BASE);
    localStorage.removeItem(LS_KEY);
    void api.clearCreds({}).then((r) => {
      if (!r.ok) showToast(t("清除失败，保存的地址密码可能还在", "Clear failed — saved credentials may remain"), false);
    }).catch(() => showToast(t("清除失败，保存的地址密码可能还在", "Clear failed — saved credentials may remain"), false));
    setBase("");
    setKey("");
    setDrawer(false);
    setShowCreds(true);
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]" style={theme.vars}>
      <SafeAreaTopScrim variant="solid" backgroundColor={theme.bg} />
      <main className="mx-auto w-full max-w-3xl px-4 pt-3 pb-16 sm:px-5">
        {/* 顶栏：顶部留白用 main 的 pt-3（与 sticky top-3 一致），
            不能用顶栏 mt，外边距会塌陷到背景外导致静止时贴顶 */}
        <div
          className="card sticky top-3 z-30 flex items-center gap-2 py-2 pr-2 pl-2"
          style={{ borderRadius: 20 }}
        >
          <button
            type="button"
            aria-label={t("打开侧边栏", "Open sidebar")}
            onClick={() => setDrawer(true)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[13px] text-[var(--text)] transition active:scale-95"
            style={{ background: "var(--fill)" }}
          >
            <Icon d="M2.5 4.5h11M2.5 8h7.5M2.5 11.5h11" size={16} sw={1.9} />
          </button>
          <button type="button" aria-label={t("回到主页开头", "Back to top")} onClick={backToTop} className="min-w-0 flex-1 text-left">
            <div className="flex items-baseline gap-2">
              <span className="truncate text-[15px] leading-tight font-semibold tracking-tight">{t("WorkBuddy 面板", "WorkBuddy")}</span>
              <span
                className="shrink-0 rounded-full px-2 py-px text-[11px] leading-4 font-semibold"
                style={{ background: "var(--accent-soft)", color: "var(--accent)" }}
              >
                {currentLabel}
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 truncate text-[11.5px] leading-tight text-[var(--dim)]">
              <span
                aria-hidden
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ background: refreshing ? "var(--warn)" : data?.ok ? "var(--ok)" : "var(--dim)" }}
              />
              <span className="num truncate">
                {refreshing
                  ? t(`刷新中… ${refreshSecs} 秒`, `Refreshing… ${refreshSecs}s`)
                  : data?.ok
                    ? t(`${fmtDate(data.fetchedAt)} 更新 · 用时 ${(data.elapsedMs / 1000).toFixed(1)} 秒`, `Updated ${fmtDate(data.fetchedAt)} · ${(data.elapsedMs / 1000).toFixed(1)}s`)
                    : t("未连接", "Not connected")}
              </span>
            </div>
          </button>
          <div
            className="cell flex shrink-0 items-center rounded-full p-0.5"
            role="group"
            aria-label={t("语言切换", "Language")}
          >
            {(["zh", "en"] as Lang[]).map((l) => (
              <button
                key={l}
                type="button"
                aria-label={l === "zh" ? "切换到中文" : "Switch to English"}
                aria-pressed={lang === l}
                onClick={() => pickLang(l)}
                className="flex h-8 min-w-7 items-center justify-center rounded-full px-1 text-[12.5px] font-semibold transition active:scale-95"
                style={
                  lang === l
                    ? { background: "var(--thumb)", color: "var(--text)" }
                    : { color: "var(--dim)" }
                }
              >
                {l === "zh" ? "中" : "EN"}
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-label={t("回到顶部", "Back to top")}
            title={t("回到顶部", "Back to top")}
            onClick={backToTop}
            className="cell flex h-9 w-9 shrink-0 items-center justify-center rounded-[13px] transition active:scale-95"
          >
            <Icon d="M8 12.6V3.6M4.4 6.8 8 3.2l3.6 3.6" size={15} sw={1.9} />
          </button>
        </div>

        {panelError && !(data && !data.ok && data.errorKind === "auth") ? (
          <div className="card pop-in mt-3 p-4 text-center" role="alert">
            <p className="font-semibold text-[var(--bad)]">{panelError}</p>
            <div className="mt-3 flex justify-center gap-2">
              <button type="button" onClick={manualRefresh} className="btn-gray rounded-full px-4 py-1.5 text-sm font-medium" style={{ color: "var(--accent)" }}>{t("重试", "Retry")}</button>
              <button type="button" onClick={() => setShowCreds(true)} className="btn-gray rounded-full px-4 py-1.5 text-sm font-medium">{t("改地址密码", "Edit address & password")}</button>
            </div>
          </div>
        ) : null}

        {/* 主卡：合计 + 健康环 + 波浪 */}
        <section className="card mt-3 p-5" aria-label={t("合计积分", "Total credits")}>
          <div className="flex items-center justify-between gap-3">
            <div className="text-[13px] text-[var(--dim)]">{totalAcc > 0 ? t(`${totalAcc} 号合计积分`, `Total credits · ${totalAcc} accounts`) : t("合计积分", "Total credits")}</div>
            <button
              type="button"
              disabled={refreshing || !base}
              onClick={manualRefresh}
              aria-label={t("刷新", "Refresh")}
              className="btn-gray flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium disabled:opacity-50"
            >
              <span className={refreshing ? "spin inline-flex" : "inline-flex"}>
                <Icon d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 1.8v2.7h-2.7" size={13} sw={1.8} />
              </span>
              {refreshing ? t(`刷新中 ${refreshSecs} 秒`, `Refreshing ${refreshSecs}s`) : t("刷新", "Refresh")}
            </button>
          </div>
          <div className="mt-3 flex items-center gap-4">
            <HealthRing healthy={healthy} total={totalAcc} color="var(--ok)" />
            <div className="min-w-0 flex-1">
              <div className="num text-[34px] leading-none font-semibold tracking-tight sm:text-[38px]">
                {panel.isPending && base ? "…" : fmt(total)}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                {todayChange !== null ? (
                  <span>
                    {t("今日", "Today")} <span className="num font-semibold" style={{ color: todayChange < 0 ? "var(--bad)" : "var(--ok)" }}>{signed(todayChange)}</span>
                  </span>
                ) : null}
                <span className="text-[var(--dim)]">{t("签到", "Check-in")} {checkedIn}/{totalAcc || accounts.length}</span>
                {ov?.uptime_sec ? <span className="text-[var(--dim)]">{t("已运行", "Uptime")} {fmtDur(ov.uptime_sec)}</span> : null}
              </div>
            </div>
          </div>
          <div className="mt-3 flex items-baseline justify-between text-[13px] text-[var(--dim)]">
            <span>{t("合计水位波浪 · 近 7 天", "Total wave · last 7 days")}</span>
            {wave.length > 1 ? (
              <span className="num">{t("低", "Low")} {fmt(Math.min(...wave))} · {t("高", "High")} {fmt(Math.max(...wave))}</span>
            ) : null}
          </div>
          <WaveChart values={wave} height={84} color={theme.accent} fillOpacity={0.05} />
          <p className="mt-1.5 text-xs text-[var(--dim)]">
            {refreshing ? t("接口直连拉取中…", "Pulling via API…") : filling ? t("核心数据已到，其余板块补齐中…", "Core data in — loading remaining sections…") : data?.ok ? t(`接口直连 · 本次用时 ${(data.elapsedMs / 1000).toFixed(1)} 秒${Object.keys(data.sectionErrors).length ? ` · ${Object.keys(data.sectionErrors).length} 个板块没拉到，点刷新重试` : ""}`, `Direct API · ${(data.elapsedMs / 1000).toFixed(1)}s${Object.keys(data.sectionErrors).length ? ` · ${Object.keys(data.sectionErrors).length} sections missing — tap Refresh` : ""}`) : t("点刷新接口直连拉取全部数据", "Tap Refresh to pull everything via the API")}
          </p>
        </section>

        {/* 板块内容 */}
        <div ref={sectionRef} className="mt-3 flex flex-col gap-3" key={section}>
          <SectionBoundary key={section}>
            <SectionBody
              section={section}
              S={S}
              accounts={accounts}
              loading={panel.isPending && !!base}
              runOp={runOp}
              isPending={isPending}
              usageHours={usageHours}
              pickUsageHours={pickUsageHours}
              balhistDays={balhistDays}
              pickBalhistDays={pickBalhistDays}
              fetchExtra={fetchExtra}
              sectionErrors={data?.sectionErrors ?? {}}
            />
          </SectionBoundary>
        </div>

        <footer className="mt-6 pb-safe text-center text-xs leading-relaxed text-[var(--dim)]">
          <div>{t("WorkBuddy2API 面板版本", "WorkBuddy2API panel")} {String(version)}{latest && latest !== version ? t(` · 最新 ${String(latest)}`, ` · latest ${String(latest)}`) : ""}</div>
          <div>{t("本面板依赖 misakano7545/workbuddy2api-panel 项目，需先自行部署", "Depends on misakano7545/workbuddy2api-panel — deploy it first")}</div>
          <div className="font-semibold">{t("MuTu 利用 Muse app 制作", "Made by MuTu using the Muse app")}</div>
        </footer>
      </main>

      {/* 侧边栏抽屉 */}
      {drawer ? (
        <div className="fixed inset-0 z-40">
          <button type="button" aria-label={t("关闭侧边栏", "Close sidebar")} className="fade-in absolute inset-0 z-0" style={{ background: "var(--overlay)" }} onClick={() => setDrawer(false)} />
          <aside className="drawer-in absolute inset-y-0 left-0 z-10 flex w-[272px] max-w-[84vw] flex-col border-r border-[var(--divider)] bg-[var(--surface)] px-3 pt-3 pb-safe-offset-3" style={{ boxShadow: "none" }} aria-label={t("侧边栏", "Sidebar")}>
            <div className="flex items-center justify-between px-1.5 pt-1 pb-2">
              <div>
                <div className="text-base font-semibold">{t("WorkBuddy 面板", "WorkBuddy Panel")}</div>
                <div className="text-xs text-[var(--dim)]">{healthy}/{totalAcc} {t("健康", "healthy")} · {t("合计", "Total")} <span className="num">{fmt(total)}</span></div>
              </div>
              <button type="button" aria-label={t("关闭", "Close")} onClick={() => setDrawer(false)} className="btn-gray flex h-9 w-9 items-center justify-center rounded-full">
                <Icon d="M4 4l8 8M12 4l-8 8" size={15} />
              </button>
            </div>
            <nav className="min-h-0 flex-1 overflow-y-auto pr-0.5">
              {[
                { zh: "概览与资源", en: "Overview & Resources" },
                { zh: "模型与路由", en: "Models & Routing" },
                { zh: "监控与配置", en: "Monitoring & Config" },
              ].map((group) => (
                <div key={group.zh} className="mb-1">
                  <div className="px-2.5 pt-1.5 pb-0.5 text-xs font-semibold tracking-wide text-[var(--dim)]">{t(group.zh, group.en)}</div>
                  {SECTIONS.filter((s) => s.groupZh === group.zh).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      aria-label={t(s.labelZh, s.labelEn)}
                      aria-current={section === s.id ? "page" : undefined}
                      onClick={() => goSection(s.id)}
                      className="flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-[5px] text-left text-[15px] transition-colors"
                      style={
                        section === s.id ? { background: "var(--selected)" } : undefined
                      }
                    >
                      <span
                        aria-hidden
                        className="flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-[9px] text-white"
                        style={{ background: s.color }}
                      >
                        <s.icon size={17} strokeWidth={2.2} />
                      </span>
                      {t(s.labelZh, s.labelEn)}
                    </button>
                  ))}
                </div>
              ))}
            </nav>
            <button
              type="button"
              aria-label={t("外观与明暗模式", "Appearance & mode")}
              onClick={() => { setDrawer(false); setShowTheme(true); }}
              className="cell mt-1.5 flex w-full items-center gap-2.5 rounded-2xl px-3 py-2 text-left transition active:scale-[.98]"
            >
              <span
                aria-hidden
                className="flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-[9px] text-white"
                style={{ background: "#5856d6" }}
              >
                <Moon size={17} strokeWidth={2.2} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] leading-tight font-semibold">{t("外观 · 明暗", "Appearance")}</span>
                <span className="block text-xs text-[var(--dim)]">
                  {themeMode === "auto" ? t("跟随系统", "System") : themeMode === "dark" ? t("深色", "Dark") : t("浅色", "Light")}
                </span>
              </span>
              <Icon d="M6 3.5 10.5 8 6 12.5" size={14} sw={1.8} />
            </button>
            <div className="mt-2 border-t border-[var(--divider)] px-2.5 pt-2.5 pb-1">
              <div className="flex items-center gap-1.5 text-[13px]">
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="absolute inline-flex h-full w-full rounded-full opacity-40" style={{ background: data?.ok ? "var(--ok)" : "var(--warn)" }} />
                  <span className="relative inline-flex h-2 w-2 rounded-full" style={{ background: data?.ok ? "var(--ok)" : "var(--warn)" }} />
                </span>
                <span className="shrink-0 font-semibold" style={{ color: data?.ok ? "var(--ok)" : "var(--warn)" }}>{data?.ok ? t("已连接", "Connected") : refreshing ? t("连接中", "Connecting") : base ? t("未连接", "Not connected") : t("未填写地址", "No address yet")}</span>
                <span className="num min-w-0 truncate text-xs text-[var(--dim)]">{base}</span>
              </div>
              <div className="num mt-1.5 text-xs text-[var(--dim)]">
                {t("面板版本", "Panel")} {String(version)}{latest && latest !== version ? t(` · 最新 ${String(latest)}`, ` · latest ${String(latest)}`) : ""}
              </div>
              <div className="mt-1 text-[11px] leading-relaxed tracking-tight whitespace-nowrap text-[var(--dim)]">
                {t("依赖", "Depends on")}{" "}
                <a href="https://github.com/misakano7545/workbuddy2api-panel" target="_blank" rel="noreferrer" className="font-semibold text-[var(--accent)]">
                  misakano7545/workbuddy2api-panel
                </a>
              </div>
              <div className="mt-2 flex items-center gap-1">
                <button type="button" onClick={() => { setDrawer(false); setShowCreds(true); }} className="btn-gray rounded-full px-3 py-1 text-xs font-semibold">{t("改地址密码", "Edit address & password")}</button>
                <button type="button" onClick={clearCreds} className="rounded-full px-2.5 py-1 text-xs font-medium text-[var(--dim)] transition-colors hover:text-[var(--bad)]">{t("清除保存的地址密码", "Clear saved address & password")}</button>
              </div>
              <div className="mt-2.5 text-[11px] tracking-wide text-[var(--dim)]">{t("MuTu 利用 Muse app 制作", "Made by MuTu using the Muse app")}</div>
            </div>
          </aside>
        </div>
      ) : null}

      {showTheme ? (
        <AppearanceSheet
          mode={themeMode}
          dark={dark}
          onMode={pickThemeMode}
          onClose={() => setShowTheme(false)}
        />
      ) : null}

      {/* 首次填写弹窗 */}
      {showCreds ? (
        <CredsModal
          initialBase={base}
          initialKey={key}
          authError={data && !data.ok && data.errorKind === "auth" ? panelError : null}
          onSave={saveCreds}
          onClose={base && key ? () => setShowCreds(false) : undefined}
        />
      ) : null}

      {confirmBox ? (
        <div className="fixed inset-0 z-[60] flex items-end justify-center p-3 pb-safe sm:items-center">
          <button type="button" aria-label={t("取消", "Cancel")} onClick={() => setConfirmBox(null)} className="fade-in absolute inset-0" style={{ background: "var(--overlay)" }} />
          <div className="card pop-in relative w-full max-w-sm p-5" role="alertdialog" aria-modal="true" aria-label={confirmBox.title}>
            <h2 className="text-[17px] font-semibold">{confirmBox.title}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">{confirmBox.body}</p>
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={() => setConfirmBox(null)} className="btn-gray flex-1 rounded-full py-2.5 text-sm font-semibold">{t("取消", "Cancel")}</button>
              <button
                type="button"
                onClick={() => { const run = confirmBox.run; setConfirmBox(null); run(); }}
                className="btn-primary flex-1 rounded-full py-2.5 text-sm font-semibold"
                style={{ background: "var(--bad)" }}
              >
                {t("确认", "Confirm")}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {toast ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4 pb-safe">
          <div className="card toast-in rounded-full px-4 py-2.5 text-sm font-semibold" style={{ color: toast.ok ? undefined : "var(--bad)" }} role="status">
            {toast.text}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function HealthRing({ healthy, total, color }: { healthy: number; total: number; color: string }) {
  const r = 38;
  const c = 2 * Math.PI * r;
  const frac = total > 0 ? healthy / total : 0;
  return (
    <div className="relative h-[88px] w-[88px] shrink-0" role="img" aria-label={t(`账号健康 ${healthy}/${total}`, `Healthy accounts ${healthy}/${total}`)}>
      <svg viewBox="0 0 88 88" className="h-full w-full -rotate-90">
        <circle cx="44" cy="44" r={r} fill="none" stroke="var(--track)" strokeWidth="8" />
        <circle
          cx="44" cy="44" r={r} fill="none"
          stroke={frac >= 1 ? color : frac >= 0.5 ? "var(--warn)" : "var(--bad)"}
          strokeWidth="8" strokeLinecap="round"
          strokeDasharray={`${c * frac} ${c}`}
          style={{ transition: "stroke-dasharray .6s ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <div className="num text-[19px] leading-none font-semibold">{healthy}/{total}</div>
        <div className="mt-1 text-xs text-[var(--dim)]">{t("账号健康", "Healthy")}</div>
      </div>
    </div>
  );
}

function AppearanceSheet({
  mode,
  dark,
  onMode,
  onClose,
}: {
  mode: ThemeMode;
  dark: boolean;
  onMode: (m: ThemeMode) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const modes: { id: ThemeMode; zh: string; en: string; icon: string }[] = [
    { id: "auto", zh: "跟随系统", en: "System", icon: "M8 2a6 6 0 1 0 0 12 6 6 0 0 0 0-12Zm0 0v12" },
    { id: "light", zh: "浅色", en: "Light", icon: "M8 5.6a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8ZM8 1.8v1.7M8 12.5v1.7M1.8 8h1.7M12.5 8h1.7M3.6 3.6l1.2 1.2M11.2 11.2l1.2 1.2M12.4 3.6l-1.2 1.2M4.8 11.2l-1.2 1.2" },
    { id: "dark", zh: "深色", en: "Dark", icon: "M13.2 9.8A5.6 5.6 0 1 1 6.2 2.8a4.6 4.6 0 0 0 7 7Z" },
  ];
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-3 pb-safe sm:items-center">
      <button
        type="button"
        aria-label={t("关闭外观设置", "Close appearance settings")}
        onClick={onClose}
        className="fade-in absolute inset-0"
        style={{ background: "var(--overlay)" }}
      />
      <div
        className="card pop-in relative w-full max-w-md p-5"
        role="dialog"
        aria-modal="true"
        aria-label={t("外观与明暗模式", "Appearance & mode")}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">{t("外观", "Appearance")}</h2>
            <p className="mt-0.5 text-[13px] text-[var(--dim)]">
              {t("明暗模式，选完立即生效并自动保存", "Light / dark mode — applies instantly and saves automatically")}
            </p>
          </div>
          <button type="button" aria-label={t("关闭", "Close")} onClick={onClose} className="btn-gray flex h-9 w-9 shrink-0 items-center justify-center rounded-full">
            <Icon d="M4 4l8 8M12 4l-8 8" size={15} />
          </button>
        </div>
        <h3 className="mt-5 text-sm font-semibold">{t("明暗模式", "Mode")}</h3>
        <div className="cell mt-2.5 flex rounded-full p-1" role="group" aria-label={t("明暗模式", "Mode")}>
          {modes.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-label={t(m.zh, m.en)}
              aria-pressed={mode === m.id}
              onClick={() => onMode(m.id)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-full py-2.5 text-sm font-semibold transition active:scale-[.97]"
              style={
                mode === m.id
                  ? { background: "var(--thumb)", color: "var(--text)" }
                  : { color: "var(--dim)" }
              }
            >
              <Icon d={m.icon} size={15} sw={1.7} />
              {t(m.zh, m.en)}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-[var(--dim)]">
          {mode === "auto"
            ? t(`当前跟随系统：${dark ? "深色" : "浅色"}`, `Following system: currently ${dark ? "dark" : "light"}`)
            : t("已固定，不随系统变化", "Fixed — ignores system setting")}
        </p>
      </div>
    </div>
  );
}

function CredsModal({
  initialBase,
  initialKey,
  authError,
  onSave,
  onClose,
}: {
  initialBase: string;
  initialKey: string;
  authError: string | null;
  onSave: (b: string, k: string) => void;
  onClose?: () => void;
}) {
  const [b, setB] = useState(initialBase);
  const [k, setK] = useState(initialKey);
  const [err, setErr] = useState("");
  const [showKey, setShowKey] = useState(false);
  useEffect(() => {
    if (!onClose) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const submit = () => {
    if (!b.trim()) return setErr(t("填一下面板地址，如 100.x.x.x:7863", "Enter the panel address, e.g. 100.x.x.x:7863"));
    if (!k.trim()) return setErr(t("填一下面板密码（api_key）", "Enter the panel password (api_key)"));
    onSave(b.trim(), k.trim());
  };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-3 pb-safe sm:items-center">
      <button type="button" aria-label={t("关闭", "Close")} disabled={!onClose} onClick={onClose} className="fade-in absolute inset-0 disabled:cursor-default" style={{ background: "var(--overlay)" }} />
      <div className="card pop-in relative max-h-[92dvh] w-full max-w-md overflow-y-auto p-5" role="dialog" aria-modal="true" aria-label={t("填写面板地址和密码", "Enter panel address and password")}>
        <h2 className="text-xl font-semibold tracking-tight">{t("连接 WorkBuddy 面板", "Connect WorkBuddy Panel")}</h2>
        <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
          {t("本面板依赖以下项目，本身不运行账号，先部署它再来连接：", "This panel depends on the project below and runs no accounts itself — deploy it first, then connect:")}
        </p>
        <a href="https://github.com/misakano7545/workbuddy2api-panel" target="_blank" rel="noreferrer" className="mt-1 block text-sm font-semibold break-all text-[var(--accent)]">
          misakano7545/workbuddy2api-panel
        </a>
        <ol className="mt-3 flex flex-col gap-1.5 text-[13px] leading-relaxed">
          {[
            t("在自己的电脑或服务器部署 workbuddy2api-panel 并登录账号", "Deploy workbuddy2api-panel on your computer or server and sign in"),
            t("让手机能连到它：同一局域网，或 Tailscale 组网（推荐）", "Make it reachable from your phone: same LAN, or Tailscale (recommended)"),
            t("下面填它的地址（一般端口 7863）和 config.json 里的 api_key", "Enter its address (usually port 7863) and the api_key from config.json below"),
          ].map((step, i) => (
            <li key={step} className="flex gap-2">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[11px] font-semibold text-[var(--on-accent)]">{i + 1}</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
        <p className="mt-2.5 text-xs leading-relaxed text-[var(--dim)]">
          {t("地址和密码保存在这个 Space 里（只有你能读），填一次以后不用再填；分享给别人时对方填他们自己的。", "Address and password are saved in this Space (only you can read them) — enter once and never again. Anyone you share with enters their own.")}
        </p>
        {authError ? <p className="mt-2 text-sm font-semibold text-[var(--bad)]">{authError}</p> : null}
        <label className="mt-4 block text-sm font-semibold" htmlFor="wb-base">{t("接口地址", "Panel address")}</label>
        <input
          id="wb-base"
          aria-label={t("接口地址", "Panel address")}
          value={b}
          onChange={(e) => setB(e.target.value)}
          placeholder="100.x.x.x:7863"
          autoComplete="off"
          inputMode="url"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          className="cell num mt-1.5 w-full rounded-2xl px-3.5 py-3 text-base outline-none placeholder:text-[var(--dim)]"
          onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
        />
        <p className="mt-1 text-xs text-[var(--dim)]">{t("Tailscale 地址、局域网地址或域名都行，端口一般 7863；不用带 /panel。", "Tailscale IP, LAN IP or domain all work; port is usually 7863. No /panel suffix needed.")}</p>
        <label className="mt-3 block text-sm font-semibold" htmlFor="wb-key">{t("面板密码", "Panel password")}</label>
        <div className="relative">
        <input
          id="wb-key"
          aria-label={t("面板密码", "Panel password")}
          type={showKey ? "text" : "password"}
          value={k}
          onChange={(e) => setK(e.target.value)}
          placeholder={t("config.json 里的 api_key", "api_key from config.json")}
          autoComplete="current-password"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          className="cell mt-1.5 w-full rounded-2xl px-3.5 py-3 pr-16 text-base outline-none placeholder:text-[var(--dim)]"
          onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
        />
        <button type="button" aria-label={showKey ? t("隐藏密码", "Hide password") : t("显示密码", "Show password")} onClick={() => setShowKey((v) => !v)} className="absolute top-1/2 right-2 -translate-y-1/3 rounded-full px-2.5 py-1 text-[13px] font-semibold text-[var(--accent)]">
          {showKey ? t("隐藏", "Hide") : t("显示", "Show")}
        </button>
        </div>
        {err ? <p className="mt-2 text-sm font-semibold text-[var(--bad)]">{err}</p> : null}
        <button type="button" onClick={submit} className="btn-primary mt-4 w-full rounded-full py-3 text-[15px] font-semibold">
          {t("保存并连接", "Save & connect")}
        </button>
        {onClose ? (
          <button type="button" onClick={onClose} className="btn-gray mt-2 w-full rounded-full py-2.5 text-sm font-semibold">{t("取消", "Cancel")}</button>
        ) : null}
        <p className="mt-3 text-center text-xs text-[var(--dim)]">{t("MuTu 利用 Muse app 制作", "Made by MuTu using the Muse app")}</p>
      </div>
    </div>
  );
}

/* ── 板块 ─────────────────────────────────────────────── */

type OpExtra = {
  code?: string; value?: string; value2?: string; text?: string;
  flag?: boolean; num?: number; num2?: number; num3?: number; list?: string[];
  confirm?: string; onData?: (data: unknown) => void;
};
type RunOp = (op: string, label: string, uid?: string, extra?: OpExtra) => void;
type IsPending = (op: string, uid?: string, extra?: OpExtra) => boolean;

function OpBtn({ label, onClick, disabled, primary, ariaLabel, busy, danger }: { label: string; onClick: () => void; disabled?: boolean; primary?: boolean; ariaLabel?: string; busy?: boolean; danger?: boolean }) {
  return (
    <button
      type="button"
      aria-label={ariaLabel ?? label}
      disabled={disabled || busy}
      onClick={onClick}
      className="btn-gray shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-medium whitespace-nowrap disabled:opacity-50"
      style={danger ? { color: "var(--bad)" } : primary ? { color: "var(--accent)" } : undefined}
    >
      {busy ? t("执行中…", "Running…") : label}
    </button>
  );
}

function Seg<T extends number>({ value, options, onPick, ariaLabel }: { value: T; options: { v: T; label: string }[]; onPick: (v: T) => void; ariaLabel: string }) {
  return (
    <div className="cell inline-flex rounded-full p-0.5" role="group" aria-label={ariaLabel}>
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          aria-label={o.label}
          aria-pressed={value === o.v}
          onClick={() => onPick(o.v)}
          className="rounded-full px-3 py-1 text-[13px] font-medium transition active:scale-95"
          style={value === o.v ? { background: "var(--thumb)", color: "var(--text)" } : { color: "var(--dim)" }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* 板块错误边界：单个板块渲染出错只挂这一块，不整页白屏；
   key 随板块变化，切走再回来自动重试。 */
class SectionBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed) {
      return (
        <div className="card p-5 text-center">
          <p className="text-sm font-semibold text-[var(--bad)]">
            {t("这一块显示出错，点刷新重试，其余板块不受影响", "This section failed to display — tap Refresh; other sections are unaffected")}
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

function SectionBody({
  section,
  S,
  accounts,
  loading,
  runOp,
  isPending,
  usageHours,
  pickUsageHours,
  balhistDays,
  pickBalhistDays,
  fetchExtra,
  sectionErrors,
}: {
  section: string;
  S: Any;
  accounts: Any[];
  loading: boolean;
  runOp: RunOp;
  isPending: IsPending;
  usageHours: number;
  pickUsageHours: (h: number) => void;
  balhistDays: number;
  pickBalhistDays: (d: number) => void;
  fetchExtra: (names: string[], opts?: { agentClient?: string; agentModel?: string }) => Promise<void>;
  sectionErrors: Record<string, string>;
}) {
  if (loading && !S.overview) {
    return (
      <Card title={t("连接中", "Connecting")}>
        <div className="flex items-center justify-center gap-2 py-8 text-[var(--dim)]">
          <span className="spin inline-flex"><Icon d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 1.8v2.7h-2.7" size={18} /></span>
          {t("正在接口直连拉取全部数据…", "Pulling everything via the API…")}
        </div>
      </Card>
    );
  }
  const errKey: Record<string, string> = { accounts: "overview", config: "config", agents: "agents" };
  const err = sectionErrors[errKey[section] ?? section];
  const errNote = err ? <p className="mb-2 text-sm font-semibold text-[var(--bad)]">{t("这一块没拉到，点刷新重试，其余板块不受影响", "This section failed to load — tap Refresh; other sections are unaffected")}</p> : null;
  switch (section) {
    case "accounts":
      return <AccountsSection S={S} accounts={accounts} runOp={runOp} isPending={isPending} errNote={errNote} fetchExtra={fetchExtra} />;
    case "usage":
      return <UsageSection S={S} errNote={errNote} usageHours={usageHours} pickUsageHours={pickUsageHours} runOp={runOp} isPending={isPending} />;
    case "packages":
      return <PackagesSection packages={S.packages} errNote={errNote} />;
    case "balhist":
      return <BalhistSection balhist={S.balhist} errNote={errNote} days={balhistDays} pickDays={pickBalhistDays} />;
    case "tasks":
      return <TasksSection S={S} runOp={runOp} isPending={isPending} errNote={errNote} fetchExtra={fetchExtra} />;
    case "models":
      return <ModelsSection S={S} accounts={accounts} runOp={runOp} isPending={isPending} errNote={errNote} fetchExtra={fetchExtra} />;
    case "modelRules":
      return <ModelRulesSection data={S.modelRules} accounts={accounts} runOp={runOp} isPending={isPending} errNote={errNote} />;
    case "modelLimits":
      return <ModelLimitsSection data={S.modelLimits} runOp={runOp} isPending={isPending} errNote={errNote} fetchExtra={fetchExtra} />;
    case "quotascan":
      return <QuotascanSection data={S.quotascan} accounts={accounts} runOp={runOp} isPending={isPending} errNote={errNote} />;
    case "proxies":
      return <ProxiesSection data={S.proxies} accounts={accounts} runOp={runOp} isPending={isPending} errNote={errNote} />;
    case "logs":
      return <LogsSection S={S} runOp={runOp} isPending={isPending} errNote={errNote} fetchExtra={fetchExtra} />;
    case "agents":
      return <AgentsSection S={S} errNote={errNote} fetchExtra={fetchExtra} />;
    case "config":
      return <ConfigSection S={S} runOp={runOp} isPending={isPending} errNote={errNote} fetchExtra={fetchExtra} />;
    default:
      return null;
  }
}

function accountState(a: Any): { label: string; tone: "ok" | "warn" | "bad" | "dim" } {
  if (a.disabled) return { label: t("已禁用", "Disabled"), tone: "bad" };
  if (a.cooling) return { label: t(`冷却中${num(a.cool_remaining_sec) > 0 ? ` ${fmtDur(a.cool_remaining_sec)}` : ""}`, "Cooling down"), tone: "warn" };
  if (a.paused) return { label: t("已暂停选号", "Paused"), tone: "dim" };
  if (a.auth_state && a.auth_state !== "ok") return { label: String(a.auth_state), tone: "bad" };
  if (num(a.consecutive_fails) > 0) return { label: t(`连败 ${num(a.consecutive_fails)}`, `${num(a.consecutive_fails)} fails in a row`), tone: "warn" };
  return { label: t("健康", "Healthy"), tone: "ok" };
}

function DeviceTokenCard({ dt, runOp, isPending }: { dt: Any; runOp: RunOp; isPending: IsPending }) {
  if (!dt) return null;
  return (
    <Card
      title={t("设备令牌", "Device Token")}
      sub={t("只显示状态，不显示令牌正文", "Status only — the token itself is never shown")}
      right={<OpBtn label={t("刷新令牌状态", "Refresh token status")} busy={isPending("deviceTokenRefresh")} onClick={() => runOp("deviceTokenRefresh", t("刷新设备令牌", "Refresh device token"))} />}
    >
      <KV
        rows={[
          [t("状态", "Status"), <span key="r" className="font-semibold" style={{ color: dt.ready ? "var(--ok)" : "var(--warn)" }}>{dt.ready ? t("已就绪", "Ready") : t("未就绪", "Not ready")}{dt.stale ? t(" · 已过期", " · stale") : ""}</span>],
          [t("模式 / 来源", "Mode / source"), `${dt.mode ?? "—"} / ${dt.source ?? "—"}`],
          [t("令牌长度", "Token length"), fmt(dt.token_len)],
          [t("按号推送账号", "Per-account pushes"), fmt(dt.pushed_accounts)],
          [t("更新时间", "Updated"), fmtDate(dt.updated_at)],
          [t("过期时间", "Expires"), fmtDate(dt.expires_at)],
        ]}
      />
      {dt.auto ? <AllFields data={dt.auto} label={t("内置供给器状态", "Built-in provider status")} /> : null}
    </Card>
  );
}

function AccountsSection({ S, accounts, runOp, isPending, errNote, fetchExtra }: { S: Any; accounts: Any[]; runOp: RunOp; isPending: IsPending; errNote: ReactNode; fetchExtra: (names: string[]) => Promise<void> }) {
  const ov = S.overview;
  const [editUid, setEditUid] = useState<string | null>(null);
  const [remark, setRemark] = useState("");
  const [group, setGroup] = useState("");
  const [toggleUid, setToggleUid] = useState<string | null>(null);
  const [toggleModel, setToggleModel] = useState("");
  const [offLists, setOffLists] = useState<Record<string, Any[]>>({});
  const backups: Any[] = Array.isArray(S.transferBackups?.backups) ? S.transferBackups.backups : [];
  const bulk: [string, string, boolean?][] = [
    ["checkinAll", t("全部签到", "Check in all"), true],
    ["balanceAll", t("刷新余额", "Refresh balances")],
    ["activityAll", t("活跃上报", "Activity ping")],
    ["travelAll", t("旅行巡检", "Travel check")],
    ["keepaliveAll", t("全部保活", "Keepalive all")],
    ["reloadAccounts", t("重载账号", "Reload accounts")],
    ["restrictionRelease", t("释放风控连坐", "Release restriction")],
  ];
  return (
    <>
    <Card
      title={t("账号池", "Accounts")}
      sub={t("积分 · 签到 · 令牌到期 · 今日消耗", "Credits · check-in · token expiry · today's usage")}
      right={ov?.balance_refreshed_at ? <Chip tone="dim">{t("余额", "Balance")} {fmtDate(ov.balance_refreshed_at)}</Chip> : null}
    >
      {errNote}
      {ov ? (
        <div className="mb-3 grid grid-cols-4 gap-2 text-center">
          {[
            [t("健康", "Healthy"), `${num(ov.healthy)}/${num(ov.total) || accounts.length}`],
            [t("冷却", "Cooling"), fmt(ov.cooling)],
            [t("禁用", "Disabled"), fmt(ov.disabled)],
            [t("暂停", "Paused"), fmt(ov.paused)],
            [t("在途满", "In-flight full"), fmt(ov.in_flight_full)],
            [t("粘性会话", "Sticky"), fmt(ov.sticky_sessions)],
            ["Redis", String(ov.redis_mode ?? "—")],
            [t("余额刷新", "Balance refresh"), ov.balance_refresh_sec ? `${num(ov.balance_refresh_sec)}s` : "—"],
          ].map(([k, v]) => (
            <div key={k} className="cell rounded-2xl px-1 py-2.5">
              <div className="num truncate text-base font-semibold">{v}</div>
              <div className="text-xs text-[var(--dim)]">{k}</div>
            </div>
          ))}
        </div>
      ) : null}
      <div className="mb-3 flex flex-wrap gap-2">
        {bulk.map(([opName, label, primary]) => (
          <OpBtn key={opName} label={label} primary={primary} busy={isPending(opName)} onClick={() => runOp(opName, label)} />
        ))}
      </div>
      {accounts.length === 0 ? (
        <Empty text={t("暂无账号数据，点刷新拉取", "No account data yet — tap Refresh")} />
      ) : (
        <div className="flex flex-col gap-2.5">
          {accounts.map((a, i) => {
            const st = accountState(a);
            const pct = num(a.credits_total) > 0 ? (num(a.credits) / num(a.credits_total)) * 100 : 0;
            const personal = !a.enterprise && !a.api_key;
            const frozen = !!a.disabled || !!a.cooling;
            const name = a.remark || a.nickname || a.uid;
            const btn = (opName: string, label: string, extra?: OpExtra, opts?: { primary?: boolean; danger?: boolean }) => (
              <OpBtn
                key={opName + label}
                label={label}
                primary={opts?.primary}
                danger={opts?.danger}
                ariaLabel={t(`${name} ${label}`, `${label} ${name}`)}
                busy={isPending(opName, a.uid, extra)}
                onClick={() => runOp(opName, t(`${name} ${label}`, `${label} ${name}`), a.uid, extra)}
              />
            );
            return (
              <div key={a.uid ?? i} className="cell rounded-2xl p-3.5">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 shrink-0 rounded-[4px]" style={{ background: ACC_COLORS[i % ACC_COLORS.length] }} />
                  <span className="min-w-0 flex-1 truncate font-semibold">{name}</span>
                  {a.group ? <Chip tone="dim">{String(a.group)}</Chip> : null}
                  {a.realm ? <Chip tone="blue">{a.realm === "cn" ? t("国内", "CN") : a.realm === "global" ? t("国际", "Global") : String(a.realm)}</Chip> : null}
                  {a.enterprise ? <Chip tone="dim">{t("企业版", "Enterprise")}</Chip> : null}
                  {a.api_key ? <Chip tone="dim">API Key</Chip> : null}
                  <span className="shrink-0 text-[13px] font-semibold" style={{ color: st.tone === "ok" ? "var(--ok)" : st.tone === "warn" ? "var(--warn)" : st.tone === "bad" ? "var(--bad)" : "var(--dim)" }}>● {st.label}</span>
                </div>
                {a.remark && a.nickname ? <div className="mt-0.5 truncate text-xs text-[var(--dim)]">{a.nickname} · {String(a.uid).slice(0, 8)}</div> : null}
                <div className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="num text-[25px] leading-none font-semibold">{fmt(a.credits)}</span>
                  <span className="num text-sm text-[var(--dim)]">/ {fmt(a.credits_total)} {t("积分", "credits")}</span>
                  {num(a.credits_expiring) > 0 ? (
                    <span className="ml-auto">
                      <Chip tone="warn"><span className="num">{fmt(a.credits_earliest_remaining)} {t("分", "cr")} · {t(`${fmtDay(a.credits_earliest_expiry)} 到期`, `expires ${fmtDay(a.credits_earliest_expiry)}`)}</span></Chip>
                    </span>
                  ) : null}
                </div>
                <div className="mt-2">
                  <Bar value={pct} max={100} color={ACC_COLORS[i % ACC_COLORS.length]!} />
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {personal ? (
                    <span className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap" style={{ color: a.checkin_done ? "var(--ok)" : "var(--warn)" }}>{a.checkin_done ? t("✓ 今日已签到", "✓ Checked in today") : t("今日未签到", "Not checked in")}</span>
                  ) : null}
                  <Chip tone="dim">{t("今日已耗", "Spent today")} <span className="num">{fmt1(a.daily_credit_spent)}</span></Chip>
                  <Chip tone="dim">{t("令牌到期", "Token expires")} {fmtDay(a.access_expires)}</Chip>
                  {a.token_usage ? <Chip tone="dim">{t("请求", "Requests")} <span className="num">{fmt(a.token_usage.request_count)}</span> · {fmtK(a.token_usage.total_tokens)} tokens</Chip> : null}
                  {a.token_usage?.last_model ? <Chip tone="dim">{String(a.token_usage.last_model)}</Chip> : null}
                  {num(a.in_flight) > 0 ? <Chip tone="blue">{t("在途", "In flight")} {num(a.in_flight)}/{num(a.in_flight_max)}</Chip> : null}
                  {a.disabled_reason ? <Chip tone="bad">{String(a.disabled_reason)}</Chip> : null}
                  {Array.isArray(a.rate_limited_models) && a.rate_limited_models.length ? (
                    <Chip tone="warn">{t("模型限流", "Model limited")} {a.rate_limited_models.map((m: Any) => `${m.model}${m.reset_at ? `→${fmtDate(m.reset_at)}` : ""}`).join(", ")}</Chip>
                  ) : null}
                  {num(a.daily_credit_limit) > 0 ? <Chip tone={a.daily_credit_capped ? "bad" : "dim"}>{t("日预算", "Daily budget")} {fmt1(a.daily_credit_spent)}/{fmt1(a.daily_credit_limit)}{a.daily_credit_capped ? t(" 已达上限", " capped") : ""}</Chip> : null}
                  {num(a.latency_ewma) > 0 ? <Chip tone="dim">{t("首字节", "TTFB")} {fmt(a.latency_ewma)}ms</Chip> : null}
                  {a.reserve_blocked ? <Chip tone="warn">{t("保留积分停牌", "Reserve-blocked")} ≤{fmt(a.reserve_threshold)}</Chip> : null}
                  {num(a.session_dead_fails) > 0 ? <Chip tone="warn">{t("会话失效连败", "Session-dead fails")} {num(a.session_dead_fails)}</Chip> : null}
                  {a.renew_dead ? <Chip tone="bad">{t("续期已判死", "Renewal dead")}{a.renew_dead_kind ? ` ${a.renew_dead_kind}` : ""}</Chip> : null}
                  {num(a.priority) > 0 ? <Chip tone="dim">{t("优先级", "Priority")} {num(a.priority)}</Chip> : null}
                  {num(a.share) > 0 ? <Chip tone="dim">{t("份额", "Share")} {fmt1(a.share)}</Chip> : null}
                  {num(a.success_count) > 0 || num(a.err_total) > 0 ? <Chip tone="dim">{t("成功", "OK")} {fmt(a.success_count)} · {t("错误", "Err")} {fmt(a.err_total)}</Chip> : null}
                  {a.last_success ? <Chip tone="dim">{t("上次成功", "Last OK")} {fmtDate(a.last_success)}</Chip> : null}
                  {a.last_err ? <Chip tone="dim">{t("上次错误", "Last err")} {fmtDate(a.last_err)}</Chip> : null}
                  {a.cool_kind ? <Chip tone="warn">{t("冷却类型", "Cool kind")} {String(a.cool_kind)}{a.until ? ` →${fmtDate(a.until)}` : ""}</Chip> : null}
                  {a.reason ? <Chip tone="dim">{String(a.reason)}</Chip> : null}
                  {num(a.breaker_fails) > 0 ? <Chip tone="warn">{t("熔断连败", "Breaker fails")} {num(a.breaker_fails)}{a.breaker_until ? ` →${fmtDate(a.breaker_until)}` : ""}</Chip> : null}
                  {a.degrade_until && new Date(a.degrade_until).getTime() > Date.now() ? <Chip tone="warn">{t("降权至", "Degraded until")} {fmtDate(a.degrade_until)}</Chip> : null}
                  {a.domain ? <Chip tone="dim">{String(a.domain)}</Chip> : null}
                  {a.disabled && num(a.credits_raw) > 0 ? <Chip tone="dim">{t("禁用前余额", "Balance before disable")} {fmt(a.credits_raw)}</Chip> : null}
                  {a.disabled_at ? <Chip tone="dim">{t("禁用时间", "Disabled at")} {fmtDate(a.disabled_at)}</Chip> : null}
                </div>
                {Array.isArray(a.credits_expiry_buckets) && a.credits_expiry_buckets.length ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {a.credits_expiry_buckets.map((b: Any, j: number) => (
                      <Chip key={j} tone="warn"><span className="num">{fmt(b.remain)} {t("分", "cr")} · {b.date ?? fmtDay(b.expires_at)} {t("到期", "expires")}</span></Chip>
                    ))}
                  </div>
                ) : null}
                {Array.isArray(a.model_costs) && a.model_costs.length ? (
                  <div className="num mt-2 text-xs text-[var(--dim)]">
                    {t("模型成本（分/1k）", "Model cost (cr/1k)")}: {a.model_costs.slice(0, 6).map((m: Any) => `${m.model} ${fmt1(m.cost_per_1k)}`).join(" · ")}
                  </div>
                ) : null}
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {personal ? btn("checkin", a.checkin_done ? t("已签", "Checked in") : t("签到", "Check in")) : null}
                  {btn("balance", a.enterprise ? t("额度", "Quota") : t("刷新余额", "Refresh balance"))}
                  {personal ? btn("travel", t("旅行", "Travel")) : null}
                  {frozen ? btn("probeBan", t("探活", "Probe")) : null}
                  {a.cooling ? btn("clearCooldown", t("解冷却", "Clear cooldown")) : null}
                  {frozen
                    ? btn("revive", t("解冻", "Revive"), undefined, { primary: true })
                    : a.paused
                      ? btn("resume", t("恢复选号", "Resume"), undefined, { primary: true })
                      : btn("pause", t("暂停选号", "Pause"))}
                  {!a.disabled
                    ? btn("disable", t("禁用", "Disable"), { confirm: t("禁用后该账号不再参与选号，保号任务默认也跳过，需手动解冻恢复。只是临时让位请用「暂停选号」。确认禁用？", "A disabled account leaves rotation and keepalive tasks until manually revived. Use Pause for a temporary break. Disable anyway?") })
                    : null}
                  <OpBtn
                    label={t("模型开关", "Model toggle")}
                    ariaLabel={t(`${name} 模型开关`, `Model toggle ${name}`)}
                    onClick={() => setToggleUid(toggleUid === a.uid ? null : a.uid)}
                  />
                  <OpBtn
                    label={t("备注/分组", "Remark/Group")}
                    ariaLabel={t(`${name} 备注分组`, `Remark and group ${name}`)}
                    onClick={() => {
                      if (editUid === a.uid) setEditUid(null);
                      else { setEditUid(a.uid); setRemark(a.remark ?? ""); setGroup(a.group ?? ""); }
                    }}
                  />
                  {btn("remove", t("移除", "Remove"), { confirm: t("移除账号将删除池状态与凭证文件，且不可恢复。确认移除？", "Removing deletes the pool state and credential file irreversibly. Remove anyway?") }, { danger: true })}
                </div>
                {editUid === a.uid ? (
                  <div className="mt-2.5 flex flex-col gap-2">
                    <div className="flex gap-2">
                      <input aria-label={t("备注", "Remark")} value={remark} onChange={(e) => setRemark(e.target.value)} placeholder={t("备注（空=清除）", "Remark (empty clears)")} className="min-w-0 flex-1 rounded-full bg-[var(--surface)] px-3.5 py-2 text-sm outline-none placeholder:text-[var(--dim)]" />
                      <OpBtn label={t("保存备注", "Save remark")} primary busy={isPending("remark", a.uid, { value: remark })} onClick={() => runOp("remark", t(`${name} 保存备注`, `Save remark ${name}`), a.uid, { value: remark })} />
                    </div>
                    <div className="flex gap-2">
                      <input aria-label={t("分组", "Group")} value={group} onChange={(e) => setGroup(e.target.value)} placeholder={t("分组（空=取消分组）", "Group (empty clears)")} className="min-w-0 flex-1 rounded-full bg-[var(--surface)] px-3.5 py-2 text-sm outline-none placeholder:text-[var(--dim)]" />
                      <OpBtn label={t("保存分组", "Save group")} primary busy={isPending("group", a.uid, { value: group })} onClick={() => runOp("group", t(`${name} 保存分组`, `Save group ${name}`), a.uid, { value: group })} />
                    </div>
                  </div>
                ) : null}
                {toggleUid === a.uid ? (
                  <div className="mt-2.5 flex flex-col gap-2">
                    <div className="flex flex-wrap gap-2">
                      <input aria-label={t("模型名", "Model name")} value={toggleModel} onChange={(e) => setToggleModel(e.target.value)} placeholder={t("模型名，如 gpt-5（可带 cn:/global: 前缀）", "Model name, e.g. gpt-5")} className="num min-w-0 flex-1 rounded-full bg-[var(--surface)] px-3.5 py-2 text-sm outline-none placeholder:text-[var(--dim)]" />
                      <OpBtn
                        label={t("关闭该模型", "Turn model off")}
                        danger
                        disabled={!toggleModel.trim()}
                        busy={isPending("modelToggle", a.uid, { value: toggleModel.trim(), flag: true })}
                        onClick={() => runOp("modelToggle", t(`${name} 关闭模型 ${toggleModel.trim()}`, `Turn off ${toggleModel.trim()} for ${name}`), a.uid, { value: toggleModel.trim(), flag: true, onData: (d) => { const list = (d as Any)?.list; if (Array.isArray(list)) setOffLists((p) => ({ ...p, [a.uid]: list })); } })}
                      />
                      <OpBtn
                        label={t("恢复该模型", "Turn model on")}
                        primary
                        disabled={!toggleModel.trim()}
                        busy={isPending("modelToggle", a.uid, { value: toggleModel.trim(), flag: false })}
                        onClick={() => runOp("modelToggle", t(`${name} 恢复模型 ${toggleModel.trim()}`, `Turn on ${toggleModel.trim()} for ${name}`), a.uid, { value: toggleModel.trim(), flag: false, onData: (d) => { const list = (d as Any)?.list; if (Array.isArray(list)) setOffLists((p) => ({ ...p, [a.uid]: list })); } })}
                      />
                    </div>
                    {(offLists[a.uid] ?? []).length ? (
                      <div className="flex flex-wrap gap-1.5">
                        <span className="text-[13px] text-[var(--dim)]">{t("已手动关闭", "Manually off")}:</span>
                        {(offLists[a.uid] ?? []).map((m: Any, j: number) => (
                          <Chip key={j} tone="bad">{String(m.model ?? m)}{m.note ? ` · ${m.note}` : ""}{m.since ? ` · ${m.since}` : ""}</Chip>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[13px] text-[var(--dim)]">{t("手动关闭是永久意图，自动机制不会恢复；开关后这里显示该账号已关闭清单。", "Manual off is permanent intent; after toggling, the off list shows here.")}</p>
                    )}
                  </div>
                ) : null}
                <AllFields data={a} />
              </div>
            );
          })}
        </div>
      )}
      {ov?.model_fallback && Object.keys(ov.model_fallback).length ? <AllFields data={ov.model_fallback} label={t("模型降级路由表", "Model fallback table")} /> : null}
      {ov?.model_locks ? <AllFields data={ov.model_locks} label={t("模型锁", "Model locks")} /> : null}
      {ov?.reload ? <AllFields data={ov.reload} label={t("账号重载状态", "Reload status")} /> : null}
      {ov?.rescue_today ? <AllFields data={ov.rescue_today} label={t("今日救援", "Rescue today")} /> : null}
      {ov?.proxy_pool ? <AllFields data={ov.proxy_pool} label={t("代理池概览", "Proxy pool summary")} /> : null}
    </Card>
    <DeviceTokenCard dt={S.deviceToken} runOp={runOp} isPending={isPending} />
    <Card
      title={t("账号转移备份", "Transfer Backups")}
      sub={t("导入前自动留的批次快照，只读列表；回滚会还原凭据与池状态", "Batch snapshots taken before imports; rollback restores credentials and pool state")}
      right={<OpBtn label={t("刷新备份", "Refresh backups")} onClick={() => void fetchExtra(["transferBackups"])} />}
    >
      {backups.length === 0 ? (
        <Empty text={t("暂无转移备份", "No transfer backups")} />
      ) : (
        <div className="flex flex-col gap-2">
          {backups.map((b, i) => (
            <div key={b.backup_id ?? i} className="cell flex flex-wrap items-center gap-2 rounded-2xl p-3.5 text-sm">
              <span className="num min-w-0 flex-1 truncate font-semibold">{String(b.backup_id)}</span>
              {b.operation ? <Chip tone="dim">{String(b.operation)}</Chip> : null}
              <Chip tone="dim">{t(`${num(b.accounts)} 个账号`, `${num(b.accounts)} accounts`)}</Chip>
              <span className="num text-xs text-[var(--dim)]">{fmtDate(b.created_at)}</span>
              {b.rolled_back ? (
                <Chip tone="dim">{t("已回滚", "Rolled back")}</Chip>
              ) : (
                <OpBtn
                  label={t("回滚", "Rollback")}
                  danger
                  ariaLabel={t(`回滚备份 ${b.backup_id}`, `Rollback backup ${b.backup_id}`)}
                  busy={isPending("transferRollback", undefined, { code: String(b.backup_id) })}
                  onClick={() => runOp("transferRollback", t(`回滚备份 ${b.backup_id}`, `Rollback backup ${b.backup_id}`), undefined, { code: String(b.backup_id), confirm: t("回滚将还原该批次导入前的凭据文件、池成员与分组/备注，新建账号会被移除。确认回滚？", "Rollback restores credentials, pool membership, groups and remarks from before that import; newly created accounts are removed. Continue?") })}
                />
              )}
            </div>
          ))}
        </div>
      )}
      <p className="mt-3 text-[13px] text-[var(--dim)]">{t("登录、导入、导出、添加 API Key 涉及凭证进出，不在本面板开放，请回原面板操作。", "Login, import, export and adding API keys move credentials and stay in the original panel.")}</p>
    </Card>
    </>
  );
}

function UsageSection({ S, errNote, usageHours, pickUsageHours, runOp, isPending }: { S: Any; errNote: ReactNode; usageHours: number; pickUsageHours: (h: number) => void; runOp: RunOp; isPending: IsPending }) {
  const usage = S.usage;
  const tot = usage?.totals ?? {};
  const byModel: Any[] = Array.isArray(usage?.by_model) ? [...usage.by_model].sort((x, y) => num(y.credits) - num(x.credits)) : [];
  const byAccount: Any[] = Array.isArray(usage?.by_account) ? usage.by_account : [];
  const series: Any[] = Array.isArray(usage?.series) ? usage.series : [];
  const maxCredits = Math.max(1, ...byModel.map((m) => num(m.credits)));
  const maxReq = Math.max(1, ...series.map((s) => num(s.requests)));
  const rangeLabel = usageHours <= 24 ? t("近 24 小时", "Last 24 hours") : usageHours <= 72 ? t("近 3 天", "Last 3 days") : usageHours <= 168 ? t("近 7 天", "Last 7 days") : t("近 30 天", "Last 30 days");
  const cacheRows: Any[] = Array.isArray(S.cacheStats?.data) ? S.cacheStats.data : Array.isArray(S.cacheStats?.data?.models) ? S.cacheStats.data.models : [];
  const byRealm: Any[] = Array.isArray(usage?.by_realm) ? usage.by_realm : [];
  const creditByAccount: Any[] = Array.isArray(usage?.credit_by_account) ? usage.credit_by_account : [];
  const creditByModel: Any[] = Array.isArray(usage?.credit_by_model) ? usage.credit_by_model : [];
  const conv = S.conversations;
  const convRows: Any[] = Array.isArray(conv?.conversations) ? conv.conversations : [];
  const creditEntries: Any[] = Array.isArray(S.creditHistory?.entries) ? S.creditHistory.entries : [];
  return (
    <>
      <Card
        title={t("用量", "Usage")}
        sub={usage?.since ? `${rangeLabel} · ${t("自", "since")} ${fmtDate(usage.since)}` : rangeLabel}
        right={<OpBtn label={t("立即落盘", "Save now")} busy={isPending("usageSave")} onClick={() => runOp("usageSave", t("用量落盘", "Save usage"))} />}
      >
        {errNote}
        <div className="mb-3">
          <Seg
            ariaLabel={t("用量时间范围", "Usage range")}
            value={usageHours}
            onPick={pickUsageHours}
            options={[
              { v: 24, label: t("24 小时", "24h") },
              { v: 72, label: t("3 天", "3d") },
              { v: 168, label: t("7 天", "7d") },
              { v: 720, label: t("30 天", "30d") },
            ]}
          />
        </div>
        {!usage ? (
          <Empty text={t("暂无用量数据", "No usage data yet")} />
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                [t("请求", "Requests"), fmt(tot.requests)],
                [t("错误", "Errors"), fmt(tot.errors)],
                [t("积分消耗", "Credits used"), fmt1(tot.credits)],
                [t("总 Tokens", "Total tokens"), fmtK(tot.total_tokens)],
                [t("缓存命中", "Cache hit"), `${fmt1(tot.cache_hit_rate)}%`],
                [t("平均延迟", "Avg latency"), `${fmt1(num(tot.avg_latency_ms) / 1000)}s`],
                [t("输入 Tokens", "Prompt tokens"), fmtK(tot.prompt_tokens)],
                [t("输出 Tokens", "Completion tokens"), fmtK(tot.completion_tokens)],
                [t("缓存命中 Tokens", "Cache-hit tokens"), fmtK(tot.cache_hit_tokens)],
                [t("平均吐字", "Avg TPS"), `${fmt1(tot.avg_tokens_per_second)}/s`],
                [t("积分样本", "Credit samples"), fmt(tot.credit_samples)],
                [t("每百万 Tokens 积分", "Credits / 1M tokens"), fmt1(tot.credits_per_1m_tokens)],
              ].map(([k, v]) => (
                <div key={k} className="cell rounded-2xl px-1 py-3">
                  <div className="num text-lg font-semibold">{v}</div>
                  <div className="mt-0.5 text-xs text-[var(--dim)]">{k}</div>
                </div>
              ))}
            </div>
            {series.length > 1 ? (
              <>
                <div className="mt-4 mb-1.5 text-[13px] font-semibold text-[var(--dim)]">{t("每小时请求", "Requests per hour")}</div>
                <div className="flex h-16 items-end gap-[2px]" role="img" aria-label={t("每小时请求量柱状图", "Hourly requests chart")}>
                  {series.slice(-48).map((s, i) => (
                    <div
                      key={i}
                      className="min-w-[3px] flex-1 rounded-t"
                      style={{ height: `${Math.max(4, (num(s.requests) / maxReq) * 100)}%`, background: num(s.errors) > num(s.requests) / 2 ? "var(--bad)" : "var(--accent)" }}
                      title={t(`${s.t} 请求 ${num(s.requests)} 错误 ${num(s.errors)}`, `${s.t} · ${num(s.requests)} requests · ${num(s.errors)} errors`)}
                    />
                  ))}
                </div>
              </>
            ) : null}
          </>
        )}
      </Card>
      {byAccount.length ? (
        <Card title={t("按账号", "By account")}>
          <div className="flex flex-col gap-2">
            {byAccount.map((a, i) => (
              <div key={a.key ?? i} className="flex items-center gap-2 text-sm">
                <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: ACC_COLORS[i % ACC_COLORS.length] }} />
                <span className="min-w-0 flex-1 truncate font-semibold">{a.extra ?? a.key}</span>
                <span className="num text-[var(--dim)]">{fmt(a.requests)} {t("请求", "req")} · {fmtK(a.total_tokens)} tok</span>
                <span className="num w-16 text-right font-semibold">{fmt1(a.credits)} {t("分", "cr")}</span>
              </div>
            ))}
          </div>
        </Card>
      ) : null}
      {byModel.length ? (
        <Card title={t("按模型", "By model")} sub={t("按积分消耗排序", "Sorted by credits used")}>
          <div className="flex flex-col gap-2.5">
            {byModel.slice(0, 15).map((m, i) => (
              <div key={m.key ?? i}>
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm">
                  <span className="min-w-0 flex-1 truncate font-semibold">{m.key}</span>
                  <span className="num text-xs text-[var(--dim)]">{fmt(m.requests)} {t("请求", "req")} · {fmtK(m.total_tokens)} tok · {t("缓存", "cache")} {fmt1(m.cache_hit_rate)}%</span>
                  <span className="num w-16 text-right font-semibold">{fmt1(m.credits)} {t("分", "cr")}</span>
                </div>
                <div className="mt-1"><Bar value={num(m.credits)} max={maxCredits} color={ACC_COLORS[i % ACC_COLORS.length]!} /></div>
              </div>
            ))}
          </div>
        </Card>
      ) : null}
      {byRealm.length ? (
        <Card title={t("按域", "By realm")}>
          <div className="flex flex-col gap-2">
            {byRealm.map((r, i) => (
              <div key={r.key ?? i} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm">
                <span className="min-w-0 flex-1 truncate font-semibold">{r.key === "cn" ? t("国内", "CN") : r.key === "global" ? t("国际", "Global") : String(r.key)}</span>
                <span className="num text-xs text-[var(--dim)]">{fmt(r.requests)} {t("请求", "req")} · {t("错误", "err")} {fmt(r.errors)} · {fmtK(r.total_tokens)} tok · {t("缓存", "cache")} {fmt1(r.cache_hit_rate)}% · {fmt1(num(r.avg_latency_ms) / 1000)}s</span>
                <span className="num w-16 text-right font-semibold">{fmt1(r.credits)} {t("分", "cr")}</span>
              </div>
            ))}
          </div>
          {usage ? (
            <p className="num mt-3 text-xs text-[var(--dim)]">
              {t("统计桶", "Buckets")} {fmt(usage.buckets)} · {t("用量文件", "Usage file")} {fmtK(usage.file_bytes)}B
              {usage.window_from ? ` · ${fmtDate(usage.window_from)} → ${fmtDate(usage.window_to)}` : ""}
              {usage.generated ? ` · ${t("生成于", "generated")} ${fmtDate(usage.generated)}` : ""}
              {num(usage.failed_flushes) > 0 ? ` · ${t("落盘失败", "flush failures")} ${num(usage.failed_flushes)}` : ""}
            </p>
          ) : null}
          {usage?.last_error ? <p className="mt-1 text-[13px] font-semibold text-[var(--bad)]">{String(usage.last_error)}</p> : null}
        </Card>
      ) : null}
      {creditByAccount.length || creditByModel.length ? (
        <Card title={t("积分消耗明细", "Credit breakdown")} sub={t("实测扣费口径（有 credit 样本的请求）", "Measured charges only (requests with credit samples)")}>
          {creditByAccount.length ? (
            <>
              <div className="mb-1.5 text-[13px] font-semibold text-[var(--dim)]">{t("按账号", "By account")}</div>
              <div className="flex flex-col gap-1.5 text-sm">
                {creditByAccount.map((r, i) => (
                  <div key={r.key ?? i} className="flex flex-wrap items-baseline gap-x-2">
                    <span className="min-w-0 flex-1 truncate font-semibold">{r.nickname ?? r.key}</span>
                    <span className="num text-xs text-[var(--dim)]">{fmt(r.requests)} {t("请求", "req")} · {t("样本", "samples")} {fmt(r.credit_samples)} · {fmtK(r.credit_tokens)} tok · {fmt1(r.credits_per_1m_tokens)} {t("分/百万", "cr/1M")}</span>
                    <span className="num w-16 text-right font-semibold">{fmt1(r.credits)} {t("分", "cr")}</span>
                  </div>
                ))}
              </div>
            </>
          ) : null}
          {creditByModel.length ? (
            <>
              <div className="mt-3 mb-1.5 text-[13px] font-semibold text-[var(--dim)]">{t("按模型", "By model")}</div>
              <div className="flex flex-col gap-1.5 text-sm">
                {creditByModel.slice(0, 15).map((r, i) => (
                  <div key={`${r.key}-${r.rate ?? ""}-${i}`} className="flex flex-wrap items-baseline gap-x-2">
                    <span className="min-w-0 flex-1 truncate font-semibold">{r.key}{r.rate ? <span className="text-[var(--dim)]"> ×{r.rate}</span> : null}</span>
                    <span className="num text-xs text-[var(--dim)]">{fmt(r.requests)} {t("请求", "req")} · {t("样本", "samples")} {fmt(r.credit_samples)} · {fmt1(r.credits_per_1m_tokens)} {t("分/百万", "cr/1M")}</span>
                    <span className="num w-16 text-right font-semibold">{fmt1(r.credits)} {t("分", "cr")}</span>
                  </div>
                ))}
              </div>
            </>
          ) : null}
        </Card>
      ) : null}
      <Card
        title={t("会话消耗", "Conversations")}
        sub={conv ? (conv.enabled ? t(`共 ${fmt(conv.conversations_total)} 个会话 · 扫描 ${fmt(conv.scanned_events)} 条请求${conv.partial ? " · 部分扫描" : ""}`, `${fmt(conv.conversations_total)} conversations · ${fmt(conv.scanned_events)} requests scanned${conv.partial ? " · partial" : ""}`) : t("请求归档未开启，无会话数据", "Request archive is off — no conversation data")) : t("按会话归集一次对话花了多少", "How much one conversation cost")}
      >
        {convRows.length === 0 ? (
          <Empty text={conv && !conv.enabled ? t("归档未开启", "Archive off") : t("暂无会话数据", "No conversations yet")} />
        ) : (
          <div className="flex flex-col gap-2">
            {convRows.slice(0, 30).map((c, i) => (
              <div key={c.key ?? i} className="cell rounded-2xl p-3 text-sm">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="num min-w-0 flex-1 truncate font-semibold">{String(c.key).slice(0, 24)}</span>
                  {c.source ? <Chip tone="dim">{String(c.source)}</Chip> : null}
                  <span className="num font-semibold">{fmt1(c.credit)} {t("分", "cr")}</span>
                </div>
                <div className="num mt-1 text-xs text-[var(--dim)]">
                  {fmtDate(c.first_seen)} → {fmtDate(c.last_seen)} · {fmt(c.requests)} {t("请求", "req")} · {t("错误", "err")} {fmt(c.errors)} · {fmtK(c.total_tokens)} tok
                  {Array.isArray(c.models) && c.models.length ? ` · ${c.models.join(", ")}` : ""}
                  {Array.isArray(c.accounts) && c.accounts.length ? ` · ${c.accounts.join(", ")}` : ""}
                </div>
              </div>
            ))}
            {conv?.unattributed && num(conv.unattributed.requests) > 0 ? (
              <p className="num text-[13px] text-[var(--dim)]">{t("未归属会话", "Unattributed")}: {fmt(conv.unattributed.requests)} {t("请求", "req")} · {fmt1(conv.unattributed.credit)} {t("分", "cr")}</p>
            ) : null}
          </div>
        )}
      </Card>
      {creditEntries.length ? (
        <Card title={t("积分流水", "Credit history")} sub={t("余额变动记录（新到旧）", "Balance changes, newest first")}>
          <div className="flex flex-col gap-1.5 text-sm">
            {creditEntries.slice(0, 30).map((e, i) => (
              <div key={i} className="flex flex-wrap items-baseline gap-x-2">
                <span className="num shrink-0 text-xs text-[var(--dim)]">{fmtDate(e.time)}</span>
                <span className="min-w-0 flex-1 truncate font-semibold">{e.nickname ?? String(e.uid ?? "").slice(0, 8)}</span>
                <span className="num text-xs text-[var(--dim)]">{fmt(e.before)} → {fmt(e.after)}</span>
                <span className="num w-16 text-right font-semibold" style={{ color: num(e.delta) < 0 ? "var(--bad)" : "var(--ok)" }}>{signed(num(e.delta))}</span>
              </div>
            ))}
          </div>
        </Card>
      ) : null}
      {cacheRows.length ? (
        <Card title={t("模型缓存统计", "Model cache stats")} sub={t("缓存存活样本与建议 TTL", "Cache lifetime samples & suggested TTL")}>
          <div className="flex flex-col gap-1.5 text-sm">
            {cacheRows.slice(0, 12).map((r: Any, i: number) => (
              <div key={r.model ?? i} className="flex items-baseline gap-2">
                <span className="min-w-0 flex-1 truncate font-semibold">{r.model ?? r.name ?? `—`}</span>
                <span className="num text-xs text-[var(--dim)]">
                  {r.samples !== undefined ? `${t("样本", "samples")} ${fmt(r.samples)} · ` : ""}
                  {r.suggested_ttl_sec !== undefined ? `TTL ${fmt(r.suggested_ttl_sec)}s` : r.ttl_sec !== undefined ? `TTL ${fmt(r.ttl_sec)}s` : ""}
                </span>
              </div>
            ))}
          </div>
        </Card>
      ) : null}
    </>
  );
}

function PackagesSection({ packages, errNote }: { packages: Any; errNote: ReactNode }) {
  const accs: Any[] = Array.isArray(packages?.accounts) ? packages.accounts : [];
  return (
    <Card title={t("积分构成", "Credit Packs")} sub={t("每个账号的积分包与到期时间", "Credit packs and expiry per account")}>
      {errNote}
      {accs.length === 0 ? (
        <Empty text={t("暂无积分包数据", "No credit pack data yet")} />
      ) : (
        <div className="flex flex-col gap-3">
          {accs.map((a, i) => (
            <div key={a.uid ?? i} className="cell rounded-2xl p-3.5">
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="h-3 w-3 rounded-[4px]" style={{ background: ACC_COLORS[i % ACC_COLORS.length] }} />
                <span className="flex-1 truncate font-semibold">{a.nickname}</span>
                {a.realm ? <Chip tone="blue">{a.realm === "cn" ? t("国内", "CN") : t("国际", "Global")}</Chip> : null}
                {a.plan && a.plan !== "unknown" ? <Chip tone="dim">{String(a.plan)}</Chip> : null}
                <span className="num font-semibold">{fmt(a.remain)}</span>
                <span className="num text-sm text-[var(--dim)]">/ {fmt(a.size)}</span>
              </div>
              {a.plan_evidence ? <p className="mt-1 text-xs text-[var(--dim)]">{t("套餐依据", "Plan evidence")}: {String(a.plan_evidence)}</p> : null}
              {a.error ? <p className="mt-1 text-[13px] font-semibold text-[var(--bad)]">{String(a.error)}</p> : null}
              <div className="mt-2 flex flex-col gap-2">
                {(Array.isArray(a.packages) ? a.packages : []).map((p: Any, j: number) => {
                  const exp = p.expires_at ? new Date(num(p.expires_at)) : null;
                  const days = exp ? Math.ceil((exp.getTime() - Date.now()) / 86400000) : null;
                  return (
                    <div key={j}>
                      <div className="flex items-baseline gap-2 text-[13px]">
                        <span className="min-w-0 flex-1 truncate">{p.name}</span>
                        <span className="num font-semibold">{fmt(p.remain)}/{fmt(p.size)}</span>
                        {days !== null ? (
                          <Chip tone={days <= 7 ? "bad" : days <= 30 ? "warn" : "dim"}>{days > 365 ? t(`${Math.floor(days / 365)} 年后到期`, `expires in ${Math.floor(days / 365)}y`) : t(`${days} 天后到期`, `expires in ${days}d`)}</Chip>
                        ) : null}
                      </div>
                      <div className="mt-1"><Bar value={num(p.remain)} max={Math.max(1, num(p.size))} color={ACC_COLORS[i % ACC_COLORS.length]!} /></div>
                      <div className="num mt-1 text-xs text-[var(--dim)]">
                        {t("已用", "Used")} {fmt(p.used)}
                        {p.created_at ? ` · ${t("发放", "granted")} ${fmtDay(p.created_at)}` : ""}
                        {p.end_time ? ` · ${t("周期结束", "cycle ends")} ${fmtDay(p.end_time)}` : ""}
                        {p.package_code ? ` · ${p.package_code}` : ""}
                        {p.sub_product_code ? ` · ${p.sub_product_code}` : ""}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function BalhistSection({ balhist, errNote, days, pickDays }: { balhist: Any; errNote: ReactNode; days: number; pickDays: (d: number) => void }) {
  const series: Any[] = Array.isArray(balhist?.series) ? balhist.series : [];
  return (
    <Card
      title={t("余额趋势", "Balance Trend")}
      sub={t(`近 ${days} 天 · 每账号一条线`, `Last ${days} days · one line per account`)}
      right={
        <Seg
          ariaLabel={t("余额趋势天数", "Balance trend days")}
          value={days}
          onPick={pickDays}
          options={[
            { v: 7, label: t("7 天", "7d") },
            { v: 14, label: t("14 天", "14d") },
            { v: 30, label: t("30 天", "30d") },
          ]}
        />
      }
    >
      {errNote}
      {series.length === 0 ? (
        <Empty text={t("暂无余额历史", "No balance history yet")} />
      ) : (
        <div className="flex flex-col gap-3">
          {series.map((s, i) => {
            const vals = (Array.isArray(s.points) ? s.points : []).map((p: Any) => num(p.c));
            const daily: Any[] = Array.isArray(s.daily) ? s.daily : [];
            return (
              <div key={s.uid ?? i} className="cell rounded-2xl p-3.5">
                <div className="flex items-baseline gap-2">
                  <span className="h-3 w-3 rounded-[4px]" style={{ background: ACC_COLORS[i % ACC_COLORS.length] }} />
                  <span className="flex-1 truncate font-semibold">{s.name}</span>
                  {s.realm ? <Chip tone="blue">{s.realm === "cn" ? t("国内", "CN") : t("国际", "Global")}</Chip> : null}
                  <span className="num text-lg font-semibold">{fmt(s.current)}</span>
                  <span className="num text-sm font-semibold" style={{ color: num(s.change) < 0 ? "var(--bad)" : "var(--ok)" }}>{signed(num(s.change))}</span>
                </div>
                <WaveChart values={vals} height={64} color={ACC_COLORS[i % ACC_COLORS.length]!} />
                <div className="num flex flex-wrap justify-between gap-x-3 gap-y-0.5 text-xs text-[var(--dim)]">
                  <span>{t("低", "Low")} {fmt(s.min)} · {t("高", "High")} {fmt(s.max)} · {vals.length} {t("个采样点", "samples")}</span>
                  {daily.length ? (
                    <span>{daily.map((d: Any) => `${String(d.day).slice(5)} ${signed(num(d.change))}`).join(" · ")}</span>
                  ) : null}
                </div>
                {daily.length ? (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-[13px] font-medium text-[var(--accent)]">{t("逐日明细", "Daily detail")}</summary>
                    <div className="mt-1.5 flex flex-col gap-1 text-sm">
                      {[...daily].reverse().map((d: Any, j: number) => (
                        <div key={j} className="flex flex-wrap items-baseline gap-x-2">
                          <span className="num shrink-0 text-[var(--dim)]">{String(d.day)}</span>
                          <span className="num flex-1 text-xs text-[var(--dim)]">
                            {d.open !== undefined ? `${t("开", "open")} ${fmt(d.open)} · ` : ""}
                            {d.close !== undefined ? `${t("收", "close")} ${fmt(d.close)} · ` : ""}
                            {d.min !== undefined ? `${t("低", "low")} ${fmt(d.min)} · ${t("高", "high")} ${fmt(d.max)}` : ""}
                          </span>
                          <span className="num font-semibold" style={{ color: num(d.change) < 0 ? "var(--bad)" : "var(--ok)" }}>{signed(num(d.change))}</span>
                        </div>
                      ))}
                    </div>
                  </details>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

function TasksSection({ S, runOp, isPending, errNote, fetchExtra }: { S: Any; runOp: RunOp; isPending: IsPending; errNote: ReactNode; fetchExtra: (names: string[]) => Promise<void> }) {
  const tasks = S.tasks;
  const accs: Any[] = Array.isArray(tasks?.accounts) ? tasks.accounts : [];
  const queue = S.tasksQueue;
  const campaign = S.campaign;
  const campAccs: Any[] = Array.isArray(campaign?.accounts) ? campaign.accounts : [];
  const readyUids = campAccs.filter((a) => Array.isArray(a.ready) && a.ready.length).map((a) => String(a.uid));
  const voucherAccs: Any[] = Array.isArray(S.vouchers?.accounts) ? S.vouchers.accounts : [];
  const jobs: Any[] = Array.isArray(S.tasksJobs?.jobs) ? S.tasksJobs.jobs : [];
  const history: Any[] = Array.isArray(S.tasksHistory?.items) ? S.tasksHistory.items : [];
  const [conc, setConc] = useState(1);
  const [histQ, setHistQ] = useState("");
  const shownHistory = history.filter((h) => !histQ || `${h.nickname} ${h.task} ${h.status} ${h.note}`.toLowerCase().includes(histQ.toLowerCase())).slice(0, 40);
  const jobTone = (s: string) => (s === "finished" ? "var(--ok)" : s === "error" || s === "interrupted" ? "var(--bad)" : s === "running" ? "var(--accent)" : "var(--dim)");
  return (
    <>
      <Card
        title={t("任务中心", "Tasks")}
        sub={tasks?.age_sec !== undefined ? t(`数据 ${fmtDur(tasks.age_sec)}前${tasks.refreshing ? " · 后台刷新中" : ""}`, `Data from ${fmtDur(tasks.age_sec)} ago${tasks.refreshing ? " · refreshing in background" : ""}`) : t("成长任务与奖励", "Growth tasks & rewards")}
        right={
          <div className="flex shrink-0 gap-2">
            <OpBtn label={t("扫描待办", "Scan pending")} busy={isPending("tasksScanAll")} onClick={() => runOp("tasksScanAll", t("扫描待办", "Scan pending"))} />
            <OpBtn
              label={t("执行全部待办", "Run all pending")}
              primary
              busy={isPending("tasksRunQueue", undefined, { num: conc })}
              onClick={() =>
                runOp("tasksRunQueue", t("执行全部待办", "Run all pending"), undefined, {
                  num: conc,
                  confirm: t(`扫描全部账号待办并排队执行（账号并发 ${conc}，账号内串行）。含真实对话的任务耗时较长，确认继续？`, `Scan all accounts and queue pending tasks (concurrency ${conc}). Some tasks run real chats and take a while. Continue?`),
                })
              }
            />
          </div>
        }
      >
        {errNote}
        <div className="mb-3 flex items-center gap-2 text-sm">
          <span className="text-[var(--dim)]">{t("队列并发", "Queue concurrency")}</span>
          <Seg ariaLabel={t("队列并发", "Queue concurrency")} value={conc} onPick={setConc} options={[1, 2, 3, 4].map((v) => ({ v, label: String(v) }))} />
          {queue?.running ? <Chip tone="blue">{t("队列执行中", "Queue running")}</Chip> : null}
        </div>
        {Array.isArray(queue?.items) && queue.items.length ? (
          <div className="mb-3 flex flex-col gap-1 text-[13px]">
            {queue.items.slice(0, 20).map((it: Any, i: number) => (
              <div key={i} className="flex items-baseline gap-2">
                <span className="min-w-0 flex-1 truncate">{it.nickname} · {it.title ?? it.code}</span>
                <span className="shrink-0 font-semibold" style={{ color: it.status === "done" ? "var(--ok)" : it.status === "error" ? "var(--bad)" : it.status === "running" ? "var(--accent)" : "var(--dim)" }}>{String(it.status)}</span>
              </div>
            ))}
          </div>
        ) : null}
        {accs.length === 0 ? (
          <Empty text={t("暂无任务数据", "No task data yet")} />
        ) : (
          <div className="flex flex-col gap-3">
            {accs.map((a, i) => (
              <div key={a.uid ?? i} className="cell rounded-2xl p-3.5">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-[4px]" style={{ background: ACC_COLORS[i % ACC_COLORS.length] }} />
                  <span className="flex-1 truncate font-semibold">{a.nickname}</span>
                  {num(a.claimable) > 0 ? <Chip tone="ok">{t("可领", "Claimable")} {num(a.claimable)}</Chip> : null}
                  {num(a.pending) > 0 ? <Chip tone="warn">{t("待办", "Pending")} {num(a.pending)}</Chip> : null}
                  <Chip tone="dim">{t("已领", "Claimed")} {num(a.claimed)}</Chip>
                </div>
                {a.error ? <p className="mt-1.5 text-[13px] font-semibold text-[var(--bad)]">{String(a.error)}</p> : null}
                <div className="mt-2 flex flex-col gap-1.5">
                  {(Array.isArray(a.tasks) ? a.tasks : []).map((task: Any, j: number) => {
                    const code = String(task.task_code ?? task.code ?? "");
                    const claimed = task.claimed || task.accept_status === "claimed";
                    const accepted = task.accept_status === "accepted";
                    return (
                      <div key={code || j} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                        <span className="min-w-0 flex-1 truncate" title={task.task_desc ?? task.description ?? ""}>{task.title ?? code}</span>
                        {num(task.credit) > 0 ? <span className="num text-xs font-semibold text-[var(--warn)]">+{fmt(task.credit)} {t("分", "cr")}</span> : null}
                        <Chip tone={claimed ? "ok" : task.claimable ? "warn" : accepted ? "blue" : "dim"}>
                          {claimed ? t("已领取", "Claimed") : task.claimable ? t("可领取", "Claimable") : accepted ? t(`进行中 ${num(task.current)}/${num(task.target)}`, `In progress ${num(task.current)}/${num(task.target)}`) : t("未接取", "Not accepted")}
                        </Chip>
                        {!claimed && code ? (
                          <span className="flex gap-1.5">
                            {!accepted && !task.claimable ? (
                              <OpBtn label={t("接取", "Accept")} ariaLabel={t(`${a.nickname} 接取 ${task.title ?? code}`, `Accept ${task.title ?? code}`)} busy={isPending("taskAccept", a.uid, { code })} onClick={() => runOp("taskAccept", t(`${task.title ?? code} 接取`, `Accept ${task.title ?? code}`), a.uid, { code })} />
                            ) : null}
                            {task.claimable ? (
                              <OpBtn label={t("领取", "Claim")} primary ariaLabel={t(`${a.nickname} 领取 ${task.title ?? code}`, `Claim ${task.title ?? code}`)} busy={isPending("taskClaim", a.uid, { code })} onClick={() => runOp("taskClaim", t(`${task.title ?? code} 领取`, `Claim ${task.title ?? code}`), a.uid, { code })} />
                            ) : null}
                            <OpBtn label={t("自动", "Auto")} ariaLabel={t(`${a.nickname} 自动 ${task.title ?? code}`, `Auto ${task.title ?? code}`)} busy={isPending("taskAuto", a.uid, { code })} onClick={() => runOp("taskAuto", t(`${task.title ?? code} 自动`, `Auto ${task.title ?? code}`), a.uid, { code })} />
                          </span>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
                <div className="mt-2.5 flex gap-2">
                  <OpBtn label={t("一键接取", "Accept all")} ariaLabel={t(`${a.nickname} 一键接取`, `Accept all for ${a.nickname}`)} busy={isPending("tasksAcceptAll", a.uid)} onClick={() => runOp("tasksAcceptAll", t(`${a.nickname} 一键接取`, `Accept all for ${a.nickname}`), a.uid)} />
                  <OpBtn label={t("一键自动", "Auto all")} ariaLabel={t(`${a.nickname} 一键自动`, `Auto all for ${a.nickname}`)} primary busy={isPending("tasksAutoAll", a.uid)} onClick={() => runOp("tasksAutoAll", t(`${a.nickname} 一键自动`, `Auto all for ${a.nickname}`), a.uid)} />
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
      <Card
        title={t("后台任务作业", "Background Jobs")}
        sub={S.tasksJobs ? t(`自动任务${S.tasksJobs.auto_enabled ? "已开启" : "未开启"} · 每账号最新一条作业`, `Auto tasks ${S.tasksJobs.auto_enabled ? "on" : "off"} · latest job per account`) : t("后台自动执行的结果", "Background auto-run results")}
        right={<OpBtn label={t("刷新作业", "Refresh jobs")} onClick={() => void fetchExtra(["tasksJobs", "tasksHistory"])} />}
      >
        {jobs.length === 0 ? (
          <Empty text={t("暂无后台作业记录", "No background jobs yet")} />
        ) : (
          <div className="flex flex-col gap-2">
            {jobs.map((job, i) => (
              <div key={job.id ?? i} className="cell rounded-2xl p-3.5 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 flex-1 truncate font-semibold">{job.nickname ?? String(job.uid ?? "").slice(0, 8)}</span>
                  {job.realm ? <Chip tone="blue">{job.realm === "cn" ? t("国内", "CN") : t("国际", "Global")}</Chip> : null}
                  {job.trigger ? <Chip tone="dim">{String(job.trigger)}</Chip> : null}
                  <span className="shrink-0 font-semibold" style={{ color: jobTone(String(job.status)) }}>● {String(job.status)}</span>
                </div>
                <div className="num mt-1 text-xs text-[var(--dim)]">
                  {t("进度", "Progress")} {num(job.completed)}/{num(job.total)}
                  {job.current_task ? ` · ${t("当前", "now")} ${job.current_task}` : ""}
                  {` · ${t("开始", "started")} ${fmtDate(job.started_at)} · ${t("更新", "updated")} ${fmtDate(job.updated_at)}`}
                  {job.finished_at ? ` · ${t("完成", "finished")} ${fmtDate(job.finished_at)}` : ""}
                </div>
                {num(job.total) > 0 ? <div className="mt-1.5"><Bar value={num(job.completed)} max={num(job.total)} color="var(--accent)" /></div> : null}
                {job.message ? <p className="mt-1 text-[13px]">{String(job.message)}</p> : null}
                {job.error ? <p className="mt-1 text-[13px] font-semibold text-[var(--bad)]">{String(job.error)}</p> : null}
                {Array.isArray(job.results) && job.results.length ? (
                  <details className="mt-1.5">
                    <summary className="cursor-pointer text-[13px] font-medium text-[var(--accent)]">{t(`逐项结果（${job.results.length}）`, `Item results (${job.results.length})`)}</summary>
                    <div className="mt-1 flex flex-col gap-1 text-[13px]">
                      {job.results.map((r: Any, j: number) => (
                        <div key={j} className="flex flex-wrap items-baseline gap-x-2">
                          <span className="min-w-0 flex-1 truncate">{String(r.title ?? r.task ?? r.code ?? `#${j + 1}`)}</span>
                          <span className="num text-xs text-[var(--dim)]">{String(r.status ?? (r.ok ? "ok" : ""))}{r.note ? ` · ${r.note}` : ""}{r.error ? ` · ${r.error}` : ""}</span>
                        </div>
                      ))}
                    </div>
                  </details>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </Card>
      <Card title={t("任务历史", "Task History")} sub={S.tasksHistory ? t(`最近 ${fmt(S.tasksHistory.count)} 条执行记录`, `Latest ${fmt(S.tasksHistory.count)} runs`) : t("任务执行记录", "Task run records")}>
        {S.tasksHistory?.error ? <p className="mb-2 text-[13px] font-semibold text-[var(--bad)]">{String(S.tasksHistory.error)}</p> : null}
        <input
          aria-label={t("搜索任务历史", "Search task history")}
          value={histQ}
          onChange={(e) => setHistQ(e.target.value)}
          placeholder={t("搜索账号 / 任务 / 状态", "Search account / task / status")}
          className="cell mb-3 w-full rounded-full px-4 py-2.5 text-sm outline-none placeholder:text-[var(--dim)]"
        />
        {shownHistory.length === 0 ? (
          <Empty text={t("暂无任务历史", "No task history yet")} />
        ) : (
          <div className="flex flex-col gap-1.5 text-sm">
            {shownHistory.map((h, i) => (
              <div key={i} className="flex flex-wrap items-baseline gap-x-2">
                <span className="num shrink-0 text-xs text-[var(--dim)]">{fmtDate(h.ts)}</span>
                <span className="min-w-0 flex-1 truncate"><span className="font-semibold">{h.nickname ?? String(h.uid ?? "").slice(0, 8)}</span> · {String(h.task)}</span>
                {h.trigger ? <span className="text-xs text-[var(--dim)]">{String(h.trigger)}</span> : null}
                <span className="shrink-0 text-[13px] font-semibold" style={{ color: h.ok ? "var(--ok)" : "var(--bad)" }}>{String(h.status ?? (h.ok ? "ok" : "error"))}</span>
                {h.note ? <span className="w-full truncate text-xs text-[var(--dim)]" title={String(h.note)}>{String(h.note)}</span> : null}
              </div>
            ))}
          </div>
        )}
      </Card>
      <Card
        title={t("运营活动", "Campaign")}
        sub={campaign ? t(`${num(campaign.accounts_ready)} 个账号有可领奖励`, `${num(campaign.accounts_ready)} accounts have claimable rewards`) : t("活动进度与领奖", "Campaign progress & rewards")}
        right={
          <div className="flex shrink-0 gap-2">
            <OpBtn label={t("刷新活动", "Refresh")} onClick={() => void fetchExtra(["campaign", "vouchers"])} />
            <OpBtn
              label={t("一键领奖", "Claim all")}
              primary
              disabled={readyUids.length === 0}
              busy={isPending("campaignClaim", undefined, { list: readyUids })}
              onClick={() => runOp("campaignClaim", t("活动一键领奖", "Claim campaign rewards"), undefined, { list: readyUids, confirm: t(`为 ${readyUids.length} 个账号领取已达标的活动奖励，确认继续？`, `Claim ready campaign rewards for ${readyUids.length} accounts?`) })}
            />
          </div>
        }
      >
        {campAccs.length === 0 ? (
          <Empty text={t("暂无活动数据，点刷新活动拉取", "No campaign data — tap Refresh")} />
        ) : (
          <div className="flex flex-col gap-2 text-sm">
            {campAccs.map((a, i) => (
              <div key={a.uid ?? i}>
                <div className="flex items-baseline gap-2">
                  <span className="min-w-0 flex-1 truncate font-semibold">{a.nickname}</span>
                  {a.error ? <span className="truncate text-xs text-[var(--dim)]">{String(a.error)}</span> : null}
                  {Array.isArray(a.ready) && a.ready.length ? <Chip tone="ok">{t("可领", "Ready")} {a.ready.length}</Chip> : <Chip tone="dim">{t("无可领", "None ready")}</Chip>}
                </div>
                {Array.isArray(a.ready) && a.ready.length ? (
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {a.ready.map((r: Any, j: number) => (
                      <Chip key={j} tone="ok">{String(r.title ?? r.name ?? r.code ?? r.id ?? r)}{num(r.credit) > 0 ? ` +${fmt(r.credit)}` : ""}</Chip>
                    ))}
                  </div>
                ) : null}
                <AllFields data={a} label={t("活动全部字段", "All campaign fields")} />
              </div>
            ))}
          </div>
        )}
        {voucherAccs.some((a) => Array.isArray(a.vouchers) && a.vouchers.length) ? (
          <div className="mt-3 border-t border-[var(--divider)] pt-3">
            <div className="mb-1.5 text-[13px] font-semibold text-[var(--dim)]">{t("我的券码", "My vouchers")}</div>
            <div className="flex flex-col gap-1.5 text-sm">
              {voucherAccs.flatMap((a) =>
                (Array.isArray(a.vouchers) ? a.vouchers : []).map((v: Any, j: number) => (
                  <div key={`${a.uid}-${j}`} className="flex items-baseline gap-2">
                    <span className="min-w-0 flex-1 truncate">{a.nickname} · {v.name ?? v.title ?? v.code ?? t("券", "Voucher")}</span>
                    <span className="num shrink-0 text-xs text-[var(--dim)]">{v.expires_at ? fmtDay(v.expires_at) : v.code ?? ""}</span>
                  </div>
                )),
              )}
            </div>
          </div>
        ) : null}
      </Card>
    </>
  );
}

function ModelsSection({ S, accounts, runOp, isPending, errNote, fetchExtra }: { S: Any; accounts: Any[]; runOp: RunOp; isPending: IsPending; errNote: ReactNode; fetchExtra: (names: string[]) => Promise<void> }) {
  const models = S.models;
  const list: Any[] = Array.isArray(models?.models) ? models.models : [];
  const [q, setQ] = useState("");
  const [testUid, setTestUid] = useState("");
  const [testResult, setTestResult] = useState<Record<string, string>>({});
  const shown = list.filter((m) => !q || `${m.id} ${m.name}`.toLowerCase().includes(q.toLowerCase()));
  const uid = testUid || accounts[0]?.uid || "";
  const efforts = ["max", "xhigh", "high", "medium", "low", "minimal", "off"];
  const probes: Any = S.modelProbes?.probes ?? {};
  const probeRows = Object.entries(probes);
  return (
    <>
    <Card
      title={t("模型与档位", "Models & Tiers")}
      sub={t(`共 ${list.length} 个模型${models?.cached ? " · 目录缓存" : ""}${models?.global_source ? ` · 国际目录 ${models.global_source}` : ""}`, `${list.length} models${models?.cached ? " · cached catalog" : ""}`)}
      right={<OpBtn label={t("刷新目录", "Refresh catalog")} onClick={() => void fetchExtra(["modelsFresh"]).then(() => fetchExtra(["models", "modelProbes"]))} />}
    >
      {errNote}
      {Array.isArray(models?.fetch_errors) && models.fetch_errors.length ? (
        <div className="mb-3 flex flex-col gap-1">
          {models.fetch_errors.map((e: Any, i: number) => (
            <p key={i} className="text-[13px] font-semibold text-[var(--bad)]">{String(e)}</p>
          ))}
        </div>
      ) : null}
      {Array.isArray(models?.busy_errs) && models.busy_errs.length ? (
        <div className="mb-3 flex flex-col gap-1">
          {models.busy_errs.map((e: Any, i: number) => (
            <p key={i} className="text-[13px] font-semibold text-[var(--warn)]">{String(e)}</p>
          ))}
        </div>
      ) : null}
      <div className="mb-3 flex flex-col gap-2">
        <input
          aria-label={t("搜索模型", "Search models")}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("搜索模型", "Search models")}
          className="cell w-full rounded-full px-4 py-2.5 text-sm outline-none placeholder:text-[var(--dim)]"
        />
        <label className="flex items-center gap-2 text-sm">
          <span className="shrink-0 text-[var(--dim)]">{t("测试账号", "Test account")}</span>
          <select
            aria-label={t("测试账号", "Test account")}
            value={uid}
            onChange={(e) => setTestUid(e.target.value)}
            className="cell min-w-0 flex-1 rounded-full px-3 py-2 text-sm outline-none"
          >
            {accounts.map((a) => (
              <option key={a.uid} value={a.uid}>{a.remark || a.nickname || a.uid}{a.realm === "global" ? t("（国际）", " (Global)") : t("（国内）", " (CN)")}{a.disabled ? t("·停用", "·disabled") : ""}</option>
            ))}
          </select>
        </label>
      </div>
      {shown.length === 0 ? (
        <Empty text={t("没有匹配的模型", "No matching models")} />
      ) : (
        <div className="flex flex-col gap-2">
          {shown.map((m, i) => (
            <div key={m.id ?? i} className="cell rounded-2xl p-3.5">
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate font-semibold">{m.name ?? m.id}</span>
                {m.is_default ? <Chip tone="blue">{t("默认", "Default")}</Chip> : null}
                {m.hidden ? <Chip tone="dim">{t("已隐藏", "Hidden")}</Chip> : null}
                {m.credits ? <Chip tone="warn">{String(m.credits)}</Chip> : null}
              </div>
              <div className="num mt-0.5 truncate text-xs text-[var(--dim)]">{m.id}</div>
              {m.description ? <p className="mt-1 text-[13px] text-[var(--dim)]">{m.description}</p> : null}
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {num(m.context_length) > 0 ? <Chip tone="dim">{t("上下文", "Context")} {fmtK(m.context_length)}</Chip> : null}
                {num(m.max_output_tokens) > 0 ? <Chip tone="dim">{t("输出", "Output")} {fmtK(m.max_output_tokens)}</Chip> : null}
                {m.supports_images ? <Chip tone="dim">{t("识图", "Vision")}</Chip> : null}
                {m.supports_tool_call ? <Chip tone="dim">{t("工具调用", "Tool calls")}</Chip> : null}
                {m.tier ? <Chip tone="dim">{String(m.tier)}</Chip> : null}
                {m.realm ? <Chip tone="blue">{m.realm === "cn" ? t("国内", "CN") : t("国际", "Global")}</Chip> : null}
                {Array.isArray(m.efforts) && m.efforts.length ? <Chip tone="dim">{t("档位", "Tiers")} {m.efforts.join("/")}</Chip> : null}
                {m.default_effort ? <Chip tone="dim">{t("默认档位", "Default tier")} {String(m.default_effort)}</Chip> : null}
                {m.busy !== undefined ? <Chip tone={m.busy ? "warn" : "ok"}>{m.busy ? t("繁忙", "Busy") : t("空闲", "Idle")}</Chip> : null}
                {probes[m.id] ? <Chip tone="blue">{t("有探针实测", "Probed")}</Chip> : null}
              </div>
              <AllFields data={m} />
              {testResult[m.id] ? <p className="mt-1.5 text-[13px] font-semibold">{testResult[m.id]}</p> : null}
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-1.5 text-[13px] text-[var(--dim)]">
                  {t("网关档位", "Gateway tier")}
                  <select
                    aria-label={t(`${m.id} 网关档位`, `Gateway tier ${m.id}`)}
                    value={m.gateway_effort ?? m.default_effort ?? "high"}
                    onChange={(e) => runOp("modelEffort", t(`${m.id} 档位 ${e.target.value}`, `Tier ${m.id} ${e.target.value}`), undefined, { value: String(m.id), value2: e.target.value })}
                    className="rounded-full bg-[var(--surface)] px-2.5 py-1.5 text-[13px] text-[var(--text)] outline-none"
                  >
                    {efforts.map((ef) => <option key={ef} value={ef}>{ef}</option>)}
                  </select>
                </label>
                <OpBtn
                  label={m.hidden ? t("恢复可见", "Unhide") : t("隐藏", "Hide")}
                  ariaLabel={t(`${m.id} ${m.hidden ? "恢复可见" : "隐藏"}`, `${m.hidden ? "Unhide" : "Hide"} ${m.id}`)}
                  busy={isPending("modelHidden", undefined, { value: String(m.id), flag: !m.hidden })}
                  onClick={() => runOp("modelHidden", t(`${m.id} ${m.hidden ? "恢复可见" : "隐藏"}`, `${m.hidden ? "Unhide" : "Hide"} ${m.id}`), undefined, { value: String(m.id), flag: !m.hidden })}
                />
                <OpBtn
                  label={t("测试", "Test")}
                  primary
                  disabled={!uid}
                  ariaLabel={t(`测试模型 ${m.id}`, `Test model ${m.id}`)}
                  busy={isPending("modelTest", uid, { value: String(m.id) })}
                  onClick={() =>
                    runOp("modelTest", t(`测试 ${m.id}`, `Test ${m.id}`), uid, {
                      value: String(m.id),
                      onData: (data) => {
                        const d = (data ?? {}) as Any;
                        const head = d.ok ? "✓ " : d.limited ? t("⏳ 额度满 ", "⏳ Quota full ") : "✗ ";
                        const bits = [`${(num(d.elapsed_ms) / 1000).toFixed(1)}s`];
                        if (d.reset_at) bits.push(t(`重置 ${fmtDate(d.reset_at)}`, `resets ${fmtDate(d.reset_at)}`));
                        if (!d.ok && d.detail) bits.push(String(d.detail).slice(0, 80));
                        if (d.realm_mismatch) bits.push(t(`账号在${d.account_realm === "global" ? "国际站" : "国内站"}`, `account realm ${d.account_realm}`));
                        setTestResult((prev) => ({ ...prev, [m.id]: head + bits.join(" · ") }));
                      },
                    })
                  }
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
    <Card
      title={t("模型探针实测", "Model Probes")}
      sub={S.modelProbes?.exists ? t(`探针文件更新于 ${fmtDate(S.modelProbes.updated_at)} · ${probeRows.length} 个模型`, `Probe file updated ${fmtDate(S.modelProbes.updated_at)} · ${probeRows.length} models`) : t("暂无探针文件，面板不显示实测标注", "No probe file — no measured annotations")}
      right={<OpBtn label={t("刷新探针", "Refresh probes")} onClick={() => void fetchExtra(["modelProbes"])} />}
    >
      {probeRows.length === 0 ? (
        <Empty text={t("暂无探针数据", "No probe data yet")} />
      ) : (
        <div className="flex flex-col gap-2">
          {probeRows.map(([id, v]) => (
            <div key={id} className="cell rounded-2xl p-3.5 text-sm">
              <div className="num truncate font-semibold">{id}</div>
              <DeepKV data={v} />
            </div>
          ))}
        </div>
      )}
    </Card>
    </>
  );
}

function ModelRulesSection({ data, accounts, runOp, isPending, errNote }: { data: Any; accounts: Any[]; runOp: RunOp; isPending: IsPending; errNote: ReactNode }) {
  const rules: Any[] = Array.isArray(data?.rules) ? data.rules : [];
  const assignments: Any = data?.assignments ?? {};
  const nick = (uid: string) => accounts.find((a) => a.uid === uid)?.nickname ?? uid.slice(0, 8);
  const [form, setForm] = useState<{ id: string; name: string; mode: string; models: string; minCredits: string; note: string } | null>(null);
  const saveForm = () => {
    if (!form) return;
    runOp("modelRuleSave", form.id ? t(`保存规则 ${form.name}`, `Save rule ${form.name}`) : t(`新建规则 ${form.name}`, `Create rule ${form.name}`), undefined, {
      code: form.id,
      value: form.name.trim(),
      value2: form.mode,
      list: form.models.split(/[\n,，\s]+/).map((x) => x.trim()).filter(Boolean),
      num: Number(form.minCredits) || 0,
      text: form.note,
    });
    setForm(null);
  };
  return (
    <Card
      title={t("模型规则", "Model Rules")}
      sub={t("黑/白名单挂到账号即刻影响选号", "Deny/allow lists applied per account")}
      right={<OpBtn label={t("新建规则", "New rule")} primary onClick={() => setForm({ id: "", name: "", mode: "deny", models: "", minCredits: "", note: "" })} />}
    >
      {errNote}
      {form ? (
        <div className="cell mb-3 flex flex-col gap-2 rounded-2xl p-3.5">
          <input aria-label={t("规则名称", "Rule name")} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t("规则名称", "Rule name")} className="rounded-2xl bg-[var(--surface)] px-3.5 py-2.5 text-sm outline-none placeholder:text-[var(--dim)]" />
          <div className="flex gap-2">
            <select aria-label={t("规则模式", "Rule mode")} value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })} className="rounded-full bg-[var(--surface)] px-3 py-2 text-sm outline-none">
              <option value="deny">{t("黑名单（禁用这些模型）", "Deny list")}</option>
              <option value="allow">{t("白名单（只用这些模型）", "Allow list")}</option>
            </select>
            <input aria-label={t("积分线", "Min credits")} value={form.minCredits} onChange={(e) => setForm({ ...form, minCredits: e.target.value.replace(/[^\d]/g, "") })} placeholder={t("积分线（黑名单可选）", "Min credits (deny only)")} inputMode="numeric" className="num min-w-0 flex-1 rounded-full bg-[var(--surface)] px-3.5 py-2 text-sm outline-none placeholder:text-[var(--dim)]" />
          </div>
          <textarea aria-label={t("模型列表", "Model list")} value={form.models} onChange={(e) => setForm({ ...form, models: e.target.value })} placeholder={t("模型名，一行一个，可带 cn:/global: 前缀", "Model names, one per line, cn:/global: prefix ok")} rows={4} className="rounded-2xl bg-[var(--surface)] px-3.5 py-2.5 text-sm outline-none placeholder:text-[var(--dim)]" />
          <input aria-label={t("备注", "Note")} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder={t("备注（可选）", "Note (optional)")} className="rounded-full bg-[var(--surface)] px-3.5 py-2 text-sm outline-none placeholder:text-[var(--dim)]" />
          <div className="flex gap-2">
            <OpBtn label={t("保存规则", "Save rule")} primary disabled={!form.name.trim() || !form.models.trim()} onClick={saveForm} />
            <OpBtn label={t("取消", "Cancel")} onClick={() => setForm(null)} />
          </div>
        </div>
      ) : null}
      {rules.length === 0 ? (
        <Empty text={t("还没有模型规则，点「新建规则」创建", "No model rules yet — tap New rule")} />
      ) : (
        <div className="flex flex-col gap-2">
          {rules.map((r, i) => (
            <div key={r.id ?? i} className="cell rounded-2xl p-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="min-w-0 flex-1 truncate font-semibold">{r.name ?? r.id}</span>
                <Chip tone={r.mode === "allow" ? "ok" : "bad"}>{r.mode === "allow" ? t("白名单", "Allow") : t("黑名单", "Deny")}</Chip>
                <Chip tone="dim">{t(`${num(r.accounts)} 个账号`, `${num(r.accounts)} accounts`)}</Chip>
                {num(r.min_credits) > 0 ? <Chip tone="warn">{t(`积分线 ${fmt(r.min_credits)}`, `below ${fmt(r.min_credits)} cr`)}</Chip> : null}
              </div>
              <div className="num mt-1 text-xs break-all text-[var(--dim)]">{Array.isArray(r.models) ? r.models.join(", ") : ""}</div>
              {r.note ? <p className="mt-1 text-[13px] text-[var(--dim)]">{r.note}</p> : null}
              <AllFields data={r} />
              <div className="mt-2.5 flex flex-wrap gap-2">
                <OpBtn label={t("应用到全部账号", "Apply to all")} primary busy={isPending("modelRuleApply", undefined, { code: String(r.id), flag: true })} onClick={() => runOp("modelRuleApply", t(`规则 ${r.name} 应用到全部`, `Apply rule ${r.name} to all`), undefined, { code: String(r.id), list: accounts.map((a) => String(a.uid)), flag: true })} />
                <OpBtn label={t("从全部账号摘掉", "Remove from all")} busy={isPending("modelRuleApply", undefined, { code: String(r.id), flag: false })} onClick={() => runOp("modelRuleApply", t(`规则 ${r.name} 摘掉`, `Unapply rule ${r.name}`), undefined, { code: String(r.id), list: accounts.map((a) => String(a.uid)), flag: false })} />
                <OpBtn label={t("编辑", "Edit")} onClick={() => setForm({ id: String(r.id), name: r.name ?? "", mode: r.mode ?? "deny", models: (Array.isArray(r.models) ? r.models : []).join("\n"), minCredits: r.min_credits ? String(r.min_credits) : "", note: r.note ?? "" })} />
                <OpBtn label={t("删除", "Delete")} danger busy={isPending("modelRuleDelete", undefined, { code: String(r.id) })} onClick={() => runOp("modelRuleDelete", t(`删除规则 ${r.name}`, `Delete rule ${r.name}`), undefined, { code: String(r.id), confirm: t(`删除规则「${r.name}」并从所有账号摘掉引用，确认？`, `Delete rule "${r.name}" and unapply it everywhere?`) })} />
              </div>
            </div>
          ))}
        </div>
      )}
      {accounts.length && rules.length ? (
        <div className="mt-3">
          <div className="mb-1.5 text-[13px] font-semibold text-[var(--dim)]">{t("账号绑定（点规则名切换）", "Account bindings (tap a rule to toggle)")}</div>
          <div className="flex flex-col gap-2">
            {accounts.map((a) => {
              const mine: string[] = Array.isArray(assignments[a.uid]) ? assignments[a.uid] : [];
              return (
                <div key={a.uid} className="flex flex-wrap items-center gap-1.5 text-sm">
                  <span className="w-24 shrink-0 truncate font-semibold">{a.remark || a.nickname || nick(a.uid)}</span>
                  {rules.map((r) => {
                    const on = mine.includes(r.id);
                    const next = on ? mine.filter((x) => x !== r.id) : [...mine, String(r.id)];
                    return (
                      <button
                        key={r.id}
                        type="button"
                        aria-label={t(`${a.nickname} ${on ? "摘掉" : "挂上"}规则 ${r.name}`, `${on ? "Unapply" : "Apply"} rule ${r.name} for ${a.nickname}`)}
                        aria-pressed={on}
                        onClick={() => runOp("accountModelRules", t(`${a.nickname} 规则绑定`, `Rule bindings ${a.nickname}`), a.uid, { list: next })}
                        className="rounded-full px-3 py-1 text-[13px] font-medium transition active:scale-95"
                        style={on ? { background: "var(--accent-soft)", color: "var(--accent)" } : { background: "var(--fill)", color: "var(--dim)" }}
                      >
                        {on ? "✓ " : ""}{r.name}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </Card>
  );
}

function ModelLimitsSection({ data, runOp, isPending, errNote, fetchExtra }: { data: Any; runOp: RunOp; isPending: IsPending; errNote: ReactNode; fetchExtra: (names: string[]) => Promise<void> }) {
  const view = data?.view ?? {};
  const rows: Any[] = Array.isArray(view.rows) ? view.rows : [];
  const totals = view.totals ?? {};
  const presets: Any[] = Array.isArray(view.presets) ? view.presets : [];
  const observe = !!view.policy?.only_observe;
  const [pvRealm, setPvRealm] = useState("cn");
  const [pvModel, setPvModel] = useState("");
  const [preview, setPreview] = useState<Any>(null);
  const downloadExport = (payload: unknown) => {
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "model-limits.json";
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };
  return (
    <Card
      title={t("模型限流映射", "Model Rate Limits")}
      sub={t(`策略 ${view.policy?.preset ?? "—"} · 共 ${num(totals.models)} 个模型${observe ? " · 仅观察" : ""}`, `Policy ${view.policy?.preset ?? "—"} · ${num(totals.models)} models${observe ? " · observe only" : ""}`)}
      right={<OpBtn label={t("重算", "Recalculate")} onClick={() => void fetchExtra(["modelLimitsFresh"]).then(() => fetchExtra(["modelLimits"]))} />}
    >
      {errNote}
      {!data ? (
        <Empty text={t("暂无限流数据", "No rate-limit data yet")} />
      ) : (
        <>
          <div className="mb-3 grid grid-cols-4 gap-2 text-center">
            {[
              [t("账号", "Accounts"), fmt(totals.accounts)],
              [t("可路由", "Routable"), fmt(totals.routable)],
              [t("受限模型", "Limited"), fmt(totals.limited_models)],
              [t("降级模型", "Degrading"), fmt(totals.degrading_models)],
            ].map(([k, v]) => (
              <div key={k} className="cell rounded-2xl px-1 py-2.5">
                <div className="num text-base font-semibold">{v}</div>
                <div className="text-xs text-[var(--dim)]">{k}</div>
              </div>
            ))}
          </div>
          {presets.length ? (
            <div className="mb-3 flex flex-wrap gap-2">
              {presets.map((pr) => (
                <OpBtn
                  key={pr.id}
                  label={String(pr.name ?? pr.id)}
                  primary={view.policy?.preset === pr.id}
                  ariaLabel={t(`套用预设 ${pr.name}`, `Apply preset ${pr.name}`)}
                  busy={isPending("modelLimitsPreset", undefined, { code: String(pr.id) })}
                  onClick={() => runOp("modelLimitsPreset", t(`套用预设 ${pr.name}`, `Apply preset ${pr.name}`), undefined, { code: String(pr.id), confirm: pr.note ? String(pr.note) : undefined })}
                />
              ))}
            </div>
          ) : null}
          <div className="mb-3 flex flex-wrap gap-2">
            <OpBtn
              label={observe ? t("关闭仅观察（开始拦截）", "Stop observe-only") : t("仅观察模式", "Observe only")}
              busy={isPending("modelLimitsObserve", undefined, { flag: !observe })}
              onClick={() => runOp("modelLimitsObserve", observe ? t("关闭仅观察", "Stop observe-only") : t("开启仅观察", "Enable observe-only"), undefined, { flag: !observe })}
            />
            <OpBtn label={t("导出策略", "Export policy")} busy={isPending("modelLimitsExport")} onClick={() => runOp("modelLimitsExport", t("导出限流策略", "Export rate-limit policy"), undefined, { value: "json", onData: downloadExport })} />
            <OpBtn label={t("重置策略", "Reset policy")} danger busy={isPending("modelLimitsReset")} onClick={() => runOp("modelLimitsReset", t("重置限流策略", "Reset rate-limit policy"), undefined, { confirm: t("重置为默认限流策略，现有自定义额度会被清掉，确认？", "Reset to the default rate-limit policy and drop custom quotas?") })} />
          </div>
          <div className="cell mb-3 rounded-2xl p-3.5">
            <div className="mb-2 text-[13px] font-semibold text-[var(--dim)]">{t("限流预览（不落盘，按当前策略推算）", "Rate-limit preview (dry run)")}</div>
            <div className="flex flex-wrap gap-2">
              <select aria-label={t("预览域", "Preview realm")} value={pvRealm} onChange={(e) => setPvRealm(e.target.value)} className="rounded-full bg-[var(--surface)] px-3 py-2 text-sm outline-none">
                <option value="cn">{t("国内", "CN")}</option>
                <option value="global">{t("国际", "Global")}</option>
              </select>
              <input aria-label={t("预览模型", "Preview model")} value={pvModel} onChange={(e) => setPvModel(e.target.value)} placeholder={t("模型名（空=默认项）", "Model name (empty = default)")} className="num min-w-0 flex-1 rounded-full bg-[var(--surface)] px-3.5 py-2 text-sm outline-none placeholder:text-[var(--dim)]" />
              <OpBtn
                label={t("预览", "Preview")}
                primary
                busy={isPending("modelLimitsPreview", undefined, { value: pvRealm, value2: pvModel.trim() })}
                onClick={() => runOp("modelLimitsPreview", t("限流预览", "Rate-limit preview"), undefined, { value: pvRealm, value2: pvModel.trim(), onData: (d) => setPreview((d as Any)?.preview ?? d) })}
              />
            </div>
            {preview ? (
              <div className="mt-2">
                {Array.isArray(preview.rationale) && preview.rationale.length ? (
                  <div className="mb-1.5 flex flex-col gap-0.5 text-[13px]">
                    {preview.rationale.map((r: Any, i: number) => <p key={i}>{String(r)}</p>)}
                  </div>
                ) : null}
                <DeepKV data={preview} />
              </div>
            ) : null}
          </div>
          {view.policy ? <div className="mb-3"><AllFields data={view.policy} label={t("当前策略全部字段", "Full current policy")} /></div> : null}
          <div className="flex flex-col gap-2">
            {rows.map((r, i) => {
              const used = num(r.pool?.used_tokens) || num(r.usage?.tokens);
              const quota = num(r.pool?.quota_tokens) || num(r.quota?.token_per_pool);
              return (
                <div key={r.full_name ?? i} className="cell rounded-2xl p-3">
                  <div className="flex flex-wrap items-baseline gap-2 text-sm">
                    <span className="min-w-0 flex-1 truncate font-semibold">{r.full_name ?? r.model}</span>
                    {r.limit_state && r.limit_state !== "ok" ? <Chip tone="warn">{String(r.limit_state)}</Chip> : null}
                    {r.degrading ? <Chip tone="warn">{t("降级中", "Degrading")}</Chip> : null}
                    {r.rate ? <Chip tone="dim">{t("倍率", "Rate")} {String(r.rate)}</Chip> : null}
                    <span className="num text-xs text-[var(--dim)]">{fmt(r.usage?.requests)} {t("请求", "req")} · {fmt1(r.usage?.credits)} {t("分", "cr")}</span>
                  </div>
                  {quota > 0 ? (
                    <>
                      <div className="mt-1.5"><Bar value={used} max={quota} color="var(--accent)" /></div>
                      <div className="num mt-1 text-xs text-[var(--dim)]">{t("池用量", "Pool usage")} {fmtK(used)} / {fmtK(quota)} tokens ({fmt1((used / quota) * 100)}%)</div>
                    </>
                  ) : null}
                  <AllFields data={r} />
                </div>
              );
            })}
          </div>
        </>
      )}
    </Card>
  );
}

function QuotascanSection({ data, accounts, runOp, isPending, errNote }: { data: Any; accounts: Any[]; runOp: RunOp; isPending: IsPending; errNote: ReactNode }) {
  const rows: Any[] = Array.isArray(data?.rows) ? data.rows : [];
  const nick = (uid: string) => accounts.find((a) => a.uid === uid)?.nickname ?? uid.slice(0, 8);
  return (
    <Card
      title={t("额度扫描", "Quota Scan")}
      sub={t("定期扫描各账号额度余量", "Periodically scans each account's remaining quota")}
      right={<OpBtn label={data?.running ? t("扫描中…", "Scanning…") : t("立即扫描", "Scan now")} primary disabled={!!data?.running} busy={isPending("quotascanRun")} onClick={() => runOp("quotascanRun", t("额度扫描", "Quota scan"))} />}
    >
      {errNote}
      {!data ? (
        <Empty text={t("暂无扫描数据", "No scan data yet")} />
      ) : (
        <>
          <KV
            rows={[
              [t("状态", "Status"), <span key="s" className="font-semibold" style={{ color: data.enabled ? "var(--ok)" : "var(--dim)" }}>{data.enabled ? t("已启用", "Enabled") : t("未启用", "Disabled")}{data.running ? t(" · 扫描中", " · running") : ""}</span>],
              [t("扫描间隔", "Interval"), t(`${num(data.interval)} 分钟`, `${num(data.interval)} min`)],
              [t("每批账号", "Accounts per batch"), fmt(data.batch)],
              [t("上次运行", "Last run"), fmtDate(data.last_run)],
              [t("上次发送", "Last sent"), fmt(data.last_sent)],
            ]}
          />
          {rows.length ? (
            <div className="mt-2 flex flex-col gap-2">
              {rows.map((r, i) => (
                <div key={i} className="cell rounded-2xl p-3 text-sm">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="min-w-0 flex-1 truncate font-semibold">{nick(String(r.uid ?? ""))} · {r.model}</span>
                    {r.last_result ? <Chip tone={String(r.last_result).includes("ok") || String(r.last_result).includes("avail") ? "ok" : "warn"}>{String(r.last_result)}</Chip> : null}
                  </div>
                  <div className="num mt-1 text-xs text-[var(--dim)]">
                    {t("上次尝试", "Last try")} {fmtDate(r.last_try)} · {t("上次成功", "Last OK")} {fmtDate(r.last_ok)} · {t("下次到期", "Next due")} {fmtDate(r.next_due)}
                    {num(r.fails) > 0 ? ` · ${t("连败", "fails")} ${num(r.fails)}` : ""}
                    {r.last_reset_at ? ` · ${t("重置", "reset")} ${fmtDate(r.last_reset_at)}` : ""}
                  </div>
                  <AllFields data={r} />
                </div>
              ))}
            </div>
          ) : (
            <Empty text={t("暂无扫描结果", "No scan results yet")} />
          )}
          <AllFields data={Object.fromEntries(Object.entries(data).filter(([k]) => k !== "rows"))} label={t("扫描配置全部字段", "Full scan config")} />
        </>
      )}
    </Card>
  );
}

function ProxiesSection({ data, accounts, runOp, isPending, errNote }: { data: Any; accounts: Any[]; runOp: RunOp; isPending: IsPending; errNote: ReactNode }) {
  const list: Any[] = Array.isArray(data?.proxies) ? data.proxies : [];
  const health = data?.health ?? {};
  const bindings: Any = data?.bindings ?? {};
  const realms: Any = data?.realms ?? {};
  const [importText, setImportText] = useState("");
  const [showImport, setShowImport] = useState(false);
  const [hUrl, setHUrl] = useState<string | null>(null);
  const [hInterval, setHInterval] = useState("");
  const [hTimeout, setHTimeout] = useState("");
  const statusMeta = (p: Any): { label: string; color: string } => {
    if (p.enabled === false || p.status === "disabled") return { label: t("已停用", "Disabled"), color: "var(--dim)" };
    if (p.checking) return { label: t("检测中", "Checking"), color: "var(--accent)" };
    if (p.status === "healthy" || p.status === "ok" || p.healthy === true) return { label: t("正常", "Healthy"), color: "var(--ok)" };
    if (p.status === "pending" || !p.status) return { label: t("待检测", "Pending"), color: "var(--warn)" };
    return { label: t("异常", "Unhealthy"), color: "var(--bad)" };
  };
  const bindSelect = (current: Any, onPick: (mode: string, proxyId: string) => void, aria: string) => (
    <select
      aria-label={aria}
      value={current?.mode === "fixed" && current?.proxy_id ? `fixed:${current.proxy_id}` : current?.mode ?? "direct"}
      onChange={(e) => {
        const v = e.target.value;
        if (v.startsWith("fixed:")) onPick("fixed", v.slice(6));
        else onPick(v, "");
      }}
      className="cell min-w-0 flex-1 rounded-full px-3 py-2 text-sm outline-none"
    >
      <option value="direct">{t("直连", "Direct")}</option>
      <option value="auto">{t("自动挑选", "Auto")}</option>
      {list.map((p) => (
        <option key={p.id} value={`fixed:${p.id}`}>{p.name ?? p.id}</option>
      ))}
    </select>
  );
  return (
    <Card
      title={t("代理池", "Proxies")}
      sub={t(`共 ${list.length} 个代理`, `${list.length} proxies`)}
      right={
        <div className="flex shrink-0 gap-2">
          <OpBtn label={t("检测全部", "Check all")} busy={isPending("proxiesCheck")} onClick={() => runOp("proxiesCheck", t("代理检测", "Proxy check"))} />
          <OpBtn label={t("添加 WARP", "Add WARP")} busy={isPending("proxyWarp")} onClick={() => runOp("proxyWarp", t("添加 WARP 代理", "Add WARP proxy"))} />
          <OpBtn label={t("导入", "Import")} primary onClick={() => setShowImport((v) => !v)} />
        </div>
      }
    >
      {errNote}
      {showImport ? (
        <div className="cell mb-3 flex flex-col gap-2 rounded-2xl p-3.5">
          <textarea
            aria-label={t("导入代理", "Import proxies")}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder={t("每行一个代理，如 socks5://user:pass@host:port 或 http://host:port", "One proxy per line, e.g. socks5://user:pass@host:port")}
            rows={4}
            className="rounded-2xl bg-[var(--surface)] px-3.5 py-2.5 text-sm outline-none placeholder:text-[var(--dim)]"
          />
          <div className="flex gap-2">
            <OpBtn label={t("导入代理", "Import proxies")} primary disabled={!importText.trim()} busy={isPending("proxyImport", undefined, { text: importText })} onClick={() => runOp("proxyImport", t("导入代理", "Import proxies"), undefined, { text: importText })} />
            <OpBtn label={t("取消", "Cancel")} onClick={() => setShowImport(false)} />
          </div>
        </div>
      ) : null}
      {list.length === 0 ? (
        <Empty text={t("代理池为空，账号直连上游", "No proxies — accounts connect directly")} />
      ) : (
        <div className="flex flex-col gap-2">
          {list.map((p, i) => {
            const meta = statusMeta(p);
            return (
              <div key={p.id ?? i} className="cell rounded-2xl p-3.5 text-sm">
                <div className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate font-semibold">{p.name ?? p.id ?? t(`代理 ${i + 1}`, `Proxy ${i + 1}`)}</span>
                  {p.region_label ? <Chip tone="dim">{String(p.region_label)}</Chip> : null}
                  {num(p.latency_ms) > 0 ? <span className="num text-xs text-[var(--dim)]">{fmt(p.latency_ms)}ms</span> : null}
                  <span className="shrink-0 text-[13px] font-semibold" style={{ color: meta.color }}>● {meta.label}</span>
                </div>
                <div className="num mt-0.5 truncate text-xs text-[var(--dim)]">{p.url ?? p.address ?? ""}{num(p.bound_count) > 0 ? ` · ${t(`绑定 ${num(p.bound_count)} 个账号`, `${num(p.bound_count)} accounts bound`)}` : ""}</div>
                {p.last_error ? <div className="mt-0.5 truncate text-xs text-[var(--bad)]">{String(p.last_error)}</div> : null}
                <AllFields data={p} />
                <div className="mt-2 flex flex-wrap gap-2">
                  <OpBtn label={t("检测", "Check")} ariaLabel={t(`检测代理 ${p.name ?? p.id}`, `Check proxy ${p.name ?? p.id}`)} busy={isPending("proxyCheckOne", undefined, { code: String(p.id) })} onClick={() => runOp("proxyCheckOne", t(`检测代理 ${p.name ?? p.id}`, `Check proxy ${p.name ?? p.id}`), undefined, { code: String(p.id) })} />
                  <OpBtn
                    label={p.enabled === false ? t("启用", "Enable") : t("停用", "Disable")}
                    ariaLabel={t(`${p.enabled === false ? "启用" : "停用"}代理 ${p.name ?? p.id}`, `${p.enabled === false ? "Enable" : "Disable"} proxy ${p.name ?? p.id}`)}
                    busy={isPending("proxyToggle", undefined, { code: String(p.id), value: String(p.name ?? ""), flag: p.enabled === false })}
                    onClick={() => runOp("proxyToggle", t(`${p.enabled === false ? "启用" : "停用"}代理 ${p.name ?? p.id}`, `${p.enabled === false ? "Enable" : "Disable"} proxy ${p.name ?? p.id}`), undefined, { code: String(p.id), value: String(p.name ?? ""), flag: p.enabled === false })}
                  />
                  <OpBtn label={t("删除", "Delete")} danger ariaLabel={t(`删除代理 ${p.name ?? p.id}`, `Delete proxy ${p.name ?? p.id}`)} busy={isPending("proxyDelete", undefined, { code: String(p.id) })} onClick={() => runOp("proxyDelete", t(`删除代理 ${p.name ?? p.id}`, `Delete proxy ${p.name ?? p.id}`), undefined, { code: String(p.id), confirm: t(`删除代理「${p.name ?? p.id}」，确认？`, `Delete proxy "${p.name ?? p.id}"?`) })} />
                </div>
              </div>
            );
          })}
        </div>
      )}
      {accounts.length ? (
        <div className="mt-3">
          <div className="mb-1.5 text-[13px] font-semibold text-[var(--dim)]">{t("账号出口绑定", "Account exit binding")}</div>
          <div className="flex flex-col gap-2">
            {accounts.map((a) => (
              <label key={a.uid} className="flex items-center gap-2 text-sm">
                <span className="w-24 shrink-0 truncate font-semibold">{a.remark || a.nickname || a.uid}</span>
                {bindSelect(bindings[a.uid], (mode, proxyId) =>
                  runOp("accountProxy", t(`${a.nickname} 出口绑定`, `Exit binding ${a.nickname}`), a.uid, { code: proxyId, value: mode }),
                  t(`${a.nickname} 出口绑定`, `Exit binding ${a.nickname}`),
                )}
              </label>
            ))}
            {(["cn", "global"] as const).map((realm) => (
              <label key={realm} className="flex items-center gap-2 text-sm">
                <span className="w-24 shrink-0 truncate font-semibold">{realm === "cn" ? t("国内默认", "CN default") : t("国际默认", "Global default")}</span>
                {bindSelect(realms[realm], (mode, proxyId) =>
                  runOp("realmProxy", t(`${realm === "cn" ? "国内" : "国际"}默认出口`, `${realm} default exit`), undefined, { code: realm, value: mode, value2: proxyId }),
                  t(`${realm} 默认出口`, `${realm} default exit`),
                )}
              </label>
            ))}
          </div>
        </div>
      ) : null}
      <div className="mt-3">
        <div className="mb-1 text-[13px] font-semibold text-[var(--dim)]">{t("健康检查", "Health check")}</div>
        <KV
          rows={[
            [t("检查地址", "Check URL"), String(health.url ?? "—")],
            [t("间隔 / 超时", "Interval / timeout"), `${num(health.interval_seconds)}s / ${num(health.timeout_seconds)}s`],
            [t("失败 / 恢复阈值", "Fail / recover thresholds"), `${num(health.failure_threshold)} / ${num(health.success_threshold)}`],
          ]}
        />
        <div className="mt-2 flex flex-col gap-2">
          <input aria-label={t("健康检查地址", "Health check URL")} value={hUrl ?? health.url ?? ""} onChange={(e) => setHUrl(e.target.value)} placeholder={t("检查地址", "Check URL")} className="cell num w-full rounded-full px-3.5 py-2 text-sm outline-none placeholder:text-[var(--dim)]" />
          <div className="flex gap-2">
            <input aria-label={t("检查间隔秒", "Interval seconds")} value={hInterval} onChange={(e) => setHInterval(e.target.value.replace(/[^\d]/g, ""))} placeholder={t(`间隔秒（现 ${num(health.interval_seconds)}）`, `Interval s (now ${num(health.interval_seconds)})`)} inputMode="numeric" className="cell num min-w-0 flex-1 rounded-full px-3.5 py-2 text-sm outline-none placeholder:text-[var(--dim)]" />
            <input aria-label={t("检查超时秒", "Timeout seconds")} value={hTimeout} onChange={(e) => setHTimeout(e.target.value.replace(/[^\d]/g, ""))} placeholder={t(`超时秒（现 ${num(health.timeout_seconds)}）`, `Timeout s (now ${num(health.timeout_seconds)})`)} inputMode="numeric" className="cell num min-w-0 flex-1 rounded-full px-3.5 py-2 text-sm outline-none placeholder:text-[var(--dim)]" />
            <OpBtn
              label={t("保存检查设置", "Save health settings")}
              primary
              onClick={() =>
                runOp("proxyHealth", t("保存健康检查设置", "Save health settings"), undefined, {
                  value: hUrl ?? health.url ?? "",
                  num: Number(hInterval) || num(health.interval_seconds) || 60,
                  num2: Number(hTimeout) || num(health.timeout_seconds) || 30,
                  num3: num(health.failure_threshold) || 3,
                  list: [String(num(health.success_threshold) || 1)],
                })
              }
            />
          </div>
        </div>
      </div>
    </Card>
  );
}

function LogsSection({ S, runOp, isPending, errNote, fetchExtra }: { S: Any; runOp: RunOp; isPending: IsPending; errNote: ReactNode; fetchExtra: (names: string[]) => Promise<void> }) {
  const data = S.logs;
  const entries: Any[] = Array.isArray(data?.entries) ? [...data.entries].reverse() : [];
  const [q, setQ] = useState("");
  const [ch, setCh] = useState("");
  const channels = [...new Set(entries.map((e) => String(e.ch ?? "")).filter(Boolean))];
  const shown = entries
    .filter((e) => (!ch || e.ch === ch) && (!q || `${e.ch} ${e.text}`.toLowerCase().includes(q.toLowerCase())))
    .slice(0, 120);
  const errRows: Any[] = Array.isArray(S.errorSummary?.rows) ? S.errorSummary.rows : Array.isArray(S.errorSummary?.errors) ? S.errorSummary.errors : [];
  const metrics = S.requestMetrics;
  const reqEntries: Any[] = Array.isArray(S.requestLogs?.entries) ? S.requestLogs.entries : [];
  const [rq, setRq] = useState("");
  const [outcome, setOutcome] = useState("");
  const outcomes = [...new Set(reqEntries.map((e) => String(e.outcome ?? "")).filter(Boolean))];
  const shownReq = reqEntries
    .filter((e) => (!outcome || e.outcome === outcome) && (!rq || `${e.account} ${e.model} ${e.model_eff} ${e.path} ${e.client_ip} ${e.outcome}`.toLowerCase().includes(rq.toLowerCase())))
    .slice(0, 60);
  const exportLogs = () => {
    const text = entries.map((e) => `${e.ts ?? ""} [${e.ch ?? ""}] ${e.text ?? ""}`).join("\n");
    const blob = new Blob([text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "workbuddy-logs.txt";
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };
  return (
    <>
      <Card
        title={t("运行日志", "Logs")}
        sub={t(`最近 ${entries.length} 条`, `Latest ${entries.length} entries`)}
        right={
          <div className="flex shrink-0 gap-2">
            <OpBtn label={t("导出日志", "Export logs")} disabled={entries.length === 0} onClick={exportLogs} />
            <OpBtn label={t("清空请求记录", "Clear request logs")} danger busy={isPending("requestLogsClear")} onClick={() => runOp("requestLogsClear", t("清空请求记录", "Clear request logs"), undefined, { confirm: t("清空请求事件归档，确认？运行日志不受影响。", "Clear the request-event archive? Runtime logs are unaffected.") })} />
          </div>
        }
      >
        {errNote}
        <div className="mb-3 flex gap-2">
          <input
            aria-label={t("搜索日志", "Search logs")}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("搜索日志", "Search logs")}
            className="cell min-w-0 flex-1 rounded-full px-4 py-2.5 text-sm outline-none placeholder:text-[var(--dim)]"
          />
          <select aria-label={t("日志频道", "Log channel")} value={ch} onChange={(e) => setCh(e.target.value)} className="cell shrink-0 rounded-full px-3 py-2.5 text-sm outline-none">
            <option value="">{t("全部频道", "All channels")}</option>
            {channels.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        {shown.length === 0 ? (
          <Empty text={t("没有匹配的日志", "No matching log entries")} />
        ) : (
          <div className="flex flex-col gap-1 font-mono text-xs leading-relaxed">
            {shown.map((e, i) => (
              <div key={e.seq ?? i} className="flex gap-2">
                <span className="num shrink-0 text-[var(--dim)]">{fmtDate(e.ts)}</span>
                <span className="shrink-0 font-semibold text-[var(--accent)]">{e.ch}</span>
                <span className="min-w-0 break-words">{e.text}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
      <Card
        title={t("请求记录", "Request Logs")}
        sub={t(`归档最近 ${reqEntries.length} 条（上限 ${num(S.requestLogs?.limit) || 200}）`, `Latest ${reqEntries.length} archived requests`)}
        right={<OpBtn label={t("刷新请求记录", "Refresh request logs")} onClick={() => void fetchExtra(["requestLogs"])} />}
      >
        <div className="mb-3 flex gap-2">
          <input
            aria-label={t("搜索请求记录", "Search request logs")}
            value={rq}
            onChange={(e) => setRq(e.target.value)}
            placeholder={t("搜索账号 / 模型 / 路径 / IP", "Search account / model / path / IP")}
            className="cell min-w-0 flex-1 rounded-full px-4 py-2.5 text-sm outline-none placeholder:text-[var(--dim)]"
          />
          <select aria-label={t("请求结果", "Request outcome")} value={outcome} onChange={(e) => setOutcome(e.target.value)} className="cell shrink-0 rounded-full px-3 py-2.5 text-sm outline-none">
            <option value="">{t("全部结果", "All outcomes")}</option>
            {outcomes.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        </div>
        {shownReq.length === 0 ? (
          <Empty text={t("暂无请求记录（归档可能未开启）", "No request records (archive may be off)")} />
        ) : (
          <div className="flex flex-col gap-2">
            {shownReq.map((e, i) => (
              <div key={e.request_id ?? i} className="cell rounded-2xl p-3 text-sm">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="num shrink-0 text-xs text-[var(--dim)]">{fmtDate(e.time)}</span>
                  <span className="min-w-0 flex-1 truncate font-semibold">{e.model_eff && e.model_eff !== e.model ? `${e.model} → ${e.model_eff}` : (e.model ?? e.path ?? "—")}</span>
                  <span className="shrink-0 text-[13px] font-semibold" style={{ color: e.ok ? "var(--ok)" : "var(--bad)" }}>{num(e.status) || ""} {String(e.outcome ?? "")}</span>
                </div>
                <div className="num mt-1 text-xs break-all text-[var(--dim)]">
                  {e.account ? `${e.account} · ` : ""}{e.realm ? `${e.realm} · ` : ""}{e.path ?? ""}
                  {num(e.duration_ms) > 0 ? ` · ${fmt(e.duration_ms)}ms` : ""}
                  {num(e.ttfb_ms) > 0 ? ` · TTFB ${fmt(e.ttfb_ms)}ms` : ""}
                  {num(e.total_tokens) > 0 ? ` · ${fmtK(e.total_tokens)} tok` : ""}
                  {e.credit_known ? ` · ${fmt1(e.credit)} ${t("分", "cr")}` : ""}
                  {num(e.attempts) > 1 ? ` · ${t("尝试", "attempts")} ${num(e.attempts)}` : ""}
                  {e.finish_reason ? ` · ${e.finish_reason}` : ""}
                  {e.client_ip ? ` · ${e.client_ip}` : ""}
                </div>
                <AllFields data={e} />
              </div>
            ))}
          </div>
        )}
      </Card>
      {errRows.length ? (
        <Card
          title={t("错误汇总", "Error summary")}
          sub={t("确认后不再重复提醒同一错误", "Acknowledged errors stop nagging")}
          right={<OpBtn label={t("全部确认", "Ack all")} onClick={() => runOp("errorAck", t("确认全部错误", "Acknowledge all errors"), undefined, { value: "ack", list: errRows.map((r) => String(r.key ?? r.id ?? "")).filter(Boolean) })} />}
        >
          <div className="flex flex-col gap-2 text-sm">
            {errRows.slice(0, 15).map((r, i) => (
              <div key={r.key ?? i} className="flex flex-wrap items-baseline gap-2">
                <span className="min-w-0 flex-1 truncate" title={r.sample ?? ""}>{[r.account, r.kind, r.model].filter(Boolean).join(" · ") || r.key || "—"}</span>
                {num(r.count) > 0 ? <Chip tone="bad">×{fmt(r.count)}</Chip> : null}
                {r.acked ? <Chip tone="dim">{t("已确认", "Acked")}</Chip> : null}
                <OpBtn
                  label={r.acked ? t("取消确认", "Unack") : t("确认", "Ack")}
                  ariaLabel={t(`${r.acked ? "取消确认" : "确认"}错误 ${r.key ?? i}`, `${r.acked ? "Unack" : "Ack"} error ${r.key ?? i}`)}
                  onClick={() => runOp("errorAck", t("错误确认", "Error ack"), undefined, { value: r.acked ? "unack" : "ack", list: [String(r.key ?? r.id ?? "")] })}
                />
              </div>
            ))}
          </div>
        </Card>
      ) : null}
      {metrics ? (
        <Card title={t("请求指标", "Request metrics")} right={<OpBtn label={t("刷新指标", "Refresh metrics")} onClick={() => void fetchExtra(["requestMetrics", "errorSummary"])} />}>
          <DeepKV data={metrics} />
        </Card>
      ) : null}
    </>
  );
}

function AgentsSection({ S, errNote, fetchExtra }: { S: Any; errNote: ReactNode; fetchExtra: (names: string[], opts?: { agentClient?: string; agentModel?: string }) => Promise<void> }) {
  const clients: Any[] = Array.isArray(S.agents?.clients) ? S.agents.clients : [];
  const result: Any = S.agentClient?.result ?? null;
  const [sel, setSel] = useState("");
  const [model, setModel] = useState("");
  const [loading, setLoading] = useState(false);
  const pick = (id: string) => {
    setSel(id);
    setLoading(true);
    void fetchExtra(["agentClient"], { agentClient: id, agentModel: model.trim() || undefined }).finally(() => setLoading(false));
  };
  return (
    <>
      <Card
        title={t("客户端接入", "Client Setup")}
        sub={t("选一个客户端，生成可直接粘贴的接入片段", "Pick a client to generate a paste-ready setup snippet")}
        right={<OpBtn label={t("刷新清单", "Refresh list")} onClick={() => void fetchExtra(["agents"])} />}
      >
        {errNote}
        <div className="mb-3 flex gap-2">
          <input
            aria-label={t("默认模型（可选）", "Default model (optional)")}
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder={t("默认模型（可选，留空沿用客户端现有选择）", "Default model (optional)")}
            className="cell num min-w-0 flex-1 rounded-full px-4 py-2.5 text-sm outline-none placeholder:text-[var(--dim)]"
          />
          {sel ? <OpBtn label={t("重新生成", "Regenerate")} primary onClick={() => pick(sel)} /> : null}
        </div>
        {clients.length === 0 ? (
          <Empty text={t("暂无客户端清单，点刷新清单拉取", "No client list yet — tap Refresh list")} />
        ) : (
          <div className="flex flex-col gap-2">
            {clients.map((c, i) => (
              <button
                key={c.id ?? i}
                type="button"
                aria-label={t(`生成 ${c.label ?? c.id} 接入片段`, `Generate setup for ${c.label ?? c.id}`)}
                aria-pressed={sel === c.id}
                onClick={() => pick(String(c.id))}
                className="cell rounded-2xl p-3.5 text-left transition active:scale-[.99]"
                style={sel === c.id ? { outline: "2px solid var(--accent)", outlineOffset: -2 } : undefined}
              >
                <span className="flex items-center gap-2">
                  <span className="flex-1 font-semibold">{c.label ?? c.id}</span>
                  {c.protocol ? <Chip tone="blue">{String(c.protocol)}</Chip> : null}
                  {sel === c.id ? <span className="text-[13px] font-semibold text-[var(--accent)]">{loading ? t("生成中…", "Generating…") : t("已选中", "Selected")}</span> : null}
                </span>
                {c.desc ? <span className="mt-0.5 block text-[13px] text-[var(--dim)]">{c.desc}</span> : null}
              </button>
            ))}
          </div>
        )}
      </Card>
      {result ? (
        <Card
          title={t(`${result.label ?? result.client} 接入片段`, `${result.label ?? result.client} setup`)}
          sub={result.key_included ? t("片段含网关密钥，粘贴后请勿外传", "Snippet includes the gateway key — do not share it") : t("片段不含密钥", "Snippet has no key included")}
        >
          <KV
            rows={[
              [t("协议", "Protocol"), String(result.protocol ?? "—")],
              [t("网关地址", "Base URL"), String(result.base_url ?? "—")],
              [t("根地址", "Root URL"), String(result.root_url ?? "—")],
              ["V1 地址", String(result.v1_url ?? "—")],
            ]}
          />
          {Array.isArray(result.notes) && result.notes.length ? (
            <div className="mt-3 flex flex-col gap-1 text-[13px] text-[var(--dim)]">
              {result.notes.map((n: Any, i: number) => <p key={i}>{String(n)}</p>)}
            </div>
          ) : null}
          <div className="mt-3 flex flex-col gap-3">
            {(Array.isArray(result.files) ? result.files : []).map((f: Any, i: number) => (
              <div key={i} className="cell rounded-2xl p-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="num min-w-0 flex-1 truncate text-[13px] font-semibold">{String(f.path)}</span>
                  {f.format ? <Chip tone="dim">{String(f.format)}</Chip> : null}
                  {f.mode ? <Chip tone="dim">{String(f.mode)}</Chip> : null}
                  <CopyBtn text={String(f.content ?? "")} label={t("复制片段", "Copy snippet")} />
                </div>
                <pre className="num mt-2 overflow-x-auto text-xs leading-relaxed whitespace-pre-wrap break-all">{String(f.content ?? "")}</pre>
              </div>
            ))}
          </div>
        </Card>
      ) : (
        <Card title={t("接入片段", "Setup snippet")}>
          <Empty text={loading ? t("生成中…", "Generating…") : t("点上面任意客户端生成片段", "Tap a client above to generate its snippet")} />
        </Card>
      )}
    </>
  );
}

function ConfigSection({ S, runOp, isPending, errNote, fetchExtra }: { S: Any; runOp: RunOp; isPending: IsPending; errNote: ReactNode; fetchExtra: (names: string[]) => Promise<void> }) {
  const ov = S.overview ?? {};
  const upd = S.update ?? ov.update ?? {};
  const cfg: Any = S.config?.config ?? {};
  const schedule = cfg.schedule ?? {};
  const [probe, setProbe] = useState<string>("");
  const groups = Object.entries(cfg);
  return (
    <>
      <Card
        title={t("服务与版本", "Service & Version")}
        sub={t("版本、运行与更新", "Version, uptime & updates")}
        right={
          <div className="flex shrink-0 flex-wrap justify-end gap-2">
            <OpBtn label={t("检查更新", "Check updates")} busy={isPending("updateCheck")} onClick={() => runOp("updateCheck", t("检查更新", "Check updates"))} />
            <OpBtn
              label={t("通道探测", "Probe channel")}
              busy={isPending("updateProbe")}
              onClick={() =>
                runOp("updateProbe", t("更新通道探测", "Update channel probe"), undefined, {
                  onData: (data) => {
                    const d = (data ?? {}) as Any;
                    const fmtProbe = (x: Any) => (x ? `${x.ok ? "✓" : "✗"} ${x.detail ?? x.error ?? x.category ?? ""} ${x.elapsed_ms ? `${fmt(x.elapsed_ms)}ms` : ""}` : "—");
                    setProbe(`${t("版本元数据", "Metadata")} ${fmtProbe(d.meta)} · ${t("资产下载", "Asset")} ${fmtProbe(d.asset)}`);
                  },
                })
              }
            />
            {upd.update_available ? (
              <OpBtn
                label={t("安装更新", "Install update")}
                primary
                busy={isPending("updateInstall")}
                onClick={() => runOp("updateInstall", t("安装更新", "Install update"), undefined, { confirm: t(`安装 ${String(upd.latest_version ?? "")} 并重启面板，确认？`, `Install ${String(upd.latest_version ?? "")} and restart the panel?`) })}
              />
            ) : null}
          </div>
        }
      >
        {errNote}
        <KV
          rows={[
            [t("当前版本", "Current version"), String(upd.current_version ?? ov.version ?? "—")],
            [t("最新版本", "Latest version"), String(upd.latest_version ?? "—")],
            [t("更新状态", "Update status"), <span key="u" className="font-semibold" style={{ color: upd.update_available ? "var(--warn)" : "var(--ok)" }}>{upd.update_available ? t("有新版本可更新", "Update available") : t("已是最新", "Up to date")}</span>],
            [t("已运行", "Uptime"), fmtDur(ov.uptime_sec)],
            [t("账号", "Accounts"), t(`${num(ov.healthy)} 健康 / ${num(ov.total)} 总 · 冷却 ${num(ov.cooling)} · 禁用 ${num(ov.disabled)} · 暂停 ${num(ov.paused)}`, `${num(ov.healthy)} healthy / ${num(ov.total)} total · ${num(ov.cooling)} cooling · ${num(ov.disabled)} disabled · ${num(ov.paused)} paused`)],
            [t("余额刷新间隔", "Balance refresh interval"), ov.balance_refresh_sec ? t(`${num(ov.balance_refresh_sec)} 秒`, `${num(ov.balance_refresh_sec)}s`) : "—"],
            [t("轮询间隔", "Poll interval"), ov.poll_interval_sec ? t(`${num(ov.poll_interval_sec)} 秒`, `${num(ov.poll_interval_sec)}s`) : "—"],
            ["Redis", String(ov.redis_mode ?? "—")],
            [t("粘性会话", "Sticky sessions"), fmt(ov.sticky_sessions)],
            [t("需要鉴权", "Auth required"), ov.auth_required ? t("是", "Yes") : t("否", "No")],
            [t("监听", "Listen"), String(cfg.listen ?? "—")],
            [t("配置文件", "Config file"), String(S.config?.path ?? "—")],
            [t("上次检查更新", "Last update check"), fmtDate(upd.checked_at)],
          ]}
        />
        {probe ? <p className="mt-2 text-[13px] font-semibold">{probe}</p> : null}
        {upd.release_url ? (
          <a href={String(upd.release_url)} target="_blank" rel="noreferrer" className="btn-gray mt-3 inline-flex rounded-full px-4 py-2 text-[13px] font-semibold">
            {t("查看 Release", "View release")}
          </a>
        ) : null}
        <AllFields data={upd} label={t("更新全部字段", "All update fields")} />
      </Card>
      <DeviceTokenCard dt={S.deviceToken} runOp={runOp} isPending={isPending} />
      <Card title={t("定时任务", "Scheduled Tasks")} sub={t("面板自动执行的计划（改计划请回原面板配置页）", "What the panel runs automatically (edit in the original panel)")}>
        <KV
          rows={[
            [t("自动签到", "Auto check-in"), schedule.checkin_enabled === false ? t("关", "Off") : t(`开 · ${(schedule.checkin_hours ?? []).join("、") || "—"} 点`, `On · ${(schedule.checkin_hours ?? []).map((h: Any) => `${h}:00`).join(", ") || "—"}`)],
            [t("旅行巡检", "Travel check"), schedule.travel_enabled === false ? t("关", "Off") : t(`开 · ${(schedule.travel_hours ?? []).join("、") || "—"} 点`, `On · ${(schedule.travel_hours ?? []).map((h: Any) => `${h}:00`).join(", ") || "—"}`)],
            [t("活跃上报", "Activity ping"), t(`${(schedule.activity_hours ?? []).join("、") || "—"} 点`, `${(schedule.activity_hours ?? []).map((h: Any) => `${h}:00`).join(", ") || "—"}`)],
            [t("保活", "Keepalive"), t(`${(schedule.keepalive_hours ?? []).join("、") || "—"} 点`, `${(schedule.keepalive_hours ?? []).map((h: Any) => `${h}:00`).join(", ") || "—"}`)],
            [t("成长任务", "Growth tasks"), t(`${(schedule.growth_hours ?? []).join("、") || "—"} 点`, `${(schedule.growth_hours ?? []).map((h: Any) => `${h}:00`).join(", ") || "—"}`)],
          ]}
        />
        <AllFields data={schedule} label={t("计划全部字段", "All schedule fields")} />
      </Card>
      <Card
        title={t("配置", "Config")}
        sub={t("全部字段分组展开，敏感项已打码；保存不开放，回传脱敏配置会覆盖密钥，改配置请回原面板", "All fields grouped, secrets masked; saving stays in the original panel so masked values never overwrite keys")}
        right={<OpBtn label={t("刷新配置", "Refresh config")} onClick={() => void fetchExtra(["config", "deviceToken"])} />}
      >
        {S.config?.api_key_env_managed ? <p className="mb-2 text-[13px] font-semibold text-[var(--warn)]">{t("API Key 由环境变量托管", "API key is managed by environment variable")}</p> : null}
        {Array.isArray(S.config?.environment_managed_fields) && S.config.environment_managed_fields.length ? (
          <p className="num mb-2 text-[13px] text-[var(--dim)]">{t("环境变量托管字段", "Env-managed fields")}: {S.config.environment_managed_fields.join(", ")}</p>
        ) : null}
        {groups.length === 0 ? (
          <Empty text={t("暂无配置数据，点刷新配置拉取", "No config data yet — tap Refresh config")} />
        ) : (
          <div className="flex flex-col gap-2">
            {groups.map(([k, v]) => (
              <div key={k} className="cell rounded-2xl p-3.5">
                <div className="num mb-1 text-[15px] font-semibold">{k}</div>
                <DeepKV data={v} />
              </div>
            ))}
          </div>
        )}
        <p className="mt-3 text-[13px] text-[var(--dim)]">{t("登录、导入、导出、添加 API Key 与配置保存涉及凭证进出，不在本面板开放，请回原面板操作。", "Login, import, export, adding API keys and saving config move credentials and stay in the original panel.")}</p>
      </Card>
    </>
  );
}
