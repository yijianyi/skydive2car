'use strict';

// Metres. The camera looks along -Z at yaw 0. Positive yaw turns right.
const Navigation = (() => {
  const room = { left: -4.4, right: 4.4, far: -3.8, near: 4.4 };
  const radius = 0.18, margin = 0.025, maxActions = 80;
  const camera = { height: 0.59, vfov: 54, pitch: -7.5, aspect: 1.60 };
  const rules = { maxGap: 0.65, maxYaw: 24 };
  const actions = {
    F10: { label: '前进 10 cm', metres: 0.1 }, F25: { label: '前进 25 cm', metres: 0.25 },
    F50: { label: '前进 50 cm', metres: 0.5 }, B10: { label: '后退 10 cm', metres: -0.1 },
    L15: { label: '左转 15°', degrees: -15 }, R15: { label: '右转 15°', degrees: 15 },
    L45: { label: '左转 45°', degrees: -45 }, R45: { label: '右转 45°', degrees: 45 },
  };
  const scenarios = [
    { title: '客厅初探', task: '找到红球，靠近后停下。', target: 'ball',
      start: { x: 0, z: 2.4, yaw: 0 }, ball: [0.50, -0.50] },
    { title: '转向搜索', task: '找到落地灯，停在它前面。', target: 'lamp',
      start: { x: 0.32, z: 2.4, yaw: -120 }, ball: [-2.8, 2.5] },
    { title: '绕障接近', task: '绕过茶几，靠近红球后停下。', target: 'ball',
      start: { x: -1, z: 2.4, yaw: 0 }, ball: [-1, -1.55] },
  ];
  const box = (id,x,z,w,d) => ({ id,x,z,w,d });
  const disc = (id,x,z,r) => ({ id,x,z,r });
  const furnishings = [
    box('sofa',-2.60,-0.50,1.30,3.32), box('table',-1,0.15,1.16,0.89),
    box('sideboard',-0.32,-3.39,2.50,0.61), box('bookcase',2.94,-3.44,1.85,0.53),
    box('chair',2.45,0.0,1.16,1.22), disc('lamp',1.55,-2.2,0.235),
    disc('palm',-2.32,-2.89,0.33), disc('tree',3.84,1.65,0.34),
    box('bench',-1.24,4.02,2.05,0.51), disc('fern',-3.79,2.87,0.28),
  ];
  function layout(index) {
    const s = scenarios[index];
    return { ...s, index, items: [...furnishings, disc('ball',...s.ball,0.225)] };
  }

  const radians = d => d * Math.PI / 180;
  const wrap = n => ((n % 360) + 540) % 360 - 180;
  function distance(p, item) {
    const dx = Math.abs(p.x-item.x), dz = Math.abs(p.z-item.z);
    if (item.r) return Math.hypot(dx,dz) - item.r;
    return Math.hypot(Math.max(dx-item.w/2,0), Math.max(dz-item.d/2,0));
  }
  function clear(world, p) {
    const r = radius + margin;
    return p.x > room.left+r && p.x < room.right-r && p.z > room.far+r && p.z < room.near-r &&
      world.items.every(item => distance(p,item) > r);
  }
  function interpolate(from,to,k) {
    return { x:from.x+(to.x-from.x)*k, z:from.z+(to.z-from.z)*k,
      yaw: wrap(from.yaw + wrap(to.yaw-from.yaw)*k) };
  }
  function plan(world,p,id) {
    if (!Object.hasOwn(actions,id)) throw new Error('Unknown action');
    const a=actions[id], m=a.metres || 0, heading=radians(p.yaw);
    const end={x:p.x+Math.sin(heading)*m, z:p.z-Math.cos(heading)*m, yaw:wrap(p.yaw+(a.degrees||0))};
    // Conservative clearance tested over the whole segment, including backward steps.
    const count=Math.ceil(Math.abs(m)/0.01);
    for (let i=1; i<=count; i++) {
      if (!clear(world,interpolate(p,end,i/count))) return null;
    }
    return end;
  }
  // This evaluator is called only on a terminal action. Obstacles are treated
  // as opaque vertical footprints. It is NOT image recognition or ray tracing.
  function score(world,pose) {
    const goal = world.items.find(it=>it.id===world.target);
    const gap=distance(pose,goal)-radius;
    const bearing=Math.atan2(goal.x-pose.x,pose.z-goal.z)*180/Math.PI;
    const error=Math.abs(wrap(bearing-pose.yaw));
    const n=Math.ceil(Math.hypot(goal.x-pose.x,goal.z-pose.z)/0.02);
    let blocked=false;
    for (let i=1; i<n && !blocked; i++) {
      const point={x:pose.x+(goal.x-pose.x)*i/n,z:pose.z+(goal.z-pose.z)*i/n};
      blocked=world.items.some(it=>it!==goal && distance(point,it)<=0);
    }
    const success=gap<=rules.maxGap && error<=rules.maxYaw && !blocked;
    return {success,gap,error,blocked};
  }
  return {layout,scenarios,actions,rules,room,camera,radius,margin,maxActions,clear,plan,interpolate,score,radians};
})();
if(typeof module!=='undefined') module.exports=Navigation;
