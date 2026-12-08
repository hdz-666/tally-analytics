import { useMemo, useState } from "react";
import { Badge, Button, Card, Space, Tabs, Typography } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { useAuth } from "@/context/AuthContext";
import { canAddFolder, canModifyFolder } from "@/lib/access";
import { useCatalogs, useRecords } from "@/viewmodels/useOrderBook";
import { isQueued, type DistributionRecord, type OrderBookRecord, type QueuedOrder, type RecordStatus } from "@/models/orderBook";
import DistributionLog from "@/views/components/orderBook/DistributionLog";
import CatalogAnalysis from "@/views/components/orderBook/CatalogAnalysis";
import DealerAnalysis from "@/views/components/orderBook/DealerAnalysis";
import CityAnalysis from "@/views/components/orderBook/CityAnalysis";
import DispatchQueue from "@/views/components/orderBook/DispatchQueue";
import RecordDialog from "@/views/components/orderBook/RecordDialog";
import { AddCatalogModal, ModifyCatalogModal } from "@/views/components/orderBook/CatalogDialogs";

const { Text } = Typography;

export default function OrderBook() {
  const { role } = useAuth();
  const { data: all = [], isLoading } = useRecords();
  // Orders still to dispatch live in their own tab; the log and analysis
  // only count catalogs that have actually gone out.
  const [queue, records] = useMemo(() => {
    const q: QueuedOrder[] = [];
    const sent: DistributionRecord[] = [];
    for (const r of all) {
      if (isQueued(r)) q.push(r);
      else sent.push(r);
    }
    return [q, sent];
  }, [all]);
  const { data: catalogs = [] } = useCatalogs();

  const [addingCatalog, setAddingCatalog] = useState(false);
  const [modifyingCatalog, setModifyingCatalog] = useState(false);
  // undefined = closed, null = new record, record = modifying it
  const [editing, setEditing] = useState<OrderBookRecord | null | undefined>(undefined);
  // Status a new record starts with: "queued" from Add Order.
  const [newStatus, setNewStatus] = useState<RecordStatus>("sent");
  const [tab, setTab] = useState("log");
  const add = (status: RecordStatus) => {
    setNewStatus(status);
    setEditing(null);
  };

  return (
    <div className="page">
      <Card
        title={
          <div>
            Folder Order Book
            <div>
              <Text type="secondary" style={{ fontSize: 12, fontWeight: 400 }}>
                Catalogs (folders and boxes) sent to retailers, and whether they're still on display
              </Text>
            </div>
          </div>
        }
        extra={
          <Space wrap>
            {canModifyFolder(role) && (
              <Button onClick={() => setModifyingCatalog(true)}>Modify Catalog</Button>
            )}
            {canAddFolder(role) && <Button onClick={() => setAddingCatalog(true)}>Add Catalog</Button>}
            <Button
              icon={<PlusOutlined />}
              onClick={() => {
                setTab("queue");
                add("queued");
              }}
            >
              Add Order
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => add("sent")}>
              Add Record
            </Button>
          </Space>
        }
      >
        <Tabs
          destroyOnHidden
          activeKey={tab}
          onChange={setTab}
          items={[
            {
              key: "log",
              label: "Distribution Log",
              children: (
                <DistributionLog records={records} loading={isLoading} onEdit={setEditing} />
              ),
            },
            {
              key: "queue",
              label: (
                <Space size={6}>
                  Dispatch Queue
                  <Badge count={queue.length} showZero={false} color="orange" />
                </Space>
              ),
              children: (
                <DispatchQueue
                  orders={queue}
                  loading={isLoading}
                  onEdit={setEditing}
                  onAdd={() => add("queued")}
                />
              ),
            },
            {
              key: "catalogs",
              label: "Catalog Analysis",
              children: <CatalogAnalysis records={records} catalogs={catalogs} />,
            },
            { key: "dealers", label: "Dealer Analysis", children: <DealerAnalysis records={records} /> },
            { key: "cities", label: "City Analysis", children: <CityAnalysis records={records} /> },
          ]}
        />
      </Card>

      <AddCatalogModal open={addingCatalog} onClose={() => setAddingCatalog(false)} />
      <ModifyCatalogModal
        open={modifyingCatalog}
        onClose={() => setModifyingCatalog(false)}
        allowDelete={canAddFolder(role)}
      />
      <RecordDialog
        key={editing?.id ?? `new-${newStatus}`}
        record={editing ?? null}
        defaultStatus={newStatus}
        open={editing !== undefined}
        onClose={() => setEditing(undefined)}
      />
    </div>
  );
}
