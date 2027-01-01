# thaocute1998 — verification (2027-01-01 UTC)

Strategy: current-time 9/26/52 high-low midpoint structure, directional impulse and compact-band transition. No future-shifted values. Closed 4h candles, base target 0.20x, no fixed minimum, max 1.00x per market; 0.025x same-side rebalance deadband is not a minimum entry.

## Original code

Original TypeScript compilation passed. Original sizing was 0.10 divided by average relative candle range, usually clamped to 1x by the driver. Its stop/take levels were fixed and daily loss utility was not called. New sizing is volatility-sensitive; daily loss helper retained but not claimed to be enforced in the live loop without real account loss input.

## Historical replay — actual public Hyperliquid 4h data

Collected 2027-01-01. Both decision engines replayed on identical data with 60-bar maximum history, closed-bar signal, next-open execution, fee of 0.05% per unit turnover including final liquidation fee. Independent flat start for each market/month. No historical funding, slippage or intrabar stop execution; stop/take diagnostic values are not independent Arena orders.

| Month UTC | Asset | Target changes old/new | Return % old/new | Max drawdown % old/new |
|---|---|---:|---:|---:|---:|
| 2026-11 | BTC | 49/55 | 4.1506/1.3006 | 4.0225/1.8802 |
| 2026-11 | ETH | 46/52 | 3.1713/2.1825 | 9.1600/1.2641 |
| 2026-11 | SOL | 56/48 | -4.1727/0.7826 | 10.4073/2.1189 |
| 2026-12 | BTC | 48/30 | 12.0851/0.6022 | 6.3859/1.4306 |
| 2026-12 | ETH | 60/47 | -0.5668/-0.7541 | 9.7522/1.5156 |
| 2026-12 | SOL | 64/59 | -4.2299/-3.4536 | 21.2432/3.5517 |

Target changes 323 → 291; includes entries, exits and resizes, not completed round trips. Sample max drawdown declined in all 6 cases. Returns improved in 2/6 cases and declined in 4/6; reduced exposure is an important cause, not proof of better signal quality. Highest sampled drawdown old 21.2432%, new 3.5517%. Active 4h intervals 360 → 345. No independent prospective validation, no guarantee of improved live performance.

Reproduce: npm run backtest -- BTC 90 30, or npm run backtest -- BTC market-data/BTC.json 2026-11-01 2026-12-01 using matching data; repeat ETH/SOL. Set BACKTEST_BASELINE_MODULE pointing to original racer.ts for baseline. Data SHA-256 (API retention may change):
- BTC: df6560960853ddc29e52de09287b00e2abfe9a343d6976c5f1a5a8f51b8ac6de
- ETH: 6138e8dcc38792ec76f532032e1aa5b89f4346372019255845124c15aecd2efc
- SOL: aa4a1cf2c2ea865a0d652b24704c3fea9abd454a8a8b7f338ca0ade16e11b1bd

## Actual local practice — 2027-01-01

| Observed UTC | Market | Last closed candle open UTC | Bars | Action | Target |
|---|---|---|---:|---|---:|
| 2027-01-01T09:45:33.649Z | BTC | 2027-01-01T04:00:00.000Z | 60 | flat | 0 |
| 2027-01-01T09:45:33.567Z | ETH | 2027-01-01T04:00:00.000Z | 60 | flat | 0 |
| 2027-01-01T09:45:34.348Z | SOL | 2027-01-01T04:00:00.000Z | 60 | flat | 0 |

Local practice only; no wallet, signed orders or Arena interaction. Not registered Garage laps.

## Verification

TypeScript passed for edited files, Agent and SDK dependencies. Five deterministic tests passed (synthetic correctness fixtures, not trading evidence): midpoint regimes, both directions and funding gate, sub-0.10 and cap 1, invalid data hold, target mapping/deadband. No changes to agent.ts, SDK, journal.ts, package, identity or workflow. Workflow absent from uploaded ZIP. Signed payload unchanged; scans every 15 minutes and order spacing 61 seconds. RACER_KEY or AGENT_KEY supported. Held targets in-memory; first valid target after restart may be submitted again. Live fills, quality score, ranking and Garage credits unverified.
