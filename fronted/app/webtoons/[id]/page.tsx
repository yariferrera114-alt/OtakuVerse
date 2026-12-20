import RouteView from "../../../src/Components/RouteViews";

export function generateStaticParams() {
  return [{ id: "placeholder" }];
}

export const dynamicParams = false;

export default function WebtoonDetailsPage() {
  return <RouteView route="format-detail" category="webtoons" />;
}
