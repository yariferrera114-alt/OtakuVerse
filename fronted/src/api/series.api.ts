import type {
    SeriesEpisode,
    SeriesEpisodeProvider,
    SeriesEpisodeProviderName,
    SeriesEpisodesResponse,
    ComingSoonMedia,
    SeriesCoverImage,
    SeriesDate,
    SeriesDetailRecommendation,
    SeriesDetail,
    SeriesRelation,
    SeriesTitle,
    SeriesPage,
    SeriesRecommendationsPage,
    MangaFormatDetail,
} from "../interfaces/Series.interface";
import { API_URL } from "./baseUrl";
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

type RawSeriesDetail = Omit<SeriesDetail, "relations" | "recommendations"> & {
  relations?: {
    edges?: {
      relationType?: string;
      node?: {
        id?: number;
        title?: SeriesTitle | null;
        coverImage?: SeriesCoverImage | null;
        format?: string | null;
        type?: string | null;
        status?: string | null;
        episodes?: number | null;
        season?: string | null;
        seasonYear?: number | null;
        startDate?: SeriesDate | null;
      } | null;
    }[];
  } | null;
  recommendations?: {
    nodes?: {
      mediaRecommendation?: {
        id?: number;
        title?: SeriesTitle | null;
        coverImage?: SeriesCoverImage | null;
        format?: string | null;
        status?: string | null;
        episodes?: number | null;
        averageScore?: number | null;
      } | null;
    }[];
  } | null;
};

function mediaTitle(title?: SeriesTitle | null) {
  return title?.english ?? title?.romaji ?? title?.native ?? "";
}

function normalizeSeriesDetail(raw: RawSeriesDetail): SeriesDetail {
  const relations: SeriesRelation[] =
    raw.relations?.edges?.flatMap(({ relationType, node }) => {
      if (!node?.id || node.format === "MOVIE") return [];
      return [
        {
          relationType: relationType ?? "",
          id: node.id,
          title: mediaTitle(node.title) || `Series ${node.id}`,
          poster: node.coverImage?.extraLarge ?? node.coverImage?.large ?? undefined,
          format: node.format,
          type: node.type,
          status: node.status,
          episodes: node.episodes,
          season: node.season,
          seasonYear: node.seasonYear ?? node.startDate?.year,
        },
      ];
    }) ?? [];
  const recommendations: SeriesDetailRecommendation[] =
    raw.recommendations?.nodes?.flatMap(({ mediaRecommendation }) => {
      if (!mediaRecommendation?.id || mediaRecommendation.format === "MOVIE") return [];
      return [
        {
          id: mediaRecommendation.id,
          title:
            mediaTitle(mediaRecommendation.title) ||
            `Series ${mediaRecommendation.id}`,
          poster:
            mediaRecommendation.coverImage?.extraLarge ??
            mediaRecommendation.coverImage?.large ??
            undefined,
          format: mediaRecommendation.format ?? undefined,
          status: mediaRecommendation.status ?? undefined,
          episodes: mediaRecommendation.episodes,
          averageScore: mediaRecommendation.averageScore,
        },
      ];
    }) ?? [];
  return { ...raw, relations, recommendations };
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
  timeoutMs = 15_000,
  ttl = 60_000,
): Promise<T> {
  const url = `${API_URL}${path}`;
  return fetchJson<T>(url, ttl, timeoutMs);
}

export function getRecentSeries(page = 1, perPage = 24): Promise<SeriesPage> {
  const params = new URLSearchParams({
    page: String(page),
    perPage: String(perPage),
  });

  return request<SeriesPage>(`/Animes/miruro/recent?${params}`);
}

export function getComingSoonMedia(): Promise<ComingSoonMedia[]> {
  return fetchJson<{
    success: boolean;
    error?: string;
    data: ComingSoonMedia[];
  }>(`${API_URL}/meta/anilist/coming-soon`, 10 * 60 * 1000).then((result) => {
    if (!result.success) {
      throw new Error(result.error ?? "No se pudieron cargar los próximos estrenos.");
    }

    const anime = result.data.filter((item) => item.contentType === "ANIME");
    const manga = result.data.filter((item) => item.contentType === "MANGA");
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
  });
}

