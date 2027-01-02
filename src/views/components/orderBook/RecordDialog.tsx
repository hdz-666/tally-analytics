import { useMemo } from "react";
import {
  AutoComplete,
  Button,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Radio,
  Select,
  Space,
} from "antd";
import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import type { Dayjs } from "dayjs";
import {
  useCatalogs,
  useClients,
  useCreateRecords,
  useUpdateRecord,
} from "@/viewmodels/useOrderBook";
import type {
  Catalog,
  CatalogType,
  OrderBookRecord,
  Presence,
  RecordInput,
  RecordStatus,
} from "@/models/orderBook";
import { catalogLabel, PRESENCE, STATUS } from "./shared";

/** One catalog in the order; each line is saved as its own record. */
interface LineValues {
  catalog_id: number;
  type: CatalogType;
  qty: number;
}

const MAX_LINES = 100; // the API's limit per save

interface RecordFormValues {
  sent_on?: Dayjs | null;
  ordered_on?: Dayjs | null;
  lines: LineValues[];
  retailer: string;
  location?: string;
  returned_qty?: number;
  status: RecordStatus;
  presence: Presence;
  presence_checked_on?: Dayjs | null;
  notes?: string;
}

const toForm = (r: OrderBookRecord): RecordFormValues => ({
  sent_on: r.sent_on ? dayjs(r.sent_on) : null,
  ordered_on: r.ordered_on ? dayjs(r.ordered_on) : null,
  lines: [{ catalog_id: r.catalog_id, type: r.type, qty: r.qty }],
  retailer: r.retailer,
  location: r.location ?? undefined,
  returned_qty: r.returned_qty,
  status: r.status,
  presence: r.presence,
  presence_checked_on: r.presence_checked_on ? dayjs(r.presence_checked_on) : null,
  notes: r.notes ?? undefined,
});

const ymd = (d: Dayjs | null | undefined) => d?.format("YYYY-MM-DD") ?? null;

const toInput = (v: RecordFormValues, line: LineValues): RecordInput => ({
  // An order still to dispatch has no sent date (and takes no stock yet).
  sent_on: v.status === "queued" ? null : ymd(v.sent_on),
  ordered_on: ymd(v.ordered_on),
  catalog_id: line.catalog_id,
  retailer: v.retailer.trim(),
  location: v.location?.trim() || null,
  type: line.type,
  qty: line.qty,
  returned_qty: v.status === "queued" ? 0 : (v.returned_qty ?? 0),
  status: v.status,
  presence: v.presence,
  presence_checked_on: v.presence_checked_on?.format("YYYY-MM-DD") ?? null,
  notes: v.notes?.trim() || null,
});

const stockHint = (c: Catalog) => {
  const s = (n: number | null) => (n === null ? "—" : String(n));
  return `folders ${s(c.folder_stock)} · boxes ${s(c.box_stock)}`;
};

