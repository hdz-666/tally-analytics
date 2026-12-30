import { useQuery } from "@tanstack/react-query";
import { salesApi } from "@/services/salesApi";
import type { LedgerFilters } from "@/models/sales";

export const useMonthlySales = (
  params?: { item?: string; from_date?: string; to_date?: string; party?: string; qty_unit?: string },
  enabled = true,
) =>
  useQuery({
    queryKey: ["sales", "monthly", params],
    queryFn: () => salesApi.getMonthlySales(params),
    enabled,
  });

export const useSalesByGroup = (
  params?: { from_date?: string; to_date?: string; party?: string; qty_unit?: string },
) =>
  useQuery({
    queryKey: ["sales", "by-group", params],
    queryFn: () => salesApi.getSalesByGroup(params),
  });

export const useTopMovers = (
  limit = 20,
  params?: { from_date?: string; to_date?: string; stock_group?: string; qty_unit?: string },
) =>
  useQuery({
    queryKey: ["sales", "top-movers", limit, params],
    queryFn: () => salesApi.getTopMovers(limit, params),
  });

/** Sales per ledger (party), for the Sales by Ledger page. */
export const useLedgerSales = (params?: LedgerFilters) =>
  useQuery({
    queryKey: ["sales", "ledgers", params],
    queryFn: () => salesApi.getLedgerSales(params),
  });

/** One ledger's invoice lines; idle until a ledger is chosen. */
export const useLedgerInvoices = (party: string | null, params?: LedgerFilters) =>
  useQuery({
    queryKey: ["sales", "ledger-invoices", party, params],
    queryFn: () => salesApi.getLedgerInvoices(party!, params),
    enabled: !!party,
  });
