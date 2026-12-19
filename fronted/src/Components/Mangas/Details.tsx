import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams, useSearchParams } from "../../navigation";
import type { MangaCategory } from "../../api/manga.api";
import type { MangaChapter } from "../../interfaces/manga.interface";
import { useMangaStore } from "../../store/useManga.store";
import {
  ChapterListSkeleton,
  DetailPageSkeleton,
} from "../Commun/LoadingSkeleton";
import { formatDescription } from "../Commun/formatDescription";
import Seo from "../Commun/Seo";
import Recomendaciones from "./Recomendaciones";
const mangaCategories: readonly MangaCategory[] = [
  "manga",
  "manhwa",
  "manhua",
  "comics",
];

const statusTranslations: Record<string, string> = {
  ongoing: "statusOngoing",
  completed: "statusCompleted",
  hiatus: "statusHiatus",
  cancelled: "statusCancelled",
};

function isMangaCategory(value: string | null): value is MangaCategory {
  return mangaCategories.some((category) => category === value);
}

function categoryFromLanguage(language: string | undefined): MangaCategory {
  switch (language?.toLowerCase()) {
    case "ko":
    case "kr":
      return "manhwa";
    case "cn":
    case "zh":
      return "manhua";
    case "en":
      return "comics";
    default:
      return "manga";
  }
}

function translationMatchesLanguage(
  translationLanguage: string | undefined,
  selectedLanguage: string,
) {
  const value = translationLanguage?.trim().toLowerCase() ?? "";
  if (selectedLanguage === "es") {
    return value === "es" || value.startsWith("es-") || value.includes("spanish") || value.includes("español");
  }
  return value === "en" || value.startsWith("en-") || value.includes("english");
}

function bestTranslation(
  translations: MangaChapter["translations"],
  language: string,
) {
  const preferred = translations.find((translation) =>
    translationMatchesLanguage(translation.language, language),
  );
  if (preferred) return preferred;
  return [...translations].sort((first, second) => {
    const firstDate = first.date ? new Date(first.date).getTime() : Number.NaN;
    const secondDate = second.date ? new Date(second.date).getTime() : Number.NaN;
    if (Number.isNaN(firstDate)) return Number.isNaN(secondDate) ? 0 : 1;
    if (Number.isNaN(secondDate)) return -1;
    return secondDate - firstDate;
  })[0];
}

function formatChapterDate(value: string | undefined, language: string) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(language, { dateStyle: "medium" }).format(date);
}

