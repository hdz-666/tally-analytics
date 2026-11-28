import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { message } from "antd";
import { isAxiosError } from "axios";
import { profitApi, type SettingsKey } from "@/services/profitApi";
import type { ProfitFilters } from "@/models/profit";

const errorDetail = (err: unknown, fallback: string) => {
  const detail = isAxiosError(err) ? err.response?.data?.detail : undefined;
  if (typeof detail === "string") return detail;
  // Pydantic validation errors: [{ msg: "Value error, ..." }]
  if (Array.isArray(detail) && typeof detail[0]?.msg === "string") {
    return detail[0].msg.replace(/^Value error, /, "");
  }
  return fallback;
};

export const useProfitReport = (params?: ProfitFilters) =>
  useQuery({
    queryKey: ["profit", "report", params],
    queryFn: () => profitApi.getReport(params),
  });

export const useLoans = () =>
  useQuery({ queryKey: ["profit", "loans"], queryFn: () => profitApi.loans.list() });

export const useOverheads = (params?: { from_date?: string; to_date?: string }) =>
  useQuery({
    queryKey: ["profit", "overheads", params],
    queryFn: () => profitApi.overheads.list(params),
  });

export const useCostPrices = () =>
  useQuery({ queryKey: ["profit", "costPrices"], queryFn: () => profitApi.costPrices.list() });

export const usePctCosts = () =>
  useQuery({ queryKey: ["profit", "pctCosts"], queryFn: () => profitApi.pctCosts.list() });

export const useDirectCosts = () =>
  useQuery({ queryKey: ["profit", "directCosts"], queryFn: () => profitApi.directCosts.list() });

/** Create / update / delete for one settings list. Every change also
 * refreshes the report, since all of them feed into it. */
export const useSettingsMutations = <K extends SettingsKey>(key: K, label: string) => {
  const queryClient = useQueryClient();
  const api = profitApi[key] as unknown as {
    create: (body: unknown) => Promise<unknown>;
    update: (id: number, body: unknown) => Promise<unknown>;
    remove: (id: number) => Promise<void>;
  };
  const done = (verb: string) => () => {
    message.success(`${label} ${verb}`);
    queryClient.invalidateQueries({ queryKey: ["profit"] });
  };
  const fail = (verb: string) => (err: unknown) =>
    message.error(errorDetail(err, `Could not ${verb} ${label.toLowerCase()}.`));

  return {
    create: useMutation({
      mutationFn: (body: unknown) => api.create(body),
      onSuccess: done("added"),
      onError: fail("add"),
    }),
    update: useMutation({
      mutationFn: ({ id, body }: { id: number; body: unknown }) => api.update(id, body),
      onSuccess: done("updated"),
      onError: fail("update"),
    }),
    remove: useMutation({
      mutationFn: (id: number) => api.remove(id),
      onSuccess: done("deleted"),
      onError: fail("delete"),
    }),
  };
};
