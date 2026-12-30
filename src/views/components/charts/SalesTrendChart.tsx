import ReactECharts from "echarts-for-react";
import type { GroupSales } from "@/models/sales";
import dayjs from "dayjs";
import { inr, inrAxis } from "@/lib/format";
import type { QtyView } from "@/viewmodels/useQtyMode";

interface Props {
  data: GroupSales[];
  /** Value or quantity; rupees when left out. */
  view?: QtyView;
}

export default function SalesTrendChart({ data, view }: Props) {
  const metric = (d: GroupSales) => (view ? view.pick(d.sold_amount, d.sold_qty) : d.sold_amount);
  const groups = [...new Set(data.map((d) => d.stock_group))];
  const months = [
    ...new Set(
      [...data]
        .sort((a, b) => dayjs(a.month).valueOf() - dayjs(b.month).valueOf())
        .map((d) => dayjs(d.month).format("MMM YY"))
    ),
  ];

  const series = groups.map((group) => ({
    name: group,
    type: "bar" as const,
    stack: "total",
    data: months.map((m) => {
      const row = data.find(
        (d) => d.stock_group === group && dayjs(d.month).format("MMM YY") === m
      );
      return row ? metric(row) : 0;
    }),
  }));

  const option = {
    tooltip: {
      trigger: "axis",
      axisPointer: { type: "shadow" },
      valueFormatter: (v: number) => (view ? view.fmt(v) : inr(v)),
    },
    legend: { top: 0, type: "scroll" },
    grid: { left: 60, right: 20, top: 40, bottom: 70 },
    xAxis: { type: "category", data: months, axisLabel: { rotate: 45 } },
    yAxis: {
      type: "value",
      name: view && !view.isValue ? view.unit : undefined,
      axisLabel: { formatter: view ? view.axis : inrAxis },
    },
    dataZoom: [
      { type: "inside", xAxisIndex: 0 },
      { type: "slider", xAxisIndex: 0, bottom: 8, height: 18 },
    ],
    series,
  };

  return <ReactECharts option={option} notMerge style={{ height: 420 }} />;
}
