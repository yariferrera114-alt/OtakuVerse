import { PROVIDER_NAMES } from "../providers/index.js";
import { forgetMedia, getAniZip, mediaOrNull } from "./anilist.js";
import { background, needsRefresh, read, TTL, write } from "./cache.js";
import { providerEpisodes } from "./episode-strategy.js";
import { mapAnimeIds } from "./mapper.js";

const FULL_TTL = 30 * TTL.day;
const NORMAL_PROBE_INTERVAL = 15 * TTL.minute;
const EMPTY_PROBE_INTERVAL = 5 * TTL.minute;
const AIRING_PROBE_INTERVAL = 5 * TTL.minute;
const AIRING_EARLY_WINDOW = 10 * TTL.minute;
const AIRING_FAST_WINDOW = 6 * TTL.hour;
const FAST_PROVIDER_NAMES = PROVIDER_NAMES.filter((name) => name !== "mkissa");

const refreshing = new Set();

function latestEpisode(data) {
  let max = 0;
  for (const provider of Object.values(data ?? {})) {
    for (const list of Object.values(provider?.episodes ?? {})) {
      if (!Array.isArray(list)) continue;
      for (const episode of list) {
        const n = Number(episode?.number);
        if (Number.isFinite(n) && n > max) max = n;
      }
    }
  }
  return max || null;
}

function failedProviders(data) {
  return PROVIDER_NAMES.filter((name) => {
    const provider = data?.[name];
    return !provider || provider.error || !providerHasEpisodes(provider);
  });
}

function latestAniZipEpisode(anizip) {
  let max = 0;
  for (const key of Object.keys(anizip?.episodes ?? {})) {
    const n = Number(key);
    if (Number.isFinite(n) && n > max) max = n;
  }
  return max || null;
}

function resolveShared(anilistId, fresh = false) {
  if (fresh) forgetMedia(anilistId);
  return Promise.all([mediaOrNull(anilistId), getAniZip(anilistId, fresh)]);
}

async function buildResponse(
  anilistId,
  media,
  anizip,
  fresh = false,
  providerNames = PROVIDER_NAMES,
) {
  const [providers, mapping] = await Promise.all([
    providerEpisodes(providerNames, anilistId, media, anizip, { fresh }),
    mapAnimeIds(anilistId).catch(() => null),
  ]);
  return { page: 1, type: "all", mappings: mapping?.mappings ?? null, ...providers };
}

function probeInterval(state) {
  const airMs = state?.nextAiringAt ? state.nextAiringAt * 1000 : null;
  const now = Date.now();
  if (
    airMs &&
    now >= airMs - AIRING_EARLY_WINDOW &&
    now <= airMs + AIRING_FAST_WINDOW
  )
    return AIRING_PROBE_INTERVAL;
  return state?.latestEpisode ? NORMAL_PROBE_INTERVAL : EMPTY_PROBE_INTERVAL;
}

function shouldRebuild(entry, media, anizip) {
  if ((media?.status ?? "RELEASING") === "FINISHED") return false;
  const cachedLatest = latestEpisode(entry?.data) ?? 0;
  const knownLatest = Math.max(latestAniZipEpisode(anizip) ?? 0, Number(media?.episodes) || 0);
  if (knownLatest > cachedLatest) return true;
  const next = media?.nextAiringEpisode;
  if (next?.episode && cachedLatest >= Number(next.episode)) return false;
  if (next?.airingAt) {
    const airMs = Number(next.airingAt) * 1000;
    const now = Date.now();
    if (now < airMs - AIRING_EARLY_WINDOW) return false;
    if (now <= airMs + AIRING_FAST_WINDOW) return true;
  }
  return needsRefresh(entry);
}

function syncState(data, media, previous = {}) {
  return {
    lastProbeAt: Date.now(),
    lastSyncAt: data ? Date.now() : (previous.lastSyncAt ?? null),
    latestEpisode: latestEpisode(data ?? previous.data),
    nextEpisode: media?.nextAiringEpisode?.episode ?? null,
    nextAiringAt: media?.nextAiringEpisode?.airingAt ?? null,
    syncing: false,
  };
}

