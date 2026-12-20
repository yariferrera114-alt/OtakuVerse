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
  is18plus?: boolean;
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

export type MangaCategory = "manga" | "manhwa" | "manhua" | "comics" | "adult";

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
  adult: ["en"],
};

const countryOrigins: Record<MangaCategory, string> = {
  manga: "JP",
  manhwa: "KR",
  manhua: "CN",
  comics: "EN",
  adult: "EN",
};

function isGeneralTitle(manga: Manga) {
  return manga.is18plus !== true;
}

/**
 * Checks if manga belongs to the specified category based on language/origin.
 * Returns true if no category filter is applied or if the manga matches.
 */
function belongsToCategory(manga: Manga, type?: MangaCategory): boolean {
  if (!type) return true;
  return (
    categoryLanguages[type].includes(manga.originalLanguage?.toLowerCase() ?? "") ||
    countryOrigins[type]?.toUpperCase() === (manga.countryOfOrigin ?? "").toUpperCase()
  );
}

/**
 * Checks if a manga has available chapters.
 * Returns true if the manga has either sub or raw chapters available.
 */
function mangaHasChapters(manga: Manga): boolean {
  const chapters = manga.availableChapters;
  return !!(chapters?.sub || chapters?.raw);
}

/**
 * Normalizes manga data from AllManga card format.
 */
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
    availableChapters: card.availableChapters,
    hasChapters: !!card.availableChapters?.sub || !!card.availableChapters?.raw,
    genres: card.genres?.map((name) => ({ name, tag: name })),
    title_alter: [card.title, card.nativeTitle].filter(
      (title): title is string => Boolean(title && title !== card.englishTitle),
    ),
    is18plus: card.is18plus === true || isAllMangaAdult(
      `${card.title} ${card.englishTitle ?? ""}`,
      card.genres,
    ),
  };
}

/**
 * Normalizes manga data from AllManga detail response.
 */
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
    })
    .sort(
      (first, second) =>
        Number(second.number ?? 0) - Number(first.number ?? 0),
    ));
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

function isAllMangaAdult(title: string, genres: string[] = []): boolean {
  const restricted = /(?:\b(?:adult|hentai|ecchi|erotic|porn|nsfw|smut|lewd|uncensored|futanari|paizuri|doujin(?:shi)?)\b|18\+)/i;
  return restricted.test(title) || genres.some((genre) => restricted.test(genre));
}

function uniqueMangas(mangas: Manga[]) {
  return [...new Map(mangas.map((manga) => [manga._id, manga])).values()];
}

function describeFailure(cause: unknown) {
  return cause instanceof Error ? cause.message : String(cause);
}

function categoryForCountry(origin?: string): MangaCategory | undefined {
  const entry = Object.entries(countryOrigins).find(
    ([, country]) => country === origin,
  );
  return entry?.[0] as MangaCategory | undefined;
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

function detectCategoryByContent(manga: Manga): MangaCategory {
  // Detect category based on originalLanguage and countryOfOrigin
  const lang = manga.originalLanguage?.toLowerCase();
  const origin = manga.countryOfOrigin;

  if (lang && categoryLanguages[manga.primaryCategory as keyof typeof categoryLanguages]?.includes(lang)) {
    return manga.primaryCategory as MangaCategory;
  }

  if (origin && countryOrigins[manga.primaryCategory as keyof typeof countryOrigins] === origin) {
    return manga.primaryCategory as MangaCategory;
  }

  // Fallback: use primaryCategory if set
  if (manga.primaryCategory) {
    return manga.primaryCategory;
  }

  // Default to manga if cannot determine
  return "manga";
}

/**
 * Fetches the latest manga chapters
 */
export async function getLatestMangas(
  category: MangaCategory,
  limit: number,
): Promise<Manga[]> {
  const params = new URLSearchParams({ category, limit: String(limit) });
  return request(`/manga/mangaball/latest?${params}`);
}

/**
 * Fetches catalog page for a specific manga category
 */
export async function getMangaCatalogPage(
  category: MangaCategory,
  page: number,
  limit: number,
): Promise<MangaCatalogPage> {
  const params = new URLSearchParams({ category, page: String(page), limit: String(limit) });
  return request(`/manga/mangaball/catalog?${params}`);
}

/**
 * Fetches manga tags
 */
export async function getMangaTags(): Promise<MangaGenre[]> {
  // Implementation would call the tags endpoint
  return [];
}

/**
 * Fetches popular manga
 */
export async function getPopularMangas(
  category: MangaCategory,
  limit: number,
): Promise<Manga[]> {
  const params = new URLSearchParams({ category, limit: String(limit) });
  return request(`/manga/mangaball/popular?${params}`);
}

/**
 * Fetches recommended manga
 */
export async function getRecommendedMangas(
  category: MangaCategory,
  limit: number,
): Promise<Manga[]> {
  const params = new URLSearchParams({ category, limit: String(limit) });
  return request(`/manga/mangaball/recommendation?${params}`);
}

/**
 * Fetches manga by search query
 */
export async function searchMangas(
  query: string,
  category?: MangaCategory,
): Promise<MangaList> {
  const params = new URLSearchParams({ query, category: category || "" });
  return request(`/manga/mangaball/search?${params}`);
}

/**
 * Fetches adult manga content
 */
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
          `Adult recommendations are unavailable. Mangaball: unknown. AllManga: ${describeFailure(fallbackCause)}`,
          { cause: fallbackCause },
        );
      }
      throw primaryCause;
    }
    const adult = uniqueMangas(
      result.data.filter(
        (manga) => manga.is18plus === true && belongsToCategory(manga, type),
      ),
    );
    if (adult.length > 0) return adult;
    try {
      const fallback = await getAllMangaAdultPage(category, 1, limit);
      if (fallback.length > 0) return fallback;
    } catch (fallbackCause) {
      throw new Error(
        `Adult recommendations are unavailable. Mangaball: unknown. AllManga: ${describeFailure(fallbackCause)}`,
        { cause: fallbackCause },
      );
    }
    throw new Error(
      `Adult recommendations are unavailable. Mangaball: unknown. AllManga: unknown`,
      { cause: new Error("All fallback sources failed") },
    );
  }
  const params = new URLSearchParams({
    feed,
    category: String(category),
    limit: String(limit),
  });
  return request<Manga[]>(`/manga/allmanga/adult?${params}`);
}

