/*
 * AERODYNAMICS · closed 4h market data from Hyperliquid public endpoints.
 */
import type { Candle, Snapshot } from "./racer.js";

const INTERVAL_MS: Record<string, number> = {
  "1m": 60_000,
  "5m": 300_000,
  "15m": 900_000,
  "1h": 3_600_000,
  "4h": 14_400_000,
  "1d": 86_400_000,
};

export async function candles(asset: string, interval = "4h", days = 120): Promise<Candle[]> {
  const intervalMs = INTERVAL_MS[interval];
  if (!intervalMs) throw new Error(`Unsupported candle interval: ${interval}`);

  const endTime = Date.now();
  const startTime = endTime - days * 86_400_000;
  const r = await fetch("https://api.hyperliquid.xyz/info", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      type: "candleSnapshot",
      req: { coin: asset, interval, startTime, endTime },
    }),
  });
  if (!r.ok) throw new Error(`market data answered ${r.status}`);

  const rows = await r.json() as { t: number; o: string; h: string; l: string; c: string; v: string }[];
  if (!Array.isArray(rows)) throw new Error(`Invalid candle response for ${asset}`);

  // Hyperliquid's t is the candle open time in milliseconds. Exclude the
  // currently-forming candle so signals only use completed bars.
  return rows
    .filter(x => Number.isFinite(x.t) && x.t + intervalMs <= Date.now())
    .map(x => ({ t: Number(x.t), o: +x.o, h: +x.h, l: +x.l, c: +x.c, v: +x.v }))
    .filter(x => [x.o, x.h, x.l, x.c, x.v].every(Number.isFinite) && x.c > 0 && x.h >= x.l)
    .sort((a, b) => a.t - b.t)
    .filter((x, i, arr) => i === 0 || x.t !== arr[i - 1].t);
}

export async function fundingAndOi(asset: string): Promise<{ funding: number; openInterest: number }> {
  const r = await fetch("https://api.hyperliquid.xyz/info", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type: "metaAndAssetCtxs" }),
  });
  if (!r.ok) throw new Error(`funding data answered ${r.status}`);
  const data = await r.json() as [
    { universe: { name: string }[] },
    { funding: string; openInterest: string }[]
  ];
  const idx = data[0]?.universe?.findIndex(u => u.name === asset) ?? -1;
  if (idx < 0 || !data[1]?.[idx]) throw new Error(`asset ${asset} not found in meta data`);
  const entry = data[1][idx];
  return { funding: Number(entry.funding), openInterest: Number(entry.openInterest) };
}

export async function snapshot(asset: string, interval = "4h"): Promise<Snapshot> {
  const [candlesData, metrics] = await Promise.all([
    candles(asset, interval, 60),
    fundingAndOi(asset),
  ]);
  if (candlesData.length < 30) throw new Error(`${asset}: only ${candlesData.length} completed candles available`);
  return {
    asset,
    interval,
    candles: candlesData.slice(-60),
    funding: metrics.funding,
    openInterest: metrics.openInterest,
  };
}
