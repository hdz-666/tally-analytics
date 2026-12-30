import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { MonthlyProfit, ProductProfit, ProfitReport } from "@/models/profit";

const { state } = vi.hoisted(() => ({
  state: {
    report: undefined as ProfitReport | undefined,
    mutations: {} as Record<string, { create: ReturnType<typeof vi.fn> }>,
  },
}));

vi.mock("echarts-for-react", () => ({ default: () => null }));
vi.mock("@/viewmodels/useStock", () => ({
  useAltUnits: () => ({ data: [] }),
  useStockGroups: () => ({
    data: [
      { name: "Gloirio", parent: null },
      { name: "Gloirio Vintex", parent: "Gloirio" },
      { name: "Trend", parent: null },
    ],
  }),
  useStockItems: () => ({ data: [{ name: "Sheet" }, { name: "Bond 5KG" }] }),
}));
vi.mock("@/viewmodels/useProfit", () => ({
  useProfitReport: () => ({ data: state.report, isLoading: false, isError: false }),
  useLoans: () => ({ data: [], isLoading: false }),
  useOverheads: () => ({ data: [], isLoading: false }),
  useCostPrices: () => ({ data: [], isLoading: false }),
  useDirectCosts: () => ({ data: [], isLoading: false }),
  usePctCosts: () => ({ data: [], isLoading: false }),
  useSettingsMutations: (key: string) => {
    const m = { mutate: vi.fn(), isPending: false };
    state.mutations[key] = { create: m.mutate };
    return { create: m, update: { mutate: vi.fn(), isPending: false }, remove: { mutate: vi.fn() } };
  },
}));

import GrossProfit from "@/views/pages/GrossProfit";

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

const product = (o: Partial<ProductProfit>): ProductProfit => ({
  item: "Sheet",
  stock_group: "Gloirio",
  sold_qty: 10,
  sales: 100_000,
  cost_source: "category",
  unit_cost: 6_000,
  tally_rate: null,
  cogs: 60_000,
  direct_costs: 2_000,
  gross_profit: 38_000,
  margin_pct: 38,
  ...o,
});

const month = (o: Partial<MonthlyProfit>): MonthlyProfit => ({
  month: "2026-04-01",
  sales: 150_000,
  costed_sales: 100_000,
  cogs: 60_000,
  direct_costs: 2_000,
  gross_profit: 38_000,
  overheads: 10_000,
  loan_interest: 5_000,
  net_profit: 23_000,
  ...o,
});

const kpi = (title: string) =>
  screen
    .getByText(title, { selector: ".ant-statistic-title" })
    .closest(".ant-statistic")!
    .querySelector(".ant-statistic-content")!.textContent;

