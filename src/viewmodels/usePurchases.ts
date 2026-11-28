import { useQuery } from "@tanstack/react-query";
import { purchasesApi } from "@/services/purchasesApi";
import type { PurchaseFilters } from "@/models/purchases";

export const usePurchasesByGroup = (params?: PurchaseFilters) =>
  useQuery({
    queryKey: ["purchases", "by-group", params],
    queryFn: () => purchasesApi.getByGroup(params),
  });

export const usePurchaseSuppliers = (params?: PurchaseFilters) =>
  useQuery({
    queryKey: ["purchases", "suppliers", params],
    queryFn: () => purchasesApi.getSuppliers(params),
  });

export const usePurchaseItems = (params?: PurchaseFilters) =>
  useQuery({
    queryKey: ["purchases", "items", params],
    queryFn: () => purchasesApi.getItems(params),
  });