export default function RecordDialog({
  record,
  open,
  onClose,
  defaultStatus = "sent",
}: {
  /** null = new record */
  record: OrderBookRecord | null;
  open: boolean;
  onClose: () => void;
  /** For a new record: "queued" adds an order to the Dispatch Queue. */
  defaultStatus?: RecordStatus;
}) {
  const [form] = Form.useForm<RecordFormValues>();
  const { data: catalogs = [] } = useCatalogs();
  const { data: clients = [] } = useClients();
  const createRecords = useCreateRecords();
  const updateRecord = useUpdateRecord();
  const saving = createRecords.isPending || updateRecord.isPending;

  const locationOf = useMemo(
    () => new Map(clients.map((c) => [c.name, c.location])),
    [clients],
  );
  const lines: Partial<LineValues>[] = Form.useWatch("lines", form) ?? [];
  const status: RecordStatus | undefined = Form.useWatch("status", form);
  const queued = (status ?? record?.status ?? defaultStatus) === "queued";

  const catalogOptions = useMemo(
    () => catalogs.map((c) => ({ value: c.id, label: catalogLabel(c), hint: stockHint(c) })),
    [catalogs],
  );

  const submit = async () => {
    const values = await form.validateFields();
    const bodies = values.lines.map((line) => toInput(values, line));
    if (record) await updateRecord.mutateAsync({ id: record.id, body: bodies[0] });
    else await createRecords.mutateAsync(bodies);
    onClose();
  };

  return (
    <Modal
      title={
        record
          ? `${record.status === "queued" ? "Modify Order" : "Modify Record"} — ${record.retailer}`
          : defaultStatus === "queued"
            ? "Add Order to Dispatch"
            : "Add Record"
      }
      open={open}
      okText={record ? "Save" : lines.length > 1 ? `Add ${lines.length}` : "Add"}
      confirmLoading={saving}
      onOk={submit}
      onCancel={onClose}
      width={640}
      destroyOnHidden
    >
      <Form
        form={form}
        layout="vertical"
        preserve={false}
        initialValues={
          record
            ? toForm(record)
            : {
                sent_on: dayjs(),
                ordered_on: dayjs(),
                lines: [{ type: "folder", qty: 1 }],
                status: defaultStatus,
                presence: "unknown",
              }
        }
        onValuesChange={(changed: Partial<RecordFormValues>) => {
          // A presence change is a check made today unless a date is picked.
          if ("presence" in changed) {
            form.setFieldValue("presence_checked_on", changed.presence === "unknown" ? null : dayjs());
          }
          // Sending an order from the queue: it went out today unless changed.
          if (changed.status && changed.status !== "queued" && !form.getFieldValue("sent_on")) {
            form.setFieldValue("sent_on", dayjs());
          }
        }}
      >
        <Space size={16} align="start" wrap>
          {queued ? (
            <Form.Item name="ordered_on" label="Order date" rules={[{ required: true }]}>
              <DatePicker format="DD MMM YYYY" />
            </Form.Item>
          ) : (
            <>
              <Form.Item name="sent_on" label="Date sent" rules={[{ required: true }]}>
                <DatePicker format="DD MMM YYYY" />
              </Form.Item>
              {/* Keep the original order date once it's dispatched. */}
              <Form.Item name="ordered_on" hidden>
                <DatePicker />
              </Form.Item>
            </>
          )}
        </Space>

        <Space size={16} align="start" style={{ display: "flex" }} wrap>
          <Form.Item
            name="retailer"
            label="Retailer"
            rules={[{ required: true, whitespace: true }]}
            extra="Pick a Tally party, or type a new name and fix it later."
            style={{ width: 340 }}
          >
            <AutoComplete
              options={clients.map((c) => ({ value: c.name }))}
              filterOption={(input, option) =>
                (option?.value ?? "").toLowerCase().includes(input.toLowerCase())
              }
              onSelect={(name: string) => {
                const city = locationOf.get(name);
                if (city) form.setFieldValue("location", city);
              }}
              placeholder="Search parties"
            />
          </Form.Item>
          <Form.Item name="location" label="Location" style={{ width: 200 }}>
            <Input placeholder="City" />
          </Form.Item>
        </Space>

        <Form.List name="lines">
          {(fields, { add, remove }) => (
            <div style={{ marginBottom: 24 }}>
              {fields.map(({ key, name }, i) => (
                <div key={key} style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                  <Form.Item
                    name={[name, "catalog_id"]}
                    label={i === 0 ? "Catalog" : undefined}
                    rules={[{ required: true, message: "Pick a catalog" }]}
                    style={{ flex: 1, minWidth: 0, marginBottom: 12 }}
                  >
                    <Select
                      showSearch
                      autoFocus={i > 0}
                      aria-label="Catalog"
                      optionFilterProp="label"
                      placeholder="Catalog"
                      options={catalogOptions}
                      optionRender={(o) => (
                        <Space style={{ justifyContent: "space-between", width: "100%" }}>
                          <span>{o.data.label}</span>
                          <span style={{ color: "#8c8c8c", fontSize: 12 }}>{o.data.hint}</span>
                        </Space>
                      )}
                    />
                  </Form.Item>
                  <Form.Item
                    name={[name, "type"]}
                    label={i === 0 ? "Type" : undefined}
                    rules={[{ required: true }]}
                    style={{ marginBottom: 12 }}
                  >
                    <Radio.Group optionType="button" style={{ whiteSpace: "nowrap" }}>
                      <Radio value="folder">Folder</Radio>
                      <Radio value="box">Box</Radio>
                    </Radio.Group>
                  </Form.Item>
                  <Form.Item
                    name={[name, "qty"]}
                    label={i === 0 ? "Qty" : undefined}
                    rules={[{ required: true, message: "Enter qty" }]}
                    style={{ marginBottom: 12 }}
                  >
                    <InputNumber aria-label="Qty" min={1} precision={0} style={{ width: 72 }} />
                  </Form.Item>
                  {fields.length > 1 && (
                    <Form.Item
                      label={i === 0 ? " " : undefined}
                      colon={false}
                      style={{ marginBottom: 12 }}
                    >
                      <Button
                        type="text"
                        danger
                        icon={<DeleteOutlined />}
                        aria-label={`Remove catalog ${i + 1}`}
                        onClick={() => remove(name)}
                      />
                    </Form.Item>
                  )}
                </div>
              ))}
              {!record && (
                <Button
                  type="dashed"
                  block
                  icon={<PlusOutlined />}
                  disabled={fields.length >= MAX_LINES}
                  // Orders tend to be all folders or all boxes: keep the last type.
                  onClick={() => add({ type: lines[lines.length - 1]?.type ?? "folder", qty: 1 })}
                >
                  Add another catalog
                </Button>
              )}
            </div>
          )}
        </Form.List>

        <Space size={16} align="start" wrap>
          <Form.Item name="status" label="Status">
            <Select
              style={{ width: 140 }}
              options={Object.entries(STATUS).map(([value, s]) => ({ value, label: s.label }))}
            />
          </Form.Item>
          {!queued && (
          <>
          {/* A single count can't be split over several catalogs. */}
          {lines.length <= 1 && (
            <Form.Item
              name="returned_qty"
              label="Returned"
              tooltip="Copies the retailer sent back. They go back into catalog stock."
            >
              <InputNumber min={0} max={lines[0]?.qty ?? undefined} precision={0} style={{ width: 90 }} />
            </Form.Item>
          )}
          <Form.Item
            name="presence"
            label="Presence"
            tooltip="Is the catalog still at the retailer's shop?"
          >
            <Select
              style={{ width: 140 }}
              options={Object.entries(PRESENCE).map(([value, p]) => ({ value, label: p.label }))}
            />
          </Form.Item>
          <Form.Item name="presence_checked_on" label="Checked on">
            <DatePicker format="DD MMM YYYY" />
          </Form.Item>
          </>
          )}
        </Space>

        <Form.Item name="notes" label="Notes">
          <Input.TextArea rows={2} maxLength={4000} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
