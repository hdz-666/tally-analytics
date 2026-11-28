import { useMemo, useState } from "react";
import type { Dayjs } from "dayjs";
import { useStockGroups } from "@/viewmodels/useStock";
import { currentFiscalYear } from "@/lib/fiscalYear";
import { getDescendantGroups } from "@/lib/stockGroups";

export interface PeriodFilters {
  from_date?: string;
  to_date?: string;
  /** The chosen category and all of its sub-groups. */
  stock_group?: string[];
}

/** Month range (current FY by default) + optional category, as API params. */
export function usePeriodFilters() {
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs] | null>(currentFiscalYear);
  const [category, setCategory] = useState<string | undefined>();
  const { data: groups = [] } = useStockGroups();

  const descendants = useMemo(
    () => (category ? getDescendantGroups(groups, category) : null),
    [groups, category],
  );

  const filters = useMemo<PeriodFilters>(
    () => ({
      ...(dateRange && {
        from_date: dateRange[0].startOf("month").format("YYYY-MM-DD"),
        to_date: dateRange[1].endOf("month").format("YYYY-MM-DD"),
      }),
      ...(descendants && { stock_group: [...descendants] }),
    }),
    [dateRange, descendants],
  );

  return { dateRange, setDateRange, category, setCategory, groups, filters };
}
