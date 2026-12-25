/*
 * PIT STRATEGY · what kind of market is this?
 * The function classifies a market snapshot into one of three regimes:
 *   * trending – the price is moving steadily in one direction
 *   * ranging – the price oscillates around a mean with low trend
 *   * volatile – the price swings widely regardless of trend
 * The classification is based on the last 20 one‑minute candles.
 *  - Trend strength is measured by the difference between the last close and a 20‑period EMA.
 *  - Volatility is measured by the standard deviation of the last 20 closes.
 * Thresholds are chosen to match the description: a strong trend (≥ 1% of the last close)
 * and a high volatility (≥ 2% of the last close) trigger the respective regimes.
 * If both conditions are true, the market is considered volatile.
 */
import type { Snapshot } from "./racer.js";

export type Regime = "trending" | "ranging" | "volatile" | "unknown";

/**
 * Simple exponential moving average.
 * @param values array of numbers
 * @param period number of periods
 */
function ema(values: number[], period: number): number {
  const k = 2 / (period + 1);
  let emaPrev = values[0];
  for (let i = 1; i < values.length; i++) {
    emaPrev = values[i] * k + emaPrev * (1 - k);
  }
  return emaPrev;
}

/**
 * Calculate standard deviation of an array of numbers.
 */
function stdDev(values: number[]): number {
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

export function regimeOf(snap: Snapshot): Regime {
  const candles = snap.candles;
  if (candles.length < 20) return "unknown";

  const closes = candles.slice(-20).map(c => c.c);
  const lastClose = closes[closes.length - 1];
  const ema20 = ema(closes, 20);
  const trendDiff = Math.abs(lastClose - ema20) / lastClose;
  const volatility = stdDev(closes) / lastClose;

  const trendThreshold = 0.01; // 1% trend
  const volatilityThreshold = 0.02; // 2% volatility

  if (volatility >= volatilityThreshold) return "volatile";
  if (trendDiff >= trendThreshold) return "trending";
  return "ranging";
}
