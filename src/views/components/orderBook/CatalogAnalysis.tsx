import { sizeablePagination } from "@/lib/pagination";
import { useMemo, useState } from "react";
import { Card, Col, Input, Row, Segmented, Table, Tag } from "antd";
import type { TableProps } from "antd";
import { SearchOutlined } from "@ant-design/icons";
import { byCatalog, TIER_LABELS, totals } from "@/lib/orderBookStats";
import type { CatalogRow, Tier } from "@/lib/orderBookStats";
import type { Catalog, DistributionRecord } from "@/models/orderBook";
import FolderBoxChart from "@/views/components/charts/FolderBoxChart";
import { KpiRow, StockValue } from "./shared";

const TIER_COLORS: Record<Tier, string> = { high: "geekblue", mid: "cyan", low: "default" };

export default function CatalogAnalysis({
  records,
  catalogs,
}: {
  records: DistributionRecord[];
  catalogs: Catalog[];
}) {
  const rows = useMemo(() => byCatalog(records), [records]);
  const catalogById = useMemo(() => new Map(catalogs.map((c) => [c.id, c])), [catalogs]);
  const [tier, setTier] = useState<Tier>("high");
  const [search, setSearch] = useState("");

  const t = totals(records);
  const count = (x: Tier) => rows.filter((r) => r.tier === x).length;
  const inTier = rows.filter((r) => r.tier === tier);
  const q = search.trim().toLowerCase();
  const tableRows = q ? rows.filter((r) => r.key.toLowerCase().includes(q)) : rows;

  const columns: TableProps<CatalogRow>["columns"] = [
    { title: "Catalog", dataIndex: "key", sorter: (a, b) => a.key.localeCompare(b.key) },
    {
      title: "Category",
      key: "group",
      render: (_, r) => catalogById.get(r.catalogId)?.stock_group ?? <Tag>Not assigned</Tag>,
    },
    { title: "Folders Sent", dataIndex: "folders", align: "right", sorter: (a, b) => a.folders - b.folders },
    { title: "Boxes Sent", dataIndex: "boxes", align: "right", sorter: (a, b) => a.boxes - b.boxes },
    {
      title: "Total Units",
      dataIndex: "units",
      align: "right",
      defaultSortOrder: "descend",
      sorter: (a, b) => a.units - b.units,
    },
    {
      title: "Unique Retailers",
      dataIndex: "retailers",
      align: "right",
      sorter: (a, b) => a.retailers - b.retailers,
    },
    {
      title: "Present / Missing",
      key: "presence",
      align: "right",
      sorter: (a, b) => a.present - b.present,
      render: (_, r) => (
        <span>
          {r.present} / <span style={{ color: r.missing ? "#cf1322" : undefined }}>{r.missing}</span>
        </span>
      ),
    },
    {
      title: "% Share",
      dataIndex: "share",
      align: "right",
      render: (s: number) => `${(s * 100).toFixed(2)}%`,
    },
    {
      title: "Volume Tier",
      dataIndex: "tier",
      filters: (Object.keys(TIER_LABELS) as Tier[]).map((k) => ({ text: TIER_LABELS[k], value: k })),
      onFilter: (v, r) => r.tier === v,
      render: (x: Tier) => <Tag color={TIER_COLORS[x]}>{TIER_LABELS[x]}</Tag>,
    },
    {
      title: "Folder Stock",
      key: "folder_stock",
      align: "right",
      render: (_, r) => <StockValue value={catalogById.get(r.catalogId)?.folder_stock ?? null} />,
    },
    {
      title: "Box Stock",
      key: "box_stock",
      align: "right",
      render: (_, r) => <StockValue value={catalogById.get(r.catalogId)?.box_stock ?? null} />,
    },
  ];

  return (
    <>
      <KpiRow
        items={[
          { title: "Total Catalogs", value: rows.length },
          { title: "Total Units", value: t.units },
          { title: "Folders Sent", value: t.folders },
          { title: "Boxes Sent", value: t.boxes },
          { title: "High-Volume (>50)", value: count("high") },
          { title: "Mid / Low", value: `${count("mid")} / ${count("low")}` },
        ]}
      />

      <Row gutter={16}>
        <Col xs={24} xl={14}>
          <Card
            size="small"
            title="Master Catalog Breakdown"
            extra={
              <Input
                size="small"
                allowClear
                prefix={<SearchOutlined />}
                placeholder="Find catalog"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ width: 180 }}
              />
            }
            style={{ marginBottom: 16 }}
          >
            <Table<CatalogRow>
              rowKey="key"
              size="small"
              columns={columns}
              dataSource={tableRows}
              scroll={{ x: 1000 }}
              pagination={sizeablePagination()}
            />
          </Card>
        </Col>
        <Col xs={24} xl={10}>
          <Card
            size="small"
            title={`${TIER_LABELS[tier]} catalogs — units distributed`}
            extra={
              <Segmented<Tier>
                size="small"
                value={tier}
                onChange={setTier}
                options={[
                  { value: "high", label: "High" },
                  { value: "mid", label: "Mid" },
                  { value: "low", label: "Low" },
                ]}
              />
            }
          >
            {inTier.length ? (
              <FolderBoxChart
                categories={inTier.map((r) => r.key)}
                folders={inTier.map((r) => r.folders)}
                boxes={inTier.map((r) => r.boxes)}
              />
            ) : (
              <div style={{ padding: 24, color: "#8c8c8c" }}>No catalogs in this tier.</div>
            )}
          </Card>
        </Col>
      </Row>
    </>
  );
}
