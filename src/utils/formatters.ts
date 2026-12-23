import { CurrencyCode } from '../types/solar';

export function formatNumber(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) return '0';
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function roundCurrency(value: number, currency: CurrencyCode): number {
  if (!Number.isFinite(value)) return 0;
  if (currency === CurrencyCode.YER) {
    return Math.round(value); // strict integer math for YER
  }
  return Math.round(value * 100) / 100;
}

export function formatCurrency(value: number | null, currency: CurrencyCode): string {
  if (value === null || !Number.isFinite(value)) {
    return `— ${currency}`;
  }
  const rounded = roundCurrency(value, currency);
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: currency === CurrencyCode.YER ? 0 : 2,
    maximumFractionDigits: currency === CurrencyCode.YER ? 0 : 2,
  }).format(rounded);
  return `${formatted} ${currency}`;
}
