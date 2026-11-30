import { bookkeeping } from "./bookkeeping";
import { property } from "./property";
import { blank } from "./blank";
import { IMPORTED } from "./imported";
import type { ImportedPack, Pack } from "./types";
export * from "./types";

/** A pack from a zip: its JSON copied fresh for each firm, so one firm's edits never touch another's. */
const fromImport = (p: ImportedPack): Pack => ({
  id: p.id, name: p.name, blurb: p.blurb, keywords: p.keywords, imported: true,
  defs: () => JSON.parse(JSON.stringify(p.defs)),
  sampleRecords: p.samples?.length ? () => JSON.parse(JSON.stringify(p.samples)) : undefined,
});

// Order is the order on sign-up: the built-in templates, the imported ones, then a blank start.
export const PACKS: Record<string, Pack> = {
  bookkeeping, property,
  ...Object.fromEntries((IMPORTED as unknown as ImportedPack[]).filter((p) => !["bookkeeping", "property", "blank"].includes(p.id)).map((p) => [p.id, fromImport(p)])),
  blank,
};
export const packFor = (id: string | null | undefined): Pack => PACKS[id ?? ""] ?? bookkeeping;
