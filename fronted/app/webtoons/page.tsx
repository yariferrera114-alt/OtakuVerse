import type { Metadata } from "next";
import RouteView from "../../src/Components/RouteViews";

export const metadata: Metadata = {
  title: "Webtoons online",
  description: "Descubre webtoons y lee tus historias favoritas en OtakuVerse.",
};

export default function WebtoonsPage() {
  return <RouteView route="format-catalog" category="webtoons" />;
}
