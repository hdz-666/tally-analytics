const grouped = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/** Rupees in Indian units: ₹12.17 Cr, ₹4.70 L, ₹95,000. */
export const inr = (v: number) => {
  const abs = Math.abs(v);
  if (abs >= 1e7) return `₹${(v / 1e7).toFixed(2)} Cr`;
  if (abs >= 1e5) return `₹${(v / 1e5).toFixed(2)} L`;
  return `₹${grouped.format(v)}`;
};

/** Short chart-axis labels: 1.2Cr, 50L, 95,000. */
export const inrAxis = (v: number) => {
  const abs = Math.abs(v);
  if (abs >= 1e7) return `${+(v / 1e7).toFixed(1)}Cr`;
  if (abs >= 1e5) return `${+(v / 1e5).toFixed(0)}L`;
  return grouped.format(v);
};

/** Whole units, rounded up: you can't order 191.2487 hinges. Used for stock,
 *  reorder point and order qty on the Dashboard, Forecast page and XLS export. */
export const units = (v: number) =>
  // Rounded to 6 places first so float noise (4.0000001) doesn't add a unit.
  grouped.format(Math.ceil(Math.round(Number(v ?? 0) * 1e6) / 1e6));
