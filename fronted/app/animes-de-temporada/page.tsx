import type { Metadata } from "next";
import RouteView from "../../src/Components/RouteViews";

export const metadata: Metadata = {
  title: "Anime de temporada",
  description: "Explora los estrenos de anime de la temporada en OtakuVerse.",
};

export default function SeasonalAnimePage() {
  return <RouteView route="series" landing="season" />;
}
