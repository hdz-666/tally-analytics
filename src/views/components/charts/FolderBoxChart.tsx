import ReactECharts from "echarts-for-react";

// Categorical slots 1–2 of the validated reference palette (blue, orange):
// identity, not status. Same entity → same color on every order book chart.
export const FOLDER_COLOR = "#2a78d6";
export const BOX_COLOR = "#eb6834";
const SURFACE = "#ffffff";
const INK_MUTED = "#8c8c8c";
const GRID = "#f0f0f0";

interface Props {
  categories: string[];
  folders: number[];
  boxes: number[];
  /** Horizontal bars (category on the y-axis) — best for long names. */
  horizontal?: boolean;
  height?: number;
  axisName?: string;
}

/**
 * Stacked folders + boxes per category. A 2px surface gap separates the
 * segments, the outer end is rounded, and hovering shows both counts.
 */
export default function FolderBoxChart({
  categories,
  folders,
  boxes,
  horizontal = true,
  height,
  axisName = "Units sent",
}: Props) {
  const outerRadius = horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0];
  // Round whichever segment ends the bar — boxes when there are any.
  const segment = (values: number[], isOuter: (i: number) => boolean) =>
    values.map((v, i) => ({
      value: v,
      itemStyle: { borderRadius: isOuter(i) ? outerRadius : 0 },
    }));

  const valueAxis = {
    type: "value" as const,
    name: axisName,
    nameLocation: "middle" as const,
    nameGap: horizontal ? 28 : 40,
    nameTextStyle: { color: INK_MUTED },
    axisLabel: { color: INK_MUTED },
    splitLine: { lineStyle: { color: GRID } },
    minInterval: 1,
  };
  const categoryAxis = {
    type: "category" as const,
    data: categories,
    inverse: horizontal, // largest first, top-down
    axisLabel: {
      color: INK_MUTED,
      width: horizontal ? 150 : 80,
      overflow: "truncate" as const,
    },
    axisTick: { show: false },
    axisLine: { lineStyle: { color: GRID } },
  };

  const option = {
    grid: {
      left: horizontal ? 160 : 48,
      right: 24,
      top: 36,
      bottom: horizontal ? 40 : 56,
    },
    legend: { top: 0, left: 0, itemWidth: 12, itemHeight: 12, textStyle: { color: "#595959" } },
    tooltip: {
      trigger: "axis",
      axisPointer: { type: "shadow" },
      formatter: (params: { axisValueLabel: string; marker: string; seriesName: string; value: number }[]) => {
        const total = params.reduce((s, p) => s + (p.value ?? 0), 0);
        return [
          `<b>${params[0]?.axisValueLabel}</b>`,
          ...params.map((p) => `${p.marker}${p.seriesName}: ${p.value}`),
          `Total: ${total}`,
        ].join("<br/>");
      },
    },
    xAxis: horizontal ? valueAxis : categoryAxis,
    yAxis: horizontal ? categoryAxis : valueAxis,
    series: [
      {
        name: "Folders",
        type: "bar",
        stack: "units",
        barMaxWidth: 18,
        color: FOLDER_COLOR,
        itemStyle: { borderColor: SURFACE, borderWidth: 1 },
        data: segment(folders, (i) => !boxes[i]),
      },
      {
        name: "Boxes",
        type: "bar",
        stack: "units",
        barMaxWidth: 18,
        color: BOX_COLOR,
        itemStyle: { borderColor: SURFACE, borderWidth: 1 },
        data: segment(boxes, () => true),
      },
    ],
  };

  const autoHeight = horizontal ? Math.max(160, categories.length * 26 + 80) : 300;
  return (
    <ReactECharts
      option={option}
      notMerge
      style={{ height: height ?? autoHeight, width: "100%" }}
    />
  );
}
