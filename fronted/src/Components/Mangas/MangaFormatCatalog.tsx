import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "../../navigation";
import {
  getPopularMangaFormat,
  type MangaFormatSection,
} from "../../api/series.api";
import {
  getLatestChapters,
  searchMangas,
} from "../../api/manga.api";
import type { MangaChapter } from "../../interfaces/manga.interface";
import type { ComingSoonMedia } from "../../interfaces/Series.interface";
import Carousel from "../Commun/Carousel";
import ComingSoonSection from "../Commun/ComingSoonSection";
import { MediaGridSkeleton, SkeletonBlock } from "../Commun/LoadingSkeleton";
import MediaCard from "../Commun/MediaCard";
import { relativeDate } from "../Commun/RecentPublications";
import Seo from "../Commun/Seo";
import ViewAllButton from "../Commun/ViewAllButton";

type CatalogCategory = "lightNovels" | "webtoons";
type CatalogData = Record<MangaFormatSection, ComingSoonMedia[]>;
const pageSize = 30;
const statusFilterOptions = [
  { value: "RELEASING", label: "statusOngoing" },
  { value: "FINISHED", label: "statusCompleted" },
  { value: "HIATUS", label: "statusHiatus" },
  { value: "CANCELLED", label: "statusCancelled" },
  { value: "NOT_YET_RELEASED", label: "statusAnnounced" },
] as const;

const emptyCatalog: CatalogData = {
  popular: [],
  recommended: [],
  recent: [],
};

