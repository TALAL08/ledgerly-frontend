const configuredBaseUrl = import.meta.env["VITE_API_BASE_URL"]?.trim();
const configuredCurrency = import.meta.env["VITE_CURRENCY"]?.trim().toUpperCase();

export const apiConfig = {
  baseUrl: configuredBaseUrl ? configuredBaseUrl.replace(/\/+$/, "") : null,
  currency: configuredCurrency || "PKR",
};

export function getConfiguredCurrency(): string {
  return apiConfig.currency;
}
