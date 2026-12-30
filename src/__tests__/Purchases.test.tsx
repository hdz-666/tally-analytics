import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { GroupPurchases, ItemPurchases, SupplierPurchases } from "@/models/purchases";

const { calls } = vi.hoisted(() => ({ calls: { filters: [] as unknown[] } }));

const byGroup: GroupPurchases[] = [
  { month: "2026-04-01", stock_group: "Gloirio", purchased_qty: 100, purchased_amount: 300_000 },
  { month: "2026-05-01", stock_group: "Gloirio", purchased_qty: 50, purchased_amount: 150_000 },
  { month: "2026-05-01", stock_group: "Trend", purchased_qty: 10, purchased_amount: 50_000 },
];
const suppliers: SupplierPurchases[] = [
  { party_name: "Gloirio Decor", purchased_amount: 450_000, purchased_qty: 150, item_count: 3, invoice_count: 4, last_purchase: "2026-05-20" },
  { party_name: "Trend Hardware", purchased_amount: 50_000, purchased_qty: 10, item_count: 1, invoice_count: 1, last_purchase: "2026-05-02" },
];
const items: ItemPurchases[] = [
  { item: "Vintex 1mm", stock_group: "Gloirio", purchased_qty: 150, purchased_amount: 450_000, avg_rate: 3000, invoice_count: 4, last_purchase: "2026-05-20" },
];

vi.mock("echarts-for-react", () => ({ default: () => null }));
vi.mock("@/viewmodels/useStock", () => ({
  useAltUnits: () => ({ data: [] }), useStockGroups: () => ({ data: [] }) }));
vi.mock("@/viewmodels/usePurchases", () => ({
  usePurchasesByGroup: (f: unknown) => {
    calls.filters.push(f);
    return { data: byGroup, isLoading: false };
  },
  usePurchaseSuppliers: () => ({ data: suppliers, isLoading: false }),
  usePurchaseItems: () => ({ data: items, isLoading: false }),
}));

import Purchases from "@/views/pages/Purchases";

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

const kpi = (title: string) =>
  screen
    .getByText(title, { selector: ".ant-statistic-title" })
    .closest(".ant-statistic")!
    .querySelector(".ant-statistic-content")!.textContent;

describe("Purchases", () => {
  it("defaults to the current fiscal year and totals the period", () => {
    render(<Purchases />);
    expect(calls.filters[calls.filters.length - 1]).toMatchObject({ from_date: expect.stringMatching(/-04-01$/) });
    expect(kpi("Purchases (before tax)")).toBe("₹5.00 L");
    expect(kpi("Suppliers")).toBe("2");
    expect(kpi("Invoices")).toBe("5");
  });

  it("searches suppliers", () => {
    render(<Purchases />);
    fireEvent.change(screen.getByLabelText("Search purchases"), { target: { value: "trend" } });
    expect(screen.queryByText("Gloirio Decor")).toBeNull();
    expect(screen.getByText("Trend Hardware")).toBeTruthy();
  });

  it("shows items with their average rate, and category shares", () => {
    render(<Purchases />);
    fireEvent.click(screen.getByRole("tab", { name: "By Item" }));
    expect(screen.getByText("Vintex 1mm")).toBeTruthy();
    expect(screen.getByText("₹3,000")).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: "By Category" }));
    expect(screen.getByText("90.0%")).toBeTruthy();
    expect(screen.getByText("10.0%")).toBeTruthy();
  });
});
