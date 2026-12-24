// 特权层：面板接口转发。需要读出口代理环境变量走 Tailscale 隧道，
// 普通 action 代码不许读 process，故放在这里。
import { definePrivilegedContracts, definePrivilegedHandlers, z } from "@hatch/space-sdk";

export const contracts = definePrivilegedContracts({
  panelFetch: {
    request: z.object({
      url: z.string().max(600),
      method: z.string().max(10),
      key: z.string().max(300),
      bodyJson: z.string().max(2000).nullable(),
      useProxy: z.boolean(),
    }),
    response: z.object({
      ok: z.boolean(),
      status: z.number(),
      error: z.string(),
      network: z.boolean(),
      data: z.unknown(),
    }),
  },
});

function tunnelProxy(): string | null {
  const raw =
    process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy;
  if (!raw) return null;
  try {
    const u = new URL(raw);
    u.port = "3130";
    return u.toString();
  } catch {
    return null;
  }
}

export const handlers = definePrivilegedHandlers(contracts, {
  async panelFetch(args) {
    const proxy = args.useProxy ? tunnelProxy() : null;
    if (args.useProxy && !proxy) {
      return { ok: false, status: 0, error: "no-proxy", network: true, data: null };
    }
    try {
      const init: Record<string, unknown> = {
        method: args.method,
        headers: {
          Authorization: `Bearer ${args.key}`,
          ...(args.bodyJson !== null ? { "Content-Type": "application/json" } : {}),
        },
        signal: AbortSignal.timeout(20000),
      };
      if (args.bodyJson !== null) init.body = args.bodyJson;
      if (proxy) init.proxy = proxy;
      const r = await fetch(args.url, init as RequestInit);
      const text = await r.text();
      let data: unknown = null;
      try {
        data = JSON.parse(text);
      } catch {
        data = { raw: text.slice(0, 500) };
      }
      if (!r.ok) {
        const msg =
          data && typeof data === "object" && "error" in data
            ? String((data as Record<string, unknown>).error)
            : `HTTP ${r.status}`;
        return { ok: false, status: r.status, error: msg, network: false, data: null };
      }
      return { ok: true, status: r.status, error: "", network: false, data };
    } catch (e) {
      return {
        ok: false,
        status: 0,
        error: e instanceof Error ? e.message : String(e),
        network: true,
        data: null,
      };
    }
  },
});
