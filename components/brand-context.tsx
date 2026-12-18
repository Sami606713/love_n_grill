"use client";

import { createContext, useContext } from "react";
import { BRANDS, type Brand, type BrandId } from "@/lib/brand";

const BrandContext = createContext<Brand>(BRANDS.grill);

export function BrandProvider({ id, children }: { id: BrandId; children: React.ReactNode }) {
  return <BrandContext.Provider value={BRANDS[id]}>{children}</BrandContext.Provider>;
}

export const useBrand = () => useContext(BrandContext);
