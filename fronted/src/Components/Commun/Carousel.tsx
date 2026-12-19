import {
  Children,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type ReactNode,
} from "react";

interface CarouselProps {
  label: string;
  heading?: string;
  previousLabel: string;
  nextLabel: string;
  children: ReactNode;
  showControls?: boolean;
  wide?: boolean;
}

function Carousel({
  label,
  heading,
  previousLabel,
  nextLabel,
  children,
  showControls = true,
  wide = false,
}: CarouselProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const firstGroupRef = useRef<HTMLDivElement>(null);
  const groupWidthRef = useRef(0);
  const resumeTimerRef = useRef<number | null>(null);
  const items = Children.toArray(children);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const [viewportMaxWidth, setViewportMaxWidth] = useState<number>();
  const [reducedMotion, setReducedMotion] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  const measure = useCallback(() => {
    const viewport = viewportRef.current;
    const firstGroup = firstGroupRef.current;
    if (!viewport || !firstGroup) return;

    const width = firstGroup.getBoundingClientRect().width;
    if (width <= 0) return;

    groupWidthRef.current = width;
    const availableWidth =
      viewport.parentElement?.parentElement?.clientWidth ?? viewport.clientWidth;
    const maxWidth = width < availableWidth ? width : undefined;
    setViewportMaxWidth((current) =>
      current === maxWidth ? current : maxWidth,
    );
    viewport.scrollLeft = showControls ? width : 0;
  }, [showControls]);

  useLayoutEffect(() => {
    measure();
    const viewport = viewportRef.current;
    const firstGroup = firstGroupRef.current;
    if (!viewport || !firstGroup) return;

    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(firstGroup);
    return () => observer.disconnect();
  }, [items.length, measure]);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setReducedMotion(mediaQuery.matches);
    mediaQuery.addEventListener("change", updatePreference);
    return () => mediaQuery.removeEventListener("change", updatePreference);
  }, []);

  useEffect(
    () => () => {
      if (resumeTimerRef.current !== null) {
        window.clearTimeout(resumeTimerRef.current);
      }
    },
    [],
  );

  const pauseInteraction = () => {
    setInteracting(true);
    if (resumeTimerRef.current !== null) {
      window.clearTimeout(resumeTimerRef.current);
    }
  };

  const resumeAfterInteraction = () => {
    pauseInteraction();
    resumeTimerRef.current = window.setTimeout(
      () => setInteracting(false),
      1200,
    );
  };

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!showControls || !viewport || items.length < 2 || hovered || focused || interacting || reducedMotion) {
      return;
    }

    let frame = 0;
    let lastTimestamp = 0;
    const advance = (timestamp: number) => {
      if (lastTimestamp > 0) {
        viewport.scrollLeft += Math.min(timestamp - lastTimestamp, 40) * 0.025;
      }
      lastTimestamp = timestamp;
      frame = window.requestAnimationFrame(advance);
    };

    frame = window.requestAnimationFrame(advance);
    return () => window.cancelAnimationFrame(frame);
  }, [focused, hovered, interacting, items.length, reducedMotion, showControls]);

  const handleScroll = () => {
    const viewport = viewportRef.current;
    const groupWidth = groupWidthRef.current;
    if (!showControls || !viewport || groupWidth <= 0) return;

    if (viewport.scrollLeft < groupWidth * 0.5) {
      viewport.scrollLeft += groupWidth;
    } else if (viewport.scrollLeft >= groupWidth * 1.95) {
      viewport.scrollLeft -= groupWidth;
    }
  };

  const scrollOneCard = (direction: -1 | 1) => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const card = viewport.querySelector<HTMLElement>(".media-carousel__item");
    const gap = Number.parseFloat(
      getComputedStyle(viewport).getPropertyValue("--carousel-gap"),
    );
    resumeAfterInteraction();
    viewport.scrollBy({
      left: direction * ((card?.getBoundingClientRect().width ?? 220) + (gap || 16)),
      behavior: reducedMotion ? "auto" : "smooth",
    });
  };

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setFocused(false);
    }
  };

  return (
    <div
      className={`media-carousel${showControls ? "" : " media-carousel--static"}${wide ? " media-carousel--wide" : ""}`}
      style={{ maxWidth: viewportMaxWidth }}
      role="region"
      aria-label={label}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onPointerDown={pauseInteraction}
      onPointerUp={resumeAfterInteraction}
      onTouchStart={pauseInteraction}
      onTouchEnd={resumeAfterInteraction}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={handleBlur}
    >
      {heading && (
        <div className="media-carousel__heading-row [&_h2]:[font-size:clamp(1rem,_1.4vw,_1.2rem)] [&_h2]:[font-weight:720] [&_h2]:[letter-spacing:-0.025em] [display:flex] [align-items:center] [justify-content:space-between] [gap:0.75rem] [margin-bottom:0.85rem] [&_h2]:[min-width:0] [&_h2]:[margin:0] [&_h2]:[line-height:1.3] max-[600px]:[margin-bottom:0.65rem]">
          <h2>{heading}</h2>
          {showControls && (
            <div className="media-carousel__heading-controls [display:flex] [flex:0_0_auto] [gap:0.4rem]">
              <button
                className="media-carousel__control media-carousel__control--compact [position:absolute] [z-index:1] [top:50%] [display:grid] [width:2.5rem] [height:2.5rem] [place-items:center] [border:1px_solid_rgba(255,_255,_255,_0.25)] [border-radius:5px] [background:color-mix(in_srgb,_var(--app-surface)_85%,_transparent)] [color:var(--app-text)] [cursor:pointer] [font-size:1.8rem] [line-height:1] [transform:translateY(-50%)] [&:disabled]:[cursor:default] [&:disabled]:[opacity:0.45] max-[600px]:[width:2rem] max-[600px]:[height:2rem] [position:static] [width:2rem] [height:2rem] [padding:0] [border-color:color-mix(in_srgb,_var(--app-primary)_32%,_transparent)] [background:color-mix(in_srgb,_var(--app-primary)_10%,_var(--app-surface))] [font-size:1.25rem] [transform:none] [transition:background-color_160ms_ease,_border-color_160ms_ease] [&:hover:not(:disabled)]:[border-color:color-mix(in_srgb,_var(--app-primary)_65%,_transparent)] [&:hover:not(:disabled)]:[background:color-mix(in_srgb,_var(--app-primary)_22%,_var(--app-surface))]"
                type="button"
                aria-label={previousLabel}
                onClick={() => scrollOneCard(-1)}
                disabled={items.length < 2}
              >
                <span aria-hidden="true">‹</span>
              </button>
              <button
                className="media-carousel__control media-carousel__control--compact [position:absolute] [z-index:1] [top:50%] [display:grid] [width:2.5rem] [height:2.5rem] [place-items:center] [border:1px_solid_rgba(255,_255,_255,_0.25)] [border-radius:5px] [background:color-mix(in_srgb,_var(--app-surface)_85%,_transparent)] [color:var(--app-text)] [cursor:pointer] [font-size:1.8rem] [line-height:1] [transform:translateY(-50%)] [&:disabled]:[cursor:default] [&:disabled]:[opacity:0.45] max-[600px]:[width:2rem] max-[600px]:[height:2rem] [position:static] [width:2rem] [height:2rem] [padding:0] [border-color:color-mix(in_srgb,_var(--app-primary)_32%,_transparent)] [background:color-mix(in_srgb,_var(--app-primary)_10%,_var(--app-surface))] [font-size:1.25rem] [transform:none] [transition:background-color_160ms_ease,_border-color_160ms_ease] [&:hover:not(:disabled)]:[border-color:color-mix(in_srgb,_var(--app-primary)_65%,_transparent)] [&:hover:not(:disabled)]:[background:color-mix(in_srgb,_var(--app-primary)_22%,_var(--app-surface))]"
                type="button"
                aria-label={nextLabel}
                onClick={() => scrollOneCard(1)}
                disabled={items.length < 2}
              >
                <span aria-hidden="true">›</span>
              </button>
            </div>
          )}
        </div>
      )}
      {showControls && !heading && (
        <button
          className="media-carousel__control media-carousel__control--previous [position:absolute] [z-index:1] [top:50%] [display:grid] [width:2.5rem] [height:2.5rem] [place-items:center] [border:1px_solid_rgba(255,_255,_255,_0.25)] [border-radius:5px] [background:color-mix(in_srgb,_var(--app-surface)_85%,_transparent)] [color:var(--app-text)] [cursor:pointer] [font-size:1.8rem] [line-height:1] [transform:translateY(-50%)] [&:disabled]:[cursor:default] [&:disabled]:[opacity:0.45] max-[600px]:[width:2rem] max-[600px]:[height:2rem] [left:0.5rem]"
          type="button"
          aria-label={previousLabel}
          onClick={() => scrollOneCard(-1)}
          disabled={items.length < 2}
        >
          <span aria-hidden="true">‹</span>
        </button>
      )}
      <div
        className="media-carousel__viewport [display:flex] [overflow:auto_hidden] [gap:0] [scrollbar-width:none] [overscroll-behavior-x:contain] [scroll-behavior:auto] [&::-webkit-scrollbar]:[display:none] [.media-carousel--static_&]:[padding:0.35rem_0.1rem_1.25rem] [.media-carousel--static_&]:[scroll-snap-type:x_mandatory] [.media-carousel--static_&]:[scrollbar-width:thin] [.media-carousel--static_&]:[scrollbar-color:color-mix(in_srgb,_var(--app-primary)_55%,_transparent)_transparent] [.media-carousel--static_&::-webkit-scrollbar]:[display:block] [.media-carousel--static_&::-webkit-scrollbar]:[height:0.35rem] [.media-carousel--static_&::-webkit-scrollbar-thumb]:[border-radius:999px] [.media-carousel--static_&::-webkit-scrollbar-thumb]:[background:color-mix(in_srgb,_var(--app-primary)_55%,_transparent)]"
        ref={viewportRef}
        onScroll={handleScroll}
        tabIndex={0}
      >
        {(showControls ? [0, 1, 2] : [0]).map((groupIndex) => (
          <div
            className="media-carousel__group [display:flex] [flex:0_0_auto] [gap:var(--carousel-gap)]"
            key={groupIndex}
            ref={groupIndex === 0 ? firstGroupRef : undefined}
            aria-hidden={showControls && groupIndex !== 1}
            inert={showControls && groupIndex !== 1}
          >
            {items.map((item, itemIndex) => (
              <div className="media-carousel__item [flex:0_0_clamp(135px,_14vw,_180px)] [min-width:0] [.media-carousel--wide_&]:[flex-basis:clamp(135px,_14vw,_180px)] max-[600px]:[flex-basis:40vw] max-[600px]:[max-width:165px] max-[600px]:[.media-carousel--wide_&]:[flex-basis:40vw] max-[600px]:[.media-carousel--wide_&]:[max-width:165px] [.media-carousel--static_&]:[scroll-snap-align:start]" key={itemIndex}>
                {item}
              </div>
            ))}
          </div>
        ))}
      </div>
      {showControls && !heading && (
        <button
          className="media-carousel__control media-carousel__control--next [position:absolute] [z-index:1] [top:50%] [display:grid] [width:2.5rem] [height:2.5rem] [place-items:center] [border:1px_solid_rgba(255,_255,_255,_0.25)] [border-radius:5px] [background:color-mix(in_srgb,_var(--app-surface)_85%,_transparent)] [color:var(--app-text)] [cursor:pointer] [font-size:1.8rem] [line-height:1] [transform:translateY(-50%)] [&:disabled]:[cursor:default] [&:disabled]:[opacity:0.45] max-[600px]:[width:2rem] max-[600px]:[height:2rem] [right:0.5rem]"
          type="button"
          aria-label={nextLabel}
          onClick={() => scrollOneCard(1)}
          disabled={items.length < 2}
        >
          <span aria-hidden="true">›</span>
        </button>
      )}
    </div>
  );
}

export default Carousel;
