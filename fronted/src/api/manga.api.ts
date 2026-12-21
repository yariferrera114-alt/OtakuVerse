import type {
  Manga,
  MangaChapter,
  MangaChapterRead,
  MangaChapterProviderName,
  MangaProviderChapter,
  MangaProviderChapterSource,
  MangaDetail,
  MangaGenre,
} from "../interfaces/manga.interface";
import { API_URL } from "./baseUrl";
import {
  belongsToMangaCategory,
  isAdultManga,
  mangaCategoryOf,
  type MangaCategory,
} from "./manga-category";
export type { MangaCategory } from "./manga-category";
import { cachedRequest, fetchJson } from "./request-cache";

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

async function request<T>(path: string): Promise<T> {
  const result = await fetchJson<ApiResponse<T>>(`${API_URL}${path}`);
  if (!result.success) {
    throw new Error(result.message ?? "No se pudieron cargar los mangas.");
  }
  return result.data;
}

interface MangaDexCard {
  id: string;
  title: string;
  englishTitle?: string;
  nativeTitle?: string;
  cover?: string;
  description?: string;
  originalLanguage?: string;
  category?: MangaCategory;
  genres?: { name: string; group: string }[];
  tags?: { name: string; group: string }[];
  status?: string;
  year?: number;
  contentRating?: string;
  isAdult?: boolean;
  updatedAt?: string;
}

interface MangaDexList {
  provider: string;
  total: number;
  page: number;
  results: MangaDexCard[];
}

interface MangaDexChapterList {
  provider: string;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  allChapters: {
    id: string;
    number?: number;
    title: string;
    language?: string;
    date?: string;
  }[];
}

interface MangaDexRead {
  title_id: string;
  chapter_id: string;
  chapter_number?: string;
  chapter_language?: string;
  images: string[];
}

export type AdultMangaCategory = MangaCategory | "all";

export interface MangaCatalogPage {
  mangas: Manga[];
  page: number;
  totalPages: number;
  total: number;
}

const BLOCKED_MANGA_TITLES = new Set(["ocha-ken: chobitto monogatari","ocha-ken chobitto monogatari","gelpiyo 2","gelpiyo2","azur promilia anime pvs","azur promilia","demvamps","hotaru no yomeiri: choitashi","hotaru no yomeiri choitashi"].map((value) => value.normalize("NFKD").replace(/[\p{M}]/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()));

function isBlockedMangaTitle(value?: string | null): boolean {
  const normalized = (value ?? "").normalize("NFKD").replace(/[\p{M}]/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return normalized.length > 0 && BLOCKED_MANGA_TITLES.has(normalized);
}

function isGeneralTitle(manga: Manga) {
  return (
    !isBlockedMangaTitle(manga.title) &&
    !manga.title_alter?.some((title) => isBlockedMangaTitle(title)) &&
    !isAdultManga(manga)
  );
}

function uniqueMangas(mangas: Manga[]) {
  return [...new Map(mangas.map((manga) => [manga._id, manga])).values()];
}

function belongsToCategory(manga: Manga, type?: MangaCategory) {
  return belongsToMangaCategory(manga, type);
}

function normalizeMangaTitle(value: string) {
  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

const LANGUAGE_BY_CATEGORY: Record<MangaCategory, string> = {
  manga: "ja",
  manhwa: "ko",
  manhua: "zh",
  comics: "en",
};

function mangaDexParams(type?: MangaCategory) {
  const params: Record<string, string> = {};
  if (type) params.language = LANGUAGE_BY_CATEGORY[type];
  return params;
}

function mangadexId(id: string) {
  return id.replace(/^mangadex-/, "");
}

function mangadexCardToManga(card: MangaDexCard): Manga {
  const id = `mangadex-${card.id}`;
  const categoryTags = [...(card.tags ?? []), ...(card.genres ?? [])].map(
    (tag) => tag.name,
  );
  const manga: Manga = {
    _id: id,
    slug: id,
    title: card.englishTitle || card.title,
    thumbnail: card.cover ?? undefined,
    description: card.description,
    status: card.status,
    updated_at: card.updatedAt,
    originalLanguage: card.originalLanguage,
    primaryCategory:
      card.category ??
      mangaCategoryOf({
        originalLanguage: card.originalLanguage,
        tags: categoryTags,
        genres: categoryTags,
        isAdult: card.isAdult,
      }) ??
      undefined,
    title_alter: [card.title, card.nativeTitle].filter(
      (title): title is string => Boolean(title && title !== card.englishTitle),
    ),
    genres: (card.genres ?? []).map((genre) => ({
      name: genre.name,
      tag: genre.name,
      group: genre.group,
    })),
    tags: (card.tags ?? []).map((tag) => ({
      name: tag.name,
      tag: tag.name,
      group: tag.group,
    })),
    year: card.year ? String(card.year) : undefined,
    ageRating: card.contentRating,
    is18plus: card.isAdult === true,
  };
  if (isAdultManga(manga)) manga.is18plus = true;
  return manga;
}

function mangadexDetailToMangaDetail(
  detail: MangaDexCard,
  chapters: MangaDexChapterList,
): MangaDetail {
  const base = mangadexCardToManga(detail);
  const allChapters = chapters.allChapters.map((chapter) => ({
    number: chapter.number,
    title: chapter.title,
    translations: [
      {
        id_chapter: chapter.id,
        language: chapter.language,
        provider: "mangadex" as const,
        mangaId: detail.id,
        date: chapter.date,
      },
    ],
  }));
  return {
    ...base,
    chapters: {
      total_chapters: chapters.total,
      page: chapters.page,
      per_page: chapters.limit,
      total_pages: chapters.totalPages,
      all_chapters: allChapters,
    },
  };
}

function describeFailure(cause: unknown) {
  return cause instanceof Error ? cause.message : String(cause);
}

async function getMangaDexList(
  feed: "latest" | "popular" | "random" | "search",
  page: number,
  limit: number,
  type?: MangaCategory,
  query?: string,
  adultOnly = false,
): Promise<MangaDexList> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(Math.max(limit, 30)),
    ...mangaDexParams(type),
    ...(query ? { q: query } : {}),
    ...(adultOnly ? { adultOnly: "true" } : {}),
  });
  return request<MangaDexList>(`/manga/mangadex/${feed}?${params}`);
}

