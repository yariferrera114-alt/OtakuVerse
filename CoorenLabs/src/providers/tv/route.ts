import { Elysia } from "elysia";
import { primesrcRoutes } from "./primesrc/route";

export const tvRoutes = new Elysia({ prefix: "/tv" }).use(primesrcRoutes).get(
  "/",
  () => ({
    service: "tv",
    description: "TV episode source API",
    providers: ["primesrc"],
    endpoints: {
      primesrc: [
        "GET /tv/primesrc/tv/:tmdbid/:season/:episode → Get TV episode sources",
      ],
    },
  }),
  {
    detail: { tags: ["tv"], summary: "TV API Overview" },
  },
);
