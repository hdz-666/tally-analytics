import { sizeablePagination } from "@/lib/pagination";
import { useMemo, useState } from "react";
import { Card, Col, Empty, Row, Select, Space, Table, Tag, Typography } from "antd";
import type { TableProps } from "antd";
import dayjs from "dayjs";
import { byCatalog, byDate, byRetailer, totals } from "@/lib/orderBookStats";
import type { DistributionRecord, RecordStatus } from "@/models/orderBook";
import FolderBoxChart from "@/views/components/charts/FolderBoxChart";
import { fmtDate, KpiRow, PresenceTag, STATUS } from "./shared";

const { Text } = Typography;

export default function DealerAnalysis({ records }: { records: DistributionRecord[] }) {
  const dealers = useMemo(() => byRetailer(records), [records]);
  const [dealer, setDealer] = useState<string | null>(null);
  const selected = dealer ?? dealers[0]?.key ?? null;

  const mine = useMemo(
    () => records.filter((r) => r.retailer === selected).sort((a, b) => b.sent_on.localeCompare(a.sent_on)),
    [records, selected],
  );
  const t = totals(mine);
  const timeline = byDate(mine);
  const holdings = byCatalog(mine);
  const info = dealers.find((d) => d.key === selected);

  if (!dealers.length) return <Empty description="No records yet" />;

  const columns: TableProps<DistributionRecord>["columns"] = [
    { title: "Catalog", dataIndex: "catalog_name" },
    { title: "Date Sent", dataIndex: "sent_on", render: fmtDate },
    { title: "Type", dataIndex: "type", render: (x: string) => (x === "folder" ? "Folder" : "Box") },
    { title: "Qty", dataIndex: "qty", align: "right" },
    { title: "Returned", dataIndex: "returned_qty", align: "right", render: (n: number) => n || "—" },
    {
      title: "Status",
      dataIndex: "status",
      render: (s: RecordStatus) => <Tag color={STATUS[s].color}>{STATUS[s].label}</Tag>,
    },
    {
      title: "Presence",
      dataIndex: "presence",
      render: (_, r) => <PresenceTag presence={r.presence} checkedOn={r.presence_checked_on} />,
    },
  ];

  return (
    <>
      <Space style={{ marginBottom: 16 }} wrap>
        <Text strong>Dealer</Text>
        <Select
          showSearch
          value={selected}
          onChange={setDealer}
          style={{ width: 360 }}
          optionFilterProp="label"
          options={dealers.map((d) => ({
            value: d.key,
            label: d.key,
            hint: `${d.units} units${d.location ? ` · ${d.location}` : ""}`,
          }))}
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
          { title: "Unique Catalogs Held", value: t.catalogs },
          { title: "Location", value: info?.location ?? "—" },
        ]}
      />

      <Row gutter={16}>
        <Col xs={24} lg={12}>
          <Card size="small" title="Timeline by date sent" style={{ marginBottom: 16 }}>
            <FolderBoxChart
              horizontal={false}
              categories={timeline.map((d) => dayjs(d.date).format("DD MMM YY"))}
              folders={timeline.map((d) => d.folders)}
              boxes={timeline.map((d) => d.boxes)}
            />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card size="small" title="Holdings by catalog" style={{ marginBottom: 16 }}>
            <FolderBoxChart
              categories={holdings.map((h) => h.key)}
              folders={holdings.map((h) => h.folders)}
              boxes={holdings.map((h) => h.boxes)}
              axisName="Units held"
            />
          </Card>
        </Col>
      </Row>

      <Card size="small" title="Itemized holdings & history">
        <Table<DistributionRecord>
          rowKey="id"
          size="small"
          columns={columns}
          dataSource={mine}
          pagination={sizeablePagination()}
        />
      </Card>
    </>
  );
}
