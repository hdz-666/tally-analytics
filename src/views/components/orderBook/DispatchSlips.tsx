import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Alert, Button, Modal, Segmented, Space, Typography } from "antd";
import { PrinterOutlined } from "@ant-design/icons";
import dayjs from "dayjs";
import type { QueuedOrder } from "@/models/orderBook";
import { useMarkSlipsPrinted } from "@/viewmodels/useOrderBook";
import "@/styles/slips.css";

const { Text } = Typography;

/** Slips per A4 sheet → grid (columns × rows), text scale, and how many
 *  catalog lines fit on one slip before a party's slip continues on the next. */
export const LAYOUTS: Record<number, { cols: number; rows: number; scale: number; lines: number }> = {
  4: { cols: 2, rows: 2, scale: 1.6, lines: 8 },
  6: { cols: 2, rows: 3, scale: 1.4, lines: 6 },
  8: { cols: 2, rows: 4, scale: 1.12, lines: 5 },
  10: { cols: 2, rows: 5, scale: 1.05, lines: 4 },
  12: { cols: 3, rows: 4, scale: 0.95, lines: 5 },
  16: { cols: 4, rows: 4, scale: 0.8, lines: 4 },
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

/** One slip: a party's orders (or part of them, if they don't fit on one). */
export interface SlipData {
  key: string;
  retailer: string;
  location: string | null;
  orders: QueuedOrder[];
  /** 1-based part number and count when a party spans several slips. */
  part: number;
  parts: number;
}

const partyKey = (o: QueuedOrder) => o.retailer.trim().toLowerCase();

/** Merge orders for the same Tally party into one slip, so fewer slips print.
 *  A party with more lines than fit on a slip continues on the next one. */
export const slipsOf = (orders: QueuedOrder[], linesPerSlip: number): SlipData[] => {
  const groups = new Map<string, QueuedOrder[]>();
  for (const o of orders) {
    const k = partyKey(o);
    const g = groups.get(k);
    if (g) g.push(o);
    else groups.set(k, [o]);
  }
  const slips: SlipData[] = [];
  for (const [k, group] of groups) {
    const chunks = pagesOf(group, linesPerSlip);
    chunks.forEach((chunk, i) =>
      slips.push({
        key: `${k}-${i}`,
        retailer: group[0].retailer,
        location: group.find((o) => o.location)?.location ?? null,
        orders: chunk,
        part: i + 1,
        parts: chunks.length,
      }),
    );
  }
  return slips;
};

const unit = (o: QueuedOrder) =>
  o.type === "folder" ? (o.qty === 1 ? "folder" : "folders") : o.qty === 1 ? "box" : "boxes";

function Slip({ slip }: { slip: SlipData }) {
  const dates = slip.orders.map((o) => o.ordered_on).filter((d): d is string => !!d).sort();
  return (
    <div className="slip" data-testid="slip">
      <div className="slip-head">
        <span>
          {slip.orders.map((o) => `#${o.id}`).join(", ")}
          {slip.parts > 1 && ` · ${slip.part}/${slip.parts}`}
        </span>
        <span>{dates.length ? `Ordered ${dayjs(dates[0]).format("DD MMM")}` : "Dispatch slip"}</span>
      </div>
      <div className="slip-body">
        <div>
          <div className="slip-retailer">{slip.retailer}</div>
          {slip.location && <div className="slip-location">{slip.location}</div>}
        </div>
        {slip.orders.length === 1 ? (
          <>
            <div className="slip-catalog">{slip.orders[0].catalog_name}</div>
            <div className="slip-qty">
              <strong>{slip.orders[0].qty}</strong>
              <span>{unit(slip.orders[0])}</span>
            </div>
            {slip.orders[0].notes && <div className="slip-notes">{slip.orders[0].notes}</div>}
          </>
        ) : (
          <ul className="slip-lines">
            {slip.orders.map((o) => (
              <li key={o.id}>
                <span className="slip-line-catalog">
                  {o.catalog_name}
                  {o.notes && <span className="slip-line-notes"> — {o.notes}</span>}
                </span>
                <span className="slip-line-qty">
                  <strong>{o.qty}</strong> {unit(o)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="slip-sign">
        <span>Packed by</span>
        <span>Sent on</span>
      </div>
    </div>
  );
}

/** The slips laid out on A4 sheets; empty cells keep their cut lines. */
export function SlipSheets({
  orders,
  perPage,
  firstSheetOnly = false,
}: {
  orders: QueuedOrder[];
  perPage: number;
  firstSheetOnly?: boolean;
}) {
  const { cols, rows, scale, lines } = LAYOUTS[perPage];
  const style = { "--slip-cols": cols, "--slip-rows": rows, "--slip-scale": scale } as React.CSSProperties;
  const sheets = pagesOf(slipsOf(orders, lines), perPage);
  return (
    <>
      {(firstSheetOnly ? sheets.slice(0, 1) : sheets).map((page, i) => (
        <div className="slip-page" style={style} key={i}>
          {page.map((s) => (
            <Slip key={s.key} slip={s} />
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
  const slipCount = slipsOf(orders, LAYOUTS[perPage].lines).length;
  const sheets = Math.ceil(slipCount / perPage);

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
                {slipCount} {slipCount === 1 ? "slip" : "slips"} on {sheets} {sheets === 1 ? "sheet" : "sheets"}
                {slipCount !== orders.length && ` (${orders.length} orders, same party on one slip)`} · cut along the
                dashed lines
              </Text>
            </Space>
            <div className="slip-preview" style={{ "--preview-scale": 0.42 } as React.CSSProperties}>
              <SlipSheets orders={orders} perPage={perPage} firstSheetOnly />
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
