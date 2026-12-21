import { create } from "zustand";
import type { MangaCategory } from "../api/manga.api";
import { isAdultManga } from "../api/manga-category";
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

let listRequestId = 0;
let detailsRequestId = 0;
let chapterRequestId = 0;
let recommendationsRequestId = 0;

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
    adultOnly?: boolean,
  ) => Promise<void>;
  homeMangas: (limit?: number, tipo?: MangaCategory) => Promise<void>;
  loadChapter: (
    chapterId: string,
    source?: MangaProviderChapterSource,
    fallbackTitle?: string,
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
    const requestId = ++listRequestId;
    set({ loading: true, error: null });
    try {
      const mangas = query.trim()
        ? await searchMangas(query, page, pageSize, tipo)
        : await getBrowseMangas(tipo, page, pageSize);
      if (requestId !== listRequestId) return;
      set({ mangaList: mangas });
    } catch (error) {
      if (requestId !== listRequestId) return;
      set({ error: getErrorMessage(error, "Error al buscar mangas") });
    } finally {
      if (requestId === listRequestId) set({ loading: false });
    }
  },

  homeMangas: async (limit = 24, tipo = "manga") => {
    const requestId = ++listRequestId;
    set({ loading: true, error: null });
    try {
      const mangas = (await getBrowseMangas(tipo, 1, limit)).filter(
        (manga) => manga.is18plus === false,
      );
      if (requestId !== listRequestId) return;
      set({ mangaList: mangas });
    } catch (error) {
      if (requestId !== listRequestId) return;
      set({ error: getErrorMessage(error, "Error al cargar los mangas") });
    } finally {
      if (requestId === listRequestId) set({ loading: false });
    }
  },

  mangaDetails: async (slug, language = "en", page = 1, adultOnly = false) => {
    const requestId = ++detailsRequestId;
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
        adultOnly,
      );
      if (requestId !== detailsRequestId) return;
      set({
        selectedManga: manga,
        mangaChapterList: manga.chapters.all_chapters,
      });
    } catch (error) {
      if (requestId !== detailsRequestId) return;
      set({ error: getErrorMessage(error, "Error al cargar los detalles del manga") });
    } finally {
      if (requestId === detailsRequestId) set({ loading: false });
    }
  },

  loadChapter: async (chapterId, source, fallbackTitle) => {
    const requestId = ++chapterRequestId;
    set({ loading: true, error: null, selectedChapter: null });
    try {
      const chapter = source
        ? await getMangaProviderChapterRead(source)
        : await getChapterRead(chapterId);
      if (requestId !== chapterRequestId) return;
      set({ selectedChapter: chapter });
    } catch (error) {
      if (requestId !== chapterRequestId) return;
      set({ error: getErrorMessage(error, "Error al cargar el capítulo") });
    } finally {
      if (requestId === chapterRequestId) set({ loading: false });
    }
  },

  mangaRecomendaciones: async (slug, language = "en", tipo = "manga") => {
    const requestId = ++recommendationsRequestId;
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
        tipo === "adult",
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
            ? isAdultManga(manga)
            : !isAdultManga(manga)),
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

      if (requestId !== recommendationsRequestId) return;
      set({
        recomendations: (similarMangas.length > 0
          ? similarMangas
          : filteredCandidates
        ).slice(0, 12),
      });
    } catch (error) {
      if (requestId !== recommendationsRequestId) return;
      set({
        recommendationsError: getErrorMessage(
          error,
          "Error al cargar recomendaciones",
        ),
      });
    } finally {
      if (requestId === recommendationsRequestId) {
        set({ recommendationsLoading: false });
      }
    }
}

}));
