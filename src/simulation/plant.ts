import {DESIGN as D} from './types.ts'
import type {ScenarioId} from './types.ts'
export const DT=5, H=DT/3600, BASE=D.averageDay/24, V0=D.eqWorking/2, TAU=2*Math.PI
export const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x))
const lag=(x:number,target:number,seconds:number)=>x+(target-x)*(-Math.expm1(-DT/seconds))
const wave=(t:number,period:number)=>Math.sin(TAU*t/period)
const max0=(x:number)=>Math.max(0,x)
export const norm=(x:number)=>clamp(x,0,1)
export class Plant {
 t=-600; scenario:ScenarioId='normal'; requested=BASE; rawCOD=350; rawNH3=35; inlet=BASE; qRet=20; qProc=BASE+20;
 qOut=BASE; qMU=10.5; qRW=2.8; qWAS=7; held=0; retBlocked=false;
 v=V0; codMass=(D.eqDead+V0)*341/1000; nhMass=(D.eqDead+V0)*34.2/1000;
 wet=97.3; doA=2.04; doB=2.10; airA=1; airB=1; anoxicDOA=.22; anoxicDOB=.24;
 nitrateA=2.5; nitrateB=2.7; bioCODa=32; bioCODb=32; bioNHa=2.55; bioNHb=2.55;
 cod=32; nh=2.55; tn=11.8; tp=.32; tu=2; uvt=78; temp=18; ph=7.18; rLevel=98.1;
 total=0; admittedVolume=0; returnedVolume=0; pumpedVolume=0; heldVolume=0; requestedVolume=0;
 codInKg=0; codRetKg=0; codDrawKg=0; nhInKg=0; nhRetKg=0; nhDrawKg=0;
 get eqCOD(){return this.codMass*1000/(this.v+D.eqDead)}
 get eqNH3(){return this.nhMass*1000/(this.v+D.eqDead)}
 get level(){return D.eqLow+this.v/D.eqArea}
 get ratio(){return this.qProc/(BASE+20)}
 resetCounters(){this.total=this.admittedVolume=this.returnedVolume=this.pumpedVolume=this.heldVolume=this.requestedVolume=0;
   this.codInKg=this.codRetKg=this.codDrawKg=this.nhInKg=this.nhRetKg=this.nhDrawKg=0}
 step(){
  this.t+=DT; const t=this.t, rain=this.scenario==='storm', shock=this.scenario==='cod-shock', fault=this.scenario==='aeration-fault';
  const daily= .063*wave(t,86400)+.023*wave(t,43200), qDry=BASE*(1+daily);
  // External demand behind the inlet and inflow qualities. The scenario is forcing, not a step in effluent.
  this.requested=lag(this.requested,rain ? D.maxHour-7+3*wave(t,14400):qDry,155);
  this.rawCOD=lag(this.rawCOD,D.influent.cod*(1+.035*wave(t,86400))+(shock?480:rain?-110:0),130);
  this.rawNH3=lag(this.rawNH3,D.influent.nh3*(1+.025*wave(t,86400))+(rain?-10:0),240);
  // Double parallel equalization cells represented as one free surface; dead zone retained in mixing volume.
  if(this.level>=D.eqHold-1e-8) this.retBlocked=true;
  if(this.retBlocked && this.level<D.eqHigh-.05) this.retBlocked=false;
  const retTarget=this.retBlocked?0:clamp(20+.025*(this.qProc-BASE-20)+2.5*wave(t,21600),0,50);
  this.qRet=this.retBlocked?0:lag(this.qRet,retTarget,180);
  const want=clamp(qDry+this.qRet+.38*(this.requested-qDry)+.92*(this.v-V0),0,D.bioLimit);
  // Stop withdrawal when the working storage is depleted. qProc includes any auxiliary solution flow (zero in demo).
  this.qProc=this.v<1e-7 ? 0 : clamp(lag(this.qProc,want,240),0,Math.min(D.bioLimit,this.v/H+this.requested+this.qRet));
  const capacity=(D.eqHold-D.eqLow)*D.eqArea;
  this.inlet=Math.min(this.requested,Math.max(0,(capacity-this.v)/H+this.qProc-this.qRet));
  this.held=this.requested-this.inlet;
  const q=this.inlet, ret=this.qRet, proc=this.qProc, cod0=this.eqCOD, nh0=this.eqNH3;
  // COD/NH3 mass inventories in kg, Q × C / 1000 kg/h. Flow cap explicitly preserves rejected volume upstream.
  const ci=q*this.rawCOD/1000*H, cr=ret*150/1000*H, co=proc*cod0/1000*H;
  const ni=q*this.rawNH3/1000*H, nr=ret*18/1000*H, no=proc*nh0/1000*H;
  this.codMass+=ci+cr-co; this.nhMass+=ni+nr-no; this.v+=(q+ret-proc)*H;
  this.codInKg+=ci; this.codRetKg+=cr; this.codDrawKg+=co; this.nhInKg+=ni;this.nhRetKg+=nr;this.nhDrawKg+=no;
  this.admittedVolume+=q*H;this.returnedVolume+=ret*H;this.pumpedVolume+=proc*H;this.heldVolume+=this.held*H;this.requestedVolume+=this.requested*H;
  this.wet=lag(this.wet,97.28+.46*(this.requested/BASE-1)+.10*wave(t,960),145);
  this.qMU=this.retBlocked?0:clamp(10.5+.018*(proc-BASE-20)+2.8*wave(t,7200),0,90);
  this.qRW=clamp(2.8+.5*wave(t,10800),0,5);
  const ratio=this.ratio, organic=this.eqCOD/341, ammon=this.eqNH3/34.2;
  this.qWAS=clamp(7.0*ratio*(.80+.20*organic),0,22);
  this.qOut=max0(proc-this.qWAS-this.qMU-this.qRW);this.total+=this.qOut*H;
  // Locally dissolved oxygen responds on a minutes scale. Micro-pore aeration only on A is lost; propellers can run.
  this.airA=fault?0:1; this.airB=1;
  const demand=max0(ratio*organic-1), oxyA=clamp(2.05-.82*demand,1.0,2.4), oxyB=clamp(2.12-.79*demand,1.05,2.45);
  this.doA=lag(this.doA,fault?.16:oxyA,fault?220:360);this.doB=lag(this.doB,oxyB,350);
  const anA=clamp(.22+.105*(this.doA-2.05)-.09*(organic-1),.045,.75);
  const anB=clamp(.24+.105*(this.doB-2.12)-.09*(organic-1),.045,.75);
  this.anoxicDOA=lag(this.anoxicDOA,anA,460);this.anoxicDOB=lag(this.anoxicDOB,anB,460);
  const age= D.ditchVolume/Math.max(1,proc*(1+D.rasRatio+D.nrRatio))*3600;
  const anoxAge=D.anoxicVolume/Math.max(1,proc*(1+D.rasRatio+D.nrRatio))*3600;
  const deficitA=norm((1.65-this.doA)/1.45), deficitB=norm((1.65-this.doB)/1.45), overload=max0(ratio-1);
  const baseCOD=32+.34*max0(this.eqCOD-341)+24*overload, baseNH=2.55*ammon+1.4*overload+2.1*max0(organic-1);
  this.bioCODa=lag(this.bioCODa,baseCOD+39*deficitA,age);this.bioCODb=lag(this.bioCODb,baseCOD+39*deficitB,age);
  this.bioNHa=lag(this.bioNHa,Math.min(this.eqNH3,baseNH+21*deficitA),age);
  this.bioNHb=lag(this.bioNHb,Math.min(this.eqNH3,baseNH+21*deficitB),age);
  this.nitrateA=lag(this.nitrateA,clamp(2.5+.8*overload-.8*max0(organic-1)-1.9*deficitA,.15,8),anoxAge);
  this.nitrateB=lag(this.nitrateB,clamp(2.7+.8*overload-.8*max0(organic-1)-1.9*deficitB,.15,8),anoxAge);
  // Clarification/finishing mixing lag referenced to 3.26 h at 650 m³/h. Not an ASM, calibrated prediction or legal compliance model.
  const finishAge=Math.max(600,3.26*650/Math.max(1,proc)*3600);
  const mixedNH=(this.bioNHa+this.bioNHb)/2;
  this.cod=lag(this.cod,(this.bioCODa+this.bioCODb)/2,finishAge);
  this.nh=lag(this.nh,mixedNH,finishAge);
  this.tn=lag(this.tn,8.75+mixedNH+.5*(this.nitrateA+this.nitrateB)/5+1.4*overload,finishAge);
  this.tp=lag(this.tp,.32+.29*overload+.14*max0(organic-1),finishAge);
  this.tu=lag(this.tu,2+7.6*overload+1.45*max0(organic-1),finishAge);
  this.uvt=lag(this.uvt,clamp(78-3.1*(this.tu-2)-.03*max0(this.cod-32),50,85),900);
  this.temp=18+.45*wave(t,86400);this.ph=lag(this.ph,7.18-.06*max0(organic-1)-.03*overload,1800);
  this.rLevel=lag(this.rLevel,this.retBlocked?100.23:98.05+.06*wave(t,7200),1800);
 }
 values():Record<string,number|boolean> {
  const r=this.ratio,t=this.t,sludge=clamp(.13*(r-1)+.085*(this.eqCOD/341-1),-.35,.45);
  const clearLevel=2.5+.12*wave(t,7200), backLevel=1.35-.10*wave(t,7200), reuseLevel=99.45+.22*wave(t,9500);
  return {
   'AIT01-COD':this.rawCOD,'AIT01-NH3':this.rawNH3,'FIT01':this.inlet,
   'DPIT01A':.115+.064*(this.inlet/BASE)**2,'DPIT01B':.105+.060*(this.inlet/BASE)**2,'LIT01':this.wet,'LSHH01':this.wet>=98.05,
   'LIT02A':this.level,'LIT02B':this.level,'LSHH02A':this.level>=D.eqHold-1e-8,'LSHH02B':this.level>=D.eqHold-1e-8,
   'DO02A':this.anoxicDOA,'DO02B':this.anoxicDOB,'AIT-NO3A':this.nitrateA,'AIT-NO3B':this.nitrateB,
   'ORP02A':-78+140*(this.anoxicDOA-.22)+7*(this.nitrateA-2.5),'ORP02B':-74+140*(this.anoxicDOB-.24)+7*(this.nitrateB-2.7),
   'AIT-TP':this.tp,'PH03':this.ph-.025,'FIT-MU1':this.qMU,'FIT-RW':this.qRW,'FIT05':this.qOut,
   'OUT-COD':this.cod,'OUT-NH3N':this.nh,'OUT-TEMP':this.temp,'OUT-TN':this.tn,'OUT-TP':this.tp,'OUT-pH':this.ph,
   'AIT-TU01':this.tu,'UVT01':this.uvt,
   'LIT03C':2.3+sludge+.075*wave(t,28800),'LIT03D':2.38+sludge-.07*wave(t,28800),
   'FIT-NR-A':this.qProc*D.nrRatio/2,'FIT-NR-B':this.qProc*D.nrRatio/2,'FIT-RASA':this.qProc*D.rasRatio/2,'FIT-RASB':this.qProc*D.rasRatio/2,
   'FIT-WAS':this.qWAS,'LIT05A':clearLevel,'LIT05B':backLevel,
   'LIT03A':2.62+sludge+.04*wave(t,14400),'LIT03B':2.65+sludge-.04*wave(t,14400),
   'FIT04':this.qRet,'PH04':7.10+.07*wave(t,14400),'LIT04':this.rLevel,'LSHH04':this.rLevel>=100.20,
   'FIT02':this.qProc,'CLIT-RW':.48-.07*(this.tu-2)/4,'LIT-RW':reuseLevel,'LSLL-RW':reuseLevel<=98.70,
  }
 }
}
