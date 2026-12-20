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
  "https://animes-otakuverse.netlify.app";
const sitemapLimit = 50_000;
const pageConcurrency = 3;
const mangaCategories = ["manga", "manhwa", "manhua", "comics"];
const generatedSitemapPattern = /^sitemap-(?:anime|manga|manhwa|manhua|comics|novelas|webtoons)-\d+\.xml$/;

class SitemapApiError extends Error {}

const DEFAULT_API_URL = "https://otakuverse-cooren.yariferrera114.workers.dev";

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
  if (!Number.isSafeInteger(series.id) || series.id <= 0 || series.isAdult === true) return null;
  if (series.format?.toUpperCase() === "MOVIE") return null;
  const title =
    series.title?.romaji?.trim() ||
    series.title?.english?.trim() ||
    series.title?.native?.trim();
  if (typeof title !== "string" || !title.trim()) return null;
  return `${siteUrl}/animes/${encodeURIComponent(title.trim())}/series/${series.id}`;
}

async function collectAnime(baseUrl) {
  const endpoint = "/Animes/miruro/popular";
  const firstUrl = apiUrl(baseUrl, `${endpoint}?page=1&perPage=50`);
  const firstPage = await fetchJson(firstUrl);
  if (!Array.isArray(firstPage.results)) {
    throw new SitemapApiError(`Unexpected anime sitemap response: ${firstUrl}`);
  }
  const pageSize = Number(firstPage.perPage) || 50;
  const reportedTotal = Number(firstPage.total);
  const totalPages = Number.isFinite(reportedTotal)
    ? Math.max(1, Math.ceil(reportedTotal / pageSize))
    : 1;
  const pages = await fetchPages(
    (page) => fetchJson(apiUrl(baseUrl, `${endpoint}?page=${page}&perPage=${pageSize}`)),
    totalPages,
    firstPage,
  );
  const uniqueUrls = new Set();
  for (const page of pages) {
    for (const series of page.results) {
      const url = animeUrl(series);
      if (url) uniqueUrls.add(url);
    }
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
  const endpoint = `/manga/mangaball/${category}`;
  const firstUrl = apiUrl(baseUrl, `${endpoint}?page=1&limit=100`);
  const firstPage = unwrapMangaList(await fetchJson(firstUrl), firstUrl);
  const reportedTotalPages = Number(firstPage.pagination?.total_pages);
  const totalPages = Number.isFinite(reportedTotalPages)
    ? Math.max(1, Math.floor(reportedTotalPages))
    : 1;
  const pages = await fetchPages(
    async (page) => {
      const url = apiUrl(baseUrl, `${endpoint}?page=${page}&limit=100`);
      return unwrapMangaList(await fetchJson(url), url);
    },
    totalPages,
    firstPage,
  );
  return pages.flatMap((page) =>
    page.data
      .filter((manga) => manga.is18plus !== true && hasUsefulMangaContent(manga))
      .map((manga) => ({ manga, sourceCategory: category })),
  );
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
    urlsByCategory.get(category).add(url);
  }
  return urlsByCategory;
}

function unwrapFormatList(response, url) {
  if (response?.success !== true || !Array.isArray(response.data)) {
    throw new SitemapApiError(`Unexpected format sitemap response: ${url}`);
  }
  return response.data;
}

async function collectFormat(baseUrl, category) {
  const type = category === "novelas" ? "novels" : "webtoons";
  const expectedType = category === "novelas" ? "NOVEL" : "MANGA";
  const endpoints = ["popular", "recommended", "recent"];
  const results = [];
  for (const feed of endpoints) {
    const url = apiUrl(baseUrl, `/meta/anilist/${feed}-${type}`);
    results.push(unwrapFormatList(await fetchJson(url), url));
  }
  const uniqueIds = new Set();
  for (const item of results.flat()) {
    if (
      item.type !== expectedType ||
      (category === "webtoons" && item.countryOfOrigin !== "KR") ||
      !Number.isSafeInteger(item.id) ||
      item.id <= 0
    ) {
      continue;
    }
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
    const animeUrls = await collectOrSkip("anime", () => collectAnime(baseUrl));
    const mangaUrls = await collectOrSkip("manga", () => collectManga(baseUrl));
    const novelUrls = await collectOrSkip("novelas", () => collectFormat(baseUrl, "novelas"));
    const webtoonUrls = await collectOrSkip("webtoons", () => collectFormat(baseUrl, "webtoons"));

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
