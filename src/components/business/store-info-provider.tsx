"use client";

import { createContext, useContext, type ReactNode } from "react";
import { DEFAULT_STORE_INFO, type StoreInfo } from "@/content/store-info";

const StoreInfoContext = createContext<StoreInfo>(DEFAULT_STORE_INFO);

/** Gives client components the phone, address and hours from Admin → Settings. */
export function StoreInfoProvider({ info, children }: { info: StoreInfo; children: ReactNode }) {
  return <StoreInfoContext value={info}>{children}</StoreInfoContext>;
}

export const useStoreInfo = () => useContext(StoreInfoContext);
