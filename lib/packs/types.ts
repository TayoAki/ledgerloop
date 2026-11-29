import type { Workflow } from "@/data/workflows";

export interface Category { id: number; name: string }
export interface FieldDef { key: string; label: string; type: "text" | "number" | "date" | "email" }
export interface RecordType { id: string; name: string; plural: string; stages: string[]; fields: FieldDef[] }
export interface GenericRecord { id: string; typeId: string; name: string; stage: string; fields: Record<string, string>; createdAt: string }

/** Everything that shapes a firm's app: its categories, what it works on, and its workflows. */
export interface Defs { pack: string; product: string; categories: Category[]; recordTypes: RecordType[]; workflows: Workflow[] }

export interface Pack {
  id: string;
  name: string;
  blurb: string;
  defs: () => Defs;
  sampleRecords?: () => GenericRecord[];
}
