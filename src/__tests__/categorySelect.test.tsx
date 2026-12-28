import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { categoryLabel, getDescendantsOfAll, scopeOf } from "@/lib/stockGroups";
import { groupColumns } from "@/lib/folderAnalysis";
import CategorySelect from "@/views/components/filters/CategorySelect";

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

const GROUPS = [
  { name: "GLOIRIO", parent: null },
  { name: "GLOIRIO VINTEX", parent: "GLOIRIO" },
  { name: "TREND", parent: null },
  { name: "TREND 4", parent: "TREND" },
  { name: "HARDWARE", parent: null },
  { name: "HINGE", parent: "HARDWARE" },
];

describe("several categories", () => {
  it("includes every picked category and all their sub-groups", () => {
    expect([...getDescendantsOfAll(GROUPS, ["GLOIRIO", "HARDWARE"])].sort()).toEqual([
      "GLOIRIO",
      "GLOIRIO VINTEX",
      "HARDWARE",
      "HINGE",
    ]);
    expect(scopeOf(GROUPS, [])).toBeNull(); // none picked = everything
  });

  it("labels titles and file names", () => {
    expect(categoryLabel(["GLOIRIO"])).toBe("GLOIRIO");
    expect(categoryLabel(["GLOIRIO", "TREND"])).toBe("GLOIRIO, TREND");
    expect(categoryLabel(["GLOIRIO", "TREND", "HARDWARE"])).toBe("3 categories");
  });

  it("shows one folder-analysis column per picked category", () => {
    expect(groupColumns(GROUPS, ["TREND", "GLOIRIO"])).toEqual(["GLOIRIO", "TREND"]);
    expect(groupColumns(GROUPS, ["GLOIRIO"])).toEqual(["GLOIRIO VINTEX"]); // one: its children
  });
});

describe("CategorySelect", () => {
  it("finds categories by typing, ignoring capitals", async () => {
    render(<CategorySelect groups={GROUPS} value={[]} onChange={() => {}} />);
    const box = screen.getByRole("combobox", { name: "Category" });
    fireEvent.mouseDown(box);
    fireEvent.change(box, { target: { value: "hin" } });
    expect(await screen.findByTitle("HINGE")).toBeTruthy();
    expect(screen.queryByTitle("TREND")).toBeNull();
  });

  it("lets several categories be ticked", async () => {
    const onChange = vi.fn();
    render(<CategorySelect groups={GROUPS} value={["GLOIRIO"]} onChange={onChange} />);
    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Category" }));
    fireEvent.click(await screen.findByTitle("TREND"));
    expect(onChange).toHaveBeenLastCalledWith(["GLOIRIO", "TREND"]);
  });
});
