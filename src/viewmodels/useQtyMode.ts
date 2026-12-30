import { useMemo, useSyncExternalStore } from "react";
import { inr, inrAxis } from "@/lib/format";
import { useAltUnits } from "@/viewmodels/useStock";

/**
 * What the sales and purchase pages measure:
 *  value — rupees (pre-tax), as before
 *  main  — quantity in the items' main unit (Pcs)
 *  alt   — quantity in an alternate unit (KG, Mtr…); only the items that
 *          have that unit are counted, since KG and Mtr can't be added up
 */
export type QtyMode = "value" | "main" | "alt";

/** Every item's main unit in Tally is Pcs. */
export const MAIN_UNIT = "Pcs";

const STORAGE_KEY = "qtyMode";

interface Stored {
  mode: QtyMode;
  altUnit?: string;
}

const read = (): Stored => {
  try {
    const v = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (v && ["value", "main", "alt"].includes(v.mode)) return v;
  } catch {
    /* private mode or bad JSON: fall back to value */
  }
  return { mode: "value" };
};

// One choice shared by every page, so switching to KG on Sales carries over
// to Area Sales, and survives a reload.
let state = read();
const listeners = new Set<() => void>();
const save = (next: Stored) => {
  state = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* just don't remember */
  }
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

const grouped = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
const compact = (v: number) => {
  const abs = Math.abs(v);
  if (abs >= 1e7) return `${+(v / 1e7).toFixed(1)}Cr`;
  if (abs >= 1e5) return `${+(v / 1e5).toFixed(1)}L`;
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(v);
};

export function useQtyMode() {
  const stored = useSyncExternalStore(subscribe, () => state);
  const { data: units = [] } = useAltUnits();

  // A remembered unit that no longer exists falls back to the commonest.
  const altUnit =
    units.find((u) => u.uom === stored.altUnit)?.uom ?? units[0]?.uom;
  const mode: QtyMode = stored.mode === "alt" && !altUnit ? "main" : stored.mode;

  return useMemo(() => {
    const unit = mode === "alt" ? altUnit! : MAIN_UNIT;
    const isValue = mode === "value";
    return {
      mode,
      setMode: (m: QtyMode) => save({ ...state, mode: m }),
      altUnit,
      setAltUnit: (u: string) => save({ mode: "alt", altUnit: u }),
      units,
      isValue,
      /** Unit label for quantities: "Pcs", "KG"… */
      unit,
      /** API param: only set when showing an alternate unit. */
      qtyUnit: mode === "alt" ? altUnit : undefined,
      /** Pick the number to show: the amount, or the quantity. */
      pick: (amount: number, qty: number) => (isValue ? amount : qty),
      /** ₹4.70 L, or "1,250 Pcs". */
      fmt: (v: number) => (isValue ? inr(v) : `${grouped.format(v)} ${unit}`),
      /** Short chart-axis labels. */
      axis: (v: number) => (isValue ? inrAxis(v) : compact(v)),
      /** Column / title wording: "Sales" or "Qty (KG)". */
      label: (valueLabel: string) => (isValue ? valueLabel : `Qty (${unit})`),
    };
  }, [mode, altUnit, units]);
}

export type QtyView = ReturnType<typeof useQtyMode>;
