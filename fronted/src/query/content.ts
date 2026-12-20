import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import {
  getLatestMangas,
  getMangaCatalogPage,
  getMangaTags,
  getPopularMangas,
  getRecommendedMangas,
  searchMangas,
  type MangaCatalogPage,
  type MangaCategory,
} from "../api/manga.api";
import {
  getComingSoonMedia,
  getPopularMangaFormat,
  type MangaFormatSection,
} from "../api/series.api";
import type { ComingSoonMedia } from "../interfaces/Series.interface";
import type { Manga, MangaGenre } from "../interfaces/manga.interface";

type ContentError = {
  popular?: string;
  recommended?: string;
  latest?: string;
  tags?: string;
};

export type UnifiedMangaOverview = {
  popular: Manga[];
  recommended: Manga[];
  latest: Manga[];
  tags: MangaGenre[];
  combined: Manga[];
  errors: ContentError;
};

const EMPTY_OVERVIEW: UnifiedMangaOverview = {
  popular: [],
  recommended: [],
  latest: [],
  tags: [],
  combined: [],
  errors: {},
};

function describeError(cause: unknown) {
  return cause instanceof Error ? cause.message : String(cause);
}

export function useUnifiedMangaOverview(category: MangaCategory) {
  const load = useCallback(async (): Promise<UnifiedMangaOverview> => {
    const [popular, recommended, latest, tags] = await Promise.allSettled([
      getPopularMangas(category, 12),
      getRecommendedMangas(category, 12),
      getLatestMangas(1, 30, category),
      getMangaTags(),
    ]);
    const errors: ContentError = {};
    if (popular.status === "rejected") {
      errors.popular = describeError(popular.reason);
    }
    if (recommended.status === "rejected") {
      errors.recommended = describeError(recommended.reason);
    }
    if (latest.status === "rejected") {
      errors.latest = describeError(latest.reason);
    }
    if (tags.status === "rejected") {
      errors.tags = describeError(tags.reason);
    }

    const popularItems = popular.status === "fulfilled" ? popular.value : [];
    const recommendedItems =
      recommended.status === "fulfilled" ? recommended.value : [];
    const latestItems = latest.status === "fulfilled" ? latest.value : [];
    const tagItems = tags.status === "fulfilled" ? tags.value : [];
    const combined = [
      ...new Map(
        [...popularItems, ...recommendedItems, ...latestItems].map((manga) => [
          manga._id,
          manga,
        ]),
      ).values(),
    ];

    return {
      popular: popularItems,
      recommended: recommendedItems,
      latest: latestItems,
      tags: tagItems,
      combined,
      errors,
    };
  }, [category]);

  const query = useQuery({
    queryKey: ["manga-overview", category],
    queryFn: load,
  });
  const data = useMemo(
    () => query.data ?? EMPTY_OVERVIEW,
    [query.data],
  );

  return { ...query, data };
}

type CatalogResult =
  | { kind: "catalog"; page: MangaCatalogPage }
  | { kind: "search"; mangas: Manga[] };

export function useMangaCatalogQuery({
  category,
  page,
  limit,
  tagIds,
  search,
  enabled = true,
}: {
  category: MangaCategory;
  page: number;
  limit: number;
  tagIds: string[];
  search: string;
  enabled?: boolean;
}) {
  const load = useCallback(async (): Promise<CatalogResult> => {
    const query = search.trim();
    if (query) {
      return {
        kind: "search",
        mangas: await searchMangas(query, 1, limit, false, category),
      };
    }
    return {
      kind: "catalog",
      page: await getMangaCatalogPage(category, page, limit, tagIds),
    };
  }, [category, limit, page, search, tagIds]);

  return useQuery({
    queryKey: [
      "manga-catalog",
      category,
      page,
      limit,
      tagIds,
      search.trim(),
    ],
    queryFn: load,
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useComingSoonMediaQuery() {
  const load = useCallback(() => getComingSoonMedia(), []);
  return useQuery({
    queryKey: ["coming-soon"],
    queryFn: load,
    staleTime: 10 * 60 * 1000,
  });
}

export type MangaFormatCatalogData = Record<
  MangaFormatSection,
  ComingSoonMedia[]
>;

export function useMangaFormatCatalogQuery(
  category: "lightNovels" | "webtoons",
) {
  const load = useCallback(async () => {
    const sectionNames: MangaFormatSection[] =
      category === "webtoons"
        ? ["popular", "recent"]
        : ["popular", "recommended", "recent"];
    const results = await Promise.allSettled(
      sectionNames.map((section) =>
        getPopularMangaFormat(category, section),
      ),
    );
    const sections: MangaFormatCatalogData = {
      popular: [],
      recommended: [],
      recent: [],
    };
    const errors: string[] = [];
    results.forEach((result, index) => {
      const section = sectionNames[index];
      if (result.status === "fulfilled") {
        sections[section] = result.value;
      } else {
        errors.push(describeError(result.reason));
      }
    });
    return { sections, errors };
  }, [category]);

  const query = useQuery({
    queryKey: ["manga-format-catalog", category],
    queryFn: load,
  });
  const data = useMemo(
    () =>
      query.data ?? {
        sections: {
          popular: [],
          recommended: [],
          recent: [],
        } as MangaFormatCatalogData,
        errors: [],
      },
    [query.data],
  );

  return { ...query, data };
}
