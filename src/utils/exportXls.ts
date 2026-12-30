import * as XLSX from "xlsx";
import type { ReorderAlert } from "@/models/forecast";
import type { PartyRow } from "@/lib/folderAnalysis";

export function exportReorderAlertsXls(
  alerts: ReorderAlert[],
  groupLabel?: string,
) {
  const rows = alerts.map((a) => ({
    Item: a.item,
    Group: a.stock_group ?? "",
    "Current Stock": Math.ceil(a.current_stock),
    "Reorder Point": Math.ceil(a.reorder_point),
    "Order Qty": Math.ceil(a.reorder_qty),
    Status: a.needs_reorder ? "Order Now" : "OK",
  }));

  const ws = XLSX.utils.json_to_sheet(rows);

  // Column widths
  ws["!cols"] = [
    { wch: 40 },
    { wch: 25 },
    { wch: 15 },
    { wch: 15 },
    { wch: 12 },
    { wch: 12 },
  ];

  const wb = XLSX.utils.book_new();
  const sheetName = groupLabel ? groupLabel.slice(0, 31) : "Reorder Alerts";
  XLSX.utils.book_append_sheet(wb, ws, sheetName);

  const today = new Date().toISOString().slice(0, 10);
  const suffix = groupLabel ? `_${groupLabel.replace(/[^a-z0-9]/gi, "_")}` : "";
  XLSX.writeFile(wb, `reorder_alerts${suffix}_${today}.xlsx`);
}

/** Folder Sales Analysis: one row per party, exactly as filtered on screen. */
export function exportFolderAnalysisXls(
  view: { columns: string[]; rows: PartyRow[]; showRateDiff: boolean },
  label: string,
  /** Set when the sheet holds quantities in this unit rather than rupees. */
  unit?: string,
) {
  const round = (v: number) => Math.round(v * 100) / 100;
  const totalHeader = unit ? `Total net qty (${unit})` : "Total net sales";
  const rows = view.rows.map((r) => ({
    Party: r.party_name,
    [totalHeader]: round(r.total),
    ...Object.fromEntries(
      view.columns.map((c) => [c, round(r.byGroup[c] ?? 0)]),
    ),
    ...(view.showRateDiff && { "Rate diff.": round(-r.rateDiff) }),
    Folders: r.folders,
    Boxes: r.boxes,
    "Folders sent": r.catalogs.join(", "),
    "First sent": r.firstSent ?? "",
    "Last sent": r.lastSent ?? "",
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  ws["!cols"] = [
    { wch: 40 },
    { wch: 16 },
    ...view.columns.map((c) => ({
      wch: Math.max(12, Math.min(c.length + 2, 24)),
    })),
    ...(view.showRateDiff ? [{ wch: 12 }] : []),
    { wch: 9 },
    { wch: 9 },
    { wch: 40 },
    { wch: 12 },
    { wch: 12 },
  ];
  ws["!freeze"] = { xSplit: 1, ySplit: 1 };

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Folder Sales Analysis");
  const today = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(
    wb,
    `folder_sales_analysis_${label.replace(/[^a-z0-9]+/gi, "_")}_${today}.xlsx`,
  );
}
