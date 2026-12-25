/*
 * TELEMETRY · every decision with its inputs, so you can learn from each race.
 * The function writes a JSON line with the decision and the market data that
 * triggered it.  When the next round arrives the same function is called
 * again, so the next decision will be written after the previous one.
 * This simple approach keeps the log chronological and makes it easy to
 * analyse the outcome of each trade by comparing consecutive lines.
 */
import { appendFile } from "node:fs/promises";
import type { Decision, Snapshot } from "./racer.js";

/**
 * Append a record of the decision to the journal.
 *
 * The record contains:
 *   - timestamp of the decision
 *   - asset that was traded
 *   - price at the time of the decision (last candle close)
 *   - the decision itself (action, size, stop, take, reason)
 *   - outcome: null for now – the next call will write the next decision
 *     and you can calculate the outcome by comparing the price change.
 */
export async function record(snap: Snapshot, d: Decision) {
  const lastPrice = snap.candles[snap.candles.length - 1]?.c ?? null;
  const entry = {
    at: new Date().toISOString(),
    asset: snap.asset,
    price: lastPrice,
    ...d,
    outcome: null,
  };
  await appendFile("journal.jsonl", JSON.stringify(entry) + "\n");
}
