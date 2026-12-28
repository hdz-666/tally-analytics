import { describe, it, expect } from "vitest";
import { inr, inrAxis, units } from "@/lib/format";

describe("format", () => {
  it("uses crore above 1 Cr and lakh above 1 L", () => {
    expect(inr(121_670_000)).toBe("₹12.17 Cr");
    expect(inr(470_000)).toBe("₹4.70 L");
    expect(inr(95_000)).toBe("₹95,000");
    expect(inr(-2_126_012)).toBe("₹-21.26 L");
  });

  it("keeps axis labels short", () => {
    expect(inrAxis(10_000_000)).toBe("1Cr");
    expect(inrAxis(25_000_000)).toBe("2.5Cr");
    expect(inrAxis(2_000_000)).toBe("20L");
    expect(inrAxis(0)).toBe("0");
  });

  it("rounds stock quantities up to whole units", () => {
    expect(units(477.4368)).toBe("478");
    expect(units(1.5)).toBe("2");
    expect(units(1088)).toBe("1,088");
    expect(units(191.2487)).toBe("192");
    expect(units(4.0000000001)).toBe("4"); // float noise doesn't add a unit
    expect(units(0)).toBe("0");
  });
});
