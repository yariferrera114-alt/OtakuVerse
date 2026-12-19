import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "../../navigation";
import {
  getAdultMangaCatalog,
  getAdultMangas,
  type AdultMangaCategory,
} from "../../api/manga.api";
import type { Manga } from "../../interfaces/manga.interface";
import { AdultGate } from "../Commun/AdultAccess";
import Carousel from "../Commun/Carousel";
import { MediaGridSkeleton } from "../Commun/LoadingSkeleton";
import MediaCard from "../Commun/MediaCard";
import { RecentMangaPublications } from "../Commun/RecentPublications";
import ViewAllButton from "../Commun/ViewAllButton";

const EMPTY_MANGA: Manga[] = [];
const CATALOG_PAGE_SIZE = 24;

const categories: AdultMangaCategory[] = [
  "all",
  "manga",
  "manhwa",
  "manhua",
  "comics",
];

function visiblePageNumbers(currentPage: number, totalPages: number) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const firstPage = Math.max(2, currentPage - 2);
  const lastPage = Math.min(totalPages - 1, currentPage + 2);
  const pages: (number | null)[] = [1];
  if (firstPage > 2) pages.push(null);
  for (let pageNumber = firstPage; pageNumber <= lastPage; pageNumber += 1) {
    pages.push(pageNumber);
  }
  if (lastPage < totalPages - 1) pages.push(null);
  pages.push(totalPages);
  return pages;
}

