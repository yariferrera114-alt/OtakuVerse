import {
  descriptionOf,
  fetchAniZip,
  formatAiringInfo,
  formatSeason,
  formatStatus,
  getSeason,
  presentMedia,
  queryAniList,
} from "../lib/helpers";
import { HOME_QUERY } from "../lib/queries";

const SPOTLIGHT_SIZE = 10;

const listItems = (page: any, limit = 30) => {
  const seen = new Set<number>();
  return (page?.media ?? [])
    .filter((media: any) => {
      if (!media?.id || media.format === "MOVIE" || seen.has(media.id)) return false;
      seen.add(media.id);
      return true;
    })
    .slice(0, limit)
    .map((media: any) => ({
    id: media.id,
    ...presentMedia(media),
    type: media.format || "TV",
    contentType: media.type || "ANIME",
    countryOfOrigin: media.countryOfOrigin,
    isAdult: media.isAdult === true,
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
    }));
};

const recommendationItems = (page: any, category: string) =>
  listItems({
    media: (page?.media?.[0]?.recommendations?.nodes ?? [])
      .map((node: any) => node.mediaRecommendation)
      .filter(
        (media: any) =>
          media &&
          media.format === category &&
          (category !== "MANGA" ||
            (media.countryOfOrigin === "KR" &&
              (media.tags ?? []).some((tag: any) =>
                /webtoon|web comic/i.test(tag.name ?? ""),
              ))),
      ),
  }, 12);

export async function scrapeMangaFormatCatalog(format: "novels" | "webtoons") {
  const mediaFilters =
    format === "novels"
      ? "type: MANGA, format: NOVEL, isAdult: false"
      : "type: MANGA, format: MANGA, countryOfOrigin: KR, isAdult: false";
  const recommendationQuery =
    format === "novels"
      ? `
      recommended: Page(page: 1, perPage: 1) {
        media(${mediaFilters}, sort: POPULARITY_DESC) {
          recommendations(sort: RATING_DESC, perPage: 12) {
            nodes { mediaRecommendation { ...listFields } }
          }
        }
      }
    `
      : "";
  const query = `
    query {
      popular: Page(page: 1, perPage: 12) {
        media(${mediaFilters}, sort: POPULARITY_DESC) { ...listFields }
      }
      recent: Page(page: 1, perPage: 30) {
        media(${mediaFilters}, sort: UPDATED_AT_DESC) { ...listFields }
      }
      ${recommendationQuery}
    }

    fragment listFields on Media {
      id
      title { romaji english }
      coverImage { extraLarge }
      bannerImage
      format
      episodes
      status
      type
      countryOfOrigin
      isAdult
      tags { name }
      genres
      averageScore
      popularity
      updatedAt
      startDate { year month day }
    }
  `;
  const data = await queryAniList(query, {});
  return {
    popular: listItems(data.popular, 12).filter(
      (item: any) =>
        format === "novels" ||
        item.tags?.some((tag: string) => /webtoon|web comic/i.test(tag)),
    ),
    recommended:
      format === "novels" ? recommendationItems(data.recommended, "NOVEL") : [],
    recent: listItems(data.recent, 30).filter(
      (item: any) =>
        format === "novels" ||
        item.tags?.some((tag: string) => /webtoon|web comic/i.test(tag)),
    ),
  };
}

export async function scrapeHome() {
  const data = await queryAniList(HOME_QUERY, {
    season: getSeason(),
    seasonYear: new Date().getFullYear(),
  });

  const candidates: any[] = data.spotlight?.media ?? [];
  const featured = [
    ...candidates.filter((media) => media.bannerImage),
    ...candidates.filter((media) => !media.bannerImage),
  ].slice(0, SPOTLIGHT_SIZE);
  const aniZip = await Promise.all(featured.map((media) => fetchAniZip(media.id)));
  const spotlight = featured.map((media, index) => {
    const { timeLeft, episodeCount } = formatAiringInfo(media);
    return {
      id: media.id,
      ...presentMedia(media, aniZip[index]),
      description: descriptionOf(media),
      season: formatSeason(media),
      episode: episodeCount,
      timeLeft,
      status: formatStatus(media.status),
      type: media.format || "TV",
    };
  });

  return {
    spotlight,
    "recently-added": listItems(data.trending, 30),
    "popular-anime": listItems(data.popular, 30),
    "popular-novels": listItems(data.popularNovels, 12),
    "popular-webtoons": listItems(data.popularWebtoons, 12),
    "recommended-novels": recommendationItems(
      data.novelRecommendations,
      "NOVEL",
    ),
    "recommended-webtoons": recommendationItems(
      data.webtoonRecommendations,
      "MANGA",
    ),
    "recent-novels": listItems(data.recentNovels),
    "recent-webtoons": listItems(data.recentWebtoons),
    "seasonal-anime": listItems(data.seasonal, 30),
    "anime-of-all-time": listItems(data.allTime, 30),
    "coming-soon": [
      ...listItems(data.comingSoon),
      ...listItems(data.comingSoonManga),
    ],
  };
}
