// WorkBuddy 面板：接口直连代理。
// 地址与密码持久化在服务端 settings 表（owner-only 读写），客户端打开时取回，
// 不再只靠 localStorage（webview 存储被系统清理后隔天要重填，就是这次修的问题）。
// 面板 API 无 CORS 且拦截跨站请求，浏览器无法直连，故由 action 转发：
// 先试直连，失败再试 Tailscale 代理隧道（出口代理端口 3130）；私有地址反序。
import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { contracts } from "@space/privileged";
import * as schema from "./schema";
import { settings } from "./schema";

const ENDPOINTS: Record<string, string> = {
  overview: "overview",
  usage: "usage?days=7",
  packages: "packages",
  balhist: "balance_history?days=7",
  tasks: "tasks/live",
  models: "models",
  modelRules: "model_rules",
  modelLimits: "model_limits",
  quotascan: "quotascan",
  proxies: "proxies",
  logs: "logs",
  config: "config",
  agents: "agent_config",
  update: "update",
};

const OPS: Record<string, (uid: string) => { path: string; method: string; body?: unknown }> = {
  checkinAll: () => ({ path: "checkin_all", method: "POST" }),
  balanceAll: () => ({ path: "balance_all", method: "POST" }),
  activityAll: () => ({ path: "activity_all", method: "POST" }),
  travelAll: () => ({ path: "travel_all", method: "POST" }),
  keepaliveAll: () => ({ path: "keepalive_all", method: "POST" }),
  checkin: (uid) => ({ path: `accounts/${encodeURIComponent(uid)}/checkin`, method: "POST" }),
  balance: (uid) => ({ path: `accounts/${encodeURIComponent(uid)}/balance`, method: "POST" }),
  pause: (uid) => ({ path: `accounts/${encodeURIComponent(uid)}/pause`, method: "POST" }),
  resume: (uid) => ({ path: `accounts/${encodeURIComponent(uid)}/resume`, method: "POST" }),
  revive: (uid) => ({ path: `accounts/${encodeURIComponent(uid)}/revive`, method: "POST" }),
  tasksAcceptAll: (uid) => ({ path: `accounts/${encodeURIComponent(uid)}/tasks/accept_all`, method: "POST" }),
  tasksAutoAll: (uid) => ({ path: `accounts/${encodeURIComponent(uid)}/tasks/auto_all`, method: "POST" }),
  tasksScanAll: () => ({ path: "tasks/scan_all", method: "POST" }),
  quotascanRun: () => ({ path: "quotascan/run", method: "POST" }),
  proxiesCheck: () => ({ path: "proxies/check", method: "POST" }),
  updateCheck: () => ({ path: "update/check", method: "POST" }),
};

function normalizeBase(raw: string): string | null {
  let s = raw.trim();
  if (!s) return null;
  if (!/^https?:\/\//i.test(s)) s = `http://${s}`;
  try {
    const u = new URL(s);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    let path = u.pathname.replace(/\/+$/, "");
    // 用户可能填 host、host/panel、host/panel/api 任意一种，统一剥到根，
    // 再由 panelFetch 拼 /panel/api/<endpoint>，避免拼成 /panel/api/panel/api/…
    if (path.endsWith("/panel/api")) path = path.slice(0, -"/panel/api".length);
    else if (path.endsWith("/panel")) path = path.slice(0, -"/panel".length);
    return `${u.protocol}//${u.host}${path}`;
  } catch {
    return null;
  }
}

function isPrivateHost(base: string): boolean {
  try {
    const host = new URL(base).hostname.toLowerCase();
    if (host === "localhost" || host.endsWith(".ts.net") || host.endsWith(".local")) return true;
    const m = host.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
    if (!m) return false;
    const a = Number(m[1]);
    const b = Number(m[2]);
    return (
      a === 10 ||
      a === 127 ||
      (a === 192 && b === 168) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 100 && b >= 64 && b <= 127) // Tailscale CGNAT
    );
  } catch {
    return false;
  }
}

type FetchResult =
  | { ok: true; status: number; data: unknown }
  | { ok: false; status: number; error: string; network: boolean; timedOut: boolean };

async function panelFetch(
  ctx: Ctx,
  base: string,
  key: string,
  path: string,
  method: string,
  body: unknown,
  useProxy: boolean,
  timeoutMs: number,
): Promise<FetchResult> {
  const r = await ctx.executePrivileged(contracts.panelFetch, {
    url: `${base}/panel/api/${path}`,
    method,
    key,
    bodyJson: body !== undefined ? JSON.stringify(body) : null,
    useProxy,
    timeoutMs,
  });
  return r.ok
    ? { ok: true, status: r.status, data: r.data }
    : { ok: false, status: r.status, error: r.error, network: r.network, timedOut: r.timedOut };
}

