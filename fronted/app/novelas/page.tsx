import type { Metadata } from "next";
import RouteView from "../../src/Components/RouteViews";

export const metadata: Metadata = {
  title: "Novelas ligeras",
  description: "Descubre novelas ligeras para leer en OtakuVerse.",
};

export default function NovelsPage() {
  return <RouteView route="format-catalog" category="lightNovels" />;
}
