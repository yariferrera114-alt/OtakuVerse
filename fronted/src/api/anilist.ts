import type {
  ComingSoonMedia,
  MangaFormatDetail,
  MangaFormatRecommendation,
  Series,
  SeriesDetail,
  SeriesDetailRecommendation,
  SeriesPage,
  SeriesRelation,
} from "../interfaces/Series.interface";

const ANILIST_URL = "https://graphql.anilist.co";
const DEFAULT_TTL = 5 * 60 * 1000;
const queryCache = new Map<
  string,
  { expiresAt: number; promise: Promise<unknown> }
>();

export async function queryAniList<T>(
  query: string,
  variables: Record<string, unknown>,
  ttl = DEFAULT_TTL,
): Promise<T> {
  const key = `${query.length}:${query.slice(0, 120)}:${JSON.stringify(variables)}`;
  const cached = queryCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.promise as Promise<T>;
  }

  const promise = (async () => {
    const response = await fetch(ANILIST_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(12_000),
    });
    const body = (await response.json().catch(() => null)) as {
      data?: T;
      errors?: { message?: string }[];
    } | null;
    if (!response.ok || body?.errors?.length) {
      throw new Error(
        body?.errors?.[0]?.message ||
          `AniList responded with HTTP ${response.status}`,
      );
    }
    if (!body?.data) throw new Error("AniList returned no data.");
    return body.data;
  })();

  queryCache.set(key, { expiresAt: Date.now() + ttl, promise });
  return promise.catch((error) => {
    queryCache.delete(key);
    throw error;
  });
}

const ANIME_FIELDS = `
  id
  title { romaji english native }
  coverImage { extraLarge large color }
  bannerImage
  format
  episodes
  duration
  status
  genres
  tags { name rank }
  averageScore
  popularity
  favourites
  isAdult
  countryOfOrigin
  updatedAt
  startDate { year month day }
  nextAiringEpisode { timeUntilAiring episode }
`;

export const ANIME_CATALOG_QUERY = `
  query (
    $page: Int
    $perPage: Int
    $sort: [MediaSort]
    $search: String
    $season: MediaSeason
    $seasonYear: Int
    $genres: [String]
    $tags: [String]
    $excludeGenres: [String]
  ) {
    Page(page: $page, perPage: $perPage) {
      pageInfo {
        total
        currentPage
        lastPage
        hasNextPage
        perPage
      }
      media(
        type: ANIME
        isAdult: false
        format_not_in: [MOVIE]
        search: $search
        season: $season
        seasonYear: $seasonYear
        genre_in: $genres
        tag_in: $tags
        genre_not_in: $excludeGenres
        sort: $sort
      ) {
        ${ANIME_FIELDS}
      }
    }
  }
`;

export const ANIME_DETAIL_QUERY = `
  query ($id: Int) {
    Media(id: $id, type: ANIME) {
      id
      idMal
      siteUrl
      title { romaji english native }
      coverImage { extraLarge large color }
      bannerImage
      description
      season
      seasonYear
      episodes
      duration
      nextAiringEpisode { timeUntilAiring episode }
      status
      format
      genres
      averageScore
      meanScore
      popularity
      favourites
      trending
      source
      countryOfOrigin
      isAdult
      startDate { year month day }
      endDate { year month day }
      studios { nodes { name isAnimationStudio } }
      trailer { id site thumbnail }
      streamingEpisodes { title thumbnail url site }
      externalLinks { url site type }
      synonyms
      tags { name rank }
      relations {
        edges {
          relationType
          node {
            id
            title { romaji english native }
            coverImage { extraLarge large }
            format
            status
            episodes
            type
            season
            seasonYear
            startDate { year }
          }
        }
      }
      recommendations(sort: RATING_DESC, perPage: 12) {
        nodes {
          mediaRecommendation {
            id
            title { romaji english native }
            coverImage { extraLarge large }
            format
            status
            episodes
            averageScore
            season
            seasonYear
          }
        }
      }
    }
  }
`;

