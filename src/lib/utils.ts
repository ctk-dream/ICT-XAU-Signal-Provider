import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPrice(price: number | null | undefined, decimals = 2): string {
  if (price === null || price === undefined || isNaN(price)) return '—';
  return price.toFixed(decimals);
}

export function formatPips(pips: number | null | undefined): string {
  if (pips === null || pips === undefined || isNaN(pips)) return '—';
  const prefix = pips > 0 ? '+' : '';
  return `${prefix}${pips.toFixed(1)} pips`;
}
