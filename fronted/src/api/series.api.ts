import type {
    SeriesEpisode,
    SeriesEpisodeProvider,
    SeriesEpisodeProviderName,
    SeriesEpisodesResponse,
    ComingSoonMedia,
    SeriesDetail,
    SeriesRecommendation,
    SeriesPage,
    SeriesRecommendationsPage,
    MangaFormatDetail,
} from "../interfaces/Series.interface";
import {
  ANIME_CATALOG_QUERY,
  ANIME_DETAIL_QUERY,
  COMING_SOON_QUERY,
  MANGA_FORMAT_CATALOG_QUERY,
  MANGA_FORMAT_DETAIL_QUERY,
  anilistPageToSeriesPage,
  normalizeAniListDetail,
  normalizeComingSoon,
  normalizeMangaFormatDetail,
  normalizeMangaFormatItem,
  queryAniList,
} from "./anilist";
import { API_URL } from "./baseUrl";
import { isAdultManga, mangaCategoryOf } from "./manga-category";
import { cachedRequest, fetchJson } from "./request-cache";

export const EPISODE_PROVIDERS: SeriesEpisodeProviderName[] = [
    "mkissa",
    "reanime",
    "anikoto",
    "animegg",
    "2dhive",
    "animenosub",
    "anizone",
    "aniwaves",
    "anibd",
    "senshi",
    "kaa",
    "animeonsen",
    "animelok",
];

export interface AnimelokEmbed {
    url: string;
    server: string;
}

export interface AnimelokTrack {
    embeds: AnimelokEmbed[];
    best: string | null;
}

export interface AnimelokStream {
    episodeNumber: number;
    preferQuality: string;
    sub: AnimelokTrack;
    dub: AnimelokTrack;
}

export interface EpisodeSubtitleTrack {
  url: string;
  proxiedUrl?: string | null;
  label?: string | null;
  srclang?: string | null;
  language?: string | null;
  default?: boolean;
}

export interface EpisodeVideoSource {
  url: string;
  proxiedUrl?: string | null;
  type?: string | null;
  server?: string | null;
  embed?: string | null;
  audio?: string | null;
  audioLanguage?: string | null;
  subtitleLanguage?: string | null;
  subtitles?: EpisodeSubtitleTrack[];
}

export interface ProviderEpisodePlayback {
  audio: string;
  streams: EpisodeVideoSource[];
}

