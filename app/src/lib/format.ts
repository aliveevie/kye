import { formatUnits, parseUnits } from "viem";

const USDC_DECIMALS = 6;

export const formatUsdc = (amount: bigint): string => formatUnits(amount, USDC_DECIMALS);
export const parseUsdc = (amount: string): bigint => parseUnits(amount, USDC_DECIMALS);

export function shortAddr(addr: string): string {
  if (!addr) return "";
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

export function formatDuration(seconds: number): string {
  if (seconds >= 86400) {
    const d = Math.round(seconds / 86400);
    return `${d} day${d === 1 ? "" : "s"}`;
  }
  if (seconds >= 3600) {
    const h = Math.round(seconds / 3600);
    return `${h} hour${h === 1 ? "" : "s"}`;
  }
  const m = Math.max(1, Math.round(seconds / 60));
  return `${m} min`;
}

export function circleStateLabel(state: number): string {
  switch (state) {
    case 0:
      return "Forming";
    case 1:
      return "Active";
    case 2:
      return "Completed";
    default:
      return "Unknown";
  }
}
