import type { Metadata } from "next";
import RouteView from "../../../../../../../../../src/Components/RouteViews";

export function generateStaticParams() {
  return [
    {
      title: "placeholder",
      id: "placeholder",
      provider: "reanime",
      audio: "sub",
      episode: "1",
    },
  ];
}

export const dynamicParams = false;

export const metadata: Metadata = {
  title: "Reproductor de anime",
  robots: { index: false, follow: false },
};

export default function EpisodePage() {
  return <RouteView route="episode" />;
}