// 通道选择：私有/Tailscale 地址只能走隧道代理，公网地址先直连。
// 快速路径：全部板块一条连接流水线一次发完（见 privileged.ts），
// 不探活串行、不分轮、不退避重试——那些叠加就是几十秒的来源。
const TOTAL_BUDGET_MS = 30000;

async function fetchWithFallback(
  ctx: Ctx,
  base: string,
  key: string,
  path: string,
  method = "GET",
  body?: unknown,
): Promise<FetchResult> {
  const preferProxy = isPrivateHost(base);
  const first = await panelFetch(ctx, base, key, path, method, body, preferProxy, 30000);
  if (first.ok || !first.network || first.timedOut) return first;
  // 连接层失败（非超时）才换通道；超时可能已执行，POST 不重发。
  const second = await panelFetch(ctx, base, key, path, method, body, !preferProxy, 15000);
  return second.ok || !second.network ? second : first;
}


const SENSITIVE = /api_?key|(^|_)token$|secret|password|passwd|credential|private_?key|webhook/i;
function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SENSITIVE.test(k) && typeof v === "string" && v ? "••••••" : redact(v);
    }
    return out;
  }
  return value;
}

function assertOwner(ctx: Ctx): string | null {
  // fail-closed：无已验证身份或非所有者一律拒绝，杜绝未授权 SSRF。
  // 分享给别人时对方在自己的副本里是所有者，填自己的地址密码即可。
  if (!ctx.viewer || !ctx.viewer.isOwner) return "只有空间所有者能连接面板接口";
  return null;
}

const creds = {
  base: z.string().trim().min(1).max(300),
  key: z.string().min(1).max(300),
};

