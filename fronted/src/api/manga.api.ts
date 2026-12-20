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

interface MangaList {
  data: Manga[];
  pagination?: {
    page?: number;
    limit?: number;
    total?: number;
    total_pages?: number;
  };
}

interface AllMangaCard {
  id: string;
  title: string;
  englishTitle?: string;
  nativeTitle?: string;
  cover?: string | null;
  score?: number | null;
  availableChapters?: { sub?: number; raw?: number };
  genres?: string[];
  countryOrigin?: string;
}

interface AllMangaList {
  provider: string;
  total: number;
  page: number;
  results: AllMangaCard[];
}

interface AllMangaDetail {
  id: string;
  title: string;
  englishTitle?: string;
  nativeTitle?: string;
  cover?: string;
  description?: string;
  genres?: { genre: string; slug: string }[];
  authors?: { author: string; slug: string }[];
  status?: string;
  totalChapters?: number;
  chapterList?: { id: string; number?: number; title?: string; lang?: string }[];
}

export type MangaCategory = "manga" | "manhwa" | "manhua" | "comics";
export type AdultMangaCategory = MangaCategory | "all";

export interface MangaCatalogPage {
  mangas: Manga[];
  page: number;
  totalPages: number;
  total: number;
}

const categoryLanguages: Record<MangaCategory, string[]> = {
  manga: ["ja", "jp"],
  manhwa: ["ko", "kr"],
  manhua: ["cn", "zh"],
  comics: ["en"],
};

const countryOrigins: Record<MangaCategory, string> = {
  manga: "JP",
  manhwa: "KR",
  manhua: "CN",
  comics: "EN",
};

function isGeneralTitle(manga: Manga) {
  return manga.is18plus !== true;
}

function uniqueMangas(mangas: Manga[]) {
  return [...new Map(mangas.map((manga) => [manga._id, manga])).values()];
}

function isAllMangaAdult(title: string, genres: string[] = []) {
  const restricted = /(?:\b(?:adult|hentai|ecchi|erotic|porn|nsfw|smut|lewd|uncensored|futanari|paizuri|doujin(?:shi)?)\b|18\+)/i;
  return restricted.test(title) || genres.some((genre) => restricted.test(genre));
}

function belongsToCategory(manga: Manga, type?: MangaCategory) {
  return (
    !type ||
    categoryLanguages[type].includes(manga.originalLanguage?.toLowerCase() ?? "")
  );
}

function normalizeMangaForCategory(
  manga: Manga,
  type: MangaCategory,
  provider: string,
): Manga {
  return {
    ...manga,
    primaryCategory: type,
    originalCategory: manga.originalCategory ?? manga.originalLanguage,
    provider,
    providerId: manga.providerId ?? manga._id,
  };
}

function categoryForCountry(origin?: string): MangaCategory | undefined {
  const entry = Object.entries(countryOrigins).find(
    ([, country]) => country === origin,
  );
  return entry?.[0] as MangaCategory | undefined;
}

function allMangaCardToManga(card: AllMangaCard): Manga {
  const id = `allmanga-${card.id}`;
  const primaryCategory = categoryForCountry(card.countryOrigin);
  return {
    _id: id,
    slug: id,
    title: card.englishTitle || card.title,
    thumbnail: card.cover ?? undefined,
    stars: card.score ?? undefined,
    originalLanguage:
      card.countryOrigin === "JP"
        ? "ja"
        : card.countryOrigin === "KR"
          ? "ko"
          : card.countryOrigin === "CN"
            ? "zh"
            : card.countryOrigin === "EN"
              ? "en"
              : undefined,
    primaryCategory,
    originalCategory: card.countryOrigin,
    origin: card.countryOrigin,
    provider: "allmanga",
    providerId: card.id,
    genres: card.genres?.map((name) => ({ name, tag: name })),
    title_alter: [card.title, card.nativeTitle].filter(
      (title): title is string => Boolean(title && title !== card.englishTitle),
    ),
    is18plus: isAllMangaAdult(
      `${card.title} ${card.englishTitle ?? ""}`,
      card.genres,
    ),
  };
}

