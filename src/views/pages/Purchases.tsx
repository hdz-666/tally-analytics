import { sizeablePagination } from "@/lib/pagination";
import { useMemo, useState } from "react";
import { Card, Col, Empty, Input, Row, Space, Statistic, Table, Tabs, Typography } from "antd";
import type { TableProps } from "antd";
import { SearchOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import {
  usePurchaseItems,
  usePurchaseSuppliers,
  usePurchasesByGroup,
} from "@/viewmodels/usePurchases";
import { usePeriodFilters } from "@/viewmodels/usePeriodFilters";
import { inr } from "@/lib/format";
import type { ItemPurchases, SupplierPurchases } from "@/models/purchases";
import type { GroupSales } from "@/models/sales";
import SalesTrendChart from "@/views/components/charts/SalesTrendChart";
import PeriodFilterBar from "@/views/components/filters/PeriodFilterBar";
import QtyModeSwitch from "@/views/components/filters/QtyModeSwitch";
import { useQtyMode } from "@/viewmodels/useQtyMode";

const { Text } = Typography;

const qtyFmt = (v: number) => new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(v);
const fmtDate = (d: string) => dayjs(d).format("DD MMM YYYY");
const rateFmt = (v: number | null) =>
  v === null ? "—" : `₹${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(v)}`;

interface CategoryRow {
  stock_group: string;
  purchased_qty: number;
  purchased_amount: number;
  share: number;
}

const matches = (q: string, ...fields: (string | null)[]) =>
  !q || fields.some((f) => f?.toLowerCase().includes(q));

export default function Purchases() {
  const { dateRange, setDateRange, categories: picked, setCategories, groups, filters: period } =
    usePeriodFilters();
  const [search, setSearch] = useState("");
  const qv = useQtyMode();
  const filters = useMemo(
    () => ({ ...period, ...(qv.qtyUnit && { qty_unit: qv.qtyUnit }) }),
    [period, qv.qtyUnit],
  );
  const dflt = (forValue: boolean) => (qv.isValue === forValue ? ("descend" as const) : undefined);

  const { data: byGroup = [], isLoading: groupsLoading } = usePurchasesByGroup(filters);
  const { data: suppliers = [], isLoading: suppliersLoading } = usePurchaseSuppliers(filters);
  const { data: items = [], isLoading: itemsLoading } = usePurchaseItems(filters);

  // The chart is shared with Sales, which names its fields sold_*.
  const chartData = useMemo<GroupSales[]>(
    () =>
      byGroup.map((g) => ({
        month: g.month,
        stock_group: g.stock_group,
        sold_qty: g.purchased_qty,
        sold_amount: g.purchased_amount,
      })),
    [byGroup],
  );

  const total = byGroup.reduce((t, g) => t + g.purchased_amount, 0);
  const totalQty = byGroup.reduce((t, g) => t + g.purchased_qty, 0);
  const invoices = suppliers.reduce((t, s) => t + s.invoice_count, 0);

  const categories = useMemo<CategoryRow[]>(() => {
    const map = new Map<string, CategoryRow>();
    for (const g of byGroup) {
      const row = map.get(g.stock_group) ?? {
        stock_group: g.stock_group,
        purchased_qty: 0,
        purchased_amount: 0,
        share: 0,
      };
      row.purchased_qty += g.purchased_qty;
      row.purchased_amount += g.purchased_amount;
      map.set(g.stock_group, row);
    }
    // Share of value, or of quantity when showing quantities.
    const whole = qv.isValue ? total : totalQty;
    const of = (r: CategoryRow) => qv.pick(r.purchased_amount, r.purchased_qty);
    return [...map.values()]
      .map((r) => ({ ...r, share: whole ? (of(r) / whole) * 100 : 0 }))
      .sort((a, b) => of(b) - of(a));
  }, [byGroup, total, totalQty, qv]);

  const q = search.trim().toLowerCase();

  const supplierColumns: TableProps<SupplierPurchases>["columns"] = [
    {
      title: "Supplier",
      dataIndex: "party_name",
      sorter: (a, b) => a.party_name.localeCompare(b.party_name),
      render: (n: string) => <Text strong>{n}</Text>,
    },
    {
      title: "Purchases",
      dataIndex: "purchased_amount",
      align: "right",
      defaultSortOrder: dflt(true),
      sorter: (a, b) => a.purchased_amount - b.purchased_amount,
      render: inr,
    },
    { title: `Qty (${qv.unit})`, dataIndex: "purchased_qty", align: "right", render: qtyFmt,
      defaultSortOrder: dflt(false), sorter: (a, b) => a.purchased_qty - b.purchased_qty },
    { title: "Invoices", dataIndex: "invoice_count", align: "right",
      sorter: (a, b) => a.invoice_count - b.invoice_count },
    { title: "Items", dataIndex: "item_count", align: "right",
      sorter: (a, b) => a.item_count - b.item_count },
    { title: "Last Purchase", dataIndex: "last_purchase", render: fmtDate,
      sorter: (a, b) => a.last_purchase.localeCompare(b.last_purchase) },
  ];

  const itemColumns: TableProps<ItemPurchases>["columns"] = [
    { title: "Item", dataIndex: "item", sorter: (a, b) => a.item.localeCompare(b.item) },
    { title: "Category", dataIndex: "stock_group", render: (g: string | null) => g ?? "—" },
    {
      title: "Purchases",
      dataIndex: "purchased_amount",
      align: "right",
      defaultSortOrder: dflt(true),
      sorter: (a, b) => a.purchased_amount - b.purchased_amount,
      render: inr,
    },
    { title: `Qty (${qv.unit})`, dataIndex: "purchased_qty", align: "right", render: qtyFmt,
      defaultSortOrder: dflt(false), sorter: (a, b) => a.purchased_qty - b.purchased_qty },
    { title: `Avg Rate (₹/${qv.unit})`, dataIndex: "avg_rate", align: "right", render: rateFmt,
      sorter: (a, b) => (a.avg_rate ?? 0) - (b.avg_rate ?? 0) },
    { title: "Invoices", dataIndex: "invoice_count", align: "right" },
    { title: "Last Purchase", dataIndex: "last_purchase", render: fmtDate,
      sorter: (a, b) => a.last_purchase.localeCompare(b.last_purchase) },
  ];

  const categoryColumns: TableProps<CategoryRow>["columns"] = [
    { title: "Category", dataIndex: "stock_group" },
    { title: "Purchases", dataIndex: "purchased_amount", align: "right", render: inr,
      sorter: (a, b) => a.purchased_amount - b.purchased_amount, defaultSortOrder: dflt(true) },
    { title: `Qty (${qv.unit})`, dataIndex: "purchased_qty", align: "right", render: qtyFmt,
      sorter: (a, b) => a.purchased_qty - b.purchased_qty, defaultSortOrder: dflt(false) },
    { title: "Share", dataIndex: "share", align: "right", render: (v: number) => `${v.toFixed(1)}%` },
  ];

  const empty = <Empty description="No purchases for these filters" />;
  const searchBox = (placeholder: string) => (
    <Input
      allowClear
      prefix={<SearchOutlined />}
      placeholder={placeholder}
      value={search}
      onChange={(e) => setSearch(e.target.value)}
      style={{ maxWidth: 360, marginBottom: 16 }}
      aria-label="Search purchases"
    />
  );

  return (
    <div className="page">
      <Card
        title="Purchases"
        extra={
          <Space wrap>
          <QtyModeSwitch view={qv} />
          <PeriodFilterBar
            groups={groups}
            categories={picked}
            onCategories={setCategories}
            dateRange={dateRange}
            onDateRange={setDateRange}
          />
          </Space>
        }
      >
        <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
          {[
            { title: "Purchases (before tax)", value: inr(total) },
            { title: `Quantity (${qv.unit})`, value: qtyFmt(totalQty) },
            { title: "Suppliers", value: suppliers.length },
            { title: "Invoices", value: invoices },
          ].map((k) => (
            <Col key={k.title} xs={12} md={6}>
              <Card size="small">
                <Statistic title={k.title} value={k.value} loading={groupsLoading} />
              </Card>
            </Col>
          ))}
        </Row>

        <Card
          size="small"
          title={`Monthly purchases by category${qv.isValue ? "" : ` (${qv.unit})`}`}
          style={{ marginBottom: 16 }}
        >
          {chartData.length ? <SalesTrendChart data={chartData} view={qv} /> : empty}
        </Card>

        <Tabs
          onChange={() => setSearch("")}
          items={[
            {
              key: "suppliers",
              label: "By Supplier",
              children: (
                <>
                  {searchBox("Search supplier…")}
                  <Table<SupplierPurchases>
                    rowKey="party_name"
                    loading={suppliersLoading}
                    columns={supplierColumns}
                    dataSource={suppliers.filter((s) => matches(q, s.party_name))}
                    pagination={sizeablePagination()}
                    locale={{ emptyText: empty }}
                  />
                </>
              ),
            },
            {
              key: "items",
              label: "By Item",
              children: (
                <>
                  {searchBox("Search item…")}
                  <Table<ItemPurchases>
                    rowKey={(r) => `${r.item}|${r.stock_group}`}
                    loading={itemsLoading}
                    columns={itemColumns}
                    dataSource={items.filter((i) => matches(q, i.item, i.stock_group))}
                    pagination={sizeablePagination()}
                    locale={{ emptyText: empty }}
                  />
                </>
              ),
            },
            {
              key: "categories",
              label: "By Category",
              children: (
                <Table<CategoryRow>
                  rowKey="stock_group"
                  loading={groupsLoading}
                  columns={categoryColumns}
                  dataSource={categories}
                  pagination={sizeablePagination()}
                  locale={{ emptyText: empty }}
                />
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
}
