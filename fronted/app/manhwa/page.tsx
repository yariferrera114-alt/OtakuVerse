import type { Metadata } from "next";
import RouteView from "../../src/Components/RouteViews";

export const metadata: Metadata = {
  title: "Manhwa online",
  description: "Lee manhwa online y descubre nuevas series en OtakuVerse.",
};

export default function ManhwaPage() {
  return <RouteView route="manga-catalog" category="manhwa" />;
}