function allMangaDetailToMangaDetail(
  detail: AllMangaDetail,
  page: number,
  limit: number,
): MangaDetail {
  const allChapters = (detail.chapterList ?? [])
    .map((chapter) => ({
      number: chapter.number,
      title: chapter.title,
      translations: [
        {
          id_chapter: chapter.id,
          language: chapter.lang,
          provider: "allmanga" as const,
          mangaId: detail.id,
        },
      ],
    }))
    .sort(
      (first, second) =>
        Number(second.number ?? 0) - Number(first.number ?? 0),
    );
  const total = detail.totalChapters ?? allChapters.length;
  const id = `allmanga-${detail.id}`;
  return {
    _id: id,
    slug: id,
    title: detail.englishTitle || detail.title,
    thumbnail: detail.cover,
    description: detail.description,
    status: detail.status,
    originalLanguage: undefined,
    title_alter: [detail.title, detail.nativeTitle].filter(
      (title): title is string => Boolean(title && title !== detail.englishTitle),
    ),
    genres: (detail.genres ?? []).map((genre) => ({
      id_tags: genre.slug,
      name: genre.genre,
      tag: genre.genre,
      group: "genre",
    })),
    authors: (detail.authors ?? []).map((author) => ({
      authors: author.author,
      id_authors: author.slug,
    })),
    is18plus: isAllMangaAdult(
      `${detail.title} ${detail.englishTitle ?? ""}`,
      (detail.genres ?? []).map((genre) => genre.genre),
    ),
    provider: "allmanga",
    providerId: detail.id,
    chapters: {
      total_chapters: total,
      page,
      per_page: limit,
      total_pages: Math.max(1, Math.ceil(total / limit)),
      all_chapters: allChapters.slice((page - 1) * limit, page * limit),
    },
  };
}

function describeFailure(cause: unknown) {
  return cause instanceof Error ? cause.message : String(cause);
}

async function getAllMangaLatest(
  page: number,
  limit: number,
  type?: MangaCategory,
) {
  const params = new URLSearchParams({ page: String(page) });
  if (type) params.set("countryOrigin", countryOrigins[type]);
  const result = await request<AllMangaList>(
    `/manga/allmanga/latest?${params}`,
  );
  return {
    mangas: result.results
      .map(allMangaCardToManga)
      .filter(isGeneralTitle)
      .filter((manga) => belongsToCategory(manga, type))
      .slice(0, limit),
    total: result.total,
  };
}

async function searchAllMangaAdultTerm(term: string, page: number) {
  const params = new URLSearchParams({
    q: term,
    page: String(page),
    allowAdult: "true",
  });
  const result = await request<AllMangaList>(
    `/manga/allmanga/search?${params}`,
  );
  return result.results
    .map(allMangaCardToManga)
    .filter((manga) => manga.is18plus === true);
}

async function getAllMangaAdultPage(
  category: AdultMangaCategory,
  page: number,
  limit: number,
): Promise<Manga[]> {
  const cacheKey = JSON.stringify([category, page, limit]);
  return cachedRequest(adultAllMangaCache, cacheKey, async () => {
    const results = await Promise.allSettled(
      ADULT_SEARCH_TERMS.map((term) => searchAllMangaAdultTerm(term, page)),
    );
    const type = category === "all" ? undefined : category;
    const mangas = uniqueMangas(
      results.flatMap((result) =>
        result.status === "fulfilled" ? result.value : [],
      ),
    ).filter((manga) => belongsToCategory(manga, type));
    if (
      mangas.length === 0 &&
      results.every((result) => result.status === "rejected")
    ) {
      throw new Error("AllManga no devolvió resultados para el catálogo +18.");
    }
    return mangas.slice(0, limit);
  }, 5 * 60 * 1000);
}

async function searchAllManga(
  query: string,
  page: number,
  limit: number,
  type?: MangaCategory,
) {
  const params = new URLSearchParams({ q: query, page: String(page) });
  if (type) params.set("countryOrigin", countryOrigins[type]);
  const result = await request<AllMangaList>(
    `/manga/allmanga/search?${params}`,
  );
  return result.results
    .map(allMangaCardToManga)
    .filter(isGeneralTitle)
    .filter((manga) => belongsToCategory(manga, type))
    .slice(0, limit);
}

async function getAllMangaDetail(
  slug: string,
  page: number,
  limit: number,
): Promise<MangaDetail> {
  const directId = /^allmanga-(.+)$/.exec(slug)?.[1];
  let mangaId = directId;
  if (!mangaId) {
    const query = slug
      .replace(/-[a-f\d]{24}$/i, "")
      .replace(/[-_]+/g, " ")
      .trim();
    const matches = await request<AllMangaList>(
      `/manga/allmanga/search?${new URLSearchParams({ q: query, page: "1" })}`,
    );
    const normalized = normalizeMangaTitle(query);
    mangaId = matches.results.find(
      (item) =>
        !isAllMangaAdult(
          `${item.title} ${item.englishTitle ?? ""}`,
          item.genres,
        ) &&
        [item.title, item.englishTitle, item.nativeTitle].some(
          (title) => title && normalizeMangaTitle(title) === normalized,
        ),
    )?.id;
    if (!mangaId) {
      throw new Error(`AllManga could not find a matching title for "${query}".`);
    }
  }

  const detail = await request<AllMangaDetail>(
    `/manga/allmanga/detail?id=${encodeURIComponent(mangaId)}`,
  );
  return allMangaDetailToMangaDetail(detail, page, limit);
}
const latestChapterCache = new Map<
  string,
  { expiresAt: number; promise: Promise<MangaChapter[]> }
>();
const searchMangaCache = new Map<
  string,
  { expiresAt: number; promise: Promise<Manga[]> }
