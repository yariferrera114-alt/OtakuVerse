import type { Metadata } from "next";
import RouteView from "../../../../../../../../../src/Components/RouteViews";

export const metadata: Metadata = {
  title: "Reproductor de anime",
  robots: { index: false, follow: false },
};

export default function EpisodePage() {
  return <RouteView route="episode" />;
}
