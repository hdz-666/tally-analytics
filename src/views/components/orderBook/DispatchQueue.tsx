import { useMemo, useState } from "react";
import {
  Button,
  DatePicker,
  Empty,
  Input,
  Modal,
  Popconfirm,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
} from "antd";
import type { TableProps } from "antd";
import {
  CheckOutlined,
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  PrinterOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import dayjs from "dayjs";
import type { Dayjs } from "dayjs";
import type { OrderBookRecord, QueuedOrder } from "@/models/orderBook";
import { useDeleteRecord, useDispatch } from "@/viewmodels/useOrderBook";
import { sizeablePagination } from "@/lib/pagination";
import { fmtDate, KpiRow } from "./shared";
import PrintSlipsDialog from "./DispatchSlips";

const { Text } = Typography;

const waitingDays = (o: QueuedOrder) => (o.ordered_on ? dayjs().diff(dayjs(o.ordered_on), "day") : null);

export default function DispatchQueue({
  orders,
  loading,
  onEdit,
  onAdd,
}: {
  orders: QueuedOrder[];
  loading: boolean;
  onEdit: (r: OrderBookRecord) => void;
  onAdd: () => void;
}) {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<number[]>([]);
  const [printOpen, setPrintOpen] = useState(false);
  const [dispatchOpen, setDispatchOpen] = useState(false);
  const [sentOn, setSentOn] = useState<Dayjs>(dayjs());
  const dispatch = useDispatch();
  const deleteRecord = useDeleteRecord();

  const q = search.trim().toLowerCase();
  const shown = useMemo(
    () =>
      q
        ? orders.filter((o) =>
            [o.retailer, o.location, o.catalog_name, o.notes].some((f) => f?.toLowerCase().includes(q)),
          )
        : orders,
    [orders, q],
  );

  // Drop selections that left the queue (dispatched or deleted elsewhere).
  const live = useMemo(() => new Set(orders.map((o) => o.id)), [orders]);
  const selectedIds = selected.filter((id) => live.has(id));
  const selectedOrders = orders.filter((o) => selectedIds.includes(o.id));
  const unprinted = orders.filter((o) => !o.slip_printed_at);
  const n = selectedIds.length;

  const confirmDispatch = () =>
    dispatch.mutate(
      { ids: selectedIds, sentOn: sentOn.format("YYYY-MM-DD") },
      {
        onSuccess: () => {
          setDispatchOpen(false);
          setSelected([]);
        },
      },
    );

  const columns: TableProps<QueuedOrder>["columns"] = [
    {
      title: "Ordered",
      dataIndex: "ordered_on",
      sorter: (a, b) => (a.ordered_on ?? "").localeCompare(b.ordered_on ?? ""),
      defaultSortOrder: "ascend",
      render: (d: string | null, o) => {
        const days = waitingDays(o);
        return (
          <Space direction="vertical" size={0}>
            <span>{d ? fmtDate(d) : "—"}</span>
            {days !== null && (
              <Text type={days > 7 ? "danger" : "secondary"} style={{ fontSize: 12 }}>
                {days === 0 ? "today" : `${days} ${days === 1 ? "day" : "days"} waiting`}
              </Text>
            )}
          </Space>
        );
      },
    },
    {
      title: "Retailer",
      dataIndex: "retailer",
      sorter: (a, b) => a.retailer.localeCompare(b.retailer),
      render: (r: string, o) => (
        <Space direction="vertical" size={0}>
          <Text strong>{r}</Text>
          {o.location && <Text type="secondary">{o.location}</Text>}
        </Space>
      ),
    },
    { title: "Catalog", dataIndex: "catalog_name" },
    {
      title: "Qty",
      key: "qty",
      align: "right",
      render: (_, o) => `${o.qty} ${o.type === "folder" ? "folder" : "box"}${o.qty === 1 ? "" : o.type === "box" ? "es" : "s"}`,
    },
    { title: "Notes", dataIndex: "notes", render: (t: string | null) => t ?? "" },
    {
      title: "Slip",
      dataIndex: "slip_printed_at",
      filters: [
        { text: "Printed", value: true },
        { text: "Not printed", value: false },
      ],
      onFilter: (v, o) => !!o.slip_printed_at === v,
      render: (at: string | null) =>
        at ? (
          <Tooltip title={`Printed ${dayjs(at).format("DD MMM YYYY, h:mm a")}`}>
            <Tag color="green" icon={<CheckOutlined />}>
              Printed
            </Tag>
          </Tooltip>
        ) : (
          <Tag>Not printed</Tag>
        ),
    },
    {
      key: "actions",
      width: 90,
      render: (_, o) => (
        <Space size={0}>
          <Button type="text" size="small" icon={<EditOutlined />} onClick={() => onEdit(o)} aria-label="Edit order" />
          <Popconfirm
            title="Delete this order?"
            okText="Delete"
            okButtonProps={{ danger: true }}
            onConfirm={() => deleteRecord.mutate(o.id)}
          >
            <Button type="text" size="small" danger icon={<DeleteOutlined />} aria-label="Delete order" />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <>
      <KpiRow
        items={[
          { title: "Orders waiting", value: orders.length },
          { title: "Folders", value: orders.filter((o) => o.type === "folder").reduce((t, o) => t + o.qty, 0) },
          { title: "Boxes", value: orders.filter((o) => o.type === "box").reduce((t, o) => t + o.qty, 0) },
          { title: "Slips not printed", value: unprinted.length },
        ]}
      />

      <Space wrap style={{ marginBottom: 12 }}>
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="Search retailer, city, catalog…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ width: 280 }}
          aria-label="Search queue"
        />
        <Button onClick={() => setSelected(unprinted.map((o) => o.id))} disabled={!unprinted.length}>
          Select not printed ({unprinted.length})
        </Button>
        <Button icon={<PrinterOutlined />} disabled={!n} onClick={() => setPrintOpen(true)}>
          Print slips{n ? ` (${n})` : ""}
        </Button>
        <Button
          type="primary"
          icon={<CheckOutlined />}
          disabled={!n}
          onClick={() => {
            setSentOn(dayjs());
            setDispatchOpen(true);
          }}
        >
          Mark dispatched{n ? ` (${n})` : ""}
        </Button>
        <Button icon={<PlusOutlined />} onClick={onAdd}>
          Add order
        </Button>
      </Space>

      <Table<QueuedOrder>
        rowKey="id"
        size="middle"
        loading={loading}
        columns={columns}
        dataSource={shown}
        rowSelection={{ selectedRowKeys: selectedIds, onChange: (keys) => setSelected(keys as number[]) }}
        pagination={sizeablePagination(50)}
        locale={{
          emptyText: (
            <Empty description="No orders waiting to be dispatched">
              <Button icon={<PlusOutlined />} onClick={onAdd}>
                Add order
              </Button>
            </Empty>
          ),
        }}
      />

      <PrintSlipsDialog
        key={printOpen ? "open" : "closed"}
        orders={selectedOrders}
        open={printOpen}
        onClose={() => setPrintOpen(false)}
      />

      <Modal
        title={`Mark ${n} ${n === 1 ? "order" : "orders"} as dispatched`}
        open={dispatchOpen}
        okText="Mark dispatched"
        confirmLoading={dispatch.isPending}
        onOk={confirmDispatch}
        onCancel={() => setDispatchOpen(false)}
        destroyOnHidden
      >
        <Space direction="vertical" style={{ width: "100%" }}>
          <Text>Date sent</Text>
          <DatePicker
            value={sentOn}
            onChange={(d) => d && setSentOn(d)}
            format="DD MMM YYYY"
            allowClear={false}
            style={{ width: "100%" }}
          />
          <Text type="secondary">
            They move to the Distribution Log, and their folders and boxes come off catalog stock.
          </Text>
        </Space>
      </Modal>
    </>
  );
}
