import {
  useContext,
  useCallback,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "../../navigation";
import { AdultAccessContext } from "./AdultAccessContext";

const ACCESS_KEY = "aetheria-adult-confirmed";

interface AdultAccessState {
  confirmed: boolean;
  storageError: boolean;
}

const serverSnapshot: AdultAccessState = {
  confirmed: false,
  storageError: false,
};
let clientSnapshot = serverSnapshot;
let clientSnapshotInitialized = false;
const listeners = new Set<() => void>();

function getClientSnapshot() {
  if (!clientSnapshotInitialized) {
    clientSnapshotInitialized = true;
    try {
      clientSnapshot = {
        ...clientSnapshot,
        confirmed: window.sessionStorage.getItem(ACCESS_KEY) === "true",
      };
    } catch {
      clientSnapshot = { ...clientSnapshot, storageError: true };
    }
  }
  return clientSnapshot;
}

function subscribeToAdultAccess(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function confirmAdultAccess() {
  let storageError = clientSnapshot.storageError;
  try {
    window.sessionStorage.setItem(ACCESS_KEY, "true");
  } catch {
    storageError = true;
  }
  clientSnapshot = { confirmed: true, storageError };
  listeners.forEach((listener) => listener());
}

export function AdultAccessProvider({ children }: { children: ReactNode }) {
  const state = useSyncExternalStore(
    subscribeToAdultAccess,
    getClientSnapshot,
    () => serverSnapshot,
  );
  const confirm = useCallback(() => confirmAdultAccess(), []);

  return (
    <AdultAccessContext.Provider value={{ ...state, confirm }}>
      {children}
    </AdultAccessContext.Provider>
  );
}

export function AdultGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const access = useContext(AdultAccessContext);
  if (!access) {
    throw new Error("AdultGate must be rendered inside AdultAccessProvider");
  }

  if (access.confirmed) {
    return (
      <>
        {access.storageError && (
          <p className="adult-gate__notice [color:var(--app-muted)] [font-size:0.88rem]" role="status">
            {t("adultSessionWarning")}
          </p>
        )}
        {children}
      </>
    );
  }

  return (
    <main className="page-shell adult-gate [width:min(100%_-_2rem,_1440px)] [margin:0_auto] [padding:1.5rem_0_3rem] [color:var(--app-text)] [&_h1]:[margin:0_0_1.25rem] [&_h1]:[font-size:clamp(1.45rem,_2.5vw,_2rem)] [&_h1]:[font-weight:850] [&_h1]:[letter-spacing:-0.035em] [&_h2]:[margin:0.9rem_0_0.55rem] [&_h2]:[font-size:1.1rem] [&_h2]:[font-weight:750] [&_section]:[margin-top:0.85rem] [&_section]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_section]:[border-radius:5px] [&_section]:[padding:0.85rem] [&_section]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_dl]:[margin-top:0.85rem] [&_dl]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_20%,_transparent)] [&_dl]:[border-radius:5px] [&_dl]:[padding:0.85rem] [&_dl]:[background:color-mix(in_srgb,_var(--app-surface)_82%,_transparent)] [&_>_a]:[display:inline-flex] [&_>_a]:[margin-bottom:1rem] [&_>_a]:[border-radius:0.65rem] [&_>_a]:[padding:0.5rem_0.75rem] [&_>_a]:[text-decoration:none] [&_>_a]:[transition:background-color_160ms_ease] [&_>_a:hover]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_a:focus-visible]:[background:color-mix(in_srgb,_var(--app-primary)_12%,_var(--app-surface))] [&_>_img]:[max-width:min(100%,_28rem)] [&_>_img]:[border-radius:1rem] [&_>_img]:[box-shadow:0_1rem_2.5rem_rgba(0,_0,_0,_0.2)] [&_dl]:[display:grid] [&_dl]:[grid-template-columns:repeat(auto-fit,_minmax(9rem,_1fr))] [&_dl]:[gap:1rem] [&_dt]:[color:var(--app-muted)] [&_dt]:[font-size:0.85rem] [&_dd]:[margin:0.25rem_0_0] [&_dd]:[font-weight:700] [display:grid] [min-height:min(70vh,_42rem)] [place-items:center]">
      <section className="adult-gate__panel [width:min(100%,_38rem)] [border:1px_solid_color-mix(in_srgb,_var(--app-secondary)_45%,_transparent)] [border-radius:5px] [padding:clamp(1.25rem,_4vw,_2.5rem)] [background:var(--app-surface)] [text-align:center] [&_h1]:[margin:0.5rem_0] [&_h1]:[font-size:clamp(1.4rem,_4vw,_2rem)]" aria-labelledby="adult-gate-title">
        <p className="adult-gate__label [display:inline-grid] [width:3rem] [height:3rem] [place-items:center] [margin:0_auto] [border-radius:5px] [background:var(--app-secondary)] [color:white] [font-weight:800]">18+</p>
        <h1 id="adult-gate-title">{t("adultGateTitle")}</h1>
        <p>{t("adultGateDescription")}</p>
        <p className="adult-gate__disclaimer [color:var(--app-muted)] [font-size:0.88rem]">{t("adultGateDisclaimer")}</p>
        <div className="adult-gate__actions [display:flex] [flex-wrap:wrap] [justify-content:center] [gap:0.7rem] [margin-top:1.25rem] [&_button]:[display:inline-flex] [&_button]:[align-items:center] [&_button]:[min-height:2.5rem] [&_button]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_30%,_transparent)] [&_button]:[border-radius:5px] [&_button]:[padding:0.55rem_0.9rem] [&_button]:[background:var(--app-surface)] [&_button]:[color:var(--app-text)] [&_button]:[cursor:pointer] [&_button]:[text-decoration:none] [&_a]:[display:inline-flex] [&_a]:[align-items:center] [&_a]:[min-height:2.5rem] [&_a]:[border:1px_solid_color-mix(in_srgb,_var(--app-muted)_30%,_transparent)] [&_a]:[border-radius:5px] [&_a]:[padding:0.55rem_0.9rem] [&_a]:[background:var(--app-surface)] [&_a]:[color:var(--app-text)] [&_a]:[cursor:pointer] [&_a]:[text-decoration:none]">
          <button type="button" onClick={access.confirm}>
            {t("adultConfirm")}
          </button>
          <Link to="/">{t("adultLeave")}</Link>
        </div>
      </section>
    </main>
  );
}

export function AdultRouteGuard({ children }: { children: ReactNode }) {
  const [searchParams] = useSearchParams();
  return searchParams.get("type") === "adult" ? (
    <AdultGate>{children}</AdultGate>
  ) : (
    children
  );
}
