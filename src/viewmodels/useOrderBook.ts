import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { message } from "antd";
import { isAxiosError } from "axios";
import { orderBookApi } from "@/services/orderBookApi";
import type {
  CatalogInput,
  Presence,
  RecordInput,
  RecordSaveResult,
} from "@/models/orderBook";

const errorDetail = (err: unknown, fallback: string) => {
  const detail = isAxiosError(err) ? err.response?.data?.detail : undefined;
  return typeof detail === "string" ? detail : fallback;
};

export const useCatalogs = () =>
  useQuery({ queryKey: ["order-book", "catalogs"], queryFn: orderBookApi.getCatalogs });

export const useRecords = () =>
  useQuery({ queryKey: ["order-book", "records"], queryFn: orderBookApi.getRecords });

export const useClients = () =>
  useQuery({ queryKey: ["order-book", "clients"], queryFn: orderBookApi.getClients });

// Records move catalog stock and catalog edits show up in records, so every
// mutation refreshes the whole order book.
const useOrderBookMutation = <TVars, TData>(
  mutationFn: (vars: TVars) => Promise<TData>,
  success: string | ((data: TData) => string),
  failure: string,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (data) => {
      message.success(typeof success === "string" ? success : success(data));
      // Stock warnings don't block a save, but they must be seen.
      for (const w of (data as Partial<RecordSaveResult>)?.warnings ?? []) {
        message.warning({ content: w, duration: 8 });
      }
      queryClient.invalidateQueries({ queryKey: ["order-book"] });
    },
    onError: (err) => message.error(errorDetail(err, failure)),
  });
};

export const useCreateCatalog = () =>
  useOrderBookMutation(
    (body: CatalogInput) => orderBookApi.createCatalog(body),
    "Catalog added",
    "Could not add catalog.",
  );

export const useUpdateCatalog = () =>
  useOrderBookMutation(
    ({ id, body }: { id: number; body: CatalogInput }) => orderBookApi.updateCatalog(id, body),
    "Catalog updated",
    "Could not update catalog.",
  );

export const useDeleteCatalog = () =>
  useOrderBookMutation(
    (id: number) => orderBookApi.deleteCatalog(id),
    "Catalog deleted",
    "Could not delete catalog.",
  );

export const useCreateRecords = () =>
  useOrderBookMutation(
    (records: RecordInput[]) => orderBookApi.createRecords(records),
    ({ created }) => (created === 1 ? "Record added" : `${created} records added`),
    "Could not add records.",
  );

export const useUpdateRecord = () =>
  useOrderBookMutation(
    ({ id, body }: { id: number; body: RecordInput }) => orderBookApi.updateRecord(id, body),
    "Record updated",
    "Could not update record.",
  );

export const useDispatch = () =>
  useOrderBookMutation(
    ({ ids, sentOn }: { ids: number[]; sentOn?: string }) => orderBookApi.dispatch(ids, sentOn),
    "Marked as dispatched",
    "Could not mark as dispatched.",
  );

/** Quiet: printing is its own confirmation. */
export const useMarkSlipsPrinted = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ids: number[]) => orderBookApi.markSlipsPrinted(ids),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["order-book"] }),
    onError: (err) => message.error(errorDetail(err, "Could not record the printed slips.")),
  });
};

export const useSetPresence = () =>
  useOrderBookMutation(
    ({ id, presence }: { id: number; presence: Presence }) =>
      orderBookApi.setPresence(id, presence),
    "Presence updated",
    "Could not update presence.",
  );

export const useDeleteRecord = () =>
  useOrderBookMutation(
    (id: number) => orderBookApi.deleteRecord(id),
    "Record deleted",
    "Could not delete record.",
  );
