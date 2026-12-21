type CloudflareEnv = Record<string, unknown>;

type CloudflareContext = {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
};

const RENDER_FALLBACK = "https://otakuverse-8jej.onrender.com";

function shouldUseRenderFallback(pathname: string) {
  return pathname.startsWith("/meta/anilist/");
}

function renderFallbackPath(pathname: string) {
  return pathname.replace(/^\/meta\/anilist\/Animes\/(\d+)$/, "/meta/anilist/anime/$1");
}

async function normalizeRenderAnimeDetail(response: Response, pathname: string) {
  if (!/^\/meta\/anilist\/Animes\/\d+$/.test(pathname) || !response.ok) {
    return response;
  }
  const body = await response.json().catch(() => null);
  const data = body?.data;
  if (!data || !Array.isArray(data.streamingEpisodes)) return response;
  const seen = new Set<string>();
  const externalLinks = data.streamingEpisodes.flatMap((episode: any) => {
    const url = typeof episode?.url === "string" ? episode.url : "";
    if (!url || seen.has(url)) return [];
    seen.add(url);
    return [{ url, site: episode.site || "Streaming", type: "STREAMING" }];
  });
  return Response.json(
    {
      ...body,
      data: {
        ...data,
        externalLinks:
          Array.isArray(data.externalLinks) && data.externalLinks.length > 0
            ? data.externalLinks
            : externalLinks,
      },
    },
    { status: response.status },
  );
}

const CACHEABLE_PATH = /^\/(meta|manga|(?:Animes|anime)\/(?!anivexa\/(?:stream|embed|sources)|.*\/watch)|tv\/[^/]+\/(?:info|episodes|sources)|music\/[^/]+\/(?:search|info))/;

function isCacheable(pathname: string, request: Request) {
  if (request.method !== "GET") return false;
  if (pathname.includes("/proxy")) return false;
  if (pathname.includes("/m3u8")) return false;
  if (pathname.includes("/image/")) return false;
  if (pathname.includes("/stream/")) return false;
  if (pathname.includes("/embed/")) return false;
  if (pathname.includes("/sources")) return false;
  return CACHEABLE_PATH.test(pathname);
}

function withCacheControl(response: Response, seconds: number) {
  if (response.headers.has("Cache-Control")) return response;
  const headers = new Headers(response.headers);
  headers.set(
    "Cache-Control",
    `public, max-age=0, s-maxage=${seconds}`,
  );
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function withCors(request: Request, response: Response) {
  const headers = new Headers(response.headers);
  const origin = request.headers.get("Origin") || "*";
  headers.set("Access-Control-Allow-Origin", origin);
  headers.set("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
  headers.set(
    "Access-Control-Allow-Headers",
    request.headers.get("Access-Control-Request-Headers") || "Content-Type, Authorization",
  );
  headers.set("Access-Control-Max-Age", "86400");
  const vary = headers.get("Vary");
  headers.set("Vary", vary ? (vary.includes("Origin") ? vary : `${vary}, Origin`) : "Origin");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function preflight(request: Request) {
  return withCors(request, new Response(null, { status: 204 }));
}

let appPromise: Promise<any> | null = null;

async function getApp(bindings: CloudflareEnv, origin: string) {
  (globalThis as { __OTAKU_CLOUDFLARE_WORKER__?: boolean })
    .__OTAKU_CLOUDFLARE_WORKER__ = true;
  const { setCloudflareEnv } = await import("./core/runtime");
  setCloudflareEnv({
    ...bindings,
    SERVER_ORIGIN:
      typeof bindings.SERVER_ORIGIN === "string" && bindings.SERVER_ORIGIN.length > 0
        ? bindings.SERVER_ORIGIN
        : origin,
  });
  appPromise ??= import("./app");
  return (await appPromise).default;
}

export default {
  async fetch(
    request: Request,
    bindings: CloudflareEnv,
    context: CloudflareContext,
  ): Promise<Response> {
    try {
      if (request.method === "OPTIONS") return preflight(request);

      const url = new URL(request.url);
      const { pathname } = url;
      const cache = (globalThis as { caches?: { default?: Cache } }).caches?.default;
      const canCache = isCacheable(pathname, request);

      if (canCache && cache) {
        const cached = await cache.match(request);
        if (cached) return withCors(request, cached);
      }

      let response: Response | null = null;
      if (shouldUseRenderFallback(pathname)) {
        const fallbackPath = renderFallbackPath(pathname);
        response = await fetch(`${RENDER_FALLBACK}${fallbackPath}${url.search}`, {
          headers: { Accept: "application/json" },
          redirect: "follow",
        }).catch(() => null);
        if (response && !response.ok) response = null;
        if (response) response = await normalizeRenderAnimeDetail(response, pathname);
      }

      if (!response) {
        const app = await getApp(bindings, url.origin);
        response = await app.fetch(request);
      }

      if (canCache && response.ok) {
        response = withCacheControl(response, 600);
        if (cache) context.waitUntil(cache.put(request, response.clone()));
      }

      return withCors(request, response);
    } catch (error) {
      const pathname = new URL(request.url).pathname;
      console.error(
        `[worker] ${request.method} ${pathname}: ${
          error instanceof Error ? error.stack ?? error.message : String(error)
        }`,
      );
      return withCors(
        request,
        Response.json({ message: "Internal server error" }, { status: 500 }),
      );
    }
  },
};
