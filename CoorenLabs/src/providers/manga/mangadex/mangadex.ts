import { Cache } from "../../../core/cache";
import { HttpError } from "../shared";
import { mangadexJson } from "./request";

const API = "https://api.mangadex.org";
const CDN = "https://uploads.mangadex.org";
const PROVIDER = "mangadex";
const CACHE_TTL = 5 * 60;

export type MangaDexLanguage = "ja" | "ko" | "zh" | "en";

type TitleMap = Record<string, string>;

interface Relationship {
  id: string;
  type: string;
  attributes?: { fileName?: string };
}

interface MangaAttributes {
  title?: TitleMap;
  altTitles?: TitleMap[];
  description?: TitleMap;
  originalLanguage?: string;
  status?: string;
  year?: number;
  contentRating?: string;
  tags?: { id: string; attributes?: { name?: TitleMap; group?: string } }[];
  updatedAt?: string;
}

interface ChapterAttributes {
  chapter?: string | null;
  title?: string | null;
  translatedLanguage?: string;
  publishAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

interface Collection<T> {
  data: { id: string; attributes: T; relationships?: Relationship[] }[];
  total?: number;
  limit?: number;
  offset?: number;
}

interface Single<T> {
  data: { id: string; attributes: T; relationships?: Relationship[] };
}

const cache = Cache;



function pickTitle(titles?: TitleMap, fallback = ""): string {
  if (!titles) return fallback;
  return (
    titles.en ||
    titles["en-US"] ||
    titles.es ||
    titles["es-ES"] ||
    titles.ja ||
    titles.ko ||
    titles.zh ||
    titles["zh-Hans"] ||
    Object.values(titles)[0] ||
    fallback
  );
}

function pickDescription(descriptions?: TitleMap): string | undefined {
  if (!descriptions) return undefined;
  return (
    descriptions.es ||
    descriptions["es-ES"] ||
    descriptions.en ||
    descriptions["en-US"] ||
    Object.values(descriptions)[0] ||
    undefined
  );
}

function coverOf(relationships?: Relationship[]): string | undefined {
  const fileName = relationships?.find((entry) => entry.type === "cover_art")?.attributes?.fileName;
  return fileName ? `${CDN}/covers/${PROVIDER}/${fileName}` : undefined;
}

function tagNames(tags?: MangaAttributes["tags"]): { name: string; group: string }[] {
  return (tags ?? [])
    .map((tag) => ({
      name: pickTitle(tag.attributes?.name),
      group: tag.attributes?.group ?? "tag",
    }))
    .filter((tag) => Boolean(tag.name));
}

function categoryOf(language: string, tags: { name: string }[]) {
  const names = tags.map((tag) => tag.name.toLowerCase());
  if (language === "ko") return names.some((name) => name.includes("manhua")) ? "manhua" : "manhwa";
  if (language === "zh") return "manhua";
  if (language === "en") return "comics";
  return "manga";
}

function apiUrl(pathname: string, params: Record<string, string | number | string[] | undefined>) {
  const url = new URL(pathname, API);
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;
    for (const entry of Array.isArray(value) ? value : [value]) {
      url.searchParams.append(key, String(entry));
    }
  }
  return url.toString();
}

async function fetchMangaList(params: Record<string, string | number | string[] | undefined>): Promise<Collection<MangaAttributes>> {
  const url = apiUrl("/manga", {
    limit: 30,
    "contentRating[]": "safe",
    "includes[]": "cover_art",
    ...params,
  });
  return mangadexJson<Collection<MangaAttributes>>(url);
}

function normalizeManga(entry: Collection<MangaAttributes>["data"][number]) {
  const attrs = entry.attributes ?? {};
  const tags = tagNames(attrs.tags);
  const originalLanguage = attrs.originalLanguage ?? "";
  const title = pickTitle(attrs.title, entry.id);
  return {
    id: entry.id,
    title,
    englishTitle: attrs.title?.en || attrs.title?.["en-US"] || title,
    nativeTitle:
      attrs.title?.[originalLanguage] ||
      attrs.altTitles?.map((alt) => pickTitle(alt)).find(Boolean),
    cover: coverOf(entry.relationships),
    description: pickDescription(attrs.description),
    originalLanguage,
    category: categoryOf(originalLanguage, tags),
    genres: tags,
    tags,
    status: attrs.status,
    year: attrs.year,
    contentRating: attrs.contentRating,
    isAdult:
      attrs.contentRating === "suggestive" ||
      attrs.contentRating === "erotica" ||
      attrs.contentRating === "porn",
    updatedAt: attrs.updatedAt,
  };
}

export type MangaDexCard = ReturnType<typeof normalizeManga>;

export async function latest(
  page: number,
  limit: number,
  language?: MangaDexLanguage,
  adultOnly = false,
): Promise<{ provider: string; total: number; page: number; results: MangaDexCard[] }> {
  const key = `latest:${page}:${limit}:${language ?? ""}:${adultOnly}`;
  return cache.remember(key, CACHE_TTL, async () => {
    const result = await fetchMangaList({
      limit,
      offset: (page - 1) * limit,
      "order[latestUploadedChapter]": "desc",
      "originalLanguage[]": language,
      "contentRating[]": adultOnly ? ["erotica", "suggestive"] : ["safe"],
    });
    return {
      provider: PROVIDER,
      total: result.total ?? 0,
      page,
      results: result.data.map(normalizeManga),
    };
  }).then(({ data }) => data);
}

