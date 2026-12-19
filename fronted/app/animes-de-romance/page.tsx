import type { Metadata } from "next";
import RouteView from "../../src/Components/RouteViews";

export const metadata: Metadata = {
  title: "Anime de romance",
  description: "Descubre anime de romance para ver en OtakuVerse.",
};

export default function RomanceAnimePage() {
  return <RouteView route="series" landing="romance" />;
}
