import { sizeablePagination } from "@/lib/pagination";
import { useMemo, useState } from "react";
import { Card, Col, Empty, Row, Select, Space, Table, Typography } from "antd";
import type { TableProps } from "antd";
import { byCity, byRetailer, cityOf, totals } from "@/lib/orderBookStats";
import type { RetailerRow } from "@/lib/orderBookStats";
import type { DistributionRecord } from "@/models/orderBook";
import FolderBoxChart from "@/views/components/charts/FolderBoxChart";
import { KpiRow } from "./shared";

const { Text } = Typography;
const TOP_CITIES = 15;

export default function CityAnalysis({ records }: { records: DistributionRecord[] }) {
  const cities = useMemo(() => byCity(records), [records]);
  const [city, setCity] = useState<string | null>(null);
  const selected = city ?? cities[0]?.key ?? null;

  const inCity = useMemo(() => records.filter((r) => cityOf(r) === selected), [records, selected]);
  const t = totals(inCity);
  const dealers = byRetailer(inCity);
  const top = cities.slice(0, TOP_CITIES);

  if (!cities.length) return <Empty description="No records yet" />;

  const columns: TableProps<RetailerRow>["columns"] = [
    { title: "Dealer", dataIndex: "key", sorter: (a, b) => a.key.localeCompare(b.key) },
    { title: "Folders Sent", dataIndex: "folders", align: "right", sorter: (a, b) => a.folders - b.folders },
    { title: "Boxes Sent", dataIndex: "boxes", align: "right", sorter: (a, b) => a.boxes - b.boxes },
    {
      title: "Total Units",
      dataIndex: "units",
      align: "right",
      defaultSortOrder: "descend",
      sorter: (a, b) => a.units - b.units,
    },
    { title: "Unique Catalogs Held", dataIndex: "catalogs", align: "right" },
    { title: "% Share", dataIndex: "share", align: "right", render: (s: number) => `${(s * 100).toFixed(1)}%` },
  ];

  return (
    <>
      <Space style={{ marginBottom: 16 }} wrap>
        <Text strong>City</Text>
        <Select
          showSearch
          value={selected}
          onChange={setCity}
          style={{ width: 280 }}
          optionFilterProp="label"
          options={cities.map((c) => ({ value: c.key, label: c.key, hint: `${c.units} units` }))}
          optionRender={(o) => (
            <Space style={{ justifyContent: "space-between", width: "100%" }}>
              <span>{o.data.label}</span>
              <Text type="secondary" style={{ fontSize: 12 }}>
                {o.data.hint}
              </Text>
            </Space>
          )}
        />
      </Space>

      <KpiRow
        items={[
          { title: "Total Dispatches", value: t.records },
          { title: "Total Units", value: t.units },
          { title: "Folders Sent", value: t.folders },
          { title: "Boxes Sent", value: t.boxes },
          { title: "Unique Dealers", value: t.retailers },
          { title: "Unique Catalogs", value: t.catalogs },
        ]}
      />

      <Row gutter={16}>
        <Col xs={24} lg={12}>
          <Card size="small" title={`Dealer holdings in ${selected}`} style={{ marginBottom: 16 }}>
            <FolderBoxChart
              categories={dealers.map((d) => d.key)}
              folders={dealers.map((d) => d.folders)}
              boxes={dealers.map((d) => d.boxes)}
              axisName="Units held"
            />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card size="small" title={`Top ${top.length} cities by volume`} style={{ marginBottom: 16 }}>
            <FolderBoxChart
              categories={top.map((c) => c.key)}
              folders={top.map((c) => c.folders)}
              boxes={top.map((c) => c.boxes)}
            />
          </Card>
        </Col>
      </Row>

      <Card size="small" title="Dealer-by-dealer holdings in selected city">
        <Table<RetailerRow>
          rowKey="key"
          size="small"
          columns={columns}
          dataSource={dealers}
          pagination={sizeablePagination()}
        />
      </Card>
    </>
  );
}