function AdultCatalogContent() {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? "en";
  const [category, setCategory] = useState<AdultMangaCategory>("all");
  const [showCatalog, setShowCatalog] = useState(false);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [catalogQuery, setCatalogQuery] = useState("");
  const [sortBy, setSortBy] = useState("popular");
  const [catalogState, setCatalogState] = useState<{
    category: AdultMangaCategory;
    popular: Manga[];
    recent: Manga[];
    recommended: Manga[];
    failures: number;
  } | null>(null);
  const [fullCatalogState, setFullCatalogState] = useState<{
    category: AdultMangaCategory;
    query: string;
    mangas: Manga[];
    hasMore: boolean;
    error: string | null;
  } | null>(null);
  const loading = catalogState?.category !== category;
  const popular =
    catalogState?.category === category ? catalogState.popular : EMPTY_MANGA;
  const recent =
    catalogState?.category === category ? catalogState.recent : EMPTY_MANGA;
  const recommendedItems =
    catalogState?.category === category
      ? catalogState.recommended
      : EMPTY_MANGA;
  const failures =
    catalogState?.category === category ? catalogState.failures : 0;
  const error =
    !loading && failures === 3 ? t("catalogUnavailable") : null;
  const fullCatalog =
    fullCatalogState?.category === category &&
    fullCatalogState.query === catalogQuery
      ? fullCatalogState
      : null;
  const fullCatalogLoading =
    showCatalog &&
    (!fullCatalog ||
      (!fullCatalog.error &&
        fullCatalog.hasMore &&
        fullCatalog.mangas.length < page * CATALOG_PAGE_SIZE));
  const filteredFullCatalog = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return (fullCatalog?.mangas ?? [])
      .filter((manga) =>
        [manga.title, manga.slug ?? "", ...(manga.title_alter ?? [])].some((title) =>
          title.toLocaleLowerCase().includes(normalizedQuery),
        ),
      )
      .sort((first, second) => {
        if (sortBy === "title") {
          return first.title.localeCompare(second.title, language);
        }
        if (sortBy === "rating") {
          return (second.stars ?? -1) - (first.stars ?? -1);
        }
        return (
          (second.stats_count?.views ?? second.views ?? 0) -
          (first.stats_count?.views ?? first.views ?? 0)
        );
      });
  }, [fullCatalog?.mangas, language, query, sortBy]);
  const fullCatalogTotalPages = Math.max(
    1,
    Math.ceil(filteredFullCatalog.length / CATALOG_PAGE_SIZE),
  );
  const paginationTotalPages =
    fullCatalogTotalPages + (fullCatalog?.hasMore ? 1 : 0);
  const paginationPages = visiblePageNumbers(page, paginationTotalPages);
  const visibleFullCatalog =
    filteredFullCatalog.slice(
      (page - 1) * CATALOG_PAGE_SIZE,
      page * CATALOG_PAGE_SIZE,
    );
  const recommendations = useMemo(() => {
    if (recommendedItems.length > 0) {
      return [...new Map(recommendedItems.map((manga) => [manga._id, manga])).values()]
        .slice(0, 12);
    }
    const seed = popular[0];
    const candidates = [
      ...new Map([...popular, ...recent].map((manga) => [manga._id, manga])).values(),
    ].filter((manga) => manga._id !== seed?._id);
    if (!seed) return candidates.slice(0, 12);
    const genres = new Set(
      [...(seed.genres ?? []), ...(seed.tags ?? [])]
        .map((item) => item.id_tags ?? item.name ?? item.tag)
        .filter((item): item is string => Boolean(item))
        .map((item) => item.toLocaleLowerCase()),
    );
    return candidates
      .map((manga) => ({
        manga,
        score: [...(manga.genres ?? []), ...(manga.tags ?? [])].filter(
          (item) =>
            genres.has(
              (item.id_tags ?? item.name ?? item.tag ?? "").toLocaleLowerCase(),
            ),
        ).length,
      }))
      .sort((left, right) => right.score - left.score)
      .map(({ manga }) => manga)
      .slice(0, 12);
  }, [popular, recent, recommendedItems]);
  const featuredAdult = popular[0] ?? recent[0] ?? recommendations[0];

  useEffect(() => {
    const timeout = window.setTimeout(
      () => setCatalogQuery(query.trim()),
      300,
    );
    return () => window.clearTimeout(timeout);
  }, [query]);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      getAdultMangas("popular", category, 12),
      getAdultMangas("recommended", category, 12),
      getAdultMangas("recent", category, 30),
    ])
      .then(([popularResult, recommendedResult, recentResult]) => {
        if (!active) return;
        const popularItems =
          popularResult.status === "fulfilled" ? popularResult.value : [];
        const recommended =
          recommendedResult.status === "fulfilled"
            ? recommendedResult.value
            : [];
        const recentItems =
          recentResult.status === "fulfilled" ? recentResult.value : [];
        const failures = [
          popularResult,
          recommendedResult,
          recentResult,
        ].filter((result) => result.status === "rejected").length;
        if (failures > 0) {
          console.warn("Some adult catalog sections could not be loaded.");
        }
        setCatalogState({
          category,
          popular: popularItems,
          recent: recentItems,
          recommended,
          failures,
        });
      });

    return () => {
      active = false;
    };
  }, [category]);

  useEffect(() => {
    if (!showCatalog) return;
    const neededCount = page * CATALOG_PAGE_SIZE;
    let active = true;
    getAdultMangaCatalog(category, neededCount, catalogQuery)
      .then(({ mangas, hasMore }) => {
        if (active) {
          setFullCatalogState({
            category,
            query: catalogQuery,
            mangas,
            hasMore,
            error: null,
          });
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setFullCatalogState((previous) => ({
            category,
            query: catalogQuery,
            mangas:
              previous?.category === category &&
              previous.query === catalogQuery
                ? previous.mangas
                : [],
            hasMore:
              previous?.category === category &&
              previous.query === catalogQuery
                ? previous.hasMore
                : false,
            error: cause instanceof Error ? cause.message : t("unknownError"),
          }));
        }
      });

    return () => {
      active = false;
    };
  }, [category, catalogQuery, page, showCatalog, t]);

  const renderCard = (manga: Manga, showChapters = false) => {
    const target = `/${encodeURIComponent(manga.slug ?? manga._id)}/details/${encodeURIComponent(manga._id)}?type=adult`;
    return (
      <MediaCard
        key={manga._id}
        title={manga.title}
        image={manga.thumbnail}
        posterOnly={!showChapters}
        horizontal={showChapters}
        to={target}
      >
        {showChapters && (
          <RecentMangaPublications
            mangaId={manga._id}
            title={manga.slug ?? manga._id}
            category="adult"
            language={language}
          />
        )}
      </MediaCard>
    );
  };

  return (
    <main className={"media-catalog [--surface:var(--app-surface)] [--text-primary:var(--app-text)] [--text-secondary:var(--app-muted)] [--primary:var(--app-primary)] [--secondary:var(--app-secondary)] [--highlight:var(--app-highlight)] [color:var(--text-primary)] [&_button]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_35%,_transparent)] [&_button]:[border-radius:0.5rem] [&_button]:[background:var(--app-surface)] [&_button]:[color:var(--app-text)] [&_button]:[padding:0.45rem_0.7rem] [&_select]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_35%,_transparent)] [&_select]:[border-radius:0.5rem] [&_select]:[background:var(--app-surface)] [&_select]:[color:var(--app-text)] [&_select]:[padding:0.45rem_0.7rem] [&_a]:[color:var(--app-primary)] [width:min(100%_-_3rem,_1500px)] [margin:0_auto] [padding:2.25rem_0_4rem] max-[600px]:[width:min(100%_-_1rem,_1440px)] max-[600px]:[padding-top:0.75rem] [&_[role=\"alert\"}]]:[border:1px_solid_color-mix(in_srgb,_var(--app-secondary)_30%,_transparent)] [&_[role=\"alert\"]]:[border-radius:0.8rem] [&_[role=\"alert\"]]:[padding:0.8rem_1rem] [&_[role=\"alert\"]]:[background:color-mix(in_srgb,_var(--app-secondary)_9%,_var(--app-surface))] max-[760px]:[width:min(100%_-_1.5rem,_1500px)] max-[760px]:[padding-top:1.25rem] [&_:focus-visible]:[outline:2px_solid_var(--app-primary)] [&_:focus-visible]:[outline-offset:2px]"}>
      {!showCatalog ? (
        <>
          {!loading && featuredAdult?.thumbnail && (
            <section
              className="relative mb-10 grid min-h-[380px] overflow-hidden rounded-3xl border border-white/10 bg-slate-950 text-white shadow-2xl shadow-black/30 md:min-h-[430px] md:grid-cols-[1fr_0.8fr]"
              aria-labelledby="adult-featured-title"
            >
              <img
                className="absolute inset-0 h-full w-full scale-105 object-cover opacity-25 blur-md"
                src={featuredAdult.thumbnail}
                alt=""
                aria-hidden="true"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/65 to-black/20" />
              <div className="relative z-10 flex flex-col items-start justify-center p-7 md:p-12">
                <span className="mb-4 rounded-full border border-rose-300/40 bg-rose-500/20 px-4 py-2 text-xs font-bold uppercase tracking-[0.2em] text-rose-100 backdrop-blur">
                  {category === "all" ? t("adultCategory") : t(category)}
                </span>
                <h1
                  id="adult-featured-title"
                  className="mb-4 text-3xl font-black leading-tight tracking-tight drop-shadow-lg md:text-5xl"
                >
                  {featuredAdult.title}
                </h1>
                <p className="mb-6 max-w-xl text-sm leading-6 text-white/80 md:text-base">
                  {t("adultSourceNote")}
                </p>
                <Link
                  className="rounded-full bg-rose-500 px-6 py-3 font-bold text-white no-underline shadow-lg shadow-rose-950/40 transition hover:bg-rose-400 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                  to={`/${encodeURIComponent(featuredAdult.slug ?? featuredAdult._id)}/details/${encodeURIComponent(featuredAdult._id)}?type=adult`}
                >
                  {t("readNow")} <span aria-hidden="true">→</span>
                </Link>
              </div>
              <img
                className="relative z-10 mx-auto max-h-[360px] w-full object-contain px-7 pb-7 md:my-auto md:max-h-[390px] md:px-0 md:py-8 md:pr-10"
                src={featuredAdult.thumbnail}
                alt={featuredAdult.title}
              />
            </section>
          )}
          {loading && <MediaGridSkeleton count={6} />}
          {error && <p role="status">{error}</p>}
          {!loading && !error && failures > 0 && (
            <p role="status">{t("catalogSomeSectionsUnavailable")}</p>
          )}
          {!loading && !error && popular.length === 0 && recent.length === 0 && (
            <p>{t("noAdultTitles")}</p>
          )}
          {!loading && !error && popular.length > 0 && (
            <section className={"media-catalog__section [margin:1.4rem_0] [&_>_h2]:[margin:0_0_0.7rem] [&_>_h2]:[font-size:clamp(1rem,_1.5vw,_1.15rem)] [&_>_h2]:[font-weight:750] [&_>_h2]:[letter-spacing:-0.025em] [&_>_h2]:[display:flex] [&_>_h2]:[align-items:center] [&_>_h2]:[gap:0.7rem] [&_>_h2]:[margin-bottom:0.7rem] [&_>_h2::before]:[width:0.22rem] [&_>_h2::before]:[height:1.25rem] [&_>_h2::before]:[border-radius:999px] [&_>_h2::before]:[background:linear-gradient(var(--app-primary),_var(--app-secondary))] [&_>_h2::before]:[content:\"\"}] [border-radius:5px]"}>
              <Carousel
                label={t("popularContent", { category: t("adultCategory") })}
                heading={t("popularContent", { category: t("adultCategory") })}
                previousLabel={t("carouselPrevious")}
                nextLabel={t("carouselNext")}
              >
                {popular.map((manga) => renderCard(manga))}
              </Carousel>
            </section>
          )}
          {!loading && !error && recent.length > 0 && (
            <section className={"media-catalog__section [margin:1.4rem_0] [&_>_h2]:[margin:0_0_0.7rem] [&_>_h2]:[font-size:clamp(1rem,_1.5vw,_1.15rem)] [&_>_h2]:[font-weight:750] [&_>_h2]:[letter-spacing:-0.025em] [&_>_h2]:[display:flex] [&_>_h2]:[align-items:center] [&_>_h2]:[gap:0.7rem] [&_>_h2]:[margin-bottom:0.7rem] [&_>_h2::before]:[width:0.22rem] [&_>_h2::before]:[height:1.25rem] [&_>_h2::before]:[border-radius:999px] [&_>_h2::before]:[background:linear-gradient(var(--app-primary),_var(--app-secondary))] [&_>_h2::before]:[content:\"\"}] [border-radius:5px]"}>
              <h2>{t("latestContent", { category: t("adultCategory") })}</h2>
              <div className="media-grid adult-catalog__grid [display:grid] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:1rem] max-[1000px]:[grid-template-columns:repeat(2,_minmax(0,_1fr))] max-[520px]:[grid-template-columns:repeat(2,_minmax(0,_1fr))] [.media-catalog_&]:[grid-template-columns:repeat(3,_minmax(0,_1fr))]">
                {recent.map((manga) => renderCard(manga, true))}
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
          )}
          {!loading && !error && recommendations.length > 0 && (
            <section className={"media-catalog__section [margin:1.4rem_0] [&_>_h2]:[margin:0_0_0.7rem] [&_>_h2]:[font-size:clamp(1rem,_1.5vw,_1.15rem)] [&_>_h2]:[font-weight:750] [&_>_h2]:[letter-spacing:-0.025em] [&_>_h2]:[display:flex] [&_>_h2]:[align-items:center] [&_>_h2]:[gap:0.7rem] [&_>_h2]:[margin-bottom:0.7rem] [&_>_h2::before]:[width:0.22rem] [&_>_h2::before]:[height:1.25rem] [&_>_h2::before]:[border-radius:999px] [&_>_h2::before]:[background:linear-gradient(var(--app-primary),_var(--app-secondary))] [&_>_h2::before]:[content:\"\"}] [border-radius:5px]"}>
              <Carousel
                label={t("recommendations")}
                heading={t("recommendations")}
                previousLabel={t("carouselPrevious")}
                nextLabel={t("carouselNext")}
              >
                {recommendations.map((manga) => renderCard(manga))}
              </Carousel>
            </section>
          )}
        </>
      ) : (
        <>
          <div className="media-catalog__layout adult-catalog__layout [display:grid] [grid-template-columns:minmax(0,_1fr)_minmax(15rem,_18rem)] [align-items:start] [gap:1.25rem] max-[1050px]:[grid-template-columns:minmax(0,_1fr)_minmax(13rem,_15rem)] max-[760px]:[grid-template-columns:minmax(0,_1fr)] [margin-top:1rem]">
            <section
              className="media-catalog__results [min-width:0]"
              id="adult-catalog"
              aria-label={t("catalogResults")}
            >
              <div className="media-catalog__toolbar adult-catalog__toolbar [background:var(--app-surface)] [color:var(--app-text)] [display:grid] [flex-wrap:wrap] [align-items:center] [gap:0.65rem] [margin:0_0_0.85rem] [&_button]:[border-color:color-mix(in_srgb,_var(--app-primary)_28%,_transparent)] [&_button]:[border-radius:0.75rem] [&_button]:[padding:0.65rem_0.95rem] [&_button]:[background:color-mix(in_srgb,_var(--app-primary)_10%,_var(--app-surface))] [&_button]:[font-weight:650] [&_button]:[transition:background-color_160ms_ease,_transform_160ms_ease] [&_button:hover]:[background:color-mix(in_srgb,_var(--app-primary)_22%,_var(--app-surface))] [&_button:hover]:[transform:translateY(-1px)] [grid-template-columns:minmax(10rem,_1.4fr)_repeat(4,_minmax(7rem,_1fr))] [&_>_button]:[min-height:2.8rem] max-[1050px]:[grid-template-columns:repeat(4,_minmax(0,_1fr))] max-[760px]:[grid-template-columns:repeat(2,_minmax(0,_1fr))] max-[760px]:[&_>_button]:[grid-column:1_/_-1] [border-radius:5px] [.media-catalog__toolbar&]:[grid-template-columns:minmax(14rem,_1fr)_minmax(9rem,_11rem)] max-[1050px]:[.media-catalog__toolbar&]:[grid-template-columns:minmax(0,_1fr)_minmax(8rem,_10rem)] max-[1050px]:[.media-catalog__toolbar&]:[gap:0.85rem] max-[760px]:[.media-catalog__toolbar&]:[grid-template-columns:repeat(2,_minmax(0,_1fr))]">
                <label className="media-catalog__search [.media-catalog__toolbar.adult-catalog__toolbar_&]:[width:100%] [&_input]:[width:100%] [&_input]:[min-height:2.5rem] [&_input]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_24%,_transparent)] [&_input]:[border-radius:0.75rem] [&_input]:[padding:0.5rem_0.7rem] [&_input]:[background:var(--app-background)] [&_input]:[color:var(--app-text)] [.media-catalog__toolbar_&]:[width:min(100%,_22rem)] [&_input::placeholder]:[color:var(--app-muted)] max-[1050px]:[.media-catalog__toolbar_&]:[grid-column:1_/_-1] max-[760px]:[.media-catalog__toolbar.adult-catalog__toolbar_&]:[grid-column:1_/_-1] max-[760px]:[grid-column:1_/_-1]">
                  <span className="sr-only">{t("catalogSearchLabel")}</span>
                  <input
                    type="search"
                    placeholder={t("catalogSearchPlaceholder")}
                    value={query}
                    onChange={(event) => {
                      setQuery(event.target.value);
                      setPage(1);
                    }}
                  />
                </label>
                <label className="media-catalog__sort [&_select]:[max-width:11rem] [&_select]:[width:100%] [&_select]:[min-height:2.5rem] [&_select]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_24%,_transparent)] [&_select]:[border-radius:0.75rem] [&_select]:[padding:0.5rem_0.7rem] [&_select]:[background:var(--app-background)] [&_select]:[color:var(--app-text)] max-[760px]:[.media-catalog__toolbar.adult-catalog__toolbar_&]:[grid-column:1_/_-1] max-[760px]:[grid-column:auto]">
                  <span className="sr-only">{t("sortCatalog")}</span>
                  <select
                    value={sortBy}
                    onChange={(event) => {
                      setSortBy(event.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="popular">{t("sortPopular")}</option>
                    <option value="rating">{t("sortRating")}</option>
                    <option value="title">{t("sortTitle")}</option>
                  </select>
                </label>
              </div>
              <div className="media-catalog__results-heading [display:flex] [align-items:center] [justify-content:space-between] [gap:1rem] [margin:1.5rem_0_0.9rem] [&_h2]:[margin:0] [&_h2]:[font-size:1.15rem] [&_h2]:[letter-spacing:-0.02em] [&_p]:[margin:0.35rem_0_0] [&_p]:[color:var(--app-muted)] [&_p]:[font-size:0.84rem]">
                <div>
                  <h2>{t("catalogResults")}</h2>
                  <p>
                    {t("catalogPageCount", { count: filteredFullCatalog.length })}
                  </p>
                </div>
                {category !== "all" && (
                  <span className="media-catalog__active-filter [border:1px_solid_color-mix(in_srgb,_var(--app-primary)_32%,_transparent)] [border-radius:999px] [padding:0.35rem_0.7rem] [background:color-mix(in_srgb,_var(--app-primary)_12%,_transparent)] [color:var(--app-primary)] [font-size:0.8rem]">
                    {t(category)}
                  </span>
                )}
              </div>
              {fullCatalogLoading && <MediaGridSkeleton count={12} />}
              {fullCatalog?.error && (
                <p role="status">{t("catalogUnavailable")}</p>
              )}
              {!fullCatalogLoading &&
                fullCatalog &&
                !fullCatalog.error &&
                filteredFullCatalog.length === 0 &&
                !fullCatalog.hasMore && (
                  <p className="media-catalog__empty [border:1px_dashed_color-mix(in_srgb,_var(--app-muted)_30%,_transparent)] [border-radius:1rem] [padding:2rem_1rem] [color:var(--app-muted)] [text-align:center]">{t("noCatalogResults")}</p>
                )}
              <div className="media-grid [display:grid] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:1rem] max-[1000px]:[grid-template-columns:repeat(2,_minmax(0,_1fr))] max-[520px]:[grid-template-columns:repeat(2,_minmax(0,_1fr))]">
                {visibleFullCatalog.map((manga) => renderCard(manga))}
              </div>
              {(fullCatalogTotalPages > 1 || fullCatalog?.hasMore) && (
                <nav
                  className={"media-catalog__pagination [background:var(--app-surface)] [color:var(--app-text)] [display:flex] [flex-wrap:wrap] [align-items:center] [gap:0.65rem] [justify-content:center] [margin-top:1.5rem] [&_button[aria-current=\"page\"}]]:[font-weight:700] [&_button[aria-current=\"page\"]]:[outline:2px_solid_currentColor] [&_button]:[border-color:color-mix(in_srgb,_var(--app-primary)_28%,_transparent)] [&_button]:[border-radius:0.75rem] [&_button]:[padding:0.65rem_0.95rem] [&_button]:[background:color-mix(in_srgb,_var(--app-primary)_10%,_var(--app-surface))] [&_button]:[font-weight:650] [&_button]:[transition:background-color_160ms_ease,_transform_160ms_ease] [&_button:not(:disabled):hover]:[background:color-mix(in_srgb,_var(--app-primary)_22%,_var(--app-surface))] [&_button:not(:disabled):hover]:[transform:translateY(-1px)] [border-radius:5px]"}
                  aria-label={t("catalogPagination")}
                >
                  <button
                    type="button"
                    disabled={page <= 1 || fullCatalogLoading}
                    onClick={() => {
                      setPage((current) => current - 1);
                      document.getElementById("adult-catalog")?.scrollIntoView({
                        behavior: "smooth",
                        block: "start",
                      });
                    }}
                  >
                    {t("previousPage")}
                  </button>
                  {paginationPages.map((pageNumber, index) =>
                    pageNumber === null ? (
                      <span key={`ellipsis-${index}`} aria-hidden="true">
                        …
                      </span>
                    ) : (
                      <button
                        key={pageNumber}
                        type="button"
                        aria-current={page === pageNumber ? "page" : undefined}
                        disabled={page === pageNumber || fullCatalogLoading}
                        onClick={() => {
                          setPage(pageNumber);
                          document.getElementById("adult-catalog")?.scrollIntoView({
                            behavior: "smooth",
                            block: "start",
                          });
                        }}
                      >
                        {pageNumber}
                      </button>
                    ),
                  )}
                  <span>
                    {fullCatalog?.hasMore
                      ? t("pageOfMore", { page })
                      : t("pageOf", { page, total: fullCatalogTotalPages })}
                  </span>
                  <button
                    type="button"
                    disabled={
                      (page >= fullCatalogTotalPages && !fullCatalog?.hasMore) ||
                      fullCatalogLoading
                    }
                    onClick={() => {
                      setPage((current) => current + 1);
                      document.getElementById("adult-catalog")?.scrollIntoView({
                        behavior: "smooth",
                        block: "start",
                      });
                    }}
                  >
                    {t("nextPage")}
                  </button>
                </nav>
              )}
            </section>
            <aside className="media-catalog__sidebar [position:sticky] [top:6.5rem] [display:grid] [gap:1rem] max-[760px]:[position:static] max-[760px]:[grid-template-columns:minmax(0,_1fr)] max-[520px]:[grid-template-columns:minmax(0,_1fr)]">
              <section className="media-catalog__panel [overflow:hidden] [border:1px_solid_color-mix(in_srgb,_var(--app-muted)_17%,_transparent)] [border-radius:5px] [padding:1rem] [background:radial-gradient(ellipse_at_100%_0%,_color-mix(in_srgb,_var(--app-primary)_12%,_transparent),_transparent_13rem),_color-mix(in_srgb,_var(--app-surface)_92%,_transparent)] [box-shadow:0_0.8rem_2rem_rgba(0,_0,_0,_0.13)]">
                <div className="media-catalog__panel-heading [display:flex] [align-items:flex-start] [justify-content:space-between] [gap:0.75rem] [margin-bottom:0.8rem] [&_h2]:[margin:0] [&_h2]:[font-size:1rem] [&_p]:[margin:0.35rem_0_0] [&_p]:[color:var(--app-muted)] [&_p]:[font-size:0.75rem] [&_p]:[line-height:1.45] [&_>_span]:[color:var(--app-primary)]">
                  <div>
                    <h2>{t("catalogCategories")}</h2>
                  </div>
                  <span aria-hidden="true">✦</span>
                </div>
                <div className="media-catalog__genre-list [display:grid] [gap:0.3rem] [&_button]:[display:flex] [&_button]:[min-width:0] [&_button]:[align-items:center] [&_button]:[justify-content:space-between] [&_button]:[gap:0.7rem] [&_button]:[border:1px_solid_transparent] [&_button]:[border-radius:0.7rem] [&_button]:[padding:0.55rem_0.65rem] [&_button]:[background:transparent] [&_button]:[color:var(--app-muted)] [&_button]:[font-size:0.85rem] [&_button]:[text-align:left] [&_button]:[transition:background-color_160ms_ease,_border-color_160ms_ease,_color_160ms_ease] [&_button:not(:disabled)]:[cursor:pointer] [&_button:not(:disabled):hover]:[border-color:color-mix(in_srgb,_var(--app-primary)_24%,_transparent)] [&_button:not(:disabled):hover]:[background:color-mix(in_srgb,_var(--app-primary)_11%,_transparent)] [&_button:not(:disabled):hover]:[color:var(--app-primary)] [&_button:disabled]:[cursor:not-allowed] [&_button:disabled]:[opacity:0.42]">
                  {categories.map((option) => (
                    <button
                      key={option}
                      type="button"
                      className={category === option ? "is-active [.media-catalog__multi-filter-option&]:[border-color:color-mix(in_srgb,_var(--app-primary)_52%,_transparent)] [.media-catalog__multi-filter-option&]:[background:color-mix(in_srgb,_var(--app-primary)_16%,_var(--app-surface))] [.media-catalog__multi-filter-option&]:[color:var(--app-primary)] [.media-catalog__genre-list_button&]:[border-color:color-mix(in_srgb,_var(--app-primary)_24%,_transparent)] [.media-catalog__genre-list_button&]:[background:color-mix(in_srgb,_var(--app-primary)_11%,_transparent)] [.media-catalog__genre-list_button&]:[color:var(--app-primary)]" : ""}
                      aria-pressed={category === option}
                      onClick={() => {
                        setCategory(option);
                        setPage(1);
                      }}
                    >
                      {t(option === "all" ? "allCategories" : option)}
                    </button>
                  ))}
                </div>
              </section>
            </aside>
          </div>
        </>
      )}
    </main>
  );
}

function AdultCatalog() {
  return (
    <AdultGate>
      <AdultCatalogContent />
    </AdultGate>
  );
}

export default AdultCatalog;
