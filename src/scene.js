'use strict';

// The operator gets a single fixed-intrinsics camera. Furniture geometry
// shares its floor anchors with the navigation model in navigation.js.
function createCamera(canvas) {
  const T = THREE;
  const { camera:cfg, room, radians } = Navigation;
  const renderer = new T.WebGLRenderer({ canvas, antialias:true, alpha:false });
  renderer.setSize(1280,800,false);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(cfg.vfov,cfg.aspect,0.025,38);
  camera.rotation.order='YXZ';
  scene.background=new T.Color('#d7ebf6');
  const sun=new T.DirectionalLight('#fff2d9',2.2);
  sun.position.set(-9,5.0,-2.7);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:1,far:25});
  sun.shadow.mapSize.set(2048,2048);
  sun.shadow.bias=-0.00022;
  sun.shadow.normalBias=0.008;
  const fill=new T.DirectionalLight('#fff9f4',0.98);
  fill.position.set(3,5,6);
  scene.add(new T.HemisphereLight('#fffdf7','#f1ddcd',1.85),sun,fill);
  let seed=31415926;
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const pick=a=>a[Math.floor(rand()*a.length)];
  const PI=Math.PI;
  const items=Object.fromEntries(Navigation.layout(0).items.map(o=>[o.id,o]));
  const mats=new Map();
  const material=c=>{
    if(typeof c==='object') return c;
    if(!mats.has(c)) mats.set(c,new T.MeshLambertMaterial({color:c}));
    return mats.get(c);
  };
  function mesh(geom,mat,x,y,z,cast=true){
    const m=new T.Mesh(geom,material(mat));
    m.position.set(x,y,z); m.castShadow=cast; m.receiveShadow=true;
    scene.add(m); return m;
  }
  const cube=new T.BoxGeometry(), sphere=new T.SphereGeometry(1,24,16);
  function box(x,y,z,w,h,d,c,r=0,cast=true) {
    if(r) return mesh(new T.RoundedBoxGeometry(w,h,d,2,r),c,x,y,z,cast);
    const b=mesh(cube,c,x,y,z,cast);
    b.scale.set(w,h,d); return b;
  }
  function cyl(x,y,z,rt,rb,h,c,cast=true) {
    return mesh(new T.CylinderGeometry(rt,rb,h,32),c,x,y,z,cast);
  }
  function oval(x,y,z,w,h,d,c,cast=true) {
    const m=mesh(sphere,c,x,y,z,cast);
    m.scale.set(w,h,d); return m;
  }
  function rod(a,b,r,c) {
    const v=new T.Vector3(...b).sub(new T.Vector3(...a));
    const mid=new T.Vector3(...a).addScaledVector(v,0.5);
    const m=cyl(mid.x,mid.y,mid.z,r,r,v.length(),c);
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());
    return m;
  }
  function texture(w,h,paint){
    const image=document.createElement('canvas');
    image.width=w; image.height=h; paint(image.getContext('2d'),w,h);
    const map=new T.CanvasTexture(image);
    map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=4;
    return map;
  }
  function flat(x,y,z,w,h,c,ry=0) {
    const m=mesh(new T.PlaneGeometry(w,h),c,x,y,z,false);
    m.rotation.y=ry; return m;
  }
  const paintMat=(map,unlit=false)=>unlit?new T.MeshBasicMaterial({map}):new T.MeshLambertMaterial({map});
  const brown='#734731',black='#303336',oat='#f5ebd5',cream='#f5f3ec',brass='#b3874e';
  // Small variations along each board retain some texture even when stationary.
  function grain(g,x,y,w,h,base){
    g.fillStyle=base;g.fillRect(x,y,w,h);
    for(let i=0;i<h*2.4;i++){
      const a=x+rand()*w, b=y+rand()*h;
      g.strokeStyle=rand()>.55?'#59270816':'#ffefd926';
      g.lineWidth=.2+rand()*1.2;g.beginPath();g.moveTo(a,b);
      g.quadraticCurveTo(a+w*.19,b+rand()*4-2,Math.min(x+w,a+w*rand()),b);
      g.stroke();
    }
  }
  const wood=paintMat(texture(512,256,(g,w,h)=>grain(g,0,0,w,h,'#be8759')));
  const darkWood=paintMat(texture(384,256,(g,w,h)=>grain(g,0,0,w,h,'#96603e')));
  const floor=paintMat(texture(2048,2048,(g,w,h)=>{
    g.fillStyle='#886447';g.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=55){
      for(let x=-Math.floor(rand()*374);x<w;x+=374){
        grain(g,x+1,y+1,373,54,pick(['#dba877','#e0b381','#dfb17d','#d8a774','#e5ba89','#dbac7c']));
        g.fillStyle='#fff5e24a';g.fillRect(x,y+1,374,1);
      }
    }
    for(let k=0;k<4;k++){
      const grad=g.createLinearGradient(0,0,0,130);
      grad.addColorStop(0,'#50260565');grad.addColorStop(1,'#45200700');
      g.fillStyle=grad;g.fillRect(0,0,w,130);
      g.translate(w,0);g.rotate(PI/2);
    }
  }));
  flat(0,0,.3,8.8,8.2,floor).rotation.x=-PI/2;

  const shadeTexture=texture(128,128,(g)=>{
    const grad=g.createRadialGradient(64,64,0,64,64,64);
    grad.addColorStop(0,'#372215f5'); grad.addColorStop(.50,'#3722159a');
    grad.addColorStop(.82,'#3722152a');grad.addColorStop(1,'#37221500');
    g.fillStyle=grad;g.fillRect(0,0,128,128);
  });
  function shade(x,y,z,w,d,strength=.55){
    const mat=new T.MeshBasicMaterial({map:shadeTexture,transparent:true,opacity:strength,depthWrite:false});
    const m=flat(x,y+.002,z,w,d,mat);
    m.rotation.x=-PI/2;return m;
  }
  const textile=(color,scale=3)=>{
    const map=texture(256,256,(g,w,h)=>{
      g.fillStyle=color;g.fillRect(0,0,w,h);
      for(let i=0;i<24000;i++){
        g.fillStyle=rand()<.5?'#25191122':'#ffffff20';
        g.fillRect(rand()*w,rand()*h,1.2,1.5);
      }
    });
    map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(scale,scale);
    return paintMat(map);
  };
  const fabric=textile('#36767b'), cushion=textile('#447f82'),gold=textile('#db8c38');
  const rug=paintMat(texture(768,1024,(g,w,h)=>{
    g.fillStyle='#ece2cb';g.fillRect(0,0,w,h);
    g.strokeStyle='#827863';g.globalAlpha=.83;
    for(let i=0;i<2;i++){
      g.lineWidth=i?3:8;g.strokeRect(22+i*16,22+i*16,w-44-i*32,h-44-i*32);
    }
    g.strokeStyle='#a5977e';g.lineWidth=3;
    for(let x=98;x<w-72;x+=114) for(let y=101;y<h-72;y+=118){
      g.beginPath();g.moveTo(x,y-47);g.lineTo(x+45,y);g.lineTo(x,y+47);g.lineTo(x-45,y);g.closePath();g.stroke();
      g.fillStyle='#8d8678';g.fillRect(x-4,y-4,8,8);
    }
    for(let i=0;i<73000;i++){g.fillStyle=rand()<.6?'#35231420':'#ffffff46';g.fillRect(rand()*w,rand()*h,2,2)}
  }));
  flat(-1.18,.009,-.01,2.7,3.56,rug).rotation.x=-PI/2;
  // Windows with an illustrated, out-of-focus skyline and trees outside.
  const sky=paintMat(texture(1024,768,(g,w,h)=>{
    const sky=g.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,'#b6d9e8');sky.addColorStop(.58,'#fffceb');sky.addColorStop(1,'#d6e7d1');
    g.fillStyle=sky;g.fillRect(0,0,w,h);
    for(let i=0;i<23;i++) {
      const x=i*51,y=210+rand()*295;
      g.fillStyle=pick(['#c3d3d4','#c9d7da','#e6e6dc']);g.fillRect(x,y,104,h);
      g.fillStyle='#f0f2e9';for(let j=0;j<6;j++)g.fillRect(x+6,y+15+j*40,76,6);
    }
    for(let i=0;i<36;i++){
      const x=rand()*w,y=390+rand()*390;
      const color=pick(['#c8d3a4','#91b48b','#a7c299','#749c87','#e4e2a7']);
      for(let j=0;j<60;j++){
        g.globalAlpha=.3+rand()*.6; g.fillStyle=color; g.beginPath();
        g.arc(x+rand()*170-80,y+rand()*130-55,5+rand()*38,0,PI*2); g.fill();
      }
    }
    g.fillStyle='#ffffff56';g.globalAlpha=1;g.fillRect(0,0,w,h);
  }),true);
  const wall='#eeeae2',trim='#faf8f2';
  box(0,3.15,.3,8.82,.10,8.21,trim,0,false);
  box(0,1.55,4.45,8.8,3.1,.1,wall);
  box(4.45,1.55,.3,.1,3.1,8.2,'#e9e3d9');
  box(0,1.55,-3.85,8.8,3.1,.1,wall);
  box(0,.07,-3.785,8.8,.14,.04,trim);
  box(0,.07,4.385,8.8,.14,.04,trim);
  for(const x of [-4.38,4.38])box(x,.07,.3,.04,.14,8.2,trim);
  // Openings on the west wall are actual gaps for the shadow-casting light.
  for(const [z,d] of [[-3.46,.68],[3.65,1.5]])box(-4.45,1.55,z,.10,3.1,d,wall);
  for(const [y,h] of [[.165,.33],[2.92,.36]])box(-4.45,y,-.11,.10,h,6.04,wall);
  flat(-4.54,1.5,-.11,6.45,2.95,sky,PI/2);
  for(const z of [-3.11,-1.62,-.11,1.39,2.89])box(-4.39,1.54,z,.14,2.45,.062,trim);
  for(const y of [.33,1.88,2.74])box(-4.39,y,-.11,.13,.065,6.08,trim);
  box(-4.34,.34,-.10,.26,.085,6.1,trim);
  flat(-3.15,1.64,-3.775,2.05,2.24,sky);
  for(const x of [-4.18,-3.15,-2.12])box(x,1.64,-3.73,.06,2.33,.09,trim);
  for(const y of [.5,1.95,2.77])box(-3.15,y,-3.73,2.12,.065,.09,trim);
  box(-3.15,.5,-3.64,2.23,.085,.31,trim);
  for(const side of [-1,1]) for(let i=0;i<6;i++){
    cyl(-3.15+side*(.95+.053*i),1.54,-3.55+.037*(i%2),.066,.094,2.92,i%2?'#e6d8bb':'#f1e4cb');
  }
  // Geometric prints also make distinct landmarks when the base turns.
  function art(x,y,z,w,h,angle,style) {
    const dx=Math.sin(angle),dz=Math.cos(angle);
    const frame=box(x,y,z,w+.08,h+.08,.055,brown,.012);
    frame.rotation.y=angle;
    const paper=texture(480,600,(g)=>{
      g.fillStyle='#faf2df';g.fillRect(0,0,480,600);
      g.beginPath();g.rect(23,23,434,554);g.clip();
      function circle(x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,PI*2);g.fill()}
      if(style%2===0){
        circle(318,186,99,'#d77248');
        for(const [x,y,r,c] of [[130,678,410,'#e8b068'],[427,701,400,'#779c93'],[120,780,384,'#255b63']])circle(x,y,r,c);
        for(let i=0;i<5;i++){g.strokeStyle='#e9ce91';g.lineWidth=3;g.beginPath();g.arc(28,590,215+i*11,-1.7,0);g.stroke()}
      }else{
        circle(76,202,142,'#8bb4a2');circle(382,483,193,'#d37a4b');
        g.fillStyle='#2d5355';g.fillRect(89,295,129,299);circle(154,297,65,'#2d5355');
        circle(320,136,67,'#db9c39');
        for(let i=0;i<7;i++){g.strokeStyle='#eed8a1';g.lineWidth=5;g.beginPath();g.arc(400,547,95+i*11,-PI,0);g.stroke()}
      }
    });
    flat(x+dx*.03,y,z+dz*.03,w,h,paintMat(paper),angle);
  }
  art(-.88,1.87,-3.75,.92,1.14,0,0);
  art(.27,1.87,-3.75,.92,1.14,0,1);
  art(-1.24,1.72,4.35,1.67,1.15,PI,1);
  art(4.35,1.7,.48,1.27,1.54,-PI/2,0);
  // A closed door at the rear of the room.
  box(1.69,1.16,4.36,1.32,2.32,.06,darkWood);
  box(1.69,1.12,4.31,1.17,2.24,.045,'#617b72');
  for(const y of [.58,1.65])box(1.69,y,4.28,.91,.88,.03,'#536f68');
  box(1.26,1.06,4.226,.22,.04,.09,brass,.015);

  const spines=['#244758','#637872','#e4b565','#b64c33','#ecdec9','#243837','#c49b7e','#749ea0'];
  function books(x,y,z,width){
    let at=x;
    while(at<x+width-.028) {
      const w=.04+rand()*.048,h=.21+rand()*.14;
      const c=pick(spines);
      box(at+w/2,y+h/2,z,w,h,.195,c,.005);
      if(rand()<.67)box(at+w/2,y+h*.75,z+.099,w*.82,.009,.004,oat,0,false);
      at+=w+.005;
    }
  }
  function stack(x,y,z,size){
    for(let i=0;i<3;i++){
      const w=size-i*.028;
      const a=(i-1)*.092;
      box(x,y+.027+i*.055,z,w,.053,w*.7,pick(spines),.007).rotation.y=a;
      box(x,y+.027+i*.055,z,w-.02,.034,w*.7+.002,cream).rotation.y=a;
    }
  }
  function pot(x,y,z,size,c){
    cyl(x,y+.34*size,z,.5*size,.38*size,size*.68,c);
    cyl(x,y+.655*size,z,.53*size,.53*size,.10*size,c);
    cyl(x,y+.710*size,z,.475*size,.475*size,.012*size,'#453125');
  }
  function vase(x,y,z,size,c){
    oval(x,y+size*.37,z,size*.34,size*.39,size*.34,c);
    cyl(x,y+size*.75,z,.132*size,.17*size,size*.5,c);
    cyl(x,y+size*.99,z,.15*size,.15*size,size*.05,c);
  }
  function plant(x,y,z,size,c=cream){
    pot(x,y,z,size*.34,c);
    const shades=['#415f37','#477449','#618c52','#64853a','#294f32','#729645'];
    for(let i=0;i<17;i++){
      const a=i*2.4,h=size*(.48+rand()*.55), reach=(1.28-h/size)*size*.33;
      const px=x+Math.cos(a)*reach,pz=z+Math.sin(a)*reach;
      const tip=[px,y+h,pz];
      rod([x,y+.21*size,z],tip,size*.004,'#486138');
      const leaf=oval(px+Math.cos(a)*.11*size,y+h+.05*size,pz+Math.sin(a)*.11*size,
        .077*size,.022*size,.18*size,pick(shades));
      leaf.rotation.order='YXZ';leaf.rotation.set(-.4+rand()*.48,PI/2-a,(rand()-.5)*1.9);
    }
  }
  function lamp(x,y,z,h){
    const base=h*.13;
    cyl(x,y+.018,z,base,base,.036,black);
    cyl(x,y+.48*h,z,.016,.016,.95*h,brass);
    cyl(x,y+h*.9,z,h*.137,h*.18,h*.20,new T.MeshLambertMaterial({color:'#fff0ce',emissive:'#a78052'}));
    cyl(x,y+h*.8,z,h*.181,h*.181,.013,brass);
  }
  function legs(x,z,w,d,h,y=0){
    for(const s of [-1,1]) for(const t of [-1,1]){
      const px=x+w*s*.405,pz=z+d*t*.403;
      cyl(px,y+h*.47,pz,.04,.028,h,brown);
      shade(px,y,pz,.29,.25,.54);
    }
  }
  function sofa({x,z,w,d},armchair){
    const base=armchair?gold:fabric, c=armchair?gold:cushion;
    const sign=armchair?-1:1;
    shade(x,.012,z,w*1.59,d*1.34,.78);
    legs(x,z,w,d,.215,.01);
    box(x,.272,z,w,.259,d,base,.068);
    box(x-sign*(w*.5-.149),.657,z,.31,.78,d-.1,base,.087).rotation.z=sign*.06;
    for(const s of [-1,1])box(x,.492,z+s*(d/2-.114),w,.53,.237,base,.081);
    const n=armchair?1:3;
    const dz=(d-.46)/n;
    for(let i=0;i<n;i++){
      const az=z-d*.5+.23+dz*(i+.5);
      box(x+.1*sign,.465,az,w-.202,.21,dz-.012,c,.079);
      box(x-sign*(w*.5-.37),.815,az,.265,.61,dz-.012,c,.099).rotation.z=.148*sign;
    }
    for(let i=0;i<(armchair?1:2);i++){
      const s=i?-1:1;
      const pillow=box(x+sign*.05,.781,z+(d*.5-.596)*s,.285,.515,.515,
        !armchair&&!i?gold:textile('#ede3cb',1),.124);
      pillow.rotation.order='YXZ';pillow.rotation.set(s*.29,-s*.22,sign*.27);
    }
  }
  sofa(items.sofa,false);
  sofa(items.chair,true);
  {
    const {x,z,w,d}=items.table;
    shade(x,.01,z,1.85,1.26,.57);
    legs(x,z,w,d,.413,.012);
    box(x,.422,z,w,.082,d,wood,.039);
    box(x,.213,z,w-.135,.04,d-.13,darkWood,.019);
    stack(x-.21,.464,z+.055,.393);
    plant(x+.26,.464,z-.075,.53,'#faf3e4');
  }
  {
    const {x,z,w,d}=items.sideboard;
    shade(x,0,z,3.53,1.33,.7);
    legs(x,z,w,d,.24);
    box(x,.49,z,w,.59,d,darkWood,.02);
    box(x,.8,z,w+.03,.067,d+.025,wood,.017);
    for(let i=0;i<4;i++){
      const a=x+w*(i-1.5)/4;
      box(a,.494,z+d*.5,w/4-.016,.535,.048,wood,.008);
      if(i===0||i===3){
        for(let j=-6;j<=6;j++)box(a+j*.042,.494,z+d*.5+.033,.017,.504,.027,darkWood);
      }else box(a,.65,z+d*.5+.037,.15,.025,.047,black,.01);
    }
    vase(x-.92,.835,z,.446,'#638383');
    vase(x-.66,.835,z+.04,.26,oat);
    stack(x+.61,.834,z,.442);
    plant(x+1.04,.835,z,.49,'#b96642');
  }
  {
    const {x,z,w,d}=items.bookcase;
    shade(x,0,z,2.68,1.14,.6);
    box(x,1.16,z-.231,w,2.32,.044,'#986645');
    for(const i of [-1,0,1])box(x+i*(w/2-.026),1.16,z,.055,2.32,d,wood,.009);
    for(let i=0;i<=5;i++)box(x,.095+i*.444,z,w,.05,d,wood,.008);
    for(let i=0;i<5;i++){
      const y=.12+i*.444;
      if(i%2===0){
        books(x-w/2+.09,y,z+.069,i===4?.39:.64);
        if(i===2)plant(x+.503,y,z,.41,oat);
        else stack(x+.53,y,z+.066,.417);
      }else{
        books(x+.055,y,z+.056,.59);
        vase(x-.415,y,z,.363,i===1?'#b96b50':cream);
        vase(x-.71,y,z+.01,.253,'#425e5c');
      }
    }
    plant(x-.58,2.34,z,.659,'#ca8058');
  }
  const {lamp:light,palm,tree,fern,bench}=items;
  lamp(light.x,0,light.z,1.82);
  shade(light.x,0,light.z,.82,.67);
  for(const [o,h,c] of [[palm,1.83,'#d9bfa0'],[tree,1.81,'#b06441'],[fern,1.25,'#d7b890']]){
    shade(o.x,0,o.z,h*.77,h*.6,.64);plant(o.x,0,o.z,h,c);
  }
  legs(bench.x,bench.z,bench.w,bench.d,.62);shade(bench.x,0,bench.z,2.63,.9);
  box(bench.x,.654,bench.z,bench.w,.115,bench.d,darkWood,.023);
  plant(bench.x+.54,.721,bench.z,.69,oat);
  stack(bench.x-.59,.712,bench.z,.469);

  const r=items.ball.r;
  const ball=mesh(new T.SphereGeometry(r,64,36),new T.MeshPhongMaterial({
    color:'#e42319',specular:'#8a665f',shininess:35,emissive:'#390300'
  }),0,r,0);
  const blob=shade(0,0,0,r*3.8,r*2.8,.73);
  const contact=shade(0,.001,0,r*1.9,r*1.43,.89);
  let last=null;
  function draw(world,pose){
    if(last!==world.index){
      const [x,z]=world.ball;
      for(const m of [ball,blob,contact]){m.position.x=x;m.position.z=z}
      const rugHeight=world.index===2?.009:0;
      ball.position.y=r+rugHeight;
      blob.position.y=.002+rugHeight;
      contact.position.y=.003+rugHeight;
      renderer.shadowMap.needsUpdate=true;
      last=world.index;
    }
    camera.position.set(pose.x,cfg.height,pose.z);
    camera.rotation.set(radians(cfg.pitch),-radians(pose.yaw),0);
    renderer.render(scene,camera);
  }
  return draw;
}
