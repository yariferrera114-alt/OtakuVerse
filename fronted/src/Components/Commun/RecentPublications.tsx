import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "../../navigation";
import { getLatestChapters, type MangaCategory } from "../../api/manga.api";
import { getEpisodePreview } from "../../api/series.api";
import type {
  MangaChapter,
  MangaTranslation,
} from "../../interfaces/manga.interface";
import type {
  SeriesEpisode,
  SeriesEpisodeProvider,
} from "../../interfaces/Series.interface";
import { SkeletonBlock } from "./LoadingSkeleton";

const publicationSectionClasses =
  "mt-3 w-full min-w-0 border-t border-white/10 pt-2 text-left [&_h4]:mb-2 [&_h4]:text-left [&_h4]:font-semibold [.series-recent-grid_&]:mt-0 [.series-recent-grid_&]:border-t-0 [.series-recent-grid_&]:pt-0 [.media-grid--recent_&]:mt-2 [.media-grid--recent_&]:border-t-0 [.media-grid--recent_&]:pt-0";
const publicationListClasses =
  "m-0 grid w-full list-none justify-items-start gap-1 !p-0 !pl-0 text-left";
const publicationItemClasses =
  "grid w-full min-w-0 grid-cols-1 justify-items-start justify-self-start p-0 text-left text-xs";
const publicationLinkClasses =
  "col-span-full grid w-full min-w-0 cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center justify-self-start gap-x-1 overflow-hidden rounded-lg px-1 py-1 text-left font-medium !text-left text-[var(--app-text)] no-underline transition-[background-color,color,transform] duration-150 hover:translate-x-0.5 hover:bg-white/5 hover:text-[var(--app-primary)] focus-visible:translate-x-0.5 focus-visible:bg-white/5 focus-visible:text-[var(--app-primary)] [&>time]:ml-auto [&>time]:whitespace-nowrap [&>time]:text-right [&>time]:text-[0.66rem] [&>time]:text-[var(--app-muted)]";
const publicationTitleClasses =
  "min-w-0 line-clamp-2 break-words text-left font-semibold";

function useNearViewport<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [visible, setVisible] = useState(
    () => !("IntersectionObserver" in window),
  );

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

  return { ref, visible };
}

export function relativeDate(value: string | null | undefined, language: string) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  const seconds = Math.round((date.getTime() - Date.now()) / 1000);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31_536_000],
    ["month", 2_592_000],
    ["week", 604_800],
    ["day", 86_400],
    ["hour", 3_600],
    ["minute", 60],
  ];
  const formatter = new Intl.RelativeTimeFormat(language, { numeric: "auto" });
  for (const [unit, length] of units) {
    if (Math.abs(seconds) >= length) {
      return formatter.format(Math.round(seconds / length), unit);
    }
  }
  return formatter.format(seconds, "second");
}

function publicationDate(value: string | null | undefined, language: string) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(language, { dateStyle: "medium" }).format(date);
}

function latestRelease(
  chapter: MangaChapter,
  language: string,
): MangaTranslation | undefined {
  const selectedLanguage = language.startsWith("es") ? "es" : "en";
  const matching = chapter.translations.filter((translation) => {
    const value = translation.language?.trim().toLowerCase() ?? "";
    return selectedLanguage === "es"
      ? value === "es" ||
          value.startsWith("es-") ||
          value.includes("spanish") ||
          value.includes("español")
      : value === "en" ||
          value.startsWith("en-") ||
          value.includes("english");
  });
  const recentFirst = (left: MangaTranslation, right: MangaTranslation) => {
    const leftDate = left.date ? new Date(left.date).getTime() : Number.NaN;
    const rightDate = right.date ? new Date(right.date).getTime() : Number.NaN;
    if (Number.isNaN(leftDate)) return Number.isNaN(rightDate) ? 0 : 1;
    if (Number.isNaN(rightDate)) return -1;
    return rightDate - leftDate;
  };
  return [...(matching.length > 0 ? matching : chapter.translations)]
    .sort(recentFirst)[0];
}

interface RecentMangaPublicationsProps {
  mangaId: string;
  title: string;
  category: MangaCategory | "adult";
  language: string;
  onLanguagesAvailable?: (mangaId: string, languages: string[]) => void;
}