>();
interface AdultCatalogCache {
  mangas: Manga[];
  mangaIds: Set<string>;
  sourceIds: Set<string>;
  nextPage: number;
  totalPages: number | null;
  exhausted: boolean;
  pending: Promise<void> | null;
}

const adultCatalogCache = new Map<string, AdultCatalogCache>();
const adultAllMangaCache = new Map<
  string,
  { expiresAt: number; promise: Promise<Manga[]> }
>();
const ADULT_HOME_SCAN_PAGES = 4;

// AllManga `latest?allowAdult=true` allows adult titles but still returns a
// general feed. These are the real adult terms its search endpoint indexes;
// combining them is how the +18 section gets the full adult catalogue.
const ADULT_SEARCH_TERMS = [
  "hentai",
  "nsfw",
  "ecchi",
  "smut",
  "erotic",
  "doujinshi",
  "adult",
] as const;

export async function getPopularMangas(
  type: MangaCategory,
  limit = 12,
): Promise<Manga[]> {
  const params = new URLSearchParams({
    type,
    limit: String(Math.min(limit * 4, 100)),
  });
  let popular: Manga[];
  try {
    const result = await request<MangaList>(
      `/manga/mangaball/popular?${params}`,
    );
    popular = uniqueMangas(
      result.data
        .filter(
          (manga) =>
            isGeneralTitle(manga) && belongsToCategory(manga, type),
        )
        .map((manga) =>
          normalizeMangaForCategory(manga, type, "mangaball"),
        ),
    ).slice(0, limit);
  } catch (cause) {
    const fallback = await getLatestMangas(1, limit, type);
    if (fallback.length > 0) return fallback;
    throw cause;
  }
  if (popular.length >= limit) return popular;

  try {
    const recent = await getLatestMangas(1, limit * 2, type);
    return uniqueMangas([...popular, ...recent]).slice(0, limit);
  } catch {
    return popular;
  }
}

export async function getRecommendedMangas(
  type: MangaCategory,
  limit = 12,
): Promise<Manga[]> {
  const allowedLanguages = categoryLanguages[type];
  const params = new URLSearchParams({ type, limit: "100" });
  let recommendations: Manga[];
  try {
    const result = await request<MangaList>(
      `/manga/mangaball/recommendation?${params}`,
    );
    recommendations = uniqueMangas(
      result.data
        .filter(
          (manga) =>
            isGeneralTitle(manga) &&
            allowedLanguages.includes(
              manga.originalLanguage?.toLowerCase() ?? "",
            ),
        )
        .map((manga) =>
          normalizeMangaForCategory(manga, type, "mangaball"),
        ),
    ).slice(0, limit);
  } catch (cause) {
    const fallback = await getLatestMangas(1, limit, type);
    if (fallback.length > 0) return fallback;
    throw cause;
  }
  if (recommendations.length >= limit) return recommendations;

  try {
    const recent = await getLatestMangas(1, limit * 2, type);
    return uniqueMangas([...recommendations, ...recent]).slice(0, limit);
  } catch {
    return recommendations;
  }
}

export async function getMangaTags(): Promise<MangaGenre[]> {
  try {
    const result = await request<{
      data: Record<string, MangaGenre[]>;
    }>("/manga/mangaball/tags");
    return ["genre", "theme"].flatMap((group) =>
      (result.data[group] ?? []).map((tag) => ({ ...tag, group })),
    );
  } catch (primaryCause) {
    try {
      const result = await request<{
        tags: { name: string; slug: string; type: string }[];
      }>("/manga/allmanga/tags?page=1");
      return result.tags
        .filter((tag) => !/adult|hentai|erotic|porn|ecchi|smut|borderline/i.test(tag.name))
        .map((tag) => ({
          id_tags: tag.slug,
          name: tag.name,
          tag: tag.name,
          group: tag.type,
        }));
    } catch (fallbackCause) {
      throw new Error(
        `Manga tags are unavailable. Mangaball: ${describeFailure(primaryCause)}. AllManga: ${describeFailure(fallbackCause)}`,
        { cause: fallbackCause },
      );
    }
  }
}

export async function getMangaCatalogPage(
  type: MangaCategory,
  page = 1,
  limit = 24,
  tagIds: string[] = [],
): Promise<MangaCatalogPage> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  let path = `/manga/mangaball/${type}`;
  if (tagIds.length > 0) {
    params.set("original_lang", type);
    params.set("tag_included", tagIds.join(","));
    params.set("tag_included_mode", "AND");
    path = "/manga/mangaball/filters";
  }

  try {
    const result = await request<MangaList>(`${path}?${params}`);
    return {
      mangas: result.data
        .filter(
          (manga) =>
            isGeneralTitle(manga) && belongsToCategory(manga, type),
        )
        .map((manga) =>
          normalizeMangaForCategory(manga, type, "mangaball"),
        ),
      page: result.pagination?.page ?? page,
      totalPages: result.pagination?.total_pages ?? page,
      total: result.pagination?.total ?? result.data.length,
    };
  } catch (primaryCause) {
    if (tagIds.length > 0) throw primaryCause;
    try {
      const result = await getAllMangaLatest(page, limit, type);
      return {
        mangas: result.mangas,
        page,
        totalPages: Math.max(1, Math.ceil(result.total / 26)),
        total: result.total,
      };
    } catch (fallbackCause) {
      throw new Error(
        `Manga catalog is unavailable. Mangaball: ${describeFailure(primaryCause)}. AllManga: ${describeFailure(fallbackCause)}`,
        { cause: fallbackCause },
      );
    }
  }
}

