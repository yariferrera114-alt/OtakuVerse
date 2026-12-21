import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "../../navigation";
import type { ComingSoonMedia } from "../../interfaces/Series.interface";
import { useComingSoonMediaQuery } from "../../query/content";
import { optimizeAniListImage } from "../../image";
import { SkeletonBlock } from "./LoadingSkeleton";

const artworkImageSizes = "(max-width: 760px) 180px, 460px";

function artworkImage(item: ComingSoonMedia): string | undefined {
  return (
    optimizeAniListImage(item.banner, "large") ??
    optimizeAniListImage(item.poster, "large")
  );
}

function artworkImageSrcSet(item: ComingSoonMedia): string | undefined {
  const src = artworkImage(item);
  if (
    !src?.includes("anilistcdn/media/") ||
    !/\/cover\/(small|medium|large|extraLarge)\//.test(src)
  ) {
    return undefined;
  }

  const small = optimizeAniListImage(src, "small");
  const medium = optimizeAniListImage(src, "medium");
  const large = optimizeAniListImage(src, "large");
  if (!small || !medium || !large) return undefined;

  return [
    `${small} 100w`,
    `${medium} 230w`,
    `${large} 460w`,
  ].join(", ");
}

function ComingSoonCarousel({
  items,
  language,
}: {
  items: ComingSoonMedia[];
  language: string;
}) {
  const { t } = useTranslation();
  const [activeIndex, setActiveIndex] = useState(0);
  const [artworkIndex, setArtworkIndex] = useState(0);
  const current = items[activeIndex];
  const artwork = items[artworkIndex] ?? current;
  const artworkSrc = artworkImage(artwork);
  const artworkSrcSet = artworkImageSrcSet(artwork);

  useEffect(() => {
    if (activeIndex === artworkIndex) return;

    const nextArtwork = items[activeIndex];
    const src = nextArtwork && artworkImage(nextArtwork);
    if (!src) return;

    let cancelled = false;
    const image = new Image();
    image.fetchPriority = "low";
    const srcSet = nextArtwork && artworkImageSrcSet(nextArtwork);
    if (srcSet) {
      image.sizes = artworkImageSizes;
      image.srcset = srcSet;
    }
    image.onload = () => {
      if (!cancelled) setArtworkIndex(activeIndex);
    };
    image.onerror = () => {
      if (!cancelled) {
        console.error("Failed to load coming-soon artwork:", src);
      }
    };
    image.src = src;

    return () => {
      cancelled = true;
      image.onload = null;
      image.onerror = null;
    };
  }, [activeIndex, artworkIndex, items]);

  useEffect(() => {
    if (items.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const timer = window.setInterval(
      () => setActiveIndex((index) => (index + 1) % items.length),
      6500,
    );
    return () => window.clearInterval(timer);
  }, [items.length]);

  if (!current) return null;

  const title = current.title;
  const titleCharacters = Array.from(title);
  const displayTitle =
    titleCharacters.length > 34
      ? `${titleCharacters.slice(0, 31).join("").trimEnd()}...`
      : title;
  const normalizedDescription =
    current.description?.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim() ??
    "";
  const descriptionCharacters = Array.from(normalizedDescription);
  const description =
    descriptionCharacters.length > 380
      ? `${descriptionCharacters.slice(0, 377).join("").trimEnd()}...`
      : normalizedDescription;
  const releaseDate = current.startDate?.year
    ? current.startDate.day && current.startDate.month
      ? new Intl.DateTimeFormat(language, { dateStyle: "long" }).format(
          new Date(
            current.startDate.year,
            current.startDate.month - 1,
            current.startDate.day,
          ),
        )
      : current.startDate.month
        ? new Intl.DateTimeFormat(language, {
            month: "long",
            year: "numeric",
          }).format(new Date(current.startDate.year, current.startDate.month - 1))
        : String(current.startDate.year)
    : null;
  const contentCategory =
    current.contentType === "MANGA"
      ? current.primaryCategory ?? "manga"
        : "anime";
  const mangaRouteCategory =
    contentCategory === "lightNovels" ? "novelas" : contentCategory;
  const statusLabel = current.status
    ? current.status.toLowerCase().includes("not yet") ||
      current.status.toLowerCase().includes("announced")
      ? t("statusAnnounced")
      : current.status.toLowerCase().includes("releasing")
        ? t("statusOngoing")
        : current.status.toLowerCase().includes("finished")
          ? t("statusCompleted")
          : current.status
    : null;
  const destination =
    current.contentType === "MANGA"
      ? `/${mangaRouteCategory}?search=${encodeURIComponent(title)}`
      : `/animes/${encodeURIComponent(title)}/series/${current.id}`;

  const changeSlide = (direction: -1 | 1) => {
    setActiveIndex(
      (index) => (index + direction + items.length) % items.length,
    );
  };

  return (
    <section
      className={"coming-soon-hero relative left-1/2 mb-10 min-h-[430px] w-[calc(100vw-14rem)] -translate-x-1/2 overflow-hidden bg-slate-950 text-white max-[760px]:min-h-[460px] max-[760px]:w-screen [width:calc(100vw_-_14rem)] [height:auto] [min-height:max(430px,_min(76vh,_760px))] [.app-layout[data-sidebar-open=\"false\"}]_&]:[width:100vw] max-[760px]:[width:100vw] max-[760px]:[min-height:max(460px,_68vh)]"}
      aria-label={t("comingSoon")}
    >
      <img
        className="absolute inset-0 h-full w-full scale-105 object-cover opacity-60 blur-sm"
        src={artworkSrc}
        srcSet={artworkSrcSet}
        sizes={artworkSrcSet ? artworkImageSizes : undefined}
        alt=""
        aria-hidden="true"
        decoding="async"
        fetchPriority="high"
      />
      {artworkSrc && (
        <img
          className="coming-soon-hero__art absolute inset-0 h-full w-full object-contain object-right"
          src={artworkSrc}
          srcSet={artworkSrcSet}
          sizes={artworkSrcSet ? artworkImageSizes : undefined}
          alt=""
          aria-hidden="true"
          loading="eager"
          decoding="async"
          fetchPriority="high"
          width={1200}
          height={600}
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/30 to-black/10" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-black/5" />
      <div
        key={current.id}
        className="coming-soon-hero__content flex flex-col justify-end animate-[fade-in_500ms_ease-out] [position:relative] [margin-inline:clamp(1.5rem,_5vw,_5rem)] [padding-block:clamp(7rem,_15vh,_9rem)_4rem] [max-width:min(56rem,_58%)] max-[760px]:[margin-inline:clamp(1.5rem,_5vw,_3rem)] max-[760px]:[padding-block:7rem_3rem] max-[760px]:[max-width:78%]"
      >
        <span className="mb-5 w-fit rounded-full border border-violet-300/40 bg-violet-500/20 px-4 py-2 text-xs font-bold uppercase tracking-[0.2em] text-violet-100 backdrop-blur">
          {t("comingSoon")} · {t(contentCategory)}
        </span>
        {statusLabel && (
          <p className="mb-3 text-sm font-semibold text-violet-100">
            {t("contentStatus")}: {statusLabel}
          </p>
        )}
        <h2
          className="mb-4 w-full text-4xl font-black leading-tight tracking-tight drop-shadow-lg md:text-6xl"
          aria-label={title}
          title={title}
        >
          {displayTitle}
        </h2>
        {description && (
          <p className="mb-5 w-full text-sm leading-7 text-white/85 drop-shadow md:text-base">
            {description}
          </p>
        )}
        {releaseDate && (
          <p className="mb-6 flex w-full items-center gap-2 text-sm font-semibold text-violet-100">
            <span aria-hidden="true">◷</span>
            {t("releaseDate")}: {releaseDate}
          </p>
        )}
        <Link
          className="inline-flex min-h-12 w-fit cursor-pointer items-center gap-2 rounded-full border border-white/20 bg-gradient-to-r from-fuchsia-600 to-violet-600 px-7 py-3 font-bold !text-white no-underline shadow-lg shadow-fuchsia-950/40 transition duration-200 hover:-translate-y-0.5 hover:from-fuchsia-500 hover:to-violet-500 hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white active:translate-y-0"
          to={destination}
        >
          {t("readNow")} <span aria-hidden="true">→</span>
        </Link>
      </div>
      {items.length > 1 && (
        <>
          <div className="absolute right-12 top-12 flex gap-2 max-[760px]:right-8 max-[760px]:top-8">
            <button
              className="coming-soon-hero__control grid h-10 w-10 cursor-pointer place-items-center rounded-full border border-white/30 bg-black/35 text-2xl text-white backdrop-blur transition hover:border-violet-300 hover:bg-violet-500/80 [.media-catalog_&]:[border-radius:9999px] [.media-catalog_&]:[cursor:pointer] [.media-catalog_&]:[padding:0] [.media-catalog_&]:[transition:background-color_180ms_ease,_border-color_180ms_ease,_transform_180ms_ease] [.media-catalog_&:hover]:[transform:scale(1.08)] [&:focus-visible]:[outline:2px_solid_white] [&:focus-visible]:[outline-offset:3px]"
              type="button"
              aria-label={t("carouselPrevious")}
              onClick={() => changeSlide(-1)}
            >
              ‹
            </button>
            <button
              className="coming-soon-hero__control grid h-10 w-10 cursor-pointer place-items-center rounded-full border border-white/30 bg-black/35 text-2xl text-white backdrop-blur transition hover:border-violet-300 hover:bg-violet-500/80 [.media-catalog_&]:[border-radius:9999px] [.media-catalog_&]:[cursor:pointer] [.media-catalog_&]:[padding:0] [.media-catalog_&]:[transition:background-color_180ms_ease,_border-color_180ms_ease,_transform_180ms_ease] [.media-catalog_&:hover]:[transform:scale(1.08)] [&:focus-visible]:[outline:2px_solid_white] [&:focus-visible]:[outline-offset:3px]"
              type="button"
              aria-label={t("carouselNext")}
              onClick={() => changeSlide(1)}
            >
              ›
            </button>
          </div>
          <div className="absolute bottom-10 right-12 rounded-full border border-white/15 bg-black/35 px-3 py-1.5 text-xs font-semibold text-white/85 backdrop-blur max-[760px]:right-8 max-[760px]:bottom-8">
            {activeIndex + 1} / {items.length}
          </div>
        </>
      )}
    </section>
  );
}

function ComingSoonSection() {
  const { t, i18n } = useTranslation();
  const query = useComingSoonMediaQuery();
  const state = useMemo(
    () =>
      query.data
        ? { items: query.data, error: null }
        : query.error
          ? {
              items: [],
              error:
                query.error instanceof Error
                  ? query.error.message
                  : t("unknownError"),
            }
          : null,
    [query.data, query.error, t],
  );

  return (
    <div className="-mt-6">
      {!state && (
        <section className="coming-soon-loading [position:relative] [left:50%] [display:flex] [width:calc(100vw_-_14rem)] [min-height:max(430px,_min(76vh,_760px))] [flex-direction:column] [justify-content:flex-end] [gap:1.25rem] [overflow:hidden] [margin-bottom:2.5rem] [padding:clamp(7rem,_15vh,_9rem)_clamp(1.5rem,_5vw,_5rem)_4rem] [background:color-mix(in_srgb,_var(--app-surface)_85%,_black)] [transform:translateX(-50%)] max-[760px]:[width:100vw] max-[760px]:[min-height:max(460px,_68vh)] max-[760px]:[padding:7rem_1.5rem_3rem]" role="status" aria-busy="true">
          <SkeletonBlock className="coming-soon-loading__backdrop [position:absolute] [inset:0] [opacity:0.55]" />
          <div className="coming-soon-loading__content [position:relative] [display:grid] [width:min(58%,_56rem)] [gap:1rem] max-[760px]:[width:78%]">
            <SkeletonBlock className="coming-soon-loading__badge [width:10rem] [height:2rem] [border-radius:999px]" />
            <SkeletonBlock className="media-detail__skeleton-title [width:min(80%,_32rem)] [height:2.5rem] [border-radius:0.6rem]" />
            <SkeletonBlock className="media-detail__skeleton-line [width:100%] [height:1rem] [border-radius:999px]" />
            <SkeletonBlock className="media-detail__skeleton-line media-detail__skeleton-line--short [width:100%] [height:1rem] [border-radius:999px] [width:62%]" />
            <SkeletonBlock className="coming-soon-loading__action [width:8rem] [height:3rem] [border-radius:999px]" />
          </div>
        </section>
      )}
      {state?.error && (
        <p
          className="mx-auto my-4 w-[calc(100%-2rem)] max-w-screen-xl rounded-xl border border-rose-400/30 bg-rose-500/10 p-4 text-rose-100"
          role="status"
        >
          {t("catalogUnavailable")}
        </p>
      )}
      {state && state.items.length > 0 && (
        <ComingSoonCarousel
          items={state.items}
          language={i18n.resolvedLanguage ?? "en"}
        />
      )}
    </div>
  );
}

export default ComingSoonSection;
