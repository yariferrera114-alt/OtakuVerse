type CloudflareEnv = Record<string, unknown>;

type CloudflareContext = {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
};

const RENDER_FALLBACK = "https://otakuverse-8jej.onrender.com";

function shouldUseRenderFallback(pathname: string) {
  return (
    pathname.startsWith("/meta/anilist/") ||
    pathname.startsWith("/anime/miruro/")
  );
}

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
    const response = await app.fetch(request);
    const { pathname, search } = new URL(request.url);
    if (
      shouldUseRenderFallback(pathname) &&
      (response.status === 404 ||
        response.status === 403 ||
        response.status >= 500)
    ) {
      const fallback = await fetch(`${RENDER_FALLBACK}${pathname}${search}`, {
        headers: request.headers,
        redirect: "follow",
      });
      if (fallback.ok) return fallback;
    }
    return response;
  },
};
