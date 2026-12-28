import { useState } from "react";
import {
  AutoComplete,
  Button,
  Card,
  Col,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Radio,
  Row,
  Select,
  Space,
  Table,
  Tag,
  TreeSelect,
  Typography,
} from "antd";
import type { TableProps } from "antd";
import { DeleteOutlined, EditOutlined, PlusOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import type { Dayjs } from "dayjs";
import type {
  CostBasis,
  CostPrice,
  DirectCost,
  DirectCostBasis,
  Loan,
  Overhead,
  PctCost,
  PctCostKind,
} from "@/models/profit";
import type { StockGroup } from "@/models/stock";
import {
  useCostPrices,
  useDirectCosts,
  useLoans,
  useOverheads,
  usePctCosts,
  useSettingsMutations,
} from "@/viewmodels/useProfit";
import { useStockItems } from "@/viewmodels/useStock";
import { inr } from "@/lib/format";
import { groupTreeData } from "@/views/components/filters/PeriodFilterBar";

const { Text } = Typography;

const rupees = (v: number) =>
  `₹${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(v)}`;
const pct = (v: number) => `${+v.toFixed(4)}%`;
const fmtDate = (d: string | null) => (d ? dayjs(d).format("DD MMM YYYY") : "—");
const ymd = (d: Dayjs | null | undefined) => (d ? d.format("YYYY-MM-DD") : null);
const blank = (s: string | undefined | null) => (s?.trim() ? s.trim() : null);

/** Edit + delete buttons for a settings row. */
function RowActions({ onEdit, onDelete, what }: { onEdit: () => void; onDelete: () => void; what: string }) {
  return (
    <Space size={0}>
      <Button type="text" size="small" icon={<EditOutlined />} onClick={onEdit} aria-label={`Edit ${what}`} />
      <Popconfirm title={`Delete this ${what}?`} onConfirm={onDelete} okText="Delete" okButtonProps={{ danger: true }}>
        <Button type="text" size="small" danger icon={<DeleteOutlined />} aria-label={`Delete ${what}`} />
      </Popconfirm>
    </Space>
  );
}

/** Modal + form that mounts fresh on every open, so initialValues apply. */
function FormModal<T extends object>({
  title,
  open,
  initialValues,
  saving,
  onCancel,
  onSubmit,
  children,
}: {
  title: string;
  open: boolean;
  initialValues: Partial<T>;
  saving: boolean;
  onCancel: () => void;
  onSubmit: (values: T) => void;
  children: React.ReactNode;
}) {
  const [form] = Form.useForm<T>();
  return (
    <Modal
      title={title}
      open={open}
      onCancel={onCancel}
      onOk={() => form.validateFields().then(onSubmit)}
      okText="Save"
      confirmLoading={saving}
      destroyOnHidden
    >
      <Form form={form} layout="vertical" initialValues={initialValues} preserve={false}>
        {children}
      </Form>
    </Modal>
  );
}

// ── cost prices ──────────────────────────────────────────────────────────────

type Target = "item" | "category" | "all";

interface CostForm {
  target: Target;
  item?: string;
  stock_group?: string;
  basis: CostBasis;
  value: number;
  notes?: string;
}

export interface CostPriceDraft {
  item: string;
  value?: number;
}

const targetOf = (c: CostPrice): Target => (c.item ? "item" : c.stock_group ? "category" : "all");

function CostPricesCard({
  groups,
  draft,
  onDraftDone,
}: {
  groups: StockGroup[];
  /** Pre-filled "set cost for this item" from the products table. */
  draft: CostPriceDraft | null;
  onDraftDone: () => void;
}) {
  const { data = [], isLoading } = useCostPrices();
  const { create, update, remove } = useSettingsMutations("costPrices", "Cost price");
  const { data: items = [] } = useStockItems();
  const [editing, setEditing] = useState<CostPrice | "new" | null>(null);

  const open = editing !== null || draft !== null;
  const close = () => {
    setEditing(null);
    onDraftDone();
  };

  const initial: Partial<CostForm> =
    editing && editing !== "new"
      ? {
          target: targetOf(editing),
          item: editing.item ?? undefined,
          stock_group: editing.stock_group ?? undefined,
          basis: editing.basis,
          value: editing.value,
          notes: editing.notes ?? undefined,
        }
      : draft
        ? { target: "item", item: draft.item, basis: "per_unit", value: draft.value }
        : { target: "all", basis: "pct_sales" };

  const submit = (v: CostForm) => {
    const body = {
      item: v.target === "item" ? v.item! : null,
      stock_group: v.target === "category" ? v.stock_group! : null,
      basis: v.target === "item" ? v.basis : "pct_sales",
      value: v.value,
      notes: blank(v.notes),
    };
    const opts = { onSuccess: close };
    if (editing && editing !== "new") update.mutate({ id: editing.id, body }, opts);
    else create.mutate(body, opts);
  };

  const columns: TableProps<CostPrice>["columns"] = [
    {
      title: "Applies to",
      key: "target",
      render: (_, c) =>
        c.item ? (
          <Space><Tag color="blue">Item</Tag>{c.item}</Space>
        ) : c.stock_group ? (
          <Space><Tag color="geekblue">Category</Tag>{c.stock_group}</Space>
        ) : (
          <Tag>All products (default)</Tag>
        ),
    },
    {
      title: "Cost",
      key: "cost",
      align: "right",
      render: (_, c) => (c.basis === "per_unit" ? `${rupees(c.value)} / unit` : `${pct(c.value)} of sale value`),
    },
    { title: "Notes", dataIndex: "notes", render: (n: string | null) => n ?? "" },
    {
      key: "actions",
      width: 90,
      render: (_, c) => <RowActions what="cost price" onEdit={() => setEditing(c)} onDelete={() => remove.mutate(c.id)} />,
    },
  ];

  return (
    <Card
      size="small"
      title="Cost prices"
      extra={<Button icon={<PlusOutlined />} onClick={() => setEditing("new")}>Add</Button>}
    >
      <Text type="secondary" style={{ display: "block", marginBottom: 12 }}>
        What a product costs you. An item price beats a category %, which beats the default. Without one, Tally's
        average purchase rate is used if it looks real.
      </Text>
      <Table<CostPrice> rowKey="id" size="small" loading={isLoading} columns={columns} dataSource={data} pagination={false} />
      <FormModal<CostForm>
        title={editing && editing !== "new" ? "Edit cost price" : "Add cost price"}
        open={open}
        initialValues={initial}
        saving={create.isPending || update.isPending}
        onCancel={close}
        onSubmit={submit}
      >
        <Form.Item name="target" label="Applies to">
          <Radio.Group
            options={[
              { value: "all", label: "All products" },
              { value: "category", label: "A category" },
              { value: "item", label: "One item" },
            ]}
            optionType="button"
          />
        </Form.Item>
        <Form.Item noStyle dependencies={["target"]}>
          {({ getFieldValue }) => {
            const target: Target = getFieldValue("target");
            return (
              <>
                {target === "category" && (
                  <Form.Item name="stock_group" label="Category" rules={[{ required: true, message: "Pick a category" }]}>
                    <TreeSelect treeDataSimpleMode showSearch treeData={groupTreeData(groups)} treeNodeFilterProp="title" virtual={false} />
                  </Form.Item>
                )}
                {target === "item" && (
                  <>
                    <Form.Item name="item" label="Item" rules={[{ required: true, message: "Pick an item" }]}>
                      <Select showSearch options={items.map((i) => ({ value: i.name, label: i.name }))} />
                    </Form.Item>
                    <Form.Item name="basis" label="Cost as">
                      <Radio.Group
                        options={[
                          { value: "per_unit", label: "₹ per unit" },
                          { value: "pct_sales", label: "% of sale value" },
                        ]}
                      />
                    </Form.Item>
                  </>
                )}
              </>
            );
          }}
        </Form.Item>
        <Form.Item noStyle dependencies={["target", "basis"]}>
          {({ getFieldValue }) => {
            const perUnit = getFieldValue("target") === "item" && getFieldValue("basis") === "per_unit";
            return (
              <Form.Item
                name="value"
                label={perUnit ? "Cost per unit (₹)" : "Cost as % of sale value"}
                extra={perUnit ? undefined : "e.g. 65 means a ₹100 sale costs you ₹65"}
                rules={[{ required: true, message: "Enter the cost" }]}
              >
                <InputNumber min={0} max={perUnit ? undefined : 1000} style={{ width: "100%" }} addonAfter={perUnit ? "₹" : "%"} />
              </Form.Item>
            );
          }}
        </Form.Item>
        <Form.Item name="notes" label="Notes">
          <Input maxLength={512} />
        </Form.Item>
      </FormModal>
    </Card>
  );
}

// ── direct costs ─────────────────────────────────────────────────────────────

const BASIS_LABEL: Record<DirectCostBasis, string> = {
  pct_sales: "% of sale value",
  pct_cost: "% of product cost",
  per_unit: "₹ per unit sold",
};

interface DirectForm {
  name: string;
  basis: DirectCostBasis;
  rate: number;
  stock_group?: string;
  notes?: string;
}

function DirectCostsCard({ groups }: { groups: StockGroup[] }) {
  const { data = [], isLoading } = useDirectCosts();
  const { create, update, remove } = useSettingsMutations("directCosts", "Direct cost");
  const [editing, setEditing] = useState<DirectCost | "new" | null>(null);

  const submit = (v: DirectForm) => {
    const body = { ...v, stock_group: v.stock_group ?? null, notes: blank(v.notes) };
    const opts = { onSuccess: () => setEditing(null) };
    if (editing && editing !== "new") update.mutate({ id: editing.id, body }, opts);
    else create.mutate(body, opts);
  };

  const columns: TableProps<DirectCost>["columns"] = [
    { title: "Cost", dataIndex: "name", render: (n: string) => <Text strong>{n}</Text> },
    {
      title: "Rate",
      key: "rate",
      align: "right",
      render: (_, d) => (d.basis === "per_unit" ? `${rupees(d.rate)} / unit` : `${pct(d.rate)} of ${d.basis === "pct_sales" ? "sales" : "cost"}`),
    },
    { title: "Applies to", dataIndex: "stock_group", render: (g: string | null) => g ?? <Tag>All products</Tag> },
    { title: "Notes", dataIndex: "notes", render: (n: string | null) => n ?? "" },
    {
      key: "actions",
      width: 90,
      render: (_, d) => <RowActions what="direct cost" onEdit={() => setEditing(d)} onDelete={() => remove.mutate(d.id)} />,
    },
  ];

  const initial: Partial<DirectForm> =
    editing && editing !== "new"
      ? { ...editing, stock_group: editing.stock_group ?? undefined, notes: editing.notes ?? undefined }
      : { name: "Freight", basis: "pct_sales" };

  return (
    <Card
      size="small"
      title="Freight & other direct costs"
      extra={<Button icon={<PlusOutlined />} onClick={() => setEditing("new")}>Add</Button>}
    >
      <Text type="secondary" style={{ display: "block", marginBottom: 12 }}>
        Costs charged on every sale, such as freight, packing or commission. All matching rates add up.
      </Text>
      <Table<DirectCost> rowKey="id" size="small" loading={isLoading} columns={columns} dataSource={data} pagination={false} />
      <FormModal<DirectForm>
        title={editing && editing !== "new" ? "Edit direct cost" : "Add direct cost"}
        open={editing !== null}
        initialValues={initial}
        saving={create.isPending || update.isPending}
        onCancel={() => setEditing(null)}
        onSubmit={submit}
      >
        <Form.Item name="name" label="Name" rules={[{ required: true, whitespace: true, message: "Name the cost" }]}>
          <AutoComplete
            maxLength={64}
            options={["Freight", "Packing", "Commission", "Insurance", "Loading"].map((value) => ({ value }))}
          />
        </Form.Item>
        <Form.Item name="basis" label="Charged as">
          <Select options={Object.entries(BASIS_LABEL).map(([value, label]) => ({ value, label }))} />
        </Form.Item>
        <Form.Item name="rate" label="Rate" rules={[{ required: true, message: "Enter the rate" }]}>
          <InputNumber min={0} style={{ width: "100%" }} />
        </Form.Item>
        <Form.Item name="stock_group" label="Category" extra="Leave empty to apply to every product">
          <TreeSelect allowClear treeDataSimpleMode showSearch treeData={groupTreeData(groups)} treeNodeFilterProp="title" virtual={false} />
        </Form.Item>
        <Form.Item name="notes" label="Notes">
          <Input maxLength={512} />
        </Form.Item>
      </FormModal>
    </Card>
  );
}

// ── % of sales overheads / interest ──────────────────────────────────────────

const KIND_LABEL: Record<PctCostKind, { label: string; color: string }> = {
  overhead: { label: "Overhead", color: "purple" },
  interest: { label: "Interest", color: "gold" },
};

interface PctForm {
  name: string;
  kind: PctCostKind;
  pct: number;
  months?: [Dayjs | null, Dayjs | null] | null;
  notes?: string;
}

const monthSpan = (from: string | null, to: string | null) =>
  !from && !to
    ? "Every month"
    : `${from ? dayjs(from).format("MMM YYYY") : "…"} – ${to ? dayjs(to).format("MMM YYYY") : "ongoing"}`;

function PctCostsCard() {
  const { data = [], isLoading } = usePctCosts();
  const { create, update, remove } = useSettingsMutations("pctCosts", "Percentage cost");
  const [editing, setEditing] = useState<PctCost | PctCostKind | null>(null);
  const isEdit = editing !== null && typeof editing === "object";

  const submit = (v: PctForm) => {
    const body = {
      name: v.name.trim(),
      kind: v.kind,
      pct: v.pct,
      from_month: ymd(v.months?.[0]?.startOf("month")),
      to_month: ymd(v.months?.[1]?.startOf("month")),
      notes: blank(v.notes),
    };
    const opts = { onSuccess: () => setEditing(null) };
    if (isEdit) update.mutate({ id: editing.id, body }, opts);
    else create.mutate(body, opts);
  };

  const ongoing = (kind: PctCostKind) =>
    data.filter((c) => c.kind === kind && !c.to_month).reduce((t, c) => t + c.pct, 0);

  const columns: TableProps<PctCost>["columns"] = [
    { title: "Name", dataIndex: "name", render: (n: string) => <Text strong>{n}</Text> },
    {
      title: "Type",
      dataIndex: "kind",
      render: (k: PctCostKind) => <Tag color={KIND_LABEL[k].color}>{KIND_LABEL[k].label}</Tag>,
    },
    { title: "% of Sales", dataIndex: "pct", align: "right", render: pct },
    { title: "Months", key: "months", render: (_, c) => monthSpan(c.from_month, c.to_month) },
    { title: "Notes", dataIndex: "notes", render: (n: string | null) => n ?? "" },
    {
      key: "actions",
      width: 90,
      render: (_, c) => (
        <RowActions what="percentage cost" onEdit={() => setEditing(c)} onDelete={() => remove.mutate(c.id)} />
      ),
    },
  ];

  const initial: Partial<PctForm> = isEdit
    ? {
        name: editing.name,
        kind: editing.kind,
        pct: editing.pct,
        months:
          editing.from_month || editing.to_month
            ? [editing.from_month ? dayjs(editing.from_month) : null, editing.to_month ? dayjs(editing.to_month) : null]
            : null,
        notes: editing.notes ?? undefined,
      }
    : { kind: (editing as PctCostKind | null) ?? "overhead" };

  return (
    <Card
      size="small"
      title="Overheads & interest as % of sales"
      extra={
        <Space>
          <Button icon={<PlusOutlined />} onClick={() => setEditing("overhead")}>
            Overhead %
          </Button>
          <Button icon={<PlusOutlined />} onClick={() => setEditing("interest")}>
            Interest %
          </Button>
        </Space>
      }
    >
      <Text type="secondary" style={{ display: "block", marginBottom: 12 }}>
        Charged on each month's sales (before tax) and taken off gross profit. They also apply when you filter to a
        category, since they scale with its sales.
        {data.length > 0 && ` Ongoing now: ${pct(ongoing("overhead"))} overheads, ${pct(ongoing("interest"))} interest.`}
      </Text>
      <Table<PctCost> rowKey="id" size="small" loading={isLoading} columns={columns} dataSource={data} pagination={false} />
      <FormModal<PctForm>
        title={isEdit ? "Edit percentage cost" : `Add ${initial.kind === "interest" ? "interest" : "overhead"} %`}
        open={editing !== null}
        initialValues={initial}
        saving={create.isPending || update.isPending}
        onCancel={() => setEditing(null)}
        onSubmit={submit}
      >
        <Form.Item name="kind" label="Type">
          <Radio.Group
            optionType="button"
            options={[
              { value: "overhead", label: "Overhead" },
              { value: "interest", label: "Interest" },
            ]}
          />
        </Form.Item>
        <Form.Item name="name" label="Name" rules={[{ required: true, whitespace: true, message: "Name the cost" }]}>
          <AutoComplete
            maxLength={64}
            options={["Rent", "Salaries", "Electricity", "Marketing", "Finance cost", "Bank interest", "Other"].map(
              (value) => ({ value }),
            )}
          />
        </Form.Item>
        <Form.Item
          name="pct"
          label="% of sales"
          extra="e.g. 3 means ₹3 for every ₹100 of sales"
          rules={[{ required: true, message: "Enter the percentage" }]}
        >
          <InputNumber min={0} max={100} step={0.25} style={{ width: "100%" }} addonAfter="%" />
        </Form.Item>
        <Form.Item name="months" label="Months (optional)" extra="Leave empty to apply to every month">
          <DatePicker.RangePicker picker="month" allowEmpty={[true, true]} style={{ width: "100%" }} />
        </Form.Item>
        <Form.Item name="notes" label="Notes">
          <Input maxLength={512} />
        </Form.Item>
      </FormModal>
    </Card>
  );
}

// ── overheads ────────────────────────────────────────────────────────────────

interface OverheadForm {
  cost_type: string;
  amount: number;
  months?: [Dayjs, Dayjs];
  notes?: string;
}

function OverheadsCard({ period }: { period: { from_date?: string; to_date?: string } }) {
  const { data = [], isLoading } = useOverheads(period);
  const { create, update, remove } = useSettingsMutations("overheads", "Overhead");
  const [editing, setEditing] = useState<Overhead | "new" | null>(null);
  const isEdit = editing !== null && editing !== "new";

  const submit = (v: OverheadForm) => {
    const opts = { onSuccess: () => setEditing(null) };
    if (isEdit) {
      update.mutate({ id: editing.id, body: { cost_type: v.cost_type.trim(), amount: v.amount, notes: blank(v.notes) } }, opts);
    } else {
      create.mutate(
        {
          cost_type: v.cost_type.trim(),
          amount: v.amount,
          from_month: ymd(v.months![0].startOf("month")),
          to_month: ymd(v.months![1].startOf("month")),
          notes: blank(v.notes),
        },
        opts,
      );
    }
  };

  const total = data.reduce((t, o) => t + o.amount, 0);
  const columns: TableProps<Overhead>["columns"] = [
    { title: "Month", dataIndex: "month", render: (m: string) => dayjs(m).format("MMM YYYY"),
      sorter: (a, b) => a.month.localeCompare(b.month), defaultSortOrder: "descend" },
    { title: "Type", dataIndex: "cost_type",
      filters: [...new Set(data.map((o) => o.cost_type))].map((t) => ({ text: t, value: t })),
      onFilter: (v, o) => o.cost_type === v },
    { title: "Amount", dataIndex: "amount", align: "right", render: rupees },
    { title: "Notes", dataIndex: "notes", render: (n: string | null) => n ?? "" },
    {
      key: "actions",
      width: 90,
      render: (_, o) => <RowActions what="overhead" onEdit={() => setEditing(o)} onDelete={() => remove.mutate(o.id)} />,
    },
  ];

  const now = dayjs();
  const initial: Partial<OverheadForm> = isEdit
    ? { cost_type: editing.cost_type, amount: editing.amount, notes: editing.notes ?? undefined }
    : { months: [now, now] };

  return (
    <Card
      size="small"
      title="Fixed monthly overheads (₹)"
      extra={<Button icon={<PlusOutlined />} onClick={() => setEditing("new")}>Add</Button>}
    >
      <Text type="secondary" style={{ display: "block", marginBottom: 12 }}>
        Rent, salaries, electricity and other running costs. These come off gross profit to give net profit.
        Showing the selected period — {inr(total)} in total.
      </Text>
      <Table<Overhead>
        rowKey="id"
        size="small"
        loading={isLoading}
        columns={columns}
        dataSource={data}
        pagination={{ pageSize: 12, hideOnSinglePage: true }}
      />
      <FormModal<OverheadForm>
        title={isEdit ? `Edit overhead — ${dayjs(editing.month).format("MMM YYYY")}` : "Add overhead"}
        open={editing !== null}
        initialValues={initial}
        saving={create.isPending || update.isPending}
        onCancel={() => setEditing(null)}
        onSubmit={submit}
      >
        <Form.Item name="cost_type" label="Type" rules={[{ required: true, whitespace: true, message: "Enter a type" }]}>
          <AutoComplete
            maxLength={32}
            options={["Rent", "Salaries", "Electricity", "Transport", "Labour", "Office", "Other"].map((value) => ({ value }))}
          />
        </Form.Item>
        <Form.Item name="amount" label="Amount per month (₹)" rules={[{ required: true, message: "Enter the amount" }]}>
          <InputNumber min={0} style={{ width: "100%" }} />
        </Form.Item>
        {!isEdit && (
          <Form.Item
            name="months"
            label="Months"
            extra="Adds the amount to every month in the range. A month that already has this type is replaced."
            rules={[{ required: true, message: "Pick the months" }]}
          >
            <DatePicker.RangePicker picker="month" style={{ width: "100%" }} />
          </Form.Item>
        )}
        <Form.Item name="notes" label="Notes">
          <Input maxLength={512} />
        </Form.Item>
      </FormModal>
    </Card>
  );
}

// ── loans ────────────────────────────────────────────────────────────────────

interface LoanForm {
  loan_name: string;
  principal: number;
  annual_rate_pct: number;
  start_date: Dayjs;
  end_date?: Dayjs | null;
  notes?: string;
}

function LoansCard() {
  const { data = [], isLoading } = useLoans();
  const { create, update, remove } = useSettingsMutations("loans", "Loan");
  const [editing, setEditing] = useState<Loan | "new" | null>(null);
  const isEdit = editing !== null && editing !== "new";

  const submit = (v: LoanForm) => {
    const body = {
      loan_name: v.loan_name.trim(),
      principal: v.principal,
      annual_rate_pct: v.annual_rate_pct,
      start_date: ymd(v.start_date),
      end_date: ymd(v.end_date),
      notes: blank(v.notes),
    };
    const opts = { onSuccess: () => setEditing(null) };
    if (isEdit) update.mutate({ id: editing.id, body }, opts);
    else create.mutate(body, opts);
  };

  const columns: TableProps<Loan>["columns"] = [
    { title: "Loan", dataIndex: "loan_name", render: (n: string) => <Text strong>{n}</Text> },
    { title: "Amount", dataIndex: "principal", align: "right", render: inr },
    { title: "Interest", dataIndex: "annual_rate_pct", align: "right", render: (v: number) => `${+v.toFixed(2)}% / year` },
    { title: "Per Month", dataIndex: "monthly_interest", align: "right", render: rupees },
    { title: "From", dataIndex: "start_date", render: fmtDate },
    { title: "Until", dataIndex: "end_date", render: (d: string | null) => (d ? fmtDate(d) : "Ongoing") },
    {
      key: "actions",
      width: 90,
      render: (_, l) => <RowActions what="loan" onEdit={() => setEditing(l)} onDelete={() => remove.mutate(l.id)} />,
    },
  ];

  const initial: Partial<LoanForm> = isEdit
    ? {
        loan_name: editing.loan_name,
        principal: editing.principal,
        annual_rate_pct: +editing.annual_rate_pct.toFixed(4),
        start_date: dayjs(editing.start_date),
        end_date: editing.end_date ? dayjs(editing.end_date) : null,
        notes: editing.notes ?? undefined,
      }
    : { start_date: dayjs().startOf("month") };

  return (
    <Card size="small" title="Loans" extra={<Button icon={<PlusOutlined />} onClick={() => setEditing("new")}>Add</Button>}>
      <Text type="secondary" style={{ display: "block", marginBottom: 12 }}>
        Interest is charged each month the loan is active: amount × yearly rate ÷ 12. If the balance changes, end the
        loan and add a new one from that month.
      </Text>
      <Table<Loan> rowKey="id" size="small" loading={isLoading} columns={columns} dataSource={data} pagination={false} />
      <FormModal<LoanForm>
        title={isEdit ? "Edit loan" : "Add loan"}
        open={editing !== null}
        initialValues={initial}
        saving={create.isPending || update.isPending}
        onCancel={() => setEditing(null)}
        onSubmit={submit}
      >
        <Form.Item name="loan_name" label="Name" rules={[{ required: true, whitespace: true, message: "Name the loan" }]}>
          <Input maxLength={256} placeholder="e.g. HDFC CC limit" />
        </Form.Item>
        <Row gutter={12}>
          <Col xs={24} sm={12}><Form.Item name="principal" label="Loan amount (₹)" rules={[{ required: true, message: "Enter the amount" }]}>
            <InputNumber min={1} style={{ width: "100%" }} />
          </Form.Item></Col>
          <Col xs={24} sm={12}><Form.Item name="annual_rate_pct" label="Interest % per year" rules={[{ required: true, message: "Enter the rate" }]}>
            <InputNumber min={0} max={100} step={0.25} style={{ width: "100%" }} />
          </Form.Item></Col>
        </Row>
        <Row gutter={12}>
          <Col xs={24} sm={12}><Form.Item name="start_date" label="From" rules={[{ required: true, message: "Pick a date" }]}>
            <DatePicker style={{ width: "100%" }} />
          </Form.Item></Col>
          <Col xs={24} sm={12}><Form.Item name="end_date" label="Until (optional)">
            <DatePicker style={{ width: "100%" }} />
          </Form.Item></Col>
        </Row>
        <Form.Item name="notes" label="Notes">
          <Input maxLength={512} />
        </Form.Item>
      </FormModal>
    </Card>
  );
}

export default function ProfitSettings({
  groups,
  period,
  costDraft,
  onCostDraftDone,
}: {
  groups: StockGroup[];
  period: { from_date?: string; to_date?: string };
  costDraft: CostPriceDraft | null;
  onCostDraftDone: () => void;
}) {
  return (
    <Space direction="vertical" size={16} style={{ width: "100%" }}>
      <CostPricesCard groups={groups} draft={costDraft} onDraftDone={onCostDraftDone} />
      <DirectCostsCard groups={groups} />
      <PctCostsCard />
      <OverheadsCard period={period} />
      <LoansCard />
    </Space>
  );
}
