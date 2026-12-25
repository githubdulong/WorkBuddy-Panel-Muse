import { Component, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import {
  Activity,
  ChartColumn,
  ChartPie,
  Cpu,
  Gauge,
  ListChecks,
  Network,
  Moon,
  Radar,
  ScrollText,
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
  { id: "modelLimits", labelZh: "限流映射", labelEn: "Rate Limits", groupZh: "模型与路由", groupEn: "Models & Routing", icon: Gauge, color: "#8e8e93" },
  { id: "quotascan", labelZh: "额度扫描", labelEn: "Quota Scan", groupZh: "模型与路由", groupEn: "Models & Routing", icon: Radar, color: "#32ade6" },
  { id: "proxies", labelZh: "代理池", labelEn: "Proxies", groupZh: "模型与路由", groupEn: "Models & Routing", icon: Network, color: "#00c7be" },
  { id: "logs", labelZh: "运行日志", labelEn: "Logs", groupZh: "监控与配置", groupEn: "Monitoring & Config", icon: ScrollText, color: "#636366" },
  { id: "service", labelZh: "服务状态", labelEn: "Service", groupZh: "监控与配置", groupEn: "Monitoring & Config", icon: Activity, color: "#ff3b30" },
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

  // 快速路径：核心（overview+波浪+版本）一条连接流水线一次拉完
  // 立刻渲染，其余板块后台一次补齐。零重试、零等待——旧版三层
  // 重试叠加是刷新几十秒的来源。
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
    queryFn: () => fetchStage(["overview", "balhist", "update"], 20000),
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
        const rest = ["usage", "packages", "tasks", "models", "modelRules", "modelLimits", "quotascan", "proxies", "config", "agents", "logs"];
        const r = await fetchStage(rest, 30000).catch(() => null);
        if (!cancelled && r?.ok) merge(r);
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

  const op = useMutation({
    mutationFn: (args: { op: string; uid?: string; label: string }) =>
      api.panelAction({ base, key, op: args.op, uid: args.uid ?? "" }),
    onSuccess: (r, args) => {
      if (r.ok) {
        showToast(r.message ?? t(`${args.label}已执行`, `${args.label} done`));
        window.setTimeout(() => void panel.refetch(), 2500);
      } else {
        showToast(r.error ?? t(`${args.label}失败`, `${args.label} failed`), false);
      }
    },
    onError: (e) => showToast(e instanceof Error ? e.message : t("操作失败", "Action failed"), false),
  });
  const runOp = (opName: string, label: string, uid?: string) => op.mutate({ op: opName, label, uid });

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
              <button type="button" onClick={() => void panel.refetch()} className="btn-gray rounded-full px-4 py-1.5 text-sm font-medium" style={{ color: "var(--accent)" }}>{t("重试", "Retry")}</button>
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
              onClick={() => void panel.refetch()}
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
              opPending={op.isPending}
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
                <span className="shrink-0 font-semibold" style={{ color: data?.ok ? "var(--ok)" : "var(--warn)" }}>{data?.ok ? t("已连接", "Connected") : base ? t("未连接", "Not connected") : t("未填写地址", "No address yet")}</span>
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
        />
        <p className="mt-1 text-xs text-[var(--dim)]">{t("Tailscale 地址、局域网地址或域名都行，端口一般 7863；不用带 /panel。", "Tailscale IP, LAN IP or domain all work; port is usually 7863. No /panel suffix needed.")}</p>
        <label className="mt-3 block text-sm font-semibold" htmlFor="wb-key">{t("面板密码", "Panel password")}</label>
        <input
          id="wb-key"
          aria-label={t("面板密码", "Panel password")}
          type="password"
          value={k}
          onChange={(e) => setK(e.target.value)}
          placeholder={t("config.json 里的 api_key", "api_key from config.json")}
          autoComplete="current-password"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          className="cell mt-1.5 w-full rounded-2xl px-3.5 py-3 text-base outline-none placeholder:text-[var(--dim)]"
          onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
        />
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

type RunOp = (op: string, label: string, uid?: string) => void;

function OpBtn({ label, onClick, disabled, primary, ariaLabel }: { label: string; onClick: () => void; disabled?: boolean; primary?: boolean; ariaLabel?: string }) {
  return (
    <button
      type="button"
      aria-label={ariaLabel ?? label}
      disabled={disabled}
      onClick={onClick}
      className="btn-gray rounded-full px-3.5 py-1.5 text-[13px] font-medium whitespace-nowrap disabled:opacity-50"
      style={primary ? { color: "var(--accent)" } : undefined}
    >
      {label}
    </button>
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
  opPending,
  sectionErrors,
}: {
  section: string;
  S: Any;
  accounts: Any[];
  loading: boolean;
  runOp: RunOp;
  opPending: boolean;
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
  const errKey: Record<string, string> = { accounts: "overview", service: "update" };
  const err = sectionErrors[errKey[section] ?? section];
  const errNote = err ? <p className="mb-2 text-sm font-semibold text-[var(--bad)]">{t("这一块没拉到，点刷新重试，其余板块不受影响", "This section failed to load — tap Refresh; other sections are unaffected")}</p> : null;
  switch (section) {
    case "accounts":
      return <AccountsSection S={S} accounts={accounts} runOp={runOp} opPending={opPending} errNote={errNote} />;
    case "usage":
      return <UsageSection usage={S.usage} errNote={errNote} />;
    case "packages":
      return <PackagesSection packages={S.packages} errNote={errNote} />;
    case "balhist":
      return <BalhistSection balhist={S.balhist} errNote={errNote} />;
    case "tasks":
      return <TasksSection tasks={S.tasks} runOp={runOp} opPending={opPending} errNote={errNote} />;
    case "models":
      return <ModelsSection models={S.models} errNote={errNote} />;
    case "modelRules":
      return <ModelRulesSection data={S.modelRules} accounts={accounts} errNote={errNote} />;
    case "modelLimits":
      return <ModelLimitsSection data={S.modelLimits} errNote={errNote} />;
    case "quotascan":
      return <QuotascanSection data={S.quotascan} runOp={runOp} opPending={opPending} errNote={errNote} />;
    case "proxies":
      return <ProxiesSection data={S.proxies} runOp={runOp} opPending={opPending} errNote={errNote} />;
    case "logs":
      return <LogsSection data={S.logs} errNote={errNote} />;
    case "service":
      return <ServiceSection S={S} runOp={runOp} opPending={opPending} />;
    default:
      return null;
  }
}

function accountState(a: Any): { label: string; tone: "ok" | "warn" | "bad" | "dim" } {
  if (a.disabled) return { label: t("已禁用", "Disabled"), tone: "dim" };
  if (a.cooling) return { label: t("冷却中", "Cooling down"), tone: "warn" };
  if (a.auth_state && a.auth_state !== "ok") return { label: String(a.auth_state), tone: "bad" };
  if (num(a.consecutive_fails) > 0) return { label: t(`连败 ${num(a.consecutive_fails)}`, `${num(a.consecutive_fails)} fails in a row`), tone: "warn" };
  return { label: t("健康", "Healthy"), tone: "ok" };
}

function AccountsSection({ S, accounts, runOp, opPending, errNote }: { S: Any; accounts: Any[]; runOp: RunOp; opPending: boolean; errNote: ReactNode }) {
  const ov = S.overview;
  return (
    <Card
      title={t("账号池", "Accounts")}
      sub={t("积分 · 签到 · 令牌到期 · 今日消耗", "Credits · check-in · token expiry · today's usage")}
      right={ov?.balance_refreshed_at ? <Chip tone="dim">{t("余额", "Balance")} {fmtDate(ov.balance_refreshed_at)}</Chip> : null}
    >
      {errNote}
      <div className="mb-3 flex flex-wrap gap-2">
        <OpBtn label={t("全部签到", "Check in all")} primary disabled={opPending} onClick={() => runOp("checkinAll", t("全部签到", "Check in all"))} />
        <OpBtn label={t("刷新余额", "Refresh balances")} disabled={opPending} onClick={() => runOp("balanceAll", t("刷新余额", "Refresh balances"))} />
        <OpBtn label={t("活跃上报", "Activity ping")} disabled={opPending} onClick={() => runOp("activityAll", t("活跃上报", "Activity ping"))} />
        <OpBtn label={t("旅行巡检", "Travel check")} disabled={opPending} onClick={() => runOp("travelAll", t("旅行巡检", "Travel check"))} />
        <OpBtn label={t("全部保活", "Keepalive all")} disabled={opPending} onClick={() => runOp("keepaliveAll", t("全部保活", "Keepalive all"))} />
      </div>
      {accounts.length === 0 ? (
        <Empty text={t("暂无账号数据，点刷新拉取", "No account data yet — tap Refresh")} />
      ) : (
        <div className="flex flex-col gap-2.5">
          {accounts.map((a, i) => {
            const st = accountState(a);
            const pct = num(a.credits_total) > 0 ? (num(a.credits) / num(a.credits_total)) * 100 : 0;
            return (
              <div key={a.uid ?? i} className="cell rounded-2xl p-3.5">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 shrink-0 rounded-[4px]" style={{ background: ACC_COLORS[i % ACC_COLORS.length] }} />
                  <span className="min-w-0 flex-1 truncate font-semibold">{a.nickname ?? a.uid}</span>
                  {a.realm ? <Chip tone="blue">{a.realm === "cn" ? t("国内", "CN") : String(a.realm)}</Chip> : null}
                  <span className="shrink-0 text-[13px] font-semibold" style={{ color: st.tone === "ok" ? "var(--ok)" : st.tone === "warn" ? "var(--warn)" : st.tone === "bad" ? "var(--bad)" : "var(--dim)" }}>● {st.label}</span>
                </div>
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
                  <span className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap" style={{ color: a.checkin_done ? "var(--ok)" : "var(--warn)" }}>{a.checkin_done ? t("✓ 今日已签到", "✓ Checked in today") : t("今日未签到", "Not checked in")}</span>
                  <Chip tone="dim">{t("今日已耗", "Spent today")} <span className="num">{fmt1(a.daily_credit_spent)}</span></Chip>
                  <Chip tone="dim">{t("令牌到期", "Token expires")} {fmtDay(a.access_expires)}</Chip>
                  {a.token_usage ? <Chip tone="dim">{t("请求", "Requests")} <span className="num">{fmt(a.token_usage.request_count)}</span> · {fmtK(a.token_usage.total_tokens)} tokens</Chip> : null}
                  {a.token_usage?.last_model ? <Chip tone="dim">{String(a.token_usage.last_model)}</Chip> : null}
                  {num(a.in_flight) > 0 ? <Chip tone="blue">{t("在途", "In flight")} {num(a.in_flight)}/{num(a.in_flight_max)}</Chip> : null}
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <OpBtn label={t("签到", "Check in")} ariaLabel={t(`${a.nickname} 签到`, `Check in ${a.nickname}`)} disabled={opPending} onClick={() => runOp("checkin", t(`${a.nickname} 签到`, `Check in ${a.nickname}`), a.uid)} />
                  <OpBtn label={t("刷新余额", "Refresh balance")} ariaLabel={t(`${a.nickname} 刷新余额`, `Refresh balance ${a.nickname}`)} disabled={opPending} onClick={() => runOp("balance", t(`${a.nickname} 刷新余额`, `Refresh balance ${a.nickname}`), a.uid)} />
                  {a.disabled ? (
                    <OpBtn label={t("恢复", "Resume")} ariaLabel={t(`${a.nickname} 恢复`, `Resume ${a.nickname}`)} disabled={opPending} onClick={() => runOp("resume", t(`${a.nickname} 恢复`, `Resume ${a.nickname}`), a.uid)} />
                  ) : (
                    <OpBtn label={t("暂停", "Pause")} ariaLabel={t(`${a.nickname} 暂停`, `Pause ${a.nickname}`)} disabled={opPending} onClick={() => runOp("pause", t(`${a.nickname} 暂停`, `Pause ${a.nickname}`), a.uid)} />
                  )}
                  {st.tone === "bad" ? <OpBtn label={t("复活", "Revive")} ariaLabel={t(`${a.nickname} 复活`, `Revive ${a.nickname}`)} disabled={opPending} onClick={() => runOp("revive", t(`${a.nickname} 复活`, `Revive ${a.nickname}`), a.uid)} /> : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

function UsageSection({ usage, errNote }: { usage: Any; errNote: ReactNode }) {
  // 注意：不能命名为 t，会遮蔽全局翻译函数 t() 导致整页崩溃白屏
  const tot = usage?.totals ?? {};
  const byModel: Any[] = Array.isArray(usage?.by_model) ? [...usage.by_model].sort((x, y) => num(y.credits) - num(x.credits)) : [];
  const byAccount: Any[] = Array.isArray(usage?.by_account) ? usage.by_account : [];
  const series: Any[] = Array.isArray(usage?.series) ? usage.series : [];
  const maxCredits = Math.max(1, ...byModel.map((m) => num(m.credits)));
  const maxReq = Math.max(1, ...series.map((s) => num(s.requests)));
  return (
    <>
      <Card title={t("用量", "Usage")} sub={usage?.since ? t(`近 7 天 · 自 ${fmtDate(usage.since)}`, `Last 7 days · since ${fmtDate(usage.since)}`) : t("近 7 天", "Last 7 days")}>
        {errNote}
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
              <div className="flex items-baseline gap-2">
                <span className="h-3 w-3 rounded-[4px]" style={{ background: ACC_COLORS[i % ACC_COLORS.length] }} />
                <span className="flex-1 truncate font-semibold">{a.nickname}</span>
                <span className="num font-semibold">{fmt(a.remain)}</span>
                <span className="num text-sm text-[var(--dim)]">/ {fmt(a.size)}</span>
              </div>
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

function BalhistSection({ balhist, errNote }: { balhist: Any; errNote: ReactNode }) {
  const series: Any[] = Array.isArray(balhist?.series) ? balhist.series : [];
  return (
    <Card title={t("余额趋势", "Balance Trend")} sub={t("近 7 天 · 每账号一条线", "Last 7 days · one line per account")}>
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
                  <span className="num text-lg font-semibold">{fmt(s.current)}</span>
                  <span className="num text-sm font-semibold" style={{ color: num(s.change) < 0 ? "var(--bad)" : "var(--ok)" }}>{signed(num(s.change))}</span>
                </div>
                <WaveChart values={vals} height={64} color={ACC_COLORS[i % ACC_COLORS.length]!} />
                <div className="num flex flex-wrap justify-between gap-x-3 gap-y-0.5 text-xs text-[var(--dim)]">
                  <span>{t("低", "Low")} {fmt(s.min)} · {t("高", "High")} {fmt(s.max)}</span>
                  {daily.length ? (
                    <span>{daily.map((d: Any) => `${String(d.day).slice(5)} ${signed(num(d.change))}`).join(" · ")}</span>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

function TasksSection({ tasks, runOp, opPending, errNote }: { tasks: Any; runOp: RunOp; opPending: boolean; errNote: ReactNode }) {
  const accs: Any[] = Array.isArray(tasks?.accounts) ? tasks.accounts : [];
  return (
    <Card
      title={t("任务中心", "Tasks")}
      sub={tasks?.age_sec !== undefined ? t(`数据 ${fmtDur(tasks.age_sec)}前${tasks.refreshing ? " · 后台刷新中" : ""}`, `Data from ${fmtDur(tasks.age_sec)} ago${tasks.refreshing ? " · refreshing in background" : ""}`) : t("成长任务与奖励", "Growth tasks & rewards")}
      right={<OpBtn label={t("扫描待办", "Scan pending")} disabled={opPending} onClick={() => runOp("tasksScanAll", t("扫描待办", "Scan pending"))} />}
    >
      {errNote}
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
              <div className="mt-2 flex flex-col gap-1.5">
                {(Array.isArray(a.tasks) ? a.tasks : []).map((task: Any, j: number) => (
                  <div key={task.task_code ?? j} className="flex items-center gap-2 text-sm">
                    <span className="min-w-0 flex-1 truncate" title={task.task_desc ?? task.description ?? ""}>{task.title ?? task.task_code}</span>
                    {num(task.credit) > 0 ? <span className="num text-xs font-semibold text-[var(--warn)]">+{fmt(task.credit)} {t("分", "cr")}</span> : null}
                    <Chip tone={task.claimed || task.accept_status === "claimed" ? "ok" : task.accept_status === "accepted" ? "blue" : "dim"}>
                      {task.claimed || task.accept_status === "claimed" ? t("已领取", "Claimed") : task.accept_status === "accepted" ? t(`进行中 ${num(task.current)}/${num(task.target)}`, `In progress ${num(task.current)}/${num(task.target)}`) : t("未接取", "Not accepted")}
                    </Chip>
                  </div>
                ))}
              </div>
              <div className="mt-2.5 flex gap-2">
                <OpBtn label={t("一键接取", "Accept all")} ariaLabel={t(`${a.nickname} 一键接取`, `Accept all for ${a.nickname}`)} disabled={opPending} onClick={() => runOp("tasksAcceptAll", t(`${a.nickname} 一键接取`, `Accept all for ${a.nickname}`), a.uid)} />
                <OpBtn label={t("一键自动", "Auto all")} ariaLabel={t(`${a.nickname} 一键自动`, `Auto all for ${a.nickname}`)} primary disabled={opPending} onClick={() => runOp("tasksAutoAll", t(`${a.nickname} 一键自动`, `Auto all for ${a.nickname}`), a.uid)} />
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function ModelsSection({ models, errNote }: { models: Any; errNote: ReactNode }) {
  const list: Any[] = Array.isArray(models?.models) ? models.models : [];
  const [q, setQ] = useState("");
  const shown = list.filter((m) => !q || `${m.id} ${m.name}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <Card title={t("模型与档位", "Models & Tiers")} sub={t(`共 ${list.length} 个模型`, `${list.length} models`)}>
      {errNote}
      <input
        aria-label={t("搜索模型", "Search models")}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t("搜索模型", "Search models")}
        className="cell mb-3 w-full rounded-full px-4 py-2.5 text-sm outline-none placeholder:text-[var(--dim)]"
      />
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
                {m.default_effort ? <Chip tone="dim">{t("档位", "Tier")} {String(m.default_effort)}</Chip> : null}
                {m.supports_images ? <Chip tone="dim">{t("识图", "Vision")}</Chip> : null}
                {m.supports_tool_call ? <Chip tone="dim">{t("工具调用", "Tool calls")}</Chip> : null}
                {m.tier ? <Chip tone="dim">{String(m.tier)}</Chip> : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function ModelRulesSection({ data, accounts, errNote }: { data: Any; accounts: Any[]; errNote: ReactNode }) {
  const rules: Any[] = Array.isArray(data?.rules) ? data.rules : [];
  const assignments: Any = data?.assignments ?? {};
  const nick = (uid: string) => accounts.find((a) => a.uid === uid)?.nickname ?? uid.slice(0, 8);
  return (
    <Card title={t("模型规则", "Model Rules")} sub={t("按账号绑定的模型路由规则", "Per-account model routing rules")}>
      {errNote}
      {rules.length === 0 ? (
        <Empty text={t("还没有模型规则，在原面板里创建后这里会显示", "No model rules yet — create them in the original panel and they will show here")} />
      ) : (
        <div className="flex flex-col gap-2">
          {rules.map((r, i) => (
            <div key={r.id ?? i} className="cell rounded-2xl p-3.5">
              <div className="font-semibold">{r.name ?? r.id ?? t(`规则 ${i + 1}`, `Rule ${i + 1}`)}</div>
              <pre className="mt-1 overflow-x-auto text-xs whitespace-pre-wrap text-[var(--dim)]">{JSON.stringify(r, null, 1).slice(0, 600)}</pre>
            </div>
          ))}
        </div>
      )}
      {Object.keys(assignments).length ? (
        <div className="mt-3">
          <div className="mb-1.5 text-[13px] font-semibold text-[var(--dim)]">{t("账号绑定", "Account bindings")}</div>
          <KV rows={Object.entries(assignments).map(([uid, v]) => [nick(uid), Array.isArray(v) ? v.join(", ") : String(v)] as [string, ReactNode])} />
        </div>
      ) : null}
    </Card>
  );
}

function ModelLimitsSection({ data, errNote }: { data: Any; errNote: ReactNode }) {
  const view = data?.view ?? {};
  const rows: Any[] = Array.isArray(view.rows) ? view.rows : [];
  const totals = view.totals ?? {};
  return (
    <Card title={t("限流映射", "Rate Limits")} sub={t(`策略 ${view.policy?.preset ?? "—"} · 共 ${num(totals.models)} 个模型`, `Policy ${view.policy?.preset ?? "—"} · ${num(totals.models)} models`)}>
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
          <div className="flex flex-col gap-2">
            {rows.map((r, i) => {
              const used = num(r.usage?.tokens);
              const quota = num(r.pool?.quota_tokens) || num(r.quota?.token_per_pool);
              return (
                <div key={r.full_name ?? i} className="cell rounded-2xl p-3">
                  <div className="flex items-baseline gap-2 text-sm">
                    <span className="min-w-0 flex-1 truncate font-semibold">{r.full_name ?? r.model}</span>
                    {r.rate ? <Chip tone="dim">{t("倍率", "Rate")} {String(r.rate)}</Chip> : null}
                    <span className="num text-xs text-[var(--dim)]">{fmt(r.usage?.requests)} {t("请求", "req")} · {fmt1(r.usage?.credits)} {t("分", "cr")}</span>
                  </div>
                  {quota > 0 ? (
                    <>
                      <div className="mt-1.5"><Bar value={used} max={quota} color="var(--accent)" /></div>
                      <div className="num mt-1 text-xs text-[var(--dim)]">{t("池用量", "Pool usage")} {fmtK(used)} / {fmtK(quota)} tokens ({fmt1((used / quota) * 100)}%)</div>
                    </>
                  ) : null}
                </div>
              );
            })}
          </div>
        </>
      )}
    </Card>
  );
}

function QuotascanSection({ data, runOp, opPending, errNote }: { data: Any; runOp: RunOp; opPending: boolean; errNote: ReactNode }) {
  const rows: Any[] = Array.isArray(data?.rows) ? data.rows : [];
  return (
    <Card
      title={t("额度扫描", "Quota Scan")}
      sub={t("定期扫描各账号额度余量", "Periodically scans each account's remaining quota")}
      right={<OpBtn label={data?.running ? t("扫描中…", "Scanning…") : t("立即扫描", "Scan now")} primary disabled={opPending || !!data?.running} onClick={() => runOp("quotascanRun", t("额度扫描", "Quota scan"))} />}
    >
      {errNote}
      {!data ? (
        <Empty text={t("暂无扫描数据", "No scan data yet")} />
      ) : (
        <>
          <KV
            rows={[
              [t("状态", "Status"), <span key="s" className="font-semibold" style={{ color: data.enabled ? "var(--ok)" : "var(--dim)" }}>{data.enabled ? t("已启用", "Enabled") : t("未启用", "Disabled")}</span>],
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
                  <pre className="overflow-x-auto text-xs whitespace-pre-wrap">{JSON.stringify(r, null, 1).slice(0, 500)}</pre>
                </div>
              ))}
            </div>
          ) : (
            <Empty text={t("暂无扫描结果", "No scan results yet")} />
          )}
        </>
      )}
    </Card>
  );
}

function ProxiesSection({ data, runOp, opPending, errNote }: { data: Any; runOp: RunOp; opPending: boolean; errNote: ReactNode }) {
  const list: Any[] = Array.isArray(data?.proxies) ? data.proxies : [];
  const health = data?.health ?? {};
  return (
    <Card
      title={t("代理池", "Proxies")}
      sub={t(`共 ${list.length} 个代理`, `${list.length} proxies`)}
      right={<OpBtn label={t("检测全部", "Check all")} disabled={opPending} onClick={() => runOp("proxiesCheck", t("代理检测", "Proxy check"))} />}
    >
      {errNote}
      {list.length === 0 ? (
        <Empty text={t("代理池为空，账号直连上游", "No proxies — accounts connect directly")} />
      ) : (
        <div className="flex flex-col gap-2">
          {list.map((p, i) => (
            <div key={p.id ?? i} className="cell rounded-2xl p-3.5 text-sm">
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate font-semibold">{p.name ?? p.id ?? t(`代理 ${i + 1}`, `Proxy ${i + 1}`)}</span>
                <span className="shrink-0 text-[13px] font-semibold" style={{ color: p.healthy === false ? "var(--bad)" : "var(--ok)" }}>● {p.healthy === false ? t("异常", "Unhealthy") : t("正常", "Healthy")}</span>
              </div>
              <div className="num mt-0.5 truncate text-xs text-[var(--dim)]">{p.url ?? p.address ?? ""}</div>
            </div>
          ))}
        </div>
      )}
      <div className="mt-3">
        <div className="mb-1 text-[13px] font-semibold text-[var(--dim)]">{t("健康检查", "Health check")}</div>
        <KV
          rows={[
            [t("检查地址", "Check URL"), String(health.url ?? "—")],
            [t("间隔 / 超时", "Interval / timeout"), `${num(health.interval_seconds)}s / ${num(health.timeout_seconds)}s`],
            [t("失败 / 恢复阈值", "Fail / recover thresholds"), `${num(health.failure_threshold)} / ${num(health.success_threshold)}`],
          ]}
        />
      </div>
    </Card>
  );
}

function LogsSection({ data, errNote }: { data: Any; errNote: ReactNode }) {
  const entries: Any[] = Array.isArray(data?.entries) ? [...data.entries].reverse() : [];
  const [q, setQ] = useState("");
  const shown = entries.filter((e) => !q || `${e.ch} ${e.text}`.toLowerCase().includes(q.toLowerCase())).slice(0, 120);
  return (
    <Card title={t("运行日志", "Logs")} sub={t(`最近 ${entries.length} 条`, `Latest ${entries.length} entries`)}>
      {errNote}
      <input
        aria-label={t("搜索日志", "Search logs")}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t("搜索日志", "Search logs")}
        className="cell mb-3 w-full rounded-full px-4 py-2.5 text-sm outline-none placeholder:text-[var(--dim)]"
      />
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
  );
}

function ServiceSection({ S, runOp, opPending }: { S: Any; runOp: RunOp; opPending: boolean }) {
  const ov = S.overview ?? {};
  const upd = S.update ?? ov.update ?? {};
  const clients: Any[] = Array.isArray(S.agents?.clients) ? S.agents.clients : [];
  const cfg: Any = S.config?.config ?? {};
  const schedule = cfg.schedule ?? {};
  return (
    <>
      <Card
        title={t("服务状态", "Service")}
        sub={t("版本、运行与更新", "Version, uptime & updates")}
        right={<OpBtn label={t("检查更新", "Check updates")} disabled={opPending} onClick={() => runOp("updateCheck", t("检查更新", "Check updates"))} />}
      >
        <KV
          rows={[
            [t("当前版本", "Current version"), String(upd.current_version ?? ov.version ?? "—")],
            [t("最新版本", "Latest version"), String(upd.latest_version ?? "—")],
            [t("更新状态", "Update status"), <span key="u" className="font-semibold" style={{ color: upd.update_available ? "var(--warn)" : "var(--ok)" }}>{upd.update_available ? t("有新版本可更新", "Update available") : t("已是最新", "Up to date")}</span>],
            [t("已运行", "Uptime"), fmtDur(ov.uptime_sec)],
            [t("账号", "Accounts"), t(`${num(ov.healthy)} 健康 / ${num(ov.total)} 总 · 冷却 ${num(ov.cooling)} · 禁用 ${num(ov.disabled)}`, `${num(ov.healthy)} healthy / ${num(ov.total)} total · ${num(ov.cooling)} cooling · ${num(ov.disabled)} disabled`)],
            [t("余额刷新间隔", "Balance refresh interval"), ov.balance_refresh_sec ? t(`${num(ov.balance_refresh_sec)} 秒`, `${num(ov.balance_refresh_sec)}s`) : "—"],
            ["Redis", String(ov.redis_mode ?? "—")],
            [t("粘性会话", "Sticky sessions"), fmt(ov.sticky_sessions)],
            [t("监听", "Listen"), String(cfg.listen ?? "—")],
            [t("上次检查更新", "Last update check"), fmtDate(upd.checked_at)],
          ]}
        />
        {upd.release_url ? (
          <a href={String(upd.release_url)} target="_blank" rel="noreferrer" className="btn-gray mt-3 inline-flex rounded-full px-4 py-2 text-[13px] font-semibold">
            {t("查看 Release", "View release")}
          </a>
        ) : null}
      </Card>
      <Card title={t("定时任务", "Scheduled Tasks")} sub={t("面板自动执行的计划", "What the panel runs automatically")}>
        <KV
          rows={[
            [t("自动签到", "Auto check-in"), schedule.checkin_enabled === false ? t("关", "Off") : t(`开 · ${(schedule.checkin_hours ?? []).join("、") || "—"} 点`, `On · ${(schedule.checkin_hours ?? []).map((h: Any) => `${h}:00`).join(", ") || "—"}`)],
            [t("旅行巡检", "Travel check"), schedule.travel_enabled === false ? t("关", "Off") : t(`开 · ${(schedule.travel_hours ?? []).join("、") || "—"} 点`, `On · ${(schedule.travel_hours ?? []).map((h: Any) => `${h}:00`).join(", ") || "—"}`)],
            [t("活跃上报", "Activity ping"), t(`${(schedule.activity_hours ?? []).join("、") || "—"} 点`, `${(schedule.activity_hours ?? []).map((h: Any) => `${h}:00`).join(", ") || "—"}`)],
            [t("保活", "Keepalive"), t(`${(schedule.keepalive_hours ?? []).join("、") || "—"} 点`, `${(schedule.keepalive_hours ?? []).map((h: Any) => `${h}:00`).join(", ") || "—"}`)],
            [t("成长任务", "Growth tasks"), t(`${(schedule.growth_hours ?? []).join("、") || "—"} 点`, `${(schedule.growth_hours ?? []).map((h: Any) => `${h}:00`).join(", ") || "—"}`)],
          ]}
        />
      </Card>
      {clients.length ? (
        <Card title={t("客户端接入", "Client Setup")} sub={t("把这些客户端指向本网关即可", "Point these clients at this gateway")}>
          <div className="flex flex-col gap-2">
            {clients.map((c, i) => (
              <div key={c.id ?? i} className="cell rounded-2xl p-3.5">
                <div className="flex items-center gap-2">
                  <span className="flex-1 font-semibold">{c.label ?? c.id}</span>
                  {c.protocol ? <Chip tone="blue">{String(c.protocol)}</Chip> : null}
                </div>
                {c.desc ? <p className="mt-0.5 text-[13px] text-[var(--dim)]">{c.desc}</p> : null}
              </div>
            ))}
          </div>
        </Card>
      ) : null}
      <Card title={t("配置概览", "Config Overview")} sub={t("敏感项已打码，改配置请回原面板", "Secrets are masked — edit config in the original panel")}>
        <KV
          rows={Object.entries(cfg)
            .filter(([k]) => k !== "api_key")
            .map(([k, v]) => [
              k,
              v && typeof v === "object"
                ? Array.isArray(v)
                  ? t(`${v.length} 项`, `${v.length} items`)
                  : t(`${Object.keys(v as Any).length} 项`, `${Object.keys(v as Any).length} items`)
                : String(v),
            ] as [string, ReactNode])}
        />
      </Card>
    </>
  );
}
