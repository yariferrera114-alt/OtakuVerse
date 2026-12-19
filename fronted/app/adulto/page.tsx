import type { Metadata } from "next";
import RouteView from "../../src/Components/RouteViews";

export const metadata: Metadata = {
  title: "Contenido adulto +18",
  description: "Contenido para adultos.",
  robots: { index: false, follow: false },
};

export default function AdultPage() {
  return <RouteView route="adult" />;
}
