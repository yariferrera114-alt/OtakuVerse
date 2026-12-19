
export function SkeletonBlock({ className = "" }: { className?: string }) {
  return <span className={`loading-skeleton ${className}`} aria-hidden="true" />;
}

export function MediaGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="media-grid media-grid--skeleton [display:grid] [grid-template-columns:repeat(3,_minmax(0,_1fr))] [gap:1rem] max-[1000px]:[grid-template-columns:repeat(2,_minmax(0,_1fr))] max-[520px]:[grid-template-columns:repeat(2,_minmax(0,_1fr))] [margin-block:1rem]" role="status" aria-busy="true">
      {Array.from({ length: count }, (_, index) => (
        <div className="media-skeleton-card [min-width:0] [overflow:hidden] [border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [border-radius:0.8rem] [padding:0.5rem]" key={index}>
          <SkeletonBlock className="media-skeleton-card__poster [width:100%] [aspect-ratio:2_/_3] [border-radius:0.5rem]" />
          <SkeletonBlock className="media-skeleton-card__line [width:76%] [height:0.85rem] [margin:0.7rem_0.2rem_0.25rem] [border-radius:999px]" />
        </div>
      ))}
    </div>
  );
}

export function DetailPageSkeleton() {
  return (
    <div className="media-detail__hero media-detail__skeleton [display:grid] [grid-template-columns:minmax(12rem,_20rem)_minmax(0,_1fr)] [align-items:start] [gap:clamp(1.25rem,_4vw,_3rem)] [margin:1.5rem_0_2rem] [&_>_img]:[width:100%] [&_>_img]:[max-height:34rem] [&_>_img]:[border-radius:5px] [&_>_img]:[object-fit:cover] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.25)] max-[420px]:[grid-template-columns:minmax(0,_1fr)] max-[760px]:[grid-template-columns:minmax(9rem,_32%)_minmax(0,_1fr)] [border-radius:5px] [min-height:28rem]" role="status" aria-busy="true">
      <SkeletonBlock className="media-detail__skeleton-poster [width:100%] [height:30rem] [border-radius:1rem]" />
      <div className="media-detail__skeleton-copy [display:grid] [align-content:start] [gap:1rem] [padding-top:0.75rem]">
        <SkeletonBlock className="media-detail__skeleton-title [width:min(80%,_32rem)] [height:2.5rem] [border-radius:0.6rem]" />
        <SkeletonBlock className="media-detail__skeleton-line [width:100%] [height:1rem] [border-radius:999px]" />
        <SkeletonBlock className="media-detail__skeleton-line [width:100%] [height:1rem] [border-radius:999px]" />
        <SkeletonBlock className="media-detail__skeleton-line media-detail__skeleton-line--short [width:100%] [height:1rem] [border-radius:999px] [width:62%]" />
        <SkeletonBlock className="media-detail__skeleton-info [width:90%] [height:6rem] [border-radius:0.8rem]" />
      </div>
    </div>
  );
}

export function ChapterListSkeleton({ count = 6 }: { count?: number }) {
  return (
    <ol className="manga-chapters manga-chapters--skeleton [display:grid] [grid-template-columns:repeat(auto-fill,_minmax(min(100%,_12rem),_13rem))] [justify-content:start] [gap:0.4rem] [list-style:none] [padding:0] [&_>_li]:[min-width:0] [&_ul]:[margin:0.5rem_0_0] [&_ul]:[padding:0] [&_ul]:[list-style:none] [&_ul_li]:[display:flex] [&_ul_li]:[align-items:center] [&_ul_li]:[justify-content:space-between] [&_ul_li]:[gap:0.5rem] [&_>_li]:[border-radius:5px] [body_&_>_li]:[border-radius:5px] [&_>_li]:[display:grid] [&_>_li]:[gap:0.75rem]" role="status" aria-busy="true">
      {Array.from({ length: count }, (_, index) => (
        <li key={index}>
          <SkeletonBlock className="media-detail__skeleton-line [width:100%] [height:1rem] [border-radius:999px]" />
          <SkeletonBlock className="media-detail__skeleton-line media-detail__skeleton-line--short [width:100%] [height:1rem] [border-radius:999px] [width:62%]" />
        </li>
      ))}
    </ol>
  );
}

export function ReaderPageSkeleton() {
  return (
    <div className="reader-skeleton [display:grid] [justify-items:center] [gap:1rem]" role="status" aria-busy="true">
      <SkeletonBlock className="media-detail__skeleton-title [width:min(80%,_32rem)] [height:2.5rem] [border-radius:0.6rem]" />
      <SkeletonBlock className="reader-skeleton__controls [position:sticky] [top:4.5rem] [z-index:1] [width:100%] [height:3.5rem] [border-radius:0.9rem]" />
      <SkeletonBlock className="reader-skeleton__page [width:min(100%,_900px)] [height:75vh] [border-radius:0.5rem]" />
    </div>
  );
}
