import type { Firm } from "@/lib/firm";
import type { DataSource } from "./types";
import { localSource } from "./local";
import { openbotSource } from "./openbot";

export * from "./types";

/**
 * The data source for a firm. OpenBot calls go through the cockpit's own server route
 * (/api/openbot/[firmId]) so the firm's API key never reaches the browser.
 */
export function sourceFor(firm: Firm): DataSource {
  if (firm.dataSource === "openbot" && firm.openbotOrgId) {
    return openbotSource({ baseUrl: `/api/openbot/${encodeURIComponent(firm.id)}`, orgId: firm.openbotOrgId, personId: firm.openbotPersonId || "me", token: "proxied" });
  }
  return localSource();
}
