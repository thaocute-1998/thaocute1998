/*
 * AERODYNAMICS · market data for practice and backtests.
 * Candles, funding rates and open interest come from Hyperliquid's public API (no key needed).
 */
import type { Candle, Snapshot } from "./racer.js";

/**
 * Fetch candle data for an asset.
 * @param asset   Coin name like "BTC" or "ETH".
 * @param interval Candle interval, e.g. "1m", "5m", "1h", "4h".
 * @param days    How many days back to request.
 */
export async function candles(asset: string, interval = "4h", days = 120): Promise<Candle[]> {
  const endTime = Date.now();
  const startTime = endTime - days * 864e5;
  const r = await fetch("https://api.hyperliquid.xyz/info", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      type: "candleSnapshot",
      req: { coin: asset, interval, startTime, endTime },
    }),
  });
  if (!r.ok) throw new Error(`market data answered ${r.status}`);
  const rows = (await r.json()) as { t: number; o: string; h: string; l: string; c: string; v: string }[];
  return rows.filter(x => interval !== "4h" || x.t + 14400000 <= endTime).map(x => ({ t: x.t, o: +x.o, h: +x.h, l: +x.l, c: +x.c, v: +x.v }));
}

/**
 * Fetch the latest funding rate and open interest for an asset.
 * Returns an object with `funding` (rate as number) and `openInterest` (size as number).
 * If the API fails, an error is thrown – we never fabricate data.
 */
export async function fundingAndOi(asset: string): Promise<{ funding: number; openInterest: number }> {
  const r = await fetch("https://api.hyperliquid.xyz/info", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: "metaAndAssetCtxs" }),
  });
  if (!r.ok) throw new Error(`funding data answered ${r.status}`);
  const data = (await r.json()) as [
    { universe: { name: string }[] },
    { funding: string; openInterest: string }[]
  ];
  const universe = data[0].universe;
  const metrics = data[1];
  const idx = universe.findIndex(u => u.name === asset);
  if (idx === -1) throw new Error(`asset ${asset} not found in meta data`);
  const entry = metrics[idx];
  return { funding: +entry.funding, openInterest: +entry.openInterest };
}

/**
 * Build a full snapshot used by the racer: candles plus funding and open interest.
 */
export async function snapshot(asset: string, interval = "4h"): Promise<Snapshot> {
  const candlesData = await candles(asset, interval, 20);
  const { funding, openInterest } = await fundingAndOi(asset).catch(() => ({funding:undefined,openInterest:undefined}));
  const recent=candlesData.slice(-60);
  if(interval==="4h"&&(!recent.length||Date.now()-(recent.at(-1)!.t+14400000)>=14400000))throw new Error("Stale 4h market candles");
  return {
    asset,
    interval,
    candles: recent,
    funding,
    openInterest,
  };
}