export async function getLatestMangas(
  page = 1,
  limit = 24,
  type?: MangaCategory,
): Promise<Manga[]> {
  const collect = async (endpoint: "latest" | "added") => {
    const collected: Manga[] = [];
    const seen = new Set<string>();
    for (let currentPage = page; collected.length < limit && currentPage < page + 4; currentPage += 1) {
      const params = new URLSearchParams({
        page: String(currentPage),
        limit: "100",
        ...(type ? { type } : {}),
      });
      const result = await request<MangaList>(
        `/manga/mangaball/${endpoint}?${params}`,
      );
      for (const manga of result.data) {
        if (
          !isGeneralTitle(manga) ||
          !belongsToCategory(manga, type) ||
          seen.has(manga._id)
        ) {
          continue;
        }
        seen.add(manga._id);
        collected.push(
          type
            ? normalizeMangaForCategory(manga, type, "mangaball")
            : manga,
        );
      }
      if (result.data.length < 100) break;
    }
    return collected;
  };
  const sortByUpdate = (mangas: Manga[]) =>
    [...mangas].sort((first, second) => {
      const firstDate = first.updated_at
        ? new Date(first.updated_at).getTime()
        : Number.NaN;
      const secondDate = second.updated_at
        ? new Date(second.updated_at).getTime()
        : Number.NaN;
      if (Number.isNaN(firstDate)) return Number.isNaN(secondDate) ? 0 : 1;
      if (Number.isNaN(secondDate)) return -1;
      return secondDate - firstDate;
    });

  let latest: Manga[] = [];
  let latestError: unknown;
  try {
    latest = await collect("latest");
  } catch (cause) {
    latestError = cause;
  }
  if (latest.length >= limit) return sortByUpdate(latest).slice(0, limit);

  try {
    const added = await collect("added");
    const combined = sortByUpdate(uniqueMangas([...latest, ...added]));
    if (combined.length > 0) return combined.slice(0, limit);
    if (latestError) throw latestError;
    return combined;
  } catch (cause) {
    if (latest.length > 0) return sortByUpdate(latest).slice(0, limit);
    const primaryCause = latestError ?? cause;
    try {
      const fallback = await getAllMangaLatest(page, limit, type);
      if (fallback.mangas.length > 0) return fallback.mangas;
    } catch (fallbackCause) {
      throw new Error(
        `Manga updates are unavailable. Mangaball: ${describeFailure(primaryCause)}. AllManga: ${describeFailure(fallbackCause)}`,
        { cause: fallbackCause },
      );
    }
    throw primaryCause;
  }
}

export async function searchMangas(
  query: string,
  page = 1,
  limit = 24,
  includeAdult = false,
  type?: MangaCategory,
): Promise<Manga[]> {
  const normalizedQuery = query.trim();
  if (!normalizedQuery) return [];
  const cacheKey = JSON.stringify([
    normalizedQuery.toLocaleLowerCase(),
    page,
    limit,
    includeAdult,
    type ?? "all",
  ]);
  return cachedRequest(searchMangaCache, cacheKey, async () => {
    const params = new URLSearchParams({
      q: normalizedQuery,
      page: String(page),
      limit: String(limit),
    });
    if (type) params.set("type", type);
    try {
      const result = await request<MangaList>(
        `/manga/mangaball/search?${params}`,
      );
      const mangas = uniqueMangas(
        result.data
          .filter(
            (manga) =>
              (includeAdult || isGeneralTitle(manga)) &&
              belongsToCategory(manga, type),
          )
          .map((manga) =>
            type ? normalizeMangaForCategory(manga, type, "mangaball") : manga,
          ),
      ).slice(0, limit);
      if (mangas.length > 0 || includeAdult || type) return mangas;
    } catch (primaryCause) {
      if (includeAdult) throw primaryCause;
      // Fall back only when Mangaball has no usable result for this query.
    }

    return searchAllManga(normalizedQuery, page, limit, type);
  }, 2 * 60 * 1000);
}