function safeHttpUrl(value: unknown): value is string {
  if (typeof value !== "string" || !value) return false;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function titleOf(value: unknown): Series["title"] {
  if (typeof value === "string") {
    return { romaji: value, english: value, native: value };
  }
  if (value && typeof value === "object") return value as Series["title"];
  return {};
}

export function normalizeAniListSeries(item: any): Series {
  const title = titleOf(item?.title);
  const poster =
    item?.poster || item?.coverImage?.extraLarge || item?.coverImage?.large || null;
  const coverImage =
    item?.coverImage && typeof item.coverImage === "object"
      ? item.coverImage
      : { extraLarge: poster, large: poster, color: item?.color ?? null };

  return {
    ...item,
    id: Number(item?.id),
    title,
    coverImage,
    bannerImage: item?.bannerImage ?? item?.banner ?? null,
    format: item?.format ?? item?.type ?? null,
    genres: item?.genres ?? [],
    tags: item?.tags ?? [],
    isAdult: item?.isAdult === true,
    episodes: item?.episodes ?? null,
    duration: item?.duration ?? null,
    averageScore: item?.averageScore ?? null,
    popularity: item?.popularity ?? null,
    updatedAt: item?.updatedAt ?? null,
    startDate: item?.startDate ?? null,
    nextAiringEpisode: item?.nextAiringEpisode ?? null,
    streamingEpisodes: (item?.streamingEpisodes ?? []).filter((episode: any) =>
      safeHttpUrl(episode?.url),
    ),
    externalLinks: (item?.externalLinks ?? []).filter((link: any) =>
      safeHttpUrl(link?.url),
    ),
  } as Series;
}

function mediaTitle(value: any): string {
  return value?.title?.english || value?.title?.romaji || value?.title?.native || "";
}

export function normalizeAniListDetail(raw: any): SeriesDetail {
  const base = normalizeAniListSeries(raw) as SeriesDetail;
  const relations: SeriesRelation[] = (raw?.relations?.edges ?? []).flatMap(
    ({ relationType, node }: any) => {
      if (!node?.id || node.format === "MOVIE" || node.isAdult === true) return [];
      return [
        {
          relationType: relationType ?? "",
          id: Number(node.id),
          title: mediaTitle(node) || `Series ${node.id}`,
          poster: node.coverImage?.extraLarge || node.coverImage?.large || undefined,
          format: node.format ?? undefined,
          status: node.status ?? undefined,
          episodes: node.episodes ?? null,
          type: node.type ?? undefined,
          season: node.season ?? undefined,
          seasonYear: node.seasonYear ?? node.startDate?.year ?? undefined,
        },
      ];
    },
  );
  const recommendations: SeriesDetailRecommendation[] = (
    raw?.recommendations?.nodes ?? []
  ).flatMap(({ mediaRecommendation }: any) => {
    if (
      !mediaRecommendation?.id ||
      mediaRecommendation.format === "MOVIE" ||
      mediaRecommendation.isAdult === true
    ) {
      return [];
    }
    return [
      {
        id: Number(mediaRecommendation.id),
        title: mediaTitle(mediaRecommendation) || `Series ${mediaRecommendation.id}`,
        poster:
          mediaRecommendation.coverImage?.extraLarge ||
          mediaRecommendation.coverImage?.large ||
          undefined,
        format: mediaRecommendation.format ?? undefined,
        status: mediaRecommendation.status ?? undefined,
        episodes: mediaRecommendation.episodes ?? null,
        averageScore: mediaRecommendation.averageScore ?? null,
        season: mediaRecommendation.season ?? undefined,
        seasonYear: mediaRecommendation.seasonYear ?? undefined,
      },
    ];
  });

  return { ...base, relations, recommendations };
}

export function anilistPageToSeriesPage(
  data: any,
  fallbackPage: number,
  fallbackPerPage: number,
): SeriesPage {
  const info = data?.Page?.pageInfo ?? {};
  const results = (data?.Page?.media ?? [])
    .filter((item: any) => item?.id && item?.format !== "MOVIE" && item?.isAdult !== true)
    .map(normalizeAniListSeries);
  return {
    page: Number(info.currentPage) || fallbackPage,
    perPage: Number(info.perPage) || fallbackPerPage,
    total: Number(info.total) || results.length,
    hasNextPage: info.hasNextPage === true,
    results,
  };
}

export const COMING_SOON_QUERY = `
  query ($type: MediaType) {
    Page(page: 1, perPage: 50) {
      media(
        type: $type
        status: NOT_YET_RELEASED
        isAdult: false
        sort: POPULARITY_DESC
      ) {
        id
        title { romaji english native }
        coverImage { extraLarge large }
        bannerImage
        format
        type
        countryOfOrigin
        isAdult
        tags { name }
        genres
        status
        averageScore
        popularity
        description
        startDate { year month day }
        updatedAt
      }
    }
  }
`;

const MANGA_FORMAT_FIELDS = `
  id
  title { romaji english native }
  coverImage { extraLarge large color }
  bannerImage
  format
  type
  countryOfOrigin
  isAdult
  tags { name }
  genres
  status
  averageScore
  popularity
  updatedAt
  startDate { year month day }
`;

export const MANGA_FORMAT_CATALOG_QUERY = `
  query (
    $format: MediaFormat
    $type: MediaType
    $country: CountryCode
    $recommended: Boolean!
  ) {
    popular: Page(page: 1, perPage: 30) {
      media(
        type: $type
        format: $format
        countryOfOrigin: $country
        isAdult: false
        sort: POPULARITY_DESC
      ) { ${MANGA_FORMAT_FIELDS} }
    }
    recent: Page(page: 1, perPage: 50) {
      media(
        type: $type
        format: $format
        countryOfOrigin: $country
        isAdult: false
        sort: UPDATED_AT_DESC
      ) { ${MANGA_FORMAT_FIELDS} }
    }
    recommended: Page(page: 1, perPage: 1) @include(if: $recommended) {
      media(
        type: $type
        format: $format
        countryOfOrigin: $country
        isAdult: false
        sort: POPULARITY_DESC
      ) {
        recommendations(sort: RATING_DESC, perPage: 30) {
          nodes { mediaRecommendation { ${MANGA_FORMAT_FIELDS} } }
        }
      }
    }
  }
`;

export const MANGA_FORMAT_DETAIL_QUERY = `
  query ($id: Int) {
    Media(id: $id, type: MANGA) {
      id
      title { romaji english native }
      coverImage { extraLarge large color }
      bannerImage
      description
      status
      format
      chapters
      volumes
      countryOfOrigin
      isAdult
      tags { name }
      source
      genres
      averageScore
      startDate { year month day }
      endDate { year month day }
      siteUrl
      recommendations(sort: RATING_DESC, perPage: 12) {
        nodes {
          mediaRecommendation {
            id
            title { romaji english native }
            coverImage { extraLarge large }
            format
            countryOfOrigin
            isAdult
            tags { name }
          }
        }
      }
    }
  }
`;

function flatTitle(value: any): string {
  return value?.title?.english || value?.title?.romaji || value?.title?.native || "";
}

function flatPoster(value: any): string | undefined {
  return value?.coverImage?.extraLarge || value?.coverImage?.large || undefined;
}

function flatTags(value: any): string[] {
  return (value?.tags ?? [])
    .map((tag: any) => (typeof tag === "string" ? tag : tag?.name))
    .filter((tag: unknown): tag is string => typeof tag === "string" && Boolean(tag));
}

export function normalizeComingSoon(item: any): ComingSoonMedia {
  return {
    id: Number(item?.id),
    title: flatTitle(item),
    poster: flatPoster(item),
    banner: item?.bannerImage ?? undefined,
    type: item?.type ?? "MANGA",
    contentType: item?.type === "ANIME" ? "ANIME" : "MANGA",
    countryOfOrigin: item?.countryOfOrigin ?? null,
    isAdult: item?.isAdult === true,
    tags: flatTags(item),
    status: item?.status ?? null,
    genres: item?.genres ?? [],
    averageScore: item?.averageScore ?? null,
    popularity: item?.popularity ?? null,
    description: item?.description ?? undefined,
    startDate: item?.startDate ?? null,
    updatedAt: Number(item?.updatedAt) || 0,
  } as ComingSoonMedia;
}

export function normalizeMangaFormatItem(item: any): MangaFormatDetail {
  return {
    id: Number(item?.id),
    title: flatTitle(item),
    poster: flatPoster(item),
    banner: item?.bannerImage ?? undefined,
    description: item?.description ?? undefined,
    status: item?.status ?? undefined,
    format: item?.format ?? undefined,
    type: item?.format ?? item?.type ?? "MANGA",
    contentType: "MANGA",
    genres: item?.genres ?? [],
    averageScore: item?.averageScore ?? null,
    countryOfOrigin: item?.countryOfOrigin ?? undefined,
    isAdult: item?.isAdult === true,
    tags: flatTags(item),
    popularity: item?.popularity ?? null,
    updatedAt: Number(item?.updatedAt) || 0,
    startDate: item?.startDate ?? null,
    endDate: item?.endDate ?? null,
    siteUrl: item?.siteUrl ?? undefined,
    chapters: item?.chapters ?? null,
    volumes: item?.volumes ?? null,
  } as MangaFormatDetail;
}

export function normalizeMangaFormatDetail(raw: any): MangaFormatDetail {
  const base = normalizeMangaFormatItem(raw);
  const recommendations: MangaFormatRecommendation[] = (
    raw?.recommendations?.nodes ?? []
  ).flatMap(({ mediaRecommendation }: any) => {
    if (
      !mediaRecommendation?.id ||
      mediaRecommendation.isAdult === true ||
      (mediaRecommendation.format !== "NOVEL" && mediaRecommendation.format !== "MANGA")
    ) {
      return [];
    }
    return [
      {
        id: Number(mediaRecommendation.id),
        title: flatTitle(mediaRecommendation),
        poster: flatPoster(mediaRecommendation),
        format: mediaRecommendation.format,
        countryOfOrigin: mediaRecommendation.countryOfOrigin ?? null,
        isAdult: false,
        tags: flatTags(mediaRecommendation),
      },
    ];
  });
  return { ...base, recommendations };
}
