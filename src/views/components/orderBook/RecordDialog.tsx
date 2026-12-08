import { useMemo } from "react";
import {
  AutoComplete,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Radio,
  Select,
  Space,
} from "antd";
import dayjs from "dayjs";
import type { Dayjs } from "dayjs";
import {
  useCatalogs,
  useClients,
  useCreateRecord,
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

interface RecordFormValues {
  sent_on?: Dayjs | null;
  ordered_on?: Dayjs | null;
  catalog_id: number;
  retailer: string;
  location?: string;
  type: CatalogType;
  qty: number;
  returned_qty?: number;
  status: RecordStatus;
  presence: Presence;
  presence_checked_on?: Dayjs | null;
  notes?: string;
}

const toForm = (r: OrderBookRecord): RecordFormValues => ({
  sent_on: r.sent_on ? dayjs(r.sent_on) : null,
  ordered_on: r.ordered_on ? dayjs(r.ordered_on) : null,
  catalog_id: r.catalog_id,
  retailer: r.retailer,
  location: r.location ?? undefined,
  type: r.type,
  qty: r.qty,
  returned_qty: r.returned_qty,
  status: r.status,
  presence: r.presence,
  presence_checked_on: r.presence_checked_on ? dayjs(r.presence_checked_on) : null,
  notes: r.notes ?? undefined,
});

const ymd = (d: Dayjs | null | undefined) => d?.format("YYYY-MM-DD") ?? null;

const toInput = (v: RecordFormValues): RecordInput => ({
  // An order still to dispatch has no sent date (and takes no stock yet).
  sent_on: v.status === "queued" ? null : ymd(v.sent_on),
  ordered_on: ymd(v.ordered_on),
  catalog_id: v.catalog_id,
  retailer: v.retailer.trim(),
  location: v.location?.trim() || null,
  type: v.type,
  qty: v.qty,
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
  const createRecord = useCreateRecord();
  const updateRecord = useUpdateRecord();
  const saving = createRecord.isPending || updateRecord.isPending;

  const locationOf = useMemo(
    () => new Map(clients.map((c) => [c.name, c.location])),
    [clients],
  );
  const qty = Form.useWatch("qty", form);
  const status: RecordStatus | undefined = Form.useWatch("status", form);
  const queued = (status ?? record?.status ?? defaultStatus) === "queued";

  const submit = async () => {
    const values = await form.validateFields();
    const body = toInput(values);
    if (record) await updateRecord.mutateAsync({ id: record.id, body });
    else await createRecord.mutateAsync(body);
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
      okText={record ? "Save" : "Add"}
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
                type: "folder",
                qty: 1,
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
          <Form.Item name="type" label="Type" rules={[{ required: true }]}>
            <Radio.Group optionType="button">
              <Radio value="folder">Folder</Radio>
              <Radio value="box">Box</Radio>
            </Radio.Group>
          </Form.Item>
          <Form.Item name="qty" label="Qty" rules={[{ required: true }]}>
            <InputNumber min={1} precision={0} style={{ width: 90 }} />
          </Form.Item>
        </Space>

        <Form.Item name="catalog_id" label="Catalog" rules={[{ required: true }]}>
          <Select
            showSearch
            optionFilterProp="label"
            placeholder="Catalog"
            options={catalogs.map((c) => ({
              value: c.id,
              label: catalogLabel(c),
              hint: stockHint(c),
            }))}
            optionRender={(o) => (
              <Space style={{ justifyContent: "space-between", width: "100%" }}>
                <span>{o.data.label}</span>
                <span style={{ color: "#8c8c8c", fontSize: 12 }}>{o.data.hint}</span>
              </Space>
            )}
          />
        </Form.Item>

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

        <Space size={16} align="start" wrap>
          <Form.Item name="status" label="Status">
            <Select
              style={{ width: 140 }}
              options={Object.entries(STATUS).map(([value, s]) => ({ value, label: s.label }))}
            />
          </Form.Item>
          {!queued && (
          <>
          <Form.Item
            name="returned_qty"
            label="Returned"
            tooltip="Copies the retailer sent back. They go back into catalog stock."
          >
            <InputNumber min={0} max={qty ?? undefined} precision={0} style={{ width: 90 }} />
          </Form.Item>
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
