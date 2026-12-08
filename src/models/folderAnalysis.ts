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
}

/** Credit notes with no items (rate differences); deducted from the total. */
export interface RateDiff {
  party_name: string;
  amount: number;
}

/** Everything sent (all time) under one retailer name and catalog. */
export interface FolderSends {
  retailer: string;
  catalog_name: string;
  stock_group: string | null;
  folders: number;
  boxes: number;
  first_sent: string;
  last_sent: string;
}

/**
 * exact     — same name as a Tally party; linked automatically
 * confirmed — an admin confirmed the party
 * suggested — best fuzzy match, waiting for review (not linked)
 * unmatched — nothing close enough
 */
export type MatchStatus = "exact" | "confirmed" | "suggested" | "unmatched";

export interface RetailerMatch {
  retailer: string;
  location: string | null;
  party_name: string | null;
  /** 0–100 */
  confidence: number | null;
  status: MatchStatus;
  /** Folder records under this retailer name. */
  records: number;
  /** Parties already rejected for this retailer. */
  rejected: string[];
}

export interface FolderAnalysis {
  sales: PartyGroupSales[];
  rate_diffs: RateDiff[];
  folders: FolderSends[];
  matches: RetailerMatch[];
}

export interface FolderAnalysisFilters {
  from_date?: string;
  to_date?: string;
}

export interface MatchDecision {
  retailer: string;
  party_name: string;
}
