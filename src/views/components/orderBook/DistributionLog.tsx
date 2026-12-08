import { sizeablePagination } from "@/lib/pagination";
import { useMemo, useState } from "react";
import {
  Button,
  DatePicker,
  Empty,
  Input,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
} from "antd";
import type { TableProps } from "antd";
import { DeleteOutlined, EditOutlined, SearchOutlined } from "@ant-design/icons";
import type { Dayjs } from "dayjs";
import { byCatalog, totals } from "@/lib/orderBookStats";
import { useClients, useDeleteRecord, useSetPresence } from "@/viewmodels/useOrderBook";
import type { DistributionRecord, Presence, RecordStatus } from "@/models/orderBook";
import { fmtDate, KpiRow, PRESENCE, PresenceTag, SENT_STATUS, STATUS } from "./shared";

const { Text } = Typography;

export default function DistributionLog({
  records,
  loading,
  onEdit,
}: {
  records: DistributionRecord[];
  loading: boolean;
  onEdit: (r: DistributionRecord) => void;
}) {
  const { data: clients, isSuccess: clientsLoaded } = useClients();
  const deleteRecord = useDeleteRecord();
  const setPresence = useSetPresence();

  const [search, setSearch] = useState("");
  const [catalog, setCatalog] = useState<string | null>(null);
  const [status, setStatus] = useState<RecordStatus | null>(null);
  const [presence, setPresenceFilter] = useState<Presence | null>(null);
  const [range, setRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);
  const [chipSearch, setChipSearch] = useState("");

  const tallyParties = useMemo(() => new Set(clients?.map((c) => c.name) ?? []), [clients]);

  // Everything except the catalog filter, so the chips show what each
  // catalog would match.
  const prefiltered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const from = range?.[0]?.format("YYYY-MM-DD");
    const to = range?.[1]?.format("YYYY-MM-DD");
    return records.filter(
      (r) =>
        (!q ||
          [r.retailer, r.location, r.catalog_name, r.status, r.notes, r.presence]
            .some((v) => v?.toLowerCase().includes(q))) &&
        (!status || r.status === status) &&
        (!presence || r.presence === presence) &&
        (!from || r.sent_on >= from) &&
        (!to || r.sent_on <= to),
    );
  }, [records, search, status, presence, range]);

  const filtered = useMemo(
    () => (catalog ? prefiltered.filter((r) => r.catalog_name === catalog) : prefiltered),
    [prefiltered, catalog],
  );

  const chips = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of prefiltered) counts.set(r.catalog_name, (counts.get(r.catalog_name) ?? 0) + 1);
    const q = chipSearch.trim().toLowerCase();
    return [...counts.entries()]
      .filter(([name]) => !q || name.toLowerCase().includes(q))
      .sort((a, b) => a[0].localeCompare(b[0]));
  }, [prefiltered, chipSearch]);

  const t = totals(filtered);
  const catalogOptions = useMemo(
    () => byCatalog(records).map((c) => ({ value: c.key, label: c.key })),
    [records],
  );

  const columns: TableProps<DistributionRecord>["columns"] = [
    {
      title: "No.",
      key: "no",
      width: 64,
      render: (_, __, i) => <Text type="secondary">{i + 1}</Text>,
    },
    {
      title: "Date Sent",
      dataIndex: "sent_on",
      width: 120,
      sorter: (a, b) => a.sent_on.localeCompare(b.sent_on),
      defaultSortOrder: "descend",
      render: fmtDate,
    },
    {
      title: "Catalog",
      dataIndex: "catalog_name",
      sorter: (a, b) => a.catalog_name.localeCompare(b.catalog_name),
      render: (name: string) => <Tag color="geekblue">{name}</Tag>,
    },
    {
      title: "Retailer",
      dataIndex: "retailer",
      sorter: (a, b) => a.retailer.localeCompare(b.retailer),
      render: (name: string) => (
        <Space size={4} wrap>
          <Text strong>{name}</Text>
          {clientsLoaded && !tallyParties.has(name) && (
            <Tooltip title="Not a Tally party. Use Modify to pick the matching party once it exists.">
              <Tag color="gold">Not in Tally</Tag>
            </Tooltip>
          )}
        </Space>
      ),
    },
    {
      title: "Location",
      dataIndex: "location",
      sorter: (a, b) => (a.location ?? "").localeCompare(b.location ?? ""),
      render: (l: string | null) => l ?? "—",
    },
    {
      title: "Type",
      dataIndex: "type",
      width: 80,
      render: (type: string) => <Text type="secondary">{type === "folder" ? "Folder" : "Box"}</Text>,
    },
    { title: "Qty", dataIndex: "qty", width: 64, align: "right" },
    {
      title: "Returned",
      dataIndex: "returned_qty",
      width: 90,
      align: "right",
      render: (n: number) => (n ? n : "—"),
    },
    {
      title: "Status",
      dataIndex: "status",
      width: 110,
      render: (s: RecordStatus) => <Tag color={STATUS[s].color}>{STATUS[s].label}</Tag>,
    },
    {
      title: "Presence",
      dataIndex: "presence",
      width: 150,
      render: (_, r) => (
        <Select<Presence>
          size="small"
          variant="borderless"
          value={r.presence}
          popupMatchSelectWidth={false}
          labelRender={() => (
            <PresenceTag presence={r.presence} checkedOn={r.presence_checked_on} />
          )}
          options={Object.entries(PRESENCE).map(([value, p]) => ({ value, label: p.label }))}
          onChange={(value) => setPresence.mutate({ id: r.id, presence: value })}
          aria-label={`Presence for ${r.retailer}`}
        />
      ),
    },
    {
      title: "",
      key: "actions",
      width: 88,
      render: (_, r) => (
        <Space>
          <Tooltip title="Modify">
            <Button size="small" icon={<EditOutlined />} onClick={() => onEdit(r)} />
          </Tooltip>
          <Popconfirm
            title={`Delete this record for ${r.retailer}?`}
            description="Its copies go back into catalog stock."
            okText="Delete"
            okButtonProps={{ danger: true }}
            onConfirm={() => deleteRecord.mutate(r.id)}
          >
            <Tooltip title="Delete">
              <Button size="small" danger icon={<DeleteOutlined />} />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <>
      <Space direction="vertical" size={12} style={{ width: "100%", marginBottom: 16 }}>
        <Space wrap>
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="Search retailer, location, catalog, status…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: 320 }}
          />
          <Select
            allowClear
            showSearch
            placeholder={`All catalogs (${records.length})`}
            value={catalog}
            onChange={(v) => setCatalog(v ?? null)}
            options={catalogOptions}
            style={{ width: 240 }}
          />
          <Select
            allowClear
            placeholder="All statuses"
            value={status}
            onChange={(v) => setStatus(v ?? null)}
            options={Object.entries(SENT_STATUS).map(([value, s]) => ({ value, label: s.label }))}
            style={{ width: 150 }}
          />
          <Select
            allowClear
            placeholder="Any presence"
            value={presence}
            onChange={(v) => setPresenceFilter(v ?? null)}
            options={Object.entries(PRESENCE).map(([value, p]) => ({ value, label: p.label }))}
            style={{ width: 150 }}
          />
          <DatePicker.RangePicker
            value={range}
            onChange={(v) => setRange(v)}
            allowEmpty={[true, true]}
            format="DD MMM YYYY"
            placeholder={["Sent from", "Sent to"]}
          />
        </Space>

        <div>
          <Space style={{ justifyContent: "space-between", width: "100%", marginBottom: 6 }}>
            <Text type="secondary" style={{ fontSize: 12, textTransform: "uppercase" }}>
              Catalogs ({chips.length})
            </Text>
            <Input
              size="small"
              allowClear
              placeholder="Find catalog…"
              value={chipSearch}
              onChange={(e) => setChipSearch(e.target.value)}
              style={{ width: 180 }}
            />
          </Space>
          <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 6 }}>
            <Tag.CheckableTag checked={catalog === null} onChange={() => setCatalog(null)}>
              All ({prefiltered.length})
            </Tag.CheckableTag>
            {chips.map(([name, count]) => (
              <Tag.CheckableTag
                key={name}
                checked={catalog === name}
                onChange={(on) => setCatalog(on ? name : null)}
                style={{ whiteSpace: "nowrap", border: "1px solid #d9d9d9" }}
              >
                {name} <Text type="secondary">({count})</Text>
              </Tag.CheckableTag>
            ))}
          </div>
        </div>
      </Space>

      <KpiRow
        items={[
          { title: "Matching Records", value: t.records },
          { title: "Folders Sent", value: t.folders },
          { title: "Boxes Sent", value: t.boxes },
          { title: "Unique Retailers", value: t.retailers },
        ]}
      />

      <Table<DistributionRecord>
        rowKey="id"
        size="middle"
        columns={columns}
        dataSource={filtered}
        loading={loading}
        scroll={{ x: 1200 }}
        pagination={sizeablePagination(50)}
        locale={{ emptyText: <Empty description="No records match" /> }}
      />
    </>
  );
}
