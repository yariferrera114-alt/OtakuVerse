import { useState, type ReactNode } from "react";
import { optimizeAniListImage } from "../../image";
import { Link } from "../../navigation";

interface MediaCardProps {
  title: string;
  image?: string | null;
  to: string;
  children?: ReactNode;
  posterOnly?: boolean;
  horizontal?: boolean;
  largePoster?: boolean;
  hideTitle?: boolean;
  priority?: boolean;
}

function MediaCard({
  title,
  image,
  to,
  children,
  posterOnly = false,
  horizontal = false,
  largePoster = false,
  hideTitle = false,
  priority = false,
}: MediaCardProps) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const optimizedImage = optimizeAniListImage(image, "medium") ?? image ?? undefined;
  const imageSizes = largePoster
    ? "(max-width: 600px) 46vw, 280px"
    : horizontal
      ? "(max-width: 600px) 24vw, 5.5rem"
      : "(max-width: 520px) 40vw, (max-width: 760px) 25vw, 14vw";
  const imageSrcSet = optimizedImage?.includes("anilistcdn/media/")
    ? [
        `${optimizeAniListImage(optimizedImage, "small")} 100w`,
        `${optimizeAniListImage(optimizedImage, "medium")} 230w`,
        `${optimizeAniListImage(optimizedImage, "large")} 460w`,
      ].join(", ")
    : undefined;

  return (
    <article
      className={`media-card${horizontal ? " media-card--horizontal [.media-grid--recent:not(.series-recent-grid)_&]:[grid-template-columns:minmax(4rem,_30%)_minmax(0,_1fr)] [.light-novel-recent-grid_&]:[min-height:13.5rem] [.light-novel-recent-grid_&]:[grid-template-columns:38%_minmax(0,_62%)] max-[760px]:[.light-novel-recent-grid_&]:[min-height:0] max-[760px]:[.light-novel-recent-grid_&]:[grid-template-columns:minmax(5rem,_28%)_minmax(0,_1fr)] max-[760px]:[.light-novel-recent-grid_&]:[border-bottom:1px_solid_color-mix(in_srgb,_var(--app-muted)_22%,_transparent)] max-[760px]:[.light-novel-recent-grid_&]:[padding-bottom:0.85rem] [display:grid] [grid-template-columns:minmax(4rem,_34%)_minmax(0,_1fr)] [min-height:9.5rem]" : ""}`}
      style={
        largePoster
          ? { gridTemplateColumns: "minmax(5.5rem, 46%) minmax(0, 1fr)" }
          : undefined
      }
    >
      <Link
        className="media-card__link block min-w-0 cursor-pointer text-inherit no-underline [.media-card--horizontal_>_&]:[height:100%] [.media-card--horizontal_>_&]:!h-auto [.media-grid--list_&]:[display:grid] [.media-grid--list_&]:[grid-template-columns:6rem_minmax(0,_1fr)] [.media-grid--list_&]:[align-items:center] max-[520px]:[.media-grid--list_&]:[grid-template-columns:4.5rem_minmax(0,_1fr)]"
        to={to}
        aria-label={posterOnly ? title : undefined}
        title={posterOnly ? title : undefined}
      >
        <div className={`media-card__poster [position:relative] [display:grid] [aspect-ratio:2_/_3] [place-items:center] [overflow:hidden] [background:linear-gradient(145deg,_color-mix(in_srgb,_var(--app-primary)_16%,_var(--app-surface)),_var(--app-background))] [&_img]:[width:100%] [&_img]:[height:100%] [&_img]:[object-fit:cover] [&_img]:[transition:transform_220ms_ease] [.media-card:hover_&_img]:[transform:scale(1.035)] [.light-novel-recent-grid_.media-card--horizontal_&]:[min-height:13.5rem] [.light-novel-recent-grid_.media-card--horizontal_&]:[aspect-ratio:2_/_3] max-[760px]:[.light-novel-recent-grid_.media-card--horizontal_&]:[min-height:0] [.series-recent-grid_&]:[aspect-ratio:2_/_3] [.media-card--horizontal_&]:[height:100%] [.media-card--horizontal_&]:[min-height:9.5rem] [.media-card--horizontal_&]:[aspect-ratio:auto] [.media-grid--list_&]:[grid-row:span_2] [.media-grid--list_&]:[aspect-ratio:2_/_3] ${horizontal ? "!h-auto !min-h-0 !w-full !min-w-0 !aspect-[2/3]" : ""}`}>
          {optimizedImage && failedImage !== optimizedImage ? (
            <img
              src={optimizedImage}
              srcSet={imageSrcSet}
              sizes={imageSrcSet ? imageSizes : undefined}
              alt={title}
              loading={priority ? "eager" : "lazy"}
              fetchPriority={priority ? "high" : "auto"}
              decoding="async"
              width={230}
              height={325}
              onError={() => setFailedImage(optimizedImage)}
            />
          ) : (
            <span className="media-card__poster-fallback [padding:1rem] [text-align:center]">
              {hideTitle ? "▌^" : title}
            </span>
          )}
          {optimizedImage && !horizontal && (
            <span className="media-card__poster-title [position:absolute] [right:0] [bottom:0] [left:0] [display:-webkit-box] [overflow:hidden] [padding:1.5rem_0.65rem_0.6rem] [background:linear-gradient(180deg,_transparent,_rgba(0,_0,_0,_0.88))] [color:#fff] [font-size:0.72rem] [font-weight:700] [line-height:1.3] [text-overflow:ellipsis] [-webkit-box-orient:vertical] [-webkit-line-clamp:2]">{title}</span>
          )}
        </div>
      </Link>
      {horizontal && !posterOnly && (
        <div className="media-card__horizontal-content [.light-novel-recent-grid_&]:[min-width:0] [display:flex] [min-width:0] [flex-direction:column] [padding:0.55rem_0.6rem] max-[760px]:[.light-novel-recent-grid_&]:[padding:0.35rem_0.45rem]">
          {!hideTitle && (
            <Link className="media-card__title media-card__title--horizontal cursor-pointer [margin:0] [padding:0.75rem] [font-size:1rem] [line-height:1.35] [font-weight:700] [letter-spacing:-0.015em] [.media-grid--list_&]:[align-self:end] [display:-webkit-box] [overflow:hidden] [margin:0] [padding:0] [color:var(--app-text)] [font-size:0.88rem] [font-weight:700] [line-height:1.3] [text-decoration:none] [text-overflow:ellipsis] [-webkit-box-orient:vertical] [-webkit-line-clamp:2]" to={to}>
              {title}
            </Link>
          )}
          {children && <div className="media-card__extra w-full min-w-0 [padding:0_0.75rem_0.75rem] [font-size:0.9rem] [&_p]:[margin:0.35rem_0] [&_ul]:[padding-left:1.25rem] [.media-grid--recent_&]:[padding:0]">{children}</div>}
        </div>
      )}
      {!horizontal && children && (
        <div className="media-card__extra [padding:0_0.75rem_0.75rem] [font-size:0.9rem] [&_p]:[margin:0.35rem_0] [&_ul]:[padding-left:1.25rem] [.media-grid--recent_&]:[padding:0]">{children}</div>
      )}
    </article>
  );
}

export default MediaCard;
