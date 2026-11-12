import type { DB, Family, Letter } from "@/lib/store";

/** Mutate the current family (on a fresh copy of the DB), then persist and re-render. */
export type Act = (fn: (f: Family, d: DB, ensureLetter: (id: string) => Letter) => void) => void;

export type Tab = "compose" | "family" | "santa" | "gifts";
export type Nav = (tab: Tab, readId?: string | null) => void;