async function collectMangaDex(
  feed: "latest" | "popular" | "random" | "search",
  type: MangaCategory | undefined,
  limit: number,
  query?: string,
  maxPages = 8,
) {
  const collected: Manga[] = [];
  const seen = new Set<string>();
  for (let page = 1; page <= maxPages && collected.length < limit; page += 1) {
    const result = await getMangaDexList(feed, page, Math.min(100, limit * 2), type, query);
    for (const card of result.results) {
      const manga = mangadexCardToManga(card);
      if (
        !seen.has(manga._id) &&
        isGeneralTitle(manga) &&
        (!type || belongsToCategory(manga, type))
      ) {
        seen.add(manga._id);
        collected.push(manga);
      }
    }
    if (result.results.length === 0 || page * 30 >= result.total) break;
  }
  return collected.slice(0, limit);
}

const latestChapterCache = new Map<
  string,
  { expiresAt: number; promise: Promise<MangaChapter[]> }
>();

interface AdultCatalogCache {
  mangas: Manga[];
  mangaIds: Set<string>;
  nextPage: number;
  exhausted: boolean;
  pending: Promise<void> | null;
}

const adultCatalogCache = new Map<string, AdultCatalogCache>();
const ADULT_HOME_SCAN_PAGES = 4;

export async function getPopularMangas(
  type: MangaCategory,
  limit = 30,
): Promise<Manga[]> {
  return collectMangaDex("popular", type, limit);
}

export async function getRecommendedMangas(
  type: MangaCategory,
  limit = 30,
): Promise<Manga[]> {
  return collectMangaDex("random", type, limit);
}

export async function getMangaTags(): Promise<MangaGenre[]> {
  const result = await request<{ data: { id: string; name: string; group: string }[] }>(
    "/manga/mangadex/tags",
  );
  return result.data
    .filter((tag) => !/adult|hentai|erotic|porn|ecchi|smut|borderline/i.test(tag.name))
    .map((tag) => ({
      id_tags: tag.id,
      name: tag.name,
      tag: tag.name,
      group: tag.group,
    }));
}

