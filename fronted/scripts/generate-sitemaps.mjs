import {
  existsSync,
  readFileSync,
  readdirSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import process from "node:process";

const outputDirectory = path.resolve("public");
const siteUrl =
  process.env.SITEMAP_SITE_URL?.trim() ||
  process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
  "https://otakuverse.yariferrera114.workers.dev";
const sitemapLimit = 50_000;
const pageConcurrency = 3;
const mangaCategories = ["manga", "manhwa", "manhua", "comics"];
const generatedSitemapPattern = /^sitemap-(?:anime|manga|manhwa|manhua|comics|novelas|webtoons)-\d+\.xml$/;

class SitemapApiError extends Error {}

const DEFAULT_API_URL = "https://otakuverse-cooren.yariferrera114.workers.dev";
const ANILIST_URL = "https://graphql.anilist.co";
const BLOCKED_TITLES = new Set([
  "ocha-ken: chobitto monogatari",
  "ocha-ken chobitto monogatari",
  "gelpiyo 2",
  "gelpiyo2",
  "azur promilia anime pvs",
  "azur promilia",
  "demvamps",
  "hotaru no yomeiri: choitashi",
  "hotaru no yomeiri choitashi",
].map((value) => normalizeTitle(value)));

function readApiUrl() {
  let apiUrl = "";
  for (const file of [".env", ".env.local", ".env.production", ".env.production.local"]) {
    const filePath = path.resolve(file);
    if (!existsSync(filePath)) continue;
    const line = readFileSync(filePath, "utf8")
      .split(/\r?\n/)
      .find((entry) => /^\s*(?:NEXT_PUBLIC_API_URL|VITE_API_URL)\s*=/.test(entry));
    if (!line) continue;

    apiUrl = line
      .replace(/^\s*(?:NEXT_PUBLIC_API_URL|VITE_API_URL)\s*=\s*/, "")
      .trim()
      .replace(/^(['"])(.*)\1$/, "$2");
  }
  return (
    process.env.NEXT_PUBLIC_API_URL?.trim() ||
    process.env.VITE_API_URL?.trim() ||
    apiUrl ||
    DEFAULT_API_URL
  )
    .trim()
    .replace(/\/$/, "");
}

function normalizeTitle(value) {
  return (value ?? "")
    .normalize("NFKD")
    .replace(/[\p{M}]/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function titleText(value) {
  if (typeof value === "string") return value.trim();
  return (
    value?.title?.romaji?.trim() ||
    value?.title?.english?.trim() ||
    value?.title?.native?.trim() ||
    ""
  );
}

function isBlockedTitle(value) {
  const normalized = normalizeTitle(titleText(value));
  return normalized.length > 0 && BLOCKED_TITLES.has(normalized);
}

function escapeXml(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function renderUrlSet(urls) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((url) => `  <url><loc>${escapeXml(url)}</loc></url>`)
    .join("\n")}\n</urlset>\n`;
}

function renderSitemapIndex(sitemaps) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemaps
    .map((url) => `  <sitemap><loc>${escapeXml(url)}</loc></sitemap>`)
    .join("\n")}\n</sitemapindex>\n`;
}

async function fetchJson(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) {
      throw new SitemapApiError(`Sitemap API request failed (${response.status}): ${url}`);
    }
    try {
      return await response.json();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new SitemapApiError(`Sitemap API returned invalid JSON: ${url}: ${message}`);
    }
  } catch (error) {
    if (error instanceof SitemapApiError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new SitemapApiError(`Sitemap API request timed out: ${url}`);
    }
    const message = error instanceof Error ? error.message : String(error);
    throw new SitemapApiError(`Sitemap API request failed: ${url}: ${message}`);
  } finally {
    clearTimeout(timeout);
  }
}

async function queryAniList(query, variables = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);
  try {
    const response = await fetch(ANILIST_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ query, variables }),
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new SitemapApiError(`AniList request failed (${response.status})`);
    }
    const body = await response.json().catch(() => null);
    if (body?.errors?.length) {
      throw new SitemapApiError(
        `AniList returned errors: ${body.errors[0]?.message ?? "unknown"}`,
      );
    }
    if (!body?.data) throw new SitemapApiError("AniList returned no data.");
    return body.data;
  } catch (error) {
    if (error instanceof SitemapApiError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new SitemapApiError("AniList request timed out");
    }
    const message = error instanceof Error ? error.message : String(error);
    throw new SitemapApiError(`AniList request failed: ${message}`);
  } finally {
    clearTimeout(timeout);
  }
}

