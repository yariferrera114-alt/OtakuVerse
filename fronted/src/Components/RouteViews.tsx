"use client";

import dynamic from "next/dynamic";
import { SkeletonBlock } from "./Commun/LoadingSkeleton";

const RouteLoading = () => (
  <main className="page-shell [width:min(100%_-_2rem,_1440px)] [margin:0_auto] [padding:1.5rem_0_3rem] [color:var(--app-text)] [&_h1]:[margin:0_0_1.25rem] [&_h1]:[font-size:clamp(1.45rem,_2.5vw,_2rem)] [&_h1]:[font-weight:850] [&_h1]:[letter-spacing:-0.035em] [&_h2]:[margin:0.9rem_0_0.55rem] [&_h2]:[font-size:1.1rem] [&_h2]:[font-weight:750] [&_section]:[margin-top:0.85rem] [&_section]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_section]:[border-radius:5px] [&_section]:[padding:0.85rem] [&_section]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_dl]:[margin-top:0.85rem] [&_dl]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_dl]:[border-radius:5px] [&_dl]:[padding:0.85rem] [&_dl]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_>_a]:[display:inline-flex] [&_>_a]:[margin-bottom:1rem] [&_>_a]:[border-radius:0.65rem] [&_>_a]:[padding:0.5rem_0.75rem] [&_>_a]:[text-decoration:none] [&_>_a]:[transition:background-color_160ms_ease] [&_>_a:hover]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_a:focus-visible]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_img]:[max-width:min(100%,_28rem)] [&_>_img]:[border-radius:1rem] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.2)] [&_dl]:[display:grid] [&_dl]:[grid-template-columns:repeat(auto-fit,_minmax(9rem,_1fr))] [&_dl]:[gap:1rem] [&_dt]:[color:var(--app-muted)] [&_dt]:[font-size:0.85rem] [&_dd]:[margin:0.25rem_0_0] [&_dd]:[font-weight:700]" aria-busy="true">
    <SkeletonBlock className="episode-video-skeleton [width:100%] [height:30rem] [margin-block:0.75rem] [border-radius:0.8rem]" />
  </main>
);

const AdultCatalog = dynamic(() => import("./Mangas/AdultCatalog"), {
  ssr: false,
  loading: RouteLoading,
});
const AnimeDetails = dynamic(() => import("./Mangas/AnimeDetails"), {
  ssr: false,
  loading: RouteLoading,
});
const AdultRouteGuard = dynamic(
  () => import("./Commun/AdultAccess").then((module) => module.AdultRouteGuard),
  { ssr: false, loading: RouteLoading },
);
const EpisodePlayer = dynamic(() => import("./Mangas/EpisodePlayer"), {
  ssr: false,
  loading: RouteLoading,
});
const MainContent = dynamic(() => import("./Mangas/MainContent"), {
  ssr: false,
  loading: RouteLoading,
});
const MangaFormatCatalog = dynamic(
  () => import("./Mangas/MangaFormatCatalog"),
  { ssr: false, loading: RouteLoading },
);
const MangaFormatDetails = dynamic(
  () => import("./Mangas/MangaFormatDetails"),
  { ssr: false, loading: RouteLoading },
);
const ReadChapter = dynamic(() => import("./Mangas/ReadChapter"), {
  ssr: false,
  loading: RouteLoading,
});
const Series = dynamic(() => import("./Mangas/Series"), {
  ssr: false,
  loading: RouteLoading,
});
const Details = dynamic(() => import("./Mangas/Details"), {
  ssr: false,
  loading: RouteLoading,
});

type RouteViewProps =
  | { route: "adult" | "anime-detail" | "episode" }
  | { route: "format-catalog"; category: "webtoons" | "lightNovels" }
  | { route: "format-detail"; category: "webtoons" | "lightNovels" }
  | { route: "manga-detail" | "manga-reader" }
  | {
      route: "manga-catalog";
      category: "manga" | "manhwa" | "manhua" | "comics";
    }
  | { route: "series"; landing?: "action" | "romance" | "season" };

export default function RouteView(props: RouteViewProps) {
  switch (props.route) {
    case "adult":
      return <AdultCatalog />;
    case "anime-detail":
      return <AnimeDetails />;
    case "episode":
      return <EpisodePlayer />;
    case "format-catalog":
      return <MangaFormatCatalog category={props.category} />;
    case "format-detail":
      return <MangaFormatDetails category={props.category} />;
    case "manga-detail":
      return (
        <AdultRouteGuard>
          <Details />
        </AdultRouteGuard>
      );
    case "manga-reader":
      return (
        <AdultRouteGuard>
          <ReadChapter />
        </AdultRouteGuard>
      );
    case "manga-catalog":
      return <MainContent type={props.category} />;
    case "series":
      return <Series landing={props.landing} />;
  }
}