export async function getMangaDetails(
  slug: string,
  language = "en",
  page = 1,
  limit = 30,
  allowFallback = true,
): Promise<MangaDetail> {
  if (/^allmanga-(.+)$/.test(slug)) {
    return getAllMangaDetail(slug, page, limit);
  }
  const params = new URLSearchParams({
    lang: language,
    page: String(page),
    limit: String(limit),
  });
  try {
    return await request<MangaDetail>(
      `/manga/mangaball/detail/${encodeURIComponent(slug)}?${params}`,
    );
  } catch (primaryCause) {
    if (!allowFallback) throw primaryCause;
    try {
      return await getAllMangaDetail(slug, page, limit);
    } catch (fallbackCause) {
      throw new Error(
        `Manga details are unavailable. Mangaball: ${describeFailure(primaryCause)}. AllManga: ${describeFailure(fallbackCause)}`,
        { cause: fallbackCause },
      );
    }
  }
}

export async function getAllMangaChapters(
  slug: string,
  language = "all",
  limit = 30,
): Promise<MangaChapter[]> {
  const firstPage = await getMangaDetails(slug, language, 1, limit);
  const totalPages = firstPage.chapters.total_pages ?? 1;
  const chapters = [...firstPage.chapters.all_chapters];

  for (let startPage = 2; startPage <= totalPages; startPage += 5) {
    const pages = Array.from(
      { length: Math.min(5, totalPages - startPage + 1) },
      (_, index) => startPage + index,
    );
    const results = await Promise.all(
      pages.map((page) => getMangaDetails(slug, language, page, limit)),
    );
    results.forEach((result) => {
      chapters.push(...result.chapters.all_chapters);
    });
  }

  return chapters;
}

export function getLatestChapters(
  mangaId: string,
  limit = 3,
  language = "all",
  allowFallback = true,
  fallbackTitle?: string,
): Promise<MangaChapter[]> {
  const allMangaId = /^allmanga-(.+)$/.exec(mangaId)?.[1];
  if (allMangaId) {
    if (!allowFallback) {
      return Promise.reject(
        new Error("AllManga chapters are not enabled for the adult catalog."),
      );
    }
    return cachedRequest(
      latestChapterCache,
      `${mangaId}:${limit}:${language}:fallback`,
      async () => {
        const detail = await request<AllMangaDetail>(
          `/manga/allmanga/detail?id=${encodeURIComponent(allMangaId)}`,
        );
        return allMangaDetailToMangaDetail(detail, 1, limit).chapters.all_chapters;
      },
    );
  }
  const params = new URLSearchParams({
    limit: String(limit),
    lang: language,
  });
  return cachedRequest(
    latestChapterCache,
    `${mangaId}:${limit}:${language}:${allowFallback}:${fallbackTitle ?? ""}`,
    async () => {
      try {
        return await request<MangaChapter[]>(
        `/manga/mangaball/latest-chapters/${encodeURIComponent(mangaId)}?${params}`,
        );
      } catch (cause) {
        if (!allowFallback || !fallbackTitle) throw cause;
        try {
          return (
            await getAllMangaDetail(fallbackTitle, 1, limit)
          ).chapters.all_chapters;
        } catch (fallbackCause) {
          throw new Error(
            `Latest chapters are unavailable. Mangaball: ${describeFailure(cause)}. AllManga: ${describeFailure(fallbackCause)}`,
            { cause: fallbackCause },
          );
        }
      }
    },
  );
}

interface MangaProviderChapterSearch {
  chapters: MangaProviderChapter[];
  errors: string[];
  allProvidersFailed: boolean;
}

