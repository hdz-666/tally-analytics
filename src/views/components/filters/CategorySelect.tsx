import { TreeSelect } from "antd";
import type { CSSProperties } from "react";
import type { StockGroup } from "@/models/stock";

export interface CategoryNode {
  id: string;
  pId: string | null;
  title: string;
  value: string;
}

export const groupTreeData = (groups: StockGroup[]): CategoryNode[] =>
  groups.map((g) => ({ id: g.name, pId: g.parent ?? null, title: g.name, value: g.name }));

const matches = (search: string, node: { title?: unknown }) =>
  String(node.title ?? "").toLowerCase().includes(search.trim().toLowerCase());

/**
 * Pick any number of categories, searched by typing. Ticking a category
 * includes everything under it, so only the top-most ticked one is kept as
 * the value; the page expands it to its sub-groups.
 */
export default function CategorySelect({
  groups,
  value,
  onChange,
  placeholder = "All categories",
  extraNodes = [],
  style,
  ariaLabel = "Category",
}: {
  groups: StockGroup[];
  value: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
  /** Options that aren't stock groups, such as "Uncategorised". */
  extraNodes?: CategoryNode[];
  style?: CSSProperties;
  ariaLabel?: string;
}) {
  return (
    <TreeSelect
      treeDataSimpleMode
      treeData={[...groupTreeData(groups), ...extraNodes]}
      treeCheckable
      showCheckedStrategy={TreeSelect.SHOW_PARENT}
      value={value}
      onChange={(v) => onChange((v as string[] | undefined) ?? [])}
      allowClear
      showSearch
      filterTreeNode={(search, node) => matches(search, node)}
      // Keep what was typed after ticking, to tick several matches in a row.
      autoClearSearchValue={false}
      treeDefaultExpandAll={false}
      maxTagCount="responsive"
      placeholder={placeholder}
      style={{ width: 260, ...style }}
      popupMatchSelectWidth={false}
      // The virtual list scrolls with a mouse wheel only; on phones a finger
      // swipe did nothing. A plain list scrolls natively everywhere.
      virtual={false}
      listHeight={320}
      aria-label={ariaLabel}
    />
  );
}
