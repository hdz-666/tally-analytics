import api from "./api";
import type {
  GroupPurchases,
  ItemPurchases,
  PurchaseFilters,
  SupplierPurchases,
} from "@/models/purchases";

export const purchasesApi = {
  getByGroup: (params?: PurchaseFilters) =>
    api.get<GroupPurchases[]>("/purchases/by-group", { params }).then((r) => r.data),

  getSuppliers: (params?: PurchaseFilters) =>
    api.get<SupplierPurchases[]>("/purchases/suppliers", { params }).then((r) => r.data),

  getItems: (params?: PurchaseFilters) =>
    api.get<ItemPurchases[]>("/purchases/items", { params }).then((r) => r.data),
};