describe("GrossProfit", () => {
  beforeEach(() => {
    state.report = {
      products: [
        product({}),
        product({
          item: "Bond 5KG",
          sales: 50_000,
          cost_source: "missing",
          unit_cost: null,
          tally_rate: 1,
          cogs: null,
          direct_costs: null,
          gross_profit: null,
          margin_pct: null,
        }),
      ],
      monthly: [month({})],
      direct_cost_breakdown: { Freight: 2_000 },
      overhead_breakdown: { Rent: 10_000 },
    };
  });

  it("shows sales, gross profit margin on costed sales, and net profit", () => {
    render(<GrossProfit />);
    expect(kpi("Sales (before tax)")).toBe("₹1.50 L");
    expect(kpi("Gross Profit")).toBe("₹38,00038.0%");
    expect(kpi("Overheads + Interest")).toBe("₹15,000");
    expect(kpi("Net Profit")).toBe("₹23,000");
  });

  it("warns about sales with no cost price", () => {
    render(<GrossProfit />);
    expect(screen.getByText(/₹50,000 of sales \(1 products\) has no cost price/)).toBeTruthy();
    const row = screen.getByText("Bond 5KG").closest("tr")!;
    expect(within(row).getByText("No cost")).toBeTruthy();
    expect(within(row).getAllByText("—").length).toBeGreaterThan(0);
  });

  it("'Set cost' opens the cost price form for that item", async () => {
    render(<GrossProfit />);
    const row = screen.getByText("Bond 5KG").closest("tr")!;
    fireEvent.click(within(row).getByRole("button", { name: "Set cost" }));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Add cost price")).toBeTruthy();
    // Pre-filled with the item and Tally's (untrusted) rate as a start
    expect(within(dialog).getByTitle("Bond 5KG")).toBeTruthy();
    expect((within(dialog).getByRole("spinbutton") as HTMLInputElement).value).toBe("1");

    fireEvent.change(within(dialog).getByRole("spinbutton"), { target: { value: "640" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(state.mutations.costPrices.create).toHaveBeenCalledWith(
        { item: "Bond 5KG", stock_group: null, basis: "per_unit", value: 640, notes: null },
        expect.anything(),
      ),
    );
  });

  it("rolls products up by category", () => {
    render(<GrossProfit />);
    fireEvent.click(screen.getByRole("tab", { name: "Categories" }));
    const row = screen
      .getAllByRole("row")
      .find((r) => r.querySelector("td")?.textContent === "Gloirio")!;
    const cells = within(row).getAllByRole("cell").map((c) => c.textContent);
    // products, sales, cost, direct, GP, margin (on costed sales), uncosted
    expect(cells.slice(1)).toEqual(["2", "₹1.50 L", "₹60,000", "₹2,000", "₹38,000", "38.0%", "₹50,000"]);
  });

  it("adds interest as a % of sales", async () => {
    render(<GrossProfit />);
    fireEvent.click(screen.getByRole("tab", { name: "Settings" }));
    fireEvent.click(screen.getByRole("button", { name: /Interest %/ }));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Add interest %")).toBeTruthy();
    fireEvent.change(within(dialog).getByRole("combobox"), { target: { value: "Finance cost" } });
    fireEvent.change(within(dialog).getByRole("spinbutton"), { target: { value: "1.5" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(state.mutations.pctCosts.create).toHaveBeenCalledWith(
        { name: "Finance cost", kind: "interest", pct: 1.5, from_month: null, to_month: null, notes: null },
        expect.anything(),
      ),
    );
  });

  it("shows net profit with no category note when no category is selected", () => {
    state.report!.monthly = [month({})];
    render(<GrossProfit />);
    expect(screen.queryByText(/counts only overheads and interest set as % of sales/)).toBeNull();
    expect(kpi("Net Profit")).toBe("₹23,000");
  });

  it("drills into a category from the Categories tab, including sub-categories", () => {
    state.report!.products.push(
      product({ item: "Vintex 1mm", stock_group: "Gloirio Vintex", sales: 20_000, gross_profit: 5_000 }),
      product({ item: "Pipe", stock_group: "Trend", sales: 9_000, gross_profit: 1_000 }),
    );
    render(<GrossProfit />);
    const rowFor = (name: string) =>
      screen.getAllByRole("row").find((r) => r.querySelector("td")?.textContent === name)!;

    fireEvent.click(screen.getByRole("tab", { name: "Categories" }));
    fireEvent.click(rowFor("Gloirio"));

    // Back on Products, showing Gloirio and its sub-category, not Trend
    expect(screen.getByRole("tab", { name: "Products", selected: true })).toBeTruthy();
    expect(screen.getByText("Sheet")).toBeTruthy();
    expect(screen.getByText("Bond 5KG")).toBeTruthy();
    expect(screen.getByText("Vintex 1mm")).toBeTruthy();
    expect(screen.queryByText("Pipe")).toBeNull();
    expect(screen.getByText(/3 products · Sales ₹1.70 L · Gross profit ₹43,000/)).toBeTruthy();

    // A sub-category on its own
    fireEvent.click(screen.getByRole("tab", { name: "Categories" }));
    fireEvent.click(rowFor("Gloirio Vintex"));
    expect(screen.getByText("Vintex 1mm")).toBeTruthy();
    expect(screen.queryByText("Sheet")).toBeNull();
  });
});
