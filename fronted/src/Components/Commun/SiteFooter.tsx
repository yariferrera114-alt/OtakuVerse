"use client";

import { useTranslation } from "react-i18next";
import { assetUrl } from "../../assets";
import { Link } from "../../navigation";

const sections = [
  { to: "/animes", label: "anime" },
  { to: "/manga", label: "manga" },
  { to: "/manhwa", label: "manhwa" },
  { to: "/manhua", label: "manhua" },
  { to: "/comics", label: "comics" },
  { to: "/webtoons", label: "webtoons" },
  { to: "/novelas", label: "lightNovels" },
  { to: "/adulto", label: "adultCategory" },
] as const;

function SiteFooter() {
  const { t } = useTranslation();

  return (
    <footer className="mt-auto border-t border-white/10 bg-[color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] text-[var(--app-text)]">
      <div className="mx-auto grid w-[min(100%_-_3rem,_1440px)] grid-cols-[minmax(0,_1fr)_auto] items-start gap-8 py-8 max-[760px]:w-[min(100%_-_1.5rem,_1440px)] max-[760px]:grid-cols-1 max-[760px]:gap-6 max-[760px]:py-6">
        <div className="flex items-center gap-3">
          <img
            className="h-11 w-11 shrink-0 object-contain"
            src={assetUrl("/otakuverse-mark.webp")}
            alt=""
            aria-hidden="true"
            width={88}
            height={68}
          />
          <div className="min-w-0">
            <Link
              className="text-lg font-black tracking-tight text-[var(--app-text)] no-underline"
              to="/animes"
            >
              OtakuVerse
            </Link>
            <p className="mt-1 text-sm text-[var(--app-muted)]">
              {t("footerTagline")}
            </p>
          </div>
        </div>

        <nav aria-label={t("footerNavigation")}>
          <h2 className="mb-3 text-sm font-bold">{t("footerExplore")}</h2>
          <ul className="flex max-w-2xl flex-wrap gap-x-4 gap-y-2 p-0 text-sm max-[760px]:gap-x-5">
            {sections.map((section) => (
              <li key={section.to} className="list-none">
                <Link
                  className="text-[var(--app-muted)] no-underline transition-colors hover:text-[var(--app-primary)] focus-visible:text-[var(--app-primary)]"
                  to={section.to}
                >
                  {t(section.label)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <p className="col-span-full m-0 border-t border-white/10 pt-4 text-xs text-[var(--app-muted)]">
          {t("footerCopyright", { year: new Date().getFullYear() })}
        </p>
      </div>
    </footer>
  );
}

export default SiteFooter;
