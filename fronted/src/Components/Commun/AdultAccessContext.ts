import { createContext, useContext } from "react";

interface AdultAccessContextValue {
  confirmed: boolean;
  confirm: () => void;
  storageError: boolean;
}

export const AdultAccessContext =
  createContext<AdultAccessContextValue | null>(null);

export function useAdultAccess() {
  const access = useContext(AdultAccessContext);
  if (!access) {
    throw new Error("Adult access must be used inside AdultAccessProvider");
  }
  return access.confirmed;
}
