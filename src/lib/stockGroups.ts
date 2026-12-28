import type { StockGroup } from "@/models/stock";

/** A stock group and every group nested under it. */
export function getDescendantGroups(groups: StockGroup[], root: string): Set<string> {
  return getDescendantsOfAll(groups, [root]);
}

/** Several picked categories and every group nested under any of them. */
export function getDescendantsOfAll(groups: StockGroup[], roots: string[]): Set<string> {
  const set = new Set<string>(roots);
  let grew = true;
  while (grew) {
    grew = false;
    for (const g of groups) {
      if (g.parent && set.has(g.parent) && !set.has(g.name)) {
        set.add(g.name);
        grew = true;
      }
    }
  }
  return set;
}

/** The picked categories in scope, or null when none is picked (= all). */
export const scopeOf = (groups: StockGroup[], picked: string[]): Set<string> | null =>
  picked.length ? getDescendantsOfAll(groups, picked) : null;

/** "Gloirio", "Gloirio, Trend" or "3 categories", for titles and file names. */
export const categoryLabel = (picked: string[]) =>
  picked.length <= 2 ? picked.join(", ") : `${picked.length} categories`;
