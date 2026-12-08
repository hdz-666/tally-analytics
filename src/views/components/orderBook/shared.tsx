import { Card, Col, Row, Statistic, Tag, Tooltip } from "antd";
import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  QuestionCircleOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import type { Catalog, Presence, RecordStatus, SentStatus } from "@/models/orderBook";

export const fmtDate = (d: string) => dayjs(d).format("DD MMM YYYY");

/** Statuses of catalogs that have gone out (Distribution Log filters). */
export const SENT_STATUS: Record<SentStatus, { label: string; color: string }> = {
  sent: { label: "Sent", color: "blue" },
  received: { label: "Received", color: "green" },
  returned: { label: "Returned", color: "default" },
};

export const STATUS: Record<RecordStatus, { label: string; color: string }> = {
  queued: { label: "To dispatch", color: "orange" },
  ...SENT_STATUS,
};

// Status colors carry an icon and a label too — never color alone.
export const PRESENCE: Record<
  Presence,
  { label: string; color: string; icon: React.ReactNode }
> = {
  present: { label: "Present", color: "green", icon: <CheckCircleOutlined /> },
  missing: { label: "Missing", color: "red", icon: <CloseCircleOutlined /> },
  unknown: { label: "Unknown", color: "default", icon: <QuestionCircleOutlined /> },
};

/** A check older than this is flagged as stale. */
export const PRESENCE_STALE_DAYS = 90;

export function PresenceTag({
  presence,
  checkedOn,
}: {
  presence: Presence;
  checkedOn: string | null;
}) {
  const p = PRESENCE[presence];
  const stale =
    presence !== "unknown" &&
    checkedOn !== null &&
    dayjs().diff(dayjs(checkedOn), "day") > PRESENCE_STALE_DAYS;
  const title = checkedOn
    ? `Checked ${fmtDate(checkedOn)}${stale ? ` — over ${PRESENCE_STALE_DAYS} days ago` : ""}`
    : "Never checked";
  return (
    <Tooltip title={title}>
      <Tag color={p.color} icon={p.icon} style={stale ? { opacity: 0.6 } : undefined}>
        {p.label}
        {stale && " · stale"}
      </Tag>
    </Tooltip>
  );
}

const versionLabel = (from: number | null, to: number | null) => {
  if (from && to) return from === to ? `${from}` : `${from}–${to}`;
  return from ? `${from}–` : to ? `–${to}` : "";
};

export const catalogLabel = (c: Pick<Catalog, "name" | "version_from" | "version_to">) => {
  const v = versionLabel(c.version_from, c.version_to);
  return v ? `${c.name} (${v})` : c.name;
};

/** "12", "—" (untracked) or a red negative. */
export function StockValue({ value }: { value: number | null }) {
  if (value === null) {
    return (
      <Tooltip title="Stock not tracked for this catalog">
        <span style={{ color: "#8c8c8c" }}>—</span>
      </Tooltip>
    );
  }
  if (value < 0) {
    return (
      <Tooltip title="More sent than recorded in stock. Correct the count in Modify Catalog.">
        <span style={{ color: "#cf1322", fontWeight: 600 }}>{value}</span>
      </Tooltip>
    );
  }
  return <span>{value}</span>;
}

export interface Kpi {
  title: string;
  value: number | string;
  suffix?: string;
}

export function KpiRow({ items }: { items: Kpi[] }) {
  const span = Math.max(4, Math.floor(24 / items.length));
  return (
    <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
      {items.map((k) => (
        <Col key={k.title} xs={12} md={span}>
          <Card size="small">
            <Statistic title={k.title} value={k.value} suffix={k.suffix} />
          </Card>
        </Col>
      ))}
    </Row>
  );
}
