import { bookkeeping } from "./bookkeeping";
import { property } from "./property";
import { blank } from "./blank";
import type { Pack } from "./types";
export * from "./types";

export const PACKS: Record<string, Pack> = { bookkeeping, property, blank };
export const packFor = (id: string | null | undefined): Pack => PACKS[id ?? ""] ?? bookkeeping;
