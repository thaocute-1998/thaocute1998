import type { Snapshot, Candle } from "./racer.js";

export type Regime="bull"|"bear"|"balance"|"shock"|"unknown";
const midpoint=(b:Candle[])=>(Math.max(...b.map(x=>x.h))+Math.min(...b.map(x=>x.l)))/2;
const avg=(v:number[])=>v.reduce((a,b)=>a+b,0)/v.length;
export function structure(s:Snapshot){
  const b=s.candles;
  if(s.interval!=="4h"||b.length<52)return null;
  const fast=midpoint(b.slice(-9)),base=midpoint(b.slice(-26)),slow=midpoint(b.slice(-52));
  // Current-time midpoint band only; no future-shifted indicator.
  const a=(fast+base)/2,upper=Math.max(a,slow),lower=Math.min(a,slow);
  const tr=b.slice(-20).map((x,i)=>{
    const p=b[b.length-21+i].c;
    return Math.max(x.h-x.l,Math.abs(x.h-p),Math.abs(x.l-p));
  });
  const atr=avg(tr),price=b.at(-1)!.c;
  if(!(atr>0)||!(price>0)||!Number.isFinite(atr))return null;
  const shock=avg(tr.slice(-4))/atr;
  const prevFast=midpoint(b.slice(-10,-1)),prevBase=midpoint(b.slice(-27,-1));
  return {fast,base,upper,lower,atr,ratio:atr/price,shock,prevFast,prevBase};
}
export function regimeOf(s:Snapshot):Regime{
  const f=structure(s);
  if(!f)return "unknown";
  if(f.ratio>.034||f.shock>2.3)return "shock";
  const p=s.candles.at(-1)!.c;
  if(f.fast>f.base&&p>f.upper)return "bull";
  if(f.fast<f.base&&p<f.lower)return "bear";
  return "balance";
}
