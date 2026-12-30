import { useQuery } from "@tanstack/react-query";
import { stockApi } from "@/services/stockApi";

export const useStockItems = (group?: string) =>
  useQuery({
    queryKey: ["stock", "items", group],
    queryFn: () => stockApi.getItems(group),
  });

export const useStockGroups = () =>
  useQuery({
    queryKey: ["stock", "groups"],
    queryFn: stockApi.getGroups,
    // Small list; refetch on every page open so categories added in Tally
    // show up right after a sync instead of after the 5-minute cache.
    staleTime: 0,
  });

export const useStockSummary = () =>
  useQuery({
    queryKey: ["stock", "summary"],
    queryFn: stockApi.getSummary,
  });

/** Alternate units for the quantity switch. They change only with Tally's item master. */
export const useAltUnits = () =>
  useQuery({
    queryKey: ["stock", "units"],
    queryFn: () => stockApi.getAltUnits(),
    staleTime: 60 * 60 * 1000,
  });
