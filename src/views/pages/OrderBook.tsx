import { useState } from "react";
import { Button, Card, Space, Tabs, Typography } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { useAuth } from "@/context/AuthContext";
import { canAddFolder, canModifyFolder } from "@/lib/access";
import { useCatalogs, useRecords } from "@/viewmodels/useOrderBook";
import type { DistributionRecord } from "@/models/orderBook";
import DistributionLog from "@/views/components/orderBook/DistributionLog";
import CatalogAnalysis from "@/views/components/orderBook/CatalogAnalysis";
import DealerAnalysis from "@/views/components/orderBook/DealerAnalysis";
import CityAnalysis from "@/views/components/orderBook/CityAnalysis";
import RecordDialog from "@/views/components/orderBook/RecordDialog";
import { AddCatalogModal, ModifyCatalogModal } from "@/views/components/orderBook/CatalogDialogs";

const { Text } = Typography;

export default function OrderBook() {
  const { role } = useAuth();
  const { data: records = [], isLoading } = useRecords();
  const { data: catalogs = [] } = useCatalogs();

  const [addingCatalog, setAddingCatalog] = useState(false);
  const [modifyingCatalog, setModifyingCatalog] = useState(false);
  // undefined = closed, null = new record, record = modifying it
  const [editing, setEditing] = useState<DistributionRecord | null | undefined>(undefined);

  return (
    <div style={{ padding: 24 }}>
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
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing(null)}>
              Add Record
            </Button>
          </Space>
        }
      >
        <Tabs
          destroyOnHidden
          items={[
            {
              key: "log",
              label: "Distribution Log",
              children: (
                <DistributionLog records={records} loading={isLoading} onEdit={setEditing} />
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
        key={editing?.id ?? "new"}
        record={editing ?? null}
        open={editing !== undefined}
        onClose={() => setEditing(undefined)}
      />
    </div>
  );
}
