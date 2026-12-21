import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { RequestError } from "../../api/request-cache";
import {
  EPISODE_PROVIDERS,
  getAnimelokStream,
  getChapters,
  getProviderEpisodePlayback,
  getSeriesDetails,
  type AnimelokStream,
  type EpisodeSubtitleTrack,
  type EpisodeVideoSource,
} from "../../api/series.api";
import type {
  SeriesEpisode,
  SeriesEpisodeProvider,
  SeriesEpisodeProviderName,
  SeriesEpisodeWatchAudio,
} from "../../interfaces/Series.interface";
import { Link, useParams } from "../../navigation";
import { SkeletonBlock } from "../Commun/LoadingSkeleton";
import MediaVideo from "../Commun/MediaVideo";

interface EpisodeChoice {
  provider: SeriesEpisodeProviderName;
  episode: SeriesEpisode;
}
/*Otaku */
interface PlayerRouteData {
  key: string;
  title: string;
  episode: SeriesEpisode;
  providers: SeriesEpisodeProvider[];
  stream: AnimelokStream;
  playback: { audio: string; streams: EpisodeVideoSource[] } | null;
  playbackNotFound: boolean;
  legalEpisode?: { url: string; site: string } | null;
}

interface PlayerRouteError {
  key: string;
  error: string;
}

interface EpisodeLanguageScan {
  key: string;
  completed: number;
  total: number;
  matches: number[];
  failures: number;
}

function getSeriesTitle(
  title: NonNullable<Awaited<ReturnType<typeof getSeriesDetails>>["title"]>,
  id: string,
) {
  return title.english ?? title.romaji ?? title.native ?? `Series ${id}`;
}

function legalEpisodeFor(
  series: NonNullable<Awaited<ReturnType<typeof getSeriesDetails>>>,
  number: number,
) {
  const candidates = series.streamingEpisodes ?? [];
  const episode = candidates.find((item) =>
    new RegExp(`(?:ep(?:isode)?|#|e)\\s*0*${number}(?!\\d)`, "i").test(
      item.title ?? "",
    ),
  ) ?? candidates[number - 1];
  if (!episode || !URL.canParse(episode.url)) return null;
  const url = new URL(episode.url);
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  return { url: episode.url, site: episode.site?.trim() || url.hostname };
}

function makeEpisodeChoices(
  providers: SeriesEpisodeProvider[],
  audio: SeriesEpisodeWatchAudio,
): EpisodeChoice[] {
  const choices = new Map<string, EpisodeChoice>();
  for (const provider of providers) {
    for (const episode of provider.episodes?.[audio] ?? []) {
      choices.set(`${provider.name}:${audio}:${episode.number}`, {
        provider: provider.name,
        episode,
      });
    }
  }
  return [...choices.values()].sort((first, second) =>
    second.episode.number - first.episode.number ||
    first.provider.localeCompare(second.provider),
  );
}

function isSupportedSource(source: EpisodeVideoSource) {
  const type = source.type?.toLowerCase() ?? "";
  const sourceUrl = source.proxiedUrl ?? source.url;
  if (!URL.canParse(sourceUrl, window.location.href)) return false;
  const path = new URL(sourceUrl, window.location.href).pathname.toLowerCase();
  return (
    type === "embed" ||
    type.includes("hls") ||
    type.includes("mpegurl") ||
    type === "mp4" ||
    path.endsWith(".m3u8") ||
    path.endsWith(".mp4")
  );
}

function sourceMatchesLanguages(
  source: EpisodeVideoSource,
  audioLanguage: string,
  subtitleLanguageCode: string,
) {
  if (!isSupportedSource(source)) return false;
  if (
    audioLanguage &&
    source.audioLanguage?.trim() !== audioLanguage
  ) {
    return false;
  }
  return (
    !subtitleLanguageCode ||
    source.subtitles?.some(
      (track) => subtitleLanguage(track) === subtitleLanguageCode,
    ) === true
  );
}

function subtitleLanguage(track: EpisodeSubtitleTrack) {
  return track.srclang?.trim() || track.language?.trim() || track.label?.trim() || "";
}

function subtitleLanguageLabel(track: EpisodeSubtitleTrack) {
  return track.label?.trim() || subtitleLanguage(track);
}