async function scheduleRefresh(anilistId, entry) {
  if (refreshing.has(anilistId)) return;
  const syncKey = `sync:${anilistId}`;
  const previous = (await read(syncKey))?.data;
  if (previous?.lastProbeAt && Date.now() - previous.lastProbeAt < probeInterval(previous)) return;
  refreshing.add(anilistId);
  write(
    syncKey,
    { ...previous, lastProbeAt: Date.now(), syncing: true },
    FULL_TTL,
    NORMAL_PROBE_INTERVAL,
  );
  background(`episodes refresh ${anilistId}`, async () => {
    try {
      const [media, anizip] = await resolveShared(anilistId, true);
      let data = null;
      if (shouldRebuild(entry, media, anizip))
        data = await buildResponse(anilistId, media, anizip, true);
      else if (failedProviders(entry.data).length)
        data = {
          ...entry.data,
          ...(await providerEpisodes(failedProviders(entry.data), anilistId, media, anizip, {
            fresh: true,
          })),
        };
      if (data) write(`episodes:${anilistId}`, data, FULL_TTL, NORMAL_PROBE_INTERVAL);
      write(
        syncKey,
        syncState(data, media, { ...previous, data: entry.data }),
        FULL_TTL,
        NORMAL_PROBE_INTERVAL,
      );
    } catch (error) {
      write(
        syncKey,
        { ...previous, lastProbeAt: Date.now(), syncing: false, error: error.message },
        TTL.hour,
      );
      throw error;
    } finally {
      refreshing.delete(anilistId);
    }
  });
}

export async function getEpisodesResponse(anilistId) {
  const key = `episodes:${anilistId}`;
  const entry = await read(key);
  if (entry?.data) {
    await scheduleRefresh(anilistId, entry);
    return entry.data;
  }
  const [media, anizip] = await resolveShared(anilistId);
  const result = await buildResponse(
    anilistId,
    media,
    anizip,
    false,
    FAST_PROVIDER_NAMES,
  );
  write(key, result, FULL_TTL, NORMAL_PROBE_INTERVAL);
  write(`sync:${anilistId}`, syncState(result, media), FULL_TTL, NORMAL_PROBE_INTERVAL);
  return result;
}

export async function getFilteredEpisodesResponse(anilistId, providers, includeMap) {
  const [media, anizip] = await resolveShared(anilistId);
  const [data, mapping] = await Promise.all([
    providerEpisodes(providers, anilistId, media, anizip),
    includeMap ? mapAnimeIds(anilistId).catch(() => null) : null,
  ]);
  return {
    page: 1,
    type: "filtered",
    ...(includeMap ? { mappings: mapping?.mappings ?? null } : {}),
    ...data,
  };
}

function providerHasEpisodes(provider) {
  return Object.values(provider?.episodes ?? {}).some(
    (episodes) => Array.isArray(episodes) && episodes.length > 0,
  );
}

function trimEpisodePreview(provider) {
  const episodes = Object.fromEntries(
    Object.entries(provider.episodes ?? {}).map(([audio, list]) => [
      audio,
      Array.isArray(list)
        ? [...list]
            .sort((first, second) => {
              const firstDate = first.airDate
                ? new Date(first.airDate).getTime()
                : Number.NaN;
              const secondDate = second.airDate
                ? new Date(second.airDate).getTime()
                : Number.NaN;
              if (!Number.isNaN(firstDate) && !Number.isNaN(secondDate))
                return secondDate - firstDate;
              if (!Number.isNaN(firstDate)) return -1;
              if (!Number.isNaN(secondDate)) return 1;
              return second.number - first.number;
            })
            .slice(0, 3)
        : list,
    ]),
  );
  return { ...provider, episodes };
}

function previewResponse(name, provider) {
  return {
    page: 1,
    type: "preview",
    [name]: trimEpisodePreview(provider),
  };
}

export async function getEpisodePreviewResponse(anilistId) {
  const entry = await read(`episodes:${anilistId}`);
  const cachedProviders = entry?.data ?? {};
  const cachedProvider =
    cachedProviders.reanime && providerHasEpisodes(cachedProviders.reanime)
      ? ["reanime", cachedProviders.reanime]
      : PROVIDER_NAMES.map((name) => [name, cachedProviders[name]]).find(
          ([, provider]) => providerHasEpisodes(provider),
        );
  if (cachedProvider) return previewResponse(...cachedProvider);

  const [media, anizip] = await resolveShared(anilistId);
  const result = await providerEpisodes(
    ["reanime", "animegg", "anikoto"],
    anilistId,
    media,
    anizip,
    { budgetMs: 8_000 },
  );
  const provider =
    ["reanime", "animegg", "anikoto"].find((name) =>
      providerHasEpisodes(result[name]),
    ) ?? "reanime";
  return previewResponse(provider, result[provider] ?? {});
}