export async function getMangaCatalogPage(
  type: MangaCategory,
  page = 1,
  limit = 30,
  tagIds: string[] = [],
): Promise<MangaCatalogPage> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    ...mangaDexParams(type),
  });
  if (tagIds.length > 0) params.set("tags", tagIds.join(","));
  const result = await request<MangaDexList>(`/manga/mangadex/latest?${params}`);
  const mangas = uniqueMangas(
    result.results
      .map(mangadexCardToManga)
      .filter(isGeneralTitle)
      .filter((manga) => belongsToCategory(manga, type)),
  ).slice(0, limit);
  return {
    mangas,
    page: result.page ?? page,
    totalPages: Math.max(1, Math.ceil(result.total / limit)),
    total: result.total,
  };
}

export async function getLatestMangas(
  page = 1,
  limit = 30,
  type?: MangaCategory,
): Promise<Manga[]> {
  const collected: Manga[] = [];
  const seen = new Set<string>();
  let currentPage = page;
  while (collected.length < limit && currentPage < page + 12) {
    const result = await getMangaDexList("latest", currentPage, limit, type);
    for (const manga of result.results.map(mangadexCardToManga)) {
      if (
        !seen.has(manga._id) &&
        isGeneralTitle(manga) &&
        (!type || belongsToCategory(manga, type))
      ) {
        seen.add(manga._id);
        collected.push(manga);
      }
    }
    if (result.results.length === 0) break;
    currentPage += 1;
  }
  return [...collected].sort((first, second) =>
    (second.updated_at ?? "").localeCompare(first.updated_at ?? ""),
  ).slice(0, limit);
}

const searchMangaCache = new Map<string, { expiresAt: number; promise: Promise<Manga[]> }>();

export async function searchMangas(
  query: string,
  page = 1,
  limit = 10,
  type?: MangaCategory,
): Promise<Manga[]> {
  const normalizedQuery = query.trim();
  if (!normalizedQuery) return [];
  const cacheKey = JSON.stringify([normalizedQuery.toLocaleLowerCase(), page, limit, type ?? "all"]);
  return cachedRequest(searchMangaCache, cacheKey, async () => {
    const result = await getMangaDexList(
      "search",
      page,
      limit,
      type,
      normalizedQuery,
    );
    return uniqueMangas(
      result.results
        .map(mangadexCardToManga)
        .filter((manga) => isGeneralTitle(manga) && (!type || belongsToCategory(manga, type))),
    ).slice(0, limit);
  }, 2 * 60 * 1000);
}

export async function getMangaDetails(
  slug: string,
  language = "en",
  page = 1,
  limit = 30,
  adultOnly = false,
): Promise<MangaDetail> {
  const id = mangadexId(slug);
  const [detailResult, chapters] = await Promise.all([
    request<MangaDexCard>(`/manga/mangadex/detail/${encodeURIComponent(id)}`),
    request<MangaDexChapterList>(
      `/manga/mangadex/chapters/${encodeURIComponent(id)}?${new URLSearchParams({
        page: String(page),
        limit: String(limit),
        ...(language !== "all" ? { language } : {}),
        ...(adultOnly ? { adultOnly: "true" } : {}),
      })}`,
    ),
  ]);
  return mangadexDetailToMangaDetail(detailResult, chapters);
}

export async function getAllMangaChapters(
  slug: string,
  language = "all",
  limit = 30,
  adultOnly = false,
): Promise<MangaChapter[]> {
  const firstPage = await getMangaDetails(slug, language, 1, limit, adultOnly);
  const chapters = [...firstPage.chapters.all_chapters];
  for (let startPage = 2; startPage <= (firstPage.chapters.total_pages ?? 1); startPage += 5) {
    const pages = Array.from(
      { length: Math.min(5, (firstPage.chapters.total_pages ?? 1) - startPage + 1) },
      (_, index) => startPage + index,
    );
    const results = await Promise.all(
      pages.map((page) => getMangaDetails(slug, language, page, limit, adultOnly)),
    );
    results.forEach((result) => chapters.push(...result.chapters.all_chapters));
  }
  return chapters;
}