function EpisodePlayer() {
  const { id, provider: providerName, audio, episode: episodeParam } =
    useParams<{
      id: string;
      provider: string;
      audio: string;
      episode: string;
    }>();
  const { t } = useTranslation();
  const [routeState, setRouteState] = useState<
    PlayerRouteData | PlayerRouteError | null
  >(null);
  const [episodePage, setEpisodePage] = useState(1);
  const [streamIndex, setStreamIndex] = useState(0);
  const [selectedAudioLanguage, setSelectedAudioLanguage] = useState("");
  const [selectedSubtitleLanguage, setSelectedSubtitleLanguage] = useState("");
  const [languageScan, setLanguageScan] = useState<EpisodeLanguageScan | null>(
    null,
  );
  const filterSeriesId = useRef<string | null>(null);
  const episodeNumber = Number(episodeParam);
  const validAudio: SeriesEpisodeWatchAudio | null =
    audio === "sub" || audio === "dub" ? audio : null;
  const validProvider = EPISODE_PROVIDERS.find(
    (candidate) => candidate === providerName,
  );
  const routeKey = `${id}:${providerName}:${audio}:${episodeParam}`;

  useEffect(() => {
    if (
      !id ||
      !validProvider ||
      !validAudio ||
      !Number.isInteger(episodeNumber) ||
      episodeNumber < 1
    ) {
      return;
    }

    let active = true;
    Promise.all([
      getSeriesDetails(id),
      getChapters(id, validProvider),
      Promise.allSettled([
        getAnimelokStream(id, episodeNumber),
        getProviderEpisodePlayback(id, validProvider, validAudio, episodeNumber),
      ]),
    ])
      .then(([series, providers, playbackResults]) => {
        if (!active) return;
        const [animelokResult, providerResult] = playbackResults;
        const stream =
          animelokResult.status === "fulfilled" ? animelokResult.value : null;
        const playback =
          providerResult.status === "fulfilled" ? providerResult.value : null;
        if (!stream && !playback) {
          const errors = [animelokResult, providerResult]
            .filter(
              (result): result is PromiseRejectedResult =>
                result.status === "rejected",
            )
            .map((result) =>
              result.reason instanceof Error
                ? result.reason.message
                : t("unknownError"),
            );
          throw new Error(errors.join("; ") || t("noEpisodeSources"));
        }
        const provider = providers.find(
          (candidate) => candidate.name === validProvider,
        );
        const selected = provider?.episodes?.[validAudio]?.find(
          (candidate) => candidate.number === episodeNumber,
        );
        if (!provider || !selected) {
          throw new Error(t("episodeNotFound"));
        }
        if (
          providerResult.status === "rejected" &&
          (stream !== null || playback !== null)
        ) {
          console.warn("Episode provider failed; using an alternate source.", {
            provider: validProvider,
            episode: episodeNumber,
            error:
              providerResult.reason instanceof Error
                ? providerResult.reason.message
                : providerResult.reason,
          });
        }

        const choices = makeEpisodeChoices(providers, validAudio);
        const selectedIndex = choices.findIndex(
          (choice) =>
            choice.episode.number === selected.number &&
            choice.provider === provider.name,
        );
        setRouteState({
          key: routeKey,
          title: getSeriesTitle(series.title, id),
          episode: selected,
          providers,
          stream: stream ?? {
            episodeNumber,
            preferQuality: "",
            sub: { embeds: [], best: null },
            dub: { embeds: [], best: null },
          },
          playback: playback
            ? { audio: playback.audio, streams: playback.streams }
            : null,
          playbackNotFound:
            providerResult.status === "rejected" &&
            providerResult.reason instanceof RequestError &&
            providerResult.reason.status === 404,
          legalEpisode: legalEpisodeFor(series, episodeNumber),
        });
        setStreamIndex(0);
        if (filterSeriesId.current !== id) {
          filterSeriesId.current = id;
          setSelectedAudioLanguage("");
          setSelectedSubtitleLanguage("");
        }
        setEpisodePage(Math.max(1, Math.ceil((selectedIndex + 1) / 24)));
      })
      .catch((cause: unknown) => {
        if (active) {
          setRouteState({
            key: routeKey,
            error: cause instanceof Error ? cause.message : t("unknownError"),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [
    episodeNumber,
    id,
    routeKey,
    t,
    validAudio,
    validProvider,
  ]);

  const routeData =
    routeState?.key === routeKey && "episode" in routeState
      ? routeState
      : null;
  const routeError =
    routeState?.key === routeKey && "error" in routeState
      ? routeState.error
      : null;
  const choices = useMemo(
    () => makeEpisodeChoices(routeData?.providers ?? [], validAudio ?? "sub"),
    [routeData?.providers, validAudio],
  );
  const versionFilterKey =
    routeData && id && validProvider && validAudio &&
    (selectedAudioLanguage || selectedSubtitleLanguage)
      ? `${routeKey}:${selectedAudioLanguage}:${selectedSubtitleLanguage}`
      : null;

  useEffect(() => {
    if (
      !versionFilterKey ||
      !routeData ||
      !id ||
      !validProvider ||
      !validAudio
    ) {
      return;
    }

    const scanKey = versionFilterKey;
    const currentRouteData = routeData;
    const currentId = id;
    const currentProvider = validProvider;
    const currentAudio = validAudio;
    const audioLanguage = selectedAudioLanguage;
    const subtitleLanguageCode = selectedSubtitleLanguage;
    let active = true;
    let nextIndex = 0;
    let completed = 0;
    let failures = 0;
    const matches = new Set<number>();
    const scanChoices = [
      ...new Map(
        choices.map((choice) => [
          `${choice.provider}:${choice.episode.number}`,
          choice,
        ]),
      ).values(),
    ];
    async function scanWorker() {
      while (active) {
        const index = nextIndex++;
        if (index >= scanChoices.length) return;
        const choice = scanChoices[index];
        try {
          let streams: EpisodeVideoSource[];
          if (
            choice.episode.number === episodeNumber &&
            choice.provider === currentProvider
          ) {
            if (!currentRouteData.playback) {
              if (!currentRouteData.playbackNotFound) failures += 1;
              streams = [];
            } else {
              streams = currentRouteData.playback.streams;
            }
          } else {
            const playback = await getProviderEpisodePlayback(
              currentId,
              choice.provider,
              currentAudio,
              choice.episode.number,
            );
            streams = playback.streams;
          }
          if (
            streams.some(
              (source) =>
                (!source.audio || source.audio === validAudio) &&
                sourceMatchesLanguages(
                  source,
                  audioLanguage,
                  subtitleLanguageCode,
                ),
            )
          ) {
            matches.add(choice.episode.number);
          }
        } catch (cause) {
          if (!(cause instanceof RequestError && cause.status === 404)) {
            failures += 1;
          }
        }
        completed += 1;
        if (active && (completed % 5 === 0 || completed === scanChoices.length)) {
          setLanguageScan({
            key: scanKey,
            completed,
            total: scanChoices.length,
            matches: [...matches],
            failures,
          });
          if (completed === scanChoices.length) {
            const matchedChoices = scanChoices.filter((item) =>
              matches.has(item.episode.number),
            );
            const currentIndex = matchedChoices.findIndex(
              (item) => item.episode.number === episodeNumber,
            );
            if (currentIndex >= 0) {
              setEpisodePage(Math.max(1, Math.ceil((currentIndex + 1) / 24)));
            }
          }
        }
      }
    }

    async function beginScan() {
      await Promise.resolve();
      if (!active) return;
      setLanguageScan({
        key: scanKey,
        completed: 0,
        total: scanChoices.length,
        matches: [],
        failures: 0,
      });
      if (scanChoices.length > 0) {
        await Promise.all(
          Array.from(
            { length: Math.min(4, scanChoices.length) },
            () => scanWorker(),
          ),
        );
      }
    }

    void beginScan();

    return () => {
      active = false;
    };
  }, [
    choices,
    episodeNumber,
    id,
    routeData,
    routeKey,
    selectedAudioLanguage,
    selectedSubtitleLanguage,
    validAudio,
    validProvider,
    versionFilterKey,
  ]);

  const selectedTrack =
    routeData && validAudio ? routeData.stream[validAudio] : null;
  const providerSources =
    routeData?.playback?.streams.filter(
      (source) =>
        isSupportedSource(source) &&
        (!source.audio || source.audio === validAudio),
    ) ?? [];
  const audioLanguages = [...new Set([
    ...providerSources
      .map((source) => source.audioLanguage?.trim())
      .filter((value): value is string => Boolean(value)),
    ...(selectedAudioLanguage ? [selectedAudioLanguage] : []),
  ])].sort();
  const subtitleTracks = providerSources.flatMap((source) => source.subtitles ?? []);
  const subtitleLanguageOptions = new Map(
    subtitleTracks
      .map((track) => [subtitleLanguage(track), subtitleLanguageLabel(track)] as const)
      .filter(([value]) => Boolean(value)),
  );
  if (selectedSubtitleLanguage && !subtitleLanguageOptions.has(selectedSubtitleLanguage)) {
    subtitleLanguageOptions.set(
      selectedSubtitleLanguage,
      selectedSubtitleLanguage,
    );
  }
  const subtitleLanguages = [...subtitleLanguageOptions];
  const filteredSources = providerSources.filter((source) =>
    sourceMatchesLanguages(
      source,
      selectedAudioLanguage,
      selectedSubtitleLanguage,
    ),
  );
  const activeLanguageScan =
    versionFilterKey && languageScan?.key === versionFilterKey
      ? languageScan
      : null;
  const languageScanLoading =
    versionFilterKey !== null &&
    (!activeLanguageScan ||
      activeLanguageScan.completed < activeLanguageScan.total);
  const visibleVersionChoices = versionFilterKey
    ? choices.filter((choice) =>
        activeLanguageScan?.matches.includes(choice.episode.number),
      )
    : choices;
  const episodeChoicesByNumber = new Map<number, EpisodeChoice[]>();
  for (const choice of visibleVersionChoices) {
    const candidates = episodeChoicesByNumber.get(choice.episode.number) ?? [];
    candidates.push(choice);
    episodeChoicesByNumber.set(choice.episode.number, candidates);
  }
  const uniqueEpisodeChoices = [...episodeChoicesByNumber.entries()]
    .map(([number, candidates]) => ({
      number,
      choice:
        candidates.find((candidate) => candidate.provider === validProvider) ??
        candidates[0],
    }))
    .sort((first, second) => second.number - first.number);
  const selectedSource =
    filteredSources[streamIndex] ?? filteredSources[0] ?? null;
  const selectedEmbed = selectedTrack?.embeds[streamIndex] ?? selectedTrack?.embeds[0];
  const pageSize = 24;
  const pageCount = Math.ceil(uniqueEpisodeChoices.length / pageSize);
  const visibleChoices = uniqueEpisodeChoices.slice(
    (episodePage - 1) * pageSize,
    episodePage * pageSize,
  );
  const seriesPath = routeData
    ? `/animes/${encodeURIComponent(routeData.title)}/series/${id}`
    : "/animes";
  const fallbackMessage =
    routeData?.playback && providerSources.length === 0
      ? t("providerSourceUnsupported")
      : null;

  if (
    !id ||
    !validProvider ||
    !validAudio ||
    !Number.isInteger(episodeNumber) ||
    episodeNumber < 1
  ) {
    return (
      <main className="page-shell [width:min(100%_-_2rem,_1440px)] [margin:0_auto] [padding:1.5rem_0_3rem] [color:var(--app-text)] [&_h1]:[margin:0_0_1.25rem] [&_h1]:[font-size:clamp(1.45rem,_2.5vw,_2rem)] [&_h1]:[font-weight:850] [&_h1]:[letter-spacing:-0.035em] [&_h2]:[margin:0.9rem_0_0.55rem] [&_h2]:[font-size:1.1rem] [&_h2]:[font-weight:750] [&_section]:[margin-top:0.85rem] [&_section]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_section]:[border-radius:5px] [&_section]:[padding:0.85rem] [&_section]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_dl]:[margin-top:0.85rem] [&_dl]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_dl]:[border-radius:5px] [&_dl]:[padding:0.85rem] [&_dl]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_>_a]:[display:inline-flex] [&_>_a]:[margin-bottom:1rem] [&_>_a]:[border-radius:0.65rem] [&_>_a]:[padding:0.5rem_0.75rem] [&_>_a]:[text-decoration:none] [&_>_a]:[transition:background-color_160ms_ease] [&_>_a:hover]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_a:focus-visible]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_img]:[max-width:min(100%,_28rem)] [&_>_img]:[border-radius:1rem] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.2)] [&_dl]:[display:grid] [&_dl]:[grid-template-columns:repeat(auto-fit,_minmax(9rem,_1fr))] [&_dl]:[gap:1rem] [&_dt]:[color:var(--app-muted)] [&_dt]:[font-size:0.85rem] [&_dd]:[margin:0.25rem_0_0] [&_dd]:[font-weight:700]">
        <p role="alert">{t("episodeNotFound")}</p>
      </main>
    );
  }
  if (routeError) {
    return (
      <main className="page-shell [width:min(100%_-_2rem,_1440px)] [margin:0_auto] [padding:1.5rem_0_3rem] [color:var(--app-text)] [&_h1]:[margin:0_0_1.25rem] [&_h1]:[font-size:clamp(1.45rem,_2.5vw,_2rem)] [&_h1]:[font-weight:850] [&_h1]:[letter-spacing:-0.035em] [&_h2]:[margin:0.9rem_0_0.55rem] [&_h2]:[font-size:1.1rem] [&_h2]:[font-weight:750] [&_section]:[margin-top:0.85rem] [&_section]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_section]:[border-radius:5px] [&_section]:[padding:0.85rem] [&_section]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_dl]:[margin-top:0.85rem] [&_dl]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_dl]:[border-radius:5px] [&_dl]:[padding:0.85rem] [&_dl]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_>_a]:[display:inline-flex] [&_>_a]:[margin-bottom:1rem] [&_>_a]:[border-radius:0.65rem] [&_>_a]:[padding:0.5rem_0.75rem] [&_>_a]:[text-decoration:none] [&_>_a]:[transition:background-color_160ms_ease] [&_>_a:hover]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_a:focus-visible]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_img]:[max-width:min(100%,_28rem)] [&_>_img]:[border-radius:1rem] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.2)] [&_dl]:[display:grid] [&_dl]:[grid-template-columns:repeat(auto-fit,_minmax(9rem,_1fr))] [&_dl]:[gap:1rem] [&_dt]:[color:var(--app-muted)] [&_dt]:[font-size:0.85rem] [&_dd]:[margin:0.25rem_0_0] [&_dd]:[font-weight:700]">
        <p role="alert">
          {t("episodeMetadataLoadError", { detail: routeError })}
        </p>
        <Link to={seriesPath}>{t("backToSeries")}</Link>
      </main>
    );
  }
  if (!routeData) {
    return (
      <main className="page-shell [width:min(100%_-_2rem,_1440px)] [margin:0_auto] [padding:1.5rem_0_3rem] [color:var(--app-text)] [&_h1]:[margin:0_0_1.25rem] [&_h1]:[font-size:clamp(1.45rem,_2.5vw,_2rem)] [&_h1]:[font-weight:850] [&_h1]:[letter-spacing:-0.035em] [&_h2]:[margin:0.9rem_0_0.55rem] [&_h2]:[font-size:1.1rem] [&_h2]:[font-weight:750] [&_section]:[margin-top:0.85rem] [&_section]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_section]:[border-radius:5px] [&_section]:[padding:0.85rem] [&_section]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_dl]:[margin-top:0.85rem] [&_dl]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_dl]:[border-radius:5px] [&_dl]:[padding:0.85rem] [&_dl]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_>_a]:[display:inline-flex] [&_>_a]:[margin-bottom:1rem] [&_>_a]:[border-radius:0.65rem] [&_>_a]:[padding:0.5rem_0.75rem] [&_>_a]:[text-decoration:none] [&_>_a]:[transition:background-color_160ms_ease] [&_>_a:hover]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_a:focus-visible]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_img]:[max-width:min(100%,_28rem)] [&_>_img]:[border-radius:1rem] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.2)] [&_dl]:[display:grid] [&_dl]:[grid-template-columns:repeat(auto-fit,_minmax(9rem,_1fr))] [&_dl]:[gap:1rem] [&_dt]:[color:var(--app-muted)] [&_dt]:[font-size:0.85rem] [&_dd]:[margin:0.25rem_0_0] [&_dd]:[font-weight:700]">
        <SkeletonBlock className="episode-video-skeleton [width:100%] [height:30rem] [margin-block:0.75rem] [border-radius:0.8rem]" />
      </main>
    );
  }

  return (
    <main className="page-shell episode-player [width:min(100%_-_2rem,_1440px)] [margin:0_auto] [padding:1.5rem_0_3rem] [color:var(--app-text)] [&_h1]:[margin:0_0_1.25rem] [&_h1]:[font-size:clamp(1.45rem,_2.5vw,_2rem)] [&_h1]:[font-weight:850] [&_h1]:[letter-spacing:-0.035em] [&_h2]:[margin:0.9rem_0_0.55rem] [&_h2]:[font-size:1.1rem] [&_h2]:[font-weight:750] [&_section]:[margin-top:0.85rem] [&_section]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_section]:[border-radius:5px] [&_section]:[padding:0.85rem] [&_section]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_dl]:[margin-top:0.85rem] [&_dl]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_dl]:[border-radius:5px] [&_dl]:[padding:0.85rem] [&_dl]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_>_a]:[display:inline-flex] [&_>_a]:[margin-bottom:1rem] [&_>_a]:[border-radius:0.65rem] [&_>_a]:[padding:0.5rem_0.75rem] [&_>_a]:[text-decoration:none] [&_>_a]:[transition:background-color_160ms_ease] [&_>_a:hover]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_a:focus-visible]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_img]:[max-width:min(100%,_28rem)] [&_>_img]:[border-radius:1rem] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.2)] [&_dl]:[display:grid] [&_dl]:[grid-template-columns:repeat(auto-fit,_minmax(9rem,_1fr))] [&_dl]:[gap:1rem] [&_dt]:[color:var(--app-muted)] [&_dt]:[font-size:0.85rem] [&_dd]:[margin:0.25rem_0_0] [&_dd]:[font-weight:700]">
      <Link to={seriesPath}>← {t("backToSeries")}</Link>
      <h1>{routeData.title}</h1>
      <h2>{routeData.episode.title || t("episode", { number: episodeNumber })}</h2>
      <p className="episode-player__meta [display:flex] [flex-wrap:wrap] [gap:0.75rem] [color:var(--app-muted)]">
        {t(`audio${validAudio[0].toUpperCase()}${validAudio.slice(1)}`)}
        {routeData.episode.airDate && (
          <time dateTime={routeData.episode.airDate}>
            {new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
              new Date(routeData.episode.airDate),
            )}
          </time>
        )}
      </p>
      {fallbackMessage && (
        <p role="status">{fallbackMessage}</p>
      )}
      <section className="episode-player__screen [padding:clamp(0.5rem,_1.5vw,_1rem)] [&_iframe]:[display:block] [&_iframe]:[width:100%] [&_iframe]:[aspect-ratio:16_/_9] [&_iframe]:[border:0] [&_iframe]:[background:#000] [&_video]:[display:block] [&_video]:[width:100%] [&_video]:[aspect-ratio:16_/_9] [&_video]:[border:0] [&_video]:[background:#000]">
        <div className="episode-player__language-controls [display:flex] [flex-wrap:wrap] [gap:0.75rem_1rem] [margin-bottom:0.75rem] [&_label]:[display:grid] [&_label]:[gap:0.3rem] [&_p]:[margin:0] [&_p]:[color:var(--app-muted)]">
          {audioLanguages.length > 0 ? (
            <label>
              {t("audioLanguage")}
              <select
                value={selectedAudioLanguage}
                onChange={(event) => {
                  setSelectedAudioLanguage(event.target.value);
                  setStreamIndex(0);
                  setEpisodePage(1);
                }}
              >
                <option value="">{t("allAudioLanguages")}</option>
                {audioLanguages.map((value) => (
                  <option key={value} value={value}>{value}</option>
                ))}
              </select>
            </label>
          ) : null}
          {subtitleLanguages.length > 0 ? (
            <label>
              {t("subtitleLanguage")}
              <select
                value={selectedSubtitleLanguage}
                onChange={(event) => {
                  setSelectedSubtitleLanguage(event.target.value);
                  setStreamIndex(0);
                  setEpisodePage(1);
                }}
              >
                <option value="">{t("allSubtitleLanguages")}</option>
                {subtitleLanguages.map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
        {selectedSource ? (
          <>
            {selectedSource.type?.toLowerCase() === "embed" ? (
              <iframe
                key={selectedSource.embed ?? selectedSource.url}
                src={selectedSource.embed ?? selectedSource.url}
                title={`${routeData.title} — ${t("episode", { number: episodeNumber })}`}
                allow="autoplay; fullscreen; picture-in-picture"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
              />
            ) : (
              <MediaVideo
                key={selectedSource.proxiedUrl ?? selectedSource.url}
                src={selectedSource.proxiedUrl ?? selectedSource.url}
                type={selectedSource.type}
                title={`${routeData.title} — ${t("episode", { number: episodeNumber })}`}
                errorLabel={t("videoPlaybackError")}
                subtitles={(selectedSource.subtitles ?? []).map((track) => ({
                  src: track.proxiedUrl ?? track.url,
                  label: subtitleLanguageLabel(track),
                  language: subtitleLanguage(track),
                }))}
                selectedSubtitleLanguage={selectedSubtitleLanguage}
              />
            )}
            {filteredSources.length > 1 && (
              <div
                className="episode-player__sources [display:flex] [flex-wrap:wrap] [gap:0.5rem] [margin-block:0.75rem]"
                role="group"
                aria-label={t("videoServers")}
              >
                {filteredSources.map((source, index) => (
                  <button
                    key={`${source.server}:${source.url}`}
                    type="button"
                    aria-pressed={streamIndex === index}
                    onClick={() => setStreamIndex(index)}
                  >
                    {source.server ?? t("videoProvider")}
                  </button>
                ))}
              </div>
            )}
          </>
        ) : !selectedAudioLanguage &&
          !selectedSubtitleLanguage &&
          selectedTrack &&
          selectedEmbed ? (
          <>
            <iframe
              key={selectedEmbed.url}
              src={selectedEmbed.url}
              title={`${routeData.title} — ${t("episode", { number: episodeNumber })}`}
              allow="autoplay; fullscreen; picture-in-picture"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
            {selectedTrack.embeds.length > 1 && (
              <div
                className="episode-player__sources [display:flex] [flex-wrap:wrap] [gap:0.5rem] [margin-block:0.75rem]"
                role="group"
                aria-label={t("videoServers")}
              >
                {selectedTrack.embeds.map((embed, index) => (
                  <button
                    key={`${embed.server}:${embed.url}`}
                    type="button"
                    aria-pressed={streamIndex === index}
                    onClick={() => setStreamIndex(index)}
                  >
                    {embed.server}
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            <p role="status">
              {selectedAudioLanguage || selectedSubtitleLanguage
                ? t("noMatchingEpisodeVersion")
                : t("noEpisodeSources")}
            </p>
            {routeData.legalEpisode && (
              <p>
                <a
                  href={routeData.legalEpisode.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t("legalEpisodeLink", { site: routeData.legalEpisode.site })}
                </a>
              </p>
            )}
          </>
        )}
      </section>
      <section className="episode-player__episodes [margin-top:1.25rem]">
        <h2>{t("episodes")}</h2>
        {languageScanLoading && (
          <p role="status">
            {t("checkingEpisodeVersions", {
              completed: activeLanguageScan?.completed ?? 0,
              total: activeLanguageScan?.total ?? choices.length,
            })}
          </p>
        )}
        {activeLanguageScan && activeLanguageScan.failures > 0 && (
          <p role="alert">
            {t("episodeLanguageScanError", {
              count: activeLanguageScan.failures,
            })}
          </p>
        )}
        {!languageScanLoading && visibleVersionChoices.length > 0 ? (
          <>
            <ol className={"episode-player__list [display:grid] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:0.65rem] [margin:0] [padding:0] [list-style:none] [&_a]:[display:block] [&_a]:[height:100%] [&_a]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_24%,_transparent)] [&_a]:[border-radius:5px] [&_a]:[padding:0.5rem] [&_a]:[color:var(--app-text)] [&_a]:[text-decoration:none] [&_a[aria-current=\"page\"}]]:[border-color:var(--app-primary)] [&_a[aria-current=\"page\"]]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] max-[600px]:[grid-template-columns:repeat(2,_minmax(0,_1fr))]"}>
              {visibleChoices.map(({ number, choice }) => {
                const { provider, episode: item } = choice;
                return (
                  <li key={number}>
                    <Link
                      aria-current={item.number === episodeNumber ? "page" : undefined}
                      to={`/animes/${encodeURIComponent(routeData.title)}/series/${id}/episode/${provider}/${item.audio}/${item.number}`}
                    >
                      <div className="anime-episode-card__thumbnail [position:relative] [width:100%] [aspect-ratio:2_/_1] [overflow:hidden] [border-radius:4px] [background:var(--app-surface)] [&_>_img]:[position:absolute] [&_>_img]:[inset:0] [&_>_img]:[width:100%] [&_>_img]:[height:100%] [&_>_img]:[object-fit:cover]">
                        {item.image && (
                          <img
                            src={item.image}
                            alt=""
                            loading="lazy"
                            decoding="async"
                          />
                        )}
                        <span className="anime-episode-card__details [position:absolute] [inset:auto_0_0] [display:grid] [min-width:0] [gap:0.2rem] [padding:1.8rem_0.75rem_0.65rem] [background:linear-gradient(transparent,_rgb(0_0_0_/_82%))] [color:#fff] [&_>_*]:[max-width:100%] [&_>_*]:[overflow-wrap:anywhere]">
                          <strong>{t("episode", { number: item.number })}</strong>
                          {item.airDate && (
                            <time dateTime={item.airDate}>
                              {new Intl.DateTimeFormat(undefined, {
                                dateStyle: "medium",
                              }).format(new Date(item.airDate))}
                            </time>
                          )}
                        </span>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ol>
            {pageCount > 1 && (
              <nav
                className={"media-catalog__pagination [background:var(--app-surface)] [color:var(--app-text)] [display:flex] [flex-wrap:wrap] [align-items:center] [gap:0.65rem] [justify-content:center] [margin-top:1.5rem] [&_button[aria-current=\"page\"}]]:[font-weight:700] [&_button[aria-current=\"page\"]]:[outline:2px_solid_currentColor] [&_button]:[border-color:color-mix(in_srgb,_var(--app-primary)_28%,_transparent)] [&_button]:[border-radius:0.75rem] [&_button]:[padding:0.65rem_0.95rem] [&_button]:[background:color-mix(in_srgb,_var(--app-primary)_10%,_var(--app-surface))] [&_button]:[font-weight:650] [&_button]:[transition:background-color_160ms_ease,_transform_160ms_ease] [&_button:not(:disabled):hover]:[background:color-mix(in_srgb,_var(--app-primary)_22%,_var(--app-surface))] [&_button:not(:disabled):hover]:[transform:translateY(-1px)] [border-radius:5px]"}
                aria-label={t("episodes")}
              >
                <button
                  type="button"
                  disabled={episodePage <= 1}
                  onClick={() => setEpisodePage((page) => page - 1)}
                >
                  {t("previousPage")}
                </button>
                <span>{t("pageOf", { page: episodePage, total: pageCount })}</span>
                <button
                  type="button"
                  disabled={episodePage >= pageCount}
                  onClick={() => setEpisodePage((page) => page + 1)}
                >
                  {t("nextPage")}
                </button>
              </nav>
            )}
          </>
        ) : !languageScanLoading ? (
          <p>
            {activeLanguageScan?.failures
              ? t("episodeLanguageScanIncomplete")
              : versionFilterKey
                ? t("noMatchingEpisodeVersion")
                : t("noEpisodeList")}
          </p>
        ) : null}
        {versionFilterKey && activeLanguageScan && (
          <p className="episode-player__scan-summary" role="status">
            {t("matchingEpisodeCount", {
              count: activeLanguageScan.matches.length,
            })}
          </p>
        )}
      </section>
    </main>
  );
}

export default EpisodePlayer;
