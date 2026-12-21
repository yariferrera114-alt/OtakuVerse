export interface SeriesTitle {
  romaji?: string | null;
  english?: string | null;
  native?: string | null;
}

export interface SeriesCoverImage {
  large?: string | null;
  extraLarge?: string | null;
  color?: string | null;
}

export interface SeriesDate {
  year?: number | null;
  month?: number | null;
  day?: number | null;
}

export interface SeriesTag {
  name: string;
  rank?: number;
  isMediaSpoiler?: boolean;
}

export interface SeriesStudio {
  id?: number;
  name: string;
  isAnimationStudio?: boolean;
  siteUrl?: string;
}

export interface SeriesStreamingEpisode {
  title: string;
  thumbnail?: string | null;
  url: string;
  site?: string | null;
}

export interface SeriesAiringEpisode {
  airingAt: number;
  timeUntilAiring: number;
  episode: number;
}

export type SeriesEpisodeAudio = "sub" | "dub" | "raw";
export type SeriesEpisodeWatchAudio = "sub" | "dub";

export interface SeriesEpisode {
  id: string;
  audio: SeriesEpisodeAudio;
  number: number;
  title?: string | null;
  image?: string | null;
  airDate?: string | null;
  duration?: number | null;
  description?: string | null;
  filler?: boolean;
  recap?: boolean;
}

export interface SeriesEpisodeProviderData {
  meta?: {
    id?: number | string;
    title?: string;
    source?: string;
    animeId?: string;
    numbering?: string;
    episodeOffset?: number;
  };
  episodes?: Partial<Record<SeriesEpisodeAudio, SeriesEpisode[]>>;
  error?: string;
}

export type SeriesEpisodeProviderName =
  | "mkissa"
  | "reanime"
  | "anikoto"
  | "animegg"
  | "2dhive"
  | "animenosub"
  | "anizone"
  | "aniwaves"
  | "anibd"
  | "senshi"
  | "kaa"
  | "animeonsen"
  | "animelok";

export interface SeriesEpisodeProvider extends SeriesEpisodeProviderData {
  name: SeriesEpisodeProviderName;
}

export interface SeriesEpisodeStream {
  server: string;
  audio: SeriesEpisodeWatchAudio;
  index: number;
  url: string;
  proxiedUrl?: string | null;
  type?: string | null;
  embed?: string | null;
}

export interface SeriesEpisodePlayback {
  anime: string;
  ep: number;
  audio: SeriesEpisodeWatchAudio;
  streams?: SeriesEpisodeStream[];
  error?: string;
}

export interface SeriesEpisodesResponse {
  page: number;
  type: string;
  mappings?: unknown;
  mkissa?: SeriesEpisodeProviderData;
  reanime?: SeriesEpisodeProviderData;
  anikoto?: SeriesEpisodeProviderData;
  animegg?: SeriesEpisodeProviderData;
  "2dhive"?: SeriesEpisodeProviderData;
  animenosub?: SeriesEpisodeProviderData;
  anizone?: SeriesEpisodeProviderData;
  aniwaves?: SeriesEpisodeProviderData;
  anibd?: SeriesEpisodeProviderData;
  senshi?: SeriesEpisodeProviderData;
  kaa?: SeriesEpisodeProviderData;
  animeonsen?: SeriesEpisodeProviderData;
  animelok?: SeriesEpisodeProviderData;
}

export interface Series {
  id: number;
  idMal?: number | null;
  title: SeriesTitle;
  coverImage?: SeriesCoverImage | null;
  bannerImage?: string | null;
  format?: string | null;
  season?: string | null;
  seasonYear?: number | null;
  episodes?: number | null;
  duration?: number | null;
  status?: string | null;
  averageScore?: number | null;
  meanScore?: number | null;
  popularity?: number;
  favourites?: number;
  trending?: number;
  genres?: string[];
  tags?: SeriesTag[];
  source?: string | null;
  countryOfOrigin?: string | null;
  isAdult?: boolean;
  startDate?: SeriesDate | null;
  endDate?: SeriesDate | null;
  studios?: {
    nodes: SeriesStudio[];
  };
  nextAiringEpisode?: SeriesAiringEpisode | null;
  streamingEpisodes?: SeriesStreamingEpisode[];
  description?: string | null;
  updatedAt?: number | null;
}

export interface ComingSoonMedia {
  id: number;
  title: string;
  poster?: string;
  banner?: string;
  type: string;
  contentType: "ANIME" | "MANGA";
  countryOfOrigin?: string | null;
  isAdult?: boolean;
  tags?: string[];
  status?: string | null;
  statusCode?: string | null;
  genres?: string[];
  averageScore?: number | null;
  popularity?: number | null;
  description?: string;
  startDate?: SeriesDate | null;
  updatedAt?: number;
  primaryCategory?:
    | "manga"
    | "manhwa"
    | "manhua"
    | "comics"
    | "lightNovels"
    | "webtoons";
}

export interface MangaFormatDetail {
  id: number;
  title: string;
  titleRomaji?: string;
  titleNative?: string;
  poster?: string;
  banner?: string;
  description?: string;
  status?: string;
  format?: string;
  type?: string;
  contentType?: "ANIME" | "MANGA";
  chapters?: number | null;
  volumes?: number | null;
  genres: string[];
  averageScore?: number | null;
  countryOfOrigin?: string;
  isAdult?: boolean;
  tags?: string[];
  source?: string | null;
  startDate?: SeriesDate | null;
  endDate?: SeriesDate | null;
  siteUrl?: string;
  recommendations?: MangaFormatRecommendation[];
  primaryCategory?: "lightNovels" | "webtoons";
}

export interface MangaFormatRecommendation {
  id: number;
  title: string;
  poster?: string;
  format?: string;
  countryOfOrigin?: string | null;
  isAdult?: boolean;
  tags?: string[];
}

export interface SeriesDetail extends Series {
  description?: string | null;
  hashtag?: string | null;
  synonyms?: string[];
  siteUrl?: string | null;
  trailer?: {
    id?: string | null;
    site?: string | null;
    thumbnail?: string | null;
  } | null;
  externalLinks?: {
    url: string;
    site: string;
    type?: string | null;
  }[];
  relations?: SeriesRelation[];
  recommendations?: SeriesDetailRecommendation[];
}

export interface SeriesDetailRecommendation {
  id: number;
  title: string;
  poster?: string;
  format?: string;
  status?: string;
  episodes?: number | null;
  averageScore?: number | null;
  season?: string | null;
  seasonYear?: number | null;
}

export interface SeriesRelation {
  relationType: string;
  id: number;
  title: string;
  poster?: string;
  format?: string | null;
  status?: string | null;
  episodes?: number | null;
  type?: string | null;
  season?: string | null;
  seasonYear?: number | null;
}

export interface SeriesPage {
  page: number;
  perPage: number;
  total: number;
  hasNextPage: boolean;
  results: Series[];
}

export interface SeriesRecommendation {
  rating: number;
  mediaRecommendation: Series;
}

export interface SeriesRecommendationsPage {
  page: number;
  perPage: number;
  total: number;
  hasNextPage: boolean;
  recommendations: SeriesRecommendation[];
}
