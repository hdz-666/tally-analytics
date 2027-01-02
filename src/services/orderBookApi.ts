import api from "./api";
import type {
  Catalog,
  CatalogInput,
  Client,
  DispatchResult,
  OrderBookRecord,
  Presence,
  RecordInput,
  RecordSaveResult,
  RecordsSaveResult,
} from "@/models/orderBook";

export const orderBookApi = {
  getCatalogs: () => api.get<Catalog[]>("/order-book/catalogs").then((r) => r.data),

  createCatalog: (body: CatalogInput) =>
    api.post<Catalog>("/order-book/catalogs", body).then((r) => r.data),

  updateCatalog: (id: number, body: CatalogInput) =>
    api.put<Catalog>(`/order-book/catalogs/${id}`, body).then((r) => r.data),

  deleteCatalog: (id: number) =>
    api.delete(`/order-book/catalogs/${id}`).then(() => undefined),

  getRecords: () =>
    api.get<OrderBookRecord[]>("/order-book/records").then((r) => r.data),

  /** All or none are saved. */
  createRecords: (records: RecordInput[]) =>
    api.post<RecordsSaveResult>("/order-book/records/bulk", { records }).then((r) => r.data),

  updateRecord: (id: number, body: RecordInput) =>
    api.put<RecordSaveResult>(`/order-book/records/${id}`, body).then((r) => r.data),

  dispatch: (ids: number[], sent_on?: string) =>
    api
      .post<DispatchResult>("/order-book/records/dispatch", { ids, sent_on })
      .then((r) => r.data),

  markSlipsPrinted: (ids: number[]) =>
    api.post("/order-book/records/slips-printed", { ids }).then(() => undefined),

  setPresence: (id: number, presence: Presence) =>
    api.patch(`/order-book/records/${id}/presence`, { presence }).then(() => undefined),

  deleteRecord: (id: number) =>
    api.delete(`/order-book/records/${id}`).then(() => undefined),

  getClients: () => api.get<Client[]>("/order-book/clients").then((r) => r.data),
};
