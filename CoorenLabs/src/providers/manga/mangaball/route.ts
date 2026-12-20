import { Elysia } from "elysia";
import { Cache } from "../../../core/cache";
import { num, required, respond } from "../shared";
import { allmanga } from "../allmanga/allmanga";
import { mangaball, type SearchOptions } from "./mangaball";

type Query = Record<string, string | undefined>;

const doc = (summary: string) => ({ detail: { tags: ["manga"], summary } });
const FEED_CACHE_TTL = 180;
const page = (query: Query) => num(query.page, 1);
const limit = (query: Query, fallback: number) => num(query.limit, fallback, 1, 100);
const mangaType = (value?: string) =>
  value && ["manga", "manhwa", "manhua", "comics"].includes(value)
    ? value
    : undefined;

const CATEGORY_LANGUAGES: Record<string, string[]> = {
  manga: ["ja", "jp"],
  manhwa: ["ko", "kr"],
  manhua: ["cn", "zh"],
  comics: ["en"],
};

const CATEGORY_ORIGINS: Record<string, string> = {
  manga: "JP",
  manhwa: "KR",
  manhua: "CN",
  comics: "EN",
};

const ALLMANGA_ORIGINS: Partial<Record<string, string>> = {
  manga: "JP",
  manhwa: "KR",
  manhua: "CN",
};

const LANGUAGE_BY_ORIGIN: Record<string, string> = {
  JP: "ja",
  KR: "ko",
  CN: "zh",
  EN: "en",
};

function resultItems(result: unknown): unknown[] | null {
  if (Array.isArray(result)) return result;
  if (result && typeof result === "object") {
    const data = (result as { data?: unknown }).data;
    if (Array.isArray(data)) return data;
  }
  return null;
}

function filterCategoryResult(
  result: unknown,
  type?: string,
  maxItems?: number,
) {
  if (!type || !result) return result;
  const languages = CATEGORY_LANGUAGES[type];
  if (!languages) return result;
  const items = resultItems(result);
  if (!items) return result;
  const filtered = items.filter((item) => {
    if (!item || typeof item !== "object") return false;
    const entry = item as {
      originalLanguage?: string;
      countryOrigin?: string;
    };
    const language =
      entry.originalLanguage?.toLowerCase() ??
      LANGUAGE_BY_ORIGIN[entry.countryOrigin ?? ""];
    return Boolean(language && languages.includes(language));
  });
  const limited = maxItems === undefined ? filtered : filtered.slice(0, maxItems);
  return Array.isArray(result)
    ? limited
    : { ...(result as Record<string, unknown>), data: limited };
}

function resultIsEmpty(result: unknown) {
  const items = resultItems(result);
  return !items || items.length === 0;
}

function fallbackManga(card: any) {
  const id = `allmanga-${card.id}`;
  const origin = card.countryOrigin as string | undefined;
  return {
    _id: id,
    slug: id,
    title: card.englishTitle || card.title,
    thumbnail: card.cover,
    originalLanguage: origin ? LANGUAGE_BY_ORIGIN[origin.toUpperCase()] : undefined,
    origin: origin,
    title_alter: [card.title, card.nativeTitle].filter(
      (title: string | undefined, index: number, titles: (string | undefined)[]) =>
        Boolean(title && title !== card.englishTitle && titles.indexOf(title) === index),
    ),
    is18plus: false,
  };
}

async function fallbackFeed(query: Query, type?: string) {
  const currentPage = page(query);
  const currentLimit = limit(query, 24);
  const origin = type ? ALLMANGA_ORIGINS[type] : undefined;
  if (type && !origin) return { data: [], pagination: { page: currentPage, limit: currentLimit, total: 0, total_pages: 0 } };
  const result = await allmanga.parseSearch("", currentPage, {
    ...(origin ? { countryOrigin: origin } : {}),
  });
  const mangas = result.results.map(fallbackManga);
  return {
    data: mangas,
    pagination: {
      page: currentPage,
      limit: currentLimit,
      total: result.total,
      total_pages: Math.max(1, Math.ceil(result.total / 26)),
    },
  };
}

async function fallbackTags() {
  const result = await allmanga.parseTags(1);
  const data: Record<string, { id_tags: string; name: string; tag: string; group: string }[]> =
    {};
  for (const tag of result.tags) {
    const group = tag.type || "genre";
    (data[group] ??= []).push({
      id_tags: tag.slug,
      name: tag.name,
      tag: tag.name,
      group,
    });
  }
  return { data };
}

