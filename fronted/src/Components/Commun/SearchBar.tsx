import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { assetUrl } from "../../assets";
import { Link, useLocation } from "../../navigation";
import { searchMangas, type MangaCategory } from "../../api/manga.api";
import { searchSeries } from "../../api/series.api";
import { useAdultAccess } from "./AdultAccessContext";
import type { Manga } from "../../interfaces/manga.interface";
import type { Series } from "../../interfaces/Series.interface";

const themes = [
  { id: "dark-anime", label: "themeDarkAnime" },
  { id: "sakura-night", label: "themeSakuraNight" },
  { id: "ocean-blue", label: "themeOceanBlue" },
  { id: "paper-manga", label: "themePaperManga" },
] as const;
type ThemeId = (typeof themes)[number]["id"];

function isThemeId(value: string | null): value is ThemeId {
  return themes.some((theme) => theme.id === value);
}

function getSavedTheme(): ThemeId {
  const savedTheme = window.localStorage.getItem("otakuverse-theme");
  return isThemeId(savedTheme) ? savedTheme : "dark-anime";
}

interface SearchResult {
  id: string;
  title: string;
  image?: string | null;
  category: string;
  to: string;
}

interface SearchState {
  results: SearchResult[];
  error: string | null;
}

const pageSections = [
  { to: "/animes", label: "anime" },
  { to: "/manga", label: "manga" },
  { to: "/manhwa", label: "manhwa" },
  { to: "/manhua", label: "manhua" },
  { to: "/comics", label: "comics" },
  { to: "/webtoons", label: "webtoons" },
  { to: "/novelas", label: "lightNovels" },
  { to: "/adulto", label: "adultCategory" },
] as const;

const pageSectionsByType: Record<string, (typeof pageSections)[number]["label"]> = {
  anime: "anime",
  manga: "manga",
  manhwa: "manhwa",
  manhua: "manhua",
  comics: "comics",
  webtoons: "webtoons",
  lightNovels: "lightNovels",
  adult: "adultCategory",
};

function getPageSectionLabel(
  pathname: string,
  sectionType: string | null,
  returnTo: string | null,
) {
  const route = pathname.includes("/read/") && returnTo ? returnTo : pathname;
  const section = pageSections.find(
    (item) => route === item.to || route.startsWith(`${item.to}/`),
  );
  return section?.label ?? pageSectionsByType[sectionType ?? ""] ?? "home";
}

function getMangaCategory(manga: Manga): MangaCategory {
  const language = manga.originalLanguage?.toLowerCase();
  if (language === "ko" || language === "kr") return "manhwa";
  if (language === "zh" || language === "cn") return "manhua";
  if (language === "en") return "comics";
  return "manga";
}

function getSeriesTitle(series: Series, language: string) {
  if (language.startsWith("ja")) {
    return series.title.native ?? series.title.romaji ?? series.title.english;
  }
  if (language.startsWith("en")) {
    return series.title.english ?? series.title.romaji ?? series.title.native;
  }
  return series.title.romaji ?? series.title.english ?? series.title.native;
}

function errorMessage(cause: unknown, fallback: string) {
  return cause instanceof Error ? cause.message : fallback;
}

