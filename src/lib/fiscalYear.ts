import dayjs from "dayjs";
import type { Dayjs } from "dayjs";

// Indian fiscal year: 1 April – 31 March. Quarters start Apr, Jul, Oct, Jan.

/** First day of the fiscal year containing `d`. */
export const fiscalYearStart = (d: Dayjs = dayjs()): Dayjs =>
  dayjs(new Date(d.month() >= 3 ? d.year() : d.year() - 1, 3, 1));

/** "FY 2026-27" for the fiscal year containing `d`. */
export const fiscalYearLabel = (d: Dayjs = dayjs()) => {
  const start = fiscalYearStart(d).year();
  return `FY ${start}-${String(start + 1).slice(-2)}`;
};

/** Default range for date filters: start of this fiscal year to this month. */
export const currentFiscalYear = (today: Dayjs = dayjs()): [Dayjs, Dayjs] => [
  fiscalYearStart(today),
  today.endOf("month"),
];

const fiscalQuarterStart = (d: Dayjs) => {
  const start = fiscalYearStart(d);
  return start.add(Math.floor(d.diff(start, "month") / 3) * 3, "month");
};

/** One-click periods for a RangePicker's `presets`. */
export const rangePresets = (today: Dayjs = dayjs()): { label: string; value: [Dayjs, Dayjs] }[] => {
  const fyStart = fiscalYearStart(today);
  const lastFyStart = fyStart.subtract(1, "year");
  const thisMonth = today.startOf("month");
  return [
    { label: `This FY (${fiscalYearLabel(today)})`, value: currentFiscalYear(today) },
    {
      label: `Last FY (${fiscalYearLabel(lastFyStart)})`,
      value: [lastFyStart, fyStart.subtract(1, "day")],
    },
    { label: "This quarter", value: [fiscalQuarterStart(today), today.endOf("month")] },
    { label: "This month", value: [thisMonth, today.endOf("month")] },
    { label: "Last month", value: [thisMonth.subtract(1, "month"), thisMonth.subtract(1, "day")] },
    { label: "Last 12 months", value: [thisMonth.subtract(11, "month"), today.endOf("month")] },
  ];
};