function ProfileDetails() {
  const { nombre, id } = useParams<{ nombre: string; id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { t, i18n } = useTranslation();
  const mangaDetails = useMangaStore((state) => state.mangaDetails);
  const manga = useMangaStore((state) => state.selectedManga);
  const chapters = useMangaStore((state) => state.mangaChapterList);
  const loading = useMangaStore((state) => state.loading);
  const error = useMangaStore((state) => state.error);
  const language = i18n.resolvedLanguage ?? "en";
  const requestedChapterPage = Number(searchParams.get("chapterPage") ?? "1");
  const chapterPage =
    Number.isInteger(requestedChapterPage) && requestedChapterPage > 0
      ? requestedChapterPage
      : 1;
  const chapterLanguage = language.startsWith("es") ? "es" : "en";
  const synopsis = formatDescription(manga?.description);
  const seoFacts = [
    manga?.year ? `${t("publicationDate")}: ${manga.year}` : "",
    manga?.status ? `${t("status")}: ${manga.status}` : "",
    manga?.genres?.length
      ? `${t("genre")}: ${manga.genres
          .map((genre) => genre.name ?? genre.tag)
          .filter((name): name is string => Boolean(name))
          .join(", ")}`
      : "",
    manga?.authors?.length
      ? `${t("authors")}: ${manga.authors.map((author) => author.authors).join(", ")}`
      : "",
  ].filter(Boolean);
  const seoDescription = synopsis || seoFacts.join(" · ");
  const requestedCategory = searchParams.get("type");
  const category = requestedCategory === "adult"
    ? "adult"
    : isMangaCategory(requestedCategory)
    ? requestedCategory
    : categoryFromLanguage(manga?.originalLanguage);
  useEffect(() => {
    const slug = nombre ?? id;
    if (slug) {
      void mangaDetails(
        slug,
        "all",
        chapterPage,
        requestedCategory !== "adult",
      );
    }
  }, [chapterPage, id, mangaDetails, nombre, requestedCategory]);

  function updateChapterFilters(next: { page: number }) {
    setSearchParams((current) => {
      const updated = new URLSearchParams(current);
      updated.set("chapterPage", String(next.page));
      return updated;
    });
  }

  if (loading) {
    return (
      <main className="page-shell [width:min(100%_-_2rem,_1440px)] [margin:0_auto] [padding:1.5rem_0_3rem] [color:var(--app-text)] [&_h1]:[margin:0_0_1.25rem] [&_h1]:[font-size:clamp(1.45rem,_2.5vw,_2rem)] [&_h1]:[font-weight:850] [&_h1]:[letter-spacing:-0.035em] [&_h2]:[margin:0.9rem_0_0.55rem] [&_h2]:[font-size:1.1rem] [&_h2]:[font-weight:750] [&_section]:[margin-top:0.85rem] [&_section]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_section]:[border-radius:5px] [&_section]:[padding:0.85rem] [&_section]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_dl]:[margin-top:0.85rem] [&_dl]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_dl]:[border-radius:5px] [&_dl]:[padding:0.85rem] [&_dl]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_>_a]:[display:inline-flex] [&_>_a]:[margin-bottom:1rem] [&_>_a]:[border-radius:0.65rem] [&_>_a]:[padding:0.5rem_0.75rem] [&_>_a]:[text-decoration:none] [&_>_a]:[transition:background-color_160ms_ease] [&_>_a:hover]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_a:focus-visible]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_img]:[max-width:min(100%,_28rem)] [&_>_img]:[border-radius:1rem] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.2)] [&_dl]:[display:grid] [&_dl]:[grid-template-columns:repeat(auto-fit,_minmax(9rem,_1fr))] [&_dl]:[gap:1rem] [&_dt]:[color:var(--app-muted)] [&_dt]:[font-size:0.85rem] [&_dd]:[margin:0.25rem_0_0] [&_dd]:[font-weight:700]">
        <Seo title={t("seoLoadingTitle")} description="" noIndex />
        <DetailPageSkeleton />
        <ChapterListSkeleton />
      </main>
    );
  }
  if (error) return <main className="page-shell [width:min(100%_-_2rem,_1440px)] [margin:0_auto] [padding:1.5rem_0_3rem] [color:var(--app-text)] [&_h1]:[margin:0_0_1.25rem] [&_h1]:[font-size:clamp(1.45rem,_2.5vw,_2rem)] [&_h1]:[font-weight:850] [&_h1]:[letter-spacing:-0.035em] [&_h2]:[margin:0.9rem_0_0.55rem] [&_h2]:[font-size:1.1rem] [&_h2]:[font-weight:750] [&_section]:[margin-top:0.85rem] [&_section]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_section]:[border-radius:5px] [&_section]:[padding:0.85rem] [&_section]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_dl]:[margin-top:0.85rem] [&_dl]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_dl]:[border-radius:5px] [&_dl]:[padding:0.85rem] [&_dl]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_>_a]:[display:inline-flex] [&_>_a]:[margin-bottom:1rem] [&_>_a]:[border-radius:0.65rem] [&_>_a]:[padding:0.5rem_0.75rem] [&_>_a]:[text-decoration:none] [&_>_a]:[transition:background-color_160ms_ease] [&_>_a:hover]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_a:focus-visible]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_img]:[max-width:min(100%,_28rem)] [&_>_img]:[border-radius:1rem] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.2)] [&_dl]:[display:grid] [&_dl]:[grid-template-columns:repeat(auto-fit,_minmax(9rem,_1fr))] [&_dl]:[gap:1rem] [&_dt]:[color:var(--app-muted)] [&_dt]:[font-size:0.85rem] [&_dd]:[margin:0.25rem_0_0] [&_dd]:[font-weight:700]"><Seo title={t("seoLoadingTitle")} description="" noIndex /><p role="status">{t("catalogUnavailable")}</p></main>;
  if (!manga) return <main className="page-shell [width:min(100%_-_2rem,_1440px)] [margin:0_auto] [padding:1.5rem_0_3rem] [color:var(--app-text)] [&_h1]:[margin:0_0_1.25rem] [&_h1]:[font-size:clamp(1.45rem,_2.5vw,_2rem)] [&_h1]:[font-weight:850] [&_h1]:[letter-spacing:-0.035em] [&_h2]:[margin:0.9rem_0_0.55rem] [&_h2]:[font-size:1.1rem] [&_h2]:[font-weight:750] [&_section]:[margin-top:0.85rem] [&_section]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_section]:[border-radius:5px] [&_section]:[padding:0.85rem] [&_section]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_dl]:[margin-top:0.85rem] [&_dl]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_dl]:[border-radius:5px] [&_dl]:[padding:0.85rem] [&_dl]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_>_a]:[display:inline-flex] [&_>_a]:[margin-bottom:1rem] [&_>_a]:[border-radius:0.65rem] [&_>_a]:[padding:0.5rem_0.75rem] [&_>_a]:[text-decoration:none] [&_>_a]:[transition:background-color_160ms_ease] [&_>_a:hover]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_a:focus-visible]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_img]:[max-width:min(100%,_28rem)] [&_>_img]:[border-radius:1rem] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.2)] [&_dl]:[display:grid] [&_dl]:[grid-template-columns:repeat(auto-fit,_minmax(9rem,_1fr))] [&_dl]:[gap:1rem] [&_dt]:[color:var(--app-muted)] [&_dt]:[font-size:0.85rem] [&_dd]:[margin:0.25rem_0_0] [&_dd]:[font-weight:700]"><Seo title={t("seoLoadingTitle")} description="" noIndex /><p>{t("mangaNotFound")}</p></main>;
  if (manga.is18plus === true && category !== "adult") {
    return (
      <main className="page-shell [width:min(100%_-_2rem,_1440px)] [margin:0_auto] [padding:1.5rem_0_3rem] [color:var(--app-text)] [&_h1]:[margin:0_0_1.25rem] [&_h1]:[font-size:clamp(1.45rem,_2.5vw,_2rem)] [&_h1]:[font-weight:850] [&_h1]:[letter-spacing:-0.035em] [&_h2]:[margin:0.9rem_0_0.55rem] [&_h2]:[font-size:1.1rem] [&_h2]:[font-weight:750] [&_section]:[margin-top:0.85rem] [&_section]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_section]:[border-radius:5px] [&_section]:[padding:0.85rem] [&_section]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_dl]:[margin-top:0.85rem] [&_dl]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_dl]:[border-radius:5px] [&_dl]:[padding:0.85rem] [&_dl]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_>_a]:[display:inline-flex] [&_>_a]:[margin-bottom:1rem] [&_>_a]:[border-radius:0.65rem] [&_>_a]:[padding:0.5rem_0.75rem] [&_>_a]:[text-decoration:none] [&_>_a]:[transition:background-color_160ms_ease] [&_>_a:hover]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_a:focus-visible]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_img]:[max-width:min(100%,_28rem)] [&_>_img]:[border-radius:1rem] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.2)] [&_dl]:[display:grid] [&_dl]:[grid-template-columns:repeat(auto-fit,_minmax(9rem,_1fr))] [&_dl]:[gap:1rem] [&_dt]:[color:var(--app-muted)] [&_dt]:[font-size:0.85rem] [&_dd]:[margin:0.25rem_0_0] [&_dd]:[font-weight:700]">
        <Seo title={t("seoLoadingTitle")} description="" noIndex />
        <p role="alert">{t("adultContentRestricted")}</p>
        <Link to="/adulto">{t("adultCategory")}</Link>
      </main>
    );
  }
  if (category === "adult" && manga.is18plus !== true) {
    return <main className="page-shell [width:min(100%_-_2rem,_1440px)] [margin:0_auto] [padding:1.5rem_0_3rem] [color:var(--app-text)] [&_h1]:[margin:0_0_1.25rem] [&_h1]:[font-size:clamp(1.45rem,_2.5vw,_2rem)] [&_h1]:[font-weight:850] [&_h1]:[letter-spacing:-0.035em] [&_h2]:[margin:0.9rem_0_0.55rem] [&_h2]:[font-size:1.1rem] [&_h2]:[font-weight:750] [&_section]:[margin-top:0.85rem] [&_section]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_section]:[border-radius:5px] [&_section]:[padding:0.85rem] [&_section]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_dl]:[margin-top:0.85rem] [&_dl]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_dl]:[border-radius:5px] [&_dl]:[padding:0.85rem] [&_dl]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_>_a]:[display:inline-flex] [&_>_a]:[margin-bottom:1rem] [&_>_a]:[border-radius:0.65rem] [&_>_a]:[padding:0.5rem_0.75rem] [&_>_a]:[text-decoration:none] [&_>_a]:[transition:background-color_160ms_ease] [&_>_a:hover]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_a:focus-visible]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_img]:[max-width:min(100%,_28rem)] [&_>_img]:[border-radius:1rem] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.2)] [&_dl]:[display:grid] [&_dl]:[grid-template-columns:repeat(auto-fit,_minmax(9rem,_1fr))] [&_dl]:[gap:1rem] [&_dt]:[color:var(--app-muted)] [&_dt]:[font-size:0.85rem] [&_dd]:[margin:0.25rem_0_0] [&_dd]:[font-weight:700]"><Seo title={t("seoLoadingTitle")} description="" noIndex /><p>{t("notAdultContent")}</p></main>;
  }

  return (
    <main className="page-shell [width:min(100%_-_2rem,_1440px)] [margin:0_auto] [padding:1.5rem_0_3rem] [color:var(--app-text)] [&_h1]:[margin:0_0_1.25rem] [&_h1]:[font-size:clamp(1.45rem,_2.5vw,_2rem)] [&_h1]:[font-weight:850] [&_h1]:[letter-spacing:-0.035em] [&_h2]:[margin:0.9rem_0_0.55rem] [&_h2]:[font-size:1.1rem] [&_h2]:[font-weight:750] [&_section]:[margin-top:0.85rem] [&_section]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_section]:[border-radius:5px] [&_section]:[padding:0.85rem] [&_section]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_dl]:[margin-top:0.85rem] [&_dl]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_dl]:[border-radius:5px] [&_dl]:[padding:0.85rem] [&_dl]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_>_a]:[display:inline-flex] [&_>_a]:[margin-bottom:1rem] [&_>_a]:[border-radius:0.65rem] [&_>_a]:[padding:0.5rem_0.75rem] [&_>_a]:[text-decoration:none] [&_>_a]:[transition:background-color_160ms_ease] [&_>_a:hover]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_a:focus-visible]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_img]:[max-width:min(100%,_28rem)] [&_>_img]:[border-radius:1rem] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.2)] [&_dl]:[display:grid] [&_dl]:[grid-template-columns:repeat(auto-fit,_minmax(9rem,_1fr))] [&_dl]:[gap:1rem] [&_dt]:[color:var(--app-muted)] [&_dt]:[font-size:0.85rem] [&_dd]:[margin:0.25rem_0_0] [&_dd]:[font-weight:700]">
      <Seo
        title={t("seoDetailTitle", { title: manga.title })}
        description={seoDescription}
        image={manga.thumbnail}
        noIndex={category === "adult" || seoFacts.length === 0 && !synopsis}
        pageType="CreativeWork"
        structuredData={{
          name: manga.title,
          ...(synopsis ? { description: synopsis } : {}),
          ...(manga.thumbnail ? { image: manga.thumbnail } : {}),
          ...(manga.genres?.length
            ? {
                genre: manga.genres
                  .map((genre) => genre.name ?? genre.tag)
                  .filter((name): name is string => Boolean(name)),
              }
            : {}),
          ...(manga.year ? { datePublished: manga.year } : {}),
          ...(manga.authors?.length
            ? {
                author: manga.authors.map((author) => ({
                  "@type": "Person",
                  name: author.authors,
                })),
              }
            : {}),
        }}
        breadcrumbs={[
          { name: "OtakuVerse", path: "/" },
          {
            name: category === "adult" ? t("adultCategory") : t(category),
            path: category === "adult" ? "/adulto" : `/${category}`,
          },
          { name: manga.title },
        ]}
      />
      <div className="media-detail__hero [display:grid] [grid-template-columns:minmax(12rem,_20rem)_minmax(0,_1fr)] [align-items:start] [gap:clamp(1.25rem,_4vw,_3rem)] [margin:1.5rem_0_2rem] [&_>_img]:[width:100%] [&_>_img]:[max-height:34rem] [&_>_img]:[border-radius:5px] [&_>_img]:[object-fit:cover] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.25)] max-[420px]:[grid-template-columns:minmax(0,_1fr)] max-[760px]:[grid-template-columns:minmax(9rem,_32%)_minmax(0,_1fr)] [border-radius:5px]">
        {manga.thumbnail && <img src={manga.thumbnail} alt={manga.title} />}
        <div className="media-detail__content [min-width:0] [&_>_h1]:[margin-top:0] [&_>_section]:[margin:0.75rem_0] [&_>_section]:[border:0] [&_>_section]:[padding:0] [&_>_section]:[background:transparent] [&_>_section_p]:[margin:0.35rem_0] [&_>_section_p]:[line-height:1.55]">
          <h1>{manga.title}</h1>
          {manga.title_alter && manga.title_alter.length > 0 && (
            <p className="media-detail__alternate-title [color:var(--app-muted)]">
              {manga.title_alter.join(" · ")}
            </p>
          )}
          {synopsis && (
            <section>
              <h2>{t("synopsis")}</h2>
              <p className="media-detail__synopsis [white-space:pre-line] [overflow-wrap:anywhere]">{synopsis}</p>
            </section>
          )}
          <dl>
            <div>
              <dt>{t("type")}</dt>
              <dd>{t(category)}</dd>
            </div>
            {manga.status && (
          <div>
            <dt>{t("status")}</dt>
            <dd>
              {statusTranslations[manga.status.toLowerCase()]
                ? t(statusTranslations[manga.status.toLowerCase()])
                : manga.status}
            </dd>
          </div>
            )}
            {manga.views !== undefined && (
          <div>
            <dt>{t("views")}</dt>
            <dd>{new Intl.NumberFormat(language).format(manga.views)}</dd>
          </div>
            )}
            {manga.bookmark !== undefined && (
          <div>
            <dt>{t("favorites")}</dt>
            <dd>{new Intl.NumberFormat(language).format(manga.bookmark)}</dd>
          </div>
            )}
            {manga.year && (
              <div>
                <dt>{t("publicationDate")}</dt>
                <dd>{manga.year}</dd>
              </div>
            )}
            {manga.authors && manga.authors.length > 0 && (
              <div>
                <dt>{t("authors")}</dt>
                <dd>{manga.authors.map((author) => author.authors).join(", ")}</dd>
              </div>
            )}
            {manga.genres && manga.genres.length > 0 && (
              <div className="media-detail__metadata--inline [.page-shell_dl_>_&]:[grid-column:1_/_-1] [.page-shell_dl_>_&_dd]:[display:block] [.page-shell_dl_>_&_dd]:[line-height:1.5] [.page-shell_dl_>_&_dd]:[overflow-wrap:anywhere]">
                <dt>{t("genre")}</dt>
                <dd>
                  {manga.genres
                    .map((genre) => genre.name ?? genre.tag)
                    .filter((name): name is string => Boolean(name))
                    .join(" · ")}
                </dd>
              </div>
            )}
          </dl>
        </div>
      </div>
      <h2>{t("chapters")} ({manga.chapters.total_chapters || chapters.length})</h2>
      {chapters.length === 0 ? (
        <p>{t("noChapters")}</p>
      ) : (
        <ol className="manga-chapters chapter-list-grid [display:grid] [grid-template-columns:repeat(auto-fill,_minmax(min(100%,_12rem),_13rem))] [justify-content:start] [gap:0.4rem] [list-style:none] [padding:0] [&_>_li]:[min-width:0] [&_ul]:[margin:0.5rem_0_0] [&_ul]:[padding:0] [&_ul]:[list-style:none] [&_ul_li]:[display:flex] [&_ul_li]:[align-items:center] [&_ul_li]:[justify-content:space-between] [&_ul_li]:[gap:0.5rem] [&_>_li]:[border-radius:5px] [body_&_>_li]:[border-radius:5px] [.manga-chapters&]:[grid-template-columns:repeat(auto-fill,_minmax(min(100%,_12rem),_13rem))] [.manga-chapters&]:[justify-content:start]">
          {chapters.map((chapter, index) => (
            <li
              className="chapter-list__item [border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [border-radius:0.5rem] [padding:0.35rem_0.45rem] [background:color-mix(in_srgb,_var(--app-surface)_92%,_transparent)]"
              key={`${chapter.number ?? "chapter"}-${index}`}
            >
              {(() => {
                const translation = bestTranslation(
                  chapter.translations,
                  chapterLanguage,
                );
                const chapterTitle =
                  chapter.number !== undefined
                    ? t("chapter", { number: chapter.number })
                    : chapter.title ?? t("chapter", { number: index + 1 });
                const chapterDate = formatChapterDate(
                  translation?.date,
                  language,
                );

                return translation ? (
                  <Link
                    className="chapter-list__link [display:grid] [grid-template-columns:minmax(0,_1fr)_auto] [align-items:center] [gap:0.15rem_0.35rem] [color:var(--app-text)] [text-decoration:none] [&_strong]:[font-size:0.78rem] [&:hover]:[color:var(--app-primary)] [&:focus-visible]:[color:var(--app-primary)] [&_time]:[color:var(--app-muted)] [&_time]:[font-size:0.62rem]"
                    to={`/${encodeURIComponent(manga.title)}/read/${encodeURIComponent(translation.id_chapter)}/${encodeURIComponent(chapterTitle)}?type=${category}&lang=${encodeURIComponent(chapterLanguage)}&chaptersPage=${chapterPage}`}
                    aria-label={`${chapterTitle}${chapterDate ? ` — ${chapterDate}` : ""}`}
                  >
                    <strong>{chapterTitle}</strong>
                    {chapterDate && (
                      <time dateTime={translation.date}>{chapterDate}</time>
                    )}
                  </Link>
                ) : (
                  <div className="chapter-list__link [display:grid] [grid-template-columns:minmax(0,_1fr)_auto] [align-items:center] [gap:0.15rem_0.35rem] [color:var(--app-text)] [text-decoration:none] [&_strong]:[font-size:0.78rem] [&:hover]:[color:var(--app-primary)] [&:focus-visible]:[color:var(--app-primary)] [&_time]:[color:var(--app-muted)] [&_time]:[font-size:0.62rem]">
                    <strong>{chapterTitle}</strong>
                  </div>
                );
              })()}
            </li>
          ))}
        </ol>
      )}
      {(manga.chapters.total_pages ?? 1) > 1 && (
        <nav className={"media-catalog__pagination chapter-list__pagination [background:var(--app-surface)] [color:var(--app-text)] [display:flex] [flex-wrap:wrap] [align-items:center] [gap:0.65rem] [justify-content:center] [margin-top:1.5rem] [&_button[aria-current=\"page\"}]]:[font-weight:700] [&_button[aria-current=\"page\"]]:[outline:2px_solid_currentColor] [&_button]:[border-color:color-mix(in_srgb,_var(--app-primary)_28%,_transparent)] [&_button]:[border-radius:0.75rem] [&_button]:[padding:0.65rem_0.95rem] [&_button]:[background:color-mix(in_srgb,_var(--app-primary)_10%,_var(--app-surface))] [&_button]:[font-weight:650] [&_button]:[transition:background-color_160ms_ease,_transform_160ms_ease] [&_button:not(:disabled):hover]:[background:color-mix(in_srgb,_var(--app-primary)_22%,_var(--app-surface))] [&_button:not(:disabled):hover]:[transform:translateY(-1px)] [border-radius:5px] [justify-content:flex-end] [&_>_span]:[color:var(--app-muted)]"} aria-label={t("chapterPagination")}>
          <button
            type="button"
            disabled={chapterPage <= 1 || loading}
            onClick={() => updateChapterFilters({ page: chapterPage - 1 })}
          >
            {t("previousPage")}
          </button>
          <span>
            {t("pageOf", {
              page: manga.chapters.page ?? chapterPage,
              total: manga.chapters.total_pages,
            })}
          </span>
          <button
            type="button"
            disabled={chapterPage >= (manga.chapters.total_pages ?? chapterPage) || loading}
            onClick={() => updateChapterFilters({ page: chapterPage + 1 })}
          >
            {t("nextPage")}
          </button>
        </nav>
      )}
      <Recomendaciones
        slug={nombre ?? id ?? ""}
        language={language}
        tipo={category}
      />
    </main>
  );
}

export default ProfileDetails;