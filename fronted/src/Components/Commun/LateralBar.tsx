import { useTranslation } from "react-i18next";
import { assetUrl } from "../../assets";
import { Link, NavLink, useSearchParams } from "../../navigation";

const sections = [
  { to: "/animes", label: "anime", icon: "anime" },
  { to: "/manga", label: "manga", icon: "manga" },
  { to: "/manhwa", label: "manhwa", icon: "manhwa" },
  { to: "/manhua", label: "manhua", icon: "manhua" },
  { to: "/comics", label: "comics", icon: "comics" },
  { to: "/webtoons", label: "webtoons", icon: "webtoons" },
  { to: "/novelas", label: "lightNovels", icon: "novels" },
  { to: "/adulto", label: "adultCategory", icon: "adult" },
] as const;

const iconColors: Record<(typeof sections)[number]["icon"], string> = {
  anime: "[--nav-icon-color:#ec4899]",
  manga: "[--nav-icon-color:#8b5cf6]",
  manhwa: "[--nav-icon-color:#0ea5e9]",
  manhua: "[--nav-icon-color:#f59e0b]",
  comics: "[--nav-icon-color:#f43f5e]",
  webtoons: "[--nav-icon-color:#10b981]",
  novels: "[--nav-icon-color:#a855f7]",
  adult: "[--nav-icon-color:#e11d48]",
};

const iconPaths: Record<(typeof sections)[number]["icon"], string[]> = {
  anime: ["M5 4h14v16H5z", "m10 8 5 4-5 4z"],
  manga: [
    "M4 4h6a4 4 0 0 1 4 4v13a4 4 0 0 0-4-4H4z",
    "M20 4h-2a4 4 0 0 0-4 4v13a4 4 0 0 1 4-4h2z",
  ],
  manhwa: ["M5 4h14v16H5z", "M8 8h8", "M8 12h8", "M8 16h5"],
  manhua: ["M4 5h12v15H4z", "M8 2h12v15", "M7 9h6", "M7 13h6"],
  comics: [
    "M4 4h16v12H9l-5 4z",
    "M8 9h8",
    "M8 12h5",
  ],
  webtoons: ["M7 3h10v18H7z", "M10 6h4", "M10 17h4"],
  novels: ["M5 3h14v18H5z", "M8 7h8", "M8 11h8", "M8 15h6"],
  adult: ["M4 4h16v16H4z", "M8 9h8", "M12 9v7", "M9 16h6"],
};

function LateralBar({
  open,
  mobile = false,
  onNavigate,
}: {
  open: boolean;
  mobile?: boolean;
  onNavigate?: () => void;
}) {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const selectedCategory = searchParams.get("type");

  return (
    <div
      className={`flex flex-col overflow-y-auto border-r border-white/10 bg-[var(--app-surface)] text-[var(--app-text)] ${
        mobile
          ? "max-h-[min(70dvh,34rem)] rounded-b-2xl border-x-0 border-b p-3 shadow-2xl"
          : `h-full ${open ? "p-4" : "px-2 py-4"}`
      }`}
    >
      {!mobile && (
        <Link
          className="app-brand mb-6 text-xl font-black tracking-tight text-[var(--app-primary)] [display:flex] [align-items:center] [gap:0.65rem] [color:var(--app-text)] [font-size:1.45rem] [letter-spacing:-0.06em] [text-decoration:none]"
          to="/animes"
        >
          <img
            className="app-brand__mark [width:2.7rem] [height:2.2rem] [flex:0_0_auto] [object-fit:contain]"
            src={assetUrl("/otakuverse-mark.webp")}
            alt=""
            aria-hidden="true"
            width={88}
            height={68}
          />
          <span className={open ? "" : "sr-only"}>OtakuVerse</span>
        </Link>
      )}

      <nav className={mobile ? "overflow-y-auto" : ""}>
        <ul
          className={
            mobile
              ? "grid grid-cols-2 gap-2 min-[600px]:grid-cols-3"
              : `flex gap-1 ${open ? "flex-col" : "flex-col items-center"}`
          }
        >
          {sections.map((section) => (
            <li key={section.to}>
              <NavLink
                to={section.to}
                end={section.to === "/adulto"}
                title={!open ? t(section.label) : undefined}
                aria-label={t(section.label)}
                className={({ isActive }) => {
                  const categoryActive =
                    selectedCategory !== null &&
                    (section.to === "/adulto"
                      ? selectedCategory === "adult"
                      : section.to.slice(1) === selectedCategory);
                  const active = isActive || categoryActive;
                  const layoutClass = mobile
                    ? "w-full justify-start"
                    : open
                      ? "justify-start"
                      : "w-10 justify-center px-0";
                  return `nav-link flex min-h-10 items-center gap-3 rounded-xl px-3 py-2 transition-colors duration-200 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[var(--app-primary)] ${layoutClass} ${active ? "active bg-white/10 font-semibold text-[var(--app-primary)] [.app-layout_aside_.nav-link&]:[border-color:color-mix(in_srgb,_var(--app-primary)_22%,_transparent)] [.app-layout_aside_.nav-link&]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_transparent)] [.app-layout_aside_.nav-link&]:[color:var(--app-primary)]" : "text-[var(--app-text)]"}`;
                }}
                onClick={mobile ? onNavigate : undefined}
              >
                <span
                  className={`grid h-5 w-5 shrink-0 place-items-center text-[var(--nav-icon-color)] ${iconColors[section.icon]}`}
                  aria-hidden="true"
                >
                  <svg
                    className="h-full w-full"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    {iconPaths[section.icon].map((path) => (
                      <path key={path} d={path} />
                    ))}
                  </svg>
                </span>
                <span className={open || mobile ? "" : "sr-only"}>
                  {t(section.label)}
                </span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

export default LateralBar;
