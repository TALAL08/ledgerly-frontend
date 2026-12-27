import { getConfiguredCurrency } from "@/services/api/apiConfig";

export function formatAmount(amount: number): string {
  const currency = getConfiguredCurrency();
  return `${currency} ${new Intl.NumberFormat("en-PK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount)}`;
}

/** Weight without a unit, down to the gram: 50, 50.5, 12.345. */
export function formatKg(weight: number): string {
  return new Intl.NumberFormat("en-PK", { maximumFractionDigits: 3 }).format(weight);
}

export function formatShortDate(value: string): string {
  const date = new Date(`${value}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    timeZone: "UTC",
  }).format(date);
}
