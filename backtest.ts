/*
 * TEST TRACK · replays your racer on past candles.
 * Run it with: npm run backtest <asset> <trainDays> <testDays>
 * The script:
 *   1. Loads 4‑hour candles for the chosen asset.
 *   2. Splits the data into a training window (used for any tuning – none is done now) and a test window.
 *   3. Walk‑forward simulates the racer on the test window.
 *   4. Applies a maker‑taker fee of 0.02 % per trade (both entry and exit).
 *   5. Reports win rate, total return and the worst drawdown observed during the test period.
 */
import { candles } from "./data.js";
import { decide } from "./racer.js";

// ----- configuration -------------------------------------------------------
const FEE_RATE = 0.0002; // 0.02 % per side, typical for perpetual futures

// ----- helper functions ----------------------------------------------------
/**
 * Apply entry and exit fees to a trade return.
 * @param rawReturn raw % return before fees (e.g. 0.01 for +1 %).
 * @returns net % return after fees.
 */
function applyFees(rawReturn: number): number {
  // fee on entry reduces capital, fee on exit reduces profit
  return rawReturn - 2 * FEE_RATE;
}

/**
 * Compute the worst (maximum) drawdown of an equity curve.
 * @param equitySeries array of equity values (starting at 1).
 * @returns drawdown as a positive fraction (e.g. 0.15 for 15 %).
 */
function worstDrawdown(equitySeries: number[]): number {
  let peak = equitySeries[0];
  let maxDd = 0;
  for (const e of equitySeries) {
    if (e > peak) peak = e;
    const dd = (peak - e) / peak;
    if (dd > maxDd) maxDd = dd;
  }
  return maxDd;
}

// ----- main ---------------------------------------------------------------
const asset = process.argv[2] ?? "BTC";
const trainDays = Number(process.argv[3] ?? "180"); // days used for any offline tuning (none now)
const testDays = Number(process.argv[4] ?? "30");   // days we actually evaluate

// Load enough candles: 4h interval → 6 candles per day
const neededDays = trainDays + testDays + 10; // extra buffer for the initial look‑back window
const all = await candles(asset, "4h", neededDays);

// Determine split index (train window first, then test window)
const candlesPerDay = 24 / 4; // 6
const trainCount = trainDays * candlesPerDay;
const testCount = testDays * candlesPerDay;

if (all.length < trainCount + testCount + 60) {
  throw new Error("Not enough candle data for the requested periods.");
}

// The test window starts after the training window plus a look‑back of 60 candles (1 day)
const testStartIdx = trainCount + 60;
const testEndIdx = testStartIdx + testCount;
const testCandles = all.slice(testStartIdx - 60, testEndIdx); // include look‑back for first decision

let equity = 1; // start with 1 unit of capital
let wins = 0;
let trades = 0;
const equityCurve: number[] = [equity];

for (let i = 60; i < testCandles.length - 1; i++) {
  const snap = {
    asset,
    interval: "4h",
    candles: testCandles.slice(i - 60, i + 1), // 61 candles = 60‑period look‑back + current
  } as const;

  const d = await decide(snap);
  if (d.action === "flat") continue;

  // price movement from current candle to next candle
  const priceNow = testCandles[i].c;
  const priceNext = testCandles[i + 1].c;
  const rawReturn = ((priceNext - priceNow) / priceNow) * (d.action === "long" ? 1 : -1) * d.size;
  const netReturn = applyFees(rawReturn);

  equity *= 1 + netReturn;
  equityCurve.push(equity);

  trades++;
  if (rawReturn > 0) wins++;
}

const winRate = trades ? Math.round((wins / trades) * 100) : 0;
const totalReturn = ((equity - 1) * 100).toFixed(1);
const maxDrawdown = (worstDrawdown(equityCurve) * 100).toFixed(1);

console.log(
  `${asset} · ${trades} trades · win rate ${winRate}% · return ${totalReturn}% · worst drawdown ${maxDrawdown}%`
);
