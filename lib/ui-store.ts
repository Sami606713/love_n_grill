"use client";

import { useSyncExternalStore } from "react";
import { create } from "zustand";
import type { MenuItem } from "@/lib/types";

/** What the item sheet produces when the customer taps "Add". */
export type ChosenLine = {
  itemId: number;
  variantId: number | null;
  modifierIds: number[];
  quantity: number;
  note: string;
};

/**
 * Optional override for "Add": the table QR app sends items to the shared
 * table cart instead of the website cart. Returns an error message or nothing.
 */
export type AddHandler = (line: ChosenLine) => Promise<string | void>;

type UIState = {
  activeItem: MenuItem | null;
  addHandler: AddHandler | null;
  openItem: (item: MenuItem) => void;
  closeItem: () => void;
  setAddHandler: (fn: AddHandler | null) => void;
};

export const useUI = create<UIState>()((set) => ({
  activeItem: null,
  addHandler: null,
  openItem: (item) => set({ activeItem: item }),
  closeItem: () => set({ activeItem: null }),
  setAddHandler: (fn) => set({ addHandler: fn }),
}));

const noop = () => () => {};

/** true only after hydration, so localStorage-based UI (cart count) doesn't mismatch the server HTML. */
export function useHydrated() {
  return useSyncExternalStore(noop, () => true, () => false);
}
