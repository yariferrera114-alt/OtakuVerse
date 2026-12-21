import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "../../navigation";
import { getEpisodePreview } from "../../api/series.api";
import type {
  SeriesEpisodeAudio,
  SeriesEpisode,
  SeriesEpisodeProvider,
  SeriesEpisodeProviderName,
} from "../../interfaces/Series.interface";
import { useSeriesStore } from "../../store/useSeries.store";
import Carousel from "../Commun/Carousel";
import { formatDescription } from "../Commun/formatDescription";
import {
  ChapterListSkeleton,
  DetailPageSkeleton,
} from "../Commun/LoadingSkeleton";
import MediaCard from "../Commun/MediaCard";
import Seo from "../Commun/Seo";

const audioTypes: SeriesEpisodeAudio[] = ["sub", "dub", "raw"];
const episodesPerPage = 24;
const noEpisodeProviders: SeriesEpisodeProvider[] = [];

interface EpisodeChoice {
  number: number;
  candidates: {
    provider: SeriesEpisodeProviderName;
    episode: SeriesEpisode;
  }[];
}

function formatAirDate(value: string, language: string): string {
  const date = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(language, { dateStyle: "medium" }).format(date);
}

function AnimeDetails() {
  const { id } = useParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [episodePagination, setEpisodePagination] = useState<{
    seriesId: string | null;
    page: number;
  }>({ seriesId: null, page: 1 });
  const [episodePreview, setEpisodePreview] = useState<{
    seriesId: string;
    providers: SeriesEpisodeProvider[];
  } | null>(null);
  const episodePage =
    episodePagination.seriesId === (id ?? null)
      ? episodePagination.page
      : 1;
  const loadSeries = useSeriesStore((state) => state.getSeriesDetails);
  const loadEpisodes = useSeriesStore((state) => state.getChapters);
  const selectedSeries = useSeriesStore((state) => state.selectedSeries);
  const fullEpisodeProviders = useSeriesStore((state) => state.episodeProviders);
  const episodesLoading = useSeriesStore((state) => state.episodesLoading);
  const episodesError = useSeriesStore((state) => state.episodesError);
  const loading = useSeriesStore((state) => state.loading);
  const error = useSeriesStore((state) => state.error);
  const language = i18n.resolvedLanguage ?? "en";
  const matchingPreview =
    episodePreview && episodePreview.seriesId === id
      ? episodePreview.providers
      : noEpisodeProviders;
  const hasFullEpisodeData = fullEpisodeProviders.some((provider) =>
    audioTypes.some((audio) => (provider.episodes?.[audio]?.length ?? 0) > 0),
  );
  const episodeProviders = hasFullEpisodeData
    ? fullEpisodeProviders
    : matchingPreview;
  const episodeChoices = useMemo(() => {
    const availableProviders = episodeProviders.filter((provider) =>
      audioTypes.some((audio) => (provider.episodes?.[audio]?.length ?? 0) > 0),
    );
    const choicesById = new Map<number, EpisodeChoice>();
    for (const provider of availableProviders) {
      for (const audio of audioTypes) {
        for (const episode of provider.episodes?.[audio] ?? []) {
          const choice = choicesById.get(episode.number) ?? {
            number: episode.number,
            candidates: [],
          };
          if (
            !choice.candidates.some(
              (candidate) =>
                candidate.provider === provider.name &&
                candidate.episode.audio === episode.audio,
            )
          ) {
            choice.candidates.push({ provider: provider.name, episode });
          }
          choicesById.set(episode.number, choice);
        }
      }
    }
    return [...choicesById.values()].sort(
      (first, second) => second.number - first.number,
    );
  }, [episodeProviders]);

  function updateEpisodePage(update: (current: number) => number) {
    setEpisodePagination((current) => ({
      seriesId: id ?? null,
      page: update(
        current.seriesId === (id ?? null) ? current.page : 1,
      ),
    }));
  }

  useEffect(() => {
    if (!id) return;
    let active = true;
    void getEpisodePreview(id)
      .then((providers) => {
        if (active) setEpisodePreview({ seriesId: id, providers });
      })
      .catch(() => undefined);
    void loadSeries(id);
    void loadEpisodes(id);
    return () => {
      active = false;
    };
  }, [id, loadEpisodes, loadSeries]);

  if (loading || (!selectedSeries && !error)) {
    return (
      <main className="page-shell [width:min(100%_-_2rem,_1440px)] [margin:0_auto] [padding:1.5rem_0_3rem] [color:var(--app-text)] [&_h1]:[margin:0_0_1.25rem] [&_h1]:[font-size:clamp(1.45rem,_2.5vw,_2rem)] [&_h1]:[font-weight:850] [&_h1]:[letter-spacing:-0.035em] [&_h2]:[margin:0.9rem_0_0.55rem] [&_h2]:[font-size:1.1rem] [&_h2]:[font-weight:750] [&_section]:[margin-top:0.85rem] [&_section]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_section]:[border-radius:5px] [&_section]:[padding:0.85rem] [&_section]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_dl]:[margin-top:0.85rem] [&_dl]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_dl]:[border-radius:5px] [&_dl]:[padding:0.85rem] [&_dl]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_>_a]:[display:inline-flex] [&_>_a]:[margin-bottom:1rem] [&_>_a]:[border-radius:0.65rem] [&_>_a]:[padding:0.5rem_0.75rem] [&_>_a]:[text-decoration:none] [&_>_a]:[transition:background-color_160ms_ease] [&_>_a:hover]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_a:focus-visible]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_img]:[max-width:min(100%,_28rem)] [&_>_img]:[border-radius:1rem] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.2)] [&_dl]:[display:grid] [&_dl]:[grid-template-columns:repeat(auto-fit,_minmax(9rem,_1fr))] [&_dl]:[gap:1rem] [&_dt]:[color:var(--app-muted)] [&_dt]:[font-size:0.85rem] [&_dd]:[margin:0.25rem_0_0] [&_dd]:[font-weight:700]">
        <DetailPageSkeleton />
      </main>
    );
  }
  if (error) return <main className="page-shell [width:min(100%_-_2rem,_1440px)] [margin:0_auto] [padding:1.5rem_0_3rem] [color:var(--app-text)] [&_h1]:[margin:0_0_1.25rem] [&_h1]:[font-size:clamp(1.45rem,_2.5vw,_2rem)] [&_h1]:[font-weight:850] [&_h1]:[letter-spacing:-0.035em] [&_h2]:[margin:0.9rem_0_0.55rem] [&_h2]:[font-size:1.1rem] [&_h2]:[font-weight:750] [&_section]:[margin-top:0.85rem] [&_section]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_section]:[border-radius:5px] [&_section]:[padding:0.85rem] [&_section]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_dl]:[margin-top:0.85rem] [&_dl]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_dl]:[border-radius:5px] [&_dl]:[padding:0.85rem] [&_dl]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_>_a]:[display:inline-flex] [&_>_a]:[margin-bottom:1rem] [&_>_a]:[border-radius:0.65rem] [&_>_a]:[padding:0.5rem_0.75rem] [&_>_a]:[text-decoration:none] [&_>_a]:[transition:background-color_160ms_ease] [&_>_a:hover]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_a:focus-visible]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_img]:[max-width:min(100%,_28rem)] [&_>_img]:[border-radius:1rem] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.2)] [&_dl]:[display:grid] [&_dl]:[grid-template-columns:repeat(auto-fit,_minmax(9rem,_1fr))] [&_dl]:[gap:1rem] [&_dt]:[color:var(--app-muted)] [&_dt]:[font-size:0.85rem] [&_dd]:[margin:0.25rem_0_0] [&_dd]:[font-weight:700]"><Seo title={t("seoLoadingTitle")} description="" noIndex /><p role="alert">{t("seriesLoadError", { detail: error })}</p></main>;
  if (!selectedSeries) return <main className="page-shell [width:min(100%_-_2rem,_1440px)] [margin:0_auto] [padding:1.5rem_0_3rem] [color:var(--app-text)] [&_h1]:[margin:0_0_1.25rem] [&_h1]:[font-size:clamp(1.45rem,_2.5vw,_2rem)] [&_h1]:[font-weight:850] [&_h1]:[letter-spacing:-0.035em] [&_h2]:[margin:0.9rem_0_0.55rem] [&_h2]:[font-size:1.1rem] [&_h2]:[font-weight:750] [&_section]:[margin-top:0.85rem] [&_section]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_section]:[border-radius:5px] [&_section]:[padding:0.85rem] [&_section]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_dl]:[margin-top:0.85rem] [&_dl]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_dl]:[border-radius:5px] [&_dl]:[padding:0.85rem] [&_dl]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_>_a]:[display:inline-flex] [&_>_a]:[margin-bottom:1rem] [&_>_a]:[border-radius:0.65rem] [&_>_a]:[padding:0.5rem_0.75rem] [&_>_a]:[text-decoration:none] [&_>_a]:[transition:background-color_160ms_ease] [&_>_a:hover]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_a:focus-visible]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_img]:[max-width:min(100%,_28rem)] [&_>_img]:[border-radius:1rem] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.2)] [&_dl]:[display:grid] [&_dl]:[grid-template-columns:repeat(auto-fit,_minmax(9rem,_1fr))] [&_dl]:[gap:1rem] [&_dt]:[color:var(--app-muted)] [&_dt]:[font-size:0.85rem] [&_dd]:[margin:0.25rem_0_0] [&_dd]:[font-weight:700]"><Seo title={t("seoLoadingTitle")} description="" noIndex /><p>{t("seriesNotFound")}</p></main>;

  const title =
    (language.startsWith("en")
      ? selectedSeries.title.english
      : selectedSeries.title.romaji) ??
    selectedSeries.title.romaji ??
    selectedSeries.title.english ??
    selectedSeries.title.native ??
    `Series ${selectedSeries.id}`;
  const description = formatDescription(selectedSeries.description);
  const alternateTitles = [
    selectedSeries.title.romaji,
    selectedSeries.title.native,
    selectedSeries.title.english,
  ].filter(
    (value): value is string => Boolean(value && value !== title),
  );
  const legalLinks = selectedSeries.isAdult
    ? []
    : [
        ...(selectedSeries.externalLinks ?? []),
        ...(selectedSeries.siteUrl
          ? [{ url: selectedSeries.siteUrl, site: "AniList", type: "INFO" }]
          : []),
      ]
        .filter((link) => URL.canParse(link.url) && /^https?:$/.test(new URL(link.url).protocol))
        .filter(
          (link, index, links) =>
            links.findIndex((candidate) => candidate.url === link.url) === index,
        )
        .slice(0, 8);
  const seriesPoster =
    selectedSeries.coverImage?.extraLarge ??
    selectedSeries.coverImage?.large ??
    undefined;
  const seasonOptions = [
    {
      id: selectedSeries.id,
      title,
      format: selectedSeries.format,
      seasonYear: selectedSeries.seasonYear,
    },
    ...(selectedSeries.relations ?? [])
      .filter(
        (relation) =>
          relation.type === "ANIME" &&
          (relation.relationType === "PREQUEL" ||
            relation.relationType === "SEQUEL") &&
          (relation.format === "TV" || relation.format === "ONA"),
      )
      .map((relation) => ({
        id: relation.id,
        title: relation.title,
        format: relation.format,
        seasonYear: relation.seasonYear,
      })),
  ]
    .filter(
      (option, index, list) =>
        list.findIndex((candidate) => candidate.id === option.id) === index,
    )
    .sort(
      (first, second) =>
        (first.seasonYear ?? first.id) - (second.seasonYear ?? second.id),
    );
  const detailRecommendations = (selectedSeries.recommendations ?? [])

    .slice(0, 12);
  const seoFacts = [
    selectedSeries.genres?.length
      ? `${t("genre")}: ${selectedSeries.genres.join(", ")}`
      : "",
    selectedSeries.status ? `${t("status")}: ${selectedSeries.status}` : "",
    selectedSeries.episodes != null
      ? `${t("episodes")}: ${selectedSeries.episodes}`
      : "",
  ].filter(Boolean);
  const seoDescription = description || seoFacts.join(" · ");
  const episodePageCount = Math.ceil(episodeChoices.length / episodesPerPage);
  const visibleEpisodeChoices = episodeChoices.slice(
    (episodePage - 1) * episodesPerPage,
    episodePage * episodesPerPage,
  );
  return (
    <main className="page-shell [width:min(100%_-_2rem,_1440px)] [margin:0_auto] [padding:1.5rem_0_3rem] [color:var(--app-text)] [&_h1]:[margin:0_0_1.25rem] [&_h1]:[font-size:clamp(1.45rem,_2.5vw,_2rem)] [&_h1]:[font-weight:850] [&_h1]:[letter-spacing:-0.035em] [&_h2]:[margin:0.9rem_0_0.55rem] [&_h2]:[font-size:1.1rem] [&_h2]:[font-weight:750] [&_section]:[margin-top:0.85rem] [&_section]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_section]:[border-radius:5px] [&_section]:[padding:0.85rem] [&_section]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_dl]:[margin-top:0.85rem] [&_dl]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_dl]:[border-radius:5px] [&_dl]:[padding:0.85rem] [&_dl]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_>_a]:[display:inline-flex] [&_>_a]:[margin-bottom:1rem] [&_>_a]:[border-radius:0.65rem] [&_>_a]:[padding:0.5rem_0.75rem] [&_>_a]:[text-decoration:none] [&_>_a]:[transition:background-color_160ms_ease] [&_>_a:hover]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_a:focus-visible]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_img]:[max-width:min(100%,_28rem)] [&_>_img]:[border-radius:1rem] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.2)] [&_dl]:[display:grid] [&_dl]:[grid-template-columns:repeat(auto-fit,_minmax(9rem,_1fr))] [&_dl]:[gap:1rem] [&_dt]:[color:var(--app-muted)] [&_dt]:[font-size:0.85rem] [&_dd]:[margin:0.25rem_0_0] [&_dd]:[font-weight:700]">
      <Seo
        title={t("seoAnimeDetailTitle", { title })}
        description={seoDescription}
        image={seriesPoster}
        pageType="TVSeries"
        structuredData={{
          name: title,
          ...(description ? { description } : {}),
          ...(seriesPoster ? { image: seriesPoster } : {}),
          ...(selectedSeries.genres?.length
            ? { genre: selectedSeries.genres }
            : {}),
          ...(selectedSeries.episodes != null
            ? { numberOfEpisodes: selectedSeries.episodes }
            : {}),
          ...(selectedSeries.startDate?.year
            ? { datePublished: String(selectedSeries.startDate.year) }
            : {}),
        }}
        breadcrumbs={[
          { name: "OtakuVerse", path: "/" },
          { name: t("anime"), path: "/animes" },
          { name: title },
        ]}
      />
      <div className="media-detail__hero anime-detail__hero [display:grid] [grid-template-columns:minmax(12rem,_20rem)_minmax(0,_1fr)] [align-items:start] [gap:clamp(1.25rem,_4vw,_3rem)] [margin:1.5rem_0_2rem] [&_>_img]:[width:100%] [&_>_img]:[max-height:34rem] [&_>_img]:[border-radius:5px] [&_>_img]:[object-fit:cover] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.25)] max-[420px]:[grid-template-columns:minmax(0,_1fr)] max-[760px]:[grid-template-columns:minmax(9rem,_32%)_minmax(0,_1fr)] [border-radius:5px] [grid-template-columns:minmax(18rem,_28rem)_minmax(0,_1fr)] [&_>_img]:[max-height:48rem] max-[600px]:[grid-template-columns:minmax(0,_1fr)] max-[600px]:[&_>_img]:[width:min(100%,_28rem)] max-[600px]:[&_>_img]:[max-height:none] max-[600px]:[&_>_img]:[justify-self:center]">
        {(selectedSeries.coverImage?.extraLarge ||
          selectedSeries.coverImage?.large) && (
          <img
            src={
              selectedSeries.coverImage.extraLarge ??
              selectedSeries.coverImage.large ??
              undefined
            }
            alt={title}
            loading="lazy"
            decoding="async"
          />
        )}
        <div className="media-detail__content [min-width:0] [&_>_h1]:[margin-top:0] [&_>_section]:[margin:0.75rem_0] [&_>_section]:[border:0] [&_>_section]:[padding:0] [&_>_section]:[background:transparent] [&_>_section_p]:[margin:0.35rem_0] [&_>_section_p]:[line-height:1.55]">
          <div className="anime-detail__title-row [display:flex] [flex-wrap:wrap] [align-items:center] [gap:0.75rem] [margin-bottom:0.4rem] [&_h1]:[margin:0]">
            <h1>{title}</h1>
            {selectedSeries.status && (
              <span className="anime-detail__status [display:inline-flex] [align-items:center] [border:1px_solid_color-mix(in_srgb,_var(--app-primary)_45%,_transparent)] [border-radius:999px] [padding:0.3rem_0.65rem] [background:color-mix(in_srgb,_var(--app-primary)_16%,_var(--app-surface))] [color:var(--app-primary)] [font-size:0.75rem] [font-weight:700] [letter-spacing:0.04em] [text-transform:uppercase]" aria-label={t("status")}>
                {selectedSeries.status}
              </span>
            )}
          </div>
          {alternateTitles.length > 0 && (
            <p className="media-detail__alternate-title [color:var(--app-muted)]">
              {alternateTitles.join(" · ")}
            </p>
          )}
          {description && (
            <section>
              <h2>{t("synopsis")}</h2>
              <p className="media-detail__synopsis [white-space:pre-line] [overflow-wrap:anywhere]">{description}</p>
            </section>
          )}
          {legalLinks.length > 0 && (
            <section aria-label={t("whereToWatch")}>
              <h2>{t("whereToWatch")}</h2>
              <div className="[display:flex] [flex-wrap:wrap] [gap:0.5rem]">
                {legalLinks.map((link) => (
                  <a
                    key={link.url}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="[border:1px_solid_color-mix(in_srgb,_var(--app-primary)_38%,_transparent)] [border-radius:999px] [padding:0.45rem_0.8rem] [background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [color:var(--app-primary)] [font-size:0.85rem] [font-weight:700] [text-decoration:none]"
                  >
                    {t("watchOnSite", { site: link.site })}
                  </a>
                ))}
              </div>
            </section>
          )}
          {selectedSeries.genres && selectedSeries.genres.length > 0 && (
            <dl>
              <div className="media-detail__metadata--inline [.page-shell_dl_>_&]:[grid-column:1_/_-1] [.page-shell_dl_>_&_dd]:[display:block] [.page-shell_dl_>_&_dd]:[line-height:1.5] [.page-shell_dl_>_&_dd]:[overflow-wrap:anywhere]">
                <dt>{t("genre")}</dt>
                <dd>{selectedSeries.genres.join(" · ")}</dd>
              </div>
            </dl>
          )}
          {seasonOptions.length > 1 && (
            <section className="media-detail__seasons" aria-label={t("seasons")}>
              <h2>{t("seasons")}</h2>
              <div className="media-detail__season-buttons [display:flex] [flex-wrap:wrap] [gap:0.5rem]">
                {seasonOptions.map((season, index) => (
                  <button
                    key={season.id}
                    type="button"
                    className={"media-detail__season-button [max-width:100%] [border:1px_solid_color-mix(in_srgb,_var(--app-primary)_38%,_transparent)] [padding:0.55rem_0.8rem] [background:var(--app-surface)] [color:var(--app-text)] [cursor:pointer] [text-align:left] [&:hover]:[border-color:var(--app-primary)] [&:hover]:[background:color-mix(in_srgb,_var(--app-primary)_16%,_var(--app-surface))] [&:hover]:[color:var(--app-primary)] [&[aria-current=\"page\"}]]:[border-color:var(--app-primary)] [&[aria-current=\"page\"]]:[background:color-mix(in_srgb,_var(--app-primary)_16%,_var(--app-surface))] [&[aria-current=\"page\"]]:[color:var(--app-primary)]"}
                    aria-current={season.id === selectedSeries.id ? "page" : undefined}
                    onClick={() =>
                      navigate(
                        `/animes/${encodeURIComponent(season.title)}/series/${season.id}`,
                      )
                    }
                  >
                    {t("seasonNumber", { number: index + 1 })}
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      <section id="episode-list">
        <h2>{t("episodes")}</h2>
        {episodesLoading && episodeChoices.length === 0 ? (
          <ChapterListSkeleton count={5} />
        ) : episodesError && episodeChoices.length === 0 ? (
          <p role="status">{t("catalogUnavailable")}</p>
        ) : episodeChoices.length > 0 ? (
          <>
            {episodesLoading && (
              <p role="status">{t("loadingChapters")}</p>
            )}
            <ol className="anime-episode-grid max-[760px]:[.manga-chapters&]:[grid-template-columns:repeat(2,_minmax(0,_1fr))] max-[760px]:[grid-template-columns:repeat(2,_minmax(0,_1fr))] [display:grid] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:0.65rem] [margin:0] [padding:0] [list-style:none] max-[600px]:[grid-template-columns:repeat(2,_minmax(0,_1fr))]">
              {visibleEpisodeChoices.map((choice) => {
                const versions = choice.candidates.filter(
                  (candidate) => candidate.episode.audio !== "raw",
                );
                const subtitledVersions = versions.filter(
                  (candidate) => candidate.episode.audio === "sub",
                );
                const episodeCandidate =
                  subtitledVersions.find(
                    (candidate) => candidate.provider === "animegg",
                  ) ??
                  subtitledVersions.find(
                    (candidate) => candidate.provider === "reanime",
                  ) ??
                  subtitledVersions[0] ??
                  versions.find((candidate) => candidate.provider === "animegg") ??
                  versions[0] ??
                  null;
                if (!episodeCandidate) return null;
                const episodeAirDate =
                  episodeCandidate.episode.airDate ??
                  (selectedSeries.nextAiringEpisode?.episode === choice.number
                    ? new Date(
                        selectedSeries.nextAiringEpisode.airingAt * 1000,
                      ).toISOString()
                    : null);

                return (
                  <li key={choice.number}>
                    <article className="anime-episode-card anime-episode-card--selectable [display:flex] [align-items:flex-start] [gap:0.65rem] [border:1px_solid_color-mix(in_srgb,_var(--app-muted)_22%,_transparent)] [border-radius:5px] [padding:0.7rem] [background:var(--app-surface)] [&_time]:[color:rgb(255_255_255_/_84%)] [&_time]:[font-size:0.78rem] [display:grid]">
                      <Link
                        className="anime-episode-card__select [display:block] [position:relative] [width:100%] [min-width:0] [border:0] [padding:0] [background:transparent] [color:var(--app-text)] [text-align:left] [cursor:pointer] [text-decoration:none] [&:focus-visible]:[border-radius:4px] [&:focus-visible]:[outline:2px_solid_var(--app-primary)] [&:focus-visible]:[outline-offset:3px]"
                        to={
                          `/animes/${encodeURIComponent(title)}/series/${selectedSeries.id}` +
                          `/episode/${episodeCandidate.provider}/${episodeCandidate.episode.audio}/${choice.number}`
                        }
                        aria-label={t("playEpisode", { number: choice.number })}
                      >
                        <div className="anime-episode-card__thumbnail [position:relative] [width:100%] [aspect-ratio:2_/_1] [overflow:hidden] [border-radius:4px] [background:var(--app-surface)] [&_>_img]:[position:absolute] [&_>_img]:[inset:0] [&_>_img]:[width:100%] [&_>_img]:[height:100%] [&_>_img]:[object-fit:cover]">
                          {(episodeCandidate.episode.image || seriesPoster) && (
                            <img
                              src={episodeCandidate.episode.image ?? seriesPoster}
                              alt=""
                              loading="lazy"
                              decoding="async"
                            />
                          )}
                          <span className="anime-episode-card__details [position:absolute] [inset:auto_0_0] [display:grid] [min-width:0] [gap:0.2rem] [padding:1.8rem_0.75rem_0.65rem] [background:linear-gradient(transparent,_rgb(0_0_0_/_82%))] [color:#fff] [&_>_*]:[max-width:100%] [&_>_*]:[overflow-wrap:anywhere]">
                            <strong>{t("episode", { number: choice.number })}</strong>
                            {episodeAirDate && (
                              <time dateTime={episodeAirDate}>
                                {formatAirDate(episodeAirDate, language)}
                              </time>
                            )}
                          </span>
                        </div>
                      </Link>
                    </article>
                  </li>
                );
              })}
            </ol>
            {episodePageCount > 1 && (
              <nav
                className={"media-catalog__pagination [background:var(--app-surface)] [color:var(--app-text)] [display:flex] [flex-wrap:wrap] [align-items:center] [gap:0.65rem] [justify-content:center] [margin-top:1.5rem] [&_button[aria-current=\"page\"}]]:[font-weight:700] [&_button[aria-current=\"page\"]]:[outline:2px_solid_currentColor] [&_button]:[border-color:color-mix(in_srgb,_var(--app-primary)_28%,_transparent)] [&_button]:[border-radius:0.75rem] [&_button]:[padding:0.65rem_0.95rem] [&_button]:[background:color-mix(in_srgb,_var(--app-primary)_10%,_var(--app-surface))] [&_button]:[font-weight:650] [&_button]:[transition:background-color_160ms_ease,_transform_160ms_ease] [&_button:not(:disabled):hover]:[background:color-mix(in_srgb,_var(--app-primary)_22%,_var(--app-surface))] [&_button:not(:disabled):hover]:[transform:translateY(-1px)] [border-radius:5px]"}
                aria-label={t("episodes")}
              >
                <button
                  type="button"
                  disabled={episodePage <= 1}
                  onClick={() => {
                    updateEpisodePage((current) => current - 1);
                    document.getElementById("episode-list")?.scrollIntoView({
                      behavior: "smooth",
                      block: "start",
                    });
                  }}
                >
                  {t("previousPage")}
                </button>
                <span>
                  {t("pageOf", { page: episodePage, total: episodePageCount })}
                </span>
                <button
                  type="button"
                  disabled={episodePage >= episodePageCount}
                  onClick={() => {
                    updateEpisodePage((current) => current + 1);
                    document.getElementById("episode-list")?.scrollIntoView({
                      behavior: "smooth",
                      block: "start",
                    });
                  }}
                >
                  {t("nextPage")}
                </button>
              </nav>
            )}
          </>
        ) : (
          <p>{t("noEpisodeList")}</p>
        )}
      </section>

      <section>
        {detailRecommendations.length > 0 ? (
          <Carousel
            label={t("recommendations")}
            heading={t("recommendations")}
            previousLabel={t("carouselPrevious")}
            nextLabel={t("carouselNext")}
          >
            {detailRecommendations.map((recommendation) => {
              const recommendationTitle =
                recommendation.title || `Series ${recommendation.id}`;
              return (
                <MediaCard
                  key={recommendation.id}
                  title={recommendationTitle}
                  image={recommendation.poster}
                  posterOnly
                  to={`/animes/${encodeURIComponent(recommendationTitle)}/series/${recommendation.id}`}
                />
              );
            })}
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

export default AnimeDetails;