import { useEffect } from "react";
import { assetUrl } from "../../assets";
import { Link, useLocation } from "../../navigation";
import { useTranslation } from "react-i18next";

export interface SeoBreadcrumb {
  name: string;
  path?: string;
}

interface SeoProps {
  title: string;
  description: string;
  image?: string | null;
  noIndex?: boolean;
  pageType?: "CollectionPage" | "TVSeries" | "CreativeWork" | "Book" | "ComicSeries";
  structuredData?: Record<string, unknown>;
  breadcrumbs?: SeoBreadcrumb[];
}

function canonicalFor(path: string, origin: string) {
  const canonical = new URL(path.replace(/^\/+/, ""), `${origin}/`);
  if (canonical.pathname.endsWith("/") && canonical.pathname !== "/") {
    canonical.pathname = canonical.pathname.replace(/\/+$/, "");
  }
  return canonical.href;
}

function setMeta(attribute: "name" | "property", key: string, value: string) {
  const selector = `meta[${attribute}="${key}"]`;
  const existingElements = Array.from(
    document.head.querySelectorAll<HTMLMetaElement>(selector),
  );
  let element =
    existingElements.find((item) => item.dataset.otakuSeo === key) ??
    existingElements[0];

  if (!value) {
    existingElements.forEach((item) => {
      item.content = "";
    });
    return;
  }

  if (!element) {
    element = document.createElement("meta");
  }

  existingElements.forEach((item) => {
    item.setAttribute(attribute, key);
    item.content = value;
  });
  element.setAttribute(attribute, key);
  element.content = value;
  element.dataset.otakuSeo = key;
  if (!element.isConnected) document.head.append(element);
}

function Seo({
  title,
  description,
  image,
  noIndex = false,
  pageType,
  structuredData,
  breadcrumbs = [],
}: SeoProps) {
  const location = useLocation();
  const { i18n, t } = useTranslation();
  const schemaData = structuredData ? JSON.stringify(structuredData) : "";
  const breadcrumbData = JSON.stringify(breadcrumbs);
  const language = i18n.resolvedLanguage?.startsWith("es") ? "es" : "en";

  useEffect(() => {
    const canonicalUrl = canonicalFor(location.pathname, window.location.origin);
    const canonicalElements = Array.from(
      document.head.querySelectorAll<HTMLLinkElement>('link[rel="canonical"]'),
    );
    let canonicalElement =
      canonicalElements.find(
        (element) => element.dataset.otakuSeo === "canonical",
      ) ?? canonicalElements[0];
    if (!canonicalElement) {
      canonicalElement = document.createElement("link");
    }
    canonicalElements.forEach((element) => {
      element.href = canonicalFor(location.pathname, window.location.origin);
    });
    canonicalElement.rel = "canonical";
    canonicalElement.href = canonicalUrl;
    canonicalElement.dataset.otakuSeo = "canonical";
    if (!canonicalElement.isConnected) {
      document.head.append(canonicalElement);
    }

    const normalizedDescription = description
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 160);
    const pageTitle = `${title} | OtakuVerse`;
    const defaultImage = new URL(
      assetUrl("/otakuverse-mark.png"),
      window.location.origin,
    ).href;
    const parsedImage =
      image && URL.canParse(image, window.location.origin)
        ? new URL(image, window.location.origin)
        : new URL(defaultImage);
    const absoluteImage = ["http:", "https:"].includes(parsedImage.protocol)
      ? parsedImage.href
      : defaultImage;

    document.title = pageTitle;
    document.documentElement.lang = language;
    setMeta("name", "description", normalizedDescription);
    setMeta("name", "robots", noIndex ? "noindex, nofollow" : "index, follow, max-image-preview:large");
    setMeta("property", "og:type", pageType === "TVSeries" ? "video.tv_show" : "website");
    setMeta("property", "og:site_name", "OtakuVerse");
    setMeta("property", "og:title", pageTitle);
    setMeta("property", "og:description", normalizedDescription);
    setMeta("property", "og:url", canonicalUrl);
    setMeta("property", "og:locale", language === "es" ? "es_ES" : "en_US");
    setMeta("property", "og:image", absoluteImage);
    setMeta("property", "og:image:alt", pageTitle);
    setMeta("name", "twitter:card", "summary_large_image");
    setMeta("name", "twitter:title", pageTitle);
    setMeta("name", "twitter:description", normalizedDescription);
    setMeta("name", "twitter:image", absoluteImage);
    setMeta("name", "twitter:image:alt", pageTitle);

    const breadcrumbItems = JSON.parse(breadcrumbData) as SeoBreadcrumb[];
    const websiteUrl = canonicalFor("/", window.location.origin);
    const organizationId = `${websiteUrl}#organization`;
    const graph: Record<string, unknown>[] = noIndex
      ? []
      : [
          {
            "@type": "Organization",
            "@id": organizationId,
            name: "OtakuVerse",
            url: websiteUrl,
            logo: defaultImage,
          },
          {
            "@type": "WebSite",
            "@id": `${websiteUrl}#website`,
            name: "OtakuVerse",
            url: websiteUrl,
            publisher: { "@id": organizationId },
          },
        ];
    if (!noIndex && schemaData) {
      graph.push({
        ...(JSON.parse(schemaData) as Record<string, unknown>),
        ...(pageType ? { "@type": pageType } : {}),
        url: canonicalUrl,
      });
    }
    if (!noIndex && breadcrumbItems.length > 0) {
      graph.push({
        "@type": "BreadcrumbList",
        itemListElement: breadcrumbItems.map((item, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: item.name,
          ...(item.path
            ? { item: canonicalFor(item.path, window.location.origin) }
            : index === breadcrumbItems.length - 1
              ? { item: canonicalUrl }
              : {}),
        })),
      });
    }

    let script = document.head.querySelector<HTMLScriptElement>(
      'script[data-otaku-seo="schema"]',
    );
    if (graph.length === 0) {
      script?.remove();
    } else {
      if (!script) {
        script = document.createElement("script");
        script.type = "application/ld+json";
        script.dataset.otakuSeo = "schema";
      }
      script.textContent = JSON.stringify({
        "@context": "https://schema.org",
        "@graph": graph,
      });
      if (!script.isConnected) document.head.append(script);
    }
  }, [
    breadcrumbData,
    description,
    image,
    language,
    location.pathname,
    noIndex,
    pageType,
    schemaData,
    title,
  ]);

  if (noIndex || breadcrumbs.length === 0) return null;
  return (
    <nav className={"media-breadcrumbs [margin:0_0_1rem] [color:var(--app-muted)] [font-size:0.875rem] [&_ol]:[display:flex] [&_ol]:[flex-wrap:wrap] [&_ol]:[gap:0.5rem] [&_ol]:[margin:0] [&_ol]:[padding:0] [&_ol]:[list-style:none] [&_li_+_li::before]:[margin-right:0.5rem] [&_li_+_li::before]:[color:var(--app-muted)] [&_li_+_li::before]:[content:\"/\"}] [&_a]:[color:var(--app-primary)]"} aria-label={t("breadcrumb")}>
      <ol>
        {breadcrumbs.map((item, index) => (
          <li key={`${item.name}-${index}`}>
            {item.path && index < breadcrumbs.length - 1 ? (
              <Link to={item.path}>{item.name}</Link>
            ) : (
              <span aria-current="page">{item.name}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export default Seo;