async function collectOrSkip(name, collect) {
  try {
    return await collect();
  } catch (error) {
    if (!(error instanceof SitemapApiError)) throw error;
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`[sitemap] Skipping ${name} detail sitemap: ${message}`);
    return null;
  }
}

function apiUrl(baseUrl, pathname) {
  return new URL(pathname, `${baseUrl}/`).toString();
}

async function fetchPages(fetchPage, pageCount, firstPage) {
  const pages = [firstPage];
  for (let start = 2; start <= pageCount; start += pageConcurrency) {
    const pageNumbers = Array.from(
      { length: Math.min(pageConcurrency, pageCount - start + 1) },
      (_, index) => start + index,
    );
    pages.push(...(await Promise.all(pageNumbers.map(fetchPage))));
  }
  return pages;
}

function animeUrl(series) {
  if (
    !Number.isSafeInteger(series.id) ||
    series.id <= 0 ||
    series.isAdult === true ||
    isBlockedTitle(series)
  ) {
    return null;
  }
  const format = series.format ?? series.type;
  if (format?.toUpperCase() === "MOVIE") return null;
  const title = titleText(series);
  if (!title) return null;
  return `${siteUrl}/animes/${encodeURIComponent(title)}/series/${series.id}`;
}

function getSeason() {
  const month = new Date().getMonth();
  if (month <= 2) return "WINTER";
  if (month <= 5) return "SPRING";
  if (month <= 8) return "SUMMER";
  return "FALL";
}

const SITEMAP_ANIME_QUERY = `
  query ($season: MediaSeason, $seasonYear: Int) {
    spotlight: Page(page: 1, perPage: 12) {
      media(type: ANIME, status: RELEASING, isAdult: false, sort: TRENDING_DESC) {
        ...sitemapFields
        bannerImage
      }
    }
    trending: Page(page: 1, perPage: 30) {
      media(type: ANIME, isAdult: false, sort: TRENDING_DESC) { ...sitemapFields }
    }
    popular: Page(page: 1, perPage: 30) {
      media(type: ANIME, isAdult: false, sort: POPULARITY_DESC) { ...sitemapFields }
    }
    seasonal: Page(page: 1, perPage: 30) {
      media(type: ANIME, season: $season, seasonYear: $seasonYear, isAdult: false, sort: POPULARITY_DESC) { ...sitemapFields }
    }
    allTime: Page(page: 1, perPage: 30) {
      media(type: ANIME, isAdult: false, sort: SCORE_DESC) { ...sitemapFields }
    }
    comingSoon: Page(page: 1, perPage: 30) {
      media(type: ANIME, status: NOT_YET_RELEASED, isAdult: false, sort: POPULARITY_DESC) { ...sitemapFields }
    }
  }

  fragment sitemapFields on Media {
    id
    title { romaji english native }
    format
    type
    isAdult
  }
`;

async function collectAnime() {
  const data = await queryAniList(SITEMAP_ANIME_QUERY, {
    season: getSeason(),
    seasonYear: new Date().getFullYear(),
  });
  const spotlight = [...(data.spotlight?.media ?? [])]
    .sort((first, second) => Number(Boolean(second.bannerImage)) - Number(Boolean(first.bannerImage)))
    .slice(0, 10);
  const items = [
    ...spotlight,
    ...(data.trending?.media ?? []),
    ...(data.popular?.media ?? []),
    ...(data.seasonal?.media ?? []),
    ...(data.allTime?.media ?? []),
    ...(data.comingSoon?.media ?? []),
  ];
  const uniqueUrls = new Set();
  for (const series of items) {
    const built = animeUrl(series);
    if (built) uniqueUrls.add(built);
  }
  if (uniqueUrls.size === 0) {
    throw new SitemapApiError("No anime URLs were collected from AniList.");
  }
  return [...uniqueUrls];
}

function unwrapMangaList(response, url) {
  const result = response?.data;
  if (!Array.isArray(result?.data)) {
    throw new SitemapApiError(`Unexpected manga sitemap response: ${url}`);
  }
  return result;
}

function hasUsefulMangaContent(manga) {
  return Boolean(
    manga.description?.trim() ||
      manga.year ||
      manga.status ||
      manga.genres?.length ||
      manga.authors?.length,
  );
}