const BLOCKED_SERIES_TITLES = new Set(["ocha-ken: chobitto monogatari","ocha-ken chobitto monogatari","gelpiyo 2","gelpiyo2","azur promilia anime pvs","azur promilia","demvamps","hotaru no yomeiri: choitashi","hotaru no yomeiri choitashi"].map((value) => value.normalize("NFKD").replace(/[\p{M}]/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()));

function isBlockedSeriesTitle(value?: string | null): boolean {
  const normalized = (value ?? "").normalize("NFKD").replace(/[\p{M}]/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return normalized.length > 0 && BLOCKED_SERIES_TITLES.has(normalized);
}

type SeriesTitleLike = { english?: string | null; romaji?: string | null; native?: string | null; userPreferred?: string | null } | string | null | undefined;
type SeriesItemLike = { title?: SeriesTitleLike; name?: string | null };

function filterBlockedSeries<T extends SeriesItemLike>(items: T[]): T[] {
  return items.filter((item) => {
    const title = item.title;
    const candidates: Array<string | null | undefined> = typeof title === "string"
      ? [title, item.name]
      : [title?.english, title?.romaji, title?.native, title?.userPreferred, item.name];
    return !candidates.some((candidate) => typeof candidate === "string" && isBlockedSeriesTitle(candidate));
  });
}

const episodeCache = new Map<
  string,
  { expiresAt: number; promise: Promise<SeriesEpisodeProvider[]> }
>();
const episodePreviewCache = new Map<
  string,
  { expiresAt: number; promise: Promise<SeriesEpisodeProvider[]> }
>();
const seriesDetailCache = new Map<
  string,
  { expiresAt: number; promise: Promise<SeriesDetail> }
>();
const animelokEpisodesCache = new Map<
  string,
  { expiresAt: number; promise: Promise<SeriesEpisodeProvider> }
>();

interface AnimelokEpisode {
  number: number;
  name?: string;
  title?: string;
  airdate?: string;
  image?: string;
  thumbnail?: string;
}

interface AniListBrowseOptions {
  sort?: string | string[];
  search?: string;
  season?: "WINTER" | "SPRING" | "SUMMER" | "FALL";
  seasonYear?: number;
  genres?: string[];
  tags?: string[];
  excludeGenres?: string[];
}

function getAniListBrowse(
  page: number,
  perPage: number,
  options: AniListBrowseOptions = {},
): Promise<SeriesPage> {
  const sort = Array.isArray(options.sort)
    ? options.sort
    : [options.sort ?? "POPULARITY_DESC"];
  return queryAniList<unknown>(ANIME_CATALOG_QUERY, {
    page,
    perPage,
    sort,
    search: options.search?.trim() || undefined,
    season: options.season ?? undefined,
    seasonYear: options.seasonYear ?? undefined,
    genres: options.genres?.length ? options.genres : undefined,
    tags: options.tags?.length ? options.tags : undefined,
    excludeGenres: options.excludeGenres?.length ? options.excludeGenres : undefined,
  }).then((data) => {
    const result = anilistPageToSeriesPage(data, page, perPage);
    return { ...result, results: filterBlockedSeries(result.results) };
  });
}

function normalizeEpisodeProviders(response: SeriesEpisodesResponse) {
  return EPISODE_PROVIDERS.flatMap((name) => {
    const provider = response[name];
    return provider ? [{ name, ...provider }] : [];
  });
}

function hasPlayableEpisodes(providers: SeriesEpisodeProvider[]) {
  return providers.some((provider) =>
    (["sub", "dub", "raw"] as const).some(
      (audio) => (provider.episodes?.[audio]?.length ?? 0) > 0,
    ),
  );
}

/**
 * `animelok` is the only episode server currently returning real data: the
 * anivexa providers answer 200 but with `No data found for AniList ID ...`.
 * Its API uses zero-based pages, so page 0 is the first episode batch.
 */
function getAnimelokEpisodes(
  id: number | string,
): Promise<SeriesEpisodeProvider> {
  const params = new URLSearchParams({ page: "0", pageSize: "1000" });
  const cacheKey = String(id);
  return cachedRequest(animelokEpisodesCache, cacheKey, async () => {
    const result = await request<{
      success: boolean;
      error?: string;
      data?: { episodes?: AnimelokEpisode[]; total?: number };
    }>(
      `/Animes/animelok/episodes/${encodeURIComponent(String(id))}?${params}`,
      30_000,
      5 * 60 * 1000,
    );
    const episodes = (result.data?.episodes ?? []).map((episode) => ({
      id: `animelok-${episode.number}`,
      audio: "sub" as const,
      number: episode.number,
      title: episode.title ?? episode.name ?? null,
      airDate: episode.airdate ?? null,
      image: episode.thumbnail ?? episode.image ?? null,
    }));
    if (episodes.length === 0) {
      throw new Error(
        result.error ?? "animelok no devolvió episodios para este título.",
      );
    }
    return {
      name: "animelok",
      meta: { id, source: "animelok" },
      episodes: { sub: episodes },
    };
  }, 5 * 60 * 1000);
}

async function request<T>(
  path: string,
  timeoutMs = 8_000,
  ttl = 60_000,
): Promise<T> {
  return fetchJson<T>(`${API_URL}${path}`, ttl, timeoutMs);
}

export async function getComingSoonMedia(): Promise<ComingSoonMedia[]> {
  const [animeData, mangaData] = await Promise.all([
    queryAniList<unknown>(COMING_SOON_QUERY, { type: "ANIME" }, 10 * 60 * 1000),
    queryAniList<unknown>(COMING_SOON_QUERY, { type: "MANGA" }, 10 * 60 * 1000),
  ]);
  const animeMedia: any[] = (animeData as any)?.Page?.media ?? [];
  const mangaMedia: any[] = (mangaData as any)?.Page?.media ?? [];
  const anime: ComingSoonMedia[] = animeMedia
    .map((item) => normalizeComingSoon(item))
    .filter((item) => !isAdultManga(item) && !isBlockedSeriesTitle(item.title));
  const manga: ComingSoonMedia[] = mangaMedia
    .map((item) => normalizeComingSoon(item))
    .flatMap((item) => {
      if (isAdultManga(item) || isBlockedSeriesTitle(item.title)) return [];
      const primaryCategory = mangaCategoryOf(item);
      return primaryCategory && primaryCategory !== "adult"
        ? [{ ...item, primaryCategory }]
        : [];
    });
  const seen = new Set<number>();
  return Array.from(
    { length: Math.max(anime.length, manga.length) },
    (_, index) => [anime[index], manga[index]],
  )
    .flat()
    .filter((item): item is ComingSoonMedia => item !== undefined)
    .filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
}

export type MangaFormatSection = "popular" | "recommended" | "recent";

export async function getPopularMangaFormat(
  category: "lightNovels" | "webtoons",
  section: MangaFormatSection = "popular",
): Promise<ComingSoonMedia[]> {
  const isNovel = category === "lightNovels";
  const data = await queryAniList<unknown>(
    MANGA_FORMAT_CATALOG_QUERY,
    {
      format: isNovel ? "NOVEL" : "MANGA",
      type: "MANGA",
      country: isNovel ? undefined : "KR",
      recommended: section === "recommended",
    },
    10 * 60 * 1000,
  ) as any;
  const rawItems: any[] =
    section === "recommended"
      ? (data?.recommended?.media?.[0]?.recommendations?.nodes ?? []).map(
          (node: any) => node?.mediaRecommendation,
        )
      : (data?.[section]?.media ?? []);
  const seen = new Set<number>();
  const unique: ComingSoonMedia[] = rawItems
    .filter(Boolean)
    .map((item: any) => normalizeMangaFormatItem(item) as ComingSoonMedia)
    .filter((item) => {
      if (
        isAdultManga(item) ||
        isBlockedSeriesTitle(item.title) ||
        seen.has(item.id)
      ) {
        return false;
      }
      const matchesCategory = isNovel
        ? item.type === "NOVEL"
        : item.type === "MANGA" && item.countryOfOrigin === "KR";
      if (!matchesCategory) return false;
      seen.add(item.id);
      return true;
    });
  if (section === "recent") {
    unique.sort(
      (first, second) => (second.updatedAt ?? 0) - (first.updatedAt ?? 0),
    );
  }
  return unique
    .map((item) => ({ ...item, primaryCategory: category }))
    .slice(0, 30);
}

export async function getMangaFormatDetails(
  id: number | string,
  category: "lightNovels" | "webtoons",
): Promise<MangaFormatDetail> {
  const data = await queryAniList<{ Media?: any }>(
    MANGA_FORMAT_DETAIL_QUERY,
    { id: Number(id) },
    10 * 60 * 1000,
  );
  const raw = data?.Media;
  if (!raw) throw new Error("Could not load this title.");
  const detail = normalizeMangaFormatDetail(raw);
  const expectedFormat =
    category === "lightNovels" ? "NOVEL" : "MANGA";
  if (
    isAdultManga(detail) ||
    isBlockedSeriesTitle(detail.title) ||
    detail.format !== expectedFormat ||
    (category === "webtoons" && detail.countryOfOrigin !== "KR")
  ) {
    throw new Error("This title does not belong to the requested category.");
  }
  return { ...detail, primaryCategory: category };
}

export function searchSeries(
  query: string,
  page = 1,
  perPage = 8,
): Promise<SeriesPage> {
  return getAniListBrowse(page, perPage, {
    search: query.trim(),
    sort: ["POPULARITY_DESC", "SCORE_DESC"],
  });
}

export function getPopularSeries(page = 1, perPage = 30): Promise<SeriesPage> {
  return getAniListBrowse(page, perPage, { sort: "POPULARITY_DESC" });
}

export function getRecentSeries(page = 1, perPage = 30): Promise<SeriesPage> {
  return getAniListBrowse(page, perPage, { sort: "UPDATED_AT_DESC" });
}

export function getFilteredSeries(
  page = 1,
  perPage = 30,
  filter: {
    genres?: string[];
    tags?: string[];
    season?: "WINTER" | "SPRING" | "SUMMER" | "FALL";
    year?: number;
    excludeGenres?: string[];
  } = {},
): Promise<SeriesPage> {
  return getAniListBrowse(page, perPage, {
    sort: "POPULARITY_DESC",
    genres: filter.genres,
    tags: filter.tags,
    excludeGenres: filter.excludeGenres,
    season: filter.season,
    seasonYear: filter.year,
  });
}

export function getSeriesDetails(id: number | string): Promise<SeriesDetail> {
  const cacheKey = `anilist:${id}`;
  return cachedRequest(seriesDetailCache, cacheKey, async () => {
    const data = await queryAniList<{ Media?: any }>(
      ANIME_DETAIL_QUERY,
      { id: Number(id) },
      10 * 60 * 1000,
    );
    const raw = data?.Media;
    if (!raw) throw new Error("Series metadata is unavailable.");
    if (raw.format === "MOVIE") {
      throw new Error("This content is no longer available.");
    }
    return normalizeAniListDetail(raw);
  }, 10 * 60 * 1000);
}
export async function getChapters(
  id: number | string,
  preferredProvider?: SeriesEpisodeProviderName,
): Promise<SeriesEpisodeProvider[]> {
  const cacheKey = `${id}:${preferredProvider ?? "fast"}`;
  return cachedRequest(episodeCache, cacheKey, async () => {
    // Try preferred provider first, fall back to others
    if (preferredProvider && preferredProvider !== "animelok") {
      const episodesPath = `/Animes/anivexa/episodes/${preferredProvider}/${encodeURIComponent(
        id,
      )}?map=false`;
      const response = await request<SeriesEpisodesResponse>(
        episodesPath,
        30_000,
        5 * 60 * 1000,
      );
      const providers = normalizeEpisodeProviders(response);
      if (hasPlayableEpisodes(providers)) return providers;
    }

    // Try anivexa as fallback (doesn't depend on animelok scraper)
    try {
      const episodesPath = `/Animes/anivexa/episodes/${encodeURIComponent(id)}`;
      const response = await request<SeriesEpisodesResponse>(
        episodesPath,
        30_000,
        5 * 60 * 1000,
      );
      const providers = normalizeEpisodeProviders(response);
      if (hasPlayableEpisodes(providers)) return providers;
    } catch {
      // ignored - try next fallback
    }

    // Try other known providers that don't depend on animelok scraper
    const knownProviders: SeriesEpisodeProviderName[] = [
      "animegg",
      "reanime",
      "animeonsen",
    ];
    for (const provider of knownProviders) {
      try {
        const episodesPath = `/Animes/anivexa/episodes/${provider}/${encodeURIComponent(
          id,
        )}?map=false`;
        const response = await request<SeriesEpisodesResponse>(
          episodesPath,
          30_000,
          5 * 60 * 1000,
        );
        const providers = normalizeEpisodeProviders(response);
        if (hasPlayableEpisodes(providers)) return providers;
      } catch {
        // ignored - try next provider
      }
    }

    // Last resort: animelok is the only episode server currently
    // returning real data.
    try {
      const animelok = await getAnimelokEpisodes(id);
      if (hasPlayableEpisodes([animelok])) return [animelok];
    } catch {
      // ignored - no playable episodes from any provider
    }

    // All providers failed, return empty array instead of throwing
    return [];
  }, 5 * 60 * 1000);
}

export async function getEpisodePreview(
  id: number | string,
): Promise<SeriesEpisodeProvider[]> {
  const cacheKey = String(id);
  return cachedRequest(episodePreviewCache, cacheKey, async () => {
    try {
      const response = await request<SeriesEpisodesResponse>(
        `/Animes/anivexa/episodes/preview/${encodeURIComponent(id)}`,
        20_000,
        5 * 60 * 1000,
      );
      const preview = trimLatestEpisodes(normalizeEpisodeProviders(response));
      if (preview.length > 0) return preview;
    } catch {
      // ignored - fall through to provider fallbacks below
    }

    const providerErrors: unknown[] = [];
    // Try animegg and reanime specifically
    for (const providerName of ["animegg", "reanime"] as const) {
      try {
        const providers = await getChapters(id, providerName);
        const preview = trimLatestEpisodes(providers);
        if (preview.length > 0) return preview;
        providerErrors.push(
          new Error(`${providerName} returned no playable episodes.`),
        );
      } catch (cause) {
        providerErrors.push(cause);
      }
    }

    // Fall back to all known providers (excluding animelok due to scraper issues)
    const knownProviders: SeriesEpisodeProviderName[] = [
      "animegg",
      "reanime",
      "animeonsen",
    ];
    for (const providerName of knownProviders) {
      try {
        const providers = await getChapters(id, providerName);
        const preview = trimLatestEpisodes(providers);
        if (preview.length > 0) return preview;
      } catch {
        // ignored - try next provider
      }
    }

    // If we have at least tried some providers, throw with collected errors
    if (providerErrors.length > 0) {
      throw new Error(
        `No playable episodes found. ${providerErrors
          .map((e) => e instanceof Error ? e.message : String(e))
          .join(" ")}`,
      );
    }

    // Return empty array instead of throwing - let the UI handle it gracefully
    return [];
  }, 5 * 60 * 1000);
}

function trimLatestEpisodes(
  providers: SeriesEpisodeProvider[],
): SeriesEpisodeProvider[] {
  const latest = (episodes: SeriesEpisode[] = []) =>
    [...episodes]
      .sort((first, second) => {
        const firstDate = first.airDate ? Date.parse(first.airDate) : Number.NaN;
        const secondDate = second.airDate ? Date.parse(second.airDate) : Number.NaN;
        if (!Number.isNaN(firstDate) && !Number.isNaN(secondDate)) {
          return secondDate - firstDate;
        }
        if (!Number.isNaN(firstDate)) return -1;
        if (!Number.isNaN(secondDate)) return 1;
        return second.number - first.number;
      })
      .slice(0, 3);

  return providers.flatMap((provider) => {
    const episodes = {
      sub: latest(provider.episodes?.sub),
      dub: latest(provider.episodes?.dub),
      raw: latest(provider.episodes?.raw),
    };
    return Object.values(episodes).some((list) => list.length > 0)
      ? [{ ...provider, episodes }]
      : [];
  });
}

export async function getAnimelokStream(
  anilistId: number | string,
  episode: number,
): Promise<AnimelokStream> {
  const response = await request<{
    success: boolean;
    error?: string;
    data?: AnimelokStream;
  }>(
    `/Animes/animelok/stream/${encodeURIComponent(String(anilistId))}/${encodeURIComponent(String(episode))}`,
  );
  if (!response.success || !response.data) {
    throw new Error(response.error ?? "No se pudieron cargar las fuentes del episodio.");
  }
  return response.data;
}

export async function getProviderEpisodePlayback(
  anilistId: number | string,
  provider: SeriesEpisodeProviderName,
  audio: "sub" | "dub",
  episode: number,
): Promise<ProviderEpisodePlayback> {
  if (provider === "animelok") {
    const stream = await getAnimelokStream(anilistId, episode);
    const track = audio === "dub" ? stream.dub : stream.sub;
    const streams: EpisodeVideoSource[] = track.embeds.map((embed) => ({
      url: embed.url,
      type: "embed",
      server: embed.server,
      embed: embed.url,
      audio,
    }));
    if (streams.length === 0) {
      throw new Error("animelok no devolvió fuentes para este episodio.");
    }
    return { audio, streams };
  }
  const providerEpisode = `${provider}-${episode}`;
  const response = await request<{
    audio?: string;
    error?: string;
    streams?: EpisodeVideoSource[];
  }>(
    `/Animes/anivexa/watch/${encodeURIComponent(provider)}/${encodeURIComponent(String(anilistId))}/${audio}/${encodeURIComponent(providerEpisode)}`,
  );
  if (!response.streams?.length) {
    throw new Error(response.error ?? "No se encontraron fuentes para esta versión.");
  }
  return {
    audio: response.audio ?? audio,
    streams: response.streams.map((source) => ({
      url: source.url,
      proxiedUrl: source.proxiedUrl,
      type: source.type,
      server: source.server,
      embed: source.embed,
      audio: source.audio,
      audioLanguage: source.audioLanguage,
      subtitleLanguage: source.subtitleLanguage,
      subtitles: source.subtitles?.map((track) => ({
        url: track.url,
        proxiedUrl: track.proxiedUrl,
        label: track.label,
        srclang: track.srclang,
        language: track.language,
        default: track.default,
      })),
    })),
  };
}

export function getSeriesRecommendations(
  id: number | string,
  page = 1,
  perPage = 10,
): Promise<SeriesRecommendationsPage> {
  return getPopularSeries(page, perPage).then((popular) => {
    const recommendations: SeriesRecommendation[] = popular.results
      .filter((series) => String(series.id) !== String(id))
      .map((mediaRecommendation) => ({
        rating: mediaRecommendation.averageScore ?? 0,
        mediaRecommendation,
      }));
    return {
      page,
      perPage,
      total: recommendations.length,
      hasNextPage: popular.hasNextPage,
      recommendations,
    };
  });
}

