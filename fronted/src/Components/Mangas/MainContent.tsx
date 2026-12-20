import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "../../navigation";
import type { MangaCategory } from "../../api/manga.api";
import type { Manga } from "../../interfaces/manga.interface";
import {
  useMangaCatalogQuery,
  useUnifiedMangaOverview,
} from "../../query/content";
import Carousel from "../Commun/Carousel";
import ComingSoonSection from "../Commun/ComingSoonSection";
import { MediaGridSkeleton } from "../Commun/LoadingSkeleton";
import MediaCard from "../Commun/MediaCard";
import { RecentMangaPublications } from "../Commun/RecentPublications";
import Seo from "../Commun/Seo";
import ViewAllButton from "../Commun/ViewAllButton";
import { filterMangasByCategoryAndAdult, hasChapters } from "../../api/manga.api";

const pageSize = 24;

// Class names for components
const h1ClassName = "mb-3 text-3xl font-black tracking-tight";
const featuredGenres = [
  { id: "fantasy", key: "catalogGenreFantasy", aliases: ["fantasy", "fantasía"] },
  { id: "action", key: "catalogGenreAction", aliases: ["action", "acción"] },
  {
    id: "science-fiction",
    key: "catalogGenreScienceFiction",
    aliases: ["sci-fi", "science fiction", "ciencia ficción"],
  },
  {
    id: "supernatural",
    key: "catalogGenreSupernatural",
    aliases: ["supernatural", "sobrenatural"],
  },
  { id: "isekai", key: "catalogGenreIsekai", aliases: ["isekai"] },
  { id: "comedy", key: "catalogGenreComedy", aliases: ["comedy", "comedia"] },
  { id: "romance", key: "catalogGenreRomance", aliases: ["romance"] },
  { id: "seinen", key: "catalogGenreSeinen", aliases: ["seinen"] },
  { id: "mystery", key: "catalogGenreMystery", aliases: ["mystery", "misterio"] },
  { id: "drama", key: "catalogGenreDrama", aliases: ["drama"] },
] as const;

