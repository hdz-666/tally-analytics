export type CostSource = "item" | "category" | "default" | "tally" | "missing";
export type CostBasis = "per_unit" | "pct_sales";
export type DirectCostBasis = "pct_sales" | "pct_cost" | "per_unit";

export interface ProfitFilters {
  from_date?: string;
  to_date?: string;
  stock_group?: string[];
}

export interface ProductProfit {
  item: string;
  stock_group: string | null;
  sold_qty: number;
  sales: number;
  cost_source: CostSource;
  unit_cost: number | null;
  /** Tally's average purchase rate when it was too low to trust. */
  tally_rate: number | null;
  cogs: number | null;
  direct_costs: number | null;
  gross_profit: number | null;
  margin_pct: number | null;
}

export interface MonthlyProfit {
  month: string;
  sales: number;
  /** Sales of products that have a cost; gross profit covers only these. */
  costed_sales: number;
  cogs: number;
  direct_costs: number;
  gross_profit: number;
  overheads: number;
  loan_interest: number;
  net_profit: number;
}

export interface ProfitReport {
  products: ProductProfit[];
  monthly: MonthlyProfit[];
  direct_cost_breakdown: Record<string, number>;
  overhead_breakdown: Record<string, number>;
}

export interface LoanIn {
  loan_name: string;
  principal: number;
  annual_rate_pct: number;
  start_date: string;
  end_date: string | null;
  notes: string | null;
}

export interface Loan extends LoanIn {
  id: number;
  monthly_interest: number;
}

export interface OverheadIn {
  cost_type: string;
  amount: number;
  from_month: string;
  to_month: string | null;
  notes: string | null;
}

export interface OverheadUpdate {
  cost_type: string;
  amount: number;
  notes: string | null;
}

export interface Overhead {
  id: number;
  month: string;
  cost_type: string;
  amount: number;
  notes: string | null;
}

export interface CostPriceIn {
  item: string | null;
  stock_group: string | null;
  basis: CostBasis;
  value: number;
  notes: string | null;
}

export interface CostPrice extends CostPriceIn {
  id: number;
}

export interface DirectCostIn {
  name: string;
  basis: DirectCostBasis;
  rate: number;
  stock_group: string | null;
  notes: string | null;
}

export interface DirectCost extends DirectCostIn {
  id: number;
}

export type PctCostKind = "overhead" | "interest";

/** An overhead or interest charged as a % of each month's sales. */
export interface PctCostIn {
  name: string;
  kind: PctCostKind;
  pct: number;
  from_month: string | null;
  to_month: string | null;
  notes: string | null;
}

export interface PctCost extends PctCostIn {
  id: number;
}
