import type { Metadata } from "next";
import RouteView from "../../../../../src/Components/RouteViews";

export function generateStaticParams() {
  return [
    {
      nombre: "placeholder",
      id: "placeholder",
      chapter: "placeholder",
    },
  ];
}

export const dynamicParams = false;

export const metadata: Metadata = {
  title: "Leer capítulo",
  robots: { index: false, follow: false },
};

export default function ReadChapterPage() {
  return <RouteView route="manga-reader" />;
}
