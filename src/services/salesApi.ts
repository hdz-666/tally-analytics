import api from "./api";
import type {
  MonthlySales,
  GroupSales,
  TopMover,
  LedgerSales,
  LedgerInvoiceLine,
  LedgerFilters,
} from "@/models/sales";

export const salesApi = {
  getMonthlySales: (params?: {
    item?: string;
    from_date?: string;
    to_date?: string;
    party?: string;
    qty_unit?: string;
  }) =>
    api.get<MonthlySales[]>("/sales/monthly", { params }).then((r) => r.data),

  getSalesByGroup: (params?: { from_date?: string; to_date?: string; party?: string; qty_unit?: string }) =>
    api.get<GroupSales[]>("/sales/by-group", { params }).then((r) => r.data),

  getLedgerSales: (params?: LedgerFilters) =>
    api.get<LedgerSales[]>("/sales/ledgers", { params }).then((r) => r.data),

  getLedgerInvoices: (party: string, params?: LedgerFilters) =>
    api
      .get<LedgerInvoiceLine[]>("/sales/ledgers/invoices", { params: { ...params, party } })
      .then((r) => r.data),

  getTopMovers: (
    limit = 20,
    params?: { from_date?: string; to_date?: string; stock_group?: string; qty_unit?: string },
  ) =>
    api
      .get<TopMover[]>("/sales/top-movers", { params: { limit, ...params } })
      .then((r) => r.data),
};
