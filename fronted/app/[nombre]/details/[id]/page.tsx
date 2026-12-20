import type { Metadata } from "next";
import RouteView from "../../../../src/Components/RouteViews";

export function generateStaticParams() {
  return [{ nombre: "placeholder", id: "placeholder" }];
}

export const dynamicParams = false;

export const metadata: Metadata = {
  title: "Detalles",
};

export default function DetailsPage() {
  return <RouteView route="manga-detail" />;
}
