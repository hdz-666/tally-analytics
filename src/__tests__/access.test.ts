import { describe, it, expect } from "vitest";
import { canAccess, canAddFolder, canModifyFolder, homePath } from "@/lib/access";

describe("access", () => {
  it("denies everything without a role", () => {
    expect(canAccess(null, "/sales")).toBe(false);
    expect(canAccess(undefined, "/profile")).toBe(false);
  });

  it("denies unknown pages", () => {
    expect(canAccess("admin", "/nope")).toBe(false);
  });

  it("gives each role the right home page", () => {
    expect(homePath("admin")).toBe("/");
    expect(homePath("executive")).toBe("/");
    expect(homePath("company_exec")).toBe("/sales");
  });

  it("keeps admin-only pages from other roles", () => {
    for (const path of ["/users", "/ledger", "/forecast", "/purchases", "/gross-profit", "/folder-analysis"]) {
      expect(canAccess("admin", path)).toBe(true);
      expect(canAccess("executive", path)).toBe(false);
      expect(canAccess("accountant", path)).toBe(false);
      expect(canAccess("company_exec", path)).toBe(false);
    }
  });

  it("lets every role open the order book", () => {
    for (const role of ["admin", "executive", "accountant", "company_exec"] as const) {
      expect(canAccess(role, "/order-book")).toBe(true);
    }
  });

  it("limits folder actions: admins add, admins and accountants modify", () => {
    expect(canAddFolder("admin")).toBe(true);
    expect(canAddFolder("accountant")).toBe(false);
    expect(canModifyFolder("admin")).toBe(true);
    expect(canModifyFolder("accountant")).toBe(true);
    expect(canModifyFolder("executive")).toBe(false);
    expect(canModifyFolder("company_exec")).toBe(false);
  });
});
