import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { optimizeAniListImage } from "../../image";
import {
  getPopularSeries,
  getRecentSeries,
} from "../../api/series.api";
import type {
  Series as SeriesItem,
  SeriesRecommendation,
} from "../../interfaces/Series.interface";
import Carousel from "../Commun/Carousel";
import ComingSoonSection from "../Commun/ComingSoonSection";
import { MediaGridSkeleton } from "../Commun/LoadingSkeleton";
import MediaCard from "../Commun/MediaCard";
import { RecentSeriesPublications } from "../Commun/RecentPublications";
import Seo from "../Commun/Seo";
import ViewAllButton from "../Commun/ViewAllButton";

const pageSize = 30;
const popularSize = 30;
const FEATURED_SIZE = 30;
const RECENT_SIZE = 30;
type AnimeSeason = "WINTER" | "SPRING" | "SUMMER" | "FALL";
type AnimeLanding = "action" | "romance" | "season";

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
  const [page, setPage] = useState(1);
  const popularQuery = useQuery({
    queryKey: ["anime-popular"],
    queryFn: () => getPopularSeries(1, popularSize),
    enabled: !landing,
  });
  const recentQuery = useQuery({
    queryKey: ["anime-recent"],
    queryFn: () => getRecentSeries(1, 50),
    enabled: !landing,
  });
  const popularSeries = useMemo(
    () =>
      popularQuery.data?.results.slice(0, FEATURED_SIZE) ?? [],
    [popularQuery.data],
  );
  const popularLoading = !landing && popularQuery.isPending;
  const popularError =
    popularQuery.error instanceof Error
      ? popularQuery.error.message
      : popularQuery.error
        ? t("unknownError")
        : null;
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
  const loadRecommendations = useCallback(
    () => fallbackRecommendations,
    [fallbackRecommendations],
  );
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
        (recentQuery.data?.results ?? []).filter(
          (series) =>
            (series.episodes ?? 0) > 0 || !!series.nextAiringEpisode,
        ),
      ).slice(0, RECENT_SIZE),
    [recentQuery.data],
  );
  const recentLoading = !landing && recentQuery.isPending;
  const recentError =
    recentQuery.error instanceof Error
      ? recentQuery.error.message
      : recentQuery.error
        ? t("unknownError")
        : null;
  const catalogKey = showCatalog ? String(page) : null;
  const loadCatalog = useCallback(
    () => getRecentSeries(page, pageSize),
    [page],
  );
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
  const visibleCatalogSeries = (catalogPage?.results ?? []).filter(
    (series) =>
      (series.episodes ?? 0) > 0 || !!series.nextAiringEpisode,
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
    const cover = optimizeAniListImage(series.coverImage?.large ?? series.coverImage?.extraLarge, "large");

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