async function withFallback(
  load: () => Promise<unknown>,
  fallback: () => Promise<unknown>,
  shouldFallback: (result: unknown) => boolean = () => false,
) {
  try {
    const result = await load();
    if (shouldFallback(result)) return fallback();
    return result;
  } catch {
    return fallback();
  }
}

const FEEDS: [path: string, summary: string, load: (query: Query) => Promise<unknown>][] = [
  [
    "/recommendation",
    "Get Recommended Manga",
    (query) =>
      mangaball.feed("recommended", {
        limit: limit(query, 12),
        type: mangaType(query.type),
      }),
  ],
  [
    "/latest",
    "Get Latest Updated Manga",
    (query) =>
      mangaball.feed("recently-updated", {
        page: page(query),
        limit: limit(query, 24),
        type: mangaType(query.type),
      }),
  ],
  [
    "/new-chap",
    "Get Manga with New Chapters",
    (query) =>
      mangaball.feed("recently-updated", {
        page: page(query),
        limit: limit(query, 24),
        type: mangaType(query.type),
      }),
  ],
  [
    "/added",
    "Get Recently Added Manga",
    (query) =>
      mangaball.feed("recently-added", {
        page: page(query),
        limit: limit(query, 24),
        type: mangaType(query.type),
      }),
  ],
  [
    "/foryou",
    "Get Most Read Titles (?time=day|week|month)",
    (query) => mangaball.topChapters(query.time, limit(query, 12), true),
  ],
  [
    "/recent",
    "Get Most Read Chapters (?time=day|week|month)",
    (query) => mangaball.topChapters(query.time, limit(query, 12)),
  ],
  [
    "/popular",
    "Get Most Viewed Manga",
    (query) =>
      mangaball.search({
        sort: "views",
        type: mangaType(query.type),
        page: page(query),
        limit: limit(query, 24),
      }),
  ],
  ["/origin", "Get Manga by Origin", (query) => mangaball.byOrigin(query.origin)],
  ["/filters", "Advanced Manga Search Filters", (query) => mangaball.filters(query)],
  ["/tags", "Get All Available Tags/Genres", () => mangaball.parseTags()],
  ["/tags-detail", "Get Detailed Tag Statistics", () => mangaball.parseTagsDetail()],
];

const BROWSE: [path: string, summary: string, options: SearchOptions][] = [
  ["/manga", "Browse Japanese Manga", { type: "manga" }],
  ["/manhwa", "Browse Korean Manhwa", { type: "manhwa" }],
  ["/manhua", "Browse Chinese Manhua", { type: "manhua" }],
  ["/comics", "Browse English Comics", { type: "comics" }],
  ["/ongoing", "Browse Ongoing Series", { status: "ongoing" }],
  ["/completed", "Browse Completed Series", { status: "completed" }],
  ["/on-hold", "Browse On-Hold Series", { status: "on_hold" }],
  ["/cancelled", "Browse Cancelled Series", { status: "cancelled" }],
  ["/hiatus", "Browse Series on Hiatus", { status: "hiatus" }],
];

