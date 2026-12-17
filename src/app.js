'use strict';

(() => {
  const $ = id=>document.getElementById(id);
  const all = selector=>Array.from(document.querySelectorAll(selector));
  const N=Navigation, moves=all('[data-action]');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const animateDuration={F10:290,F25:430,F50:630,B10:290,L15:320,R15:320,L45:560,R45:560};
  const revision='skydive2car/0.1';
  let draw, world, pose, records, started, report, movement, warning, mode, frameId;
  const status=(kind,title,msg)=>{
    $('state').dataset.kind=kind; $('state').textContent=title; $('feedback').textContent=msg;
  };
  function update(){
    const busy=mode==='moving', idle=mode==='idle', paused=mode==='paused', ended=mode==='ended';
    const focus=document.body.classList.contains('focused');
    for(const btn of moves) {
      btn.disabled=!idle;
      btn.classList.toggle('firing',btn.dataset.action===movement?.id);
    }
    $('count').textContent=records.length;
    $('halt').disabled=!(idle||paused||busy);
    $('halt').classList.toggle('resume',paused);
    $('halt').querySelector('use').setAttribute('href',paused?'#play':'#square');
    $('halt').querySelector('span').innerHTML=paused?'恢复':'停止 <kbd>Esc</kbd>';
    $('halt').setAttribute('aria-label',paused?'恢复操作':'停止仿真');
    $('submit').disabled=!idle && !(ended&&!focus);
    $('submit').querySelector('span').textContent=ended?(focus?'本轮已结束':'查看复盘'):'确认到达';
    $('note').textContent=ended?(focus?'退出专注模式后可查看复盘':'复盘包含轨迹和每次动作的结果'):
        paused?'点击恢复后可继续操作':'确认后结束本轮，查看导航结果';
    for(const id of ['switch','guide','focusMode','restart','enlarge']) $(id).disabled=busy;
    if(ended) status(report.success?'idle':'warn',report.success?'已到达':'未完成',report.terminal==='limit'?'已用完本轮动作':'本轮已结束');
    else if(paused) status('stop','已停止','保留当前位置');
    else if(busy) status('busy','执行中',N.actions[movement.id].label);
    else if(mode==='error') status('stop','相机不可用','请重新加载页面');
    else if(focus) status('idle','就绪',records.length?'等待下一步':'等待操作');
    else if(warning) status('warn','未执行','路径受阻，请换一个动作');
    else if(records.at(-1)?.result==='interrupted') status('idle','就绪','上一步已中断');
    else status('idle','就绪',records.length?N.actions[records.at(-1).id].label+' · 已完成':'等待操作');
  }
  function unavailable(){
    cancelAnimationFrame(frameId);
    movement=null;
    mode='error';
    $('error').hidden=false;
    update();
  }
  function reset(index){
    world=N.layout(index);
    pose={...world.start};
    mode='idle'; records=[]; movement=null; warning=false; report=null; started=null;
    $('goal').textContent=world.task;
    if(!draw||!$('error').hidden){unavailable();return}
    draw(world,pose); update();
  }

  function finishRun(terminal){
    const score=N.score(world,pose);
    const travelled=records.reduce((n,r)=>n+Math.hypot(r.to.x-r.from.x,r.to.z-r.from.z),0);
    report={revision,scenario:world.index+1,task:world.task,layout:world,conditions:N.rules,
      actions:records,steps:records.length,blockedActions:records.filter(r=>r.result==='blocked').length,
      travelled,elapsedMs:started===null?0:Math.round(performance.now()-started),terminal,finalPose:pose,
      score,success:terminal==='submit'&&score.success};
    mode='ended';update();
    if(!document.body.classList.contains('focused'))showReview();
  }
  function settle(result){
    const {id,from,at}=movement;
    movement=null;
    records.push({id,from,to:pose,result,atMs:Math.round(at-started),durationMs:Math.round(performance.now()-at)});
    mode=result==='interrupted'?'paused':'idle';
    warning=result==='blocked';
    if(records.length>=N.maxActions)finishRun('limit');
    else update();
  }
  function refresh(){
    if(!movement)return;
    const {id,from,end,at}=movement;
    const t=Math.min(1,(performance.now()-at)/animateDuration[id]);
    // Refusals use the same interval as completed actions. In focus mode,
    // only the image can tell an observer whether the base actually moved.
    if(t>=1){
      if(end)pose=end;
      draw(world,pose);
      settle(end?'complete':'blocked');
      return;
    }
    if(end&&!reduced.matches){
      pose=N.interpolate(from,end,t*t*(3-2*t));
      draw(world,pose);
    }
    frameId=requestAnimationFrame(refresh);
  }
  function perform(id){
    if(mode!=='idle')return;
    const at=performance.now();
    if(started===null)started=at;
    const end=N.plan(world,pose,id);
    movement={id,from:pose,end,at};
    mode='moving';update();
    frameId=requestAnimationFrame(refresh);
  }
  function pause(){
    if(mode==='moving'){
      cancelAnimationFrame(frameId);
      // Interrupt at the most recently rendered pose, never jump back to the start.
      settle('interrupted');
    }else if(mode==='idle'){mode='paused';update()}
  }
  moves.forEach(button=>button.addEventListener('click',()=>perform(button.dataset.action)));
  $('halt').onclick=()=>{
    if(mode==='paused'){mode='idle';warning=records.at(-1)?.result==='blocked';update()}
    else pause();
  };
  $('submit').onclick=()=>{
    if(mode==='idle')finishRun('submit');
    else if(mode==='ended'&&!document.body.classList.contains('focused'))showReview();
  };
  window.addEventListener('blur',()=>{if(mode==='moving')pause()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='moving')pause()});
  document.addEventListener('keydown',e=>{
    if(e.repeat&&[' ','Enter','Escape'].includes(e.key))e.preventDefault();
    if(e.key==='Escape'&&!e.repeat&&!document.querySelector('dialog[open]'))pause();
  });

  $('guide').onclick=()=>$('helpDialog').showModal();
  $('restart').onclick=()=>{
    if(records.length&&!report)$('confirm').showModal();
    else reset(world.index);
  };
  $('again').onclick=()=>{$('confirm').close();reset(world.index)};
  $('retry').onclick=()=>{$('review').close();reset(world.index)};
  $('switch').onclick=()=>{
    $('choices').replaceChildren(...N.scenarios.map((s,i)=>{
      const button=document.createElement('button');
      button.innerHTML='<b>0'+(i+1)+'</b><div>'+s.title+'<span>'+s.task+'</span></div>';
      button.disabled=world.index===i;
      button.setAttribute('aria-current',String(button.disabled));
      button.onclick=()=>{$('choose').close();reset(i)};
      return button;
    }));
    $('choose').showModal();
  };
  all('[data-close]').forEach(btn=>btn.onclick=()=>btn.closest('dialog').close());
  all('dialog').forEach(d=>d.addEventListener('click',e=>{
    const r=d.getBoundingClientRect();
    if(e.target===d&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))d.close();
  }));
  const viewer=$('viewer');
  viewer.addEventListener('close',()=>{
    document.querySelector('.view').prepend($('feed'));
    $('enlarge').setAttribute('aria-label','放大画面');$('enlarge').title='放大画面';
    $('enlarge').focus();
  });
  $('enlarge').onclick=()=>{
    if(viewer.open){viewer.close();return}
    viewer.append($('feed'));
    $('enlarge').setAttribute('aria-label','还原画面');$('enlarge').title='还原画面';
    viewer.showModal();
  };
  function setFocus(){
    const on=location.hash==='#focus';
    if(on)all('dialog[open]').forEach(d=>d.close());
    document.body.classList.toggle('focused',on);
    $('focusMode').setAttribute('aria-pressed',String(on));
    $('focusMode').querySelector('span').textContent=on?'退出专注':'专注模式';
    update();
  }
  $('focusMode').onclick=()=>{location.hash=location.hash==='#focus'?'sim':'focus'};
  addEventListener('hashchange',setFocus);

  function drawRoute(){
    const g=$('map').getContext('2d'), {left,right,near,far}=N.room;
    g.save();g.clearRect(0,0,560,530);g.translate(280,247);g.scale(58,58);
    g.lineWidth=.055;g.strokeStyle='#a4b0c2';g.fillStyle='#fff';
    g.fillRect(left,far,right-left,near-far);g.strokeRect(left,far,right-left,near-far);
    function dot(p,r,c){
      g.fillStyle=c;g.beginPath();g.arc(p.x,p.z,r,0,2*Math.PI);g.fill();
    }
    for(const item of world.items){
      g.fillStyle=item.id===world.target?'#ed8427':'#dae0e9';
      if(item.r)dot(item,item.r,g.fillStyle);
      else g.fillRect(item.x-item.w/2,item.z-item.d/2,item.w,item.d);
    }
    g.lineWidth=.068;g.strokeStyle='#255ada';g.beginPath();g.moveTo(world.start.x,world.start.z);
    for(const r of records)g.lineTo(r.to.x,r.to.z);
    g.stroke();dot(world.start,.15,'#255ada');dot(world.start,.085,'#fff');
    g.translate(pose.x,pose.z);g.rotate(N.radians(pose.yaw));
    g.fillStyle='#255ada';g.beginPath();g.moveTo(0,-.265);g.lineTo(.186,.154);
    g.lineTo(0,.097);g.lineTo(-.186,.154);g.closePath();g.fill();g.restore();
  }
  function showReview(){
    if(!report)return;
    drawRoute();
    const {gap,error,blocked}=report.score;
    $('verdict').textContent=report.success?'成功到达':'本轮未完成';
    const why=[];
    if(report.terminal==='limit')why.push('已用完动作次数');
    if(gap>N.rules.maxGap)why.push('距离过远');
    if(error>N.rules.maxYaw)why.push('车头未对准目标');
    if(blocked)why.push('中间有障碍物');
    $('reason').textContent=why.length?why.join('，')+'。':'距离、朝向和通视检查均通过。';
    const info=[['动作次数',report.steps],['被拦截',report.blockedActions+' 次'],
      ['行驶路程',report.travelled.toFixed(2)+' m'],['目标间距',(gap*100).toFixed(1)+' cm'],
      ['朝向偏差',error.toFixed(1)+'°'],['用时',(report.elapsedMs/1000).toFixed(1)+' s']];
    $('summary').innerHTML=info.map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('');
    const labels={complete:'已完成',blocked:'被拦截',interrupted:'已中断'};
    $('records').replaceChildren(...records.map(r=>{
      const li=document.createElement('li');
      li.textContent=N.actions[r.id].label+' · '+labels[r.result]+' · '+r.durationMs+' ms';
      return li;
    }));
    document.querySelector('details').hidden=!records.length;
    document.querySelector('details').open=false;
    $('review').showModal();
  }
  $('export').onclick=()=>{
    const a=document.createElement('a');
    a.download='skydive-car-'+report.scenario+'-'+Date.now()+'.json';
    a.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  };
  $('rgb').addEventListener('webglcontextlost',unavailable);
  try{draw=createCamera($('rgb'))}catch(error){console.error(error)}
  reset(0);setFocus();
})();