function SearchBar({
  sidebarOpen,
  onToggleSidebar,
  mobileMenuOpen,
  onToggleMobileMenu,
}: {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  mobileMenuOpen: boolean;
  onToggleMobileMenu: () => void;
}) {
  const { t, i18n } = useTranslation();
  const { pathname, search } = useLocation();
  const searchParams = new URLSearchParams(search);
  const adultAccessConfirmed = useAdultAccess();
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [theme, setTheme] = useState<ThemeId>(getSavedTheme);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const language = i18n.resolvedLanguage ?? "en";
  const trimmedQuery = query.trim();
  const pageSectionLabel = getPageSectionLabel(
    pathname,
    searchParams.get("type"),
    searchParams.get("returnTo"),
  );
  const loadSearch = useCallback(async (): Promise<SearchState> => {
    const tasks: Promise<SearchResult[]>[] = [
      searchSeries(debouncedQuery, 1, 50).then((page) =>
        page.results.map((series) => {
          const title =
            getSeriesTitle(series, language) ?? `Series ${series.id}`;
          return {
            id: `anime-${series.id}`,
            title,
            image: series.coverImage?.extraLarge ?? series.coverImage?.large,
            category: "animeSeries",
            to: `/animes/${encodeURIComponent(title)}/series/${series.id}`,
          };
        }),
      ),
      searchMangas(
        debouncedQuery,
        1,
        100,
        adultAccessConfirmed,
      ).then((mangas) =>
        mangas.map((manga) => {
          const category = manga.is18plus
            ? "adult"
            : getMangaCategory(manga);
          return {
            id: `manga-${manga._id}`,
            title: manga.title,
            image: manga.thumbnail,
            category:
              category === "adult" ? "adultCategory" : category,
            to: `/${encodeURIComponent(manga.slug ?? manga._id)}/details/${encodeURIComponent(manga._id)}?type=${category}`,
          };
        }),
      ),
    ];
    const resultsBySource: SearchResult[][] = tasks.map(() => []);
    const errors: string[] = [];
    await Promise.all(
      tasks.map(async (task, index) => {
        try {
          resultsBySource[index] = await task;
        } catch (cause) {
          errors.push(errorMessage(cause, t("unknownError")));
        }
      }),
    );
    return {
      results: resultsBySource.flat(),
      error:
        errors.length > 0
          ? t("searchPartialError", { detail: errors.join("; ") })
          : null,
    };
  }, [adultAccessConfirmed, debouncedQuery, language, t]);
  const searchQuery = useQuery({
    queryKey: [
      "global-search",
      debouncedQuery,
      adultAccessConfirmed,
      language,
    ],
    queryFn: loadSearch,
    enabled: debouncedQuery.length >= 2,
  });
  const searchState = useMemo<SearchState>(
    () => ({
      results: searchQuery.data?.results ?? [],
      error: searchQuery.data?.error ?? null,
    }),
    [searchQuery.data],
  );
  const loading =
    searchQuery.isFetching || trimmedQuery !== debouncedQuery;

  const openSearchDialog = () => {
    dialogRef.current?.showModal();
  };

  const closeSearchDialog = () => {
    dialogRef.current?.close();
  };

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("otakuverse-theme", theme);
  }, [theme]);

  useEffect(() => {
    const timer = window.setTimeout(
      () => setDebouncedQuery(trimmedQuery),
      300,
    );
    return () => window.clearTimeout(timer);
  }, [trimmedQuery]);

  return (
    <div className="aetheria-topbar border-b border-white/10 px-6 py-3 max-[760px]:px-3 max-[760px]:[width:100%] max-[760px]:[max-width:100%] max-[760px]:[min-width:0] [display:flex] [align-items:center] [gap:0.9rem] max-[1150px]:[flex-wrap:wrap] max-[760px]:[display:grid] max-[760px]:[grid-template-columns:minmax(0,_1fr)_2.5rem] max-[760px]:[grid-template-areas:'title_menu'_'search_search'_'settings_settings'] max-[760px]:[gap:0.65rem] max-[360px]:[gap:0.4rem]">
      <button
        className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/10 bg-[var(--app-background)] text-lg text-[var(--app-text)] transition hover:border-[var(--app-primary)] hover:text-[var(--app-primary)] max-[760px]:hidden"
        type="button"
        aria-label={sidebarOpen ? t("closeSidebar") : t("openSidebar")}
        aria-expanded={sidebarOpen}
        onClick={onToggleSidebar}
      >
        <svg
          className="h-5 w-5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          {sidebarOpen ? (
            <path d="m6 6 12 12M18 6 6 18" />
          ) : (
            <path d="M4 6h16M4 12h16M4 18h16" />
          )}
        </svg>
      </button>
      <div className="aetheria-topbar__page-title hidden min-w-0 flex-row items-center gap-2 max-[760px]:[grid-area:title] max-[760px]:[display:flex]">
        <img
          className="h-9 w-9 shrink-0 object-contain"
          src={assetUrl("/otakuverse-mark.webp")}
          alt=""
          aria-hidden="true"
          width={72}
          height={54}
        />
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-xs font-semibold tracking-wide text-[var(--app-muted)]">
            OtakuVerse
          </span>
          <span className="truncate text-base font-bold text-[var(--app-text)]">
            {t(pageSectionLabel)}
          </span>
        </div>
      </div>
      <button
        className="hidden h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/10 bg-[var(--app-background)] text-lg text-[var(--app-text)] transition hover:border-[var(--app-primary)] hover:text-[var(--app-primary)] max-[760px]:[grid-area:menu] max-[760px]:grid"
        type="button"
        aria-label={mobileMenuOpen ? t("closeSidebar") : t("openSidebar")}
        aria-expanded={mobileMenuOpen}
        aria-controls="mobile-navigation"
        onClick={onToggleMobileMenu}
      >
        <svg
          className="h-6 w-6"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          {mobileMenuOpen ? (
            <path d="m6 6 12 12M18 6 6 18" />
          ) : (
            <path d="M4 6h16M4 12h16M4 18h16" />
          )}
        </svg>
      </button>
      <div className="aetheria-topbar__settings [display:flex] [align-items:center] [flex:0_0_auto] [gap:0.65rem] max-[1150px]:[margin-left:auto] max-[760px]:[grid-area:settings] max-[760px]:[width:100%] max-[760px]:[margin-left:0] max-[760px]:[gap:0.5rem]">
        <label className="aetheria-topbar__setting [display:grid] [min-width:11rem] [grid-template-columns:auto_auto_minmax(0,_1fr)] [align-items:center] [gap:0.55rem] [border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [border-radius:5px] [padding:0.4rem_0.65rem] [background:color-mix(in_srgb,_var(--app-background)_55%,_transparent)] [&_>_span]:[color:var(--app-muted)] [&_>_span]:[font-size:0.72rem] [&_>_span]:[font-weight:650] [&_>_span]:[white-space:nowrap] [&_select]:[width:100%] [&_select]:[min-width:0] [&_select]:[border:0] [&_select]:[padding:0.35rem_0.1rem] [&_select]:[background:transparent] [&_select]:[color:var(--app-text)] [&_select]:[font-size:0.82rem] [&_select:focus-visible]:[outline:2px_solid_var(--app-primary)] [&_select:focus-visible]:[outline-offset:2px] max-[760px]:[min-width:0] max-[760px]:[flex:1] max-[760px]:[grid-template-columns:auto_minmax(0,_1fr)] max-[760px]:[gap:0.35rem] max-[760px]:[padding:0.3rem_0.45rem] max-[760px]:[&_>_span]:[display:none]">
          <svg
            className="aetheria-topbar__icon [width:1.1rem] [height:1.1rem] [flex:0_0_auto] [color:var(--app-primary)]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" />
          </svg>
          <span>{t("appLanguage")}</span>
          <select
            value={i18n.resolvedLanguage?.startsWith("es") ? "es" : "en"}
            onChange={(event) => void i18n.changeLanguage(event.target.value)}
            aria-label={t("appLanguage")}
          >
            <option value="es">{t("spanish")}</option>
            <option value="en">{t("english")}</option>
          </select>
        </label>
        <label className="aetheria-topbar__setting [display:grid] [min-width:11rem] [grid-template-columns:auto_auto_minmax(0,_1fr)] [align-items:center] [gap:0.55rem] [border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [border-radius:5px] [padding:0.4rem_0.65rem] [background:color-mix(in_srgb,_var(--app-background)_55%,_transparent)] [&_>_span]:[color:var(--app-muted)] [&_>_span]:[font-size:0.72rem] [&_>_span]:[font-weight:650] [&_>_span]:[white-space:nowrap] [&_select]:[width:100%] [&_select]:[min-width:0] [&_select]:[border:0] [&_select]:[padding:0.35rem_0.1rem] [&_select]:[background:transparent] [&_select]:[color:var(--app-text)] [&_select]:[font-size:0.82rem] [&_select:focus-visible]:[outline:2px_solid_var(--app-primary)] [&_select:focus-visible]:[outline-offset:2px] max-[760px]:[min-width:0] max-[760px]:[flex:1] max-[760px]:[grid-template-columns:auto_minmax(0,_1fr)] max-[760px]:[gap:0.35rem] max-[760px]:[padding:0.3rem_0.45rem] max-[760px]:[&_>_span]:[display:none]" title={t("appearanceSettings")}>
          <svg
            className="aetheria-topbar__icon [width:1.1rem] [height:1.1rem] [flex:0_0_auto] [color:var(--app-primary)]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 3a9 9 0 0 0 0 18h1.25a1.75 1.75 0 0 0 0-3.5h-.75a1.75 1.75 0 0 1 0-3.5H15a6 6 0 0 0 6-6C21 5.57 17.97 3 12 3Z" />
            <circle cx="7.5" cy="10.5" r=".75" fill="currentColor" stroke="none" />
            <circle cx="10" cy="7" r=".75" fill="currentColor" stroke="none" />
            <circle cx="14.5" cy="6.75" r=".75" fill="currentColor" stroke="none" />
          </svg>
          <select
            value={theme}
            onChange={(event) =>
              setTheme(
                isThemeId(event.target.value) ? event.target.value : "dark-anime",
              )
            }
            aria-label={t("appearanceSettings")}
          >
            {themes.map((option) => (
              <option key={option.id} value={option.id}>
                {t(option.label)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <button
        className="aetheria-topbar__search-button [display:grid] [width:2.75rem] [height:2.75rem] [flex:0_0_auto] [margin-left:auto] [place-items:center] [border:1px_solid_color-mix(in_srgb,_var(--app-muted)_24%,_transparent)] [border-radius:5px] [background:transparent] [color:var(--app-muted)] [cursor:pointer] [transition:color_160ms_ease,_border-color_160ms_ease,_background-color_160ms_ease] [&:hover]:[border-color:var(--app-primary)] [&:hover]:[background:color-mix(in_srgb,_var(--app-primary)_10%,_transparent)] [&:hover]:[color:var(--app-primary)] [&:focus-visible]:[border-color:var(--app-primary)] [&:focus-visible]:[background:color-mix(in_srgb,_var(--app-primary)_10%,_transparent)] [&:focus-visible]:[color:var(--app-primary)] [&_svg]:[width:1.25rem] [&_svg]:[height:1.25rem] max-[760px]:[grid-area:search] max-[760px]:[display:flex] max-[760px]:[width:100%] max-[760px]:[height:2.75rem] max-[760px]:[margin-left:0] max-[760px]:[justify-content:flex-start] max-[760px]:[gap:0.65rem] max-[760px]:[padding:0_0.85rem]"
        type="button"
        aria-label={t("searchPlaceholder")}
        title={t("searchPlaceholder")}
        onClick={openSearchDialog}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <span className="sr-only max-[760px]:not-sr-only">
          {t("searchPlaceholder")}
        </span>
      </button>
      <dialog
        ref={dialogRef}
        className="global-search-dialog [position:fixed] [top:50%] [left:50%] [width:min(calc(100vw_-_2rem),_760px)] [max-width:calc(100vw_-_2rem)] [max-height:calc(100dvh_-_2rem)] [margin:0] [transform:translate(-50%,_-50%)] [overflow-y:auto] [overscroll-behavior:contain] [border:0] [border-radius:5px] [padding:0] [background:transparent] [color:var(--app-text)] [&::backdrop]:[background:rgba(3,_6,_23,_0.72)] [&::backdrop]:[backdrop-filter:blur(8px)] max-[360px]:[width:calc(100vw_-_1rem)] max-[360px]:[max-width:calc(100vw_-_1rem)]"
        aria-label={t("searchResults")}
        onClick={(event) => {
          if (event.target === dialogRef.current) closeSearchDialog();
        }}
      >
        <div className="global-search-dialog__panel [overflow:hidden] [border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [border-radius:5px] [background:var(--app-surface)] [box-shadow:0_1.5rem_5rem_rgba(0,_0,_0,_0.45)]">
          <div className="global-search-dialog__header [display:flex] [align-items:center] [justify-content:space-between] [gap:1rem] [border-bottom:1px_solid_color-mix(in_srgb,_var(--app-muted)_14%,_transparent)] [padding:1rem_1.25rem] [border-radius:5px_5px_0_0] [&_h2]:[margin:0] [&_h2]:[font-size:1.15rem] max-[760px]:[padding-right:1rem] max-[760px]:[padding-left:1rem]">
            <h2>{t("searchResults")}</h2>
            <button
              className="global-search-dialog__close [display:grid] [width:2.25rem] [height:2.25rem] [place-items:center] [border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [border-radius:5px] [background:var(--app-background)] [color:var(--app-text)] [font-size:1.35rem] [cursor:pointer]"
              type="button"
              aria-label={t("closeSidebar")}
              onClick={closeSearchDialog}
            >
              ×
            </button>
          </div>
          <form
            className="global-search-dialog__form [display:grid] [grid-template-columns:minmax(0,_1fr)] [gap:0.75rem] [padding:1.25rem] [&_label]:[width:100%] [&_label]:[min-width:0] [&_input]:[width:100%] [&_input]:[min-width:0] [&_input]:[min-height:2.75rem] [&_input]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_24%,_transparent)] [&_input]:[border-radius:5px] [&_input]:[padding:0.65rem_0.8rem] [&_input]:[background:var(--app-background)] [&_input]:[color:var(--app-text)] max-[760px]:[padding-right:1rem] max-[760px]:[padding-left:1rem]"
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
            }}
          >
            <label htmlFor="content-search">
              <span className="sr-only">{t("searchPlaceholder")}</span>
              <input
                id="content-search"
                type="search"
                value={query}
                autoComplete="off"
                placeholder={t("searchPlaceholder")}
                onChange={(event) => {
                  setQuery(event.target.value);
                }}
              />
            </label>
          </form>
          <div
            id="content-search-results"
            className="global-search-dialog__results [display:grid] [max-height:min(55vh,_520px)] [grid-template-columns:repeat(2,_minmax(0,_1fr))] [gap:0.65rem] [overflow-y:auto] [border-top:1px_solid_color-mix(in_srgb,_var(--app-muted)_12%,_transparent)] [padding:1rem_1.25rem_1.25rem] max-[760px]:[grid-template-columns:minmax(0,_1fr)] max-[760px]:[padding-right:1rem] max-[760px]:[padding-left:1rem]"
            aria-live="polite"
          >
            {loading && (
              <p className="global-search-dialog__message [grid-column:1_/_-1] [margin:0] [color:var(--app-muted)] [text-align:center]">{t("searching")}</p>
            )}
            {searchState.error && (
              <p className="global-search-dialog__message [grid-column:1_/_-1] [margin:0] [color:var(--app-muted)] [text-align:center]" role="alert">
                {searchState.error}
              </p>
            )}
            {!loading &&
              !searchState.error &&
              trimmedQuery.length >= 2 &&
              searchState.results.length === 0 && (
                <p className="global-search-dialog__message [grid-column:1_/_-1] [margin:0] [color:var(--app-muted)] [text-align:center]">
                  {t("searchNoResults")}
                </p>
              )}
            {searchState.results.map((result) => (
              <Link
                key={result.id}
                className="global-search-dialog__result [display:grid] [grid-template-columns:3.5rem_minmax(0,_1fr)] [align-items:center] [gap:0.75rem] [min-width:0] [border:1px_solid_transparent] [border-radius:5px] [padding:0.65rem] [color:var(--app-text)] [text-decoration:none] [&:hover]:[border-color:color-mix(in_srgb,_var(--app-primary)_28%,_transparent)] [&:hover]:[background:color-mix(in_srgb,_var(--app-primary)_10%,_transparent)] [&:focus-visible]:[border-color:color-mix(in_srgb,_var(--app-primary)_28%,_transparent)] [&:focus-visible]:[background:color-mix(in_srgb,_var(--app-primary)_10%,_transparent)] [&_img]:[width:3.5rem] [&_img]:[height:4.75rem] [&_img]:[border-radius:5px] [&_img]:[object-fit:cover] [&_strong]:[display:block] [&_strong]:[min-width:0] [&_strong]:[overflow:hidden] [&_strong]:[text-overflow:ellipsis] [&_small]:[display:block] [&_small]:[min-width:0] [&_small]:[overflow:hidden] [&_small]:[text-overflow:ellipsis] [&_strong]:[white-space:nowrap] [&_small]:[margin-top:0.25rem] [&_small]:[color:var(--app-muted)]"
                to={result.to}
                onClick={closeSearchDialog}
              >
                {result.image ? (
                  <img src={result.image} alt="" loading="lazy" />
                ) : (
                  <span className="global-search-dialog__placeholder [width:3.5rem] [height:4.75rem] [border-radius:5px] [object-fit:cover] [display:grid] [place-items:center] [background:color-mix(in_srgb,_var(--app-muted)_12%,_var(--app-background))]">◈</span>
                )}
                <span>
                  <strong>{result.title}</strong>
                  <small>{t(result.category)}</small>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </dialog>
    </div>
  );
}

export default SearchBar;
