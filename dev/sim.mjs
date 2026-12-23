// 밸런스 시뮬레이션: 보통 속도의 플레이어 봇
import fs from 'fs'; import vm from 'vm';
const ctx={console,Math,Date,JSON,isFinite};ctx.window=ctx;vm.createContext(ctx);
for(const f of['crystals-a','crystals-b','data','codex','core'])try{vm.runInContext(fs.readFileSync(new URL(`../js/${f}.js`,import.meta.url),'utf8'),ctx)}catch(e){if(!f.startsWith('crys'))throw e}
if(ctx.GS.GEMS.length<64){ctx.GS.GEMS=[];for(let i=0;i<64;i++)ctx.GS.GEMS.push({id:'x'+i,name:'x',tier:i>>2,value:ctx.GS.TIER_VALUE[i>>2],stage:ctx.GS.STAGE_TIERS.findIndex(n=>(i>>2)<n)});ctx.GS.GEM=Object.fromEntries(ctx.GS.GEMS.map(g=>[g.id,g]))}
const GS=ctx.GS,C=GS.core;let t=0,log=[],lastBuy=0,maxGap=0;
const GEST=+process.argv[2]||1.0;
const adv=d=>{t+=d;C.tick(d);
  for(;;){const e=C.expandInfo();if(e&&e.ok){C.expand();console.log(`${(t/60).toFixed(1)}분 -> ${GS.STAGES[e.stage].name}  수입 ${GS.fmt(C.rate())}/s  업글 ${JSON.stringify(GS.S.up)}`);continue}
    const u=C.visibleUpgrades().filter(u=>C.canBuy(u.id)).sort((a,b)=>C.cost(a.id)-C.cost(b.id))[0];
    if(!u||(e&&e.haveFulls>=e.fulls&&GS.S.money>e.cost*.35&&C.cost(u.id)>e.cost*.1))break;C.buy(u.id);maxGap=Math.max(maxGap,t-lastBuy);lastBuy=t}};
while(t<3600*3&&GS.S.stage<5){
  const n=C.crateSize(),pile={};let val=0,left=n;for(let i=0;i<n;i++){const g=C.rollGem();pile[g]=(pile[g]||0)+1;val+=C.price(g)}
  if(GS.S.stage>=2&&Math.random()<.35+.04*(GS.S.up.geode||0)){const k=C.stat.geode;for(let i=0;i<k;i++){const g=C.unlockedGems().slice(-3)[i%3].id;pile[g]=(pile[g]||0)+1;left++}adv(2)}
  const st=t;adv(1.2);let moleAcc=0;
  while(left>0){const g=Object.keys(pile).sort((a,b)=>pile[b]-pile[a])[0];
    const k=Math.min(pile[g],C.stat.hand,Math.ceil(2+C.stat.reach*C.stat.reach*2.5*Math.max(1,pile[g]/12)));const m=C.handMult(k);
    for(let i=0;i<k;i++)C.place(g,{shiny:C.rollShiny(),mult:m});pile[g]-=k;left-=k;if(!pile[g])delete pile[g];
    const d=GEST+k*.012;adv(d);moleAcc+=C.stat.mole*d*C.stat.boots*(1+Math.floor((GS.S.up.boots||0)/3))/4;
    while(moleAcc>=1&&left>0){moleAcc--;const q=Object.keys(pile)[0];C.place(q,{});left--;if(!--pile[q])delete pile[q]}}
  C.clear(val,n);C.restock();const T=C.stat.truck;adv(Math.max(1.3,T-(t-st)));
  if(GS.S.stage==4&&C.starGain()>=10){console.log((t/60).toFixed(1)+'분 별조각',C.starGain(),GS.fmt(C.rate()));break}}
console.log('구매 간 최대 공백',maxGap.toFixed(0)+'초',JSON.stringify(GS.S.up),'fulls',GS.S.fulls,'도감',Object.keys(GS.S.codexSeen).length);
