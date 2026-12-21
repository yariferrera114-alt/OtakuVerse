import { create } from "zustand";
import {
  getChapters as fetchSeriesChapters,
  getRecentSeries,
  getSeriesDetails,
  getSeriesRecommendations,
} from "../api/series.api";
import type {
  Series,
  SeriesDetail,
  SeriesEpisodeProvider,
  SeriesRecommendation,
} from "../interfaces/Series.interface";

let listRequestId = 0;
let detailsRequestId = 0;
let recommendationsRequestId = 0;
let episodeRequestId = 0;

interface SeriesStoreState {
  seriesList: Series[];
  selectedSeries: SeriesDetail | null;
  episodeProviders: SeriesEpisodeProvider[];
  recommendations: SeriesRecommendation[];
  page: number;
  perPage: number;
  total: number;
  hasNextPage: boolean;
  loading: boolean;
  episodesLoading: boolean;
  error: string | null;
  episodesError: string | null;
  getRecentSeries: (page?: number, perPage?: number) => Promise<void>;
  getSeriesDetails: (id: number | string) => Promise<void>;
  getRecommendations: (
    id: number | string,
    page?: number,
    perPage?: number,
  ) => Promise<void>;
  getChapters: (id: number | string) => Promise<void>;
}

export const useSeriesStore = create<SeriesStoreState>((set) => ({
  seriesList: [],
  selectedSeries: null,
  episodeProviders: [],
  recommendations: [],
  page: 1,
  perPage: 30,
  total: 0,
  hasNextPage: false,
  loading: false,
  episodesLoading: false,
  error: null,
  episodesError: null,

  getRecentSeries: async (page = 1, perPage = 30) => {
    const requestId = ++listRequestId;
    set({ loading: true, error: null });
    try {
      const result = await getRecentSeries(page, perPage);
      if (requestId !== listRequestId) return;
      set({
        seriesList: result.results,
        page: result.page,
        perPage: result.perPage,
        total: result.total,
        hasNextPage: result.hasNextPage,
        loading: false,
      });
    } catch (error) {
      if (requestId !== listRequestId) return;
      set({
        error: error instanceof Error ? error.message : "Error desconocido",
        loading: false,
      });
    }
  },

  getSeriesDetails: async (id) => {
    const requestId = ++detailsRequestId;
    set({
      loading: true,
      error: null,
      selectedSeries: null,
      recommendations: [],
    });
    try {
      const series = await getSeriesDetails(id);
      if (requestId !== detailsRequestId) return;
      set({ selectedSeries: series, loading: false });
    } catch (error) {
      if (requestId !== detailsRequestId) return;
      set({
        error: error instanceof Error ? error.message : "Error desconocido",
        loading: false,
      });
    }
  },

  getRecommendations: async (id, page = 1, perPage = 10) => {
    const requestId = ++recommendationsRequestId;
    set({ loading: true, error: null });
    try {
      const result = await getSeriesRecommendations(id, page, perPage);
      if (requestId !== recommendationsRequestId) return;
      set({ recommendations: result.recommendations, loading: false });
    } catch (error) {
      if (requestId !== recommendationsRequestId) return;
      set({
        error: error instanceof Error ? error.message : "Error desconocido",
        loading: false,
      });
    }
  },


  getChapters: async (id) => {
    const requestId = ++episodeRequestId;
    set({
      episodeProviders: [],
      episodesLoading: true,
      episodesError: null,
    });
    try {
      const providers = await fetchSeriesChapters(id);
      if (requestId !== episodeRequestId) return;
      set({ episodeProviders: providers, episodesLoading: false });
    } catch (error) {
      if (requestId !== episodeRequestId) return;
      set({
        episodesError:
          error instanceof Error ? error.message : "Error desconocido",
        episodesLoading: false,
      });
    }
  },
}));
