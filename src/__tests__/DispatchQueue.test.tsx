import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { DistributionRecord, OrderBookRecord, QueuedOrder } from "@/models/orderBook";

const { auth, data, spies, mutation } = vi.hoisted(() => ({
  mutation: () => () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }),
  auth: { role: "executive" as string },
  data: { records: [] as OrderBookRecord[] },
  spies: {
    dispatch: vi.fn(),
    markPrinted: vi.fn(),
    createRecords: vi.fn().mockResolvedValue({ warnings: [] }),
  },
}));

vi.mock("@/context/AuthContext", () => ({ useAuth: () => auth }));
vi.mock("echarts-for-react", () => ({ default: () => null }));
vi.mock("@/viewmodels/useStock", () => ({
  useAltUnits: () => ({ data: [] }), useStockGroups: () => ({ data: [] }) }));
vi.mock("@/viewmodels/useOrderBook", () => ({
  useRecords: () => ({ data: data.records, isLoading: false }),
  useCatalogs: () => ({
    data: [{ id: 1, name: "Zurich Season 8", stock_group: null, folder_stock: 10, box_stock: 2, version_from: null, version_to: null }],
  }),
  useClients: () => ({ data: [{ name: "Jaina Foam", location: "Aaron" }], isSuccess: true }),
  useCreateCatalog: mutation(),
  useUpdateCatalog: mutation(),
  useDeleteCatalog: mutation(),
  useCreateRecords: () => ({ mutateAsync: spies.createRecords, isPending: false }),
  useUpdateRecord: mutation(),
  useSetPresence: mutation(),
  useDeleteRecord: mutation(),
  useDispatch: () => ({ mutate: spies.dispatch, isPending: false }),
  useMarkSlipsPrinted: () => ({ mutate: spies.markPrinted, isPending: false }),
}));

import OrderBook from "@/views/pages/OrderBook";
import { pagesOf, SlipSheets, slipsOf } from "@/views/components/orderBook/DispatchSlips";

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

let nextId = 100;
const base = {
  catalog_id: 1,
  catalog_name: "Zurich Season 8",
  stock_group: null,
  location: "Aaron",
  type: "folder" as const,
  qty: 2,
  returned_qty: 0,
  presence: "unknown" as const,
  presence_checked_on: null,
  notes: null,
  created_by: null,
  created_at: "2026-12-01T00:00:00Z",
  slip_printed_at: null,
};
const queued = (o: Partial<QueuedOrder> = {}): QueuedOrder => ({
  ...base,
  id: nextId++,
  retailer: "Queued Shop",
  sent_on: null,
  ordered_on: "2026-12-05",
  status: "queued",
  ...o,
});
const sent = (o: Partial<DistributionRecord> = {}): DistributionRecord => ({
  ...base,
  id: nextId++,
  retailer: "Sent Shop",
  sent_on: "2026-11-02",
  ordered_on: null,
  status: "sent",
  ...o,
});

const openQueue = () => fireEvent.click(screen.getByRole("tab", { name: /Dispatch Queue/ }));
const selectRow = (text: string) =>
  fireEvent.click(within(screen.getByText(text).closest("tr")!).getByRole("checkbox"));

