import { useMemo, useState } from "react";
import { Alert, Button, Card, Col, Input, Row, Space, Statistic, Table, Tabs, TreeSelect, Typography } from "antd";
import type { TableProps } from "antd";
import { SearchOutlined } from "@ant-design/icons";
import { useProfitReport } from "@/viewmodels/useProfit";
import { usePeriodFilters } from "@/viewmodels/usePeriodFilters";
import { inr } from "@/lib/format";
import { sizeablePagination } from "@/lib/pagination";
import { getDescendantGroups } from "@/lib/stockGroups";
import type { ProductProfit } from "@/models/profit";
import PeriodFilterBar, { groupTreeData } from "@/views/components/filters/PeriodFilterBar";
import ProductProfitTable, { MarginText } from "@/views/components/profit/ProductProfitTable";
import MonthlyProfit from "@/views/components/profit/MonthlyProfit";
import ProfitSettings, { type CostPriceDraft } from "@/views/components/profit/ProfitSettings";

const { Text } = Typography;

interface CategoryRow {
  stock_group: string;
  products: number;
  sales: number;
  costed_sales: number;
  cogs: number;
  direct_costs: number;
  gross_profit: number;
  uncosted_sales: number;
}

const byCategory = (products: ProductProfit[]): CategoryRow[] => {
  const map = new Map<string, CategoryRow>();
  for (const p of products) {
    const key = p.stock_group ?? UNCATEGORISED;
    const row = map.get(key) ?? {
      stock_group: key,
      products: 0,
      sales: 0,
      costed_sales: 0,
      cogs: 0,
      direct_costs: 0,
      gross_profit: 0,
      uncosted_sales: 0,
    };
    row.products += 1;
    row.sales += p.sales;
    if (p.gross_profit === null) {
      row.uncosted_sales += p.sales;
    } else {
      row.costed_sales += p.sales;
      row.cogs += p.cogs ?? 0;
      row.direct_costs += p.direct_costs ?? 0;
      row.gross_profit += p.gross_profit;
    }
    map.set(key, row);
  }
  return [...map.values()].sort((a, b) => b.sales - a.sales);
};

const pctOf = (part: number, whole: number) => (whole ? (part / whole) * 100 : null);

const UNCATEGORISED = "Uncategorised";

