import { Elysia } from "elysia";
import { mangadexRoutes } from "./mangadex/route";
import { allmangaRoutes } from "./allmanga/route";
import { atsuRoutes } from "./atsu/route";
import { flamecomicsRoutes } from "./flamecomics/route";
import { mangapillRoutes } from "./mangapill/route";

export const mangaRoutes = new Elysia({ prefix: "/manga" })
  .get(
    "/",
    () => {
      return {
        service: "manga",
        description: "Unified manga API — provider-isolated route architecture",
        providers: ["mangadex", "allmanga", "atsu", "flamecomics", "mangapill"],
        endpoints: {
          mangadex: [
            "GET /manga/mangadex/latest          → Latest titles (?page=1&limit=30&language=ja|ko|zh|en)",
            "GET /manga/mangadex/popular         → Popular titles (?page=1&limit=30&language=ja|ko|zh|en)",
            "GET /manga/mangadex/search          → Search titles (?q=query&page=1&limit=30)",
            "GET /manga/mangadex/detail/:id       → Title detail",
            "GET /manga/mangadex/chapters/:id     → Chapter list (?page=1&limit=30&language=es)",
            "GET /manga/mangadex/read/:chapterId  → Chapter pages",
            "GET /manga/mangadex/tags            → Tag list",
          ],
          allmanga: [
            "GET /manga/allmanga/home           → Home Page (Popular, Latest, Tags, Random)",
            "GET /manga/allmanga/latest         → Latest updated titles (?page=1)",
            "GET /manga/allmanga/popular        → Popular titles (?page=1&period=daily|weekly|monthly|all)",
            "GET /manga/allmanga/random         → Random recommendations",
            "GET /manga/allmanga/search         → Search titles (?q=query&page=1)",
            "GET /manga/allmanga/tags           → List all available tags, genres, and magazines (?page=1)",
            "GET /manga/allmanga/genre/:genre   → Search titles by genre/tag slug (?page=1)",
            "GET /manga/allmanga/author/:author → Search titles by author slug (?page=1)",
            "GET /manga/allmanga/detail         → Full title details and chapter list (?id=MangaID)",
            "GET /manga/allmanga/read           → Chapter images and metadata (?id=ChapterID)",
            "GET /manga/allmanga/image/* → Image proxy for CDN bypass",
          ],
          atsu: [
            "--- STANDARD ENDPOINTS ---",
            "GET /manga/atsu/home               → Get All Home Sections combined",
            "GET /manga/atsu/search             → Search titles (?q=query)",
            "GET /manga/atsu/trending           → Trending titles (?page=0&types=Manga,Manwha)",
            "GET /manga/atsu/most-bookmarked    → Most Bookmarked titles (?page=0&timeframe=1|7|30&types=Manga,Manwha)",
            "GET /manga/atsu/hot-updates        → Hot Updates (?page=0&types=Manga,Manwha)",
            "GET /manga/atsu/top-rated          → Top Rated titles (?page=0&types=Manga,Manwha)",
            "GET /manga/atsu/popular            → Popular titles (?page=0&types=Manga,Manwha)",
            "GET /manga/atsu/recently-added     → Recently added titles (?page=0&types=Manga,Manwha)",
            "",
            "--- DISCOVERY & FILTERS ---",
            "GET /manga/atsu/filters            → List all valid Genre/Type/Status slugs",
            "GET /manga/atsu/explore            → Filtered search (?genres=ID&types=ID&statuses=ID&page=0)",
            "GET /manga/atsu/genre/:slug        → Browse titles by genre ID (?page=0)",
            "",
            "--- CONTENT ENDPOINTS ---",
            "GET /manga/atsu/detail/:id         → Full title details and complete chapter list",
            "GET /manga/atsu/info/:id           → Lightweight metadata + chapter list",
            "GET /manga/atsu/read               → Fetch pages for a chapter (?mangaId=...&chapterId=...)",
            "",
            "--- ADULT (18+) ENDPOINTS ---",
            "GET /manga/atsu/adult/home             → Get All Adult Home Sections combined",
            "GET /manga/atsu/adult/explore          → Filtered Adult search (?genres=ID&types=ID&statuses=ID&page=0)",
            "GET /manga/atsu/adult/genre/:slug      → Browse Adult titles by genre ID (?page=0)",
            "GET /manga/atsu/adult/author/:slug     → Browse Adult titles by author ID (?page=0)",
            "GET /manga/atsu/adult/trending         → Trending Adult titles (?page=0)",
            "GET /manga/atsu/adult/most-bookmarked  → Most Bookmarked Adult titles (?page=0&timeframe=1|7|30)",
            "GET /manga/atsu/adult/hot-updates      → Hot Updates for Adult titles (?page=0)",
            "GET /manga/atsu/adult/top-rated        → Top Rated Adult titles (?page=0)",
            "GET /manga/atsu/adult/popular          → Popular Adult titles (?page=0)",
            "GET /manga/atsu/adult/recently-added   → Recently added Adult titles (?page=0)",
            "",
            "--- UTILS ---",
            "GET /manga/atsu/image/* → Image proxy for bypass",
          ],
          flamecomics: [
            "GET /manga/flamecomics/search              → Search by keyword (?q=query)",
            "GET /manga/flamecomics/detail/:id          → Series details & chapter list (with token per chapter)",
            "GET /manga/flamecomics/read/:mangaId/:token → Chapter images (use mangaId + token from detail)",
          ],
          mangapill: [
            "GET /manga/mangapill/search               → Search by keyword (?q=query)",
            "GET /manga/mangapill/detail/:id           → Manga details & chapters list (with chapterId per chapter)",
            "GET /manga/mangapill/read/:chapterId      → Chapter images (use chapterId from detail)",
            "GET /manga/mangapill/image/* → Image proxy for bypass",
          ],
        },
      };
    },
    {
      detail: {
        tags: ["manga"],
        summary: "Manga API Overview",
      },
    },
  )
  .use(mangadexRoutes)
  .use(allmangaRoutes)
  .use(atsuRoutes)
  .use(flamecomicsRoutes)
  .use(mangapillRoutes);
