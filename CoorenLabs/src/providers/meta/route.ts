import { Elysia } from "elysia";
import { anilistMetaRoutes } from "./anilist/route";

export const metaRoutes = new Elysia({ prefix: "/meta" })
  .use(anilistMetaRoutes)

  .get(
    "/",
    () => ({
      service: "meta",
      description: "Meta providers — anime discovery via AniList and external data sources",
      providers: ["anilist"],
      endpoints: {
        anilist: [
          "GET /meta/anilist/home              → Home page (spotlight + sections)",
          "GET /meta/anilist/Animes/:id         → Full anime metadata",
          "GET /meta/anilist/search/:query     → AniList search",
        ],
      },
    }),
    {
      detail: { tags: ["meta"], summary: "Meta API Overview" },
    },
  );
