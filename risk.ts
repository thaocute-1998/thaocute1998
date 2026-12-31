/*
 * BRAKES · volatility-adjusted exposure sizing.
 * Size is an exposure multiple of equity, not a promise of a fixed loss.
 */
import type { Snapshot } from "./racer.js";
import type { Signal } from "./signal.js";

const BASE_SIZE = 0.20;
const MIN_SIZE = 0.10;
const MAX_SIZE = 1.00;
const REFERENCE_RANGE = 0.020;

function volatility(candles: Snapshot["candles"]): number {
  const recent = candles.slice(-20);
  if (recent.length < 10) return REFERENCE_RANGE;

  const ranges = recent
    .filter(c => Number.isFinite(c.h) && Number.isFinite(c.l) && Number.isFinite(c.c) && c.c > 0)
    .map(c => (c.h - c.l) / c.c)
    .filter(v => Number.isFinite(v) && v > 0);

  if (!ranges.length) return REFERENCE_RANGE;
  return ranges.reduce((sum, value) => sum + value, 0) / ranges.length;
}

export function sizeAndStops(
  snap: Snapshot,
  sig: Signal
): { size: number; stop: number; take: number } {
  const last = snap.candles[snap.candles.length - 1]?.c;
  if (!Number.isFinite(last) || last <= 0) {
    throw new Error("Cannot size a position: invalid latest close.");
  }

  const direction = sig.bias === "long" ? 1 : -1;
  const vol = Math.max(0.005, Math.min(0.08, volatility(snap.candles)));

  // Lower exposure in unusually volatile conditions; strength only modestly
  // increases size. Hard caps remain 0.10x–1.00x per market.
  const volatilityFactor = REFERENCE_RANGE / vol;
  const strengthFactor = 0.85 + Math.max(0, Math.min(1, sig.strength)) * 0.30;
  const rawSize = BASE_SIZE * volatilityFactor * strengthFactor;
  const size = Math.round(Math.max(MIN_SIZE, Math.min(MAX_SIZE, rawSize)) * 100) / 100;

  // Informational levels returned with the decision. The Arena order endpoint
  // currently receives target/reason only; these are not server-side stop orders.
  const stopDistance = Math.max(last * 0.005, last * vol * 1.25);
  const takeDistance = stopDistance * 1.8;
  const stop = last - stopDistance * direction;
  const take = last + takeDistance * direction;

  return { size, stop, take };
}

export function enforceDailyLossLimit(equity: number, lossSoFar: number, limitPercent = 0.05): void {
  if (!Number.isFinite(equity) || equity <= 0) {
    throw new Error("Invalid equity supplied to daily loss guard.");
  }
  if (lossSoFar / equity > limitPercent) {
    throw new Error("Daily loss limit exceeded – staying out for the rest of the day");
  }
}
