// 特权层：面板接口转发。需要读出口代理环境变量走 Tailscale 隧道，
// 普通 action 代码不许读 process，故放在这里。
//
// 快速路径（实测 2026-12-25，真实地址）：隧道 RTT 约 450ms，
// 每请求新建 CONNECT 要 1~2 秒，14 个请求逐个建连/低并发分轮
// 叠加退避重试就是几十秒。改法：一条隧道连接复用 + HTTP/1.1
// 流水线，一次把全部请求发完、按序读响应，零重试等待。
// 实测：核心 3 板块约 2.6 秒出数据，全部 14 板块约 7.9 秒。
import net from "node:net";
import tls from "node:tls";
import { definePrivilegedContracts, definePrivilegedHandlers, z } from "@hatch/space-sdk";

export const contracts = definePrivilegedContracts({
  panelFetch: {
    request: z.object({
      url: z.string().max(600),
      method: z.string().max(10),
      key: z.string().max(300),
      bodyJson: z.string().max(12000).nullable(),
      useProxy: z.boolean(),
      timeoutMs: z.number().int().min(1000).max(150000),
    }),
    response: z.object({
      ok: z.boolean(),
      status: z.number(),
      error: z.string(),
      network: z.boolean(),
      timedOut: z.boolean(),
      data: z.unknown(),
    }),
    timeoutMs: 160000,
  },
  panelBatch: {
    request: z.object({
      base: z.string().max(400),
      key: z.string().max(300),
      useProxy: z.boolean(),
      items: z
        .array(z.object({ name: z.string().max(40), path: z.string().max(400) }))
        .min(1)
        .max(32),
      concurrency: z.number().int().min(1).max(32),
      deadlineMs: z.number().int().min(5000).max(60000),
    }),
    response: z.object({
      results: z.array(
        z.object({
          name: z.string(),
          ok: z.boolean(),
          status: z.number(),
          error: z.string(),
          network: z.boolean(),
          timedOut: z.boolean(),
          attempts: z.number(),
          data: z.unknown(),
        }),
      ),
    }),
    timeoutMs: 70000,
  },
});

function tunnelProxy(): URL | null {
  const raw =
    process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy;
  if (!raw) return null;
  try {
    const u = new URL(raw);
    u.port = "3130";
    return u;
  } catch {
    return null;
  }
}

type PanelFetchResult = {
  ok: boolean;
  status: number;
  error: string;
  network: boolean;
  timedOut: boolean;
  data: unknown;
};

type BatchResult = PanelFetchResult & { name: string; attempts: number };

async function fetchOnce(
  url: string,
  method: string,
  key: string,
  bodyJson: string | null,
  proxy: string | null,
  timeoutMs: number,
): Promise<PanelFetchResult> {
  const controller = new AbortController();
  let timedOut = false;
  const abortTimer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const work = (async (): Promise<PanelFetchResult> => {
    try {
      const init: Record<string, unknown> = {
        method,
        headers: {
          Authorization: `Bearer ${key}`,
          Accept: "application/json",
          ...(bodyJson !== null ? { "Content-Type": "application/json" } : {}),
        },
        signal: controller.signal,
      };
      if (bodyJson !== null) init.body = bodyJson;
      if (proxy) init.proxy = proxy;
      const r = await fetch(url, init as RequestInit);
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
        return { ok: false, status: r.status, error: msg, network: false, timedOut: false, data: null };
      }
      return { ok: true, status: r.status, error: "", network: false, timedOut: false, data };
    } catch (e) {
      return {
        ok: false,
        status: 0,
        error: timedOut ? "timeout" : e instanceof Error ? e.message : String(e),
        network: true,
        timedOut,
        data: null,
      };
    }
  })();
  const hardCap = new Promise<PanelFetchResult>((resolve) => {
    setTimeout(() => {
      timedOut = true;
      controller.abort();
      resolve({ ok: false, status: 0, error: "timeout", network: true, timedOut: true, data: null });
    }, timeoutMs + 2000);
  });
  try {
    return await Promise.race([work, hardCap]);
  } finally {
    clearTimeout(abortTimer);
  }
}

/* ── 单连接流水线批量 GET ─────────────────────────────── */

