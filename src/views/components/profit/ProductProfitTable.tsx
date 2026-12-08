import { sizeablePagination } from "@/lib/pagination";
import { Button, Table, Tag, Tooltip, Typography } from "antd";
import type { TableProps } from "antd";
import type { CostSource, ProductProfit } from "@/models/profit";
import { inr } from "@/lib/format";

const { Text } = Typography;

const qtyFmt = (v: number) => new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(v);
const rupees = (v: number | null) =>
  v === null ? "—" : `₹${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(v)}`;
const money = (v: number | null) => (v === null ? "—" : inr(v));

export const SOURCE_LABEL: Record<CostSource, { label: string; color?: string; help: string }> = {
  item: { label: "Item price", color: "blue", help: "Cost price set for this item" },
  category: { label: "Category %", color: "geekblue", help: "Cost % set for its category" },
  default: { label: "Default %", help: "The default cost % for all products" },
  tally: { label: "Tally avg", color: "green", help: "Average purchase rate from Tally (opening stock + purchases)" },
  missing: { label: "No cost", color: "red", help: "No cost price set and no usable Tally purchase rate" },
};

export const marginColor = (m: number | null) =>
  m === null ? undefined : m < 0 ? "#cf1322" : m < 10 ? "#d46b08" : undefined;

export function MarginText({ value }: { value: number | null }) {
  if (value === null) return <Text type="secondary">—</Text>;
  return <span style={{ color: marginColor(value) }}>{value.toFixed(1)}%</span>;
}

export default function ProductProfitTable({
  data,
  loading,
  onSetCost,
}: {
  data: ProductProfit[];
  loading: boolean;
  onSetCost: (p: ProductProfit) => void;
}) {
  const columns: TableProps<ProductProfit>["columns"] = [
    {
      title: "Item",
      dataIndex: "item",
      sorter: (a, b) => a.item.localeCompare(b.item),
      render: (item: string) => <Text strong>{item}</Text>,
    },
    { title: "Category", dataIndex: "stock_group", render: (g: string | null) => g ?? "—" },
    { title: "Qty", dataIndex: "sold_qty", align: "right", render: qtyFmt, sorter: (a, b) => a.sold_qty - b.sold_qty },
    {
      title: "Sales",
      dataIndex: "sales",
      align: "right",
      render: inr,
      defaultSortOrder: "descend",
      sorter: (a, b) => a.sales - b.sales,
    },
    {
      title: "Cost Basis",
      dataIndex: "cost_source",
      filters: Object.entries(SOURCE_LABEL).map(([value, s]) => ({ text: s.label, value })),
      onFilter: (v, p) => p.cost_source === v,
      render: (s: CostSource, p) => {
        const meta = SOURCE_LABEL[s];
        const help =
          s === "missing" && p.tally_rate !== null
            ? `Tally's rate of ${rupees(p.tally_rate)} is under 10% of the sale rate, so it isn't used`
            : meta.help;
        return (
          <Tooltip title={help}>
            <Tag color={meta.color}>{meta.label}</Tag>
          </Tooltip>
        );
      },
    },
    { title: "Unit Cost", dataIndex: "unit_cost", align: "right", render: rupees },
    { title: "Cost", dataIndex: "cogs", align: "right", render: money },
    { title: "Direct Costs", dataIndex: "direct_costs", align: "right", render: money },
    {
      title: "Gross Profit",
      dataIndex: "gross_profit",
      align: "right",
      render: money,
      sorter: (a, b) => (a.gross_profit ?? -Infinity) - (b.gross_profit ?? -Infinity),
    },
    {
      title: "Margin",
      dataIndex: "margin_pct",
      align: "right",
      render: (m: number | null) => <MarginText value={m} />,
      sorter: (a, b) => (a.margin_pct ?? -Infinity) - (b.margin_pct ?? -Infinity),
    },
    {
      key: "actions",
      width: 90,
      render: (_, p) => (
        <Button size="small" type={p.cost_source === "missing" ? "primary" : "default"} onClick={() => onSetCost(p)}>
          Set cost
        </Button>
      ),
    },
  ];

  return (
    <Table<ProductProfit>
      rowKey="item"
      size="small"
      loading={loading}
      columns={columns}
      dataSource={data}
      scroll={{ x: "max-content" }}
      pagination={sizeablePagination()}
    />
  );
}
