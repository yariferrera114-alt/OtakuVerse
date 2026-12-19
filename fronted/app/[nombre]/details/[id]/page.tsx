import type { Metadata } from "next";
import RouteView from "../../../../src/Components/RouteViews";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}): Promise<Metadata> {
  const { type } = await searchParams;
  return {
    title: "Detalles",
    robots: type === "adult" ? { index: false, follow: false } : undefined,
  };
}

export default function DetailsPage() {
  return <RouteView route="manga-detail" />;
}