class Reader {
  buf: Buffer = Buffer.alloc(0);
  private waiters: (() => void)[] = [];
  private failure: Error | null = null;
  constructor(socket: net.Socket) {
    socket.on("data", (d: Buffer) => {
      this.buf = Buffer.concat([this.buf, d]);
      this.wake();
    });
    socket.on("error", (e: Error) => {
      this.failure = e;
      this.wake();
    });
    socket.on("close", () => {
      if (!this.failure) this.failure = new Error("socket closed");
      this.wake();
    });
  }
  private wake() {
    this.waiters.splice(0).forEach((w) => w());
  }
  private async waitMore(deadlineAt: number): Promise<void> {
    if (this.failure) throw this.failure;
    const remain = deadlineAt - Date.now();
    if (remain <= 0) throw new Error("timeout");
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("timeout")), remain);
      this.waiters.push(() => {
        clearTimeout(timer);
        resolve();
      });
    });
    if (this.failure && this.buf.length === 0) throw this.failure;
  }
  async until(marker: string, deadlineAt: number): Promise<number> {
    for (;;) {
      const idx = this.buf.indexOf(marker);
      if (idx >= 0) return idx;
      if (this.failure) throw this.failure;
      await this.waitMore(deadlineAt);
    }
  }
  async need(n: number, deadlineAt: number): Promise<void> {
    while (this.buf.length < n) {
      if (this.failure) throw this.failure;
      await this.waitMore(deadlineAt);
    }
  }
  async response(deadlineAt: number): Promise<{ status: number; body: Buffer }> {
    const idx = await this.until("\r\n\r\n", deadlineAt);
    const head = this.buf.subarray(0, idx).toString("latin1");
    const status = Number(head.split(" ")[1] ?? 0);
    this.buf = this.buf.subarray(idx + 4);
    if (/transfer-encoding:\s*chunked/i.test(head)) {
      const chunks: Buffer[] = [];
      for (;;) {
        const li = await this.until("\r\n", deadlineAt);
        const size = parseInt(this.buf.subarray(0, li).toString("latin1").trim(), 16);
        this.buf = this.buf.subarray(li + 2);
        if (!Number.isFinite(size)) throw new Error("bad chunk");
        if (size === 0) {
          // 尾部 trailer 以空行结束
          const ti = await this.until("\r\n", deadlineAt);
          this.buf = this.buf.subarray(ti + 2);
          break;
        }
        await this.need(size + 2, deadlineAt);
        chunks.push(this.buf.subarray(0, size));
        this.buf = this.buf.subarray(size + 2);
      }
      return { status, body: Buffer.concat(chunks) };
    }
    const cl = /content-length:\s*(\d+)/i.exec(head);
    const n = cl ? Number(cl[1]) : 0;
    await this.need(n, deadlineAt);
    const body = this.buf.subarray(0, n);
    this.buf = this.buf.subarray(n);
    return { status, body };
  }
}

function connectRaw(host: string, port: number, deadlineAt: number): Promise<net.Socket> {
  return new Promise((resolve, reject) => {
    const s = net.connect(port, host);
    const timer = setTimeout(() => {
      s.destroy();
      reject(new Error("timeout"));
    }, Math.max(1000, deadlineAt - Date.now()));
    s.once("error", (e) => {
      clearTimeout(timer);
      reject(e);
    });
    s.once("connect", () => {
      clearTimeout(timer);
      resolve(s);
    });
  });
}

async function openConnection(
  target: URL,
  proxy: URL | null,
  deadlineAt: number,
): Promise<net.Socket> {
  const isHttps = target.protocol === "https:";
  const host = target.hostname;
  const port = target.port ? Number(target.port) : isHttps ? 443 : 80;
  let socket: net.Socket;
  if (proxy) {
    socket = await connectRaw(proxy.hostname, Number(proxy.port || 3130), deadlineAt);
    const auth = proxy.username
      ? `\r\nProxy-Authorization: Basic ${Buffer.from(
          `${decodeURIComponent(proxy.username)}:${decodeURIComponent(proxy.password)}`,
        ).toString("base64")}`
      : "";
    socket.write(
      `CONNECT ${host}:${port} HTTP/1.1\r\nHost: ${host}:${port}${auth}\r\n\r\n`,
    );
    // 读 CONNECT 响应头，剩余字节留给后续 Reader
    const reader = new Reader(socket);
    const idx = await reader.until("\r\n\r\n", deadlineAt);
    const head = reader.buf.subarray(0, idx).toString("latin1");
    if (!/ 200 /.test(head.split("\r\n")[0] ?? "")) {
      socket.destroy();
      throw new Error(`CONNECT ${head.split("\r\n")[0] ?? "failed"}`);
    }
    const rest = reader.buf.subarray(idx + 4);
    socket.pause();
    socket.removeAllListeners("data");
    socket.removeAllListeners("error");
    socket.removeAllListeners("close");
    if (rest.length) socket.unshift(rest);
  } else if (!isHttps) {
    socket = await connectRaw(host, port, deadlineAt);
  } else {
    socket = tls.connect({ host, port, servername: host }) as net.Socket;
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("timeout")), Math.max(1000, deadlineAt - Date.now()));
      socket.once("secureConnect", () => {
        clearTimeout(timer);
        resolve();
      });
      socket.once("error", (e) => {
        clearTimeout(timer);
        reject(e);
      });
    });
    return socket;
  }
  if (isHttps) {
    const secure = tls.connect({ socket, servername: host }) as net.Socket;
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("timeout")), Math.max(1000, deadlineAt - Date.now()));
      secure.once("secureConnect", () => {
        clearTimeout(timer);
        resolve();
      });
      secure.once("error", (e) => {
        clearTimeout(timer);
        reject(e);
      });
    });
    return secure;
  }
  return socket;
}