export default function GrossProfit() {
  const { dateRange, setDateRange, category, setCategory, groups, filters } = usePeriodFilters();
  const { data, isLoading, isError } = useProfitReport(filters);
  const [tab, setTab] = useState("products");
  const [search, setSearch] = useState("");
  // Products tab drill-down: a category and everything nested under it.
  // Separate from the page-level filter, which reloads the whole report.
  const [productCategory, setProductCategory] = useState<string | undefined>();
  const [costDraft, setCostDraft] = useState<CostPriceDraft | null>(null);

  const products = useMemo(() => data?.products ?? [], [data]);
  const monthly = data?.monthly ?? [];
  const categories = useMemo(() => byCategory(products), [products]);
  // A category view leaves out fixed overheads and loans (company-wide);
  // % of sales overheads and interest still apply.
  const categoryView = !!category;

  const sum = (k: "sales" | "costed_sales" | "cogs" | "direct_costs" | "gross_profit" | "overheads" | "loan_interest" | "net_profit") =>
    monthly.reduce((t, r) => t + r[k], 0);
  const uncosted = products.filter((p) => p.cost_source === "missing");
  const uncostedSales = uncosted.reduce((t, p) => t + p.sales, 0);
  const gp = sum("gross_profit");

  const productGroups = useMemo(
    () =>
      productCategory && productCategory !== UNCATEGORISED
        ? getDescendantGroups(groups, productCategory)
        : null,
    [groups, productCategory],
  );
  const q = search.trim().toLowerCase();
  const shown = useMemo(
    () =>
      products.filter(
        (p) =>
          (!productCategory ||
            (productCategory === UNCATEGORISED
              ? !p.stock_group
              : !!p.stock_group && productGroups!.has(p.stock_group))) &&
          (!q || p.item.toLowerCase().includes(q) || !!p.stock_group?.toLowerCase().includes(q)),
      ),
    [products, productCategory, productGroups, q],
  );
  const shownTotals = useMemo(() => {
    const t = { sales: 0, costed: 0, gp: 0 };
    for (const p of shown) {
      t.sales += p.sales;
      if (p.gross_profit !== null) {
        t.costed += p.sales;
        t.gp += p.gross_profit;
      }
    }
    return t;
  }, [shown]);

  const drillInto = (group: string) => {
    setProductCategory(group);
    setSearch("");
    setTab("products");
  };

  const setCost = (p: ProductProfit) => {
    setCostDraft({ item: p.item, value: p.unit_cost ?? p.tally_rate ?? undefined });
    setTab("settings");
  };

  const kpis = [
    { title: "Sales (before tax)", value: inr(sum("sales")) },
    { title: "Product Cost", value: inr(sum("cogs")) },
    { title: "Freight & Direct Costs", value: inr(sum("direct_costs")) },
    {
      title: "Gross Profit",
      value: inr(gp),
      suffix: <MarginText value={pctOf(gp, sum("costed_sales"))} />,
    },
    { title: "Overheads + Interest", value: inr(sum("overheads") + sum("loan_interest")) },
    { title: "Net Profit", value: inr(sum("net_profit")) },
  ];

  const categoryColumns: TableProps<CategoryRow>["columns"] = [
    { title: "Category", dataIndex: "stock_group", render: (g: string) => <Text strong>{g}</Text> },
    { title: "Products", dataIndex: "products", align: "right" },
    { title: "Sales", dataIndex: "sales", align: "right", render: inr, sorter: (a, b) => a.sales - b.sales, defaultSortOrder: "descend" },
    { title: "Cost", dataIndex: "cogs", align: "right", render: inr },
    { title: "Direct Costs", dataIndex: "direct_costs", align: "right", render: inr },
    { title: "Gross Profit", dataIndex: "gross_profit", align: "right", render: inr, sorter: (a, b) => a.gross_profit - b.gross_profit },
    {
      title: "Margin",
      key: "margin",
      align: "right",
      render: (_, r) => <MarginText value={pctOf(r.gross_profit, r.costed_sales)} />,
      sorter: (a, b) => (pctOf(a.gross_profit, a.costed_sales) ?? -Infinity) - (pctOf(b.gross_profit, b.costed_sales) ?? -Infinity),
    },
    {
      title: "Sales Without Cost",
      dataIndex: "uncosted_sales",
      align: "right",
      render: (v: number) => (v ? <Text type="danger">{inr(v)}</Text> : "—"),
    },
  ];

  return (
    <div className="page">
      <Card
        title="Gross Profit"
        extra={
          <PeriodFilterBar
            groups={groups}
            category={category}
            onCategory={setCategory}
            dateRange={dateRange}
            onDateRange={setDateRange}
          />
        }
      >
        {isError && <Alert type="error" showIcon message="Could not load the profit report." style={{ marginBottom: 16 }} />}

        {uncostedSales > 0 && (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 16 }}
            message={`${inr(uncostedSales)} of sales (${uncosted.length} products) has no cost price, so it is left out of gross profit.`}
            description="Tally's purchase rate is missing or too low to trust for these (some goods are booked in at ₹1). Set a default cost %, a category %, or item prices."
            action={
              <Button size="small" onClick={() => setTab("settings")}>
                Set cost prices
              </Button>
            }
          />
        )}

        {categoryView && (
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 16 }}
            message="Net profit for this category counts only overheads and interest set as % of sales. Fixed ₹ overheads and loans are company-wide, so they're left out here."
          />
        )}

        <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
          {kpis.map((k) => (
            <Col key={k.title} xs={12} md={8} xl={4}>
              <Card size="small">
                <Statistic title={k.title} value={k.value} suffix={k.suffix} loading={isLoading} />
              </Card>
            </Col>
          ))}
        </Row>

        <Tabs
          activeKey={tab}
          onChange={setTab}
          items={[
            {
              key: "products",
              label: "Products",
              children: (
                <>
                  <Space wrap style={{ marginBottom: 12 }}>
                    <Input
                      allowClear
                      prefix={<SearchOutlined />}
                      placeholder="Search item…"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      style={{ width: 280 }}
                      aria-label="Search products"
                    />
                    <TreeSelect
                      treeDataSimpleMode
                      allowClear
                      showSearch
                      placeholder="All categories"
                      style={{ width: 280 }}
                      popupMatchSelectWidth={false}
                      treeData={[
                        ...groupTreeData(groups),
                        { id: UNCATEGORISED, pId: null, title: UNCATEGORISED, value: UNCATEGORISED },
                      ]}
                      value={productCategory}
                      onChange={setProductCategory}
                      treeNodeFilterProp="title"
                      aria-label="Product category"
                    />
                  </Space>
                  {(productCategory || q) && (
                    <Text type="secondary" style={{ display: "block", marginBottom: 12 }}>
                      {shown.length} products · Sales {inr(shownTotals.sales)} · Gross profit {inr(shownTotals.gp)}{" "}
                      (<MarginText value={pctOf(shownTotals.gp, shownTotals.costed)} />)
                      {productCategory && productCategory !== UNCATEGORISED && " — includes sub-categories"}
                    </Text>
                  )}
                  <ProductProfitTable data={shown} loading={isLoading} onSetCost={setCost} />
                </>
              ),
            },
            {
              key: "categories",
              label: "Categories",
              children: (
                <>
                  <Text type="secondary" style={{ display: "block", marginBottom: 12 }}>
                    Tap a category to see its products.
                  </Text>
                  <Table<CategoryRow>
                    rowKey="stock_group"
                    size="small"
                    loading={isLoading}
                    columns={categoryColumns}
                    dataSource={categories}
                    scroll={{ x: "max-content" }}
                    pagination={sizeablePagination()}
                    onRow={(r) => ({ onClick: () => drillInto(r.stock_group), style: { cursor: "pointer" } })}
                  />
                </>
              ),
            },
            {
              key: "monthly",
              label: "Monthly P&L",
              children: (
                <>
                  <MonthlyProfit data={monthly} loading={isLoading} showNet />
                </>
              ),
            },
            {
              key: "settings",
              label: "Settings",
              children: (
                <ProfitSettings
                  groups={groups}
                  period={{ from_date: filters.from_date, to_date: filters.to_date }}
                  costDraft={costDraft}
                  onCostDraftDone={() => setCostDraft(null)}
                />
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
}