export type MangaFormatSection = "popular" | "recommended" | "recent";

export async function getPopularMangaFormat(
  category: "lightNovels" | "webtoons",
  section: MangaFormatSection = "popular",
): Promise<ComingSoonMedia[]> {
  const suffix =
    category === "lightNovels"
      ? "novels"
      : "webtoons";
  const endpoint =
    section === "popular"
      ? `popular-${suffix}`
      : section === "recommended"
        ? `recommended-${suffix}`
        : `recent-${suffix}`;
  const result = await request<{
    success: boolean;
    error?: string;
    data: ComingSoonMedia[];
  }>(`/meta/anilist/${endpoint}`);
  if (!result.success) {
    throw new Error(
      result.error ?? `Error al consultar ${category}`,
    );
  }
  const seen = new Set<number>();
  const unique = result.data.filter((item) => {
    const matchesCategory =
      category === "lightNovels"
        ? item.type === "NOVEL"
        : item.type === "MANGA" && item.countryOfOrigin === "KR";
    if (!matchesCategory || seen.has(item.id)) return false;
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
    .slice(0, section === "recent" ? 30 : 12);
}

export async function getMangaFormatDetails(
  id: number | string,
  category: "lightNovels" | "webtoons",
): Promise<MangaFormatDetail> {
  const result = await request<{
    success: boolean;
    error?: string;
    data?: MangaFormatDetail;
  }>(`/meta/anilist/manga/${encodeURIComponent(String(id))}`);
  if (!result.success || !result.data) {
    throw new Error(result.error ?? "Could not load this title.");
  }
  return { ...result.data, primaryCategory: category };
}

export function searchSeries(
  query: string,
  page = 1,
  perPage = 8,
): Promise<SeriesPage> {
  const params = new URLSearchParams({
    page: String(page),
    perPage: String(perPage),
  });

  return request<SeriesPage>(
    `/Animes/miruro/search/${encodeURIComponent(query)}?${params}`,
  );
}

export function getPopularSeries(page = 1, perPage = 24): Promise<SeriesPage> {
  const params = new URLSearchParams({
    page: String(page),
    perPage: String(perPage),
  });

  return request<SeriesPage>(`/Animes/miruro/popular?${params}`);
}

export function getFilteredSeries(
  page = 1,
  perPage = 24,
  filter: {
    genres?: string[];
    tags?: string[];
    season?: "WINTER" | "SPRING" | "SUMMER" | "FALL";
    year?: number;
    excludeGenres?: string[];
  } = {},
): Promise<SeriesPage> {
  const params = new URLSearchParams({
    page: String(page),
    perPage: String(perPage),
  });
  if (filter.genres?.length) params.set("genres", filter.genres.join(","));
  if (filter.tags?.length) params.set("tags", filter.tags.join(","));
  if (filter.excludeGenres?.length) params.set("excludeGenres", filter.excludeGenres.join(","));
  if (filter.season) params.set("season", filter.season);
  if (filter.year) params.set("year", String(filter.year));

  return request<SeriesPage>(`/Animes/miruro/filter?${params}`);
}

export function getSeriesDetails(id: number | string): Promise<SeriesDetail> {
  const cacheKey = String(id);
  return cachedRequest(seriesDetailCache, cacheKey, async () => {
    const raw = await request<RawSeriesDetail>(
      `/Animes/miruro/info/${encodeURIComponent(id)}`,
      20_000,
      10 * 60 * 1000,
    );
    if (raw.format === "MOVIE") {
      throw new Error("This content is no longer available.");
    }
    return normalizeSeriesDetail(raw);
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
      "anidex",
      "anixture",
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
  const params = new URLSearchParams({
    page: String(page),
    perPage: String(perPage),
  });

  return request<SeriesRecommendationsPage>(
    `/Animes/miruro/recommendations/${encodeURIComponent(id)}?${params}`,
  );
}
