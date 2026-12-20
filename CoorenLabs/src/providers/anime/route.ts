import { Elysia } from "elysia";
import { animepaheRoutes } from "./animepahe/route";
import { toonstreamRoutes } from "./toonstream/route";
import { animesaturnRoutes } from "./animesaturn/route";
import { animeunityRoutes } from "./animeunity/route";
import { animelokAnimeRoutes } from "./animelok/route";
import { miruroRoutes } from "./miruro/route";
import { anivexaRoutes } from "./anivexa/route";

export const animeRoutes = new Elysia({ prefix: "/Animes" })
  .use(animepaheRoutes)
  .use(toonstreamRoutes)
  .use(animesaturnRoutes)
  .use(animeunityRoutes)
  .use(animelokAnimeRoutes)
  .use(miruroRoutes)
  .use(anivexaRoutes)

  .get(
    "/",
    () => ({
      service: "anime",
      description: "Unified anime API — provider-isolated route architecture",
      providers: [
        "animepahe",
        "toonstream",
        "animesaturn",
        "animeunity",
        "animelok",
        "miruro",
        "anivexa",
      ],
      endpoints: {
        animepahe: [
          "GET /Animes/animepahe/search/:query         → Search titles",
          "GET /Animes/animepahe/latest                → Latest updated titles",
          "GET /Animes/animepahe/info/:id              → Full title details",
          "GET /Animes/animepahe/episodes/:id          → Episode list",
          "GET /Animes/animepahe/episode/:id/:session  → Stream results",
        ],
        toonstream: [
          "GET /Animes/toonstream/home                           → Home page (featured + recent)",
          "GET /Animes/toonstream/search/:query/:page?           → Search titles",
          "GET /Animes/toonstream/series/:page?                  → Browse series",
          "GET /Animes/toonstream/series/info/:slug              → Series details + episodes",
          "GET /Animes/toonstream/episode/sources/:slug          → Episode stream sources (?season=&episode= or full episode slug)",
        ],
        animesaturn: [
          "GET /Animes/animesaturn/search/:query                → Search titles",
          "GET /Animes/animesaturn/info/:id                     → Full anime info + episodes",
          "GET /Animes/animesaturn/watch/*                      → Stream sources (pass the full episode ID from info)",
        ],
        animeunity: [
          "GET /Animes/animeunity/search/:query                 → Search titles",
          "GET /Animes/animeunity/info/:id                      → Full anime info + episodes",
          "GET /Animes/animeunity/watch/*                       → Stream sources (format: animeId/epId)",
        ],
        animelok: [
          "GET /Animes/animelok/episodes/:id?page={page}&pageSize={pageSize}    → Episode list",
          "GET /Animes/animelok/stream/:id/:episode                             → Sub/dub embed sources",
        ],
        miruro: [
          "GET /Animes/miruro/search/:query               → Search titles",
          "GET /Animes/miruro/suggestions/:query          → Lightweight search suggestions",
          "GET /Animes/miruro/filter                      → Advanced filter",
          "GET /Animes/miruro/spotlight                   → Spotlight anime",
          "GET /Animes/miruro/trending                    → Trending anime",
          "GET /Animes/miruro/popular                     → Popular anime",
          "GET /Animes/miruro/upcoming                    → Upcoming anime",
          "GET /Animes/miruro/recent                      → Recently updated/airing anime",
          "GET /Animes/miruro/schedule                    → Anime schedule",
          "GET /Animes/miruro/info/:id                    → Full anime info",
          "GET /Animes/miruro/characters/:id              → Anime characters",
          "GET /Animes/miruro/relations/:id               → Anime relations",
          "GET /Animes/miruro/recommendations/:id         → Anime recommendations",
          "GET /Animes/miruro/episodes/:id                → Anime episodes",
          "GET /Animes/miruro/watch/:provider/:anilistId/:category/:slug → Stream sources ('all' matches any provider/category; slug ends with episode number)",
        ],
        anivexa: [
          "GET /Animes/anivexa/                                                  → Provider overview",
          "GET /Animes/anivexa/map/:anilistId                                    → Multi-DB ID mappings",
          "GET /Animes/anivexa/episodes/:anilistId                               → All-provider episodes",
          "GET /Animes/anivexa/episodes/:provider[/:provider...]/:anilistId      → Filtered episodes (?map=true|false)",
          "GET /Animes/anivexa/watch/:provider/:id/sub|dub/:provider-:ep         → Stream sources",
          "GET /Animes/anivexa/stream/reanime/:id/sub|dub/:ep                    → Reanime direct stream",
          "GET /Animes/anivexa/stream/2dhive/:id/sub|dub/:ep                     → 2dhive direct stream",
          "GET /Animes/anivexa/captcha/mkissa                                    → MKissa captcha helper",
        ],
      },
    }),
    {
      detail: { tags: ["anime"], summary: "Anime API Overview" },
    },
  );