function MangaFormatChapterPreview({
  item,
  category,
}: {
  item: ComingSoonMedia;
  category: CatalogCategory;
}) {
  const { t, i18n } = useTranslation();
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(
    () => !("IntersectionObserver" in window),
  );
  const [chapters, setChapters] = useState<MangaChapter[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element || visible) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "160px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    const normalize = (value: string) =>
      value
        .normalize("NFKD")
        .replace(/[^\w\s]/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .toLocaleLowerCase();

    async function load() {
      try {
        const matches = await searchMangas(item.title, 1, 10);
        const normalized = normalize(item.title);
        const match =
          matches.find((manga) => normalize(manga.title) === normalized) ??
          matches.find((manga) => {
            const candidate = normalize(manga.title);
            return candidate.includes(normalized) || normalized.includes(candidate);
          });
        const result = match
          ? await getLatestChapters(match._id, 3, "all", true, item.title)
          : [];
        if (active) setChapters(result);
      } catch {
        if (active) setError(true);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [item.title, visible]);

  return (
    <section className="media-card__publications [margin-top:0.75rem] [border-top:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [padding-top:0.55rem] [&_h4]:[margin:0_0_0.35rem] [&_ul]:[display:grid] [&_ul]:[gap:0.3rem] [&_ul]:[margin:0] [&_ul]:[padding:0] [&_ul]:[list-style:none] [&_li]:[display:grid] [&_li]:[grid-template-columns:minmax(0,_1fr)_auto] [&_li]:[align-items:center] [&_li]:[gap:0.2rem_0.5rem] [&_li]:[font-size:0.78rem] [&_li_>_span]:[overflow:hidden] [&_li_>_span]:[text-overflow:ellipsis] [&_li_>_span]:[white-space:nowrap] [&_li_>_time]:[overflow:hidden] [&_li_>_time]:[text-overflow:ellipsis] [&_li_>_time]:[white-space:nowrap] [&_li_>_time]:[color:var(--app-muted)] [&_li_>_small]:[color:var(--app-muted)] [&_li_>_a]:[grid-column:2] [&_li_>_a]:[font-weight:600] [.light-novel-recent-grid_&]:[display:grid] [.light-novel-recent-grid_&]:[gap:0.15rem] [.light-novel-recent-grid_&]:[margin:0.35rem_0_0] [.light-novel-recent-grid_&]:[padding:0] [.light-novel-recent-grid_&]:[list-style:none] [.light-novel-recent-grid_&_li]:[min-width:0] max-[760px]:[.light-novel-recent-grid_&_h4]:[display:none] max-[760px]:[.light-novel-recent-grid_&]:[margin-top:0.25rem] max-[760px]:[.light-novel-recent-grid_&]:[border-top:0] max-[760px]:[.light-novel-recent-grid_&]:[padding-top:0] [.light-novel-recent-grid_&_li_>_a]:[grid-template-columns:auto_minmax(0,_1fr)_auto] max-[760px]:[.light-novel-recent-grid_&_li_>_a]:[grid-template-columns:minmax(0,_1fr)_auto] max-[760px]:[.light-novel-recent-grid_&_li_>_a_>_span:first-child]:[display:none] [.series-recent-grid_&_h4]:[display:none] [.series-recent-grid_&]:[margin-top:0] [.series-recent-grid_&]:[border-top:0] [.series-recent-grid_&]:[padding-top:0] [.media-grid--recent_&]:[margin-top:0.55rem] [.media-grid--recent_&]:[border-top:0] [.media-grid--recent_&]:[padding-top:0] [.media-grid--recent_&]:[font-size:0.72rem] [.media-grid--recent_&_h4]:[display:none] [.media-grid--recent_&_ul]:[gap:0.35rem]" ref={ref}>
      <h4>{t("chapters")}</h4>
      {!visible && <SkeletonBlock className="publication-skeleton [width:100%] [height:3.25rem] [margin-top:0.6rem] [border-radius:0.6rem]" />}
      {visible && chapters === null && !error && (
        <SkeletonBlock className="publication-skeleton [width:100%] [height:3.25rem] [margin-top:0.6rem] [border-radius:0.6rem]" />
      )}
      {error && <p role="status">{t("catalogUnavailable")}</p>}
      {chapters && chapters.length > 0 && (
        <ul className="!m-0 !w-full !list-none !p-0">
          {chapters.map((chapter, index) => {
            const translation =
              chapter.translations.find((value) =>
                value.language?.toLowerCase().startsWith("es"),
              ) ?? chapter.translations[0];
            if (!translation) return null;
            const number = chapter.number ?? "?";
            const routeChapterName = chapter.number ?? chapter.title ?? index + 1;
            const releaseDate =
              translation.date ??
              chapter.translations.find((value) => value.date)?.date;
            const relativeReleaseDate = relativeDate(
              releaseDate,
              i18n.resolvedLanguage ?? i18n.language,
            );
            const params = new URLSearchParams({
              type: category === "webtoons" ? "manhwa" : "manga",
              lang: translation.language ?? "en",
              chaptersPage: "1",
            });
            if (translation.provider) {
              params.set("provider", translation.provider);
              params.set("mangaId", translation.mangaId ?? "");
            }
            return (
              <li key={`${translation.id_chapter}-${index}`}>
                <Link
                  className={`media-card__chapter-link col-span-full grid w-full min-w-0 cursor-pointer !col-span-full grid-cols-[auto_minmax(0,1fr)_auto] items-center justify-items-start gap-1 rounded-lg px-1 py-1 text-left font-medium text-[var(--app-text)] no-underline transition-colors hover:bg-white/5 hover:text-[var(--app-primary)] focus-visible:bg-white/5 focus-visible:text-[var(--app-primary)] [.light-novel-recent-grid_&]:[padding:0.28rem_0.25rem] [.media-card__publications--manga_&_>_time]:[display:none] ${index === 0 ? "max-[760px]:[.light-novel-recent-grid_&_]:[color:var(--app-primary)]" : ""}`}
                  to={`/${encodeURIComponent(item.title)}/read/${encodeURIComponent(translation.id_chapter)}/${encodeURIComponent(String(routeChapterName))}?${params}`}
                >
                  <span className="media-card__chapter-chevron [color:var(--app-primary)]" aria-hidden="true">»</span>
                  <span className="media-card__chapter-title min-w-0 text-left [overflow:hidden] [font-weight:600] [text-overflow:ellipsis] [white-space:nowrap]">
                    {t("chapter", { number })}
                  </span>
                  {relativeReleaseDate && (
                    <time
                      className="text-right text-[0.7rem] font-normal text-[var(--app-muted)]"
                      dateTime={releaseDate}
                    >
                      {relativeReleaseDate}
                    </time>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function MangaFormatCatalog({ category }: { category: CatalogCategory }) {
  const { t, i18n } = useTranslation();
  const [catalogState, setCatalogState] = useState<{
    category: CatalogCategory;
    sections: CatalogData;
    errors: string[];
  } | null>(null);
  const loading = catalogState?.category !== category;
  const sections =
    catalogState?.category === category
      ? catalogState.sections
      : emptyCatalog;
  const errors =
    catalogState?.category === category ? catalogState.errors : [];
  const [showCatalog, setShowCatalog] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedGenre, setSelectedGenre] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");
  const [minimumScore, setMinimumScore] = useState("");
  const [sortOrder, setSortOrder] = useState("popular");
  const [page, setPage] = useState(1);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const categoryLabel = t(category);

  useEffect(() => {
    const updateScrollTopVisibility = () =>
      setShowScrollTop(window.scrollY > 320);
    updateScrollTopVisibility();
    window.addEventListener("scroll", updateScrollTopVisibility, {
      passive: true,
    });
    return () =>
      window.removeEventListener("scroll", updateScrollTopVisibility);
  }, []);

  useEffect(() => {
    let active = true;
    const sectionNames: MangaFormatSection[] =
      category === "webtoons"
        ? ["popular", "recent"]
        : ["popular", "recommended", "recent"];

    Promise.allSettled(
      sectionNames.map((section) => getPopularMangaFormat(category, section)),
    ).then((results) => {
      if (!active) return;
      const next = { ...emptyCatalog };
      const failures: string[] = [];
      results.forEach((result, index) => {
        const section = sectionNames[index];
        if (result.status === "fulfilled") {
          next[section] = result.value;
        } else {
          failures.push(
            result.reason instanceof Error
              ? result.reason.message
              : t("unknownError"),
          );
        }
      });
      setCatalogState({ category, sections: next, errors: failures });
    });

    return () => {
      active = false;
    };
  }, [category, t]);

  const recommended = useMemo(() => {
    if (sections.recommended.length > 0) return sections.recommended;
    const popularIds = new Set(sections.popular.map((item) => item.id));
    return sections.recent
      .filter((item) => !popularIds.has(item.id))
      .slice(0, pageSize);
  }, [sections.popular, sections.recent, sections.recommended]);
  const recent =
    sections.recent.length > 0 ? sections.recent : sections.popular;

  const catalog = useMemo(() => {
    const seen = new Set<number>();
    return [...sections.popular, ...recommended, ...recent].filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  }, [recent, recommended, sections.popular]);
  const availableGenres = useMemo(
    () =>
      [...new Set(catalog.flatMap((item) => item.genres ?? []))].sort((a, b) =>
        a.localeCompare(b, i18n.language),
      ),
    [catalog, i18n.language],
  );
  const filteredCatalog = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase(i18n.language);
    const filtered = catalog.filter((item) => {
      const matchesQuery = item.title
        .toLocaleLowerCase(i18n.language)
        .includes(normalizedQuery);
      const matchesGenre =
        !selectedGenre || item.genres?.includes(selectedGenre);
      const matchesStatus =
        !selectedStatus || item.statusCode === selectedStatus;
      const matchesScore =
        !minimumScore ||
        (item.averageScore ?? 0) >= Number(minimumScore);
      return matchesQuery && matchesGenre && matchesStatus && matchesScore;
    });

    if (sortOrder === "popular") {
      filtered.sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0));
    } else if (sortOrder === "recent") {
      filtered.sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
    } else if (sortOrder === "rating") {
      filtered.sort((a, b) => (b.averageScore ?? 0) - (a.averageScore ?? 0));
    } else if (sortOrder === "title") {
      filtered.sort((a, b) => a.title.localeCompare(b.title, i18n.language));
    }

    return filtered;
  }, [
    catalog,
    i18n.language,
    minimumScore,
    query,
    selectedGenre,
    selectedStatus,
    sortOrder,
  ]);
  const hasActiveFilters =
    query !== "" ||
    selectedGenre !== "" ||
    selectedStatus !== "" ||
    minimumScore !== "" ||
    sortOrder !== "popular";
  const totalPages = Math.ceil(filteredCatalog.length / pageSize);
  const catalogPage = filteredCatalog.slice(
    (page - 1) * pageSize,
    page * pageSize,
  );

  const renderCard = (
    item: ComingSoonMedia,
    horizontal = false,
  ) => {
    return (
      <MediaCard
        key={item.id}
        title={item.title}
        image={item.poster}
        horizontal={horizontal}
        posterOnly={!horizontal}
        to={`/${category === "webtoons" ? "webtoons" : "novelas"}/${item.id}`}
      >
        {horizontal && (
          <MangaFormatChapterPreview item={item} category={category} />
        )}
      </MediaCard>
    );
  };

  const renderCarousel = (
    section: MangaFormatSection,
    items: ComingSoonMedia[],
  ) => {
    const heading =
      section === "popular"
        ? t("popularContent", { category: categoryLabel })
        : section === "recommended"
          ? t("recommendations")
          : t("latestContent", { category: categoryLabel });
    return (
      <section className={"media-catalog__section [margin:1.4rem_0] [&_>_h2]:[margin:0_0_0.7rem] [&_>_h2]:[font-size:clamp(1rem,_1.5vw,_1.15rem)] [&_>_h2]:[font-weight:750] [&_>_h2]:[letter-spacing:-0.025em] [&_>_h2]:[display:flex] [&_>_h2]:[align-items:center] [&_>_h2]:[gap:0.7rem] [&_>_h2]:[margin-bottom:0.7rem] [&_>_h2::before]:[width:0.22rem] [&_>_h2::before]:[height:1.25rem] [&_>_h2::before]:[border-radius:999px] [&_>_h2::before]:[background:linear-gradient(var(--app-primary),_var(--app-secondary))] [&_>_h2::before]:[content:\"\"}] [border-radius:5px]"} key={section}>
        {items.length > 0 ? (
          <Carousel
            label={heading}
            heading={heading}
            previousLabel={t("carouselPrevious")}
            nextLabel={t("carouselNext")}
          >
            {items.map((item) => renderCard(item))}
          </Carousel>
        ) : (
          <div>
            <h2>{heading}</h2>
            <p>{t("noCategoryResults", { category: categoryLabel })}</p>
          </div>
        )}
      </section>
    );
  };

  return (
    <main className={"media-catalog [--surface:var(--app-surface)] [--text-primary:var(--app-text)] [--text-secondary:var(--app-muted)] [--primary:var(--app-primary)] [--secondary:var(--app-secondary)] [--highlight:var(--app-highlight)] [color:var(--text-primary)] [&_button]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_35%,_transparent)] [&_button]:[border-radius:0.5rem] [&_button]:[background:var(--app-surface)] [&_button]:[color:var(--app-text)] [&_button]:[padding:0.45rem_0.7rem] [&_select]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_35%,_transparent)] [&_select]:[border-radius:0.5rem] [&_select]:[background:var(--app-surface)] [&_select]:[color:var(--app-text)] [&_select]:[padding:0.45rem_0.7rem] [&_a]:[color:var(--app-primary)] [width:min(100%_-_3rem,_1500px)] [margin:0_auto] [padding:2.25rem_0_4rem] max-[600px]:[width:min(100%_-_1rem,_1440px)] max-[600px]:[padding-top:0.75rem] [&_[role=\"alert\"}]]:[border:1px_solid_color-mix(in_srgb,_var(--app-secondary)_30%,_transparent)] [&_[role=\"alert\"]]:[border-radius:0.8rem] [&_[role=\"alert\"]]:[padding:0.8rem_1rem] [&_[role=\"alert\"]]:[background:color-mix(in_srgb,_var(--app-secondary)_9%,_var(--app-surface))] max-[760px]:[width:min(100%_-_1.5rem,_1500px)] max-[760px]:[padding-top:1.25rem] [&_:focus-visible]:[outline:2px_solid_var(--app-primary)] [&_:focus-visible]:[outline-offset:2px]"}>
      <Seo
        title={t(`seoSections.${category}.title`)}
        description={t(`seoSections.${category}.description`)}
        pageType="CollectionPage"
        structuredData={{
          name: categoryLabel,
          description: t(`seoSections.${category}.description`),
        }}
        breadcrumbs={[
          { name: "OtakuVerse", path: "/" },
          {
            name: categoryLabel,
            path: category === "webtoons" ? "/webtoons" : "/novelas",
          },
        ]}
      />
      <h1 className="mb-3 text-3xl font-black tracking-tight">{categoryLabel}</h1>
      <p className="mb-6 max-w-3xl text-sm leading-6 text-[var(--app-muted)]">
        {t(`seoSections.${category}.intro`)}
      </p>
      {!showCatalog ? (
        <>
          <ComingSoonSection />
          {loading && <MediaGridSkeleton count={6} />}
          {errors.length > 0 && (
            <p role="status">{t("catalogSomeSectionsUnavailable")}</p>
          )}
          {!loading && (
            <>
              {renderCarousel("popular", sections.popular)}
              <section className={"media-catalog__section [margin:1.4rem_0] [&_>_h2]:[margin:0_0_0.7rem] [&_>_h2]:[font-size:clamp(1rem,_1.5vw,_1.15rem)] [&_>_h2]:[font-weight:750] [&_>_h2]:[letter-spacing:-0.025em] [&_>_h2]:[display:flex] [&_>_h2]:[align-items:center] [&_>_h2]:[gap:0.7rem] [&_>_h2]:[margin-bottom:0.7rem] [&_>_h2::before]:[width:0.22rem] [&_>_h2::before]:[height:1.25rem] [&_>_h2::before]:[border-radius:999px] [&_>_h2::before]:[background:linear-gradient(var(--app-primary),_var(--app-secondary))] [&_>_h2::before]:[content:\"\"}] [border-radius:5px]"}>
                <h2>{t("latestContent", { category: categoryLabel })}</h2>
                <div className="media-grid light-novel-recent-grid [display:grid] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:1rem] max-[1000px]:[grid-template-columns:repeat(2,_minmax(0,_1fr))] max-[760px]:[grid-template-columns:minmax(0,_1fr)] max-[760px]:[gap:0]">
                  {recent.slice(0, 30).map((item) => renderCard(item, true))}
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
              {category !== "webtoons" &&
                renderCarousel("recommended", recommended)}
            </>
          )}
        </>
      ) : (
        <>
          <button
            type="button"
            aria-label={t("backToSections")}
            className="media-catalog__back-button mb-4 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-white/5 text-xl transition hover:bg-white/10"
            onClick={() => setShowCatalog(false)}
          >
            <span aria-hidden="true">←</span>
          </button>
          <section id="format-catalog" className={"media-catalog__section [margin:1.4rem_0] [&_>_h2]:[margin:0_0_0.7rem] [&_>_h2]:[font-size:clamp(1rem,_1.5vw,_1.15rem)] [&_>_h2]:[font-weight:750] [&_>_h2]:[letter-spacing:-0.025em] [&_>_h2]:[display:flex] [&_>_h2]:[align-items:center] [&_>_h2]:[gap:0.7rem] [&_>_h2]:[margin-bottom:0.7rem] [&_>_h2::before]:[width:0.22rem] [&_>_h2::before]:[height:1.25rem] [&_>_h2::before]:[border-radius:999px] [&_>_h2::before]:[background:linear-gradient(var(--app-primary),_var(--app-secondary))] [&_>_h2::before]:[content:\"\"}] [border-radius:5px]"}>
            <h2>{t("allCategoryContent", { category: categoryLabel })}</h2>
            {errors.length > 0 && (
              <p role="status">{t("catalogSomeSectionsUnavailable")}</p>
            )}
            <div className="media-catalog__toolbar [background:var(--app-surface)] [color:var(--app-text)] [display:grid] [flex-wrap:wrap] [align-items:center] [gap:0.65rem] [margin:0_0_0.85rem] [&_button]:[border-color:color-mix(in_srgb,_var(--app-primary)_28%,_transparent)] [&_button]:[border-radius:0.75rem] [&_button]:[padding:0.65rem_0.95rem] [&_button]:[background:color-mix(in_srgb,_var(--app-primary)_10%,_var(--app-surface))] [&_button]:[font-weight:650] [&_button]:[transition:background-color_160ms_ease,_transform_160ms_ease] [&_button:hover]:[background:color-mix(in_srgb,_var(--app-primary)_22%,_var(--app-surface))] [&_button:hover]:[transform:translateY(-1px)] [grid-template-columns:minmax(10rem,_1.4fr)_repeat(4,_minmax(7rem,_1fr))] [&_>_button]:[min-height:2.8rem] max-[1050px]:[grid-template-columns:repeat(4,_minmax(0,_1fr))] max-[760px]:[grid-template-columns:repeat(2,_minmax(0,_1fr))] max-[760px]:[&_>_button]:[grid-column:1_/_-1] [border-radius:5px]">
              <div className="col-span-full flex w-full flex-wrap items-center gap-3">
              <label className="media-catalog__search w-full min-w-56 max-w-96 flex-1 [.media-catalog__toolbar.adult-catalog__toolbar_&]:[width:100%] [&_input]:[width:100%] [&_input]:[min-height:2.5rem] [&_input]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_24%,_transparent)] [&_input]:[border-radius:0.75rem] [&_input]:[padding:0.5rem_0.7rem] [&_input]:[background:var(--app-background)] [&_input]:[color:var(--app-text)] [.media-catalog__toolbar_&]:[width:min(100%,_22rem)] [&_input::placeholder]:[color:var(--app-muted)] max-[1050px]:[.media-catalog__toolbar_&]:[grid-column:1_/_-1] max-[760px]:[.media-catalog__toolbar.adult-catalog__toolbar_&]:[grid-column:1_/_-1] max-[760px]:[grid-column:1_/_-1]">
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
              <label className="media-catalog__quick-filter w-44 max-w-full flex-none [.media-catalog__toolbar_&]:[min-width:0]">
                <span className="sr-only">{t("sortCatalog")}</span>
                <select
                  className="!h-10 !w-full !min-w-0 !max-w-none"
                  aria-label={t("sortCatalog")}
                  value={sortOrder}
                  onChange={(event) => {
                    setSortOrder(event.target.value);
                    setPage(1);
                  }}
                >
                  <option value="popular">{t("sortPopularity")}</option>
                  <option value="recent">{t("sortRecent")}</option>
                  <option value="rating">{t("sortRating")}</option>
                  <option value="title">{t("sortTitle")}</option>
                </select>
              </label>
              <label className="media-catalog__quick-filter w-44 max-w-full flex-none [.media-catalog__toolbar_&]:[min-width:0]">
                <span className="sr-only">{t("status")}</span>
                <select
                  className="!h-10 !w-full !min-w-0 !max-w-none"
                  aria-label={t("status")}
                  value={selectedStatus}
                  onChange={(event) => {
                    setSelectedStatus(event.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">{t("allStatuses")}</option>
                  {statusFilterOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {t(option.label)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="media-catalog__quick-filter w-44 max-w-full flex-none [.media-catalog__toolbar_&]:[min-width:0]">
                <span className="sr-only">{t("filterByGenre")}</span>
                <select
                  className="!h-10 !w-full !min-w-0 !max-w-none"
                  aria-label={t("filterByGenre")}
                  value={selectedGenre}
                  onChange={(event) => {
                    setSelectedGenre(event.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">{t("allGenres")}</option>
                  {availableGenres.map((genre) => (
                    <option key={genre} value={genre}>
                      {genre}
                    </option>
                  ))}
                </select>
              </label>
              <label className="media-catalog__quick-filter w-44 max-w-full flex-none [.media-catalog__toolbar_&]:[min-width:0]">
                <span className="sr-only">{t("minimumScore")}</span>
                <select
                  className="!h-10 !w-full !min-w-0 !max-w-none"
                  aria-label={t("minimumScore")}
                  value={minimumScore}
                  onChange={(event) => {
                    setMinimumScore(event.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">{t("anyScore")}</option>
                  <option value="70">7+</option>
                  <option value="80">8+</option>
                  <option value="90">9+</option>
                </select>
              </label>
              {hasActiveFilters && (
                <button
                  type="button"
                  className="min-h-10 cursor-pointer"
                  onClick={() => {
                    setQuery("");
                    setSelectedGenre("");
                    setSelectedStatus("");
                    setMinimumScore("");
                    setSortOrder("popular");
                    setPage(1);
                  }}
                >
                  {t("clearFilters")}
                </button>
              )}
            </div>
            </div>
            <div className="media-grid media-grid--paged-catalog [display:grid] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:1rem] max-[1000px]:[grid-template-columns:repeat(2,_minmax(0,_1fr))] max-[520px]:[grid-template-columns:repeat(2,_minmax(0,_1fr))] [grid-template-columns:repeat(3,_minmax(0,_1fr))] max-[1000px]:[grid-template-columns:repeat(3,_minmax(0,_1fr))] max-[760px]:[grid-template-columns:repeat(2,_minmax(0,_1fr))]">
              {catalogPage.map((item) => renderCard(item))}
            </div>
            {catalogPage.length === 0 && (
              <p role="status">{t("noCatalogResults")}</p>
            )}
            {totalPages > 1 && (
              <nav
                className={"media-catalog__pagination [background:var(--app-surface)] [color:var(--app-text)] [display:flex] [flex-wrap:wrap] [align-items:center] [gap:0.65rem] [justify-content:center] [margin-top:1.5rem] [&_button[aria-current=\"page\"}]]:[font-weight:700] [&_button[aria-current=\"page\"]]:[outline:2px_solid_currentColor] [&_button]:[border-color:color-mix(in_srgb,_var(--app-primary)_28%,_transparent)] [&_button]:[border-radius:0.75rem] [&_button]:[padding:0.65rem_0.95rem] [&_button]:[background:color-mix(in_srgb,_var(--app-primary)_10%,_var(--app-surface))] [&_button]:[font-weight:650] [&_button]:[transition:background-color_160ms_ease,_transform_160ms_ease] [&_button:not(:disabled):hover]:[background:color-mix(in_srgb,_var(--app-primary)_22%,_var(--app-surface))] [&_button:not(:disabled):hover]:[transform:translateY(-1px)] [border-radius:5px]"}
                aria-label={t("catalogPagination")}
              >
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => {
                    setPage((current) => current - 1);
                    document.getElementById("format-catalog")?.scrollIntoView({
                      behavior: "smooth",
                      block: "start",
                    });
                  }}
                >
                  {t("previousPage")}
                </button>
                <span>{t("pageOf", { page, total: totalPages })}</span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => {
                    setPage((current) => current + 1);
                    document.getElementById("format-catalog")?.scrollIntoView({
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
        </>
      )}
      {showScrollTop && (
        <button
          type="button"
          className="fixed right-5 bottom-5 z-40 grid h-12 w-12 cursor-pointer place-items-center rounded-full border border-white/20 bg-[var(--app-primary)] text-2xl font-bold text-white shadow-xl transition hover:scale-105 hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--app-text)] max-[600px]:right-3 max-[600px]:bottom-4"
          aria-label={t("backToTop")}
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        >
          <span aria-hidden="true">↑</span>
        </button>
      )}
    </main>
  );
}

export default MangaFormatCatalog;
