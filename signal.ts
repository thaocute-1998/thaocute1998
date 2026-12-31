import type { Snapshot } from "./racer.js";
import type { Regime } from "./regime.js";

export type Signal = {
  bias: "long" | "short" | "flat";
  strength: number;
  reason: string;
};

function ema(values: number[], period: number): number {
  if (values.length < period) return 0;
  const k = 2 / (period + 1);
  let result = values[0];
  for (let i = 1; i < values.length; i++) result = values[i] * k + result * (1 - k);
  return result;
}

function calculateRsi(values: number[], period = 14): number {
  if (values.length <= period) return 50;
  let gains = 0;
  let losses = 0;
  for (let i = values.length - period; i < values.length; i++) {
    const change = values[i] - values[i - 1];
    if (change > 0) gains += change;
    else losses -= change;
  }
  if (losses === 0) return gains === 0 ? 50 : 100;
  if (gains === 0) return 0;
  const rs = gains / losses;
  return 100 - 100 / (1 + rs);
}

export function signal(snap: Snapshot, regime: Regime): Signal {
  const candles = snap.candles;
  if (candles.length < 30) {
    return { bias: "flat", strength: 0, reason: "Not enough closed 4h candles." };
  }

  const closes = candles.map(c => c.c);
  const price = closes[closes.length - 1];
  if (!Number.isFinite(price) || price <= 0 || closes.some(c => !Number.isFinite(c) || c <= 0)) {
    return { bias: "flat", strength: 0, reason: "Invalid market data." };
  }

  const ema8 = ema(closes.slice(-40), 8);
  const ema21 = ema(closes.slice(-40), 21);
  const rsi = calculateRsi(closes, 14);
  const momentum = (price - closes[closes.length - 4]) / closes[closes.length - 4];
  const spread = Math.abs(ema8 - ema21) / price;

  // Avoid fresh entries in a highly unstable regime, but don't force a trade.
  if (regime === "volatile") {
    return { bias: "flat", strength: 0, reason: `Volatility filter active; RSI ${rsi.toFixed(1)}.` };
  }

  if (ema8 > ema21 && price > ema8 && rsi >= 50 && rsi <= 74 && momentum > 0.001) {
    const strength = Math.min(1, 0.55 + spread * 18 + Math.min(momentum, 0.03) * 4);
    return {
      bias: "long",
      strength,
      reason: `4h uptrend: EMA8 > EMA21, RSI ${rsi.toFixed(1)}, positive momentum; regime ${regime}.`,
    };
  }

  if (ema8 < ema21 && price < ema8 && rsi >= 26 && rsi <= 50 && momentum < -0.001) {
    const strength = Math.min(1, 0.55 + spread * 18 + Math.min(Math.abs(momentum), 0.03) * 4);
    return {
      bias: "short",
      strength,
      reason: `4h downtrend: EMA8 < EMA21, RSI ${rsi.toFixed(1)}, negative momentum; regime ${regime}.`,
    };
  }

  return {
    bias: "flat",
    strength: 0,
    reason: `No confirmed 4h setup; RSI ${rsi.toFixed(1)}, regime ${regime}.`,
  };
}
