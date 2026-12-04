import { describe, expect, it } from 'vitest';
import { defaultCatalog } from '@/catalog';
import { build } from '@/core/engine/build';
import { solveNiche } from '@/core/engine/layout/niche';
import { presets } from '@/state/presets';

function example(){
  const project=structuredClone(presets.r4);
  const unit=project.units[0];
  if(!unit?.niche) throw Error('Brak wnęki R4');
  return {project,unit,niche:unit.niche,run:()=>build(project,defaultCatalog)};
}

describe('zabudowa wnękowa R4',()=>{
  it('wyznacza wspólny pionowy prostokąt, gdy ściany pochylają się równolegle',()=>{
    const n=solveNiche('szafa',{w:[2400,2400,2400],h:[2480,2480,2480],d:730,plumb:{l:-20,r:20},clearance:{side:50,top:90}},95);
    expect(n.opening).toMatchObject({x0:70,x1:2350,y1:2390,zFront:730});
    expect(n.dims).toEqual({w:2280,h:2390,d:635});
  });
  it('generuje trzy korpusy, jeden front i półfabrykaty według ręcznej geometrii',()=>{
    const {run}=example();
    const r=run(); expect(r.diagnostics.filter(d=>d.severity==='error')).toEqual([]);
    expect(r.assemblyPlan.blockers).toEqual([]);
    expect(r.niches?.[0]?.dims).toEqual({w:2300,h:2390,d:635});
    expect(r.modules.map(m=>[m.bounds.min.x,m.bounds.max.x])).toEqual([[50,817],[817,1584],[1584,2350]]);
    expect(r.sliding).toHaveLength(1);
    expect(r.sliding[0]?.leaves).toHaveLength(3);
    expect(r.sliding[0]?.tracks.map(t=>t.length)).toEqual([2300,2300]);
    expect(r.panels.filter(p=>p.role==='nicheFiller').map(p=>p.scribeBlank)).toEqual([{l:2540,w:104},{l:2540,w:106}]);
    expect(r.panels.find(p=>p.role==='nicheFascia')).toMatchObject({l:2300,w:72,scribeBlank:{l:2300,w:132}});
    expect(r.cutList.find(p=>p.labels.includes('SZ1-MS-L'))).toMatchObject({cutL:2540,cutW:103.2});
    expect(r.bom.hardware.find(x=>x.itemId==='wkret-spax-4x30')?.qty).toBe(30);
    const steps=r.assemblyPlan.steps;
    const added=steps.flatMap(s=>s.parts.filter(p=>p.state==='new').map(p=>p.key));
    expect(added.toSorted()).toEqual([...r.panels,...r.linear].map(p=>p.key).toSorted());
    const trimEnd=steps.findLastIndex(s=>s.titleKey==='assembly.nicheTrim'), track=steps.findIndex(s=>s.titleKey==='assembly.track');
    expect(trimEnd).toBeGreaterThan(0);expect(track).toBeGreaterThan(trimEnd);
    expect(steps[track]?.instruction).toContain('spodu płyty nośnej');
    expect(steps[track+1]?.instruction).toContain('fischer SX Plus');
  });
  it('obsługuje tor na równym suficie i zgłasza nierówność lub niepotwierdzone mocowanie',()=>{
    const {niche,run}=example();niche.topTrack='ceiling';
    expect(run().diagnostics.map(d=>d.key)).toContain('niche.ceiling');
    niche.h=[2480,2480,2480];expect(run().assemblyPlan.blockers[0]?.message).toContain('stropu');
    niche.ceilingFixing='Mocowanie stropowe z projektu';const r=run();
    expect(r.assemblyPlan.blockers).toEqual([]);
    expect(r.panels.some(p=>p.role==='nicheHeader')).toBe(false);
    expect(r.sliding[0]?.opening.y1).toBe(2480);
    expect(r.bom.hardware.some(x=>x.itemId==='mocowanie-toru-sufit')).toBe(true);
  });
  it('przeszkoda w drodze drzwi i wewnątrz korpusu ma własną diagnostykę',()=>{
    const {niche,run}=example();
    niche.obstacles=[{name:'Rura',x:200,y:300,z:680,w:30,h:200,d:30}];
    expect(run().diagnostics.find(d=>d.key==='niche.obstacle')?.params).toEqual({name:'Rura',part:'tory i droga skrzydeł'});
    niche.obstacles[0]!.z=400;
    expect(run().diagnostics.find(d=>d.key==='niche.obstacle')?.params.part).toContain('korpus B1');
  });
});
