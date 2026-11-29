// A blank start: one category and one kind of record, ready for the firm's own workflows.
import type { Pack } from "./types";

export const blank: Pack = {
  id: "blank",
  name: "Start from scratch",
  blurb: "One category and a simple record type. Define your own workflows and the app builds the pages for them.",
  defs: () => ({
    pack: "blank",
    product: "Workflow assistant",
    categories: [{ id: 1, name: "Work" }],
    recordTypes: [{ id: "item", name: "Item", plural: "Items", stages: ["New", "In progress", "Waiting", "Done"], fields: [{ key: "owner", label: "Owner", type: "text" }] }],
    workflows: [],
  }),
};
