import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import {
  Button,
  Card,
  Col,
  DatePicker,
  Drawer,
  Empty,
  Input,
  Row,
  Space,
  Statistic,
  Table,
  TreeSelect,
  Typography,
} from "antd";
import type { TableProps } from "antd";
import { ArrowLeftOutlined, SearchOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import type { Dayjs } from "dayjs";
import { useLedgerInvoices, useLedgerSales, useSalesByGroup } from "@/viewmodels/useSales";
import { useStockGroups } from "@/viewmodels/useStock";
import { currentFiscalYear, rangePresets } from "@/lib/fiscalYear";
import { inr } from "@/lib/format";
import { getDescendantGroups } from "@/lib/stockGroups";
import type { LedgerFilters, LedgerInvoiceLine, LedgerSales } from "@/models/sales";
import SalesTrendChart from "@/views/components/charts/SalesTrendChart";

const { Text } = Typography;

const qtyFmt = (v: number) => new Intl.NumberFormat("en-IN").format(v);
const fmtDate = (d: string) => dayjs(d).format("DD MMM YYYY");

interface Invoice {
  voucher_id: string;
  sold_on: string;
  voucher_number: string | null;
  voucher_type: string;
  qty: number;
  /** null when line amounts are withheld (company execs). */
  amount: number | null;
  lines: LedgerInvoiceLine[];
}

/** Fold item lines into one row per voucher, keeping their order. */
const toInvoices = (lines: LedgerInvoiceLine[]): Invoice[] => {
  const byId = new Map<string, Invoice>();
  for (const l of lines) {
    const inv = byId.get(l.voucher_id) ?? {
      voucher_id: l.voucher_id,
      sold_on: l.sold_on,
      voucher_number: l.voucher_number,
      voucher_type: l.voucher_type,
      qty: 0,
      amount: 0,
      lines: [],
    };
    inv.qty += l.qty;
    inv.amount = inv.amount === null || l.amount === null ? null : inv.amount + l.amount;
    inv.lines.push(l);
    byId.set(l.voucher_id, inv);
  }
  return [...byId.values()];
};

function LedgerDetail({
  ledger,
  filters,
  groups,
}: {
  ledger: LedgerSales;
  filters: LedgerFilters;
  groups: Set<string> | null;
}) {
  const { data: lines = [], isLoading } = useLedgerInvoices(ledger.party_name, filters);
  const { data: groupSales = [] } = useSalesByGroup({
    from_date: filters.from_date,
    to_date: filters.to_date,
    party: ledger.party_name,
  });
  const invoices = useMemo(() => toInvoices(lines), [lines]);
  const trend = groups ? groupSales.filter((g) => groups.has(g.stock_group)) : groupSales;
  const showAmounts = lines.every((l) => l.amount !== null);

  const columns: TableProps<Invoice>["columns"] = [
    { title: "Date", dataIndex: "sold_on", render: fmtDate, width: 120 },
    { title: "Voucher No.", dataIndex: "voucher_number", render: (v: string | null) => v ?? "—" },
    { title: "Type", dataIndex: "voucher_type" },
    { title: "Items", key: "items", align: "right", render: (_, i) => i.lines.length },
    { title: "Qty", dataIndex: "qty", align: "right", render: qtyFmt },
    ...(showAmounts
      ? [{ title: "Amount", dataIndex: "amount", align: "right" as const, render: (v: number) => inr(v) }]
      : []),
  ];

  const lineColumns: TableProps<LedgerInvoiceLine>["columns"] = [
    { title: "Item", dataIndex: "item" },
    { title: "Group", dataIndex: "stock_group", render: (g: string | null) => g ?? "—" },
    { title: "Qty", dataIndex: "qty", align: "right", render: qtyFmt },
    ...(showAmounts
      ? [{ title: "Amount", dataIndex: "amount", align: "right" as const, render: (v: number) => inr(v) }]
      : []),
  ];

  return (
    <>
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        {[
          { title: "Sales", value: inr(ledger.sold_amount) },
          { title: "Quantity", value: qtyFmt(ledger.sold_qty) },
          { title: "Invoices", value: ledger.invoice_count },
          { title: "Last Sale", value: fmtDate(ledger.last_sale) },
        ].map((k) => (
          <Col key={k.title} xs={12} md={6}>
            <Card size="small">
              <Statistic title={k.title} value={k.value} />
            </Card>
          </Col>
        ))}
      </Row>

      <Card size="small" title="Monthly sales by group" style={{ marginBottom: 16 }}>
        <SalesTrendChart data={trend} />
      </Card>

      <Card size="small" title={`Invoices (${invoices.length})`}>
        <Table<Invoice>
          rowKey="voucher_id"
          size="small"
          loading={isLoading}
          columns={columns}
          dataSource={invoices}
          pagination={{ pageSize: 20, hideOnSinglePage: true }}
          expandable={{
            expandedRowRender: (inv) => (
              <Table<LedgerInvoiceLine>
                rowKey={(l) => `${l.voucher_id}|${l.item}`}
                size="small"
                columns={lineColumns}
                dataSource={inv.lines}
                pagination={false}
              />
            ),
          }}
        />
      </Card>
    </>
  );
}

export default function SalesByLedger() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const selected = params.get("ledger");

  const [search, setSearch] = useState("");
  const [selectedGroup, setSelectedGroup] = useState<string | undefined>();
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs] | null>(currentFiscalYear);

  const { data: groups = [] } = useStockGroups();
  const descendants = useMemo(
    () => (selectedGroup ? getDescendantGroups(groups, selectedGroup) : null),
    [groups, selectedGroup],
  );

  const filters = useMemo<LedgerFilters>(
    () => ({
      ...(dateRange && {
        from_date: dateRange[0].startOf("month").format("YYYY-MM-DD"),
        to_date: dateRange[1].endOf("month").format("YYYY-MM-DD"),
      }),
      ...(descendants && { stock_group: [...descendants] }),
    }),
    [dateRange, descendants],
  );

  const { data: ledgers = [], isLoading } = useLedgerSales(filters);

  const q = search.trim().toLowerCase();
  const matching = q ? ledgers.filter((l) => l.party_name.toLowerCase().includes(q)) : ledgers;
  const total = matching.reduce(
    (t, l) => ({
      amount: t.amount + l.sold_amount,
      qty: t.qty + l.sold_qty,
      invoices: t.invoices + l.invoice_count,
    }),
    { amount: 0, qty: 0, invoices: 0 },
  );
  const selectedLedger = ledgers.find((l) => l.party_name === selected) ?? null;

  const open = (party: string | null) =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p);
        if (party) next.set("ledger", party);
        else next.delete("ledger");
        return next;
      },
      { replace: !party },
    );

  const columns: TableProps<LedgerSales>["columns"] = [
    {
      title: "Ledger",
      dataIndex: "party_name",
      sorter: (a, b) => a.party_name.localeCompare(b.party_name),
      render: (name: string) => <Text strong>{name}</Text>,
    },
    {
      title: "Sales",
      dataIndex: "sold_amount",
      align: "right",
      defaultSortOrder: "descend",
      sorter: (a, b) => a.sold_amount - b.sold_amount,
      render: inr,
    },
    { title: "Qty", dataIndex: "sold_qty", align: "right", sorter: (a, b) => a.sold_qty - b.sold_qty, render: qtyFmt },
    {
      title: "Invoices",
      dataIndex: "invoice_count",
      align: "right",
      sorter: (a, b) => a.invoice_count - b.invoice_count,
    },
    { title: "Items", dataIndex: "item_count", align: "right", sorter: (a, b) => a.item_count - b.item_count },
    {
      title: "Last Sale",
      dataIndex: "last_sale",
      sorter: (a, b) => a.last_sale.localeCompare(b.last_sale),
      render: fmtDate,
    },
  ];

  return (
    <div style={{ padding: 24 }}>
      <Card
        title={
          <Space>
            <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate("/sales")} aria-label="Back to Sales" />
            Sales by Ledger
          </Space>
        }
        extra={
          <Space wrap>
            <TreeSelect
              treeDataSimpleMode
              allowClear
              showSearch
              placeholder="All categories"
              style={{ width: 220 }}
              treeData={groups.map((g) => ({ id: g.name, pId: g.parent ?? null, title: g.name, value: g.name }))}
              value={selectedGroup}
              onChange={setSelectedGroup}
              treeNodeFilterProp="title"
            />
            <DatePicker.RangePicker
              picker="month"
              presets={rangePresets()}
              value={dateRange}
              onChange={(dates) =>
                setDateRange(dates && dates[0] && dates[1] ? [dates[0], dates[1]] : null)
              }
              allowClear
            />
          </Space>
        }
      >
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="Search ledger name…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ maxWidth: 360, marginBottom: 16 }}
          aria-label="Search ledger"
        />

        <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
          {[
            { title: "Ledgers", value: matching.length },
            { title: "Total Sales", value: inr(total.amount) },
            { title: "Quantity", value: qtyFmt(total.qty) },
            { title: "Invoices", value: total.invoices },
          ].map((k) => (
            <Col key={k.title} xs={12} md={6}>
              <Card size="small">
                <Statistic title={k.title} value={k.value} />
              </Card>
            </Col>
          ))}
        </Row>

        <Table<LedgerSales>
          rowKey="party_name"
          size="middle"
          loading={isLoading}
          columns={columns}
          dataSource={matching}
          pagination={{ pageSize: 25, showSizeChanger: true, hideOnSinglePage: true }}
          onRow={(l) => ({ onClick: () => open(l.party_name), style: { cursor: "pointer" } })}
          locale={{ emptyText: <Empty description="No sales for these filters" /> }}
        />
      </Card>

      <Drawer
        title={selected}
        width={Math.min(1000, window.innerWidth)}
        open={!!selected}
        onClose={() => open(null)}
        destroyOnHidden
      >
        {selectedLedger ? (
          <LedgerDetail ledger={selectedLedger} filters={filters} groups={descendants} />
        ) : (
          !isLoading && <Empty description="No sales for this ledger in the selected period" />
        )}
      </Drawer>
    </div>
  );
}
