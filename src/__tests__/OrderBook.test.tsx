import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { DistributionRecord } from "@/models/orderBook";

const { auth, records, clients, mutation } = vi.hoisted(() => ({
  auth: { role: "executive" as string },
  records: { current: [] as DistributionRecord[] },
  clients: { current: [{ name: "Jaina Foam", location: "Aaron" }] },
  mutation: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock("@/context/AuthContext", () => ({ useAuth: () => auth }));
// jsdom has no canvas; chart options are covered in charts.test.tsx.
vi.mock("echarts-for-react", () => ({ default: () => null }));
vi.mock("@/viewmodels/useStock", () => ({
  useAltUnits: () => ({ data: [] }), useStockGroups: () => ({ data: [] }) }));
vi.mock("@/viewmodels/useOrderBook", () => ({
  useRecords: () => ({ data: records.current, isLoading: false }),
  useCatalogs: () => ({ data: [] }),
  useClients: () => ({ data: clients.current, isSuccess: true }),
  useCreateCatalog: mutation,
  useUpdateCatalog: mutation,
  useDeleteCatalog: mutation,
  useCreateRecords: mutation,
  useUpdateRecord: mutation,
  useSetPresence: mutation,
  useDeleteRecord: mutation,
}));

import OrderBook from "@/views/pages/OrderBook";

// jsdom has no matchMedia; antd's responsive Table needs it.
window.matchMedia ??= ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => {},
  removeListener: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => false,
})) as typeof window.matchMedia;

let nextId = 1;
const record = (o: Partial<DistributionRecord> = {}): DistributionRecord => ({
  id: nextId++,
  sent_on: "2026-02-04",
  ordered_on: null,
  slip_printed_at: null,
  catalog_id: 1,
  catalog_name: "ZURICH SEASON 8",
  stock_group: null,
  retailer: "Jaina Foam",
  location: "Aaron",
  type: "folder",
  qty: 1,
  returned_qty: 0,
  status: "received",
  presence: "present",
  presence_checked_on: "2026-11-01",
  notes: null,
  created_by: null,
  created_at: "2026-02-04T00:00:00Z",
  ...o,
});

const kpi = (title: string) =>
  screen.getByText(title).closest(".ant-statistic")!.querySelector(".ant-statistic-content")!
    .textContent;

describe("OrderBook", () => {
  beforeEach(() => {
    records.current = [];
  });

  it.each([
    ["admin", true, true],
    ["accountant", true, false],
    ["executive", false, false],
    ["company_exec", false, false],
  ])("%s toolbar: modify catalog %s, add catalog %s", (role, modify, add) => {
    auth.role = role;
    render(<OrderBook />);
    expect(screen.getByRole("button", { name: /Add Record/ })).toBeInTheDocument();
    expect(!!screen.queryByRole("button", { name: "Modify Catalog" })).toBe(modify);
    expect(!!screen.queryByRole("button", { name: "Add Catalog" })).toBe(add);
  });

  it("shows the log with the sheet's columns and KPIs", () => {
    auth.role = "executive";
    records.current = [
      record({ qty: 2 }),
      record({ catalog_name: "VINTEX BOX", catalog_id: 2, type: "box", retailer: "New Shop" }),
    ];
    render(<OrderBook />);
    const row = screen.getByText("ZURICH SEASON 8", { selector: ".ant-tag" }).closest("tr")!;
    expect(within(row).getByText("04 Feb 2026")).toBeInTheDocument();
    expect(within(row).getByText("Aaron")).toBeInTheDocument();
    expect(within(row).getByText("Received")).toBeInTheDocument();
    expect(within(row).getByText("Present")).toBeInTheDocument();
    expect(kpi("Matching Records")).toBe("2");
    expect(kpi("Folders Sent")).toBe("2");
    expect(kpi("Boxes Sent")).toBe("1");
    expect(kpi("Unique Retailers")).toBe("2");
    // retailer typed as free text
    expect(screen.getAllByText("Not in Tally")).toHaveLength(1);
  });

  it("filters by catalog chip and updates the KPIs", () => {
    auth.role = "executive";
    records.current = [
      record(),
      record({ catalog_name: "VINTEX BOX", catalog_id: 2, type: "box" }),
    ];
    render(<OrderBook />);
    const chip = screen
      .getAllByText(/VINTEX BOX/)
      .map((el) => el.closest("[class*='checkable']"))
      .find(Boolean)!;
    fireEvent.click(chip);
    expect(kpi("Matching Records")).toBe("1");
    expect(kpi("Boxes Sent")).toBe("1");
    expect(kpi("Folders Sent")).toBe("0");
  });

  it("flags presence checks older than 90 days as stale", () => {
    auth.role = "executive";
    records.current = [record({ presence_checked_on: "2020-01-01" })];
    render(<OrderBook />);
    expect(screen.getByText(/stale/)).toBeInTheDocument();
  });

  it.each([
    ["Catalog Analysis", "Total Catalogs", "2"],
    ["Dealer Analysis", "Unique Catalogs Held", "2"],
    ["City Analysis", "Unique Dealers", "1"],
  ])("renders the %s tab", async (tab, title, value) => {
    auth.role = "executive";
    records.current = [
      record({ qty: 60 }),
      record({ catalog_name: "VINTEX BOX", catalog_id: 2, type: "box", qty: 3 }),
    ];
    render(<OrderBook />);
    fireEvent.click(screen.getByRole("tab", { name: tab }));
    expect(await screen.findByText(title)).toBeInTheDocument();
    expect(kpi(title)).toBe(value);
  });
});
