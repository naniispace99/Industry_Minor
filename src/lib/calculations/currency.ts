import type { SupportedCurrency } from "@/types/database";

export interface CurrencyConfig {
  code: SupportedCurrency;
  symbol: string;
  locale: string;
  minorDecimals: number;
  label: string;
}

export const SUPPORTED_CURRENCIES: Record<SupportedCurrency, CurrencyConfig> = {
  INR: {
    code: "INR",
    symbol: "₹",
    locale: "en-IN",
    minorDecimals: 2,
    label: "Indian Rupee (INR)",
  },
  USD: {
    code: "USD",
    symbol: "$",
    locale: "en-US",
    minorDecimals: 2,
    label: "US Dollar (USD)",
  },
  EUR: {
    code: "EUR",
    symbol: "€",
    locale: "en-IE",
    minorDecimals: 2,
    label: "Euro (EUR)",
  },
  GBP: {
    code: "GBP",
    symbol: "£",
    locale: "en-GB",
    minorDecimals: 2,
    label: "British Pound (GBP)",
  },
};

export const CURRENCY_LIST: SupportedCurrency[] = ["INR", "USD", "EUR", "GBP"];

/**
 * Formats integer minor units (e.g., paise / cents) into a localized currency string
 * without performing floating-point financial arithmetic.
 */
export function formatMinorCurrency(
  amountMinor: number,
  currency: SupportedCurrency
): string {
  const config = SUPPORTED_CURRENCIES[currency];
  if (!Number.isSafeInteger(amountMinor)) {
    throw new Error(`Invalid minor currency amount: ${amountMinor}`);
  }

  const isNegative = amountMinor < 0;
  const absMinor = Math.abs(amountMinor);
  const divisor = 10 ** config.minorDecimals;
  const majorPart = Math.floor(absMinor / divisor);
  const minorPart = absMinor % divisor;

  // Format integer major part with locale grouping, then append exact minor digits
  const majorFormatted = new Intl.NumberFormat(config.locale, {
    style: "currency",
    currency: config.code,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(majorPart);

  // Extract decimal separator via Intl so locale conventions stay accurate
  const decimalSample = new Intl.NumberFormat(config.locale, {
    minimumFractionDigits: config.minorDecimals,
    maximumFractionDigits: config.minorDecimals,
  }).formatToParts(1.1);
  const decimalSeparator =
    decimalSample.find((part) => part.type === "decimal")?.value ?? ".";

  const paddedMinor = String(minorPart).padStart(config.minorDecimals, "0");
  const combined =
    minorPart === 0
      ? majorFormatted
      : `${majorFormatted}${decimalSeparator}${paddedMinor}`;

  return isNegative ? `-${combined}` : combined;
}

/**
 * Parses a decimal string (e.g., "1250.50") into integer minor units (125050)
 * using exact string splitting—no floating-point multiplication.
 */
export function parseMajorToMinor(
  input: string | number,
  currency: SupportedCurrency
): number {
  const config = SUPPORTED_CURRENCIES[currency];
  const raw = typeof input === "number" ? input.toString() : input;
  const cleaned = raw.trim().replace(/,/g, "");

  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) {
    throw new Error("Amount must be a valid number");
  }

  const isNegative = cleaned.startsWith("-");
  const unsigned = isNegative ? cleaned.slice(1) : cleaned;
  const [wholePart, fracPart = ""] = unsigned.split(".");

  if (fracPart.length > config.minorDecimals) {
    throw new Error(
      `${currency} supports at most ${config.minorDecimals} decimal places`
    );
  }

  const paddedFrac = fracPart.padEnd(config.minorDecimals, "0");
  const minorString = `${wholePart}${paddedFrac}`;
  const minor = Number(minorString);

  if (!Number.isSafeInteger(minor)) {
    throw new Error("Amount exceeds supported numeric range");
  }

  return isNegative ? -minor : minor;
}

export function minorToMajorString(
  amountMinor: number,
  currency: SupportedCurrency
): string {
  const config = SUPPORTED_CURRENCIES[currency];
  const isNegative = amountMinor < 0;
  const absMinor = Math.abs(amountMinor);
  const divisor = 10 ** config.minorDecimals;
  const major = Math.floor(absMinor / divisor);
  const minor = absMinor % divisor;
  const sign = isNegative ? "-" : "";
  return `${sign}${major}.${String(minor).padStart(config.minorDecimals, "0")}`;
}
