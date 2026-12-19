import { create } from "zustand";
import type { MangaCategory } from "../api/manga.api";
import {
    getAdultMangas,
    getBrowseMangas,
    getChapterRead,
    getMangaProviderChapterRead,
    getMangaDetails,
    searchMangas
} from "../api/manga.api";
import type {
    Manga,
    MangaChapter,
    MangaChapterRead,
    MangaDetail,
    MangaProviderChapterSource,
} from "../interfaces/manga.interface";

interface MangaStoreState {
  mangaList: Manga[];
  recomendations: Manga[];
  recommendationsLoading: boolean;
  recommendationsError: string | null;
  mangaChapterList: MangaChapter[];
  selectedChapter: MangaChapterRead | null;
  selectedManga: MangaDetail | null;
  loading: boolean;
  error: string | null;

  
  mangaPaginados: (query: string, page?: number, pageSize?: number, tipo?: MangaCategory) => Promise<void>;
  mangaDetails: (
    slug: string,
    language?: string,
    page?: number,
    allowFallback?: boolean,
  ) => Promise<void>;
  homeMangas: (limit?: number, tipo?: MangaCategory) => Promise<void>;
  loadChapter: (
    chapterId: string,
    source?: MangaProviderChapterSource,
  ) => Promise<void>;
  mangaRecomendaciones: (slug: string, language?: string, tipo?: MangaCategory | "adult") => Promise<void>;
}

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export const useMangaStore = create<MangaStoreState>((set) => ({
  loading: false,
  error: null,
  recomendations: [],
  recommendationsLoading: false,
  recommendationsError: null,
  mangaList: [],
  mangaChapterList: [],
  selectedChapter: null,
  selectedManga: null,

  

  mangaPaginados: async (query, page = 1, pageSize = 24, tipo = "manga") => {
    set({ loading: true, error: null });
    try {
      const mangas = query.trim()
        ? await searchMangas(query, page, pageSize)
        : await getBrowseMangas(tipo, page, pageSize);
      set({ mangaList: mangas });
    } catch (error) {
      set({ error: getErrorMessage(error, "Error al buscar mangas") });
    } finally {
      set({ loading: false });
    }
  },

  homeMangas: async (limit = 24, tipo = "manga") => {
    set({ loading: true, error: null });
    try {
      const mangas = (await getBrowseMangas(tipo, 1, limit)).filter(
        (manga) => manga.is18plus === false,
      );
      set({ mangaList: mangas });
    } catch (error) {
      set({ error: getErrorMessage(error, "Error al cargar los mangas") });
    } finally {
      set({ loading: false });
    }
  },

  mangaDetails: async (slug, language = "en", page = 1, allowFallback = true) => {
    set({
      loading: true,
      error: null,
      selectedManga: null,
      mangaChapterList: [],
      selectedChapter: null,
    });
    try {
      const manga = await getMangaDetails(
        slug,
        language,
        page,
        30,
        allowFallback,
      );
      set({
        selectedManga: manga,
        mangaChapterList: manga.chapters.all_chapters,
      });
    } catch (error) {
      set({ error: getErrorMessage(error, "Error al cargar los detalles del manga") });
    } finally {
      set({ loading: false });
    }
  },

  loadChapter: async (chapterId, source) => {
    set({ loading: true, error: null, selectedChapter: null });
    try {
      const chapter = source
        ? await getMangaProviderChapterRead(source)
        : await getChapterRead(chapterId);
      set({ selectedChapter: chapter });
    } catch (error) {
      set({ error: getErrorMessage(error, "Error al cargar el capítulo") });
    } finally {
      set({ loading: false });
    }
  },

  mangaRecomendaciones: async (slug, language = "en", tipo = "manga") => {
    set({
      recomendations: [],
      recommendationsLoading: true,
      recommendationsError: null,
    });
    try {
      const currentManga = await getMangaDetails(
        slug,
        language,
        1,
        30,
        tipo !== "adult",
      );
      const candidates =
        tipo === "adult"
          ? await getAdultMangas(
              "popular",
              currentManga.originalLanguage === "ko" ||
                currentManga.originalLanguage === "kr"
                ? "manhwa"
                : currentManga.originalLanguage === "zh" ||
                    currentManga.originalLanguage === "cn"
                  ? "manhua"
                  : currentManga.originalLanguage === "en"
                    ? "comics"
                    : "manga",
              100,
            )
          : await getBrowseMangas(tipo, 1, 100);
      const filteredCandidates = candidates.filter(
        (manga) =>
          manga._id !== currentManga._id &&
          (tipo === "adult"
            ? manga.is18plus === true
            : manga.is18plus !== true),
      );
      const genreKeys = (manga: Manga) =>
        [...(manga.genres ?? []), ...(manga.tags ?? [])]
          .map((genre) => genre.id_tags ?? genre.name ?? genre.tag)
          .filter((genre): genre is string => Boolean(genre))
          .map((genre) => genre.toLocaleLowerCase());
      const currentGenres = new Set(genreKeys(currentManga));
      const similarMangas = filteredCandidates
        .map((manga) => ({
          manga,
          score: genreKeys(manga).filter((genre) => currentGenres.has(genre)).length,
        }))
        .filter(({ score }) => score > 0)
        .sort((left, right) => right.score - left.score)
        .map(({ manga }) => manga);

      set({
        recomendations: (similarMangas.length > 0
          ? similarMangas
          : filteredCandidates
        ).slice(0, 12),
      });
    } catch (error) {
      set({
        recommendationsError: getErrorMessage(
          error,
          "Error al cargar recomendaciones",
        ),
      });
    } finally {
      set({ recommendationsLoading: false });
    }
}

}));
