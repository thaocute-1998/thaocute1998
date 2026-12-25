/*
 * ENGINE · the signal: what makes your racer move.
 * Implements the member's described strategy:
 *   • 20‑period EMA trend determines bias (price > EMA → long, price < EMA → short).
 *   • 5‑period RSI must be between 30 and 70 to allow a trade.
 *   • Added volume filter: trade only when current candle volume exceeds the average of the last 20 volumes.
 *   • The current regime (e.g., "trading", "out") is included in the reason.
 */
import type { Snapshot } from "./racer.js";
import type { Regime } from "./regime.js";

export type Signal = { bias: "long" | "short" | "flat"; strength: number; reason: string };

/** simple average of an array */
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** calculate EMA for the last `period` candles, returns the most recent EMA value */
function ema(closes: number[], period: number): number {
  const k = 2 / (period + 1);
  // start EMA with a simple average of the first `period` values
  let emaPrev = avg(closes.slice(0, period));
  for (let i = period; i < closes.length; i++) {
    emaPrev = closes[i] * k + emaPrev * (1 - k);
  }
  return emaPrev;
}

/** calculate RSI for the last `period` candles, returns a value between 0 and 100 */
function rsi(closes: number[], period: number): number {
  if (closes.length < period + 1) return 50; // not enough data, neutral
  let gains = 0,
    losses = 0;
  for (let i = closes.length - period; i < closes.length; i++) {
    const change = closes[i] - closes[i - 1];
    if (change > 0) gains += change; else losses -= change; // losses as positive number
  }
  const avgGain = gains / period;
  const avgLoss = losses / period;
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

export function signal(snap: Snapshot, regime: Regime): Signal {
  const closes = snap.candles.map(c => c.c);
  const volumes = snap.candles.map(c => c.v);
  if (closes.length < 20) {
    return { bias: "flat", strength: 0, reason: "Not enough data for EMA (need 20 candles)." };
  }

  const lastPrice = closes[closes.length - 1];
  const ema20 = ema(closes, 20);
  const rsi5 = rsi(closes, 5);

  // Volume filter: current volume must be above the 20‑candle average
  const avgVol20 = avg(volumes.slice(-20));
  const volOk = volumes[volumes.length - 1] > avgVol20;

  // Check regime first – if we are forced out, stay flat.
  if (regime === "out") {
    return { bias: "flat", strength: 0, reason: "Regime forces flat (out)." };
  }

  // RSI filter
  const rsiOk = rsi5 >= 30 && rsi5 <= 70;

  if (!rsiOk) {
    return {
      bias: "flat",
      strength: 0,
      reason: `RSI5 ${rsi5.toFixed(1)} outside 30‑70, no trade despite price ${lastPrice.toFixed(2)} vs EMA20 ${ema20.toFixed(2)}.`,
    };
  }

  if (!volOk) {
    return {
      bias: "flat",
      strength: 0,
      reason: `Current volume ${volumes[volumes.length - 1].toFixed(2)} below 20‑candle avg ${avgVol20.toFixed(2)}; skipping trade.`,
    };
  }

  if (lastPrice > ema20) {
    return {
      bias: "long",
      strength: 1,
      reason: `Price ${lastPrice.toFixed(2)} > EMA20 ${ema20.toFixed(2)} and RSI5 ${rsi5.toFixed(1)} within 30‑70, volume OK.`,
    };
  }
  if (lastPrice < ema20) {
    return {
      bias: "short",
      strength: 1,
      reason: `Price ${lastPrice.toFixed(2)} < EMA20 ${ema20.toFixed(2)} and RSI5 ${rsi5.toFixed(1)} within 30‑70, volume OK.`,
    };
  }

  // Fallback flat
  return { bias: "flat", strength: 0, reason: `Price ${lastPrice.toFixed(2)} near EMA20 ${ema20.toFixed(2)}; no clear trend.` };
}
