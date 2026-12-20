type DenoRuntime = {
  env: { get(key: string): string | undefined };
  serve(
    options: { port: number },
    handler: (request: Request) => Response | Promise<Response>,
  ): unknown;
};

export const deno = (globalThis as { Deno?: DenoRuntime }).Deno;
export const isBun = typeof Bun !== "undefined";
export const isCloudflare =
  (globalThis as { __OTAKU_CLOUDFLARE_WORKER__?: boolean })
    .__OTAKU_CLOUDFLARE_WORKER__ === true;
export const isNode = !isBun && !deno && !isCloudflare;

let cloudflareEnv: Record<string, unknown> | undefined;

export function setCloudflareEnv(env: Record<string, unknown>) {
  cloudflareEnv = env;
}

export const env = new Proxy({} as Record<string, string | undefined>, {
  get: (_, key: string) => {
    if (deno) return deno.env.get(key);
    if (cloudflareEnv) {
      const value = cloudflareEnv[key];
      return value === undefined || value === null ? undefined : String(value);
    }
    return (globalThis as {
      process?: { env?: Record<string, string | undefined> };
    }).process?.env?.[key];
  },
});
