export type SaleStatus = "paid" | "refunded" | "partially_refunded" | "disputed";
export function saleStatus(gross: number, refunded: number, disputed = false): SaleStatus {
  if (disputed) return "disputed";
  if (refunded <= 0) return "paid";
  return refunded >= gross ? "refunded" : "partially_refunded";
}