function categoryFromLanguage(language) {
  const normalized = language?.toLowerCase();
  if (normalized === "ja" || normalized === "jp") return "manga";
  if (normalized === "ko" || normalized === "kr") return "manhwa";
  if (normalized === "cn" || normalized === "zh") return "manhua";
  if (normalized === "en") return "comics";
  return null;
}

async function collectMangaCategory(baseUrl, category) {
  // Usa MangaDex (sin MangaBall). Paginación acotada para evitar timeouts.
  const MAX_PAGES = 8;
  const LIMIT = 50;
  const languageByCategory = { manga: "ja", manhwa: "ko", manhua: "zh", comics: "en" };
  const all = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(LIMIT),
      language: languageByCategory[category],
    });
    const url = apiUrl(baseUrl, `/manga/mangadex/latest?${params}`);
    let result;
    try {
      result = await fetchJson(url);
    } catch (error) {
      if (error instanceof SitemapApiError && page > 1) {
        console.warn(`[sitemap] manga page ${page} skipped: ${error.message}`);
        break;
      }
      throw error;
    }
    const data = Array.isArray(result?.data?.results) ? result.data.results
      : Array.isArray(result?.results) ? result.results
      : Array.isArray(result?.data) ? result.data : [];
    if (data.length === 0) break;
    for (const manga of data) {
      if (manga?.isAdult === true || manga?.is18plus === true) continue;
      all.push({ manga, sourceCategory: category });
    }
    if (data.length < LIMIT) break;
  }
  return all.map((entry) => {
    const m = entry.manga || {};
    const id = m._id || m.id || m.slug || "";
    return {
      manga: {
        ...m,
        _id: String(id),
        slug: m.slug || String(id),
        title: m.title || m.englishTitle || m.name || "",
        originalLanguage: m.originalLanguage || languageByCategory[category],
      },
      sourceCategory: entry.sourceCategory,
    };
  });
}

async function collectManga(baseUrl) {
  const candidates = [];
  for (const category of mangaCategories) {
    candidates.push(...(await collectMangaCategory(baseUrl, category)));
  }
  const urlsByCategory = new Map(mangaCategories.map((category) => [category, new Set()]));
  const seenPaths = new Set();

  for (const { manga, sourceCategory } of candidates) {
    const id = typeof manga._id === "string" ? manga._id.trim() : "";
    if (!id) continue;
    const slug = typeof manga.slug === "string" && manga.slug.trim()
      ? manga.slug.trim()
      : id;
    const url = `${siteUrl}/${encodeURIComponent(slug)}/details/${encodeURIComponent(id)}`;
    if (seenPaths.has(url)) continue;
    seenPaths.add(url);
    const category = categoryFromLanguage(manga.originalLanguage) ?? sourceCategory;
    if (urlsByCategory.has(category)) urlsByCategory.get(category).add(url);
  }
  return urlsByCategory;
}

const SITEMAP_FORMAT_QUERY = `
  query ($format: MediaFormat, $type: MediaType, $country: CountryCode) {
    popular: Page(page: 1, perPage: 30) {
      media(type: $type, format: $format, countryOfOrigin: $country, isAdult: false, sort: POPULARITY_DESC) {
        ...formatFields
      }
    }
    recent: Page(page: 1, perPage: 50) {
      media(type: $type, format: $format, countryOfOrigin: $country, isAdult: false, sort: UPDATED_AT_DESC) {
        ...formatFields
      }
    }
    recommended: Page(page: 1, perPage: 1) {
      media(type: $type, format: $format, countryOfOrigin: $country, isAdult: false, sort: POPULARITY_DESC) {
        recommendations(sort: RATING_DESC, perPage: 30) {
          nodes { mediaRecommendation { ...formatFields } }
        }
      }
    }
  }

  fragment formatFields on Media {
    id
    title { romaji english native }
    format
    type
    countryOfOrigin
    isAdult
    tags { name }
  }
`;

