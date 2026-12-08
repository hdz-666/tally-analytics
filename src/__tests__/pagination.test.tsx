import { describe, it, expect } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { Table } from "antd";
import { sizeablePagination } from "@/lib/pagination";

window.matchMedia ??= ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => {},
  removeListener: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => false,
})) as typeof window.matchMedia;

const rows = Array.from({ length: 60 }, (_, i) => ({ key: i, name: `Row ${i + 1}` }));
const bodyRows = () => document.querySelectorAll(".ant-table-tbody tr.ant-table-row").length;

describe("sizeablePagination", () => {
  it("lets the rows-per-page selector change the page size", async () => {
    render(<Table dataSource={rows} columns={[{ dataIndex: "name" }]} pagination={sizeablePagination()} />);
    expect(bodyRows()).toBe(25);
    expect(screen.getByText("1–25 of 60")).toBeTruthy();

    const changer = document.querySelector(".ant-pagination-options .ant-select-selector")!;
    fireEvent.mouseDown(changer);
    fireEvent.click(await screen.findByTitle("100 / page"));

    expect(bodyRows()).toBe(60);
    // The selector stays available on a single page, so it can be undone.
    expect(within(document.querySelector(".ant-pagination")!).getByText("1–60 of 60")).toBeTruthy();
  });
});
