import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { FolderAnalysis } from "@/models/folderAnalysis";
import type { StockGroup } from "@/models/stock";
import {
  buildFolderAnalysis,
  groupColumns,
  UNCATEGORISED,
} from "@/lib/folderAnalysis";

const GROUPS: StockGroup[] = [
  { name: "GLOIRIO", parent: null },
  { name: "ARTH DECOR", parent: "GLOIRIO" },
  { name: "ARTH DECOR FIBRANO", parent: "ARTH DECOR" },
  { name: "GLOIRIO IRIS 1", parent: "GLOIRIO" },
  { name: "HARDWARE", parent: null },
  { name: "HINGE", parent: "HARDWARE" },
];

const sale = (
  party_name: string,
  stock_group: string | null,
  sales: number,
  returns = 0,
) => ({
  party_name,
  stock_group,
  sales,
  returns,
  net_sales: sales - returns,
  // One unit per ₹100, so quantity tests have simple numbers.
  net_qty: (sales - returns) / 100,
});

const DATA: FolderAnalysis = {
  sales: [
    sale("Ply Planet", "ARTH DECOR FIBRANO", 1000, 100),
    sale("Ply Planet", "GLOIRIO IRIS 1", 500),
    sale("Ply Planet", "HINGE", 200),
    sale("Cash / walk-in", "HINGE", 5000),
    sale("Dream Plywood", null, 300),
  ],
  rate_diffs: [{ party_name: "Ply Planet", amount: 50 }],
  folders: [
    {
      dealer_id: 1,
      catalog_name: "Iris 1",
      stock_group: "GLOIRIO IRIS 1",
      folders: 2,
      boxes: 0,
      first_sent: "2026-05-01",
      last_sent: "2026-06-01",
    },
    {
      dealer_id: 1,
      catalog_name: "Hinges",
      stock_group: "HINGE",
      folders: 0,
      boxes: 1,
      first_sent: "2026-04-01",
      last_sent: "2026-04-01",
    },
    {
      dealer_id: 2,
      catalog_name: "Fibrano",
      stock_group: "ARTH DECOR FIBRANO",
      folders: 1,
      boxes: 0,
      first_sent: "2026-07-01",
      last_sent: "2026-09-01",
    },
    {
      dealer_id: 3,
      catalog_name: "Iris 1",
      stock_group: "GLOIRIO IRIS 1",
      folders: 5,
      boxes: 0,
      first_sent: "2026-03-01",
      last_sent: "2026-03-01",
    },
  ],
  matches: [
    {
      dealer_id: 1,
      ref_id: "D0001",
      retailer: "Ply Planet",
      location: null,
      party_name: "Ply Planet",
      confidence: 100,
      status: "exact",
      records: 2,
      rejected: [],
    },
    {
      dealer_id: 2,
      ref_id: "D0002",
      retailer: "Ply-Planet Indore",
      location: "Indore",
      party_name: "Ply Planet",
      confidence: 100,
      status: "confirmed",
      records: 1,
      rejected: [],
    },
    {
      dealer_id: 3,
      ref_id: "D0003",
      retailer: "Sharma Sunmica",
      location: "Bhopal",
      party_name: "Sharma Laminates",
      confidence: 72,
      status: "suggested",
      records: 1,
      rejected: [],
    },
  ],
  parties: ["Ply Planet", "Sharma Laminates"],
};

