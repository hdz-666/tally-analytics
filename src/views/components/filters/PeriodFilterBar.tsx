import { DatePicker, Space, TreeSelect } from "antd";
import type { Dayjs } from "dayjs";
import type { StockGroup } from "@/models/stock";
import { rangePresets } from "@/lib/fiscalYear";

interface Props {
  groups: StockGroup[];
  category: string | undefined;
  onCategory: (c: string | undefined) => void;
  dateRange: [Dayjs, Dayjs] | null;
  onDateRange: (r: [Dayjs, Dayjs] | null) => void;
}

export const groupTreeData = (groups: StockGroup[]) =>
  groups.map((g) => ({ id: g.name, pId: g.parent ?? null, title: g.name, value: g.name }));

/** Category tree + month range, the filter row shared by report pages. */
export default function PeriodFilterBar({ groups, category, onCategory, dateRange, onDateRange }: Props) {
  return (
    <Space wrap>
      <TreeSelect
        treeDataSimpleMode
        allowClear
        showSearch
        placeholder="All categories"
        style={{ width: 220 }}
        treeData={groupTreeData(groups)}
        value={category}
        onChange={onCategory}
        treeNodeFilterProp="title"
        aria-label="Category"
      />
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
