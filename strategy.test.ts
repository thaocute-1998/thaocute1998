import {test} from "node:test";
import assert from "node:assert/strict";
import {decide,targetForDecision,type Candle,type Decision} from "./racer.js";
import {structure,regimeOf} from "./regime.js";
import {sizeAndStops} from "./risk.js";
const make=(step:number,range:number):Candle[]=>Array.from({length:60},(_,i)=>{
  const o=100+i*step,c=o+step;
  return {t:i*14400000,o,c,h:Math.max(o,c)+range,l:Math.min(o,c)-range,v:100};
});
const snap=(step:number,range:number)=>({asset:"BTC",interval:"4h",candles:make(step,range)});
test("current band supports bullish and bearish structures",()=>{
  assert.equal(regimeOf(snap(.12,.45)),"bull");
  assert.equal(regimeOf(snap(-.12,.45)),"bear");
  assert.ok(structure(snap(.12,.45))!.upper>=structure(snap(.12,.45))!.lower);
});
test("continuation and funding filters work symmetrically",async()=>{
  const up=snap(.12,.45),down=snap(-.12,.45);
  assert.equal((await decide(up)).action,"long");
  assert.equal((await decide(down)).action,"short");
  assert.equal((await decide({...up,funding:.001})).action,"flat");
  assert.equal((await decide({...down,funding:-.001})).action,"flat");
});
test("continuous sizing allows sub-.10 and max 1",()=>{
  const a=sizeAndStops(snap(.01,1.4),{bias:"long",strength:.1,reason:"fixture"});
  assert.ok(a.size>0&&a.size<.1);
  assert.equal(sizeAndStops(snap(.06,.01),{bias:"long",strength:1,reason:"fixture"}).size,1);
});
test("invalid market data holds existing exposure",async()=>{
  assert.equal(targetForDecision(await decide({...snap(.2,.1),interval:"5m"}),.2),null);
  const s=snap(.2,.1);s.candles[2].h=0;
  assert.equal(targetForDecision(await decide(s),-.2),null);
});
test("target mapping, rebalance deadband and explicit exit",()=>{
  const d:Decision={action:"long",size:.07,stop:null,take:null,reason:"fixture"};
  assert.equal(targetForDecision(d,0),.07);
  assert.equal(targetForDecision(d,.08),null);
  assert.equal(targetForDecision(d,-.08),.07);
  assert.equal(targetForDecision({...d,action:"flat",exit:true},.08),0);
});
