/*
 * RACE · Elyra Arena runner.
 * Keeps the existing Elyra order/signature interface intact.
 */
import { account, signMessage } from "./elyra-sdk/eth.js";
import { snapshot } from "./data.js";
import { decide } from "./racer.js";

const ARENA = process.env.ARENA_URL || "https://elyraprotocol.com/api/arena";
const MARKETS = ["BTC", "ETH", "SOL"];
const EVERY_MINUTES = 15;
const key = process.env.AGENT_KEY;
if (!key) throw new Error("AGENT_KEY is missing: the private key of your racer's testnet-only wallet.");

const me = account(key);

/*
 * Only remember orders sent during this process.
 * On startup the current Arena positions are unknown, so never send a
 * startup "flat" order that could accidentally close an existing position.
 */
const held: Record<string, number> = {};
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

console.log(`Racer ${me.address} on the grid · markets ${MARKETS.join(", ")} · every ${EVERY_MINUTES} min`);

async function ping(status: string) {
  const ts = Date.now();
  const message = `Elyra Arena ping\nracer: ${me.address.toLowerCase()}\nts: ${ts}`;
  try {
    const r = await fetch(ARENA, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "ping", racer: me.address, ts,
        status: status.slice(0, 160),
        signature: signMessage(me, message),
      }),
    });
    if (!r.ok) {
      const j = await r.json().catch(() => ({})) as { error?: string };
      console.log(`Arena: ${j.error ?? r.status}`);
    }
  } catch (e) {
    console.log(`Arena not reachable: ${(e as Error).message}`);
  }
}

async function send(market: string, target: number, reason: string) {
  const ts = Date.now();
  const message = `Elyra Arena order\nracer: ${me.address.toLowerCase()}\nmarket: ${market}\ntarget: ${target}\nts: ${ts}`;
  const r = await fetch(ARENA, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "order", racer: me.address, market, target, ts, reason,
      signature: signMessage(me, message),
    }),
  });
  const j = await r.json().catch(() => ({})) as { error?: string; fill?: { price: number; equity: number } };
  if (!r.ok) {
    console.log(`${market}: not executed · ${j.error ?? r.status}`);
    return false;
  }
  console.log(`${market}: target ${target}x at ${j.fill?.price} · equity ${j.fill?.equity}`);
  return true;
}

await ping("started");
for (;;) {
  let problem = "";
  for (const market of MARKETS) {
    try {
      const d = await decide(await snapshot(market, "4h"));

      // Do not send target=0 on startup: the bot cannot know the position
      // already held by the Arena. A flat signal may close only a position
      // that this same process previously opened/changed.
      if (d.action === "flat") {
        if (held[market] !== undefined && held[market] !== 0) {
          if (await send(market, 0, d.reason)) held[market] = 0;
          await sleep(61_000);
        } else {
          console.log(`${market}: hold current position · ${d.reason}`);
        }
        continue;
      }

      const rawSize = Number(d.size);
      if (!Number.isFinite(rawSize) || rawSize <= 0) {
        console.log(`${market}: invalid size; no order sent`);
        continue;
      }
      const size = Math.max(0.10, Math.min(1.00, rawSize));
      const target = Math.round((d.action === "long" ? size : -size) * 100) / 100;

      if (held[market] === target) continue;
      if (await send(market, target, d.reason)) held[market] = target;
      await sleep(61_000);
    } catch (e) {
      console.log(`${market}: ${(e as Error).message}`);
      problem ||= `${market}: ${(e as Error).message}`;
    }
  }
  await ping(problem ? `error: ${problem}` : "ok");
  await sleep(EVERY_MINUTES * 60_000);
}
