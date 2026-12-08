import { useMemo, useState } from "react";
import {
  Alert,
  Button,
  Empty,
  Popconfirm,
  Segmented,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
} from "antd";
import type { TableProps } from "antd";
import { CheckOutlined, CloseOutlined, UndoOutlined } from "@ant-design/icons";
import type { MatchStatus, RetailerMatch } from "@/models/folderAnalysis";
import { useClients } from "@/viewmodels/useOrderBook";
import {
  useConfirmMatch,
  useRejectMatch,
  useResetMatch,
} from "@/viewmodels/useFolderAnalysis";
import { sizeablePagination } from "@/lib/pagination";

const { Text } = Typography;

const MATCH_STATUS: Record<
  MatchStatus,
  { label: string; color: string }
> = {
  exact: { label: "Exact name", color: "green" },
  confirmed: { label: "Confirmed", color: "green" },
  suggested: { label: "To review", color: "orange" },
  unmatched: { label: "No match", color: "default" },
};

type View = "review" | "linked" | "unmatched" | "all";

const confidenceColor = (c: number) =>
  c >= 90 ? "green" : c >= 75 ? "gold" : "orange";

/** Confirm, reject or pick the Tally party behind each folder retailer name. */
export default function MatchReview({
  matches,
  loading,
}: {
  matches: RetailerMatch[];
  loading: boolean;
}) {
  const toReview = matches.filter((m) => m.status === "suggested").length;
  const [view, setView] = useState<View>(toReview ? "review" : "all");
  const { data: clients = [] } = useClients();
  const confirm = useConfirmMatch();
  const reject = useRejectMatch();
  const reset = useResetMatch();
  const busy = confirm.isPending || reject.isPending || reset.isPending;

  const partyOptions = useMemo(
    () => clients.map((c) => ({ value: c.name, label: c.name })),
    [clients],
  );

  const shown = matches.filter((m) =>
    view === "all"
      ? true
      : view === "review"
        ? m.status === "suggested"
        : view === "linked"
          ? m.status === "exact" || m.status === "confirmed"
          : m.status === "unmatched",
  );

  const columns: TableProps<RetailerMatch>["columns"] = [
    {
      title: "Retailer (folder records)",
      dataIndex: "retailer",
      sorter: (a, b) => a.retailer.localeCompare(b.retailer),
      render: (r: string, m) => (
        <Space direction="vertical" size={0}>
          <Text strong>{r}</Text>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {[
              m.location,
              `${m.records} ${m.records === 1 ? "record" : "records"}`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </Text>
        </Space>
      ),
    },
    {
      title: "Tally party",
      dataIndex: "party_name",
      render: (p: string | null, m) => (
        <Select
          showSearch
          allowClear={false}
          placeholder="Pick the Tally party"
          value={p ?? undefined}
          options={partyOptions.filter((o) => !m.rejected.includes(o.value))}
          optionFilterProp="label"
          style={{ width: 300, maxWidth: "70vw" }}
          disabled={busy}
          onChange={(party: string) =>
            confirm.mutate({ retailer: m.retailer, party_name: party })
          }
          aria-label={`Tally party for ${m.retailer}`}
        />
      ),
    },
    {
      title: "Confidence",
      dataIndex: "confidence",
      align: "right",
      sorter: (a, b) => (a.confidence ?? 0) - (b.confidence ?? 0),
      render: (c: number | null, m) =>
        c === null ? (
          "—"
        ) : m.status === "suggested" ? (
          <Tag color={confidenceColor(c)}>{c}%</Tag>
        ) : (
          `${c}%`
        ),
    },
    {
      title: "Status",
      dataIndex: "status",
      render: (s: MatchStatus, m) => (
        <Space size={4}>
          <Tag color={MATCH_STATUS[s].color}>{MATCH_STATUS[s].label}</Tag>
          {m.rejected.length > 0 && (
            <Tooltip title={`Rejected: ${m.rejected.join(", ")}`}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                {m.rejected.length} rejected
              </Text>
            </Tooltip>
          )}
        </Space>
      ),
    },
    {
      key: "actions",
      render: (_, m) => (
        <Space size={4} wrap>
          {m.status === "suggested" && m.party_name && (
            <Button
              size="small"
              type="primary"
              icon={<CheckOutlined />}
              disabled={busy}
              onClick={() =>
                confirm.mutate({
                  retailer: m.retailer,
                  party_name: m.party_name!,
                })
              }
            >
              Confirm
            </Button>
          )}
          {m.party_name && (
            <Button
              size="small"
              danger
              icon={<CloseOutlined />}
              disabled={busy}
              onClick={() =>
                reject.mutate({
                  retailer: m.retailer,
                  party_name: m.party_name!,
                })
              }
            >
              Reject
            </Button>
          )}
          {(m.status === "confirmed" || m.rejected.length > 0) && (
            <Popconfirm
              title="Forget every decision for this retailer?"
              okText="Reset"
              onConfirm={() => reset.mutate(m.retailer)}
            >
              <Button
                size="small"
                type="text"
                icon={<UndoOutlined />}
                disabled={busy}
              >
                Reset
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  return (
    <>
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 12 }}
        message="Folder records name the retailer as typed, so each name is matched to a Tally party."
        description="Exact names link automatically. Close names wait here until you confirm them; only linked names count in the folder columns. Pick a different party from the list to override a match."
      />
      <div style={{ overflowX: "auto", marginBottom: 12 }}>
        <Segmented<View>
          value={view}
          onChange={setView}
          options={[
            { value: "review", label: `To review (${toReview})` },
            {
              value: "linked",
              label: `Linked (${matches.filter((m) => m.status === "exact" || m.status === "confirmed").length})`,
            },
            {
              value: "unmatched",
              label: `No match (${matches.filter((m) => m.status === "unmatched").length})`,
            },
            { value: "all", label: `All (${matches.length})` },
          ]}
        />
      </div>
      <Table<RetailerMatch>
        rowKey="retailer"
        size="middle"
        loading={loading}
        columns={columns}
        dataSource={shown}
        pagination={sizeablePagination()}
        scroll={{ x: "max-content" }}
        locale={{
          emptyText: (
            <Empty
              description={
                matches.length
                  ? "Nothing here"
                  : "No folders have been sent yet. Names appear here once the Folder Order Book has sent records."
              }
            />
          ),
        }}
      />
    </>
  );
}