describe("buildFolderAnalysis", () => {
  it("uses top-level groups, or a category's children, as columns", () => {
    expect(groupColumns(GROUPS)).toEqual(["GLOIRIO", "HARDWARE"]);
    expect(groupColumns(GROUPS, "GLOIRIO")).toEqual([
      "ARTH DECOR",
      "GLOIRIO IRIS 1",
    ]);
    expect(groupColumns(GROUPS, "HINGE")).toEqual(["HINGE"]);
  });

  it("rolls nested groups up, deducts rate differences and sorts by total", () => {
    const view = buildFolderAnalysis(DATA, GROUPS);
    expect(view.columns).toEqual(["GLOIRIO", "HARDWARE", UNCATEGORISED]);
    expect(view.rows.map((r) => r.party_name)).toEqual([
      "Cash / walk-in",
      "Ply Planet",
      "Dream Plywood",
    ]);
    const ply = view.rows[1];
    expect(ply.byGroup).toEqual({ GLOIRIO: 1400, HARDWARE: 200 });
    expect(ply.rateDiff).toBe(50);
    expect(ply.total).toBe(1550);
    expect(view.rows[0].isCash).toBe(true);
    expect(view.rows[2].byGroup).toEqual({ [UNCATEGORISED]: 300 });
  });

  it("adds up net quantities instead of rupees, without rate differences", () => {
    const view = buildFolderAnalysis(DATA, GROUPS, [], "qty");
    expect(view.showRateDiff).toBe(false);
    const ply = view.rows.find((r) => r.party_name === "Ply Planet")!;
    expect(ply.byGroup).toEqual({ GLOIRIO: 14, HARDWARE: 2 });
    expect(ply.rateDiff).toBe(0);
    expect(ply.total).toBe(16);
  });

  it("counts folders only for linked (exact or confirmed) retailer names", () => {
    const ply = buildFolderAnalysis(DATA, GROUPS).rows.find(
      (r) => r.party_name === "Ply Planet",
    )!;
    expect(ply.folders).toBe(3);
    expect(ply.boxes).toBe(1);
    expect(ply.catalogs).toEqual(["Fibrano", "Hinges", "Iris 1"]);
    expect(ply.firstSent).toBe("2026-04-01");
    expect(ply.lastSent).toBe("2026-09-01");
    expect(ply.retailers).toEqual(["Ply Planet", "Ply-Planet Indore"]);
    // The suggested match isn't linked, so its 5 folders go nowhere yet.
    const all = buildFolderAnalysis(DATA, GROUPS).rows;
    expect(all.some((r) => r.party_name === "Sharma Laminates")).toBe(false);
  });

  it("drills into a category: its children as columns, no rate diff, its folders only", () => {
    const view = buildFolderAnalysis(DATA, GROUPS, "GLOIRIO");
    expect(view.showRateDiff).toBe(false);
    expect(view.columns).toEqual(["ARTH DECOR", "GLOIRIO IRIS 1"]);
    expect(view.rows.map((r) => r.party_name)).toEqual(["Ply Planet"]);
    const ply = view.rows[0];
    expect(ply.byGroup).toEqual({ "ARTH DECOR": 900, "GLOIRIO IRIS 1": 500 });
    expect(ply.total).toBe(1400);
    expect(ply.catalogs).toEqual(["Fibrano", "Iris 1"]);
    expect(ply.boxes).toBe(0);
  });
});

describe("cash folders", () => {
  it("puts folders linked to the Tally CASH ledger on the cash / walk-in row", () => {
    const data: FolderAnalysis = {
      ...DATA,
      folders: [{ ...DATA.folders[0], dealer_id: 9 }],
      matches: [
        {
          dealer_id: 9,
          ref_id: "D0009",
          retailer: "Counter sale",
          location: null,
          party_name: "CASH",
          confidence: 100,
          status: "confirmed",
          records: 1,
          rejected: [],
        },
      ],
    };
    const rows = buildFolderAnalysis(data, GROUPS).rows;
    expect(rows.find((r) => r.party_name === "Cash / walk-in")!.folders).toBe(
      2,
    );
    expect(rows.some((r) => r.party_name === "CASH")).toBe(false);
  });
});

// ── the page ─────────────────────────────────────────────────────────────────

const { spies, state } = vi.hoisted(() => ({
  spies: {
    confirm: vi.fn(),
    reject: vi.fn(),
    reset: vi.fn(),
    exportXls: vi.fn(),
    params: [] as unknown[],
  },
  state: { data: undefined as FolderAnalysis | undefined },
}));

