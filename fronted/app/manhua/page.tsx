import type { Metadata } from "next";
import RouteView from "../../src/Components/RouteViews";

export const metadata: Metadata = {
  title: "Manhua online",
  description: "Lee manhua online y descubre nuevas series en OtakuVerse.",
};

export default function ManhuaPage() {
  return <RouteView route="manga-catalog" category="manhua" />;
}
