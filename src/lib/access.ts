import type { Role } from "@/models/user";

const ALL: Role[] = ["admin", "executive", "accountant", "company_exec"];
const STAFF: Role[] = ["admin", "executive", "accountant"];

// Which roles may open each page. The backend enforces the same rules on
// every API call — this only decides what the menu and router show.
export const PAGE_ROLES: Record<string, Role[]> = {
  "/": STAFF,
  "/inventory": STAFF,
  "/sales": ALL,
  "/sales/ledgers": ALL,
  "/folder-analysis": ["admin"],
  "/area-sales": ALL,
  "/order-book": ALL,
  "/purchases": ["admin"],
  "/gross-profit": ["admin"],
  "/forecast": ["admin"],
  "/ledger": ["admin"],
  "/users": ["admin"],
  "/profile": ALL,
};

// Folder (catalog) actions on the order book page.
export const canAddFolder = (role: Role | null | undefined) => role === "admin";
export const canModifyFolder = (role: Role | null | undefined) =>
  role === "admin" || role === "accountant";

export const canAccess = (role: Role | null | undefined, path: string) =>
  !!role && (PAGE_ROLES[path]?.includes(role) ?? false);

/** Landing page for a role — the dashboard if they have it, else Sales. */
export const homePath = (role: Role) => (canAccess(role, "/") ? "/" : "/sales");
