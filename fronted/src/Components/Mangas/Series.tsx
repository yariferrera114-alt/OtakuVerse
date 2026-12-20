import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  getFilteredSeries,
  getPopularSeries,
  getRecentSeries,
  getSeriesRecommendations,
} from "../../api/series.api";
import type {
  Series as SeriesItem,
  SeriesEpisodeAudio,
  SeriesRecommendation,
} from "../../interfaces/Series.interface";
import Carousel from "../Commun/Carousel";
import ComingSoonSection from "../Commun/ComingSoonSection";
import { MediaGridSkeleton } from "../Commun/LoadingSkeleton";
import MediaCard from "../Commun/MediaCard";
import { RecentSeriesPublications } from "../Commun/RecentPublications";
import Seo from "../Commun/Seo";
import ViewAllButton from "../Commun/ViewAllButton";

const pageSize = 24;
const popularSize = 30;
const FEATURED_SIZE = 12;
const RECENT_SIZE = 12;
type AnimeSeason = "WINTER" | "SPRING" | "SUMMER" | "FALL";
type AnimeLanding = "action" | "romance" | "season";
const knownGenres = [
  "Action",
  "Adventure",
  "Comedy",
  "Drama",
  "Fantasy",
  "Horror",
  "Mystery",
  "Psychological",
  "Romance",
  "Sci-Fi",
  "Slice of Life",
  "Sports",
  "Supernatural",
  "Thriller",
];
const knownTags = ["Martial Arts", "Reincarnation"];

interface SeriesFilterOption {
  kind: "genre" | "tag";
  value: string;
}

function getCurrentAnimeSeason(date = new Date()) {
  const seasons: AnimeSeason[] = ["WINTER", "SPRING", "SUMMER", "FALL"];
  return {
    season: seasons[Math.floor(date.getMonth() / 3)],
    year: date.getFullYear(),
  };
}

function getSeriesTitle(series: SeriesItem, language: string): string {
  const { title } = series;

  if (language.startsWith("ja")) {
    return title.native ?? title.romaji ?? title.english ?? `Series ${series.id}`;
  }

  if (language.startsWith("en")) {
    return title.english ?? title.romaji ?? title.native ?? `Series ${series.id}`;
  }

  return title.romaji ?? title.english ?? title.native ?? `Series ${series.id}`;
}

function getPageNumbers(currentPage: number, totalPages: number) {
  const count = Math.min(5, totalPages);
  const start = Math.min(
    Math.max(1, currentPage - 2),
    Math.max(1, totalPages - count + 1),
  );
  return Array.from({ length: count }, (_, index) => start + index);
}

function makeFilterOptions(series: SeriesItem[]): SeriesFilterOption[] {
  const genres = new Set([
    ...knownGenres,
    ...series.flatMap((item) => item.genres ?? []),
  ]);
  const tags = new Set([
    ...knownTags,
    ...series.flatMap((item) =>
      (item.tags ?? [])
        .filter((tag) => !tag.isMediaSpoiler)
        .map((tag) => tag.name),
    ),
  ]);

  return [
    ...[...genres].sort().map((value) => ({ kind: "genre" as const, value })),
    ...[...tags].sort().map((value) => ({ kind: "tag" as const, value })),
  ];
}

const DEFAULT_FILTER_OPTIONS = makeFilterOptions([]);

function resolveFilterOption(
  selected: string,
  options: SeriesFilterOption[],
): SeriesFilterOption | undefined {
  const existing = options.find(
    (option) => `${option.kind}:${option.value}` === selected,
  );
  if (existing) return existing;

  const separator = selected.indexOf(":");
  if (separator < 0) return undefined;
  const kind = selected.slice(0, separator);
  const value = selected.slice(separator + 1);
  if ((kind === "genre" || kind === "tag") && value) {
    return { kind, value };
  }
  return undefined;
}

function getFilterLabel(option: SeriesFilterOption) {
  return option.value;
}

function getRecommendationSeries(item: SeriesRecommendation) {
  return item.mediaRecommendation;
}

