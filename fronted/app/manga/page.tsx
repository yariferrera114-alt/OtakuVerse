import type { Metadata } from "next";
import RouteView from "../../src/Components/RouteViews";

export const metadata: Metadata = {
  title: "Manga online",
  description: "Lee manga online y descubre nuevas series en OtakuVerse.",
};

export default function MangaPage() {
  return <RouteView route="manga-catalog" category="manga" />;
}