export function getLatestChapters(
  mangaId: string,
  limit = 3,
  language = "all",
  adultOnly = false,
): Promise<MangaChapter[]> {
  const id = mangadexId(mangaId);
  return cachedRequest(
    latestChapterCache,
    `${id}:${limit}:${language}:${adultOnly}`,
    async () => {
      const params = new URLSearchParams({
        page: "1",
        limit: String(limit),
        ...(language !== "all" ? { language } : {}),
        ...(adultOnly ? { adultOnly: "true" } : {}),
      });
      const chapters = await request<MangaDexChapterList>(
        `/manga/mangadex/chapters/${encodeURIComponent(id)}?${params}`,
      );
      return chapters.allChapters.map((chapter) => ({
        number: chapter.number,
        title: chapter.title,
        translations: [
          {
            id_chapter: chapter.id,
            language: chapter.language,
            provider: "mangadex" as const,
            mangaId: id,
            date: chapter.date,
          },
        ],
      }));
    },
  );
}

function numericChapter(value: number | string | null | undefined) {
  if (value === null || value === undefined || value === "") return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

function mangaProviderChapterGroups(
  entries: { number?: number; title: string; source: MangaProviderChapterSource }[],
): MangaProviderChapter[] {
  const groups = new Map<string, MangaProviderChapter>();
  for (const entry of entries) {
    const title = entry.title.trim();
    const key =
      entry.number !== undefined
        ? `number:${entry.number}`
        : `title:${normalizeMangaTitle(title) || `${entry.source.provider}:${entry.source.chapterId}`}`;
    const group = groups.get(key) ?? {
      number: entry.number,
      title: title || `Chapter ${entry.number ?? ""}`.trim(),
      sources: [],
    };
    if (
      !group.sources.some(
        (source) =>
          source.provider === entry.source.provider &&
          source.mangaId === entry.source.mangaId &&
          source.chapterId === entry.source.chapterId,
      )
    ) {
      group.sources.push(entry.source);
    }
    groups.set(key, group);
  }
  return [...groups.values()].sort(
    (first, second) =>
      (second.number ?? Number.NEGATIVE_INFINITY) -
      (first.number ?? Number.NEGATIVE_INFINITY),
  );
}

async function findProviderTitle<T>(
  queries: string[],
  search: (query: string) => Promise<T[]>,
  getTitles: (entry: T) => string[],
) {
  let lastError: unknown;
  for (const query of queries) {
    try {
      const results = await search(query);
      const normalizedQueries = new Set(
        queries.map(normalizeMangaTitle).filter(Boolean),
      );
      const match = results.find((entry) =>
        getTitles(entry).some((title) => normalizedQueries.has(normalizeMangaTitle(title))),
      );
      if (match) return match;
    } catch (cause) {
      lastError = cause;
    }
  }
  if (lastError) throw lastError;
  return undefined;
}

export async function getMangaFormatChapters(
  titleVariants: string[],
  preferredLanguage = "es",
): Promise<{ chapters: MangaProviderChapter[]; errors: string[]; allProvidersFailed: boolean }> {
  const queries = [...new Set(titleVariants.map((title) => title.trim()).filter(Boolean))];
  if (queries.length === 0) {
    return { chapters: [], errors: [], allProvidersFailed: false };
  }
  const errors: string[] = [];
  let chapters: { number?: number; title: string; source: MangaProviderChapterSource }[] = [];

  try {
    const match = await findProviderTitle(
      queries,
      (query) => searchMangas(query, 1, 10),
      (manga) => [manga.title, ...(manga.title_alter ?? [])],
    );
    if (match) {
      const allChapters = await getAllMangaChapters(match._id, "all", 30);
      chapters = allChapters.flatMap((chapter) => {
        const preferredPrefix = preferredLanguage.toLowerCase().split("-")[0];
        const translation =
          chapter.translations.find((item) =>
            item.language?.toLowerCase().startsWith(preferredPrefix),
          ) ??
          chapter.translations.find((item) => item.language?.toLowerCase().startsWith("en")) ??
          chapter.translations[0];
        return translation
          ? [
              {
                number: numericChapter(chapter.number),
                title:
                  translation.name ??
                  chapter.title ??
                  `Chapter ${chapter.number ?? ""}`.trim(),
                source: {
                  provider: "mangadex" as const,
                  mangaId: match._id,
                  chapterId: translation.id_chapter,
                  number: numericChapter(chapter.number),
                  language: translation.language,
                  date: translation.date,
                },
              },
            ]
          : [];
      });
    }
  } catch (cause) {
    errors.push(`mangadex: ${describeFailure(cause)}`);
  }

  return {
    chapters: mangaProviderChapterGroups(chapters),
    errors,
    allProvidersFailed: errors.length > 0 && chapters.length === 0,
  };
}

export async function getMangaProviderChapterList(
  provider: MangaChapterProviderName,
  mangaId: string,
): Promise<MangaChapter[]> {
  if (provider === "mangadex") {
    return getAllMangaChapters(mangaId, "all", 30);
  }
  throw new Error(`Provider ${provider} no longer supports chapter lists.`);
}

export function getBrowseMangas(
  type: MangaCategory,
  page = 1,
  limit = 30,
): Promise<Manga[]> {
  return getLatestMangas(page, limit, type);
}

export async function getAdultMangas(
  feed: "popular" | "recent" | "recommended",
  category: AdultMangaCategory = "all",
  limit = 30,
): Promise<Manga[]> {
  const type = category === "all" ? undefined : category;
  const titles: Manga[] = [];
  const seen = new Set<string>();
  for (
    let page = 1;
    titles.length < limit && page <= ADULT_HOME_SCAN_PAGES;
    page += 1
  ) {
    const result = await getMangaDexList(
      feed === "recent" ? "latest" : feed === "popular" ? "popular" : "random",
      page,
      limit,
      type,
      undefined,
      true,
    );
    for (const card of result.results) {
      const manga = mangadexCardToManga(card);
      if (
        isAdultManga(manga) &&
        belongsToCategory(manga, type) &&
        !seen.has(manga._id)
      ) {
        seen.add(manga._id);
        titles.push(manga);
      }
    }
    if (result.results.length === 0) break;
  }
  if (feed === "recent") {
    titles.sort((first, second) =>
      (second.updated_at ?? "").localeCompare(first.updated_at ?? ""),
    );
  }
  return titles.slice(0, limit);
}

export async function getAdultMangaCatalog(
  category: AdultMangaCategory,
  neededCount = 30,
  query = "",
): Promise<{ mangas: Manga[]; hasMore: boolean }> {
  const searchQuery = query.trim();
  const cacheKey = JSON.stringify([category, searchQuery.toLocaleLowerCase()]);
  let cache = adultCatalogCache.get(cacheKey);
  if (!cache) {
    cache = {
      mangas: [],
      mangaIds: new Set<string>(),
      nextPage: 1,
      exhausted: false,
      pending: null,
    };
    adultCatalogCache.set(cacheKey, cache);
  }
  const catalogCache = cache;
  const type = category === "all" ? undefined : category;

  while (catalogCache.mangas.length < neededCount && !catalogCache.exhausted) {
    if (catalogCache.pending) {
      await catalogCache.pending;
      continue;
    }
    const page = catalogCache.nextPage;
    const pending = getMangaDexList(
      searchQuery ? "search" : "latest",
      page,
      neededCount,
      type,
      searchQuery || undefined,
      true,
    ).then((result) => {
      for (const card of result.results) {
        const manga = mangadexCardToManga(card);
        if (
          isAdultManga(manga) &&
          belongsToCategory(manga, type) &&
          !catalogCache.mangaIds.has(manga._id)
        ) {
          catalogCache.mangaIds.add(manga._id);
          catalogCache.mangas.push(manga);
        }
      }
      catalogCache.nextPage = page + 1;
      catalogCache.exhausted = result.results.length === 0;
    });
    catalogCache.pending = pending;
    try {
      await pending;
    } finally {
      if (catalogCache.pending === pending) catalogCache.pending = null;
    }
  }

  return { mangas: [...catalogCache.mangas], hasMore: !catalogCache.exhausted };
}

export function getChapterRead(chapterId: string): Promise<MangaChapterRead> {
  return request<MangaChapterRead>(
    `/manga/mangadex/read/${encodeURIComponent(chapterId)}`,
  );
}

export async function getMangaProviderChapterRead(
  source: MangaProviderChapterSource,
): Promise<MangaChapterRead> {
  if (source.provider !== "mangadex") {
    throw new Error(`Provider ${source.provider} no longer supports chapter reading.`);
  }
  return getChapterRead(source.chapterId);
}
