import {
  descriptionOf,
  formatStatus,
  presentMedia,
  queryAniList,
} from "../lib/helpers";
import { BROWSE_QUERY } from "../lib/queries";

export interface BrowseAnimeInput {
  page: number;
  perPage: number;
  sort?: string;
  season?: string;
  seasonYear?: number;
  genres?: string[];
  tags?: string[];
  excludeGenres?: string[];
}

const SORTS = new Set([
  "POPULARITY_DESC",
  "TRENDING_DESC",
  "UPDATED_AT_DESC",
  "SCORE_DESC",
]);

export async function scrapeBrowse(input: BrowseAnimeInput) {
  const page = Math.min(Math.max(Number(input.page) || 1, 1), 500);
  const perPage = Math.min(Math.max(Number(input.perPage) || 30, 1), 50);
  const sort = SORTS.has(input.sort ?? "")
    ? (input.sort as string)
    : "POPULARITY_DESC";
  const season = ["WINTER", "SPRING", "SUMMER", "FALL"].includes(
    input.season ?? "",
  )
    ? (input.season as string)
    : undefined;

  const data = await queryAniList(BROWSE_QUERY, {
    page,
    perPage,
    sort: [sort],
    season,
    seasonYear: season ? input.seasonYear ?? new Date().getFullYear() : undefined,
    genres: input.genres?.length ? input.genres : undefined,
    tags: input.tags?.length ? input.tags : undefined,
    excludeGenres: input.excludeGenres?.length ? input.excludeGenres : undefined,
  });

  const pageInfo = data?.Page?.pageInfo ?? {};
  const results = (data?.Page?.media ?? [])
    .filter((media: any) => media?.id && media.format !== "MOVIE" && !media.isAdult)
    .map((media: any) => ({
      id: media.id,
      ...presentMedia(media),
      type: media.format || "TV",
      contentType: "ANIME",
      countryOfOrigin: media.countryOfOrigin,
      isAdult: false,
      tags: (media.tags ?? []).map((tag: any) => tag.name).filter(Boolean),
      episodes: media.episodes,
      status: formatStatus(media.status),
      statusCode: media.status ?? null,
      genres: media.genres ?? [],
      averageScore: media.averageScore ?? null,
      popularity: media.popularity ?? null,
      updatedAt: media.updatedAt,
      description: descriptionOf(media),
      startDate: media.startDate,
      nextAiringEpisode: media.nextAiringEpisode ?? null,
    }));

  return {
    page: pageInfo.currentPage ?? page,
    perPage: pageInfo.perPage ?? perPage,
    total: pageInfo.total ?? results.length,
    hasNextPage: pageInfo.hasNextPage ?? false,
    results,
  };
}
