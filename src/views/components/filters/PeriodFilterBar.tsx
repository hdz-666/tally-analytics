import { DatePicker, Space } from "antd";
import type { Dayjs } from "dayjs";
import type { StockGroup } from "@/models/stock";
import { rangePresets } from "@/lib/fiscalYear";
import CategorySelect from "./CategorySelect";

export { groupTreeData } from "./CategorySelect";

interface Props {
  groups: StockGroup[];
  categories: string[];
  onCategories: (c: string[]) => void;
  dateRange: [Dayjs, Dayjs] | null;
  onDateRange: (r: [Dayjs, Dayjs] | null) => void;
}

/** Category picker + month range, the filter row shared by report pages. */
export default function PeriodFilterBar({ groups, categories, onCategories, dateRange, onDateRange }: Props) {
  return (
    <Space wrap>
      <CategorySelect groups={groups} value={categories} onChange={onCategories} />
      <DatePicker.RangePicker
        picker="month"
        presets={rangePresets()}
        value={dateRange}
        onChange={(d) => onDateRange(d && d[0] && d[1] ? [d[0], d[1]] : null)}
        allowClear
      />
    </Space>
  );
}
