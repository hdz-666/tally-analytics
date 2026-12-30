export interface MonthlySales {
  month: string;
  item: string;
  stock_group: string | null;
  sold_qty: number;
  sold_amount: number;
}

export interface GroupSales {
  month: string;
  stock_group: string;
  sold_qty: number;
  sold_amount: number;
}

export interface TopMover {
  item: string;
  stock_group: string;
  total_qty: number;
  total_amount: number;
  months_active: number;
}

export interface LedgerSales {
  party_name: string;
  sold_amount: number;
  sold_qty: number;
  item_count: number;
  invoice_count: number;
  last_sale: string;
}

export interface LedgerInvoiceLine {
  voucher_id: string;
  sold_on: string;
  voucher_number: string | null;
  voucher_type: string;
  item: string;
  stock_group: string | null;
  qty: number;
  /** null for company execs — they see totals, not line amounts. */
  amount: number | null;
}

export interface LedgerFilters {
  from_date?: string;
  to_date?: string;
  stock_group?: string[];
  /** Alternate unit (KG, Mtr…): only its items, quantities converted. */
  qty_unit?: string;
}
