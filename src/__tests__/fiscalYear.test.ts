import { describe, it, expect } from "vitest";
import dayjs from "@/lib/dayjs";
import {
  currentFiscalYear,
  fiscalYearLabel,
  fiscalYearStart,
  rangePresets,
} from "@/lib/fiscalYear";

const ymd = (d: dayjs.Dayjs) => d.format("YYYY-MM-DD");

describe("fiscal year", () => {
  it("starts on 1 April of the right year", () => {
    expect(ymd(fiscalYearStart(dayjs("2026-11-28")))).toBe("2026-04-01");
    expect(ymd(fiscalYearStart(dayjs("2026-04-01")))).toBe("2026-04-01");
    expect(ymd(fiscalYearStart(dayjs("2026-03-31")))).toBe("2025-04-01");
    expect(ymd(fiscalYearStart(dayjs("2027-01-15")))).toBe("2026-04-01");
  });

  it("labels the year", () => {
    expect(fiscalYearLabel(dayjs("2026-11-28"))).toBe("FY 2026-27");
    expect(fiscalYearLabel(dayjs("2026-02-01"))).toBe("FY 2025-26");
  });

  it("defaults to FY start through the end of this month", () => {
    expect(currentFiscalYear(dayjs("2026-11-28")).map(ymd)).toEqual(["2026-04-01", "2026-11-30"]);
  });

  it("builds presets", () => {
    const presets = Object.fromEntries(
      rangePresets(dayjs("2026-11-28")).map((p) => [p.label, p.value.map(ymd)]),
    );
    expect(presets["Last FY (FY 2025-26)"]).toEqual(["2025-04-01", "2026-03-31"]);
    expect(presets["This quarter"]).toEqual(["2026-10-01", "2026-11-30"]);
    expect(presets["Last month"]).toEqual(["2026-10-01", "2026-10-31"]);
    expect(presets["Last 12 months"]).toEqual(["2025-12-01", "2026-11-30"]);
  });

  it("puts January–March in the fourth fiscal quarter", () => {
    const q = rangePresets(dayjs("2027-02-10")).find((p) => p.label === "This quarter")!;
    expect(q.value.map(ymd)).toEqual(["2027-01-01", "2027-02-28"]);
  });
});

describe("dayjs locale pin", () => {
  it("keeps month names in English even if a library switches to zh-cn", async () => {
    await import("dayjs/locale/zh-cn");
    dayjs.locale("zh-cn");
    expect(dayjs.locale()).toBe("en");
    expect(dayjs("2017-01-01").format("MMM YY")).toBe("Jan 17");
  });
});