function normalizeGenre(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function getMangaGenres(manga: Manga) {
  return [...(manga.genres ?? []), ...(manga.tags ?? [])]
    .map((genre) => genre.name ?? genre.tag)
    .filter((genre): genre is string => Boolean(genre))
    .slice(0, 4);
}

function getPageNumbers(currentPage: number, totalPages: number) {
  const count = Math.min(5, totalPages);
  const start = Math.min(
    Math.max(1, currentPage - 2),
    Math.max(1, totalPages - count + 1),
  );
  return Array.from({ length: count }, (_, index) => start + index);
}

function MangaCard({
  manga,
  category,
  language,
  compact = false,
  showChapters = false,
  onLanguagesAvailable,
}: {
  manga: Manga;
  category: MangaCategory;
  language: string;
  compact?: boolean;
  showChapters?: boolean;
  onLanguagesAvailable?: (mangaId: string, languages: string[]) => void;
}) {
  const { t } = useTranslation();
  const title = manga.title;
  const views = manga.stats_count?.views ?? manga.views;
  const showChapterPreview =
    showChapters && !manga._id.startsWith("allmanga-");
  const destination = `/${encodeURIComponent(manga.slug ?? manga._id)}/details/${encodeURIComponent(manga._id)}?type=${category}`;
  const genres = [...(manga.genres ?? []), ...(manga.tags ?? [])]
    .map((genre) => genre.name ?? genre.tag)
    .filter((genre, index, list): genre is string =>
      Boolean(genre) && list.indexOf(genre) === index,
    )
    .slice(0, 4);
  const description = manga.description
    ?.replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  const statusKey: Record<string, string> = {
    ongoing: "statusOngoing",
    completed: "statusCompleted",
    "on-hold": "statusHiatus",
    hiatus: "statusHiatus",
    cancelled: "statusCancelled",
  };
  const status = manga.status
    ? statusKey[manga.status.toLowerCase()]
      ? t(statusKey[manga.status.toLowerCase()])
      : manga.status
    : null;

  return (
    <MediaCard
      title={title}
      image={manga.thumbnail}
      to={destination}
      horizontal={compact}
      largePoster={false}
      hideTitle={false}
    >
      {!compact && (
        <p className="media-card__metadata [color:var(--app-muted)] [font-size:0.82rem] [.media-grid--recent:not(.series-recent-grid)_&]:[font-size:0.76rem]">
          {t(category)}
          {manga.originalLanguage && ` · ${manga.originalLanguage.toUpperCase()}`}
          {status && ` · ${status}`}
        </p>
      )}
      {!compact && description && (
        <p className="media-card__description [display:-webkit-box] [overflow:hidden] [color:var(--app-muted)] [-webkit-box-orient:vertical] [-webkit-line-clamp:3]">{description}</p>
      )}
      {!compact && genres.length > 0 && (
        <div className="media-card__genres [display:flex] [flex-wrap:wrap] [gap:0.3rem] [margin:0.45rem_0] [&_span]:[display:inline-block] [&_span]:[padding:0.15rem_0.4rem] [&_span]:[border-radius:999px] [&_span]:[background:color-mix(in_srgb,_var(--app-primary)_18%,_transparent)] [&_span]:[color:var(--app-text)] [&_span]:[font-size:0.75rem]">
          {genres.map((genre) => <span key={genre}>{genre}</span>)}
        </div>
      )}
      {!compact && manga.stars !== undefined && (
        <p className="media-card__metadata [color:var(--app-muted)] [font-size:0.82rem] [.media-grid--recent_&]:[font-size:0.76rem]">
          {t("score")}: {manga.stars}
        </p>
      )}
      {!compact && views !== undefined && (
        <p className="media-card__metadata [color:var(--app-muted)] [font-size:0.82rem] [.media-grid--recent_&]:[font-size:0.76rem]">
          {t("views")}: {new Intl.NumberFormat(language).format(views)}
        </p>
      )}
      {!compact && manga.updated_at && !Number.isNaN(new Date(manga.updated_at).getTime()) && (
        <p className="media-card__metadata [color:var(--app-muted)] [font-size:0.82rem] [.media-grid--recent_&]:[font-size:0.76rem]">
          {t("lastUpdated")}:{" "}
          {new Intl.DateTimeFormat(language, { dateStyle: "medium" }).format(
            new Date(manga.updated_at),
          )}
        </p>
      )}
      {showChapterPreview && (
        <RecentMangaPublications
          mangaId={manga._id}
          title={manga.slug ?? manga._id}
          category={category}
          language={language}
          onLanguagesAvailable={onLanguagesAvailable}
        />
      )}
    </MediaCard>
  );
}

function MainContent({ type: routeType }: { type: MangaCategory }) {
  const { t, i18n } = useTranslation();
  const [searchParams] = useSearchParams();
  const linkedSearchQuery = searchParams.get("search")?.trim() ?? "";
  const language = i18n.resolvedLanguage ?? "en";
  const category = routeType;

  const overviewQuery = useUnifiedMangaOverview(category);
  const overview = overviewQuery.data;
  const tags = overview.tags;
  const tagsError = overview.errors.tags ?? null;

  // Filter mangas by category and adult content rules
  const filteredMangas = useMemo(() => {
    if (!overview) return [];
    return filterMangasByCategoryAndAdult(overview.popular, category);
  }, [overview?.popular, category]);

  const [catalogCategory, setCatalogCategory] = useState<MangaCategory | null>(
    linkedSearchQuery ? category : null,
  );
  const [selectedGenreKeys, setSelectedGenreKeys] = useState<string[]>([]);
  const [selectedLanguage, setSelectedLanguage] = useState("");
  const [searchQuery, setSearchQuery] = useState(linkedSearchQuery);
  const [selectedStatus, setSelectedStatus] = useState("");
  const [minimumScore, setMinimumScore] = useState("");
  const [sortBy, setSortBy] = useState("popular");
  const [availableLanguagesById, setAvailableLanguagesById] = useState<
    Record<string, string[]>
  >({});
  const [page, setPage] = useState(1);
  const showCatalog =
    category !== null &&
    (catalogCategory === category || Boolean(linkedSearchQuery));
  const selectedTagIds = useMemo(
    () =>
      selectedGenreKeys.flatMap((genreKey) => {
        if (genreKey.startsWith("tag:")) return [genreKey.slice(4)];
        const featuredGenre = featuredGenres.find(
          (genre) => genre.id === genreKey,
        );
        if (!featuredGenre) return [];
        const tag = tags.find((item) =>
          featuredGenre.aliases.some(
            (alias) =>
              normalizeGenre(item.name ?? item.tag ?? "") ===
              normalizeGenre(alias),
          ),
        );
        return tag?.id_tags ? [tag.id_tags] : [];
      }),
    [selectedGenreKeys, tags],
  );
  const catalogQuery = useMangaCatalogQuery({
    category,
    page,
    limit: pageSize,
    tagIds: selectedTagIds,
    search: linkedSearchQuery,
    enabled: showCatalog,
  });
  const catalogData = useMemo(() => {
    if (!catalogQuery.data) return { mangas: [] as Manga[], page: null };
    if (catalogQuery.data.kind === "search") {
      return { mangas: catalogQuery.data.mangas, page: null };
    }
    return {
      mangas: catalogQuery.data.page.mangas,
      page: catalogQuery.data.page,
    };
  }, [catalogQuery.data]);
  const popularMangas = filteredMangas;
  const popularError = overview?.errors?.popular ?? null;
  const popularLoading = overviewQuery.isPending;
  const recommendedMangas = useMemo(() => {
    if (!overview) return [];
    return filterMangasByCategoryAndAdult(overview.recommended, category);
  }, [overview?.recommended, category]);
  const recommendationsError = overview?.errors?.recommended ?? null;
  const recommendationsLoading = overviewQuery.isPending;
  const recentMangas = useMemo(() => {
    if (!overview) return [];
    return filterMangasByCategoryAndAdult(overview.latest, category);
  }, [overview?.latest, category]);
  const latestError = overview?.errors?.latest ?? null;
  const latestLoading = overviewQuery.isPending;
  const catalogPage = catalogData.page;
  const catalogError =
    catalogQuery.error instanceof Error
      ? catalogQuery.error.message
      : null;
  const catalogLoading =
    catalogQuery.isPending || catalogQuery.isFetching;
  const catalogMangas = catalogData.mangas;
  const reportAvailableLanguages = useCallback(
    (mangaId: string, languages: string[]) => {
      setAvailableLanguagesById((current) => {
        const previous = current[mangaId];
        if (
          previous &&
          previous.length === languages.length &&
          previous.every((languageCode) => languages.includes(languageCode))
        ) {
          return current;
        }
        return { ...current, [mangaId]: languages };
      });
    },
    [],
  );

  if (!category) {
    return (
      <main className={"media-catalog [--surface:var(--app-surface)] [--text-primary:var(--app-text)] [--text-secondary:var(--app-muted)] [--primary:var(--app-primary)] [--secondary:var(--app-secondary)] [--highlight:var(--app-highlight)] [color:var(--text-primary)] [&_button]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_35%,_transparent)] [&_button]:[border-radius:0.5rem] [&_button]:[background:var(--app-surface)] [&_button]:[color:var(--app-text)] [&_button]:[padding:0.45rem_0.7rem] [&_select]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_35%,_transparent)] [&_select]:[border-radius:0.5rem] [&_select]:[background:var(--app-surface)] [&_select]:[color:var(--app-text)] [&_select]:[padding:0.45rem_0.7rem] [&_a]:[color:var(--app-primary)] [width:min(100%_-_3rem,_1500px)] [margin:0_auto] [padding:2.25rem_0_4rem] max-[600px]:[width:min(100%_-_1rem,_1440px)] max-[600px]:[padding-top:0.75rem] [&_[role=\"alert\"}]]:[border:1px_solid_color-mix(in_srgb,_var(--app-secondary)_30%,_transparent)] [&_[role=\"alert\"]]:[border-radius:0.8rem] [&_[role=\"alert\"]]:[padding:0.8rem_1rem] [&_[role=\"alert\"]]:[background:color-mix(in_srgb,_var(--app-secondary)_9%,_var(--app-surface))] max-[760px]:[width:min(100%_-_1.5rem,_1500px)] max-[760px]:[padding-top:1.25rem] [&_:focus-visible]:[outline:2px_solid_var(--app-primary)] [&_:focus-visible]:[outline-offset:2px]"}>
        <Seo
          title={t("notFoundTitle")}
          description=""
          noIndex
        />
        {(routeType === "webtoons" || routeType === "novelas") && (
          <ComingSoonSection />
        )}
        <p>{t("unsupportedCategory")}</p>
      </main>
    );
  }

  const pageNumbers = getPageNumbers(
    page,
    catalogPage?.totalPages ?? 0,
  );
  const currentCatalogIds = new Set(catalogMangas.map((manga) => manga._id));
  const availableLanguages = [
    ...new Set(
      Object.entries(availableLanguagesById)
        .filter(([mangaId]) => currentCatalogIds.has(mangaId))
        .flatMap(([, languages]) => languages),
    ),
  ].sort();
  const visibleCatalogMangas = catalogMangas.filter(
    (manga) =>
      !selectedLanguage ||
      availableLanguagesById[manga._id] === undefined ||
      availableLanguagesById[manga._id].includes(selectedLanguage),
  );
  const featuredGenreTags = featuredGenres.map((genre) => ({
    ...genre,
    tag: tags.find((tag) =>
      genre.aliases.some((alias) =>
        normalizeGenre(tag.name ?? tag.tag ?? "") === normalizeGenre(alias),
      ),
    ),
    count: catalogMangas.filter((manga) =>
      getMangaGenres(manga).some((name) =>
        genre.aliases.some((alias) => normalizeGenre(name) === normalizeGenre(alias)),
      ),
    ).length,
  }));
  const featuredTagIds = new Set(
    featuredGenreTags
      .map((genre) => genre.tag?.id_tags)
      .filter((id): id is string => Boolean(id)),
  );
  const genreFilterOptions = [
    ...featuredGenreTags.map((genre) => ({
      id: genre.id,
      label: t(genre.key),
    })),
    ...tags
      .filter((tag) => tag.id_tags && !featuredTagIds.has(tag.id_tags))
      .map((tag) => ({
        id: `tag:${tag.id_tags}`,
        label: tag.name ?? tag.tag ?? "",
      })),
  ];
  const selectedGenreLabels = selectedGenreKeys.map((key) => {
    const featuredGenre = featuredGenreTags.find((genre) => genre.id === key);
    if (featuredGenre) return t(featuredGenre.key);
    const tag = tags.find((item) => `tag:${item.id_tags}` === key);
    return tag?.name ?? tag?.tag ?? key;
  });
  const filteredCatalogMangas = visibleCatalogMangas.filter(
    (manga) => {
      const matchesQuery = manga.title
        .toLocaleLowerCase(language)
        .includes(searchQuery.trim().toLocaleLowerCase(language));
      const matchesStatus =
        !selectedStatus ||
        manga.status?.toLowerCase() === selectedStatus;
      const matchesScore =
        !minimumScore || (manga.stars ?? 0) >= Number(minimumScore);
      const mangaGenres = getMangaGenres(manga);
      const matchesAllGenres = selectedGenreKeys.every((genreKey) => {
        const featuredGenre = featuredGenreTags.find(
          (genre) => genre.id === genreKey,
        );
        const selectedTag = tags.find(
          (tag) => `tag:${tag.id_tags}` === genreKey,
        );
        const names = featuredGenre?.aliases ?? [
          selectedTag?.name ?? selectedTag?.tag ?? "",
        ];
        return mangaGenres.some((name) =>
          names.some(
            (genreName) =>
              genreName &&
              normalizeGenre(name) === normalizeGenre(genreName),
          ),
        );
      });
      return matchesQuery && matchesStatus && matchesScore && matchesAllGenres;
    }
  )
    .sort((first, second) => {
      const firstViews = first.stats_count?.views ?? first.views ?? 0;
      const secondViews = second.stats_count?.views ?? second.views ?? 0;
      return secondViews - firstViews;
    });
  const pageNumbers = getPageNumbers(
    page,
    catalogPage?.totalPages ?? 0,
  );

  return (
    <main className={"media-catalog [--surface:var(--app-surface)] [--text-primary:var(--app-text)] [--text-secondary:var(--app-muted)] [--primary:var(--app-primary)] [--secondary:var(--app-secondary)] [--highlight:var(--app-highlight)] [color:var(--text-primary)] [&_button]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_35%,_transparent)] [&_button]:[border-radius:0.5rem] [&_button]:[background:var(--app-surface)] [&_button]:[color:var(--app-text)] [&_button]:[padding:0.45rem_0.7rem] [&_select]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_35%,_transparent)] [&_select]:[border-radius:0.5rem] [&_select]:[background:var(--app-surface)] [&_select]:[color:var(--app-text)] [&_select]:[padding:0.45rem_0.7rem] [&_a]:[color:var(--app-primary)] [width:min(100%_-_3rem,_1500px)] [margin:0_auto] [padding:2.25rem_0_4rem] max-[600px]:[width:min(100%_-_1rem,_1440px)] max-[600px]:[padding-top:0.75rem] [&_[role=\"alert\"}]]:[border:1px_solid_color-mix(in_srgb,_var(--app-secondary)_30%,_transparent)] [&_[role=\"alert\"]]:[border-radius:0.8rem] [&_[role=\"alert\"]]:[padding:0.8rem_1rem] [&_[role=\"alert\"]]:[background:color-mix(in_srgb,_var(--app-secondary)_9%,_var(--app-surface))] max-[760px]:[width:min(100%_-_1.5rem,_1500px)] max-[760px]:[padding-top:1.25rem] [&_:focus-visible]:[outline:2px_solid_var(--app-primary)] [&_:focus-visible]:[outline-offset:2px]"}>
      <Seo
        title={t(`seoSections.${category}.title`)}
        description={t(`seoSections.${category}.description`)}
        pageType="CollectionPage"
        noIndex={Boolean(linkedSearchQuery)}
        structuredData={{
          name: t(category),
          description: t(`seoSections.${category}.description`),
        }}
        breadcrumbs={[
          { name: "OtakuVerse", path: "/" },
          { name: t(category), path: `/${category}` },
        ]}
      />
      <h1 className={h1ClassName}>{t(category)}</h1>
      <p className="mb-6 max-w-3xl text-sm leading-6 text-[var(--app-muted)]">
        {t(`seoSections.${category}.intro`)}
      </p>
      {!showCatalog ? (
        <main className={"media-catalog [--surface:var(--app-surface)] [--text-primary:var(--app-text)] [--text-secondary:var(--app-muted)] [--primary:var(--app-primary)] [--secondary:var(--app-secondary)] [--highlight:var(--app-highlight)] [color:var(--text-primary)] [&_button]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_35%,_transparent)] [&_button]:[border-radius:0.5rem] [&_button]:[background:var(--app-surface)] [&_button]:[color:var(--app-text)] [&_button]:[padding:0.45rem_0.7rem] [&_button]:[border-radius:0.5rem] [&_button]:[color:var(--app-text)] [&_button]:[padding:0.45rem_0.7rem] [&_select]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_35%,_transparent)] [&_select]:[border-radius:0.5rem] [&_select]:[background:var(--app-surface)] [&_select]:[color:var(--app-text)] [&_select]:[padding:0.45rem_0.7rem] [&_select]:[padding:0.45rem_0.7rem] [&_button]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_35%,_transparent)] [&_button]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_button]:[color:var(--app-primary)] [&_button]:[padding:0.45rem_0.7rem] [&_select]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_35%,_transparent)] [&_select]:[border-radius:0.5rem] [&_select]:[background:var(--app-surface)] [&_select]:[color:var(--app-text)] [&_select]:[padding:0.45rem_0.7rem]">
          <Seo
            title={t(`seoSections.${category}.title`)}
            description={t(`seoSections.${category}.description`)}
            pageType="CollectionPage"
            noIndex={Boolean(linkedSearchQuery)}
          />
          <h1 className={h1ClassName}>{t(category)}</h1>
          <p className="mb-6 max-w-3xl text-sm leading-6 text-[var(--app-muted)]">
            {t(`seoSections.${category}.intro`)}
          </p>
        </main>
      )}
      <hr className="my-6" />
      <h2 className="text-xl font-bold text-[var(--app-primary)] mb-4">{t("catalog")}</h2>
      <Seo
        title={t(`seoSections.${category}.title`)}
        description={t(`seoSections.${category}.description`)}
        pageType="CollectionPage"
        noIndex={Boolean(linkedSearchQuery)}
      />
      <p className="mb-6 max-w-3xl text-sm leading-6 text-[var(--app-muted)]">
        {t(`seoSections.${category}.intro`)}
      </p>

      <section className="mt-3 w-full min-w-0 border-t border-white/10 pt-2 text-left [&_h4]:mb-2 [&_h4]:text-left [&_h4]:font-semibold [.series-recent-grid_&]:mt-0 [.series-recent-grid_&]:border-t-0 [.series-recent-grid_&]:pt-0 [.media-grid--recent_&]:mt-2 [.media-grid--recent_&]:border-t-0 [.media-grid--recent_&]:pt-0">
        <h2 className="text-xl font-black tracking-tight">{t("popularContent", { category: t(category) })}</h2>
        {popularLoading && <MediaGridSkeleton count={8} />}
        {popularError && (
          <p role="status">{t("catalogUnavailable")}</p>
        )}
        {!popularLoading && !popularError && popularMangas.length === 0 && (
          <p>{t("noPopularContent")}</p>
        )}
        <Carousel
          label={t("popularContent", { category: t(category) })}
          heading={t("popularContent", { category: t(category) })}
          previousLabel={t("carouselPrevious")}
          nextLabel={t("carouselNext")}
          wide
        >
          {popularMangas.map(renderMangaWithChapters)}
        </Carousel>
      </section>

      <section className={"media-catalog__section rounded-3xl border border-white/10 bg-[var(--app-surface)]/65 p-5 shadow-xl shadow-black/10 max-[600px]:rounded-2xl max-[600px]:p-3 [margin:1.4rem_0] [&_>_h2]:[margin:0_0_0.7rem] [&_>_h2]:[font-size:clamp(1rem,_1.5vw,_1.15rem)] [&_>_h2]:[font-weight:750] [&_>_h2]:[letter-spacing:-0.025em] [&_>_h2]:[display:flex] [&_>_h2]:[align-items:center] [&_>_h2]:[gap:0.7rem] [&_>_h2]:[margin-bottom:0.7rem] [&_>_h2::before]:[width:0.22rem] [&_>_h2::before]:[height:1.25rem] [&_>_h2::before]:[border-radius:999px] [&_>_h2::before]:[background:linear-gradient(var(--app-primary),_var(--app-secondary))] [&_>_h2::before]:[content:\"\"}] [border-radius:5px]"}>
        <h2 className="mb-5 text-2xl font-black tracking-tight">{t("latestContent", { category: t(category) })}</h2>
        {latestLoading && <MediaGridSkeleton count={8} />}
        {latestError && (
          <p role="status">{t("catalogUnavailable")}</p>
        )}
        {!latestLoading && !latestError && recentMangas.length === 0 && (
          <p>{t("noCatalogResults")}</p>
        )}
        <div className="media-grid media-grid--recent [display:grid] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:1rem] max-[1000px]:[grid-template-columns:repeat(2,_minmax(0,_1fr))] max-[520px]:[grid-template-columns:repeat(2,_minmax(0,_1fr))] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:1rem] max-[760px]:[grid-template-columns:minmax(0,_1fr)] max-[520px]:[gap:0.75rem] max-[520px]:[grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:1rem] max-[760px]:[gap:0.75rem]">
          {recentMangas.map(renderMangaWithChapters)}
        </div>
        <ViewAllButton
          onClick={() => {
            setPage(1);
            setSelectedGenreKeys([]);
            setSelectedLanguage("");
            setSearchQuery("");
            setSelectedStatus("");
            setMinimumScore("");
            setCatalogCategory(category);
          }}
        >
          {t("viewAll")}
        </ViewAllButton>
      </section>

      <section className={"media-catalog__section rounded-3xl border border-white/10 bg-[var(--app-surface)]/65 p-5 shadow-xl shadow-black/10 max-[600px]:rounded-2xl max-[600px]:p-3 [margin:1.4rem_0] [&_>_h2]:[margin:0_0_0.7rem] [&_>_h2]:[font-size:clamp(1rem,_1.5vw,_1.15rem)] [&_>_h2]:[font-weight:750] [&_>_h2]:[letter-spacing:-0.025em] [&_>_h2]:[display:flex] [&_>_h2]:[align-items:center] [&_>_h2]:[gap:0.7rem] [&_>_h2]:[margin-bottom:0.7rem] [&_>_h2::before]:[width:0.22rem] [&_>_h2::before]:[height:1.25rem] [&_>_h2::before]:[border-radius:999px] [&_>_h2::before]:[background:linear-gradient(var(--app-primary),_var(--app-secondary))] [&_>_h2::before]:[content:\"\"}] [border-radius:5px]"}>
        <h2 className="mb-5 text-2xl font-black tracking-tight">{t("recommendations")}</h2>
        {recommendationsLoading && <MediaGridSkeleton count={8} />}
        {recommendationsError && (
          <p role="status">{t("catalogUnavailable")}</p>
        )}
        {!recommendationsLoading &&
          !recommendationsError &&
          recommendedMangas.length === 0 && (
            <p>{t("noRecommendations")}</p>
          )}
        <Carousel
          label={t("recommendations")}
          heading={t("recommendations")}
          previousLabel={t("carouselPrevious")}
          nextLabel={t("carouselNext")}
        >
          {recommendedMangas.map(renderMangaWithChapters)}
        </Carousel>
      </section>
    </main>
  );
}

export default MainContent;