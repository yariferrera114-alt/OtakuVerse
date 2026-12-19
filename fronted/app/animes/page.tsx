import type { Metadata } from "next";
import RouteView from "../../src/Components/RouteViews";

export const metadata: Metadata = {
  title: "Anime online",
  description:
    "Explora anime popular, estrenos recientes y temporadas de anime en OtakuVerse.",
};

export default function AnimeCatalogPage() {
  return <RouteView route="series" />;
}
