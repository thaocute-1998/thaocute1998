/*
 * BRAKES · position size, stop and take‑profit.
 * The size is calculated from recent volatility so every trade risks the same
 * share of capital.  The stop is set at 0.5 % of the entry price and the
 * take‑profit at 1 % (or when the EMA reverses – handled elsewhere).
 * A helper is provided to enforce a daily loss limit.
 */
import type { Snapshot } from "./racer.js";
import type { Signal } from "./signal.js";

/**
 * Calculate the volatility of the last N candles as the average range
 * (high‑low) relative to the close price.  A higher volatility means a
 * smaller position size to keep the risk per trade constant.
 */
function volatility(candles: Snapshot["candles"]): number {
  const N = 20;
  const recent = candles.slice(-N);
  if (recent.length < N) return 0.02; // fallback volatility
  const ranges = recent.map(c => (c.h - c.l) / c.c);
  const avg = ranges.reduce((a, b) => a + b, 0) / ranges.length;
  return avg;
}

/**
 * Size and stops for a trade.
 * @param snap   Market snapshot.
 * @param sig    Signal produced by the signal module.
 * @returns      size, stop and take‑profit prices.
 */
export function sizeAndStops(snap: Snapshot, sig: Signal): { size: number; stop: number; take: number } {
  const last = snap.candles[snap.candles.length - 1].c;
  const dir = sig.bias === "long" ? 1 : -1;
  const vol = volatility(snap.candles) || 0.02; // avoid division by zero
  // risk 10 % of equity per trade – size is expressed as a fraction of equity
  const size = 0.10 / vol;
  const stop = last * (1 - 0.005 * dir);
  const take = last * (1 + 0.010 * dir);
  return { size, stop, take };
}

/**
 * Check whether the daily loss limit has been reached.
 * @param equity          Current equity.
 * @param lossSoFar       Loss accumulated today.
 * @param limitPercent    Daily loss limit as a percentage of equity (e.g. 0.05 for 5 %).
 * @throws Error if the limit is exceeded.
 */
export function enforceDailyLossLimit(equity: number, lossSoFar: number, limitPercent = 0.05): void {
  if (lossSoFar / equity > limitPercent) {
    throw new Error("Daily loss limit exceeded – staying out for the rest of the day");
  }
}
