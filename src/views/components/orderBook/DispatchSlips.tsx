import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Alert, Button, Modal, Segmented, Space, Typography } from "antd";
import { PrinterOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import type { QueuedOrder } from "@/models/orderBook";
import { useMarkSlipsPrinted } from "@/viewmodels/useOrderBook";
import "@/styles/slips.css";

const { Text } = Typography;

/** Slips per A4 sheet → grid (columns × rows) and text scale. */
export const LAYOUTS: Record<number, { cols: number; rows: number; scale: number }> = {
  4: { cols: 2, rows: 2, scale: 1.6 },
  6: { cols: 2, rows: 3, scale: 1.4 },
  8: { cols: 2, rows: 4, scale: 1.12 },
  10: { cols: 2, rows: 5, scale: 1.05 },
  12: { cols: 3, rows: 4, scale: 0.95 },
  16: { cols: 4, rows: 4, scale: 0.8 },
};
export const PER_PAGE_OPTIONS = Object.keys(LAYOUTS).map(Number);
const DEFAULT_PER_PAGE = 8;
const STORAGE_KEY = "orderBook.slipsPerPage";

const savedPerPage = () => {
  try {
    const n = Number(localStorage.getItem(STORAGE_KEY));
    return LAYOUTS[n] ? n : DEFAULT_PER_PAGE;
  } catch {
    return DEFAULT_PER_PAGE;
  }
};

export const pagesOf = <T,>(items: T[], perPage: number): T[][] => {
  const pages: T[][] = [];
  for (let i = 0; i < items.length; i += perPage) pages.push(items.slice(i, i + perPage));
  return pages;
};

function Slip({ order }: { order: QueuedOrder }) {
  return (
    <div className="slip" data-testid="slip">
      <div className="slip-head">
        <span>#{order.id}</span>
        <span>{order.ordered_on ? `Ordered ${dayjs(order.ordered_on).format("DD MMM")}` : "Dispatch slip"}</span>
      </div>
      <div className="slip-body">
        <div>
          <div className="slip-retailer">{order.retailer}</div>
          {order.location && <div className="slip-location">{order.location}</div>}
        </div>
        <div className="slip-catalog">{order.catalog_name}</div>
        <div className="slip-qty">
          <strong>{order.qty}</strong>
          <span>{order.type === "folder" ? (order.qty === 1 ? "folder" : "folders") : order.qty === 1 ? "box" : "boxes"}</span>
        </div>
        {order.notes && <div className="slip-notes">{order.notes}</div>}
      </div>
      <div className="slip-sign">
        <span>Packed by</span>
        <span>Sent on</span>
      </div>
    </div>
  );
}

/** The slips laid out on A4 sheets; empty cells keep their cut lines. */
export function SlipSheets({ orders, perPage }: { orders: QueuedOrder[]; perPage: number }) {
  const { cols, rows, scale } = LAYOUTS[perPage];
  const style = { "--slip-cols": cols, "--slip-rows": rows, "--slip-scale": scale } as React.CSSProperties;
  return (
    <>
      {pagesOf(orders, perPage).map((page, i) => (
        <div className="slip-page" style={style} key={i}>
          {page.map((o) => (
            <Slip key={o.id} order={o} />
          ))}
          {Array.from({ length: perPage - page.length }, (_, j) => (
            <div className="slip slip-empty" key={`empty-${j}`} />
          ))}
        </div>
      ))}
    </>
  );
}

/** Choose slips per sheet, preview, print, then confirm they printed. */
export default function PrintSlipsDialog({
  orders,
  open,
  onClose,
}: {
  orders: QueuedOrder[];
  open: boolean;
  onClose: () => void;
}) {
  const [perPage, setPerPage] = useState(savedPerPage);
  const [printing, setPrinting] = useState(false);
  // After the print dialog closes we can't know if it printed, so ask.
  const [askPrinted, setAskPrinted] = useState(false);
  const markPrinted = useMarkSlipsPrinted();
  const sheets = Math.ceil(orders.length / perPage);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, String(perPage));
    } catch {
      /* private mode: just don't remember */
    }
  }, [perPage]);

  useEffect(() => {
    if (!printing) return;
    let finished = false;
    let fallback: number | undefined;
    const done = () => {
      if (finished) return;
      finished = true;
      setPrinting(false);
      setAskPrinted(true);
    };
    window.addEventListener("afterprint", done, { once: true });
    // Let the print-only copy render before opening the print dialog.
    const t = window.setTimeout(() => {
      window.print();
      // Desktop browsers block in print() and fire afterprint; iOS Safari
      // returns at once and may not fire it, so ask shortly after anyway.
      fallback = window.setTimeout(done, 1000);
    }, 50);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(fallback);
      window.removeEventListener("afterprint", done);
    };
  }, [printing]);

  const close = () => {
    setAskPrinted(false);
    onClose();
  };

  const confirmPrinted = () =>
    markPrinted.mutate(
      orders.map((o) => o.id),
      { onSuccess: close },
    );

  return (
    <>
      <Modal
        title={`Print dispatch slips (${orders.length})`}
        open={open}
        onCancel={close}
        width={560}
        destroyOnHidden
        footer={
          askPrinted ? (
            <Space wrap>
              <Button onClick={() => setAskPrinted(false)}>No, print again</Button>
              <Button type="primary" loading={markPrinted.isPending} onClick={confirmPrinted}>
                Yes, mark as printed
              </Button>
            </Space>
          ) : (
            <Space wrap>
              <Button onClick={close}>Cancel</Button>
              <Button type="primary" icon={<PrinterOutlined />} onClick={() => setPrinting(true)}>
                Print {sheets} {sheets === 1 ? "sheet" : "sheets"}
              </Button>
            </Space>
          )
        }
      >
        {askPrinted ? (
          <Alert
            type="info"
            showIcon
            message="Did the slips print properly?"
            description="Marking them as printed shows a Printed tag in the queue, so they aren't printed twice."
          />
        ) : (
          <>
            <Space direction="vertical" size={4} style={{ marginBottom: 12, width: "100%" }}>
              <Text>Slips per A4 sheet</Text>
              <Segmented
                block
                value={perPage}
                onChange={(v) => setPerPage(Number(v))}
                options={PER_PAGE_OPTIONS.map((n) => ({ value: n, label: String(n) }))}
              />
              <Text type="secondary">
                {orders.length} {orders.length === 1 ? "slip" : "slips"} on {sheets}{" "}
                {sheets === 1 ? "sheet" : "sheets"} · cut along the dashed lines
              </Text>
            </Space>
            <div className="slip-preview" style={{ "--preview-scale": 0.42 } as React.CSSProperties}>
              <SlipSheets orders={orders.slice(0, perPage)} perPage={perPage} />
            </div>
          </>
        )}
      </Modal>
      {printing &&
        createPortal(
          <div className="slip-print-root">
            <SlipSheets orders={orders} perPage={perPage} />
          </div>,
          document.body,
        )}
    </>
  );
}
