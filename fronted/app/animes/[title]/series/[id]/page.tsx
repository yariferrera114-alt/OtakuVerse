import type { Metadata } from "next";
import RouteView from "../../../../../src/Components/RouteViews";

export function generateStaticParams() {
  return [{ title: "placeholder", id: "placeholder" }];
}

export const dynamicParams = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ title: string }>;
}): Promise<Metadata> {
  const { title } = await params;
  const readableTitle = title.replace(/[-_]+/g, " ").trim();
  return {
    title: readableTitle ? `${readableTitle}: temporadas y episodios` : "Anime",
    description: `Descubre temporadas, episodios y detalles de ${readableTitle || "anime"} en OtakuVerse.`,
  };
}

export default function AnimeDetailsPage() {
  return <RouteView route="anime-detail" />;
}
