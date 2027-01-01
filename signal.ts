import type { Snapshot } from "./racer.js";
import { structure,type Regime } from "./regime.js";

export type Signal={bias:"long"|"short"|"flat";strength:number;reason:string;exit?:boolean};
export function signal(s:Snapshot,regime:Regime):Signal {
  const neutral=(reason:string,exit=true):Signal=>({bias:"flat",strength:0,reason,exit});
  const f=structure(s);
  if(!f||regime==="unknown")return neutral("Need 52 closed 4h candles",false);
  if(regime==="shock")return neutral("Volatility shock");
  const b=s.candles,c=b.at(-1)!,prev=b.at(-2)!;
  const funding=Number(s.funding??0),longOK=!Number.isFinite(funding)||funding<=.0007,shortOK=!Number.isFinite(funding)||funding>=-.0007;
  const distance=(c.c-f.base)/f.atr;
  const impulse=(c.c-b.at(-4)!.c)/f.atr;
  const bandStrength=Math.min(1,Math.abs(f.fast-f.base)/f.atr);
  const emit=(bias:"long"|"short",strength:number,reason:string):Signal=>({bias,strength:Math.max(0,Math.min(1,strength)),reason});
  // Follow the midpoint band only when location and short impulse agree.
  // A pullback may qualify when its close resumes above the fast midpoint.
  if(regime==="bull"&&c.c>=f.fast&&impulse>-.20&&distance<3.0&&longOK)
    return emit("long",.38+.35*bandStrength+.12*Math.min(1,Math.max(0,impulse)),"4h midpoint-band bullish continuation");
  if(regime==="bear"&&c.c<=f.fast&&impulse<.20&&distance>-3.0&&shortOK)
    return emit("short",.38+.35*bandStrength+.12*Math.min(1,Math.max(0,-impulse)),"4h midpoint-band bearish continuation");
  // Transitional cross of fast/base midpoints, confirmed by a directional close.
  if(regime==="balance"&&Math.abs(f.upper-f.lower)<1.4*f.atr){
    if(f.prevFast<=f.prevBase&&f.fast>f.base&&c.c>prev.c&&c.c>f.fast&&longOK)
      return emit("long",.48,"4h compact-band bullish transition");
    if(f.prevFast>=f.prevBase&&f.fast<f.base&&c.c<prev.c&&c.c<f.fast&&shortOK)
      return emit("short",.48,"4h compact-band bearish transition");
  }
  return neutral("No confirmed midpoint-band setup");
}
