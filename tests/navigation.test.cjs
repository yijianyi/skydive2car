'use strict';

const assert=require('node:assert/strict');
const N=require('../src/navigation.js');
const near=(a,b)=>assert(Math.abs(a-b)<1e-9, [a,b].join(' vs '));
const sequences=[
  'R15 F50 F50 F50 F50 L15',
  'R45 R45 R45 F50 F50 F50 F50 F50 F50 F50 F25',
  'R45 F50 F50 F50 L45 F50 F50 F50 F50 F50 F25 L45 L45 F25',
];
for (const [i,seq] of sequences.entries()) {
  const world=N.layout(i);
  let p=world.start;
  assert(N.clear(world,p));
  assert(!N.score(world,p).success);
  for(const id of seq.split(' ')){
    const next=N.plan(world,p,id);
    assert(next,'scene '+i+' failed at '+id);
    assert(N.clear(world,next));
    near(Math.hypot(next.x-p.x,next.z-p.z),Math.abs(N.actions[id].metres||0));
    p=next;
  }
  const evaluation=N.score(world,p);
  assert(evaluation.success);
  assert(!N.score(world,{...p,yaw:p.yaw+180}).success);
  console.log(world.title,seq.split(' ').length,'attempts, final gap',Math.round(evaluation.gap*100),'cm');
}
const w=N.layout(0);
assert.throws(()=>N.plan(w,w.start,'toString'));
assert(!N.plan(w,{x:0,z:-2.68,yaw:0},'F50'));
assert(!N.plan(w,{x:1,z:4.17,yaw:0},'B10'));
assert(!N.plan(w,{x:.50,z:.26,yaw:0},'F50'));
assert(!N.plan(w,{x:N.room.right-N.radius-N.margin-.001,z:0,yaw:90},'F10'));
assert(N.plan(w,{x:1,z:4.17,yaw:0},'R15'));
const turn=N.plan(w,{...w.start,yaw:165},'R45');
assert.equal(turn.yaw,-150);
near(N.interpolate({...w.start,yaw:165},turn,.5).yaw,-172.5);
assert(N.score(N.layout(2),N.layout(2).start).blocked);
assert(!N.score(w,{x:.5,z:.6,yaw:0}).success);
assert(N.score(w,{x:.5,z:.5,yaw:24}).success);
assert(!N.score(w,{x:.5,z:.5,yaw:24.1}).success);
console.log('Movement, clearance, occlusion, heading and distance checks passed.');
