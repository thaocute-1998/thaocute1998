/*
 * PIT STRATEGY · classify the latest completed 4h market candles.
 */
import type { Snapshot } from "./racer.js";

export type Regime = "trending" | "ranging" | "volatile" | "unknown";

function ema(values: number[], period: number): number {
  if (!values.length) return 0;
  const k = 2 / (period + 1);
  let value = values[0];
  for (let i = 1; i < values.length; i++) value = values[i] * k + value * (1 - k);
  return value;
}

export function regimeOf(snap: Snapshot): Regime {
  const candles = snap.candles;
  if (candles.length < 20) return "unknown";

  const recent = candles.slice(-20);
  const closes = recent.map(c => c.c);
  const lastClose = closes[closes.length - 1];
  if (!Number.isFinite(lastClose) || lastClose <= 0) return "unknown";

  // Average candle range measures movement directly; standard deviation of
  // price levels can incorrectly label a smooth trend as high volatility.
  const avgRange = recent.reduce((sum, c) => sum + (c.h - c.l) / c.c, 0) / recent.length;
  const trendDiff = Math.abs(lastClose - ema(closes, 20)) / lastClose;

  if (avgRange >= 0.035) return "volatile";
  if (trendDiff >= 0.004) return "trending";
  return "ranging";
}