async function collectFormat(category) {
  const isNovel = category === "novelas";
  const expectedFormat = isNovel ? "NOVEL" : "MANGA";
  const data = await queryAniList(SITEMAP_FORMAT_QUERY, {
    format: expectedFormat,
    type: "MANGA",
    country: isNovel ? undefined : "KR",
  });
  const rawItems = [
    ...(data.popular?.media ?? []),
    ...(data.recent?.media ?? []),
    ...((data.recommended?.media?.[0]?.recommendations?.nodes ?? []).map(
      (node) => node?.mediaRecommendation,
    )),
  ];
  const uniqueIds = new Set();
  for (const item of rawItems) {
    if (!item || isBlockedTitle(item) || item.isAdult === true) continue;
    if (item.format !== expectedFormat) continue;
    if (isNovel && item.type !== "MANGA") continue;
    if (!isNovel && (item.type !== "MANGA" || item.countryOfOrigin !== "KR")) continue;
    if (!Number.isSafeInteger(item.id) || item.id <= 0) continue;
    uniqueIds.add(item.id);
  }
  return [...uniqueIds].map((id) => `${siteUrl}/${category}/${id}`);
}

function writeSitemaps(name, urls) {
  const sitemapUrls = [];
  for (let offset = 0, index = 1; offset < urls.length; offset += sitemapLimit, index += 1) {
    const fileName = `sitemap-${name}-${index}.xml`;
    writeFileSync(
      path.join(outputDirectory, fileName),
      renderUrlSet(urls.slice(offset, offset + sitemapLimit)),
      "utf8",
    );
    sitemapUrls.push(`${siteUrl}/${fileName}`);
  }
  return sitemapUrls;
}

function updateRobots(sitemapIndexUrl) {
  const robotsPath = path.join(outputDirectory, "robots.txt");
  if (!existsSync(robotsPath)) {
    throw new Error(`robots.txt was not found in the build output: ${robotsPath}`);
  }
  const robots = readFileSync(robotsPath, "utf8");
  const sitemapLine = `Sitemap: ${sitemapIndexUrl}`;
  const updatedRobots = /^Sitemap:.*$/m.test(robots)
    ? robots.replace(/^Sitemap:.*$/m, sitemapLine)
    : `${robots.trimEnd()}\n${sitemapLine}\n`;
  writeFileSync(robotsPath, updatedRobots, "utf8");
}

async function main() {
  if (!existsSync(path.join(outputDirectory, "sitemap.xml"))) {
    throw new Error(`Static sitemap was not found in the build output: ${outputDirectory}`);
  }
  for (const fileName of readdirSync(outputDirectory)) {
    if (generatedSitemapPattern.test(fileName)) {
      unlinkSync(path.join(outputDirectory, fileName));
    }
  }

  const sitemapUrls = [`${siteUrl}/sitemap.xml`];
  const baseUrl = readApiUrl();
  if (!baseUrl) {
    console.warn(
      "[sitemap] NEXT_PUBLIC_API_URL is not set; dynamic detail sitemaps were skipped. Only static routes will be listed.",
    );
  } else {
    const animeUrls = await collectOrSkip("anime", () => collectAnime());
    const mangaUrls = await collectOrSkip("manga", () => collectManga(baseUrl));
    const novelUrls = await collectOrSkip("novelas", () => collectFormat("novelas"));
    const webtoonUrls = await collectOrSkip("webtoons", () => collectFormat("webtoons"));

    if (animeUrls) sitemapUrls.push(...writeSitemaps("anime", animeUrls));
    if (mangaUrls) {
      for (const category of mangaCategories) {
        sitemapUrls.push(...writeSitemaps(category, [...mangaUrls.get(category)]));
      }
    }
    if (novelUrls) sitemapUrls.push(...writeSitemaps("novelas", novelUrls));
    if (webtoonUrls) sitemapUrls.push(...writeSitemaps("webtoons", webtoonUrls));

    console.log(
      `[sitemap] Detail URLs: anime=${animeUrls?.length ?? "skipped"}, manga=[${mangaCategories
        .map((category) => `${category}:${mangaUrls?.get(category).size ?? "skipped"}`)
        .join(", ")}], novels=${novelUrls?.length ?? "skipped"}, webtoons=${webtoonUrls?.length ?? "skipped"}`,
    );
  }

  const sitemapIndexUrl = `${siteUrl}/sitemap-index.xml`;
  writeFileSync(
    path.join(outputDirectory, "sitemap-index.xml"),
    renderSitemapIndex(sitemapUrls),
    "utf8",
  );
  updateRobots(sitemapIndexUrl);
  console.log(`[sitemap] Index: ${sitemapIndexUrl} (${sitemapUrls.length} sitemap files)`);
}

await main();
