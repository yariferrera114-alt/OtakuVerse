"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import i18n, { getDetectedBrowserLanguage } from "../../i18n";
import { QueryProvider } from "../../query/QueryProvider";
import { AdultAccessProvider } from "./AdultAccess";
import SiteFooter from "./SiteFooter";

const LateralBar = dynamic(() => import("./LateralBar"), { ssr: false });
const SearchBar = dynamic(() => import("./SearchBar"), { ssr: false });

export function AppShell({ children }: { children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const language = getDetectedBrowserLanguage();
    if (language) {
      void i18n.changeLanguage(language);
    }
  }, []);

  return (
    <QueryProvider>
      <AdultAccessProvider>
        <div
        className="app-layout flex min-h-screen max-[760px]:flex-col max-[760px]:[width:100%] max-[760px]:[min-width:0] max-[760px]:[overflow-x:clip] max-[760px]:[&_>_aside]:[width:100%] max-[760px]:[&_>_aside]:[max-width:100vw] max-[760px]:[&_>_aside]:[min-width:0] max-[760px]:[&_>_aside_>_div]:[width:100%] max-[760px]:[&_>_aside_>_div]:[min-width:0] [min-height:100vh] [background:transparent] [color:var(--app-text)] [&_aside]:[background:var(--app-surface)] [&_aside]:[color:var(--app-text)] [&_header]:[background:transparent] [&_header]:[color:var(--app-text)] [&_button]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_35%,_transparent)] [&_button]:[border-radius:0.5rem] [&_button]:[background:var(--app-surface)] [&_button]:[color:var(--app-text)] [&_button]:[padding:0.45rem_0.7rem] [&_select]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_35%,_transparent)] [&_select]:[border-radius:0.7rem] [&_select]:[background:var(--app-background)] [&_select]:[color:var(--app-text)] [&_select]:[padding:0.65rem_0.8rem] [&_a]:[color:var(--app-primary)] [&_aside_>_div]:[border-color:color-mix(in_srgb,_var(--app-muted)_18%,_transparent)] [&_aside_>_div]:[background:color-mix(in_srgb,_var(--app-surface)_92%,_transparent)] [&_aside_>_div]:[box-shadow:1rem_0_3rem_rgba(0,_0,_0,_0.12)] [&_aside_>_div]:[backdrop-filter:blur(20px)] [&_aside_nav_ul]:[gap:0.35rem] [&_header]:[border-color:color-mix(in_srgb,_var(--app-muted)_15%,_transparent)] [&_header]:[box-shadow:none] [&_header]:[backdrop-filter:none] [&_select]:[border-color:color-mix(in_srgb,_var(--app-muted)_24%,_transparent)] max-[760px]:[&_aside_>_div]:[gap:0.6rem] max-[760px]:[&_aside_>_div]:[box-shadow:0_0.5rem_1.5rem_rgba(0,_0,_0,_0.12)]"
        data-sidebar-open={sidebarOpen}
      >
        <aside
          className={`fixed inset-y-0 left-0 z-30 overflow-hidden transition-[width,height] duration-300 max-[760px]:hidden ${
            sidebarOpen
              ? "w-56"
              : "w-16"
          }`}
        >
          <LateralBar open={sidebarOpen} />
        </aside>
        <div
          className={`app-content min-h-screen min-w-0 flex flex-1 flex-col transition-[margin] duration-300 max-[760px]:ml-0 ${
            sidebarOpen ? "ml-56" : "ml-16"
          }`}
        >
          <header className="sticky top-0 z-20">
            <SearchBar
              sidebarOpen={sidebarOpen}
              onToggleSidebar={() => setSidebarOpen((open) => !open)}
              mobileMenuOpen={mobileMenuOpen}
              onToggleMobileMenu={() =>
                setMobileMenuOpen((open) => !open)
              }
            />
            <div
              id="mobile-navigation"
              className={`hidden max-[760px]:overflow-hidden ${
                mobileMenuOpen ? "max-[760px]:block" : ""
              }`}
            >
              <LateralBar
                open
                mobile
                onNavigate={() => setMobileMenuOpen(false)}
              />
            </div>
          </header>
          {children}
          <SiteFooter />
        </div>
        </div>
      </AdultAccessProvider>
    </QueryProvider>
  );
}
