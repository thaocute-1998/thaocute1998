import type { Snapshot } from "./racer.js";
import type { Signal } from "./signal.js";
import { structure,regimeOf } from "./regime.js";

export const BASE_TARGET=.20,MAX_TARGET=1;
export function sizeAndStops(s:Snapshot,sig:Signal):{size:number;stop:number|null;take:number|null}{
  const f=structure(s),regime=regimeOf(s);
  if(!f||sig.bias==="flat"||regime==="shock"||!Number.isFinite(sig.strength))
    return {size:0,stop:null,take:null};
  const strength=Math.max(0,Math.min(1,sig.strength));
  const vol=Math.min(3.1,.012/f.ratio);
  const state=regime==="balance"?.65:1;
  const size=Math.round(Math.min(MAX_TARGET,BASE_TARGET*(.50+1.25*strength)*vol*state)*100)/100;
  const price=s.candles.at(-1)!.c,d=sig.bias==="long"?1:-1;
  const distance=f.atr*(regime==="balance"?1.4:1.8);
  return {size,stop:price-d*distance,take:price+d*distance*1.9};
}
// Utility retained for callers that actually have account-level loss data.
// The Arena loop does not currently supply that data.
export function enforceDailyLossLimit(equity:number,lossSoFar:number,limitPercent=.05):void{
  if(!Number.isFinite(equity)||equity<=0||!Number.isFinite(lossSoFar))throw new Error("Invalid equity or loss");
  if(lossSoFar/equity>limitPercent)throw new Error("Daily loss limit exceeded");
}