export const mangaballRoutes = new Elysia({ prefix: "/mangaball" })
  .get(
    "/",
    () => ({
      provider: "Mangaball",
      status: "operational",
      description:
        "Mangaball is a popular online manga reading platform that offers a wide variety of manga titles across different genres. It provides users with an extensive library of manga series, including both classic and contemporary titles, along with features like personalized recommendations, user reviews, and a user-friendly interface for discovering and reading manga online.",
      message: "Mangaball provider is running. Visit /docs for available endpoints.",
    }),
    doc("Mangaball Status"),
  )
  .get(
    "/home",
    ({ set }) => respond(set, () => mangaball.parseHome()),
    doc("Get Featured Manga for Home Page"),
  )
  .get(
    "/search",
    ({ query, set }) => {
      const type = mangaType(query.type);
      const requestedLimit = limit(query, 24);
      const origin = type ? CATEGORY_ORIGINS[type] : undefined;
      return respond(set, () =>
        withFallback(
          async () =>
            filterCategoryResult(
              await mangaball.search({
                keyword: required(query.q, "q"),
                page: page(query),
                limit: type ? Math.min(requestedLimit * 4, 100) : requestedLimit,
                type,
              }),
              type,
              requestedLimit,
            ),
          async () => {
            const allmangaOrigin = type ? ALLMANGA_ORIGINS[type] : undefined;
            if (type && !allmangaOrigin) {
              return {
                data: [],
                pagination: {
                  page: page(query),
                  limit: requestedLimit,
                  total: 0,
                  total_pages: 0,
                },
              };
            }
            const result = await allmanga.parseSearch(
              required(query.q, "q"),
              page(query),
              { ...(allmangaOrigin ? { countryOrigin: allmangaOrigin } : {}) },
            );
            return {
              data: result.results.map(fallbackManga).slice(0, requestedLimit),
              pagination: {
                page: result.page,
                limit: requestedLimit,
                total: result.total,
                total_pages: Math.max(1, Math.ceil(result.total / 26)),
              },
            };
          },
          Boolean(type) ? resultIsEmpty : undefined,
        ),
      );
    },
    doc("Search Manga by Title"),
  )
  .get(
    "/tags/:id_tags",
    ({ params, query, set }) =>
      respond(set, () =>
        mangaball.search({
          includedTags: [params.id_tags],
          page: page(query),
          limit: limit(query, 24),
        }),
      ),
    doc("Get Manga by Tag ID"),
  )
  .get(
    "/keyword/:keyword",
    ({ params, query, set }) =>
      respond(set, () =>
        mangaball.search({ keyword: params.keyword, page: page(query), limit: limit(query, 24) }),
      ),
    doc("Get Manga by Keyword"),
  )
  .get(
    "/detail/:slug",
    ({ params, query, set }) =>
      respond(set, () =>
        mangaball.parseDetail(
          params.slug,
          query.lang || "en",
          page(query),
          limit(query, 30),
        ),
      ),
    doc("Get Manga Details and a paginated chapter list (?lang=en|all|...&page=1&limit=30)"),
  )
  .get(
    "/latest-chapters/:id",
    ({ params, query, set }) =>
      respond(set, () => {
        const chapterLimit = limit(query, 3);
        const language = query.lang || "all";
        const key = `mangaball:latest-chapters:${params.id}:${chapterLimit}:${language}`;
        return Cache.remember(key, FEED_CACHE_TTL, () =>
          mangaball.latestChapters(params.id, chapterLimit, language),
        ).then(({ data }) => data);
      }),
    doc("Get Latest Manga Chapters with Release Dates (?lang=all|en|...)"),
  )
  .get(
    "/read/:id_chapter",
    ({ params, set }) => respond(set, () => mangaball.parseRead(params.id_chapter)),
    doc("Read Manga Chapter (Get Images)"),
  )
  .get("/image/*", ({ request }) => mangaball.proxy(request), doc("Mangaball Image Proxy"));

for (const [path, summary, load] of FEEDS) {
  mangaballRoutes.get(
    path,
    ({ query, set }) =>
      respond(set, () => {
        const queryKey = JSON.stringify(
          Object.entries(query).sort(([left], [right]) =>
            left.localeCompare(right),
          ),
        );
        const type = mangaType(query.type);
        return withFallback(
          async () => {
            const result = await Cache.remember(
              `mangaball:feed:${path}:${queryKey}`,
              FEED_CACHE_TTL,
              () => load(query),
            ).then(({ data }) => data);
            return filterCategoryResult(result, type);
          },
          () =>
            path === "/tags"
              ? fallbackTags()
              : fallbackFeed(query, type),
          type && path !== "/tags" ? resultIsEmpty : undefined,
        );
      }),
    doc(summary),
  );
}

for (const [path, summary, options] of BROWSE) {
  mangaballRoutes.get(
    path,
    ({ query, set }) =>
      respond(set, () => {
        const currentPage = page(query);
        const currentLimit = limit(query, 24);
        const queryKey = JSON.stringify([
          options,
          currentPage,
          currentLimit,
        ]);
        return withFallback(
          async () => {
            const result = await Cache.remember(
              `mangaball:browse:${path}:${queryKey}`,
              FEED_CACHE_TTL,
              () =>
                mangaball.search({
                  ...options,
                  page: currentPage,
                  limit: Math.min(currentLimit * 4, 100),
                }),
            ).then(({ data }) => data);
            return filterCategoryResult(result, options.type, currentLimit);
          },
          () => fallbackFeed(query, options.type),
          options.type ? resultIsEmpty : undefined,
        );
      }),
    doc(summary),
  );
}
