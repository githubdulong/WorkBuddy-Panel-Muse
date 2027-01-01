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
  usage: "usage?hours=168",
  packages: "packages",
  balhist: "balance_history?days=7",
  tasks: "tasks/live",
  tasksQueue: "tasks/queue",
  tasksJobs: "tasks/jobs",
  tasksHistory: "tasks?limit=100",
  campaign: "campaign",
  vouchers: "school/vouchers",
  models: "models",
  modelsFresh: "models?refresh=1",
  modelRules: "model_rules",
  modelLimits: "model_limits",
  modelLimitsFresh: "model_limits?refresh=1",
  modelProbes: "model_probes",
  quotascan: "quotascan",
  proxies: "proxies",
  logs: "logs",
  requestLogs: "request_logs?limit=200",
  conversations: "usage/conversations?limit=50",
  deviceToken: "device_token",
  transferBackups: "accounts/transfer/backups",
  agentClient: "agent_config",
  errorSummary: "error_summary",
  requestMetrics: "request_metrics?recent=0",
  cacheStats: "cache_stats",
  creditHistory: "credit_history",
  config: "config",
  agents: "agent_config",
  update: "update",
};

type OpArgs = {
  uid: string; code: string; value: string; value2: string; text: string;
  flag: boolean; num: number; num2: number; num3: number; list: string[];
};
const acc = (a: OpArgs, suffix: string) => `accounts/${encodeURIComponent(a.uid)}/${suffix}`;
// 白名单操作：与原项目 misakano7545/workbuddy2api-panel 路由逐一对应。
// 不开放：login/import/export/add_apikey（凭证进出）、config 保存（回传脱敏配置会覆盖 api_key）。
const OPS: Record<string, (a: OpArgs) => { path: string; method: string; body?: unknown; timeoutMs?: number }> = {
  checkinAll: () => ({ path: "checkin_all", method: "POST" }),
  balanceAll: () => ({ path: "balance_all", method: "POST", timeoutMs: 90000 }),
  activityAll: () => ({ path: "activity_all", method: "POST", timeoutMs: 90000 }),
  travelAll: () => ({ path: "travel_all", method: "POST", timeoutMs: 90000 }),
  keepaliveAll: () => ({ path: "keepalive_all", method: "POST", timeoutMs: 90000 }),
  reloadAccounts: () => ({ path: "accounts/reload", method: "POST" }),
  restrictionRelease: () => ({ path: "restriction/release", method: "POST" }),
  checkin: (a) => ({ path: acc(a, "checkin"), method: "POST", timeoutMs: 60000 }),
  balance: (a) => ({ path: acc(a, "balance"), method: "POST", timeoutMs: 60000 }),
  travel: (a) => ({ path: acc(a, "travel"), method: "POST", timeoutMs: 60000 }),
  pause: (a) => ({ path: acc(a, "pause"), method: "POST" }),
  resume: (a) => ({ path: acc(a, "resume"), method: "POST" }),
  revive: (a) => ({ path: acc(a, "revive"), method: "POST" }),
  disable: (a) => ({ path: acc(a, "disable"), method: "POST" }),
  remove: (a) => ({ path: acc(a, "remove"), method: "POST" }),
  probeBan: (a) => ({ path: acc(a, "probe_ban"), method: "POST", timeoutMs: 60000 }),
  clearCooldown: (a) => ({ path: acc(a, "clear_cooldown"), method: "POST", body: a.value ? { model: a.value } : {} }),
  remark: (a) => ({ path: acc(a, "remark"), method: "POST", body: { remark: a.value } }),
  group: (a) => ({ path: acc(a, "group"), method: "POST", body: { group: a.value } }),
  tasksAcceptAll: (a) => ({ path: acc(a, "tasks/accept_all"), method: "POST", timeoutMs: 90000 }),
  tasksAutoAll: (a) => ({ path: acc(a, "tasks/auto_all"), method: "POST" }),
  taskAccept: (a) => ({ path: acc(a, "tasks/accept"), method: "POST", body: { task_codes: [a.code] } }),
  taskClaim: (a) => ({ path: acc(a, "tasks/claim"), method: "POST", body: { task_code: a.code } }),
  taskAuto: (a) => ({ path: acc(a, "tasks/auto"), method: "POST", body: { task_code: a.code }, timeoutMs: 120000 }),
  tasksScanAll: () => ({ path: "tasks/scan_all", method: "POST", timeoutMs: 120000 }),
  tasksRunQueue: (a) => ({ path: "tasks/run_queue", method: "POST", body: { concurrency: Math.min(4, Math.max(1, a.num || 1)) }, timeoutMs: 120000 }),
  campaignClaim: (a) => ({ path: "campaign/claim", method: "POST", body: { uids: a.list, dry_run: false }, timeoutMs: 120000 }),
  quotascanRun: () => ({ path: "quotascan/run", method: "POST" }),
  modelHidden: (a) => ({ path: "model_hidden", method: "POST", body: { id: a.value, hidden: a.flag } }),
  modelEffort: (a) => ({ path: "model_effort", method: "POST", body: { id: a.value, effort: a.value2 } }),
  modelTest: (a) => ({ path: "models/test", method: "POST", body: { uid: a.uid, model: a.value }, timeoutMs: 120000 }),
  modelRuleSave: (a) => ({ path: "model_rules", method: "POST", body: { id: a.code, name: a.value, mode: a.value2 || "deny", models: a.list, min_credits: a.num, note: a.text } }),
  modelRuleDelete: (a) => ({ path: "model_rules/delete", method: "POST", body: { id: a.code } }),
  modelRuleApply: (a) => ({ path: "model_rules/apply", method: "POST", body: { id: a.code, uids: a.list, assigned: a.flag } }),
  accountModelRules: (a) => ({ path: acc(a, "model_rules"), method: "POST", body: { ids: a.list } }),
  modelLimitsPreset: (a) => ({ path: "model_limits/policy", method: "POST", body: { op: "preset", id: a.code } }),
  modelLimitsObserve: (a) => ({ path: "model_limits/policy", method: "POST", body: { op: "mode", observe: a.flag } }),
  modelLimitsReset: () => ({ path: "model_limits/policy", method: "POST", body: { op: "reset" } }),
  modelLimitsExport: (a) => ({ path: "model_limits/export", method: "POST", body: { format: a.value || "json" } }),
  proxiesCheck: () => ({ path: "proxies/check", method: "POST" }),
  proxyCheckOne: (a) => ({ path: `proxies/${encodeURIComponent(a.code)}/check`, method: "POST" }),
  proxyDelete: (a) => ({ path: `proxies/${encodeURIComponent(a.code)}`, method: "DELETE" }),
  proxyToggle: (a) => ({ path: `proxies/${encodeURIComponent(a.code)}`, method: "PATCH", body: { name: a.value, url: "", password: "", enabled: a.flag } }),
  proxyImport: (a) => ({ path: "proxies", method: "POST", body: { lines: a.text }, timeoutMs: 60000 }),
  proxyWarp: () => ({ path: "proxies/warp", method: "POST", timeoutMs: 90000 }),
  proxyHealth: (a) => ({ path: "proxies/health", method: "PUT", body: { url: a.value, interval_seconds: a.num, timeout_seconds: a.num2, failure_threshold: a.num3, success_threshold: a.list.length ? Number(a.list[0]) || 1 : 1, max_bindings_per_proxy: 0, rebind_minutes: 0 } }),
  modelToggle: (a) => ({ path: acc(a, "model_toggle"), method: "POST", body: { model: a.value, off: a.flag, note: a.text } }),
  modelLimitsPreview: (a) => ({ path: "model_limits/preview", method: "POST", body: { realm: a.value, model: a.value2 } }),
  deviceTokenRefresh: () => ({ path: "device_token/refresh", method: "POST" }),
  transferRollback: (a) => ({ path: "accounts/transfer/rollback", method: "POST", body: { backup_id: a.code }, timeoutMs: 60000 }),
  accountProxy: (a) => ({ path: acc(a, "proxy"), method: "PUT", body: { mode: a.value || "direct", proxy_id: a.code, region: a.value2 } }),
  realmProxy: (a) => ({ path: `proxies/realm/${a.code === "global" ? "global" : "cn"}`, method: "PUT", body: { mode: a.value || "direct", proxy_id: a.value2 } }),
  errorAck: (a) => ({ path: "error_ack", method: "POST", body: { action: a.value || "ack", keys: a.list } }),
  requestLogsClear: () => ({ path: "request_logs/clear", method: "POST" }),
  usageSave: () => ({ path: "usage/save", method: "POST" }),
  updateCheck: () => ({ path: "update/check", method: "POST", timeoutMs: 90000 }),
  updateProbe: () => ({ path: "update/probe", method: "POST", timeoutMs: 90000 }),
  updateInstall: () => ({ path: "update/install", method: "POST", timeoutMs: 120000 }),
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
// 快速路径：一条连接流水线一次发完（见 privileged.ts），不探活
// 串行、不退避重试。预算 58 秒：2027-01-01 实测隧道吞吐骤降时
// overview 单次 22 秒、balhist（81KB）28~66 秒，旧预算 30 秒 +
// 客户端 20 秒放弃导致永远未连接；客户端分批拉取且等待 68 秒，
// 这里给足预算让慢响应完整回来，部分失败仍按板块记错误。
const TOTAL_BUDGET_MS = 58000;

async function fetchWithFallback(
  ctx: Ctx,
  base: string,
  key: string,
  path: string,
  method = "GET",
  body?: unknown,
  timeoutMs = 30000,
): Promise<FetchResult> {
  const preferProxy = isPrivateHost(base);
  const first = await panelFetch(ctx, base, key, path, method, body, preferProxy, timeoutMs);
  if (first.ok || !first.network || first.timedOut) return first;
  // 私有/Tailscale 地址直连必挂，不再白等第二通道（旧版点了要等两轮才报错，像没反应）。
  if (preferProxy) return first;
  const second = await panelFetch(ctx, base, key, path, method, body, true, Math.min(timeoutMs, 30000));
  return second.ok || !second.network ? second : first;
}


const SENSITIVE = /api_?key|(^|_)token$|secret|password|passwd|credential|private_?key|webhook/i;
function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      // request_logs 的 context 是提示词正文（归档开启时），不下发到界面。
      if (k === "context") continue;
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
      only: z.array(z.string().max(40)).max(32).optional(),
      usageHours: z.number().int().min(1).max(1440).optional(),
      balhistDays: z.number().int().min(1).max(30).optional(),
      agentClient: z.string().trim().max(40).optional(),
      agentModel: z.string().trim().max(120).optional(),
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
          items: names.map((name) => ({
            name,
            path:
              name === "usage" && args.usageHours
                ? `usage?hours=${args.usageHours}`
                : name === "balhist" && args.balhistDays
                  ? `balance_history?days=${args.balhistDays}`
                  : name === "agentClient" && args.agentClient
                    ? `agent_config?client=${encodeURIComponent(args.agentClient)}&base_url=${encodeURIComponent(base)}${args.agentModel ? `&model=${encodeURIComponent(args.agentModel)}` : ""}`
                    : (ENDPOINTS[name] ?? name),
          })),
          concurrency: names.length,
          deadlineMs: TOTAL_BUDGET_MS,
        });
      const absorb = (results: Awaited<ReturnType<typeof batch>>["results"]) => {
        for (const r of results) {
          if (r.ok) {
            let data = redact(r.data);
            if (data && typeof data === "object") {
              const d = data as Record<string, unknown>;
              if (r.name === "logs" && Array.isArray(d.entries)) d.entries = d.entries.slice(-200);
              if (r.name === "requestLogs" && Array.isArray(d.entries)) d.entries = d.entries.slice(0, 200);
              if (r.name === "tasksHistory" && Array.isArray(d.items)) d.items = d.items.slice(0, 100);
              if (r.name === "conversations" && Array.isArray(d.conversations)) d.conversations = d.conversations.slice(0, 50);
              if (r.name === "creditHistory" && Array.isArray(d.entries)) d.entries = d.entries.slice(0, 100);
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
      code: z.string().max(200).default(""),
      value: z.string().max(500).default(""),
      value2: z.string().max(500).default(""),
      text: z.string().max(8000).default(""),
      flag: z.boolean().default(false),
      num: z.number().int().min(0).max(100000000).default(0),
      num2: z.number().int().min(0).max(100000).default(0),
      num3: z.number().int().min(0).max(100000).default(0),
      list: z.array(z.string().max(200)).max(128).default([]),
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
      const { path, method, body, timeoutMs } = make(args);
      const r = await fetchWithFallback(ctx, base, args.key, path, method, body, timeoutMs ?? 30000);
      if (!r.ok) {
        return {
          ok: false,
          error: r.status === 401 ? "密码不对或已失效" : r.timedOut ? "操作超时：面板长时间没响应，可能还在后台执行，稍后刷新确认结果" : r.network ? "连不上这个地址" : r.error,
          message: null,
          data: null,
        };
      }
      const data = redact(r.data);
      let message: string | null = null;
      if (data && typeof data === "object") {
        const d = data as Record<string, unknown>;
        if (typeof d.message === "string" && d.message) message = d.message;
        else if (typeof d.msg === "string" && d.msg) message = d.msg;
        else if (typeof d.verdict === "string") message = d.detail ? `${d.verdict}：${String(d.detail)}` : d.verdict;
        else if (typeof d.credits === "number") message = `余额已更新：${d.credits}${typeof d.credits_total === "number" && d.credits_total > 0 ? ` / ${d.credits_total}` : ""}`;
        else if (d.started === true) message = typeof d.total === "number" ? `已启动，共 ${d.total} 项` : "已启动，后台执行中";
        else if (d.queued === true) message = "已排队检测";
        else if (d.restarting === true) message = "更新已安装，面板正在重启";
        else if (typeof d.changed === "number") message = `已变更 ${d.changed} 个账号`;
        else if (Array.isArray(d.released)) message = d.released.length ? `已释放 ${d.released.length} 个账号` : "没有被连坐暂停的账号";
        else if (typeof d.restored === "number" || typeof d.removed === "number") message = `回滚完成：还原 ${Number(d.restored ?? 0)} 个，移除 ${Number(d.removed ?? 0)} 个${d.warning ? `（${String(d.warning)}）` : ""}`;
        else if (typeof d.off === "boolean" && typeof d.model === "string") message = d.off ? `已关闭该账号的 ${d.model}` : `已恢复该账号的 ${d.model}`;
        else if (d.preview && typeof d.preview === "object") message = "限流预览已生成";
        else if (typeof d.mode === "string" && typeof d.ready === "boolean") message = d.ready ? "设备令牌已就绪" : "设备令牌未就绪";
        else if (Array.isArray(d.results)) {
          const okN = d.results.filter((x) => x && typeof x === "object" && (x as Record<string, unknown>).status === "added").length;
          message = `导入完成：新增 ${okN} / 共 ${d.results.length} 条`;
        }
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
