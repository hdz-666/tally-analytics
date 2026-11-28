export type CatalogType = "folder" | "box";
export type RecordStatus = "sent" | "received" | "returned";
/** Whether the catalog is still at the retailer's shop, as last checked. */
export type Presence = "present" | "missing" | "unknown";

export interface Catalog {
  id: number;
  name: string;
  /** Tally stock group (brand); null until an admin assigns one. */
  stock_group: string | null;
  /** Copies on hand; null = not tracked. Can go negative. */
  folder_stock: number | null;
  box_stock: number | null;
  version_from: number | null;
  version_to: number | null;
}

export type CatalogInput = Omit<Catalog, "id">;

export interface DistributionRecord {
  id: number;
  sent_on: string;
  catalog_id: number;
  catalog_name: string;
  stock_group: string | null;
  retailer: string;
  location: string | null;
  type: CatalogType;
  qty: number;
  returned_qty: number;
  status: RecordStatus;
  presence: Presence;
  presence_checked_on: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
}

export type RecordInput = Omit<
  DistributionRecord,
  "id" | "catalog_name" | "stock_group" | "created_by" | "created_at"
>;

export interface RecordSaveResult {
  record: DistributionRecord;
  /** e.g. stock went negative — the save still happened. */
  warnings: string[];
}

export interface Client {
  name: string;
  /** City from Area Sales geocoding, used to pre-fill a record. */
  location: string | null;
}
