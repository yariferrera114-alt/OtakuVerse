import type { Metadata } from "next";
import RouteView from "../../src/Components/RouteViews";

export const metadata: Metadata = {
  title: "Anime de acción",
  description: "Descubre anime de acción para ver en OtakuVerse.",
};

export default function ActionAnimePage() {
  return <RouteView route="series" landing="action" />;
}
