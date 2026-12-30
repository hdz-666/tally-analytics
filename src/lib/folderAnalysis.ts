import type { StockGroup } from "@/models/stock";
import { CASH_PARTY, type FolderAnalysis } from "@/models/folderAnalysis";
import { getDescendantsOfAll } from "@/lib/stockGroups";

export const UNCATEGORISED = "Uncategorised";

export interface PartyRow {
  party_name: string;
  isCash: boolean;
  /** Net sales per column (stock group), keyed by column name. */
  byGroup: Record<string, number>;
  /** Rate-difference credit notes; only counted with no category picked. */
  rateDiff: number;
  /** Net sales across the columns, minus rate differences. */
  total: number;
  folders: number;
  boxes: number;
  catalogs: string[];
  firstSent: string | null;
  lastSent: string | null;
  /** Folder-record retailer names linked to this party. */
  retailers: string[];
}

export interface FolderAnalysisView {
  columns: string[];
  rows: PartyRow[];
  /** Whether the rate-difference column applies (no category picked). */
  showRateDiff: boolean;
}

const asList = (c?: string | string[]) => (c === undefined ? [] : Array.isArray(c) ? c : [c]);

/**
 * The stock-group columns: the 12-ish top-level groups by default; one
 * picked category's direct children (the category itself if it has none);
 * or, with several picked, one column for each picked category.
 */
export function groupColumns(
  groups: StockGroup[],
  categories?: string | string[],
): string[] {
  const picked = asList(categories);
  const byName = (a: string, b: string) => a.localeCompare(b);
  if (picked.length === 1) {
    const children = groups
      .filter((g) => g.parent === picked[0])
      .map((g) => g.name);
    return children.length ? children.sort(byName) : [picked[0]];
  }
  if (picked.length > 1) return [...picked].sort(byName);
  return groups
    .filter((g) => !g.parent)
    .map((g) => g.name)
    .sort(byName);
}

/** Rolls each party's leaf-group sales up into the visible columns.
 *  measure "qty" adds up net quantities instead of rupees; rate differences
 *  have no quantity, so they're left out then. */
export function buildFolderAnalysis(
  data: FolderAnalysis,
  groups: StockGroup[],
  categories?: string | string[],
  measure: "value" | "qty" = "value",
): FolderAnalysisView {
  const byQty = measure === "qty";
  const net = (s: FolderAnalysis["sales"][number]) => (byQty ? s.net_qty : s.net_sales);
  // Below this a cell is rounding noise: half a rupee, or a hundredth of a unit.
  const noise = byQty ? 0.005 : 0.5;
  const picked = asList(categories);
  const category = picked.length > 0;
  const parentOf = new Map(groups.map((g) => [g.name, g.parent ?? null]));
  const columns = groupColumns(groups, picked);
  const columnSet = new Set(columns);
  const inScope = category ? getDescendantsOfAll(groups, picked) : null;

  // Walk up the tree until we reach a visible column.
  const columnCache = new Map<string | null, string | null>();
  const columnFor = (group: string | null): string | null => {
    if (columnCache.has(group)) return columnCache.get(group)!;
    let col: string | null = null;
    if (group === null) col = category ? null : UNCATEGORISED;
    else if (!inScope || inScope.has(group)) {
      const seen = new Set<string>();
      let g: string | null = group;
      while (g && !columnSet.has(g) && !seen.has(g)) {
        seen.add(g);
        g = parentOf.get(g) ?? null;
      }
      // A group missing from the tree still gets shown under its own name.
      col = g && columnSet.has(g) ? g : category ? null : group;
    }
    columnCache.set(group, col);
    return col;
  };

  const rows = new Map<string, PartyRow>();
  const row = (party: string) => {
    let r = rows.get(party);
    if (!r) {
      r = {
        party_name: party,
        isCash: party === CASH_PARTY,
        byGroup: {},
        rateDiff: 0,
        total: 0,
        folders: 0,
        boxes: 0,
        catalogs: [],
        firstSent: null,
        lastSent: null,
        retailers: [],
      };
      rows.set(party, r);
    }
    return r;
  };

  const extraColumns = new Set<string>();
  for (const s of data.sales) {
    const col = columnFor(s.stock_group);
    if (col === null) continue;
    if (!columnSet.has(col) && col !== UNCATEGORISED) extraColumns.add(col);
    const r = row(s.party_name);
    r.byGroup[col] = (r.byGroup[col] ?? 0) + net(s);
    r.total += net(s);
  }

  const showRateDiff = !category && !byQty;
  if (showRateDiff) {
    for (const d of data.rate_diffs) {
      const r = row(d.party_name);
      r.rateDiff += d.amount;
      r.total -= d.amount;
    }
  }

  // Folders count only once their dealer is linked to a party.
  const linked = new Map<number, { party: string; dealer: string }>();
  for (const m of data.matches) {
    if ((m.status === "exact" || m.status === "confirmed") && m.party_name) {
      linked.set(m.dealer_id, { party: m.party_name, dealer: m.retailer });
    }
  }
  for (const f of data.folders) {
    const link = linked.get(f.dealer_id);
    if (!link) continue;
    const linkedParty = link.party;
    // The Tally cash ledger is shown as the one cash / walk-in row.
    const party =
      linkedParty.trim().toUpperCase() === "CASH" ? CASH_PARTY : linkedParty;
    if (inScope && !(f.stock_group && inScope.has(f.stock_group))) continue;
    const r = row(party);
    r.folders += f.folders;
    r.boxes += f.boxes;
    if (!r.catalogs.includes(f.catalog_name)) r.catalogs.push(f.catalog_name);
    if (!r.retailers.includes(link.dealer)) r.retailers.push(link.dealer);
    if (!r.firstSent || f.first_sent < r.firstSent) r.firstSent = f.first_sent;
    if (!r.lastSent || f.last_sent > r.lastSent) r.lastSent = f.last_sent;
  }

  const out = [...rows.values()].filter(
    (r) =>
      r.folders ||
      r.boxes ||
      Object.values(r.byGroup).some((v) => Math.abs(v) >= noise) ||
      r.rateDiff,
  );
  for (const r of out) r.catalogs.sort((a, b) => a.localeCompare(b));
  out.sort(
    (a, b) => b.total - a.total || a.party_name.localeCompare(b.party_name),
  );

  // Only show columns that have sales somewhere, in tree order.
  const used = new Set(out.flatMap((r) => Object.keys(r.byGroup)));
  const allColumns = [
    ...columns,
    ...[...extraColumns].sort((a, b) => a.localeCompare(b)),
    UNCATEGORISED,
  ];
  return {
    columns: allColumns.filter((c) => used.has(c)),
    rows: out,
    showRateDiff,
  };
}
