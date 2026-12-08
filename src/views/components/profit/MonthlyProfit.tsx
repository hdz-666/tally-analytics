import ReactECharts from "echarts-for-react";
import { Table, Typography } from "antd";
import type { TableProps } from "antd";
import dayjs from "dayjs";
import type { MonthlyProfit as Row } from "@/models/profit";
import { inr, inrAxis } from "@/lib/format";
import { MarginText } from "./ProductProfitTable";

const { Text } = Typography;

const margin = (profit: number, sales: number) => (sales ? (profit / sales) * 100 : null);

/** Gross vs net profit per month, plus the full monthly P&L table.
 * showNet is off when a category is selected: overheads and loan interest
 * are company-wide, so they can't be charged to one category. */
export default function MonthlyProfit({ data, loading, showNet }: { data: Row[]; loading: boolean; showNet: boolean }) {
  const months = data.map((r) => dayjs(r.month).format("MMM YY"));
  const bar = (name: string, color: string, values: number[]) => ({
    name,
    type: "bar" as const,
    data: values,
    barMaxWidth: 28,
    itemStyle: { color, borderRadius: [4, 4, 0, 0] },
  });

  const option = {
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: inr },
    legend: { bottom: 0 },
    grid: { left: 60, right: 20, top: 20, bottom: 40 },
    xAxis: { type: "category", data: months },
    yAxis: { type: "value", axisLabel: { formatter: inrAxis }, splitLine: { lineStyle: { opacity: 0.4 } } },
    series: [
      bar("Gross profit", "#2a78d6", data.map((r) => r.gross_profit)),
      ...(showNet ? [bar("Net profit", "#eb6834", data.map((r) => r.net_profit))] : []),
    ],
  };

  const columns: TableProps<Row>["columns"] = [
    { title: "Month", dataIndex: "month", render: (m: string) => dayjs(m).format("MMM YYYY") },
    { title: "Sales", dataIndex: "sales", align: "right", render: inr },
    { title: "Cost", dataIndex: "cogs", align: "right", render: inr },
    { title: "Direct Costs", dataIndex: "direct_costs", align: "right", render: inr },
    {
      title: "Gross Profit",
      dataIndex: "gross_profit",
      align: "right",
      render: (v: number) => <Text strong>{inr(v)}</Text>,
    },
    {
      title: "GP %",
      key: "gp_pct",
      align: "right",
      render: (_, r) => <MarginText value={margin(r.gross_profit, r.costed_sales)} />,
    },
    ...(showNet
      ? [
          { title: "Overheads", dataIndex: "overheads", align: "right" as const, render: inr },
          { title: "Loan Interest", dataIndex: "loan_interest", align: "right" as const, render: inr },
          {
            title: "Net Profit",
            dataIndex: "net_profit",
            align: "right" as const,
            render: (v: number) => <Text strong style={{ color: v < 0 ? "#cf1322" : undefined }}>{inr(v)}</Text>,
          },
        ]
      : []),
  ];

  const sum = (k: keyof Row) => data.reduce((t, r) => t + (r[k] as number), 0);
  const cells = [
    sum("sales"),
    sum("cogs"),
    sum("direct_costs"),
    sum("gross_profit"),
    null,
    ...(showNet ? [sum("overheads"), sum("loan_interest"), sum("net_profit")] : []),
  ];

  return (
    <>
      <ReactECharts option={option} notMerge style={{ height: 320, marginBottom: 16 }} />
      <Table<Row>
        rowKey="month"
        size="small"
        loading={loading}
        columns={columns}
        dataSource={data}
        pagination={false}
        scroll={{ x: "max-content" }}
        summary={() =>
          data.length ? (
            <Table.Summary.Row>
              <Table.Summary.Cell index={0}>
                <Text strong>Total</Text>
              </Table.Summary.Cell>
              {cells.map((v, i) => (
                <Table.Summary.Cell key={i} index={i + 1} align="right">
                  {v === null ? (
                    <MarginText value={margin(sum("gross_profit"), sum("costed_sales"))} />
                  ) : (
                    <Text strong>{inr(v)}</Text>
                  )}
                </Table.Summary.Cell>
              ))}
            </Table.Summary.Row>
          ) : null
        }
      />
    </>
  );
}
