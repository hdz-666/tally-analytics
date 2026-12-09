import { useMemo, useState } from "react";
import {
  Alert,
  Button,
  Empty,
  Input,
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
import {
  CheckOutlined,
  CloseOutlined,
  SearchOutlined,
  UndoOutlined,
} from "@ant-design/icons";
import type { DealerMatch, MatchStatus } from "@/models/folderAnalysis";
import {
  useLinkDealer,
  useRejectParty,
  useResetDealer,
} from "@/viewmodels/useFolderAnalysis";
import { sizeablePagination } from "@/lib/pagination";

const { Text } = Typography;

const MATCH_STATUS: Record<MatchStatus, { label: string; color: string }> = {
  confirmed: { label: "Linked", color: "green" },
  exact: { label: "Same name", color: "green" },
  suggested: { label: "To review", color: "orange" },
  unmatched: { label: "Not in Tally", color: "default" },
};

type View = "review" | "linked" | "unmatched" | "all";

const isLinked = (m: DealerMatch) =>
  m.status === "exact" || m.status === "confirmed";

const confidenceColor = (c: number) =>
  c >= 90 ? "green" : c >= 75 ? "gold" : "orange";

/**
 * Every dealer folders go to, by ref ID, and the Tally ledger it's linked
 * to. The link is loose: a dealer can wait here unlinked until their
 * ledger is created in Tally, and be linked (or relinked) at any time.
 */
export default function DealerLinks({
  matches,
  parties,
  loading,
}: {
  matches: DealerMatch[];
  parties: string[];
  loading: boolean;
}) {
  const toReview = matches.filter((m) => m.status === "suggested").length;
  const [view, setView] = useState<View>(toReview ? "review" : "all");
  const [search, setSearch] = useState("");
  const link = useLinkDealer();
  const reject = useRejectParty();
  const reset = useResetDealer();
  const busy = link.isPending || reject.isPending || reset.isPending;

  const partyOptions = useMemo(
    () => parties.map((p) => ({ value: p, label: p })),
    [parties],
  );

  const q = search.trim().toLowerCase();
  const shown = matches.filter(
    (m) =>
      (view === "all" ||
        (view === "review" && m.status === "suggested") ||
        (view === "linked" && isLinked(m)) ||
        (view === "unmatched" && m.status === "unmatched")) &&
      (!q ||
        [m.ref_id, m.retailer, m.location ?? "", m.party_name ?? ""].some(
          (s) => s.toLowerCase().includes(q),
        )),
  );

  const columns: TableProps<DealerMatch>["columns"] = [
    {
      title: "Ref ID",
      dataIndex: "ref_id",
      width: 90,
      sorter: (a, b) => a.dealer_id - b.dealer_id,
      render: (r: string) => <Text code>{r}</Text>,
    },
    {
      title: "Dealer",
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
      title: "Tally ledger",
      dataIndex: "party_name",
      render: (p: string | null, m) => (
        <Select
          showSearch
          allowClear={false}
          placeholder="Link to a Tally ledger"
          value={p ?? undefined}
          options={partyOptions.filter((o) => !m.rejected.includes(o.value))}
          optionFilterProp="label"
          style={{ width: 300, maxWidth: "70vw" }}
          disabled={busy}
          onChange={(party: string) =>
            link.mutate({ dealer_id: m.dealer_id, party_name: party })
          }
          aria-label={`Tally ledger for ${m.ref_id} ${m.retailer}`}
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
                link.mutate({
                  dealer_id: m.dealer_id,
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
                  dealer_id: m.dealer_id,
                  party_name: m.party_name!,
                })
              }
            >
              {m.status === "suggested" ? "Reject" : "Unlink"}
            </Button>
          )}
          {(m.status === "confirmed" || m.rejected.length > 0) && (
            <Popconfirm
              title="Forget the link and every rejection for this dealer?"
              okText="Reset"
              onConfirm={() => reset.mutate(m.dealer_id)}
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
        message="Each dealer (name + town) gets a ref ID and is linked to a Tally ledger separately."
        description="A dealer sent folders before they're in Tally stays here unlinked — link them once their ledger exists. Same names link automatically; close names wait for you to confirm. Only linked dealers count in the folder columns."
      />
      <Space wrap style={{ marginBottom: 12 }}>
        <div style={{ overflowX: "auto", maxWidth: "100%" }}>
          <Segmented<View>
            value={view}
            onChange={setView}
            options={[
              { value: "review", label: `To review (${toReview})` },
              {
                value: "linked",
                label: `Linked (${matches.filter(isLinked).length})`,
              },
              {
                value: "unmatched",
                label: `Not in Tally (${matches.filter((m) => m.status === "unmatched").length})`,
              },
              { value: "all", label: `All (${matches.length})` },
            ]}
          />
        </div>
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="Search ref ID, dealer, town or ledger…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ width: 300, maxWidth: "80vw" }}
          aria-label="Search dealers"
        />
      </Space>
      <Table<DealerMatch>
        rowKey="dealer_id"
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
                  : "No dealers yet. A dealer is added the first time a folder is recorded for them in the Folder Order Book."
              }
            />
          ),
        }}
      />
    </>
  );
}
