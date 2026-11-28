import type { DistributionRecord } from "@/models/orderBook";

// Aggregations behind the order book's analysis tabs. All counts are units
// sent (qty), as in the original spreadsheet — returns don't reduce them.

export type Tier = "high" | "mid" | "low";

/** Volume tiers from the spreadsheet: >50 high, 10–50 mid, <10 low. */
export const tierOf = (units: number): Tier =>
  units > 50 ? "high" : units >= 10 ? "mid" : "low";

export const TIER_LABELS: Record<Tier, string> = {
  high: "High (>50)",
  mid: "Mid (10–50)",
  low: "Low (<10)",
};

export interface Totals {
  records: number;
  folders: number;
  boxes: number;
  units: number;
  retailers: number;
  catalogs: number;
  cities: number;
}

export const totals = (records: DistributionRecord[]): Totals => {
  let folders = 0;
  let boxes = 0;
  for (const r of records) {
    if (r.type === "folder") folders += r.qty;
    else boxes += r.qty;
  }
  return {
    records: records.length,
    folders,
    boxes,
    units: folders + boxes,
    retailers: new Set(records.map((r) => r.retailer.toUpperCase())).size,
    catalogs: new Set(records.map((r) => r.catalog_id)).size,
    cities: new Set(records.map((r) => cityOf(r))).size,
  };
};

/** Records without a location group under one bucket rather than vanishing. */
export const NO_CITY = "Unknown";
export const cityOf = (r: DistributionRecord) => r.location?.trim().toUpperCase() || NO_CITY;

interface Bucket {
  key: string;
  folders: number;
  boxes: number;
  units: number;
  share: number;
}

/** Group records by a key, sum folders/boxes, sort by units (desc). */
const groupBy = <T extends Bucket>(
  records: DistributionRecord[],
  keyOf: (r: DistributionRecord) => string,
  extra: (rs: DistributionRecord[]) => Omit<T, keyof Bucket>,
): T[] => {
  const groups = new Map<string, DistributionRecord[]>();
  for (const r of records) {
    const k = keyOf(r);
    const list = groups.get(k);
    if (list) list.push(r);
    else groups.set(k, [r]);
  }
  const total = records.reduce((s, r) => s + r.qty, 0);
  return [...groups.entries()]
    .map(([key, rs]) => {
      const t = totals(rs);
      return {
        key,
        folders: t.folders,
        boxes: t.boxes,
        units: t.units,
        share: total ? t.units / total : 0,
        ...extra(rs),
      } as T;
    })
    .sort((a, b) => b.units - a.units || a.key.localeCompare(b.key));
};

export interface CatalogRow extends Bucket {
  catalogId: number;
  retailers: number;
  present: number;
  missing: number;
  tier: Tier;
}

export const byCatalog = (records: DistributionRecord[]): CatalogRow[] =>
  groupBy<CatalogRow>(
    records,
    (r) => r.catalog_name,
    (rs) => {
      const units = rs.reduce((s, r) => s + r.qty, 0);
      return {
        catalogId: rs[0].catalog_id,
        retailers: new Set(rs.map((r) => r.retailer.toUpperCase())).size,
        present: rs.filter((r) => r.presence === "present").length,
        missing: rs.filter((r) => r.presence === "missing").length,
        tier: tierOf(units),
      };
    },
  );

export interface RetailerRow extends Bucket {
  catalogs: number;
  dispatches: number;
  location: string | null;
}

export const byRetailer = (records: DistributionRecord[]): RetailerRow[] =>
  groupBy<RetailerRow>(
    records,
    (r) => r.retailer,
    (rs) => ({
      catalogs: new Set(rs.map((r) => r.catalog_id)).size,
      dispatches: rs.length,
      location: rs.find((r) => r.location)?.location ?? null,
    }),
  );

export interface CityRow extends Bucket {
  retailers: number;
  catalogs: number;
}

export const byCity = (records: DistributionRecord[]): CityRow[] =>
  groupBy<CityRow>(records, cityOf, (rs) => ({
    retailers: new Set(rs.map((r) => r.retailer.toUpperCase())).size,
    catalogs: new Set(rs.map((r) => r.catalog_id)).size,
  }));

export interface DateRow {
  date: string;
  folders: number;
  boxes: number;
}

/** Folders and boxes sent per date, oldest first. */
export const byDate = (records: DistributionRecord[]): DateRow[] => {
  const map = new Map<string, DateRow>();
  for (const r of records) {
    const row = map.get(r.sent_on) ?? { date: r.sent_on, folders: 0, boxes: 0 };
    if (r.type === "folder") row.folders += r.qty;
    else row.boxes += r.qty;
    map.set(r.sent_on, row);
  }
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
};
