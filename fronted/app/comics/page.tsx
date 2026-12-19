import type { Metadata } from "next";
import RouteView from "../../src/Components/RouteViews";

export const metadata: Metadata = {
  title: "Comics online",
  description: "Lee comics online y descubre nuevas series en OtakuVerse.",
};

export default function ComicsPage() {
  return <RouteView route="manga-catalog" category="comics" />;
}