async function pipelinedBatch(
  base: string,
  key: string,
  proxy: URL | null,
  items: { name: string; path: string }[],
  deadlineAt: number,
): Promise<BatchResult[]> {
  const target = new URL(base);
  const prefix = target.pathname.replace(/\/+$/, "");
  const socket = await openConnection(target, proxy, deadlineAt);
  const reader = new Reader(socket);
  socket.resume(); // CONNECT 阶段 pause 过，显式恢复流动，否则响应永远不来
  const hostHeader = target.host;
  try {
    for (const item of items) {
      socket.write(
        `GET ${prefix}/panel/api/${item.path} HTTP/1.1\r\n` +
          `Host: ${hostHeader}\r\n` +
          `Authorization: Bearer ${key}\r\n` +
          `Accept: application/json\r\n` +
          `Connection: keep-alive\r\n\r\n`,
      );
    }
    const results: BatchResult[] = [];
    for (const item of items) {
      try {
        const { status, body } = await reader.response(deadlineAt);
        const text = body.toString("utf8");
        let data: unknown = null;
        try {
          data = JSON.parse(text);
        } catch {
          data = { raw: text.slice(0, 500) };
        }
        if (status < 200 || status >= 300) {
          const msg =
            data && typeof data === "object" && "error" in data
              ? String((data as Record<string, unknown>).error)
              : `HTTP ${status}`;
          results.push({
            name: item.name, ok: false, status, error: msg,
            network: false, timedOut: false, attempts: 1, data: null,
          });
        } else {
          results.push({
            name: item.name, ok: true, status, error: "",
            network: false, timedOut: false, attempts: 1, data,
          });
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        results.push({
          name: item.name, ok: false, status: 0, error: msg,
          network: true, timedOut: msg === "timeout", attempts: 1, data: null,
        });
        // 连接已断/超时，后面排队的响应也拿不到了，直接标记剩余项。
        for (const rest of items.slice(results.length)) {
          results.push({
            name: rest.name, ok: false, status: 0, error: msg,
            network: true, timedOut: msg === "timeout", attempts: 0, data: null,
          });
        }
        break;
      }
    }
    return results;
  } finally {
    socket.destroy();
  }
}

export const handlers = definePrivilegedHandlers(contracts, {
  async panelFetch(args): Promise<PanelFetchResult> {
    const proxy = args.useProxy ? tunnelProxy() : null;
    if (args.useProxy && !proxy) {
      return { ok: false, status: 0, error: "no-proxy", network: true, timedOut: false, data: null };
    }
    return fetchOnce(args.url, args.method, args.key, args.bodyJson, proxy?.toString() ?? null, args.timeoutMs);
  },

  async panelBatch(args) {
    const proxy = args.useProxy ? tunnelProxy() : null;
    if (args.useProxy && !proxy) {
      return {
        results: args.items.map((it) => ({
          name: it.name, ok: false, status: 0, error: "no-proxy",
          network: true, timedOut: false, attempts: 0, data: null,
        })),
      };
    }
    const deadlineAt = Date.now() + args.deadlineMs;
    try {
      const results = await pipelinedBatch(args.base, args.key, proxy, args.items, deadlineAt);
      return { results };
    } catch (e) {
      // 建连阶段就失败：全部标记网络错误，由上层决定是否换通道，
      // 这里不重试、不等待。
      const msg = e instanceof Error ? e.message : String(e);
      return {
        results: args.items.map((it) => ({
          name: it.name, ok: false, status: 0, error: msg,
          network: true, timedOut: msg === "timeout", attempts: 1, data: null,
        })),
      };
    }
  },
});
