import { useMemo, useState } from "react";
import {
  Badge,
  Button,
  Card,
  Empty,
  Input,
  Space,
  Table,
  Tabs,
  Tag,
  Tooltip,
  Typography,
} from "antd";
import type { TableProps } from "antd";
import { DownloadOutlined, SearchOutlined } from "@ant-design/icons";
import { usePeriodFilters } from "@/viewmodels/usePeriodFilters";
import { useFolderAnalysis } from "@/viewmodels/useFolderAnalysis";
import { buildFolderAnalysis, type PartyRow } from "@/lib/folderAnalysis";
import { sizeablePagination } from "@/lib/pagination";
import { categoryLabel } from "@/lib/stockGroups";
import { inr } from "@/lib/format";
import { exportFolderAnalysisXls } from "@/utils/exportXls";
import PeriodFilterBar from "@/views/components/filters/PeriodFilterBar";
import QtyModeSwitch from "@/views/components/filters/QtyModeSwitch";
import { useQtyMode } from "@/viewmodels/useQtyMode";
import { fmtDate, KpiRow } from "@/views/components/orderBook/shared";
import DealerLinks from "@/views/components/folderAnalysis/DealerLinks";

const { Text } = Typography;

/** ₹ amount (or quantity), − for net returns, a dash for nothing. */
const signed = (f: (v: number) => string) => (v: number) => (v < 0 ? `−${f(-v)}` : f(v));
const cell = (f: (v: number) => string, noise: number) => (v: number | undefined) =>
  v && Math.abs(v) >= noise ? signed(f)(v) : <Text type="secondary">—</Text>;
const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

