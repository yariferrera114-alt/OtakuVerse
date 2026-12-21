export type MangaPrimaryCategory =
  | "manga"
  | "manhwa"
  | "manhua"
  | "comics"
  | "webtoons"
  | "lightNovels"
  | "adult";

export interface Manga {
  _id: string;
  slug?: string;
  title: string;
  thumbnail?: string;
  description?: string;
  status?: string;
  updated_at?: string;
  stars?: number;
  views?: number;
  bookmark?: number;
  stats_count?: {
    views?: number;
    bookmarks?: number;
  };
  originalLanguage?: string;
  primaryCategory?: MangaPrimaryCategory;
  originalCategory?: string;
  origin?: string;
  format?: string;
  provider?: string;
  providerId?: string;
  ageRating?: string;
  contentRating?: string;
  title_alter?: string[];
  authors?: {
    authors: string;
    id_authors: string;
  }[];
  year?: string;
  genres?: MangaGenre[];
  tags?: MangaGenre[];
  is18plus?: boolean;
}

export interface MangaGenre {
  id_tags?: string;
  name?: string;
  tag?: string;
  group?: string;
}

export interface MangaChapter {
  number?: number | string;
  title?: string;
  translations: MangaTranslation[];
}

export type MangaChapterProviderName =
  | "mangadex"
  | "allmanga"
  | "atsu"
  | "mangapill"
  | "flamecomics";

export interface MangaProviderChapterSource {
  provider: MangaChapterProviderName;
  mangaId: string;
  chapterId: string;
  number?: number;
  token?: string;
  language?: string;
  date?: string;
}

export interface MangaProviderChapter {
  number?: number;
  title: string;
  sources: MangaProviderChapterSource[];
}

export interface MangaTranslation {
  id_chapter: string;
  name?: string;
  language?: string;
  volume?: string | number;
  date?: string;
  provider?: MangaChapterProviderName;
  mangaId?: string;
  token?: string;
  views?: number;
  group?: {
    id_group?: string;
    name?: string;
  };
}




export interface MangaDetail extends Manga {
  chapters: {
    total_chapters: number;
    page?: number;
    per_page?: number;
    total_pages?: number;
    all_chapters: MangaChapter[];
  };
}

export interface MangaChapterRead {
  title_id: string;
  chapter_id: string;
  chapter_number?: string;
  chapter_volume?: string;
  chapter_language?: string;
  images: string[];
}
