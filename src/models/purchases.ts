export interface PurchaseFilters {
  from_date?: string;
  to_date?: string;
  stock_group?: string[];
  /** Alternate unit (KG, Mtr…): only its items, quantities converted. */
  qty_unit?: string;
}

export interface GroupPurchases {
  month: string;
  stock_group: string;
  purchased_qty: number;
  purchased_amount: number;
}

export interface SupplierPurchases {
  party_name: string;
  purchased_amount: number;
  purchased_qty: number;
  item_count: number;
  invoice_count: number;
  last_purchase: string;
}

export interface ItemPurchases {
  item: string;
  stock_group: string | null;
  purchased_qty: number;
  purchased_amount: number;
  avg_rate: number | null;
  invoice_count: number;
  last_purchase: string;
}
