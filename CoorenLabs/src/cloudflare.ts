type CloudflareEnv = Record<string, unknown>;

type CloudflareContext = {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
};

export default {
  async fetch(
    request: Request,
    bindings: CloudflareEnv,
    _context: CloudflareContext,
  ): Promise<Response> {
    (globalThis as { __OTAKU_CLOUDFLARE_WORKER__?: boolean })
      .__OTAKU_CLOUDFLARE_WORKER__ = true;

    const origin = new URL(request.url).origin;
    const { setCloudflareEnv } = await import("./core/runtime");
    setCloudflareEnv({
      ...bindings,
      SERVER_ORIGIN:
        typeof bindings.SERVER_ORIGIN === "string" &&
        bindings.SERVER_ORIGIN.length > 0
          ? bindings.SERVER_ORIGIN
          : origin,
    });

    const { default: app } = await import("./app");
    return app.fetch(request);
  },
};
