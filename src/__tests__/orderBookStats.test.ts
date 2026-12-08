import { describe, it, expect } from "vitest";
import type { DistributionRecord } from "@/models/orderBook";
import {
  byCatalog,
  byCity,
  byDate,
  byRetailer,
  NO_CITY,
  tierOf,
  totals,
} from "@/lib/orderBookStats";

let nextId = 1;
const rec = (o: Partial<DistributionRecord>): DistributionRecord => ({
  id: nextId++,
  sent_on: "2026-02-04",
  ordered_on: null,
  slip_printed_at: null,
  catalog_id: 1,
  catalog_name: "Zurich Season 8",
  stock_group: null,
  retailer: "Jaina Foam",
  location: "Aaron",
  type: "folder",
  qty: 1,
  returned_qty: 0,
  status: "received",
  presence: "unknown",
  presence_checked_on: null,
  notes: null,
  created_by: null,
  created_at: "2026-02-04T00:00:00Z",
  ...o,
});

const records = [
  rec({ qty: 2, presence: "present" }),
  rec({ type: "box", qty: 1, presence: "missing" }),
  rec({ catalog_id: 2, catalog_name: "Vintex Box", type: "box", qty: 1, retailer: "Ply Planet", location: "Aalapura" }),
  rec({ catalog_id: 2, catalog_name: "Vintex Box", type: "box", qty: 1, retailer: "jaina foam", location: null, sent_on: "2025-12-02" }),
];

describe("orderBookStats", () => {
  it("totals folders, boxes and distinct retailers (case-insensitive)", () => {
    expect(totals(records)).toEqual({
      records: 4,
      folders: 2,
      boxes: 3,
      units: 5,
      retailers: 2,
      catalogs: 2,
      cities: 3,
    });
  });

  it("tiers match the spreadsheet bands", () => {
    expect([tierOf(51), tierOf(50), tierOf(10), tierOf(9)]).toEqual(["high", "mid", "mid", "low"]);
  });

  it("groups by catalog with share, presence and tier", () => {
    const [zurich, vintex] = byCatalog(records);
    expect(zurich).toMatchObject({
      key: "Zurich Season 8",
      folders: 2,
      boxes: 1,
      units: 3,
      share: 0.6,
      retailers: 1,
      present: 1,
      missing: 1,
      tier: "low",
    });
    expect(vintex).toMatchObject({ key: "Vintex Box", boxes: 2, retailers: 2 });
  });

  it("groups by retailer and keeps a known location", () => {
    const jaina = byRetailer(records).find((r) => r.key === "Jaina Foam")!;
    expect(jaina).toMatchObject({ units: 3, dispatches: 2, catalogs: 1, location: "Aaron" });
  });

  it("groups cities case-insensitively with an Unknown bucket", () => {
    const cities = byCity(records).map((c) => c.key);
    expect(cities).toEqual(["AARON", "AALAPURA", NO_CITY]);
  });

  it("orders dates oldest first", () => {
    expect(byDate(records)).toEqual([
      { date: "2025-12-02", folders: 0, boxes: 1 },
      { date: "2026-02-04", folders: 2, boxes: 2 },
    ]);
  });
});
