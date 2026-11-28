import { useState } from "react";
import {
  Button,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  TreeSelect,
} from "antd";
import dayjs from "dayjs";
import type { Dayjs } from "dayjs";
import { useStockGroups } from "@/viewmodels/useStock";
import {
  useCatalogs,
  useCreateCatalog,
  useDeleteCatalog,
  useUpdateCatalog,
} from "@/viewmodels/useOrderBook";
import type { Catalog, CatalogInput } from "@/models/orderBook";
import { catalogLabel } from "./shared";

interface CatalogFormValues {
  name: string;
  stock_group?: string;
  folder_stock?: number | null;
  box_stock?: number | null;
  versions?: [Dayjs | null, Dayjs | null];
}

const toInput = (v: CatalogFormValues): CatalogInput => ({
  name: v.name.trim(),
  stock_group: v.stock_group ?? null,
  folder_stock: v.folder_stock ?? null,
  box_stock: v.box_stock ?? null,
  version_from: v.versions?.[0]?.year() ?? null,
  version_to: v.versions?.[1]?.year() ?? null,
});

const toForm = (c: Catalog): CatalogFormValues => ({
  name: c.name,
  stock_group: c.stock_group ?? undefined,
  folder_stock: c.folder_stock,
  box_stock: c.box_stock,
  versions:
    c.version_from || c.version_to
      ? [
          c.version_from ? dayjs().year(c.version_from) : null,
          c.version_to ? dayjs().year(c.version_to) : null,
        ]
      : undefined,
});

/** Name, category, stock, version years — shared by add and modify. */
function CatalogFields() {
  const { data: groups = [] } = useStockGroups();
  const treeData = groups.map((g) => ({
    id: g.name,
    pId: g.parent ?? null,
    title: g.name,
    value: g.name,
  }));
  return (
    <>
      <Form.Item name="name" label="Name" rules={[{ required: true, whitespace: true }]}>
        <Input placeholder="e.g. Zurich Season 8" />
      </Form.Item>
      <Form.Item
        name="stock_group"
        label="Category"
        tooltip="The Tally stock group this catalog belongs to. Company execs only see catalogs in their categories; unassigned ones are visible to staff only."
      >
        <TreeSelect
          treeDataSimpleMode
          treeData={treeData}
          showSearch
          allowClear
          treeNodeFilterProp="title"
          placeholder="Not assigned"
        />
      </Form.Item>
      <Space size={16} align="start" wrap>
        <Form.Item
          name="folder_stock"
          label="Folders in stock"
          tooltip="Leave empty to not track. Each record sent as a folder reduces it; it can go negative."
        >
          <InputNumber precision={0} placeholder="Not tracked" style={{ width: 150 }} />
        </Form.Item>
        <Form.Item
          name="box_stock"
          label="Boxes in stock"
          tooltip="Leave empty to not track. Each record sent as a box reduces it; it can go negative."
        >
          <InputNumber precision={0} placeholder="Not tracked" style={{ width: 150 }} />
        </Form.Item>
      </Space>
      <Form.Item name="versions" label="Version (from year – to year)">
        <DatePicker.RangePicker picker="year" allowEmpty={[true, true]} />
      </Form.Item>
    </>
  );
}

export function AddCatalogModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [form] = Form.useForm<CatalogFormValues>();
  const createCatalog = useCreateCatalog();

  const submit = async () => {
    const values = await form.validateFields();
    await createCatalog.mutateAsync(toInput(values));
    onClose();
  };

  return (
    <Modal
      title="Add Catalog"
      open={open}
      okText="Add"
      confirmLoading={createCatalog.isPending}
      onOk={submit}
      onCancel={onClose}
      destroyOnHidden
    >
      <Form form={form} layout="vertical" preserve={false}>
        <CatalogFields />
      </Form>
    </Modal>
  );
}

export function ModifyCatalogModal({
  open,
  onClose,
  allowDelete,
  initialId,
}: {
  open: boolean;
  onClose: () => void;
  allowDelete: boolean;
  /** Pre-select a catalog, e.g. when opened from the analysis table. */
  initialId?: number | null;
}) {
  const [form] = Form.useForm<CatalogFormValues>();
  const { data: catalogs = [] } = useCatalogs();
  const updateCatalog = useUpdateCatalog();
  const deleteCatalog = useDeleteCatalog();
  const [catalogId, setCatalogId] = useState<number | null>(initialId ?? null);

  const close = () => {
    setCatalogId(null);
    onClose();
  };

  const pick = (id: number) => {
    setCatalogId(id);
    const catalog = catalogs.find((c) => c.id === id);
    if (catalog) {
      // Reset first so fields the new catalog leaves empty don't keep the
      // previous catalog's values.
      form.resetFields();
      form.setFieldsValue(toForm(catalog));
    }
  };

  const submit = async () => {
    if (catalogId === null) return;
    const values = await form.validateFields();
    await updateCatalog.mutateAsync({ id: catalogId, body: toInput(values) });
    close();
  };

  const remove = async () => {
    if (catalogId === null) return;
    await deleteCatalog.mutateAsync(catalogId);
    close();
  };

  const initial = catalogs.find((c) => c.id === initialId);

  return (
    <Modal
      title="Modify Catalog"
      open={open}
      onCancel={close}
      destroyOnHidden
      footer={
        <Space>
          {allowDelete && (
            <Popconfirm
              title="Delete this catalog?"
              description="Only possible if it has no distribution records."
              okText="Delete"
              okButtonProps={{ danger: true }}
              onConfirm={remove}
              disabled={catalogId === null}
            >
              <Button danger disabled={catalogId === null} loading={deleteCatalog.isPending}>
                Delete
              </Button>
            </Popconfirm>
          )}
          <Button onClick={close}>Cancel</Button>
          <Button
            type="primary"
            onClick={submit}
            disabled={catalogId === null}
            loading={updateCatalog.isPending}
          >
            Save
          </Button>
        </Space>
      }
    >
      <Form layout="vertical">
        <Form.Item label="Catalog">
          <Select
            showSearch
            optionFilterProp="label"
            placeholder="Choose a catalog to modify"
            value={catalogId ?? undefined}
            onChange={pick}
            options={catalogs.map((c) => ({ value: c.id, label: catalogLabel(c) }))}
          />
        </Form.Item>
      </Form>
      {/* Always mounted so pick() can fill it; disabled until one is chosen. */}
      <Form
        form={form}
        layout="vertical"
        disabled={catalogId === null}
        initialValues={initial ? toForm(initial) : undefined}
      >
        <CatalogFields />
      </Form>
    </Modal>
  );
}