export const Actions = {
  fetchPanel: defineAction({
    description: "用用户填写的面板地址与密码拉取 WorkBuddy 面板板块数据（可只拉指定板块，不落库）。",
    privileged: [contracts.panelBatch],
    request: z.object({
      ...creds,
      only: z.array(z.string().max(40)).max(14).optional(),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      errorKind: z.enum(["auth", "network", "bad_address", "forbidden", "other"]).nullable(),
      elapsedMs: z.number(),
      fetchedAt: z.string(),
      sections: z.record(z.string(), z.unknown()),
      sectionErrors: z.record(z.string(), z.string()),
    }),
    async handler(ctx, args) {
      const t0 = Date.now();
      const fetchedAt = new Date().toISOString();
      const ownerErr = assertOwner(ctx);
      if (ownerErr) {
        return { ok: false, error: ownerErr, errorKind: "forbidden" as const, elapsedMs: 0, fetchedAt, sections: {}, sectionErrors: {} };
      }
      const base = normalizeBase(args.base);
      if (!base) {
        return { ok: false, error: "地址格式不对，填如 100.x.x.x:7863", errorKind: "bad_address" as const, elapsedMs: 0, fetchedAt, sections: {}, sectionErrors: {} };
      }
      const wanted = (args.only?.length ? args.only : Object.keys(ENDPOINTS)).filter(
        (n) => n in ENDPOINTS,
      );
      const names = [...new Set(wanted)];
      const sections: Record<string, unknown> = {};
      const sectionErrors: Record<string, string> = {};
      const batch = (useProxy: boolean) =>
        ctx.executePrivileged(contracts.panelBatch, {
          base,
          key: args.key,
          useProxy,
          items: names.map((name) => ({ name, path: ENDPOINTS[name] ?? name })),
          concurrency: names.length,
          deadlineMs: TOTAL_BUDGET_MS,
        });
      const absorb = (results: Awaited<ReturnType<typeof batch>>["results"]) => {
        for (const r of results) {
          if (r.ok) {
            let data = redact(r.data);
            if (r.name === "logs" && data && typeof data === "object") {
              const d = data as Record<string, unknown>;
              if (Array.isArray(d.entries)) d.entries = d.entries.slice(-200);
            }
            sections[r.name] = data;
            delete sectionErrors[r.name];
          } else {
            // 只下发短码，原始 socket 错误不进界面。
            sectionErrors[r.name] = r.timedOut ? "timeout" : r.network ? "network" : `http-${r.status}`;
          }
        }
      };

      // 一条连接流水线一次拉完。私有地址只走隧道；公网地址直连
      // 全军覆没（网络层）才换隧道再试一次，不等待、不退避。
      const preferProxy = isPrivateHost(base);
      absorb((await batch(preferProxy)).results);
      if (!preferProxy && Object.keys(sections).length === 0 &&
          Object.values(sectionErrors).every((e) => e === "network" || e === "timeout")) {
        for (const k of Object.keys(sectionErrors)) delete sectionErrors[k];
        absorb((await batch(true)).results);
      }
      const elapsedMs = Date.now() - t0;
      const anyOk = Object.keys(sections).length > 0;
      if (!anyOk) {
        const authFail = Object.values(sectionErrors).some((e) => e === "http-401" || e === "http-403");
        return {
          ok: false,
          error: authFail ? "密码不对或已失效，重新填写" : "连不上：确认面板在运行、Tailscale 已连接、地址端口无误",
          errorKind: authFail ? ("auth" as const) : ("network" as const),
          elapsedMs, fetchedAt, sections, sectionErrors,
        };
      }
      return { ok: true, error: null, errorKind: null, elapsedMs, fetchedAt, sections, sectionErrors };
    },
  }),

  panelAction: defineAction({
    description: "对 WorkBuddy 面板执行白名单操作（签到、刷新余额、任务、扫描、检查更新等）。",
    privileged: [contracts.panelFetch],
    request: z.object({
      ...creds,
      op: z.string().min(1).max(40),
      uid: z.string().max(100).default(""),
    }),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      message: z.string().nullable(),
      data: z.unknown(),
    }),
    async handler(ctx, args) {
      const ownerErr = assertOwner(ctx);
      if (ownerErr) return { ok: false, error: ownerErr, message: null, data: null };
      const base = normalizeBase(args.base);
      if (!base) return { ok: false, error: "地址格式不对", message: null, data: null };
      const make = OPS[args.op];
      if (!make) return { ok: false, error: "不支持的操作", message: null, data: null };
      const { path, method, body } = make(args.uid);
      const r = await fetchWithFallback(ctx, base, args.key, path, method, body);
      if (!r.ok) {
        return {
          ok: false,
          error: r.status === 401 ? "密码不对或已失效" : r.timedOut ? "操作超时：面板没在 30 秒内响应，稍后刷新确认结果" : r.network ? "连不上这个地址" : r.error,
          message: null,
          data: null,
        };
      }
      const data = redact(r.data);
      let message: string | null = null;
      if (data && typeof data === "object") {
        const d = data as Record<string, unknown>;
        if (typeof d.message === "string") message = d.message;
        else if (typeof d.msg === "string") message = d.msg;
      }
      return { ok: true, error: null, message, data };
    },
  }),
  getSettings: defineAction({
    description: "读取持久化保存的面板地址、密码与主题/语言偏好（仅所有者）。",
    request: z.object({}),
    response: z.object({
      ok: z.boolean(),
      error: z.string().nullable(),
      base: z.string(),
      key: z.string(),
      themeColor: z.string(),
      themeMode: z.string(),
      lang: z.string(),
    }),
    async handler(ctx) {
      const empty = { base: "", key: "", themeColor: "", themeMode: "", lang: "" };
      const ownerErr = assertOwner(ctx);
      if (ownerErr) return { ok: false, error: ownerErr, ...empty };
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(settings).limit(1);
      const row = rows[0];
      if (!row) return { ok: true, error: null, ...empty };
      return {
        ok: true,
        error: null,
        base: row.base,
        key: row.key,
        themeColor: row.themeColor,
        themeMode: row.themeMode,
        lang: row.lang,
      };
    },
  }),

  saveSettings: defineAction({
    description: "持久化保存面板地址、密码或主题/语言偏好（仅所有者，只更新传入字段）。",
    request: z.object({
      base: z.string().trim().max(300).optional(),
      key: z.string().max(300).optional(),
      themeColor: z.string().trim().max(20).optional(),
      themeMode: z.enum(["auto", "light", "dark"]).optional(),
      lang: z.enum(["zh", "en"]).optional(),
    }),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx, args) {
      const ownerErr = assertOwner(ctx);
      if (ownerErr) return { ok: false, error: ownerErr };
      const patch: Record<string, string | number> = { updatedAt: Date.now() };
      if (args.base !== undefined) patch.base = args.base;
      if (args.key !== undefined) patch.key = args.key;
      if (args.themeColor !== undefined) patch.themeColor = args.themeColor;
      if (args.themeMode !== undefined) patch.themeMode = args.themeMode;
      if (args.lang !== undefined) patch.lang = args.lang;
      const db = ctx.db<typeof schema>();
      await db
        .insert(settings)
        .values({ id: 1, ...patch })
        .onConflictDoUpdate({ target: settings.id, set: patch });
      return { ok: true, error: null };
    },
  }),

  clearCreds: defineAction({
    description: "清除持久化保存的面板地址与密码（仅所有者，主题/语言保留）。",
    request: z.object({}),
    response: z.object({ ok: z.boolean(), error: z.string().nullable() }),
    async handler(ctx) {
      const ownerErr = assertOwner(ctx);
      if (ownerErr) return { ok: false, error: ownerErr };
      const db = ctx.db<typeof schema>();
      await db
        .insert(settings)
        .values({ id: 1, base: "", key: "", updatedAt: Date.now() })
        .onConflictDoUpdate({
          target: settings.id,
          set: { base: "", key: "", updatedAt: Date.now() },
        });
      return { ok: true, error: null };
    },
  }),
} satisfies ActionsModule;
