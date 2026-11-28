import api from "./api";
import type {
  CostPrice,
  CostPriceIn,
  DirectCost,
  DirectCostIn,
  Loan,
  LoanIn,
  Overhead,
  OverheadIn,
  OverheadUpdate,
  PctCost,
  PctCostIn,
  ProfitFilters,
  ProfitReport,
} from "@/models/profit";

/** CRUD calls for one settings collection under /profit. */
const crud = <T, In, Update = In>(path: string) => ({
  list: (params?: object) => api.get<T[]>(`/profit/${path}`, { params }).then((r) => r.data),
  create: (body: In) => api.post(`/profit/${path}`, body).then((r) => r.data),
  update: (id: number, body: Update) =>
    api.put<T>(`/profit/${path}/${id}`, body).then((r) => r.data),
  remove: (id: number) => api.delete(`/profit/${path}/${id}`).then(() => undefined),
});

export const profitApi = {
  getReport: (params?: ProfitFilters) =>
    api.get<ProfitReport>("/profit/report", { params }).then((r) => r.data),
  loans: crud<Loan, LoanIn>("loans"),
  overheads: crud<Overhead, OverheadIn, OverheadUpdate>("overheads"),
  costPrices: crud<CostPrice, CostPriceIn>("cost-prices"),
  directCosts: crud<DirectCost, DirectCostIn>("direct-costs"),
  pctCosts: crud<PctCost, PctCostIn>("pct-costs"),
};

export type SettingsKey = "loans" | "overheads" | "costPrices" | "directCosts" | "pctCosts";