/**
 * Fetches adult manga catalog
 */
export async function getAdultMangaCatalog(
  category: AdultMangaCategory = "all",
  page: number = 1,
  limit: number = 20,
): Promise<MangaCatalogPage> {
  const type = category === "all" ? undefined : category;
  const params = new URLSearchParams({ category: String(category), page: String(page), limit: String(limit) });
  return request<MangaCatalogPage>(`/manga/allmanga/catalog?${params}`);
}

/**
 * Fetches manga details including chapters
 */
export async function getMangaDetails(
  id: string,
): Promise<MangaDetail> {
  const result = await request<AllMangaDetail>(`/manga/mangaball/detail/${id}`);
  return allMangaDetailToMangaDetail(result, 1, 20);
}

/**
 * Reads a chapter
 */
export async function getChapterRead(
  chapterId: string,
): Promise<MangaChapterRead> {
  const result = await fetchJson<ApiResponse<MangaChapterRead>>(`${API_URL}/chapter/${chapterId}`);
  if (!result.success) {
    throw new Error(result.message ?? "No se pudieron cargar los datos del capítulo");
  }
  return result.data;
}

/**
 * Gets manga chapter list from provider
 */
export async function getMangaProviderChapterRead(
  mangaId: string,
  chapterId: string,
): Promise<MangaChapterProviderName> {
  const result = await request<MangaProviderChapterSource>(`/manga/mangaball/chapter/${mangaId}/${chapterId}`);
  return result;
}

/**
 * Gets manga chapter list from provider
 */
export async function getMangaProviderChapterList(
  mangaId: string,
): Promise<MangaProviderChapter[]> {
  const result = await request<MangaProviderChapter[]>(`/manga/mangaball/chapters/${mangaId}`);
  return result;
}

/**
 * Gets manga format chapters (for webtoons, novels, etc.)
 */
export async function getMangaFormatChapters(
  mangaId: string,
  section: string,
): Promise<any> {
  const params = new URLSearchParams({ section, mangaId });
  return request(`/manga/mangaball/format/chapters?${params}`);
}
  mangas: Manga[],
  category: MangaCategory,
): Manga[] {
  const isAdultCategory = category === "adult";

  return mangas
    .filter((manga) => {
      // For adult category, include all +18 content
      if (isAdultCategory) {
        return manga.is18plus !== false;
      }

      // For general categories, exclude +18 content
      if (manga.is18plus) {
        return false;
      }

      // Check category membership
      return belongsToCategory(manga, category);
    })
    .sort((a, b) => {
      // Sort by popularity/views first
      const aViews = a.stats_count?.views ?? a.views ?? 0;
      const bViews = b.stats_count?.views ?? b.views ?? 0;
      return bViews - aViews;
    });
}

/**
 * Checks if manga title contains adult keywords in title or genres.
 * Used for additional filtering in search and catalog operations.
 */
function hasAdultContent(manga: Manga): boolean {
  const adultRegex = /(?:\b(?:adult|hentai|ecchi|erotic|porn|nsfw|smut|lewd|uncensored|futanari|paizuri|doujin(?:shi)?)\b|18\+)/i;

  // Check title
  if (adultRegex.test(manga.title)) {
    return true;
  }

  // Check English title
  if (adultRegex.test(manga.title_alter?.[0] ?? "")) {
    return true;
  }

  // Check genres
  const allGenres = [...(manga.genres ?? []), ...(manga.tags ?? [])];
  if (allGenres.some((g) => adultRegex.test(g.name ?? g.tag ?? ""))) {
    return true;
  }

  // Check original language indicators
  if (manga.originalLanguage && /^(ja|ko|zh|en)$/.test(manga.originalLanguage)) {
    // Japanese, Korean, Chinese, or English titles can have adult content
    // but we rely on the is18plus flag and explicit genre checks
  }

  return false;
}

export {
  MangaCategory,
  AdultMangaCategory,
  MangaCatalogPage,
  categoryLanguages,
  countryOrigins,
  isGeneralTitle,
  belongsToCategory,
  mangaHasChapters,
  allMangaCardToManga,
  allMangaDetailToMangaDetail,
  isAllMangaAdult,
  uniqueMangas,
  describeFailure,
  categoryForCountry,
  normalizeMangaForCategory,
  detectCategoryByContent,
  filterMangasByCategoryAndAdult,
  hasAdultContent,
  getLatestMangas,
  getMangaCatalogPage,
  getMangaTags,
  getPopularMangas,
  getRecommendedMangas,
  searchMangas,
  getAdultMangas,
  getAdultMangaCatalog,
  getMangaDetails,
  getChapterRead,
  getMangaProviderChapterRead,
  getMangaProviderChapterList,
  getMangaFormatChapters,
};