describe("Dispatch queue", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    data.records = [
      queued({ id: 1, retailer: "Ply Planet", location: "Indore", qty: 3 }),
      queued({ id: 2, retailer: "Jaina Foam", type: "box", qty: 1, slip_printed_at: "2026-12-06T10:00:00Z" }),
      sent({ id: 3, retailer: "Already Sent Traders" }),
    ];
  });

  it("keeps orders to dispatch out of the log and lists them in the queue", () => {
    render(<OrderBook />);
    // Distribution Log (default tab) has only the sent record
    expect(screen.getByText("Already Sent Traders")).toBeTruthy();
    expect(screen.queryByText("Ply Planet")).toBeNull();

    const tab = screen.getByRole("tab", { name: /Dispatch Queue/ });
    expect(within(tab).getByText("2")).toBeTruthy(); // badge

    openQueue();
    expect(screen.getByText("Ply Planet")).toBeTruthy();
    expect(screen.getByText("3 folders")).toBeTruthy();
    expect(screen.getByText("1 box")).toBeTruthy();
    expect(within(screen.getByText("Jaina Foam").closest("tr")!).getByText("Printed")).toBeTruthy();
    expect(within(screen.getByText("Ply Planet").closest("tr")!).getByText("Not printed")).toBeTruthy();
  });

  it("marks the selected orders as dispatched on the chosen date", async () => {
    render(<OrderBook />);
    openQueue();
    selectRow("Ply Planet");
    selectRow("Jaina Foam");
    fireEvent.click(screen.getByRole("button", { name: /Mark dispatched \(2\)/ }));

    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Mark dispatched" }));
    expect(spies.dispatch).toHaveBeenCalledWith(
      { ids: [1, 2], sentOn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) },
      expect.anything(),
    );
  });

  it("previews slips per sheet, prints, then marks them printed when confirmed", async () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    render(<OrderBook />);
    openQueue();
    fireEvent.click(screen.getByRole("button", { name: /Select not printed \(1\)/ }));
    fireEvent.click(screen.getByRole("button", { name: /Print slips \(1\)/ }));

    const dialog = await screen.findByRole("dialog");
    const preview = dialog.querySelector(".slip-preview")!;
    // 8 per sheet by default: 1 slip + 7 empty cells to cut
    expect(preview.querySelectorAll(".slip").length).toBe(8);
    expect(within(preview as HTMLElement).getByText("Ply Planet")).toBeTruthy();
    expect(within(preview as HTMLElement).getByText("#1")).toBeTruthy();

    fireEvent.click(within(dialog).getByText("4"));
    expect(preview.querySelectorAll(".slip").length).toBe(4);

    fireEvent.click(within(dialog).getByRole("button", { name: /Print 1 sheet/ }));
    await waitFor(() => expect(print).toHaveBeenCalledOnce());
    // The print-only copy is rendered outside the app root
    expect(document.querySelector("body > .slip-print-root .slip-page")).toBeTruthy();

    act(() => {
      window.dispatchEvent(new Event("afterprint"));
    });
    fireEvent.click(await within(dialog).findByRole("button", { name: "Yes, mark as printed" }));
    expect(spies.markPrinted).toHaveBeenCalledWith([1], expect.anything());
    print.mockRestore();
  });

  it("adds an order to the queue without a sent date", async () => {
    render(<OrderBook />);
    fireEvent.click(screen.getByRole("button", { name: /Add Order/ }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Add Order to Dispatch")).toBeTruthy();
    expect(within(dialog).getByText("Order date")).toBeTruthy();
    expect(within(dialog).queryByText("Date sent")).toBeNull();
    expect(within(dialog).queryByText("Presence")).toBeNull();

    fireEvent.change(within(dialog).getByRole("combobox", { name: "Retailer" }), {
      target: { value: "Ply Planet" },
    });
    fireEvent.mouseDown(within(dialog).getByRole("combobox", { name: "Catalog" }));
    fireEvent.click(await screen.findByText("Zurich Season 8", { selector: ".ant-select-item-option-content span" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Add" }));

    await waitFor(() => expect(spies.createRecords).toHaveBeenCalled());
    expect(spies.createRecords.mock.calls[0][0]).toMatchObject([{
      status: "queued",
      sent_on: null,
      ordered_on: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      retailer: "Ply Planet",
      catalog_id: 1,
      returned_qty: 0,
    }]);
  });

  it("adds several catalogs for one retailer in one go", async () => {
    render(<OrderBook />);
    fireEvent.click(screen.getByRole("button", { name: /Add Order/ }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByRole("combobox", { name: "Retailer" }), {
      target: { value: "Ply Planet" },
    });
    const addLine = within(dialog).getByRole("button", { name: /Add another catalog/ });
    fireEvent.click(addLine);
    fireEvent.click(addLine);
    fireEvent.click(within(dialog).getByRole("button", { name: "Remove catalog 2" }));

    const pickers = within(dialog).getAllByRole("combobox", { name: "Catalog" });
    expect(pickers).toHaveLength(2);
    for (const [i, picker] of pickers.entries()) {
      fireEvent.mouseDown(picker);
      const options = await waitFor(() => {
        const found = screen.getAllByText("Zurich Season 8", {
          selector: ".ant-select-item-option-content span",
        });
        expect(found).toHaveLength(i + 1);
        return found;
      });
      fireEvent.click(options[i]);
    }
    fireEvent.click(within(dialog).getAllByRole("radio", { name: "Box" })[1]);
    fireEvent.change(within(dialog).getAllByRole("spinbutton", { name: "Qty" })[1], {
      target: { value: "3" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add 2" }));

    await waitFor(() => expect(spies.createRecords).toHaveBeenCalledOnce());
    expect(spies.createRecords.mock.calls[0][0]).toMatchObject([
      { retailer: "Ply Planet", status: "queued", catalog_id: 1, type: "folder", qty: 1 },
      { retailer: "Ply Planet", status: "queued", catalog_id: 1, type: "box", qty: 3 },
    ]);
  });
});

describe("slip sheets", () => {
  it("splits slips into A4 pages with empty cells to cut", () => {
    expect(pagesOf([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    const orders = Array.from({ length: 10 }, (_, i) => queued({ id: i + 1, retailer: `Shop ${i + 1}` }));
    const { container } = render(<SlipSheets orders={orders} perPage={8} />);
    const pages = container.querySelectorAll(".slip-page");
    expect(pages.length).toBe(2);
    expect(pages[1].querySelectorAll("[data-testid=slip]").length).toBe(2);
    expect(pages[1].querySelectorAll(".slip-empty").length).toBe(6);
    expect((pages[0] as HTMLElement).style.getPropertyValue("--slip-cols")).toBe("2");
    expect((pages[0] as HTMLElement).style.getPropertyValue("--slip-rows")).toBe("4");
  });

  it("merges orders for the same party onto one slip", () => {
    const orders = [
      queued({ id: 1, retailer: "Ply Planet", catalog_name: "Zurich" }),
      queued({ id: 2, retailer: "Jaina Foam" }),
      queued({ id: 3, retailer: " ply planet ", catalog_name: "Trend 4", type: "box", qty: 1 }),
    ];
    const slips = slipsOf(orders, 5);
    expect(slips.map((s) => s.orders.map((o) => o.id))).toEqual([[1, 3], [2]]);

    const { container } = render(<SlipSheets orders={orders} perPage={8} />);
    const rendered = container.querySelectorAll("[data-testid=slip]");
    expect(rendered.length).toBe(2);
    expect(within(rendered[0] as HTMLElement).getByText("#1, #3")).toBeTruthy();
    expect(within(rendered[0] as HTMLElement).getByText("Zurich")).toBeTruthy();
    expect(within(rendered[0] as HTMLElement).getByText("Trend 4")).toBeTruthy();
  });

  it("continues a party on another slip when its lines don't fit", () => {
    const orders = Array.from({ length: 7 }, (_, i) => queued({ id: i + 1, retailer: "Ply Planet" }));
    const slips = slipsOf(orders, 5);
    expect(slips.map((s) => [s.orders.length, s.part, s.parts])).toEqual([
      [5, 1, 2],
      [2, 2, 2],
    ]);
  });
});