export default function FolderSalesAnalysis() {
  const { dateRange, setDateRange, categories, setCategories, groups, filters } =
    usePeriodFilters();
  const picked = categories.length ? categoryLabel(categories) : null;
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("parties");
  const qv = useQtyMode();
  const signedInr = signed(qv.fmt);
  const money = cell(qv.fmt, qv.isValue ? 0.5 : 0.005);

  // Sales follow the dates; folders are all-time. Categories are rolled up
  // here, so picking one needs no new request.
  const params = useMemo(
    () => ({
      from_date: filters.from_date,
      to_date: filters.to_date,
      ...(qv.qtyUnit && { qty_unit: qv.qtyUnit }),
    }),
    [filters, qv.qtyUnit],
  );
  const { data, isLoading } = useFolderAnalysis(params);

  const view = useMemo(
    () =>
      data
        ? buildFolderAnalysis(data, groups, categories, qv.isValue ? "value" : "qty")
        : { columns: [], rows: [], showRateDiff: !categories.length && qv.isValue },
    [data, groups, categories, qv.isValue],
  );

  const q = search.trim().toLowerCase();
  const rows = q
    ? view.rows.filter((r) =>
        [r.party_name, ...r.retailers].some((n) => n.toLowerCase().includes(q)),
      )
    : view.rows;

  const matches = data?.matches ?? [];
  const toReview = matches.filter((m) => m.status === "suggested").length;
  const totalNet = rows.reduce((t, r) => t + r.total, 0);
  const totalFolders = rows.reduce((t, r) => t + r.folders, 0);
  const totalBoxes = rows.reduce((t, r) => t + r.boxes, 0);

  const columns: TableProps<PartyRow>["columns"] = [
    {
      title: "Party",
      dataIndex: "party_name",
      fixed: "left",
      sorter: (a, b) => a.party_name.localeCompare(b.party_name),
      render: (name: string, r) => (
        <Space size={4}>
          <Text strong>{name}</Text>
          {r.isCash && <Tag>Cash</Tag>}
          {r.retailers.some((n) => n.toUpperCase() !== name.toUpperCase()) && (
            <Tooltip title={`Folder records as: ${r.retailers.join(", ")}`}>
              <Tag color="blue">linked</Tag>
            </Tooltip>
          )}
        </Space>
      ),
    },
    // Total sits next to the name so the sort column is always in view.
    {
      title: "Total",
      dataIndex: "total",
      align: "right",
      defaultSortOrder: "descend",
      sorter: (a, b) => a.total - b.total,
      render: (v: number) => <Text strong>{signedInr(v)}</Text>,
    },
    ...view.columns.map((c) => ({
      title: c,
      key: `g:${c}`,
      align: "right" as const,
      sorter: (a: PartyRow, b: PartyRow) =>
        (a.byGroup[c] ?? 0) - (b.byGroup[c] ?? 0),
      render: (_: unknown, r: PartyRow) => money(r.byGroup[c]),
    })),
    ...(view.showRateDiff
      ? [
          {
            title: (
              <Tooltip title="Credit notes with no items (rate differences), deducted from Total">
                Rate diff.
              </Tooltip>
            ),
            key: "rateDiff",
            align: "right" as const,
            sorter: (a: PartyRow, b: PartyRow) => a.rateDiff - b.rateDiff,
            render: (_: unknown, r: PartyRow) =>
              r.rateDiff ? `−${inr(r.rateDiff)}` : cell(inr, 0.5)(0),
          },
        ]
      : []),
    {
      title: "Sent",
      key: "sent",
      align: "right",
      sorter: (a, b) => a.folders + a.boxes - (b.folders + b.boxes),
      render: (_, r) =>
        r.folders || r.boxes ? (
          [
            r.folders && plural(r.folders, "folder", "folders"),
            r.boxes && plural(r.boxes, "box", "boxes"),
          ]
            .filter(Boolean)
            .join(" · ")
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: "Folders sent",
      key: "catalogs",
      render: (_, r) =>
        r.catalogs.length ? (
          <Tooltip
            title={r.catalogs.length > 3 ? r.catalogs.join(", ") : undefined}
          >
            <Space size={[4, 4]} wrap={false}>
              {r.catalogs.slice(0, 3).map((c) => (
                <Tag key={c}>{c}</Tag>
              ))}
              {r.catalogs.length > 3 && <Tag>+{r.catalogs.length - 3}</Tag>}
            </Space>
          </Tooltip>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: "First sent",
      dataIndex: "firstSent",
      sorter: (a, b) => (a.firstSent ?? "").localeCompare(b.firstSent ?? ""),
      render: (d: string | null) =>
        d ? fmtDate(d) : <Text type="secondary">—</Text>,
    },
    {
      title: "Last sent",
      dataIndex: "lastSent",
      sorter: (a, b) => (a.lastSent ?? "").localeCompare(b.lastSent ?? ""),
      render: (d: string | null) =>
        d ? fmtDate(d) : <Text type="secondary">—</Text>,
    },
  ];

  const periodLabel = dateRange
    ? `${dateRange[0].format("MMM YYYY")} – ${dateRange[1].format("MMM YYYY")}`
    : "all time";

  return (
    <div className="page">
      <Card
        title="Folder Sales Analysis"
        extra={
          <Space wrap>
          <QtyModeSwitch view={qv} />
          <PeriodFilterBar
            groups={groups}
            categories={categories}
            onCategories={setCategories}
            dateRange={dateRange}
            onDateRange={setDateRange}
          />
          </Space>
        }
      >
        <KpiRow
          items={[
            { title: "Parties", value: rows.length },
            { title: qv.isValue ? "Net sales" : `Net qty (${qv.unit})`, value: signedInr(totalNet) },
            { title: "Folders sent (all time)", value: totalFolders },
            { title: "Boxes sent (all time)", value: totalBoxes },
          ]}
        />

        <Tabs
          activeKey={tab}
          onChange={setTab}
          items={[
            {
              key: "parties",
              label: "Parties",
              children: (
                <>
                  <Space
                    wrap
                    style={{
                      marginBottom: 12,
                      width: "100%",
                      justifyContent: "space-between",
                    }}
                  >
                    <Input
                      allowClear
                      prefix={<SearchOutlined />}
                      placeholder="Search party or retailer…"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      style={{ width: 300, maxWidth: "100%" }}
                      aria-label="Search party"
                    />
                    <Button
                      icon={<DownloadOutlined />}
                      disabled={!rows.length}
                      onClick={() =>
                        exportFolderAnalysisXls(
                          { ...view, rows },
                          [picked ?? "all", qv.isValue ? "" : qv.unit, periodLabel]
                            .filter(Boolean)
                            .join(" "),
                          qv.isValue ? undefined : qv.unit,
                        )
                      }
                    >
                      Export to Excel
                    </Button>
                  </Space>
                  <Text
                    type="secondary"
                    style={{ display: "block", marginBottom: 12 }}
                  >
                    {qv.isValue
                      ? "Net sales = sales − returns (credit notes), before GST, "
                      : `Net quantity = sold − returned, in ${qv.unit}${
                          qv.mode === "alt" ? " (only items sold in " + qv.unit + ")" : ""
                        }, `}
                    {periodLabel}.{" "}
                    {categories.length
                      ? `${
                          categories.length === 1
                            ? `Columns are the groups under ${categories[0]}`
                            : "One column for each picked category"
                        }; folder counts are for their catalogs. Rate differences have no items, so they're left out here.`
                      : "Each column adds up its sub-groups. Folders and boxes are all-time."}
                  </Text>
                  <Table<PartyRow>
                    rowKey="party_name"
                    size="middle"
                    loading={isLoading}
                    columns={columns}
                    dataSource={rows}
                    pagination={sizeablePagination(50)}
                    scroll={{ x: "max-content" }}
                    locale={{
                      emptyText: (
                        <Empty description="No sales or folders for these filters" />
                      ),
                    }}
                  />
                </>
              ),
            },
            {
              key: "dealers",
              label: (
                <Badge
                  count={toReview}
                  size="small"
                  offset={[8, -2]}
                  color="orange"
                >
                  Dealers ↔ Tally
                </Badge>
              ),
              children: (
                <DealerLinks
                  matches={matches}
                  parties={data?.parties ?? []}
                  loading={isLoading}
                />
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
}
