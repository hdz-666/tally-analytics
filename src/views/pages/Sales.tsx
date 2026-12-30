import { BRAND } from "@/lib/theme";
import { useState, useMemo } from "react";
import { Button, Card, Row, Col, DatePicker, Space, Statistic, Tooltip } from "antd";
import { ArrowUpOutlined, ArrowDownOutlined, UnorderedListOutlined } from "@ant-design/icons";
import { useNavigate } from "react-router";
import dayjs from "dayjs";
import type { Dayjs } from "dayjs";
import ReactECharts from "echarts-for-react";
import { useSalesByGroup, useMonthlySales } from "@/viewmodels/useSales";
import { currentFiscalYear, rangePresets } from "@/lib/fiscalYear";
import { useStockGroups } from "@/viewmodels/useStock";
import { useQtyMode } from "@/viewmodels/useQtyMode";
import QtyModeSwitch from "@/views/components/filters/QtyModeSwitch";
import { categoryLabel, scopeOf } from "@/lib/stockGroups";
import SalesTrendChart from "@/views/components/charts/SalesTrendChart";
import CategorySelect from "@/views/components/filters/CategorySelect";

export default function Sales() {
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs] | null>(currentFiscalYear);
  const [selectedGroups, setSelectedGroups] = useState<string[]>([]);
  const navigate = useNavigate();

  const { data: groups = [] } = useStockGroups();
  const qv = useQtyMode();
  const { pick } = qv;
  const fmt = qv.fmt;

  const dateParams = useMemo(
    () => ({
      ...(dateRange && {
        from_date: dateRange[0].startOf("month").format("YYYY-MM-DD"),
        to_date: dateRange[1].endOf("month").format("YYYY-MM-DD"),
      }),
      qty_unit: qv.qtyUnit,
    }),
    [dateRange, qv.qtyUnit],
  );

  const { data: groupSales = [] } = useSalesByGroup(dateParams);
  const { data: allMonthly = [] } = useMonthlySales(dateParams);

  // Descendant groups for client-side filtering
  const descendantGroups = useMemo(
    () => scopeOf(groups, selectedGroups),
    [groups, selectedGroups]
  );

  const filteredGroupSales = useMemo(
    () =>
      descendantGroups
        ? groupSales.filter((d) => descendantGroups.has(d.stock_group))
        : groupSales,
    [groupSales, descendantGroups]
  );

  const filteredMonthly = useMemo(
    () =>
      descendantGroups
        ? allMonthly.filter((d) => d.stock_group && descendantGroups.has(d.stock_group))
        : allMonthly,
    [allMonthly, descendantGroups]
  );

  // KPI metrics for the selected group (or all groups) over the selected range
  const kpis = useMemo(() => {
    const byMonth = new Map<string, number>();
    const byItem = new Map<string, number>();
    let totalAmount = 0;
    let totalQty = 0;
    for (const row of filteredMonthly) {
      const m = dayjs(row.month).format("YYYY-MM");
      const v = pick(row.sold_amount, row.sold_qty);
      byMonth.set(m, (byMonth.get(m) ?? 0) + v);
      byItem.set(row.item, (byItem.get(row.item) ?? 0) + v);
      totalAmount += v;
      totalQty += row.sold_qty;
    }
    const overallAmount = allMonthly.reduce((sum, r) => sum + pick(r.sold_amount, r.sold_qty), 0);

    const months = [...byMonth.keys()].sort();
    const lastKey = months[months.length - 1];
    const prevKey = months[months.length - 2];
    const lastAmount = lastKey ? byMonth.get(lastKey)! : 0;
    const prevAmount = prevKey ? byMonth.get(prevKey)! : 0;
    const momPct = prevAmount > 0 ? ((lastAmount - prevAmount) / prevAmount) * 100 : null;

    const bestMonth = [...byMonth.entries()].sort((a, b) => b[1] - a[1])[0];
    const topItem = [...byItem.entries()].sort((a, b) => b[1] - a[1])[0];

    return {
      totalAmount,
      totalQty,
      avgMonthly: months.length ? totalAmount / months.length : 0,
      sharePct: overallAmount > 0 ? (totalAmount / overallAmount) * 100 : 0,
      lastLabel: lastKey ? dayjs(lastKey).format("MMM YY") : "—",
      prevLabel: prevKey ? dayjs(prevKey).format("MMM YY") : null,
      lastAmount,
      momPct,
      bestMonth: bestMonth
        ? { label: dayjs(bestMonth[0]).format("MMM YY"), amount: bestMonth[1] }
        : null,
      topItem: topItem
        ? { name: topItem[0], amount: topItem[1], pct: totalAmount > 0 ? (topItem[1] / totalAmount) * 100 : 0 }
        : null,
      activeItems: byItem.size,
    };
  }, [filteredMonthly, allMonthly, pick]);

  // Top 30 items by total sales — used for both the trend chart and the bar chart
  const top30 = useMemo(() => {
    const totals = new Map<string, number>();
    for (const row of filteredMonthly) {
      totals.set(row.item, (totals.get(row.item) ?? 0) + pick(row.sold_amount, row.sold_qty));
    }
    return [...totals.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 30)
      .map(([item, total_amount]) => ({ item, total_amount }));
  }, [filteredMonthly, pick]);

  const topTrendItems = useMemo(() => top30.map((r) => r.item), [top30]);

  // Keyed "YYYY-MM" so they sort as text; labels are formatted for display.
  const trendMonths = useMemo(
    () => [...new Set(filteredMonthly.map((d) => dayjs(d.month).format("YYYY-MM")))].sort(),
    [filteredMonthly]
  );

  const trendOption = useMemo(
    () => ({
      tooltip: {
        trigger: "axis",
        formatter: (params: any[]) =>
          [
            params[0].axisValue,
            ...params.map((p: any) => `${p.marker}${p.seriesName}: ${fmt(p.value ?? 0)}`),
          ].join("<br/>"),
      },
      legend: { type: "scroll", bottom: 30 },
      grid: { left: 70, right: 20, top: 20, bottom: 80 },
      xAxis: {
        type: "category",
        data: trendMonths.map((m) => dayjs(m).format("MMM YY")),
        axisLabel: { rotate: 45 },
      },
      yAxis: {
        type: "value",
        name: qv.isValue ? undefined : qv.unit,
        axisLabel: {
          formatter: qv.axis,
        },
      },
      dataZoom: [
        { type: "inside", xAxisIndex: 0 },
        { type: "slider", xAxisIndex: 0, bottom: 8, height: 18 },
      ],
      series: topTrendItems.map((item) => ({
        name: item,
        type: "line",
        smooth: true,
        data: trendMonths.map((m) => {
          const row = filteredMonthly.find(
            (d) => d.item === item && dayjs(d.month).format("YYYY-MM") === m
          );
          return row ? pick(row.sold_amount, row.sold_qty) : 0;
        }),
      })),
    }),
    [trendMonths, topTrendItems, filteredMonthly, pick, fmt, qv.axis, qv.isValue, qv.unit]
  );

  const topMoverOption = useMemo(
    () => ({
      tooltip: {
        trigger: "axis",
        formatter: (params: any[]) =>
          `${params[0].axisValue}<br/>${params[0].marker}${fmt(params[0].value)}`,
      },
      grid: { left: 60, right: 20, top: 20, bottom: 100 },
      xAxis: {
        type: "category",
        data: top30.map((m) => m.item),
        axisLabel: { rotate: 45, interval: 0, fontSize: 11 },
      },
      yAxis: {
        type: "value",
        name: qv.isValue ? undefined : qv.unit,
        axisLabel: {
          formatter: qv.axis,
        },
      },
      dataZoom: [
        { type: "inside", xAxisIndex: 0 },
        { type: "slider", xAxisIndex: 0, bottom: 8, height: 18 },
      ],
      series: [
        {
          type: "bar",
          data: top30.map((m) => m.total_amount),
          itemStyle: { color: BRAND },
          label: {
            show: true,
            position: "top",
            formatter: (p: any) => fmt(p.value),
            fontSize: 10,
          },
        },
      ],
    }),
    [top30, fmt, qv.axis, qv.isValue, qv.unit]
  );

  const filters = (
    <Space wrap>
      <QtyModeSwitch view={qv} />
      <CategorySelect groups={groups} value={selectedGroups} onChange={setSelectedGroups} />
      <DatePicker.RangePicker
        picker="month"
        presets={rangePresets()}
        value={dateRange}
        onChange={(dates) => {
          if (dates && dates[0] && dates[1]) setDateRange([dates[0], dates[1]]);
          else setDateRange(null);
        }}
        allowClear
      />
    </Space>
  );

  return (
    <div className="page">
      <Row justify="end" style={{ marginBottom: 16 }}>
        <Button icon={<UnorderedListOutlined />} onClick={() => navigate("/sales/ledgers")}>
          Sales by Ledger
        </Button>
      </Row>
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={
                `${qv.isValue ? "Total Sales" : `Quantity Sold (${qv.unit})`}${
                  selectedGroups.length ? ` — ${categoryLabel(selectedGroups)}` : ""
                }`
              }
              value={fmt(kpis.totalAmount)}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title={`Quantity Sold (${qv.unit})`} value={kpis.totalQty} precision={0} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title={qv.isValue ? "Avg Monthly Sales" : "Avg Monthly Quantity"} value={fmt(Math.round(kpis.avgMonthly))} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={qv.isValue ? "Share of All Sales" : "Share of All Quantity"}
              value={kpis.sharePct}
              precision={1}
              suffix="%"
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={
                kpis.prevLabel
                  ? `${kpis.lastLabel} Sales (vs ${kpis.prevLabel})`
                  : `${kpis.lastLabel} Sales`
              }
              value={fmt(kpis.lastAmount)}
              suffix={
                kpis.momPct !== null && (
                  <span
                    style={{
                      fontSize: 14,
                      marginLeft: 8,
                      color: kpis.momPct >= 0 ? "#3f8600" : "#cf1322",
                    }}
                  >
                    {kpis.momPct >= 0 ? <ArrowUpOutlined /> : <ArrowDownOutlined />}
                    {Math.abs(kpis.momPct).toFixed(1)}%
                  </span>
                )
              }
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={kpis.bestMonth ? `Best Month (${kpis.bestMonth.label})` : "Best Month"}
              value={kpis.bestMonth ? fmt(kpis.bestMonth.amount) : "—"}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={
                kpis.topItem
                  ? `Top Item (${kpis.topItem.pct.toFixed(1)}% of sales)`
                  : "Top Item"
              }
              value={kpis.topItem?.name ?? "—"}
              formatter={(v) => (
                <Tooltip title={String(v)}>
                  <div
                    style={{
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      fontSize: 18,
                    }}
                  >
                    {v}
                  </div>
                </Tooltip>
              )}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title="Items Sold" value={kpis.activeItems} />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col span={24}>
          <Card title="Sales Trend by Group" extra={filters}>
            <SalesTrendChart data={filteredGroupSales} view={qv} />
          </Card>
        </Col>

        <Col span={24}>
          <Card title={`Monthly ${qv.isValue ? "Sales" : "Quantity"} Trend — Top 30 Items`} extra={filters}>
            <ReactECharts option={trendOption} notMerge style={{ height: 400 }} />
          </Card>
        </Col>

        <Col span={24}>
          <Card title={`Top 30 Moving Items (by ${qv.isValue ? "Value" : `Qty, ${qv.unit}`})`} extra={filters}>
            <ReactECharts option={topMoverOption} notMerge style={{ height: 360 }} />
          </Card>
        </Col>
      </Row>
    </div>
  );
}
