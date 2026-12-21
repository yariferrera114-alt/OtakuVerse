import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams, useSearchParams } from "../../navigation";
import { getMangaFormatChapters } from "../../api/manga.api";
import { isAdultManga } from "../../api/manga-category";
import { getMangaFormatDetails } from "../../api/series.api";
import type { MangaFormatDetail } from "../../interfaces/Series.interface";
import type { MangaProviderChapter } from "../../interfaces/manga.interface";
import { DetailPageSkeleton } from "../Commun/LoadingSkeleton";
import Carousel from "../Commun/Carousel";
import MediaCard from "../Commun/MediaCard";
import Seo from "../Commun/Seo";
import { formatDescription } from "../Commun/formatDescription";

type CatalogCategory = "lightNovels" | "webtoons";

const statusTranslations: Record<string, string> = {
  completed: "statusCompleted",
  finished: "statusCompleted",
  ongoing: "statusOngoing",
  releasing: "statusOngoing",
  hiatus: "statusHiatus",
  cancelled: "statusCancelled",
};

function formatDate(
  value: MangaFormatDetail["startDate"],
  language: string,
) {
  if (!value?.year) return null;
  const date = new Date(
    Date.UTC(value.year, (value.month ?? 1) - 1, value.day ?? 1),
  );
  return new Intl.DateTimeFormat(language, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(date);
}

function formatChapterDate(value: string | undefined, language: string) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(language, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(date);
}

const CHAPTERS_PER_PAGE = 30;

function MangaFormatDetails({ category }: { category: CatalogCategory }) {
  const { t, i18n } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const [result, setResult] = useState<{
    id: string;
    detail?: MangaFormatDetail;
    error?: string;
  } | null>(null);
  const [chapterState, setChapterState] = useState<{
    key: string;
    chapters: MangaProviderChapter[];
    sourceErrors: string[];
    error: string | null;
  } | null>(null);
  const language = i18n.resolvedLanguage ?? "en";
  const catalogPath = category === "webtoons" ? "/webtoons" : "/novelas";
  const currentResult = result && result.id === id ? result : null;
  const loading = Boolean(id) && currentResult === null;
  const detail = currentResult?.detail ?? null;
  const error = currentResult?.error ?? null;
  const synopsis = formatDescription(detail?.description);
  const chapterKey = detail ? `${detail.id}:${language}` : null;
  const currentChapterState =
    chapterState?.key === chapterKey ? chapterState : null;
  const linkedChapters = currentChapterState?.chapters ?? [];
  const chapterSourceErrors = currentChapterState?.sourceErrors ?? [];
  const chaptersLoading = Boolean(detail) && currentChapterState === null;
  const chaptersError = currentChapterState?.error ?? null;
  const requestedChapterPage = Number(searchParams.get("chapterPage") ?? "1");
  const requestedPage =
    Number.isInteger(requestedChapterPage) && requestedChapterPage > 0
      ? requestedChapterPage
      : 1;
  const chapterPageCount = Math.max(
    1,
    Math.ceil(linkedChapters.length / CHAPTERS_PER_PAGE),
  );
  const chapterPage = Math.min(requestedPage, chapterPageCount);
  const visibleChapters = linkedChapters.slice(
    (chapterPage - 1) * CHAPTERS_PER_PAGE,
    chapterPage * CHAPTERS_PER_PAGE,
  );
  const recommendations = (detail?.recommendations ?? [])
    .filter((recommendation) => {
      if (isAdultManga(recommendation)) return false;
      return category === "lightNovels"
        ? recommendation.format === "NOVEL"
        : recommendation.format === "MANGA" &&
            recommendation.countryOfOrigin === "KR";
    })
    .slice(0, 12);

  useEffect(() => {
    let active = true;
    if (!id) return () => {
      active = false;
    };

    getMangaFormatDetails(id, category)
      .then((result) => {
        if (active) setResult({ id, detail: result });
      })
      .catch((cause: unknown) => {
        if (active) {
          setResult({
            id,
            error:
              cause instanceof Error ? cause.message : t("catalogUnavailable"),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [category, id, t]);

  useEffect(() => {
    let active = true;
    if (!detail) return () => {
      active = false;
    };
    const currentDetail = detail;
    const key = `${currentDetail.id}:${language}`;

    async function loadChapters() {
      try {
        const result = await getMangaFormatChapters([
          currentDetail.title,
          currentDetail.titleRomaji ?? "",
          currentDetail.titleNative ?? "",
        ], language);
        if (active) {
          if (result.allProvidersFailed) {
            setChapterState({
              key,
              chapters: [],
              sourceErrors: result.errors,
              error: result.errors.join("; "),
            });
          } else {
            setChapterState({
              key,
              chapters: result.chapters,
              sourceErrors: result.errors,
              error: null,
            });
          }
        }
      } catch (cause: unknown) {
        if (active) {
          setChapterState({
            key,
            chapters: [],
            sourceErrors: [],
            error:
              cause instanceof Error ? cause.message : t("catalogUnavailable"),
          });
        }
      }
    }

    void loadChapters();

    return () => {
      active = false;
    };
  }, [category, detail, language, t]);

  function updateChapterPage(page: number) {
    const updated = new URLSearchParams(searchParams.toString());
    if (page <= 1) updated.delete("chapterPage");
    else updated.set("chapterPage", String(page));
    setSearchParams(updated);
  }

  if (!id) {
    return <main className="page-shell [width:min(100%_-_2rem,_1440px)] [margin:0_auto] [padding:1.5rem_0_3rem] [color:var(--app-text)] [&_h1]:[margin:0_0_1.25rem] [&_h1]:[font-size:clamp(1.45rem,_2.5vw,_2rem)] [&_h1]:[font-weight:850] [&_h1]:[letter-spacing:-0.035em] [&_h2]:[margin:0.9rem_0_0.55rem] [&_h2]:[font-size:1.1rem] [&_h2]:[font-weight:750] [&_section]:[margin-top:0.85rem] [&_section]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_section]:[border-radius:5px] [&_section]:[padding:0.85rem] [&_section]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_dl]:[margin-top:0.85rem] [&_dl]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_dl]:[border-radius:5px] [&_dl]:[padding:0.85rem] [&_dl]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_>_a]:[display:inline-flex] [&_>_a]:[margin-bottom:1rem] [&_>_a]:[border-radius:0.65rem] [&_>_a]:[padding:0.5rem_0.75rem] [&_>_a]:[text-decoration:none] [&_>_a]:[transition:background-color_160ms_ease] [&_>_a:hover]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_a:focus-visible]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_img]:[max-width:min(100%,_28rem)] [&_>_img]:[border-radius:1rem] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.2)] [&_dl]:[display:grid] [&_dl]:[grid-template-columns:repeat(auto-fit,_minmax(9rem,_1fr))] [&_dl]:[gap:1rem] [&_dt]:[color:var(--app-muted)] [&_dt]:[font-size:0.85rem] [&_dd]:[margin:0.25rem_0_0] [&_dd]:[font-weight:700]"><Seo title={t("seoLoadingTitle")} description="" noIndex /><p>{t("mangaNotFound")}</p></main>;
  }
  if (loading) {
    return (
      <main className="page-shell [width:min(100%_-_2rem,_1440px)] [margin:0_auto] [padding:1.5rem_0_3rem] [color:var(--app-text)] [&_h1]:[margin:0_0_1.25rem] [&_h1]:[font-size:clamp(1.45rem,_2.5vw,_2rem)] [&_h1]:[font-weight:850] [&_h1]:[letter-spacing:-0.035em] [&_h2]:[margin:0.9rem_0_0.55rem] [&_h2]:[font-size:1.1rem] [&_h2]:[font-weight:750] [&_section]:[margin-top:0.85rem] [&_section]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_section]:[border-radius:5px] [&_section]:[padding:0.85rem] [&_section]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_dl]:[margin-top:0.85rem] [&_dl]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_dl]:[border-radius:5px] [&_dl]:[padding:0.85rem] [&_dl]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_>_a]:[display:inline-flex] [&_>_a]:[margin-bottom:1rem] [&_>_a]:[border-radius:0.65rem] [&_>_a]:[padding:0.5rem_0.75rem] [&_>_a]:[text-decoration:none] [&_>_a]:[transition:background-color_160ms_ease] [&_>_a:hover]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_a:focus-visible]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_img]:[max-width:min(100%,_28rem)] [&_>_img]:[border-radius:1rem] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.2)] [&_dl]:[display:grid] [&_dl]:[grid-template-columns:repeat(auto-fit,_minmax(9rem,_1fr))] [&_dl]:[gap:1rem] [&_dt]:[color:var(--app-muted)] [&_dt]:[font-size:0.85rem] [&_dd]:[margin:0.25rem_0_0] [&_dd]:[font-weight:700]">
        <Seo title={t("seoLoadingTitle")} description="" noIndex />
        <DetailPageSkeleton />
      </main>
    );
  }
  if (error) {
    return (
      <main className="page-shell [width:min(100%_-_2rem,_1440px)] [margin:0_auto] [padding:1.5rem_0_3rem] [color:var(--app-text)] [&_h1]:[margin:0_0_1.25rem] [&_h1]:[font-size:clamp(1.45rem,_2.5vw,_2rem)] [&_h1]:[font-weight:850] [&_h1]:[letter-spacing:-0.035em] [&_h2]:[margin:0.9rem_0_0.55rem] [&_h2]:[font-size:1.1rem] [&_h2]:[font-weight:750] [&_section]:[margin-top:0.85rem] [&_section]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_section]:[border-radius:5px] [&_section]:[padding:0.85rem] [&_section]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_dl]:[margin-top:0.85rem] [&_dl]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_dl]:[border-radius:5px] [&_dl]:[padding:0.85rem] [&_dl]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_>_a]:[display:inline-flex] [&_>_a]:[margin-bottom:1rem] [&_>_a]:[border-radius:0.65rem] [&_>_a]:[padding:0.5rem_0.75rem] [&_>_a]:[text-decoration:none] [&_>_a]:[transition:background-color_160ms_ease] [&_>_a:hover]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_a:focus-visible]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_img]:[max-width:min(100%,_28rem)] [&_>_img]:[border-radius:1rem] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.2)] [&_dl]:[display:grid] [&_dl]:[grid-template-columns:repeat(auto-fit,_minmax(9rem,_1fr))] [&_dl]:[gap:1rem] [&_dt]:[color:var(--app-muted)] [&_dt]:[font-size:0.85rem] [&_dd]:[margin:0.25rem_0_0] [&_dd]:[font-weight:700]">
        <Seo title={t("seoLoadingTitle")} description="" noIndex />
        <Link to={catalogPath}>← {t("backToSections")}</Link>
        <p role="status">{error}</p>
      </main>
    );
  }
  if (!detail) {
    return <main className="page-shell [width:min(100%_-_2rem,_1440px)] [margin:0_auto] [padding:1.5rem_0_3rem] [color:var(--app-text)] [&_h1]:[margin:0_0_1.25rem] [&_h1]:[font-size:clamp(1.45rem,_2.5vw,_2rem)] [&_h1]:[font-weight:850] [&_h1]:[letter-spacing:-0.035em] [&_h2]:[margin:0.9rem_0_0.55rem] [&_h2]:[font-size:1.1rem] [&_h2]:[font-weight:750] [&_section]:[margin-top:0.85rem] [&_section]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_section]:[border-radius:5px] [&_section]:[padding:0.85rem] [&_section]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_dl]:[margin-top:0.85rem] [&_dl]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_dl]:[border-radius:5px] [&_dl]:[padding:0.85rem] [&_dl]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_>_a]:[display:inline-flex] [&_>_a]:[margin-bottom:1rem] [&_>_a]:[border-radius:0.65rem] [&_>_a]:[padding:0.5rem_0.75rem] [&_>_a]:[text-decoration:none] [&_>_a]:[transition:background-color_160ms_ease] [&_>_a:hover]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_a:focus-visible]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_img]:[max-width:min(100%,_28rem)] [&_>_img]:[border-radius:1rem] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.2)] [&_dl]:[display:grid] [&_dl]:[grid-template-columns:repeat(auto-fit,_minmax(9rem,_1fr))] [&_dl]:[gap:1rem] [&_dt]:[color:var(--app-muted)] [&_dt]:[font-size:0.85rem] [&_dd]:[margin:0.25rem_0_0] [&_dd]:[font-weight:700]"><Seo title={t("seoLoadingTitle")} description="" noIndex /><p>{t("mangaNotFound")}</p></main>;
  }

  const statusKey = statusTranslations[detail.status?.toLowerCase() ?? ""];
  const publicationDate = formatDate(detail.startDate, language);
  const returnPath = `${catalogPath}/${encodeURIComponent(id)}`;
  const seoFacts = [
    detail.status ? `${t("status")}: ${detail.status}` : "",
    publicationDate ? `${t("publicationDate")}: ${publicationDate}` : "",
    detail.genres.length
      ? `${t("genre")}: ${detail.genres.join(", ")}`
      : "",
    detail.averageScore != null
      ? `${t("score")}: ${detail.averageScore}%`
      : "",
    detail.volumes != null ? `${t("volumes")}: ${detail.volumes}` : "",
  ].filter(Boolean);
  const seoDescription = synopsis || seoFacts.join(" · ");

  return (
    <main className="page-shell [width:min(100%_-_2rem,_1440px)] [margin:0_auto] [padding:1.5rem_0_3rem] [color:var(--app-text)] [&_h1]:[margin:0_0_1.25rem] [&_h1]:[font-size:clamp(1.45rem,_2.5vw,_2rem)] [&_h1]:[font-weight:850] [&_h1]:[letter-spacing:-0.035em] [&_h2]:[margin:0.9rem_0_0.55rem] [&_h2]:[font-size:1.1rem] [&_h2]:[font-weight:750] [&_section]:[margin-top:0.85rem] [&_section]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_section]:[border-radius:5px] [&_section]:[padding:0.85rem] [&_section]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_dl]:[margin-top:0.85rem] [&_dl]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_dl]:[border-radius:5px] [&_dl]:[padding:0.85rem] [&_dl]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_>_a]:[display:inline-flex] [&_>_a]:[margin-bottom:1rem] [&_>_a]:[border-radius:0.65rem] [&_>_a]:[padding:0.5rem_0.75rem] [&_>_a]:[text-decoration:none] [&_>_a]:[transition:background-color_160ms_ease] [&_>_a:hover]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_a:focus-visible]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_img]:[max-width:min(100%,_28rem)] [&_>_img]:[border-radius:1rem] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.2)] [&_dl]:[display:grid] [&_dl]:[grid-template-columns:repeat(auto-fit,_minmax(9rem,_1fr))] [&_dl]:[gap:1rem] [&_dt]:[color:var(--app-muted)] [&_dt]:[font-size:0.85rem] [&_dd]:[margin:0.25rem_0_0] [&_dd]:[font-weight:700]">
      <Seo
        title={t("seoDetailTitle", { title: detail.title })}
        description={seoDescription}
        image={detail.poster}
        noIndex={!synopsis && seoFacts.length === 0}
        pageType={category === "lightNovels" ? "Book" : "ComicSeries"}
        structuredData={{
          name: detail.title,
          ...(synopsis ? { description: synopsis } : {}),
          ...(detail.poster ? { image: detail.poster } : {}),
          ...(detail.genres.length ? { genre: detail.genres } : {}),
          ...(publicationDate ? { datePublished: publicationDate } : {}),
        }}
        breadcrumbs={[
          { name: "OtakuVerse", path: "/" },
          {
            name: t(category),
            path: catalogPath,
          },
          { name: detail.title },
        ]}
      />
      <div className="media-detail__hero [display:grid] [grid-template-columns:minmax(12rem,_20rem)_minmax(0,_1fr)] [align-items:start] [gap:clamp(1.25rem,_4vw,_3rem)] [margin:1.5rem_0_2rem] [&_>_img]:[width:100%] [&_>_img]:[max-height:34rem] [&_>_img]:[border-radius:5px] [&_>_img]:[object-fit:cover] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.25)] max-[420px]:[grid-template-columns:minmax(0,_1fr)] max-[760px]:[grid-template-columns:minmax(9rem,_32%)_minmax(0,_1fr)] [border-radius:5px]">
        {detail.poster && <img src={detail.poster} alt={detail.title} />}
        <div className="media-detail__content [min-width:0] [&_>_h1]:[margin-top:0] [&_>_section]:[margin:0.75rem_0] [&_>_section]:[border:0] [&_>_section]:[padding:0] [&_>_section]:[background:transparent] [&_>_section_p]:[margin:0.35rem_0] [&_>_section_p]:[line-height:1.55]">
          <h1>{detail.title}</h1>
          {detail.titleNative && detail.titleNative !== detail.title && (
            <p className="media-detail__alternate-title [color:var(--app-muted)]">{detail.titleNative}</p>
          )}
          <dl>
            <div>
              <dt>{t("type")}</dt>
              <dd>{t(category)}</dd>
            </div>
            {detail.status && (
              <div>
                <dt>{t("status")}</dt>
                <dd>{statusKey ? t(statusKey) : detail.status}</dd>
              </div>
            )}
            {publicationDate && (
              <div>
                <dt>{t("publicationDate")}</dt>
                <dd>{publicationDate}</dd>
              </div>
            )}
            {linkedChapters.length > 0 && (
              <div>
                <dt>{t("availableChapters")}</dt>
                <dd>{new Intl.NumberFormat(language).format(linkedChapters.length)}</dd>
              </div>
            )}
            {detail.volumes != null && (
              <div>
                <dt>{t("volumes")}</dt>
                <dd>{new Intl.NumberFormat(language).format(detail.volumes)}</dd>
              </div>
            )}
            {detail.averageScore != null && (
              <div>
                <dt>{t("score")}</dt>
                <dd>{detail.averageScore}%</dd>
              </div>
            )}
          </dl>
          {detail.genres.length > 0 && (
            <section>
              <h2>{t("genre")}</h2>
              <p>{detail.genres.join(" · ")}</p>
            </section>
          )}
          {synopsis && (
            <section>
              <h2>{t("synopsis")}</h2>
              <p className="media-detail__synopsis [white-space:pre-line] [overflow-wrap:anywhere]">{synopsis}</p>
            </section>
          )}
          {detail.siteUrl && (
            <a href={detail.siteUrl} target="_blank" rel="noreferrer">
              {t("viewOnAniList")}
            </a>
          )}
        </div>
      </div>
      <section>
        <h2>{t("chapters")}</h2>
        {chapterSourceErrors.length > 0 && (
          <p role="status">{t("catalogSomeSectionsUnavailable")}</p>
        )}
        {chaptersLoading ? (
          <p role="status">{t("loadingChapters")}</p>
        ) : chaptersError ? (
          <p role="alert">{chaptersError}</p>
        ) : linkedChapters.length > 0 ? (
          <>
            <ol className="manga-chapters grid w-full list-none grid-cols-[repeat(auto-fill,minmax(min(100%,13rem),1fr))] gap-1.5 p-0 text-left">
              {visibleChapters.map((chapter, index) => {
                const chapterNumber = chapter.number ?? "?";
                const chapterTitle = t("chapter", { number: chapterNumber });
                const preferredLanguage = language.toLowerCase().split("-")[0];
                const source =
                  chapter.sources.find((candidate) =>
                    candidate.language
                      ?.toLowerCase()
                      .startsWith(preferredLanguage),
                  ) ?? chapter.sources[0];
                const dateSource =
                  chapter.sources.find((candidate) => candidate.date) ?? source;
                const chapterDate = formatChapterDate(
                  dateSource?.date,
                  language,
                );
                let chapterHref: string | null = null;
                if (source) {
                  const params = new URLSearchParams({
                    type: category === "webtoons" ? "manhwa" : "manga",
                    lang: source.language ?? language,
                    chaptersPage: "1",
                    provider: source.provider,
                    mangaId: source.mangaId,
                    returnTo: returnPath,
                  });
                  if (source.token) params.set("token", source.token);
                  chapterHref = `/${encodeURIComponent(detail.title)}/read/${encodeURIComponent(source.chapterId)}/${encodeURIComponent(chapterTitle)}?${params}`;
                }
                return (
                  <li
                    className="min-w-0"
                    key={`${chapter.number ?? chapter.title}-${index}`}
                  >
                    {chapterHref ? (
                      <Link
                        className="chapter-list__link flex min-h-11 w-full min-w-0 cursor-pointer flex-col justify-center rounded border border-[color-mix(in_srgb,var(--app-muted)_20%,transparent)] bg-[color-mix(in_srgb,var(--app-surface)_92%,transparent)] px-4 py-2 text-left no-underline transition-colors hover:border-[color-mix(in_srgb,var(--app-primary)_45%,transparent)] hover:bg-white/5 focus-visible:border-[color-mix(in_srgb,var(--app-primary)_45%,transparent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-primary)]"
                        to={chapterHref}
                        aria-label={`${chapterTitle} — ${chapterDate ?? t("dateUnavailable")}`}
                      >
                        <span className="min-w-0 truncate font-semibold text-[var(--app-primary)]">
                          {chapterTitle}
                        </span>
                        <time
                          className="mt-1 text-xs text-[var(--app-muted)]"
                          dateTime={dateSource?.date}
                        >
                          {chapterDate ?? t("dateUnavailable")}
                        </time>
                      </Link>
                    ) : (
                      <span className="flex min-h-11 w-full min-w-0 flex-col justify-center rounded border border-[color-mix(in_srgb,var(--app-muted)_20%,transparent)] px-4 py-2 text-left">
                        <span className="truncate font-semibold text-[var(--app-primary)]">
                          {chapterTitle}
                        </span>
                        <span className="mt-1 text-xs text-[var(--app-muted)]">
                          {chapterDate ?? t("dateUnavailable")}
                        </span>
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
            {chapterPageCount > 1 && (
              <nav
                className="media-catalog__pagination mt-6 flex flex-wrap items-center justify-center gap-2 text-[var(--app-text)]"
                aria-label={t("chapterPagination")}
              >
                <button
                  className="cursor-pointer rounded border border-[color-mix(in_srgb,var(--app-primary)_28%,transparent)] bg-[color-mix(in_srgb,var(--app-primary)_10%,var(--app-surface))] px-3 py-2 font-semibold transition-colors hover:bg-[color-mix(in_srgb,var(--app-primary)_22%,var(--app-surface))] disabled:cursor-not-allowed disabled:opacity-50"
                  type="button"
                  disabled={chapterPage <= 1}
                  onClick={() => updateChapterPage(chapterPage - 1)}
                >
                  {t("previousPage")}
                </button>
                <span aria-live="polite">
                  {t("pageOf", { page: chapterPage, total: chapterPageCount })}
                </span>
                <button
                  className="cursor-pointer rounded border border-[color-mix(in_srgb,var(--app-primary)_28%,transparent)] bg-[color-mix(in_srgb,var(--app-primary)_10%,var(--app-surface))] px-3 py-2 font-semibold transition-colors hover:bg-[color-mix(in_srgb,var(--app-primary)_22%,var(--app-surface))] disabled:cursor-not-allowed disabled:opacity-50"
                  type="button"
                  disabled={chapterPage >= chapterPageCount}
                  onClick={() => updateChapterPage(chapterPage + 1)}
                >
                  {t("nextPage")}
                </button>
              </nav>
            )}
          </>
        ) : (
          <p>{t("noChapters")}</p>
        )}
      </section>
      <section>
        {recommendations.length > 0 ? (
          <Carousel
            label={t("recommendations")}
            heading={t("recommendations")}
            previousLabel={t("carouselPrevious")}
            nextLabel={t("carouselNext")}
          >
            {recommendations.map((recommendation) => (
              <MediaCard
                key={recommendation.id}
                title={recommendation.title}
                image={recommendation.poster}
                posterOnly
                to={`${catalogPath}/${recommendation.id}`}
              />
            ))}
          </Carousel>
        ) : (
          <>
            <h2>{t("recommendations")}</h2>
            <p>{t("noRecommendations")}</p>
          </>
        )}
      </section>
    </main>
  );
}

export default MangaFormatDetails;