function normalizeMangaTitle(value: string) {
  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function exactTitleMatch<T>(
  entries: T[],
  queries: string[],
  getTitles: (entry: T) => string[],
) {
  const normalizedQueries = new Set(
    queries.map(normalizeMangaTitle).filter(Boolean),
  );
  return entries.find((entry) =>
    getTitles(entry).some((title) => normalizedQueries.has(normalizeMangaTitle(title))),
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
      const match = exactTitleMatch(await search(query), [query], getTitles);
      if (match) return match;
    } catch (cause) {
      lastError = cause;
    }
  }
  if (lastError) throw lastError;
  return undefined;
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

export async function getMangaFormatChapters(
  titleVariants: string[],
  preferredLanguage = "es",
  category: "lightNovels" | "webtoons" = "webtoons",
): Promise<MangaProviderChapterSearch> {
  const queries = [...new Set(titleVariants.map((title) => title.trim()).filter(Boolean))];
  if (queries.length === 0) {
    return { chapters: [], errors: [], allProvidersFailed: false };
  }

  if (category === "lightNovels") {
    return {
      chapters: [],
      errors: [],
      allProvidersFailed: false,
    };
  }

  const loadMangaBall = async () => {
    const match = await findProviderTitle(
      queries,
      (query) => searchMangas(query, 1, 10, false, "manhwa"),
      (manga) => [manga.title, ...(manga.title_alter ?? [])],
    );
    if (!match) return [];
    const chapters = await getAllMangaChapters(match._id, "all", 30);
    return chapters.flatMap((chapter) => {
      const preferredPrefix = preferredLanguage.toLowerCase().split("-")[0];
      const fallbackPrefix = preferredPrefix === "es" ? "en" : "es";
      const translation =
        chapter.translations.find((item) =>
          item.language?.toLowerCase().startsWith(preferredPrefix),
        ) ??
        chapter.translations.find((item) =>
          item.language?.toLowerCase().startsWith(fallbackPrefix),
        ) ??
        chapter.translations[0];
      return translation
        ? [{
        number: numericChapter(chapter.number),
        title:
          translation.name ??
          chapter.title ??
          `Chapter ${chapter.number ?? ""}`.trim(),
        source: {
          provider: "mangaball" as const,
          mangaId: match._id,
          chapterId: translation.id_chapter,
          number: numericChapter(chapter.number),
          language: translation.language,
          date: translation.date,
        },
          }]
        : [];
    });
  };

  const loadAllManga = async () => {
    interface SearchResult {
      results: {
        id: string;
        title: string;
        englishTitle?: string;
        nativeTitle?: string;
      }[];
    }
    const match = await findProviderTitle(
      queries,
      async (query) => {
        const params = new URLSearchParams({
          q: query,
          page: "1",
          countryOrigin: "KR",
        });
        const result = await request<SearchResult>(
          `/manga/allmanga/search?${params}`,
        );
        return result.results ?? [];
      },
      (entry) => [entry.title, entry.englishTitle ?? "", entry.nativeTitle ?? ""],
    );
    if (!match) return [];
    const detail = await request<{
      chapterList: { id: string; number?: number; title?: string; lang?: string }[];
    }>(`/manga/allmanga/detail?id=${encodeURIComponent(match.id)}`);
    return (detail.chapterList ?? []).map((chapter) => ({
      number: numericChapter(chapter.number),
      title: chapter.title ?? `Chapter ${chapter.number ?? ""}`.trim(),
      source: {
        provider: "allmanga" as const,
        mangaId: match.id,
        chapterId: chapter.id,
        number: numericChapter(chapter.number),
        language: chapter.lang,
      },
    }));
  };

  const providers: [
    MangaChapterProviderName,
    () => Promise<{ number?: number; title: string; source: MangaProviderChapterSource }[]>,
  ][] = [
    ["mangaball", loadMangaBall],
    ["allmanga", loadAllManga],
  ];
  const results = await Promise.allSettled(providers.map(([, load]) => load()));
  const chapters: { number?: number; title: string; source: MangaProviderChapterSource }[] = [];
  const errors = results.flatMap((result, index) => {
    if (result.status === "fulfilled") {
      chapters.push(...result.value);
      return [];
    }
    const cause = result.reason;
    return [
      `${providers[index][0]}: ${
        cause instanceof Error ? cause.message : "Unknown error"
      }`,
    ];
  });
  return {
    chapters: mangaProviderChapterGroups(chapters),
    errors,
    allProvidersFailed: errors.length === providers.length,
  };
}

export async function getMangaProviderChapterList(
  provider: MangaChapterProviderName,
  mangaId: string,
): Promise<MangaChapter[]> {
  if (provider === "mangaball") {
    return getAllMangaChapters(mangaId, "all", 30);
  }
  if (provider === "allmanga") {
    const detail = await request<{
      chapterList: { id: string; number?: number; title?: string; lang?: string }[];
    }>(`/manga/allmanga/detail?id=${encodeURIComponent(mangaId)}`);
    return (detail.chapterList ?? []).map((chapter) => ({
      number: chapter.number,
      title: chapter.title,
      translations: [{
        id_chapter: chapter.id,
        language: chapter.lang,
        provider,
        mangaId,
      }],
    }));
  }
  if (provider === "atsu") {
    const detail = await request<{
      chapters: { id: string; number?: number; title?: string }[];
    }>(`/manga/atsu/detail/${encodeURIComponent(mangaId)}`);
    return (detail.chapters ?? []).map((chapter) => ({
      number: chapter.number,
      title: chapter.title,
      translations: [{
        id_chapter: chapter.id,
        provider,
        mangaId,
      }],
    }));
  }
  if (provider === "mangapill") {
    const detail = await request<{
      chapters: { id: string; number?: number | null; title?: string }[];
    }>(`/manga/mangapill/detail/${encodeURIComponent(mangaId)}`);
    return (detail.chapters ?? []).map((chapter) => ({
      number: chapter.number ?? undefined,
      title: chapter.title,
      translations: [{
        id_chapter: chapter.id,
        language: "en",
        provider,
        mangaId,
      }],
    }));
  }
  const detail = await request<{
    chapters: {
      id: string;
      number?: number;
      title?: string | null;
      token: string;
    }[];
  }>(`/manga/flamecomics/detail/${encodeURIComponent(mangaId)}`);
  return (detail.chapters ?? []).map((chapter) => ({
    number: chapter.number,
    title: chapter.title ?? undefined,
    translations: [{
      id_chapter: chapter.id,
      provider,
      mangaId,
      token: chapter.token,
    }],
  }));
}

export function getBrowseMangas(
  type: MangaCategory,
  page = 1,
  limit = 100,
): Promise<Manga[]> {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  return request<MangaList>(`/manga/mangaball/${type}?${params}`)
    .then((result) =>
      uniqueMangas(
        result.data
          .filter(
            (manga) =>
              isGeneralTitle(manga) && belongsToCategory(manga, type),
          )
          .map((manga) =>
            normalizeMangaForCategory(manga, type, "mangaball"),
          ),
      ),
    )
    .catch((primaryCause: unknown) => {
      throw new Error(
        `No se pudo cargar el catálogo de ${type}. ${describeFailure(primaryCause)}`,
        { cause: primaryCause },
      );
    });
}

export async function getAdultMangas(
  feed: "popular" | "recent" | "recommended",
  category: AdultMangaCategory = "all",
  limit = 20,
): Promise<Manga[]> {
  const type = category === "all" ? undefined : category;
  if (feed === "recommended") {
    const params = new URLSearchParams({
      limit: "100",
      ...(type ? { type } : {}),
    });
    let result: MangaList;
    try {
      result = await request<MangaList>(
        `/manga/mangaball/recommendation?${params}`,
      );
    } catch (primaryCause) {
      try {
        const fallback = await getAllMangaAdultPage(category, 1, limit);
        if (fallback.length > 0) return fallback;
      } catch (fallbackCause) {
        throw new Error(
          `Adult recommendations are unavailable. Mangaball: ${describeFailure(primaryCause)}. AllManga: ${describeFailure(fallbackCause)}`,
          { cause: fallbackCause },
        );
      }
      throw primaryCause;
    }
    const adult = uniqueMangas(
      result.data.filter(
        (manga) =>
          manga.is18plus === true && belongsToCategory(manga, type),
      ),
    );
    if (adult.length > 0) return adult.slice(0, limit);
    // Mangaball's recommendation feed is not adult-specific. Fall back to the
    // unified AllManga adult catalogue so this section is never left empty.
    return (await getAllMangaAdultPage(category, 1, limit)).slice(0, limit);
  }
  const titles: Manga[] = [];
  const seen = new Set<string>();
  let totalPages = Number.POSITIVE_INFINITY;
  let primaryError: unknown;
  for (
    let page = 1;
    titles.length < limit &&
    page <= totalPages &&
    page <= ADULT_HOME_SCAN_PAGES;
    page += 1
  ) {
    const params = new URLSearchParams({
      page: String(page),
      limit: "100",
      ...(type ? { type } : {}),
    });
    const path =
      feed === "popular"
        ? `/manga/mangaball/popular?${params}`
        : `/manga/mangaball/latest?${params}`;
    let result: MangaList;
    try {
      result = await request<MangaList>(path);
    } catch (cause) {
      primaryError = cause;
      break;
    }
    for (const manga of result.data) {
      if (
        manga.is18plus === true &&
        belongsToCategory(manga, type) &&
        !seen.has(manga._id)
      ) {
        seen.add(manga._id);
        titles.push(manga);
      }
    }
    const reportedPages = Number(result.pagination?.total_pages);
    if (result.data.length < 100) {
      totalPages = page;
    } else if (Number.isFinite(reportedPages) && reportedPages >= page) {
      totalPages = reportedPages;
    }
  }
  if (titles.length < limit) {
    try {
      const fallback = await getAllMangaAdultPage(category, 1, limit);
      for (const manga of fallback) {
        if (!seen.has(manga._id)) {
          seen.add(manga._id);
          titles.push(manga);
        }
      }
    } catch (fallbackCause) {
      if (primaryError) {
        throw new Error(
          `Adult titles are unavailable. Mangaball: ${describeFailure(primaryError)}. AllManga: ${describeFailure(fallbackCause)}`,
          { cause: fallbackCause },
        );
      }
      throw fallbackCause;
    }
  }
  const uniqueTitles = titles;

  if (feed === "recent") {
    uniqueTitles.sort((first, second) =>
      (second.updated_at ?? "").localeCompare(first.updated_at ?? ""),
    );
  } else {
    uniqueTitles.sort(
      (first, second) =>
        (second.stats_count?.views ?? second.views ?? 0) -
        (first.stats_count?.views ?? first.views ?? 0),
    );
  }

  return uniqueTitles.slice(0, limit);
}

export async function getAdultMangaCatalog(
  category: AdultMangaCategory,
  neededCount = 24,
  query = "",
): Promise<{ mangas: Manga[]; hasMore: boolean }> {
  const searchQuery = query.trim();
  const cacheKey = JSON.stringify([
    category,
    searchQuery.toLocaleLowerCase(),
  ]);
  let cache = adultCatalogCache.get(cacheKey);
  if (!cache) {
    cache = {
      mangas: [],
      mangaIds: new Set<string>(),
      sourceIds: new Set<string>(),
      nextPage: 1,
      totalPages: null,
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
    const params = new URLSearchParams({
      page: String(page),
      limit: "100",
    });
    const path = searchQuery
      ? "/manga/mangaball/search"
      : "/manga/mangaball/popular";
    if (searchQuery) {
      params.set("q", searchQuery);
    } else if (type) {
      params.set("type", type);
    }
    const pending = request<MangaList>(`${path}?${params}`)
      .then(async (result) => {
        const adultFromSource = result.data.filter(
          (manga) =>
            manga.is18plus === true && belongsToCategory(manga, type),
        );
        if (adultFromSource.length > 0) return result;
        // Mangaball answers 200 with a general (non-adult) feed. Unify the
        // real adult titles from AllManga instead of showing an empty page.
        const fallback = await getAllMangaAdultPage(category, page, 100);
        return {
          data: [...adultFromSource, ...fallback],
          pagination: result.pagination ?? { page, total_pages: page },
        };
      })
      .catch(async (cause) => {
        const fallback = await getAllMangaAdultPage(category, page, 100);
        if (fallback.length === 0) throw cause;
        return {
          data: fallback,
          pagination: { page, total_pages: page },
        };
      })
      .then((result) => {
      let newSourceTitles = 0;
      for (const manga of result.data) {
        if (!catalogCache.sourceIds.has(manga._id)) {
          catalogCache.sourceIds.add(manga._id);
          newSourceTitles += 1;
        }
        if (
          manga.is18plus === true &&
          belongsToCategory(manga, type) &&
          !catalogCache.mangaIds.has(manga._id)
        ) {
          catalogCache.mangaIds.add(manga._id);
          catalogCache.mangas.push(manga);
        }
      }

      const reportedPages = Number(result.pagination?.total_pages);
      if (Number.isFinite(reportedPages) && reportedPages >= page) {
        catalogCache.totalPages = reportedPages;
      }
      catalogCache.nextPage = page + 1;
      catalogCache.exhausted =
        result.data.length < 100 ||
        (catalogCache.totalPages !== null
          ? page >= catalogCache.totalPages
          : newSourceTitles === 0);
    });
    catalogCache.pending = pending;
    try {
      await pending;
    } finally {
      if (catalogCache.pending === pending) catalogCache.pending = null;
    }
  }

  return {
    mangas: [...catalogCache.mangas],
    hasMore: !catalogCache.exhausted,
  };
}

export function getChapterRead(chapterId: string): Promise<MangaChapterRead> {
  return request<MangaChapterRead>(
    `/manga/mangaball/read/${encodeURIComponent(chapterId)}`,
  );
}

export async function getMangaProviderChapterRead(
  source: MangaProviderChapterSource,
): Promise<MangaChapterRead> {
  if (source.provider === "mangaball") {
    return getChapterRead(source.chapterId);
  }
  if (source.provider === "allmanga") {
    const result = await request<{
      pages: { img: string }[];
    }>(`/manga/allmanga/read?id=${encodeURIComponent(source.chapterId)}`);
    return {
      title_id: source.mangaId,
      chapter_id: source.chapterId,
      chapter_number:
        source.number === undefined ? undefined : String(source.number),
      chapter_language: source.language,
      images: result.pages.map((page) => page.img),
    };
  }
  if (source.provider === "atsu") {
    const params = new URLSearchParams({
      mangaId: source.mangaId,
      chapterId: source.chapterId,
    });
    const result = await request<{
      id: string;
      title?: string;
      pages: { img: string }[];
    }>(`/manga/atsu/read?${params}`);
    return {
      title_id: source.mangaId,
      chapter_id: source.chapterId,
      chapter_number:
        source.number === undefined ? undefined : String(source.number),
      chapter_language: source.language,
      images: result.pages.map((page) => page.img),
    };
  }
  if (source.provider === "mangapill") {
    const result = await request<{
      id: string;
      mangaId: string;
      title: string;
      number?: number | null;
      pages: string[];
    }>(`/manga/mangapill/read/${encodeURIComponent(source.chapterId)}`);
    return {
      title_id: source.mangaId,
      chapter_id: source.chapterId,
      chapter_number:
        result.number == null ? undefined : String(result.number),
      chapter_language: source.language,
      images: result.pages,
    };
  }
  if (!source.token) throw new Error("FlameComics chapter token is missing.");
  const result = await request<{
    id: string;
    number: number;
    images: string[];
  }>(
    `/manga/flamecomics/read/${encodeURIComponent(source.mangaId)}/${encodeURIComponent(source.token)}`,
  );
  return {
    title_id: source.mangaId,
    chapter_id: source.chapterId,
    chapter_number: String(result.number),
    chapter_language: source.language,
    images: result.images,
  };
}



