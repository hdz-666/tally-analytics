import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";

const units = { data: [{ uom: "KG", items: 10 }, { uom: "Mtr", items: 3 }] };
vi.mock("@/viewmodels/useStock", () => ({ useAltUnits: () => units }));

import { useQtyMode } from "@/viewmodels/useQtyMode";
import QtyModeSwitch from "@/views/components/filters/QtyModeSwitch";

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

function Harness() {
  const qv = useQtyMode();
  return (
    <>
      <QtyModeSwitch view={qv} />
      <output data-testid="shown">{qv.fmt(qv.pick(250000, 1250))}</output>
      <output data-testid="param">{qv.qtyUnit ?? "none"}</output>
    </>
  );
}

describe("quantity switch", () => {
  beforeEach(() => {
    const { result } = renderHook(() => useQtyMode());
    act(() => result.current.setMode("value"));
  });

  it("shows rupees by default and asks the API for nothing extra", () => {
    render(<Harness />);
    expect(screen.getByTestId("shown").textContent).toBe("₹2.50 L");
    expect(screen.getByTestId("param").textContent).toBe("none");
  });

  it("switches to the main unit, then to an alternate unit", () => {
    render(<Harness />);
    fireEvent.click(screen.getByText("Pcs"));
    expect(screen.getByTestId("shown").textContent).toBe("1,250 Pcs");
    expect(screen.getByTestId("param").textContent).toBe("none");

    fireEvent.click(screen.getByText("KG")); // the commonest alternate unit
    expect(screen.getByTestId("shown").textContent).toBe("1,250 KG");
    expect(screen.getByTestId("param").textContent).toBe("KG");
    // Several alternate units: a picker to choose which
    expect(screen.getByRole("combobox", { name: "Alternate unit" })).toBeTruthy();
  });

  it("remembers the choice across pages", () => {
    const { result } = renderHook(() => useQtyMode());
    act(() => result.current.setAltUnit("Mtr"));
    render(<Harness />);
    expect(screen.getByTestId("param").textContent).toBe("Mtr");
    expect(JSON.parse(localStorage.getItem("qtyMode")!)).toEqual({ mode: "alt", altUnit: "Mtr" });
  });
});