function sortRecentSeries(series: SeriesItem[]) {
  const unique = [...new Map(series.map((item) => [item.id, item])).values()];
  const timestamp = (item: SeriesItem) => {
    if (item.updatedAt) return item.updatedAt * 1000;
    const date = item.startDate;
    return date?.year
      ? Date.UTC(date.year, (date.month ?? 1) - 1, date.day ?? 1)
      : Number.NaN;
  };
  return unique.sort((first, second) => {
    const firstDate = timestamp(first);
    const secondDate = timestamp(second);
    if (Number.isNaN(firstDate)) return Number.isNaN(secondDate) ? 0 : 1;
    if (Number.isNaN(secondDate)) return -1;
    return secondDate - firstDate;
  });
}

function Series({ landing }: { landing?: AnimeLanding }) {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? "en";
  const currentSeason = useMemo(() => getCurrentAnimeSeason(), []);
  const seasonLabel = t(`animeSeason.${currentSeason.season.toLowerCase()}`);
  const landingInterpolation = {
    season: seasonLabel,
    year: currentSeason.year,
  };
  const recommendationsSectionRef = useRef<HTMLElement>(null);
  const [recommendationsVisible, setRecommendationsVisible] = useState(false);
  const [showCatalog, setShowCatalog] = useState(Boolean(landing));
  const [selectedAudio, setSelectedAudio] = useState<SeriesEpisodeAudio | "">("");
  const [availableAudioById, setAvailableAudioById] = useState<
    Record<number, SeriesEpisodeAudio[]>
  >({});
  const [selectedFilters, setSelectedFilters] = useState<string[]>(() => {
    if (landing === "action") return ["genre:Action"];
    if (landing === "romance") return ["genre:Romance"];
    return [];
  });
  const [page, setPage] = useState(1);
  const loadOverview = useCallback(async () => {
    const [recent, popular] = await Promise.allSettled([
      getRecentSeries(1, RECENT_SIZE),
      getPopularSeries(1, popularSize),
    ]);
    return {
      recentPage: recent.status === "fulfilled" ? recent.value : null,
      popularPage: popular.status === "fulfilled" ? popular.value : null,
      recentError:
        recent.status === "rejected"
          ? recent.reason instanceof Error
            ? recent.reason.message
            : String(recent.reason)
          : null,
      popularError:
        popular.status === "rejected"
          ? popular.reason instanceof Error
            ? popular.reason.message
            : String(popular.reason)
          : null,
    };
  }, []);
  const overviewQuery = useQuery({
    queryKey: ["anime-overview"],
    queryFn: loadOverview,
    enabled: !landing,
  });
  const popularSeries = useMemo(
    () =>
      overviewQuery.data?.popularPage?.results.slice(0, FEATURED_SIZE) ?? [],
    [overviewQuery.data?.popularPage],
  );
  const filterOptions = useMemo(
    () =>
      popularSeries.length > 0
        ? makeFilterOptions(popularSeries)
        : DEFAULT_FILTER_OPTIONS,
    [popularSeries],
  );
  const popularLoading = !landing && overviewQuery.isPending;
  const popularError = overviewQuery.data?.popularError ?? null;
  const seedId = popularSeries[0]?.id;
  const fallbackRecommendations = useMemo(
    () =>
      popularSeries
        .filter((series) => series.id !== seedId)
        .slice(0, FEATURED_SIZE)
        .map((series) => ({
          rating: 0,
          mediaRecommendation: series,
        })),
    [popularSeries, seedId],
  );
  const loadRecommendations = useCallback(async () => {
    if (seedId === undefined) return [];
    const result = await getSeriesRecommendations(
      seedId,
      1,
      FEATURED_SIZE,
    );
    const recommendations = result.recommendations.filter(
      (recommendation) =>
        recommendation.mediaRecommendation.isAdult !== true,
    );
    return recommendations.length > 0
      ? recommendations
      : fallbackRecommendations;
  }, [fallbackRecommendations, seedId]);
  const recommendationsQuery = useQuery({
    queryKey: ["anime-recommendations", seedId],
    queryFn: loadRecommendations,
    enabled:
      recommendationsVisible &&
      seedId !== undefined &&
      popularSeries.length > 0,
  });
  const recommendedSeries = recommendationsQuery.data ?? [];
  const recommendationsError =
    recommendationsQuery.error instanceof Error
      ? recommendationsQuery.error.message
      : recommendationsQuery.error
        ? t("unknownError")
        : null;
  const recommendationsLoading =
    popularLoading ||
    (seedId !== undefined && recommendationsQuery.isPending);
  const recentSeries = useMemo(
    () =>
      sortRecentSeries(
        overviewQuery.data?.recentPage?.results ??
          overviewQuery.data?.popularPage?.results ??
          [],
      ).slice(0, RECENT_SIZE),
    [overviewQuery.data],
  );
  const recentLoading = !landing && overviewQuery.isPending;
  const recentError =
    overviewQuery.data?.recentError && recentSeries.length > 0
      ? t("catalogFallbackNotice", {
          detail: overviewQuery.data.recentError,
        })
      : overviewQuery.data?.recentError ?? null;
  const selectedFiltersKey = selectedFilters.join(",");
  const seasonFilterKey =
    landing === "season"
      ? `${currentSeason.season}:${currentSeason.year}`
      : "";
  const catalogKey = showCatalog
    ? `${page}:${selectedFiltersKey}:${seasonFilterKey}`
    : null;
  const loadCatalog = useCallback(async () => {
    const options = selectedFiltersKey
      .split(",")
      .filter(Boolean)
      .map((selected) => resolveFilterOption(selected, filterOptions))
      .filter(
        (option): option is SeriesFilterOption => option !== undefined,
      );
    return getFilteredSeries(page, pageSize, {
      genres: options
        .filter((option) => option.kind === "genre")
        .map((option) => option.value),
      tags: options
        .filter((option) => option.kind === "tag")
        .map((option) => option.value),
      ...(landing === "season"
        ? { season: currentSeason.season, year: currentSeason.year }
        : {}),
    });
  }, [
    currentSeason,
    filterOptions,
    landing,
    page,
    selectedFiltersKey,
  ]);
  const catalogQuery = useQuery({
    queryKey: ["anime-catalog", catalogKey],
    queryFn: loadCatalog,
    enabled: catalogKey !== null,
    placeholderData: keepPreviousData,
  });
  const catalogPage = catalogQuery.data ?? null;
  const catalogError =
    catalogQuery.error instanceof Error
      ? catalogQuery.error.message
      : catalogQuery.error
        ? t("unknownError")
        : null;
  const catalogLoading =
    catalogQuery.isPending || catalogQuery.isFetching;
  const reportAvailableAudio = useCallback(
    (seriesId: number, audioTypes: SeriesEpisodeAudio[]) => {
      setAvailableAudioById((current) => {
        const previous = current[seriesId];
        if (
          previous &&
          previous.length === audioTypes.length &&
          previous.every((audio) => audioTypes.includes(audio))
        ) {
          return current;
        }
        return { ...current, [seriesId]: audioTypes };
      });
    },
    [],
  );
  const availableAudio = useMemo(
    () =>
      [
        ...new Set(
          Object.values(availableAudioById).flatMap((audioTypes) => audioTypes),
        ),
      ].sort(),
    [availableAudioById],
  );
  const matchingCategorySeries = (catalogPage?.results ?? []).filter((series) =>
    selectedFilters.every((selected) => {
      const option = resolveFilterOption(selected, filterOptions);
      if (!option) return true;
      if (option.kind === "genre") {
        return series.genres?.includes(option.value) ?? false;
      }
      return (
        series.tags?.some(
          (tag) => !tag.isMediaSpoiler && tag.name === option.value,
        ) ?? false
      );
    }),
  );
  const visibleCatalogSeries = matchingCategorySeries.filter(
    (series) =>
      !selectedAudio ||
      availableAudioById[series.id] === undefined ||
      availableAudioById[series.id].includes(selectedAudio),
  );

  useEffect(() => {
    const section = recommendationsSectionRef.current;
    if (!section) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setRecommendationsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "150px" },
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  const totalPages = catalogPage
    ? Math.ceil(catalogPage.total / catalogPage.perPage)
    : 0;
  const pageNumbers = getPageNumbers(page, totalPages);
  const landingKey = landing ? `animeLandings.${landing}` : "seoSections.anime";
  const seoTitle = landing
    ? t(`${landingKey}.title`, landingInterpolation)
    : t("seoSections.anime.title");
  const seoDescription = landing
    ? t(`${landingKey}.description`, landingInterpolation)
    : t("seoSections.anime.description");
  const pageHeading = landing
    ? t(`${landingKey}.heading`, landingInterpolation)
    : t("anime");
  const sectionIntro = landing
    ? t(`${landingKey}.intro`, landingInterpolation)
    : t("seoSections.anime.intro");

  const renderSeriesCard = (
    series: SeriesItem,
    coverOnly = false,
    horizontal = !coverOnly,
    largePoster = false,
  ) => {
    const title = getSeriesTitle(series, language);
    const cover = series.coverImage?.extraLarge ?? series.coverImage?.large;

    return (
      <MediaCard
        key={series.id}
        title={title}
        image={cover}
        posterOnly={coverOnly}
        horizontal={horizontal}
        largePoster={largePoster}
        to={`/animes/${encodeURIComponent(title)}/series/${series.id}`}
      >
        {coverOnly ? null : (
          <RecentSeriesPublications
            seriesId={series.id}
            title={title}
            language={language}
            onAudioAvailable={reportAvailableAudio}
          />
        )}
      </MediaCard>
    );
  };

  return (
    <main className={"media-catalog [--surface:var(--app-surface)] [--text-primary:var(--app-text)] [--text-secondary:var(--app-muted)] [--primary:var(--app-primary)] [--secondary:var(--app-secondary)] [--highlight:var(--app-highlight)] [color:var(--text-primary)] [&_button]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_35%,_transparent)] [&_button]:[border-radius:0.5rem] [&_button]:[background:var(--app-surface)] [&_button]:[color:var(--app-text)] [&_button]:[padding:0.45rem_0.7rem] [&_select]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_35%,_transparent)] [&_select]:[border-radius:0.5rem] [&_select]:[background:var(--app-surface)] [&_select]:[color:var(--app-text)] [&_select]:[padding:0.45rem_0.7rem] [&_a]:[color:var(--app-primary)] [width:min(100%_-_3rem,_1500px)] [margin:0_auto] [padding:2.25rem_0_4rem] max-[600px]:[width:min(100%_-_1rem,_1440px)] max-[600px]:[padding-top:0.75rem] [&_[role=\"alert\"}]]:[border:1px_solid_color-mix(in_srgb,_var(--app-secondary)_30%,_transparent)] [&_[role=\"alert\"]]:[border-radius:0.8rem] [&_[role=\"alert\"]]:[padding:0.8rem_1rem] [&_[role=\"alert\"]]:[background:color-mix(in_srgb,_var(--app-secondary)_9%,_var(--app-surface))] max-[760px]:[width:min(100%_-_1.5rem,_1500px)] max-[760px]:[padding-top:1.25rem] [&_:focus-visible]:[outline:2px_solid_var(--app-primary)] [&_:focus-visible]:[outline-offset:2px]"}>
      <Seo
        title={seoTitle}
        description={seoDescription}
        pageType="CollectionPage"
        structuredData={{
          name: pageHeading,
          description: seoDescription,
        }}
        breadcrumbs={[
          { name: "OtakuVerse", path: "/" },
          { name: t("anime"), path: "/animes" },
          ...(landing ? [{ name: pageHeading }] : []),
        ]}
      />
      <h1 className="mb-3 text-3xl font-black tracking-tight">
        {pageHeading}
      </h1>
      <p className="mb-6 max-w-3xl text-sm leading-6 text-[var(--app-muted)]">
        {sectionIntro}
      </p>
      {!showCatalog ? (
        <>
          <ComingSoonSection />
          <section ref={recommendationsSectionRef} className={"media-catalog__section [margin:1.4rem_0] [&_>_h2]:[margin:0_0_0.7rem] [&_>_h2]:[font-size:clamp(1rem,_1.5vw,_1.15rem)] [&_>_h2]:[font-weight:750] [&_>_h2]:[letter-spacing:-0.025em] [&_>_h2]:[display:flex] [&_>_h2]:[align-items:center] [&_>_h2]:[gap:0.7rem] [&_>_h2]:[margin-bottom:0.7rem] [&_>_h2::before]:[width:0.22rem] [&_>_h2::before]:[height:1.25rem] [&_>_h2::before]:[border-radius:999px] [&_>_h2::before]:[background:linear-gradient(var(--app-primary),_var(--app-secondary))] [&_>_h2::before]:[content:\"\"}] [border-radius:5px]"}>
            {popularLoading && <MediaGridSkeleton count={8} />}
            {popularError && (
              <p role="status">{t("catalogUnavailable")}</p>
            )}
            {!popularLoading && !popularError && popularSeries.length === 0 && (
              <p>{t("noPopularContent")}</p>
            )}
            <Carousel
              label={t("popularContent", { category: t("animeSeries") })}
              heading={t("popularContent", { category: t("animeSeries") })}
              previousLabel={t("carouselPrevious")}
              nextLabel={t("carouselNext")}
              wide
            >
              {popularSeries.map((series) => renderSeriesCard(series, true))}
            </Carousel>
          </section>

          <section className={"media-catalog__section [margin:1.4rem_0] [&_>_h2]:[margin:0_0_0.7rem] [&_>_h2]:[font-size:clamp(1rem,_1.5vw,_1.15rem)] [&_>_h2]:[font-weight:750] [&_>_h2]:[letter-spacing:-0.025em] [&_>_h2]:[display:flex] [&_>_h2]:[align-items:center] [&_>_h2]:[gap:0.7rem] [&_>_h2]:[margin-bottom:0.7rem] [&_>_h2::before]:[width:0.22rem] [&_>_h2::before]:[height:1.25rem] [&_>_h2::before]:[border-radius:999px] [&_>_h2::before]:[background:linear-gradient(var(--app-primary),_var(--app-secondary))] [&_>_h2::before]:[content:\"\"}] [border-radius:5px]"}>
            <h2 className="mb-5 text-2xl font-black tracking-tight">
              {t("latestContent", { category: t("animeSeries") })}
            </h2>
            {recentLoading && <MediaGridSkeleton count={8} />}
            {recentError && (
              <p role="status">{t("catalogSomeSectionsUnavailable")}</p>
            )}
            {!recentLoading && !recentError && recentSeries.length === 0 && (
              <p>{t("noSeries")}</p>
            )}
            <div className="media-grid series-recent-grid [display:grid] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:1rem] max-[1000px]:[grid-template-columns:repeat(2,_minmax(0,_1fr))] max-[520px]:[grid-template-columns:repeat(2,_minmax(0,_1fr))] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:1rem] max-[1000px]:[grid-template-columns:repeat(2,_minmax(0,_1fr))] max-[760px]:[grid-template-columns:repeat(2,_minmax(0,_1fr))] max-[520px]:[grid-template-columns:repeat(2,_minmax(0,_1fr))] max-[520px]:[gap:0.5rem]">
              {recentSeries.map((series) =>
                renderSeriesCard(series, false, true),
              )}
            </div>
            <ViewAllButton
              onClick={() => {
                setPage(1);
                setShowCatalog(true);
              }}
            >
              {t("viewAll")}
            </ViewAllButton>
          </section>

          <section className={"media-catalog__section [margin:1.4rem_0] [&_>_h2]:[margin:0_0_0.7rem] [&_>_h2]:[font-size:clamp(1rem,_1.5vw,_1.15rem)] [&_>_h2]:[font-weight:750] [&_>_h2]:[letter-spacing:-0.025em] [&_>_h2]:[display:flex] [&_>_h2]:[align-items:center] [&_>_h2]:[gap:0.7rem] [&_>_h2]:[margin-bottom:0.7rem] [&_>_h2::before]:[width:0.22rem] [&_>_h2::before]:[height:1.25rem] [&_>_h2::before]:[border-radius:999px] [&_>_h2::before]:[background:linear-gradient(var(--app-primary),_var(--app-secondary))] [&_>_h2::before]:[content:\"\"}] [border-radius:5px]"}>
            {recommendationsLoading && <MediaGridSkeleton count={8} />}
            {recommendationsError && (
              <p role="status">{t("catalogSomeSectionsUnavailable")}</p>
            )}
            {!recommendationsLoading &&
              !recommendationsError &&
              recommendedSeries.length === 0 && (
                <p>{t("noRecommendations")}</p>
              )}
            <Carousel
              label={t("recommendations")}
              heading={t("recommendations")}
              previousLabel={t("carouselPrevious")}
              nextLabel={t("carouselNext")}
            >
              {recommendedSeries.map((item) =>
                renderSeriesCard(getRecommendationSeries(item), true),
              )}
            </Carousel>
          </section>
        </>
      ) : (
        <>
          <div className={"media-catalog__filters [background:color-mix(in_srgb,_var(--app-surface)_76%,_transparent)] [color:var(--app-text)] [display:grid] [flex-wrap:wrap] [align-items:start] [gap:0.65rem] [margin:0] [&_label]:[display:grid] [&_label]:[flex-wrap:wrap] [&_label]:[align-items:center] [&_label]:[gap:0.45rem] [border:1px_solid_color-mix(in_srgb,_var(--app-muted)_16%,_transparent)] [border-radius:5px] [padding:1rem] [&_label]:[color:var(--app-muted)] [&_label]:[font-size:0.88rem] [&_label]:[font-weight:600] [&_select]:[border-color:color-mix(in_srgb,_var(--app-muted)_24%,_transparent)] [&_select]:[border-radius:0.7rem] [&_select]:[padding:0.65rem_0.8rem] [&_select]:[background:var(--app-background)] [grid-template-columns:minmax(0,_1fr)_auto] [&_select]:[min-width:8rem] [&_[role=\"alert\"}]]:[grid-column:1_/_-1] max-[760px]:[grid-template-columns:minmax(0,_1fr)] max-[760px]:[&_[role=\"alert\"]]:[grid-column:1] max-[520px]:[&_label]:[flex:1_1_8rem] max-[520px]:[&_label_select]:[width:100%]"}>
            {(["genre", "tag"] as const).map((kind) => (
              <fieldset className="media-catalog__multi-filter [flex:1_1_100%] [min-width:0] [margin:0] [border:0] [padding:0] [&_legend]:[margin-bottom:0.45rem] [&_legend]:[color:var(--app-muted)] [&_legend]:[font-size:0.88rem] [&_legend]:[font-weight:650] [.media-catalog__filters_&]:[grid-column:1] [.media-catalog__filters_&]:[min-width:0] max-[760px]:[.media-catalog__filters_&]:[grid-column:1]" key={kind}>
                <legend>{t(kind === "genre" ? "genre" : "theme")}</legend>
                <div className="media-catalog__multi-filter-options [display:grid] [max-height:13rem] [flex-wrap:wrap] [gap:0.4rem] [overflow-y:auto] [padding:0.1rem_0.25rem_0.1rem_0.1rem] [grid-template-columns:repeat(auto-fill,_minmax(8.5rem,_1fr))] [align-content:start]">
                  {filterOptions
                    .filter((option) => option.kind === kind)
                    .map((option) => {
                      const key = `${option.kind}:${option.value}`;
                      const isSelected = selectedFilters.includes(key);
                      const isRequiredLandingFilter =
                        option.kind === "genre" &&
                        ((landing === "action" && option.value === "Action") ||
                          (landing === "romance" &&
                            option.value === "Romance"));
                      return (
                        <button
                          key={key}
                          type="button"
                          className={`media-catalog__multi-filter-option${isSelected ? " is-active [.media-catalog__multi-filter-option&]:[border-color:color-mix(in_srgb,_var(--app-primary)_52%,_transparent)] [.media-catalog__multi-filter-option&]:[background:color-mix(in_srgb,_var(--app-primary)_16%,_var(--app-surface))] [.media-catalog__multi-filter-option&]:[color:var(--app-primary)] [.media-catalog__genre-list_button&]:[border-color:color-mix(in_srgb,_var(--app-primary)_24%,_transparent)] [.media-catalog__genre-list_button&]:[background:color-mix(in_srgb,_var(--app-primary)_11%,_transparent)] [.media-catalog__genre-list_button&]:[color:var(--app-primary)]" : ""}`}
                          aria-pressed={isSelected}
                          disabled={isRequiredLandingFilter}
                          onClick={() => {
                            setSelectedFilters((current) =>
                              isSelected
                                ? current.filter((value) => value !== key)
                                : [...current, key],
                            );
                            setPage(1);
                          }}
                        >
                          {getFilterLabel(option)}
                        </button>
                      );
                    })}
                </div>
              </fieldset>
            ))}
            {selectedFilters.length > 0 && (
              <button
                type="button"
                className="media-catalog__clear [grid-column:2] [justify-self:end] [color:var(--app-secondary)] max-[760px]:[.media-catalog__filters_&]:[grid-column:1]"
                onClick={() => {
                  setSelectedFilters(
                    landing === "action"
                      ? ["genre:Action"]
                      : landing === "romance"
                        ? ["genre:Romance"]
                        : [],
                  );
                  setPage(1);
                }}
              >
                {t("allGenres")}
              </button>
            )}
            {availableAudio.length > 0 && (
              <label>
                {t("language")}
                <select
                  value={selectedAudio}
                  onChange={(event) => {
                    const value = event.target.value;
                    setSelectedAudio(
                      value === "sub" || value === "dub" || value === "raw"
                        ? value
                        : "",
                    );
                  }}
                >
                  <option value="">{t("allLanguages")}</option>
                  {availableAudio.map((audio) => (
                    <option key={audio} value={audio}>
                      {t(`audio${audio[0].toUpperCase()}${audio.slice(1)}`)}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {catalogLoading && <MediaGridSkeleton count={12} />}
          {catalogError && (
            <p role="status">{t("catalogUnavailable")}</p>
          )}
          {!catalogLoading &&
            !catalogError &&
            visibleCatalogSeries.length === 0 && (
              <p>{t("noCatalogResults")}</p>
            )}
          <div className="media-grid [display:grid] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:1rem] max-[1000px]:[grid-template-columns:repeat(2,_minmax(0,_1fr))] max-[520px]:[grid-template-columns:repeat(2,_minmax(0,_1fr))]">
            {visibleCatalogSeries.map((series) =>
              renderSeriesCard(series, false, true, true),
            )}
          </div>
          {pageNumbers.length > 0 && (
            <nav
              className={"media-catalog__pagination [background:var(--app-surface)] [color:var(--app-text)] [display:flex] [flex-wrap:wrap] [align-items:center] [gap:0.65rem] [justify-content:center] [margin-top:1.5rem] [&_button[aria-current=\"page\"}]]:[font-weight:700] [&_button[aria-current=\"page\"]]:[outline:2px_solid_currentColor] [&_button]:[border-color:color-mix(in_srgb,_var(--app-primary)_28%,_transparent)] [&_button]:[border-radius:0.75rem] [&_button]:[padding:0.65rem_0.95rem] [&_button]:[background:color-mix(in_srgb,_var(--app-primary)_10%,_var(--app-surface))] [&_button]:[font-weight:650] [&_button]:[transition:background-color_160ms_ease,_transform_160ms_ease] [&_button:not(:disabled):hover]:[background:color-mix(in_srgb,_var(--app-primary)_22%,_var(--app-surface))] [&_button:not(:disabled):hover]:[transform:translateY(-1px)] [border-radius:5px]"}
              aria-label={t("catalogPagination")}
            >
              <button
                type="button"
                disabled={page <= 1 || catalogLoading}
                onClick={() => setPage((current) => current - 1)}
              >
                {t("previousPage")}
              </button>
              {pageNumbers.map((pageNumber) => (
                <button
                  key={pageNumber}
                  type="button"
                  aria-current={pageNumber === page ? "page" : undefined}
                  disabled={catalogLoading}
                  onClick={() => setPage(pageNumber)}
                >
                  {pageNumber}
                </button>
              ))}
              <button
                type="button"
                disabled={page >= totalPages || catalogLoading}
                onClick={() => setPage((current) => current + 1)}
              >
                {t("nextPage")}
              </button>
            </nav>
          )}
        </>
      )}
    </main>
  );
}

export default Series;
