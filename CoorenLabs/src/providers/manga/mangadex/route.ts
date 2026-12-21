import { Elysia } from "elysia";
import { num, required, respond } from "../shared";
import { chapters, detail, latest, popular, read, search, tags, type MangaDexLanguage } from "./mangadex";

const doc = (summary: string) => ({ detail: { tags: ["manga"], summary } });

const LANGUAGE_BY_TYPE: Record<string, MangaDexLanguage> = {
  manga: "ja",
  manhwa: "ko",
  manhua: "zh",
  comics: "en",
};

function languageOf(query: Record<string, string | undefined>): MangaDexLanguage | undefined {
  const value = (query.language || query.type || "").toLowerCase();
  if (value === "ja" || value === "jp" || value === "manga") return "ja";
  if (value === "ko" || value === "kr" || value === "manhwa") return "ko";
  if (value === "zh" || value === "cn" || value === "manhua") return "zh";
  if (value === "en" || value === "comics" || value === "comic") return "en";
  return undefined;
}

function categoryOf(query: Record<string, string | undefined>): MangaDexLanguage | undefined {
  const value = (query.countryOrigin || query.type || "").toLowerCase();
  return LANGUAGE_BY_TYPE[value] || languageOf(query);
}

export const mangadexRoutes = new Elysia({ prefix: "/mangadex" })
  .get(
    "/",
    () => ({
      provider: "MangaDex",
      status: "operational",
      description:
        "MangaDex public API for official manga, manhwa, manhua and comics metadata, chapters and reading pages.",
      endpoints: [
        "GET /manga/mangadex/latest?page=1&limit=30&language=ja|ko|zh|en",
        "GET /manga/mangadex/popular?page=1&limit=30&language=ja|ko|zh|en",
        "GET /manga/mangadex/search?q=...&page=1&limit=30&language=ja|ko|zh|en",
        "GET /manga/mangadex/detail/:id",
        "GET /manga/mangadex/chapters/:id?page=1&limit=30&language=es",
        "GET /manga/mangadex/read/:chapterId",
        "GET /manga/mangadex/tags",
      ],
    }),
    doc("MangaDex Status"),
  )
  .get(
    "/latest",
    ({ query, set }) =>
      respond(set, () =>
        latest(
          num(query.page, 1),
          num(query.limit, 30, 1, 100),
          languageOf(query),
          query.adultOnly === "true",
        ),
      ),
    doc("MangaDex Latest Manga"),
  )
  .get(
    "/popular",
    ({ query, set }) =>
      respond(set, () =>
        popular(
          num(query.page, 1),
          num(query.limit, 30, 1, 100),
          languageOf(query),
          query.adultOnly === "true",
        ),
      ),
    doc("MangaDex Popular Manga"),
  )
  .get(
    "/random",
    ({ query, set }) =>
      respond(set, () =>
        popular(
          num(query.page, 1),
          num(query.limit, 30, 1, 100),
          languageOf(query),
          query.adultOnly === "true",
        ),
      ),
    doc("MangaDex Recommended Manga"),
  )
  .get(
    "/search",
    ({ query, set }) =>
      respond(set, () =>
        search(
          required(query.q, "q"),
          num(query.page, 1),
          num(query.limit, 30, 1, 100),
          categoryOf(query),
          query.adultOnly === "true",
        ),
      ),
    doc("MangaDex Search"),
  )
  .get(
    "/detail/:id",
    ({ params, set }) => respond(set, () => detail(params.id)),
    doc("MangaDex Detail"),
  )
  .get(
    "/detail",
    ({ query, set }) => respond(set, () => detail(required(query.id, "id"))),
    doc("MangaDex Detail By Query"),
  )
  .get(
    "/chapters/:id",
    ({ params, query, set }) =>
      respond(set, () =>
        chapters(
          params.id,
          num(query.page, 1),
          num(query.limit, 30, 1, 100),
          query.language,
          query.adultOnly === "true",
        ),
      ),
    doc("MangaDex Chapters"),
  )
  .get(
    "/read/:chapterId",
    ({ params, set }) => respond(set, () => read(params.chapterId)),
    doc("MangaDex Read Chapter"),
  )
  .get(
    "/read",
    ({ query, set }) => respond(set, () => read(required(query.id, "id"))),
    doc("MangaDex Read Chapter By Query"),
  )
  .get("/tags", ({ set }) => respond(set, () => tags()), doc("MangaDex Tags"));
