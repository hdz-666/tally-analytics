import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import type { LedgerInvoiceLine, LedgerSales } from "@/models/sales";

const { data, calls } = vi.hoisted(() => ({
  data: {
    ledgers: [] as LedgerSales[],
    lines: [] as LedgerInvoiceLine[],
  },
  calls: { ledgerFilters: [] as unknown[] },
}));

vi.mock("echarts-for-react", () => ({ default: () => null }));
vi.mock("@/viewmodels/useStock", () => ({
  useAltUnits: () => ({ data: [] }), useStockGroups: () => ({ data: [] }) }));
vi.mock("@/viewmodels/useSales", () => ({
  useLedgerSales: (filters: unknown) => {
    calls.ledgerFilters.push(filters);
    return { data: data.ledgers, isLoading: false };
  },
  useLedgerInvoices: (party: string | null) => ({
    data: party ? data.lines : [],
    isLoading: false,
  }),
  useSalesByGroup: () => ({ data: [] }),
}));

import SalesByLedger from "@/views/pages/SalesByLedger";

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

const ledger = (o: Partial<LedgerSales>): LedgerSales => ({
  party_name: "Jaina Foam",
  sold_amount: 420_000,
  sold_qty: 310,
  item_count: 12,
  invoice_count: 4,
  last_sale: "2026-11-12",
  ...o,
});

const line = (o: Partial<LedgerInvoiceLine>): LedgerInvoiceLine => ({
  voucher_id: "g-1",
  sold_on: "2026-11-12",
  voucher_number: "TI/1042",
  voucher_type: "Tax Invoice",
  item: "ACRYLIC",
  stock_group: "ACRYLIC",
  qty: 10,
  amount: 18_900,
  ...o,
});

const kpi = (title: string) =>
  screen.getByText(title, { selector: ".ant-statistic-title" }).closest(".ant-statistic")!.querySelector(".ant-statistic-content")!
    .textContent;

const renderPage = (path = "/sales/ledgers") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <SalesByLedger />
    </MemoryRouter>,
  );

describe("SalesByLedger", () => {
  beforeEach(() => {
    data.ledgers = [
      ledger({}),
      ledger({ party_name: "Jaina Traders", sold_amount: 105_000, sold_qty: 88, invoice_count: 2 }),
      ledger({ party_name: "Ply Planet", sold_amount: 50_000, sold_qty: 20, invoice_count: 1 }),
    ];
    data.lines = [];
    calls.ledgerFilters = [];
  });

  it("defaults to the current fiscal year", () => {
    renderPage();
    const filters = calls.ledgerFilters[0] as { from_date: string };
    const today = new Date();
    const fyYear = today.getMonth() >= 3 ? today.getFullYear() : today.getFullYear() - 1;
    expect(filters.from_date).toBe(`${fyYear}-04-01`);
  });

  it("searches ledgers by any part of the name and totals the matches", () => {
    renderPage();
    expect(kpi("Ledgers")).toBe("3");
    fireEvent.change(screen.getByLabelText("Search ledger"), { target: { value: "jaina" } });
    expect(kpi("Ledgers")).toBe("2");
    expect(kpi("Total Sales")).toBe("₹5.25 L");
    expect(kpi("Invoices")).toBe("6");
    expect(screen.queryByText("Ply Planet")).not.toBeInTheDocument();
  });

  it("opens a ledger's invoices grouped by voucher", async () => {
    data.lines = [
      line({}),
      line({ item: "PVC SHEET", stock_group: "PVC", qty: 5, amount: 4_100 }),
      line({ voucher_id: "g-2", voucher_number: "TI/0981", sold_on: "2026-10-03", amount: 2_000 }),
    ];
    renderPage();
    fireEvent.click(screen.getByText("Jaina Foam"));
    const drawer = await screen.findByRole("dialog");
    expect(within(drawer).getByText("Invoices (2)")).toBeInTheDocument();
    const row = within(drawer).getByText("TI/1042").closest("tr")!;
    expect(within(row).getByText("15")).toBeInTheDocument(); // qty across both lines
    expect(within(row).getByText("₹23,000")).toBeInTheDocument();
  });

  it("opens straight from a ?ledger= link", async () => {
    renderPage("/sales/ledgers?ledger=Ply%20Planet");
    const drawer = await screen.findByRole("dialog");
    expect(within(drawer).getByText("₹50,000")).toBeInTheDocument();
  });

  it("hides the amount column when line amounts are withheld", async () => {
    data.lines = [line({ amount: null })];
    renderPage("/sales/ledgers?ledger=Jaina%20Foam");
    const drawer = await screen.findByRole("dialog");
    const table = within(drawer).getByText("TI/1042").closest("table")!;
    expect(within(table).queryByText("Amount")).not.toBeInTheDocument();
  });
});