export async function popular(
  page: number,
  limit: number,
  language?: MangaDexLanguage,
  adultOnly = false,
): Promise<{ provider: string; total: number; page: number; results: MangaDexCard[] }> {
  const key = `popular:${page}:${limit}:${language ?? ""}:${adultOnly}`;
  return cache.remember(key, CACHE_TTL, async () => {
    const result = await fetchMangaList({
      limit,
      offset: (page - 1) * limit,
      "order[followedCount]": "desc",
      "originalLanguage[]": language,
      "contentRating[]": adultOnly ? ["erotica", "suggestive"] : ["safe"],
    });
    return {
      provider: PROVIDER,
      total: result.total ?? 0,
      page,
      results: result.data.map(normalizeManga),
    };
  }).then(({ data }) => data);
}

export async function search(
  query: string,
  page: number,
  limit: number,
  language?: MangaDexLanguage,
  adultOnly = false,
): Promise<{ provider: string; total: number; page: number; results: MangaDexCard[] }> {
  const key = `search:${query}:${page}:${limit}:${language ?? ""}:${adultOnly}`;
  return cache.remember(key, CACHE_TTL, async () => {
    const result = await fetchMangaList({
      title: query,
      limit,
      offset: (page - 1) * limit,
      "originalLanguage[]": language,
      "contentRating[]": adultOnly ? ["erotica", "suggestive"] : ["safe"],
    });
    const normalized = result.data.map(normalizeManga);
    return {
      provider: PROVIDER,
      total: result.total ?? 0,
      page,
      results: adultOnly
        ? normalized.filter((manga) => manga.contentRating !== "safe")
        : normalized,
    };
  }).then(({ data }) => data);
}

export async function detail(id: string) {
  const key = `detail:${id}`;
  return cache.remember(key, CACHE_TTL, async () => {
    const result = await mangadexJson<Single<MangaAttributes>>(apiUrl(`/manga/${encodeURIComponent(id)}`, { "includes[]": ["cover_art", "author"] })
    );
    return normalizeManga(result.data);
  }).then(({ data }) => data);
}

export async function chapters(
  id: string,
  page: number,
  limit: number,
  language?: string,
  adultOnly = false,
) {
  const key = `chapters:${id}:${page}:${limit}:${language ?? ""}:${adultOnly}`;
  return cache.remember(key, CACHE_TTL, async () => {
    const result = await mangadexJson<Collection<ChapterAttributes>>(apiUrl(`/manga/${encodeURIComponent(id)}/feed`, {
        limit,
        offset: (page - 1) * limit,
        "order[chapter]": "desc",
        "translatedLanguage[]": language,
        "contentRating[]": adultOnly ? ["erotica", "suggestive"] : ["safe"],
      })
    );
    const allChapters = result.data
      .map((entry) => {
        const attrs = entry.attributes ?? {};
        const number = Number(attrs.chapter);
        return {
          id: entry.id,
          number: Number.isFinite(number) ? number : undefined,
          title: attrs.title || (attrs.chapter ? `Chapter ${attrs.chapter}` : "Chapter"),
          language: attrs.translatedLanguage,
          date: attrs.publishAt ?? attrs.createdAt ?? attrs.updatedAt,
        };
      })
      .sort((first, second) => (second.number ?? -1) - (first.number ?? -1));
    return {
      provider: PROVIDER,
      total: result.total ?? allChapters.length,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil((result.total ?? allChapters.length) / limit)),
      allChapters,
    };
  }).then(({ data }) => data);
}

export async function read(chapterId: string) {
  const key = `read:${chapterId}`;
  return cache.remember(key, CACHE_TTL, async () => {
    const [chapter, server] = await Promise.all([
      mangadexJson<Single<ChapterAttributes>>(apiUrl(`/chapter/${encodeURIComponent(chapterId)}`, {})
      ),
      mangadexJson<{ baseUrl: string; chapter: { hash: string; data: string[]; dataSaver: string[] } }>(apiUrl(`/at-home/server/${encodeURIComponent(chapterId)}`, {})
      ),
    ]);
    const attrs = chapter.data.attributes ?? {};
    const hash = server.chapter.hash;
    const baseUrl = server.baseUrl.replace(/\/$/, "");
    const pages = server.chapter.dataSaver.length
      ? server.chapter.dataSaver
      : server.chapter.data;
    if (!hash || pages.length === 0) throw new HttpError(502, "MangaDex returned no chapter pages");
    const number = Number(attrs.chapter);
    return {
      title_id: chapter.data.id,
      chapter_id: chapterId,
      chapter_number: attrs.chapter ?? undefined,
      chapter_volume: undefined,
      chapter_language: attrs.translatedLanguage,
      images: pages.map((page) => `${baseUrl}/data-saver/${hash}/${page}`),
      number: Number.isFinite(number) ? number : undefined,
    };
  }).then(({ data }) => data);
}

export function tags() {
  return mangadexJson<{ data: { id: string; attributes?: { name?: TitleMap; group?: string } }[] }>(apiUrl("/manga/tag", { "limit": 100 })
  ).then((result) =>
    result.data
      .map((entry) => ({
        id: entry.id,
        name: pickTitle(entry.attributes?.name),
        group: entry.attributes?.group,
      }))
      .filter((tag) => tag.name && !/hentai|porn|erotica/i.test(tag.name))
    );
}
