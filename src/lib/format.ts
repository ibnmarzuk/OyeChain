// Naira formatting that stays readable for both ₦69,000,000 and ₦0.0027.
export function formatNaira(value: number): string {
  const digits = value >= 100 ? 0 : value >= 1 ? 2 : 6;
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: digits === 6 ? 2 : digits,
    maximumFractionDigits: digits,
  }).format(value);
}

export function formatUsd(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value >= 1 ? 2 : 6,
  }).format(value);
}

export function formatPercent(value: number): string {
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}
