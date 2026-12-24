// WorkBuddy 面板：接口直连代理。
// 地址与密码只存客户端 localStorage，每次请求随参数传入，服务端不落库、不缓存。
// 面板 API 无 CORS 且拦截跨站请求，浏览器无法直连，故由 action 转发：
// 先试直连，失败再试 Tailscale 代理隧道（出口代理端口 3130）；私有地址反序。
import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { contracts } from "@space/privileged";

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
    if (path.endsWith("/panel")) path = path.slice(0, -"/panel".length);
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
  | { ok: false; status: number; error: string; network: boolean };

async function panelFetch(
  ctx: Ctx,
  base: string,
  key: string,
  path: string,
  method: string,
  body: unknown,
  useProxy: boolean,
): Promise<FetchResult> {
  const r = await ctx.executePrivileged(contracts.panelFetch, {
    url: `${base}/panel/api/${path}`,
    method,
    key,
    bodyJson: body !== undefined ? JSON.stringify(body) : null,
    useProxy,
  });
  return r.ok
    ? { ok: true, status: r.status, data: r.data }
    : { ok: false, status: r.status, error: r.error, network: r.network };
}

// 先用偏好通道并行拉，网络失败的再换另一条通道重试一次。
async function fetchWithFallback(
  ctx: Ctx,
  base: string,
  key: string,
  path: string,
  method = "GET",
  body?: unknown,
): Promise<FetchResult> {
  const preferProxy = isPrivateHost(base);
  const first = await panelFetch(ctx, base, key, path, method, body, preferProxy);
  if (first.ok || !first.network) return first;
  const second = await panelFetch(ctx, base, key, path, method, body, !preferProxy);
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
    description: "用用户填写的面板地址与密码并行拉取 WorkBuddy 面板全部板块数据（不落库）。",
    privileged: [contracts.panelFetch],
    request: z.object(creds),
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
      const entries = Object.entries(ENDPOINTS);
      const results = await Promise.all(
        entries.map(async ([name, path]) => [name, await fetchWithFallback(ctx, base, args.key, path)] as const),
      );
      const sections: Record<string, unknown> = {};
      const sectionErrors: Record<string, string> = {};
      let authFailed = false;
      let networkFailed = 0;
      for (const [name, r] of results) {
        if (r.ok) {
          let data = redact(r.data);
          if (name === "logs" && data && typeof data === "object") {
            const d = data as Record<string, unknown>;
            if (Array.isArray(d.entries)) d.entries = d.entries.slice(-200);
          }
          sections[name] = data;
        } else {
          sectionErrors[name] = r.error;
          if (r.status === 401 || r.status === 403) authFailed = true;
          if (r.network) networkFailed += 1;
        }
      }
      const elapsedMs = Date.now() - t0;
      if (!sections.overview) {
        if (authFailed) {
          return { ok: false, error: "密码不对或已失效，重新填写", errorKind: "auth" as const, elapsedMs, fetchedAt, sections, sectionErrors };
        }
        if (networkFailed === entries.length) {
          return { ok: false, error: "连不上这个地址：确认面板在运行、Tailscale 已连接、地址端口无误", errorKind: "network" as const, elapsedMs, fetchedAt, sections, sectionErrors };
        }
        return { ok: false, error: sectionErrors.overview ?? "拉取失败", errorKind: "other" as const, elapsedMs, fetchedAt, sections, sectionErrors };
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
          error: r.status === 401 ? "密码不对或已失效" : r.network ? "连不上这个地址" : r.error,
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
} satisfies ActionsModule;