vi.mock("@/viewmodels/useStock", () => ({
  useAltUnits: () => ({ data: [] }),
  useStockGroups: () => ({ data: GROUPS }),
}));
vi.mock("@/viewmodels/useFolderAnalysis", () => ({
  useFolderAnalysis: (p: unknown) => {
    spies.params.push(p);
    return { data: state.data, isLoading: false };
  },
  useLinkDealer: () => ({ mutate: spies.confirm, isPending: false }),
  useRejectParty: () => ({ mutate: spies.reject, isPending: false }),
  useResetDealer: () => ({ mutate: spies.reset, isPending: false }),
}));
vi.mock("@/utils/exportXls", () => ({
  exportFolderAnalysisXls: spies.exportXls,
}));

import FolderSalesAnalysis from "@/views/pages/FolderSalesAnalysis";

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

describe("Folder Sales Analysis page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    spies.params.length = 0;
    state.data = DATA;
  });

  it("shows one row per party with group columns, total and folders", () => {
    render(<FolderSalesAnalysis />);
    const row = screen
      .getByText("Ply Planet", { selector: "strong" })
      .closest("tr")!;
    expect(within(row).getByText("₹1,400")).toBeTruthy(); // GLOIRIO
    expect(within(row).getByText("−₹50")).toBeTruthy(); // rate diff
    expect(within(row).getByText("₹1,550")).toBeTruthy(); // total
    expect(within(row).getByText("3 folders · 1 box")).toBeTruthy();
    expect(within(row).getByText("linked")).toBeTruthy();
    expect(screen.getByText("Cash")).toBeTruthy();
    // Only dates go to the API; categories roll up on the page.
    expect(Object.keys(spies.params[0] as object).sort()).toEqual([
      "from_date",
      "to_date",
    ]);
  });

  it("filters by party or retailer name and exports what's shown", () => {
    render(<FolderSalesAnalysis />);
    fireEvent.change(screen.getByLabelText("Search party"), {
      target: { value: "indore" },
    });
    expect(screen.queryByText("Dream Plywood")).toBeNull();
    expect(screen.getByText("Ply Planet", { selector: "strong" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Export to Excel/ }));
    const [view] = spies.exportXls.mock.calls[0];
    expect(view.rows.map((r: { party_name: string }) => r.party_name)).toEqual([
      "Ply Planet",
    ]);
  });

  it("lets the admin confirm or reject a suggested dealer link", () => {
    render(<FolderSalesAnalysis />);
    fireEvent.click(screen.getByRole("tab", { name: /Dealers/ }));
    const row = screen.getByText("Sharma Sunmica").closest("tr")!;
    expect(within(row).getByText("D0003")).toBeTruthy();
    expect(within(row).getByText("72%")).toBeTruthy();
    fireEvent.click(within(row).getByRole("button", { name: /Confirm/ }));
    expect(spies.confirm).toHaveBeenCalledWith({
      dealer_id: 3,
      party_name: "Sharma Laminates",
    });
    fireEvent.click(within(row).getByRole("button", { name: /Reject/ }));
    expect(spies.reject).toHaveBeenCalledWith({
      dealer_id: 3,
      party_name: "Sharma Laminates",
    });
  });

  it("finds dealers by ref ID and offers unlink on linked ones", () => {
    render(<FolderSalesAnalysis />);
    fireEvent.click(screen.getByRole("tab", { name: /Dealers/ }));
    fireEvent.click(screen.getByText(/^All \(/));
    fireEvent.change(screen.getByLabelText("Search dealers"), {
      target: { value: "d0002" },
    });
    expect(screen.queryByText("Sharma Sunmica")).toBeNull();
    const row = screen.getByText("Ply-Planet Indore").closest("tr")!;
    fireEvent.click(within(row).getByRole("button", { name: /Unlink/ }));
    expect(spies.reject).toHaveBeenCalledWith({
      dealer_id: 2,
      party_name: "Ply Planet",
    });
  });

  it("explains an empty dealer list", () => {
    state.data = { ...DATA, folders: [], matches: [] };
    render(<FolderSalesAnalysis />);
    fireEvent.click(screen.getByRole("tab", { name: /Dealers/ }));
    expect(screen.getByText(/No dealers yet/)).toBeTruthy();
  });
});
