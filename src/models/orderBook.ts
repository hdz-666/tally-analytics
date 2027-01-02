export type CatalogType = "folder" | "box";
/** Statuses once a catalog has gone out. */
export type SentStatus = "sent" | "received" | "returned";
/** "queued" = ordered but not dispatched yet (in the Dispatch Queue). */
export type RecordStatus = "queued" | SentStatus;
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

interface RecordBase {
  id: number;
  /** When the order was taken (set for queued orders). */
  ordered_on: string | null;
  /** Last time this order's dispatch slip was printed. */
  slip_printed_at: string | null;
  catalog_id: number;
  catalog_name: string;
  stock_group: string | null;
  retailer: string;
  location: string | null;
  type: CatalogType;
  qty: number;
  returned_qty: number;
  presence: Presence;
  presence_checked_on: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
}

/** A catalog that has been sent (the Distribution Log). */
export interface DistributionRecord extends RecordBase {
  sent_on: string;
  status: SentStatus;
}

/** An order waiting to be dispatched. */
export interface QueuedOrder extends RecordBase {
  sent_on: null;
  status: "queued";
}

/** Anything the records API returns. */
export type OrderBookRecord = DistributionRecord | QueuedOrder;

export const isQueued = (r: OrderBookRecord): r is QueuedOrder => r.status === "queued";

export type RecordInput = Omit<
  RecordBase,
  "id" | "catalog_name" | "stock_group" | "created_by" | "created_at" | "slip_printed_at"
> & { sent_on: string | null; status: RecordStatus };

export interface DispatchResult {
  dispatched: number;
  /** Selected records that had already been dispatched. */
  skipped: number;
  warnings: string[];
}

export interface RecordSaveResult {
  record: DistributionRecord;
  /** e.g. stock went negative — the save still happened. */
  warnings: string[];
}

export interface RecordsSaveResult {
  created: number;
  warnings: string[];
}

export interface Client {
  name: string;
  /** City from Area Sales geocoding, used to pre-fill a record. */
  location: string | null;
}
