import { Elysia, t } from "elysia";
import { Cache } from "../../../core/cache";
import { Logger } from "../../../core/logger";
import { scrapeEpisodes } from "./scrapers/episodes";
import { scrapeStream } from "./scrapers/stream";

const EPISODES_CACHE_TTL = 3600 * 6;
const STREAM_CACHE_TTL = 3600 * 2;

const prefix = "/Animes/animelok";

async function respond<T, R>(
  key: string,
  ttl: number,
  set: { status?: number | string },
  load: () => Promise<T | null>,
  cacheable: (data: T) => boolean,
  present: (data: T) => R,
) {
  const started = performance.now();
  try {
    let fresh: T | null = null;
    const { data, cached } = await Cache.remember(key, ttl, async () => {
      fresh = await load();
      return fresh && cacheable(fresh) ? fresh : null;
    });
    const result = (data ?? fresh) as T | null;
    if (!result) {
      set.status = 404;
      return { success: false, error: "Not found on animelok" };
    }
    return {
      success: true,
      served_cache: cached,
      took_ms: (performance.now() - started).toFixed(2),
      data: present(result),
    };
  } catch (err) {
    Logger.error(`[animelok] ${key}: ${String(err)}`);
    set.status = 502;
    return { success: false, error: (err as Error).message };
  }
}

export const animelokAnimeRoutes = new Elysia({ prefix: "/animelok" })
  .get("/", () => ({
    name: "animelok",
    version: "1.0",
    description:
      "Anime provider backed by animelok.cc — episode lists and embed stream sources.",
    endpoints: [
      prefix + "/episodes/:id?page=&pageSize=",
      prefix + "/stream/:id/:episode?quality=",
    ],
  }))

  .get(
    "/episodes/:id",
    ({ params: { id }, query, set }) => {
      const page = Math.max(Math.floor(Number(query.page)) || 0, 0);
      const size = Math.max(Math.floor(Number(query.pageSize)) || 30, 1);
      // ID de AnimeLok son números enteros puros (ej: 219507)
      // Pasamos el ID directamente al scraper
      return respond(
        `animelok:episodes:${id}`,
        EPISODES_CACHE_TTL,
        set,
        () => scrapeEpisodes(id),
        (list) => list.episodes.length > 0,
        (list) => ({
          episodes: list.episodes.slice(page * size, (page + 1) * size),
          total: list.total,
          page,
        }),
      );
    },
    {
      params: t.Object({ id: t.String() }),
      query: t.Object({
        page: t.Optional(t.Number({ default: 0 })),
        pageSize: t.Optional(t.Number({ default: 30 })),
      }),
      detail: {
        tags: ["anime"],
        summary: "animelok — Episode List",
        description: "Returns a paginated episode list for an anime identified by its AnimeLok ID.",
      },
    },
  )

  .get(
    "/stream/:id/:episode",
    ({ params: { id, episode }, query, set }) =>
      respond(
        `animelok:stream:${id}:${episode}`,
        STREAM_CACHE_TTL,
        set,
        () => scrapeStream(id, episode),
        ({ sub, dub }) => sub.embeds.length > 0 || dub.embeds.length > 0,
        (tracks) => ({
          episodeNumber: parseInt(episode, 10),
          preferQuality: query.quality ?? "1080p",
          ...tracks,
        }),
      ),
    {
      params: t.Object({
        id: t.String(),
        episode: t.String(),
      }),
      query: t.Object({
        quality: t.Optional(t.String({ default: "1080p" })),
      }),
      detail: {
        tags: ["anime"],
        summary: "animelok — Stream Sources",
        description:
          "Returns the sub and dub embed players (plus the as-cdn video hash when available) for a given episode.",
      },
    },
  );