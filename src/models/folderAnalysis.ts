/** Cash sales and invoices with no party share one row under this name. */
export const CASH_PARTY = "Cash / walk-in";

/** Net sales (sales − credit notes, pre-tax) of one party in one stock group. */
export interface PartyGroupSales {
  party_name: string;
  /** The item's own (leaf) stock group; null when it has none. */
  stock_group: string | null;
  sales: number;
  returns: number;
  net_sales: number;
  /** Net quantity: main unit, or the requested qty_unit. */
  net_qty: number;
}

/** Credit notes with no items (rate differences); deducted from the total. */
export interface RateDiff {
  party_name: string;
  amount: number;
}

/** Everything sent (all time) to one dealer from one catalog. */
export interface FolderSends {
  dealer_id: number;
  catalog_name: string;
  stock_group: string | null;
  folders: number;
  boxes: number;
  first_sent: string;
  last_sent: string;
}

/**
 * confirmed — an admin linked the dealer to this ledger
 * exact     — same name as a Tally ledger; linked automatically
 * suggested — best fuzzy match, waiting for review (not linked)
 * unmatched — nothing close enough
 */
export type MatchStatus = "exact" | "confirmed" | "suggested" | "unmatched";

/** A dealer (name + town, ref ID like D0042) and its Tally ledger link. */
export interface DealerMatch {
  dealer_id: number;
  ref_id: string;
  /** The dealer's name, as on its folder records. */
  retailer: string;
  location: string | null;
  party_name: string | null;
  /** 0–100 */
  confidence: number | null;
  status: MatchStatus;
  /** Folder records sent to this dealer. */
  records: number;
  /** Ledgers already rejected for this dealer. */
  rejected: string[];
}

export interface FolderAnalysis {
  sales: PartyGroupSales[];
  rate_diffs: RateDiff[];
  folders: FolderSends[];
  matches: DealerMatch[];
  /** Tally customer ledgers a dealer can be linked to. */
  parties: string[];
}

export interface FolderAnalysisFilters {
  from_date?: string;
  to_date?: string;
  /** Alternate unit (KG, Mtr…): only its items, quantities converted. */
  qty_unit?: string;
}

export interface DealerDecision {
  dealer_id: number;
  party_name: string;
}