export function RecentMangaPublications({
  mangaId,
  title,
  category,
  language,
  onLanguagesAvailable,
}: RecentMangaPublicationsProps) {
  const { t } = useTranslation();
  const { ref, visible } = useNearViewport<HTMLElement>();
  const onLanguagesAvailableRef = useRef(onLanguagesAvailable);
  useEffect(() => {
    onLanguagesAvailableRef.current = onLanguagesAvailable;
  }, [onLanguagesAvailable]);
  const loadChapters = useCallback(
    () =>
      getLatestChapters(
        mangaId,
        3,
        "all",
        category !== "adult",
        title,
      ),
    [category, mangaId, title],
  );
  const query = useQuery({
    queryKey: ["latest-chapters", mangaId, category, title],
    queryFn: loadChapters,
    enabled: visible,
  });
  const chapters = useMemo<MangaChapter[] | null>(() => {
    if (!query.data) return null;
    return query.data
      .map((chapter, index) => ({
        chapter,
        index,
        release: latestRelease(chapter, language),
      }))
      .sort((left, right) => {
        const leftDate = left.release?.date
          ? new Date(left.release.date).getTime()
          : Number.NaN;
        const rightDate = right.release?.date
          ? new Date(right.release.date).getTime()
          : Number.NaN;
        if (Number.isNaN(leftDate)) {
          return Number.isNaN(rightDate) ? left.index - right.index : 1;
        }
        if (Number.isNaN(rightDate)) return -1;
        return rightDate - leftDate;
      })
      .slice(0, 3)
      .map(({ chapter }) => chapter);
  }, [language, query.data]);
  const error =
    query.error instanceof Error
      ? query.error.message
      : query.error
        ? t("unknownError")
        : null;

  useEffect(() => {
    if (!chapters) return;
    onLanguagesAvailableRef.current?.(
      mangaId,
      [
        ...new Set(
          chapters.flatMap((chapter) =>
            chapter.translations
              .map((translation) =>
                translation.language?.trim().toLowerCase(),
              )
              .filter((value): value is string => Boolean(value)),
          ),
        ),
      ],
    );
  }, [chapters, mangaId]);

  return (
    <section className={publicationSectionClasses} ref={ref}>
      <h4>{t("chapters")}</h4>
      {!visible && <SkeletonBlock className="publication-skeleton [width:100%] [height:3.25rem] [margin-top:0.6rem] [border-radius:0.6rem]" />}
      {visible && chapters === null && !error && <SkeletonBlock className="publication-skeleton [width:100%] [height:3.25rem] [margin-top:0.6rem] [border-radius:0.6rem]" />}
      {error && (
        <p role="status">{t("catalogUnavailable")}</p>
      )}
      {chapters && chapters.length > 0 && (
        <ul className={publicationListClasses}>
          {chapters.map((chapter, index) => {
            const release = latestRelease(chapter, language);
            const label = t("chapter", { number: chapter.number ?? "?" });
            const chapterName =
              release?.name ??
              chapter.title ??
              (chapter.number !== undefined
                ? String(chapter.number)
                : t("publication"));
            const date = relativeDate(release?.date, language);
            const details = (
              <>
                <span className="text-[var(--app-primary)]" aria-hidden="true">
                  »
                </span>
                <span className={publicationTitleClasses}>{label}</span>
                {date && (
                  <time
                    dateTime={release?.date}
                    title={publicationDate(release?.date, language) ?? undefined}
                  >
                    {date}
                  </time>
                )}
              </>
            );

            return (
              <li
                className={publicationItemClasses}
                key={`${release?.id_chapter ?? label}-${index}`}
              >
                {release && (
                  <Link
                    className={publicationLinkClasses}
                    to={`/${encodeURIComponent(title)}/read/${encodeURIComponent(release.id_chapter)}/${encodeURIComponent(chapterName)}?type=${category}`}
                    aria-label={`${t("read")} ${label}`}
                  >
                    {details}
                  </Link>
                )}
                {!release && details}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function latestEpisodes(providers: SeriesEpisodeProvider[]) {
  const unique = new Map<number, {
    episode: SeriesEpisode;
    provider: SeriesEpisodeProvider["name"];
  }>();
  const audioPriority: Record<SeriesEpisode["audio"], number> = {
    sub: 0,
    dub: 1,
    raw: 2,
  };

  for (const provider of providers) {
    for (const audio of ["sub", "dub", "raw"] as const) {
      for (const episode of provider.episodes?.[audio] ?? []) {
        const existing = unique.get(episode.number);
        if (
          !existing ||
          audioPriority[episode.audio] < audioPriority[existing.episode.audio]
        ) {
          unique.set(episode.number, { episode, provider: provider.name });
        }
      }
    }
  }

  return [...unique.values()]
    .sort((left, right) => {
      const leftDate = left.episode.airDate
        ? new Date(left.episode.airDate).getTime()
        : Number.NaN;
      const rightDate = right.episode.airDate
        ? new Date(right.episode.airDate).getTime()
        : Number.NaN;
      if (!Number.isNaN(leftDate) && !Number.isNaN(rightDate)) {
        return rightDate - leftDate;
      }
      if (!Number.isNaN(leftDate)) return -1;
      if (!Number.isNaN(rightDate)) return 1;
      return right.episode.number - left.episode.number;
    })
    .slice(0, 3);
}

interface RecentSeriesPublicationsProps {
  seriesId: number;
  title: string;
  language: string;
  onAudioAvailable?: (
    seriesId: number,
    audioTypes: SeriesEpisode["audio"][],
  ) => void;
}

export function RecentSeriesPublications({
  seriesId,
  title,
  language,
  onAudioAvailable,
}: RecentSeriesPublicationsProps) {
  const { t } = useTranslation();
  const { ref, visible } = useNearViewport<HTMLElement>();
  const onAudioAvailableRef = useRef(onAudioAvailable);
  useEffect(() => {
    onAudioAvailableRef.current = onAudioAvailable;
  }, [onAudioAvailable]);
  const loadEpisodes = useCallback(
    () => getEpisodePreview(seriesId),
    [seriesId],
  );
  const query = useQuery({
    queryKey: ["episode-preview", seriesId],
    queryFn: loadEpisodes,
    enabled: visible,
  });
  const episodes = useMemo(
    () => (query.data ? latestEpisodes(query.data) : null),
    [query.data],
  );
  const error =
    query.error instanceof Error
      ? query.error.message
      : query.error
        ? t("unknownError")
        : null;

  useEffect(() => {
    if (!query.data) return;
    const audioTypes = [
      ...new Set(
        query.data.flatMap((provider) =>
          (["sub", "dub", "raw"] as const).filter(
            (audio) => (provider.episodes?.[audio]?.length ?? 0) > 0,
          ),
        ),
      ),
    ];
    onAudioAvailableRef.current?.(seriesId, audioTypes);
  }, [query.data, seriesId]);

  return (
    <section className={publicationSectionClasses} ref={ref}>
      <h4>{t("episodes")}</h4>
      {!visible && <SkeletonBlock className="publication-skeleton [width:100%] [height:3.25rem] [margin-top:0.6rem] [border-radius:0.6rem]" />}
      {visible && episodes === null && !error && <SkeletonBlock className="publication-skeleton [width:100%] [height:3.25rem] [margin-top:0.6rem] [border-radius:0.6rem]" />}
      {error && (
        <p role="alert">{t("episodesLoadError", { detail: error })}</p>
      )}
      {episodes?.length === 0 && <p>{t("noEpisodeList")}</p>}
      {episodes && episodes.length > 0 && (
        <ul className={publicationListClasses}>
          {episodes.map(({ episode, provider }) => {
            const playable = episode.audio !== "raw";
            const target =
              `/animes/${encodeURIComponent(title)}/series/${seriesId}` +
              `/episode/${provider}/${episode.audio}/${episode.number}`;
            return (
              <li
                className={publicationItemClasses}
                key={`${episode.number}:${episode.audio}`}
              >
                <Link
                  className={publicationLinkClasses}
                  to={playable ? target : `/animes/${encodeURIComponent(title)}/series/${seriesId}#episode-list`}
                  aria-label={t("playEpisode", { number: episode.number })}
                >
                  <span className="text-[var(--app-primary)]" aria-hidden="true">
                    »
                  </span>
                  <span className={publicationTitleClasses}>
                    {t("episode", { number: episode.number })}
                  </span>
                  {relativeDate(episode.airDate, language) && (
                    <time
                      dateTime={episode.airDate ?? undefined}
                      title={
                        publicationDate(episode.airDate, language) ?? undefined
                      }
                    >
                      {relativeDate(episode.airDate, language)}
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
