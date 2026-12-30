(() => {
  'use strict';
  const { text, saved } = window.site;
  const panel = document.querySelector('#game');
  const ui = id => panel.querySelector('#' + id);
  const shot = ui('shutter'), pause = ui('pause'), view = ui('viewfinder');
  const canvas = ui('sky'), ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const hearts = Array.from({length:3},()=>{
    const heart=document.createElementNS('http://www.w3.org/2000/svg','svg');
    heart.setAttribute('viewBox','0 0 24 24');
    const path=document.createElementNS(heart.namespaceURI,'path');
    path.setAttribute('d','M12 21C9 18 2 13 2 7.6A5.5 5.5 0 0 1 12 5a5.5 5.5 0 0 1 10 2.6C22 13 15 18 12 21Z');
    heart.append(path);
    ui('lives').append(heart);
    return heart;
  });
  let phase='ready', points=0, streak=0, lives=3, hits=0, speed=0;
  let best=Math.max(0,parseInt(saved.get('shutter-best'),10)||0), oldBest=best;
  let target, bird, time=0, raf=0, feedbackEnd=0;
  let previous=0, outcome='', feedback='';
  const random = (lo,hi)=>lo+Math.random()*(hi-lo);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const instructions = () => text('Snap when the bird’s head enters the frame. Tap the scene or press Space.','鸟头进入取景框时，轻点画面或按空格拍照。');
  function updateScore() {
    ui('score').textContent=points;
    ui('combo').textContent='×'+streak;
    ui('best').textContent=best;
    hearts.forEach((h,i)=>h.classList.toggle('empty',i>=lives));
    ui('lives').setAttribute('aria-label',text(lives+' lives left','剩余 '+lives+' 次机会'));
  }
  function setPhase(next) {
    phase=next;
    panel.querySelector('.game-body').dataset.phase=phase;
    pause.hidden=phase!=='running' && phase!=='paused';
    pause.textContent=phase==='paused'?text('Resume','继续'):text('Pause','暂停');
    shot.disabled=phase==='feedback';
    let caption=instructions(), info='', action=text('Snap','按下快门');
    if (phase==='ready') {
      action=text('Start challenge','开始挑战');
      caption+=text(' Three misses end the round.','失误三次结束本局。');
    } else if (phase==='paused') {
      info=text('Paused','已暂停');
      action=text('Resume','继续挑战');
      pause.hidden=true;
      caption=text('Your position is saved. Resume when you’re ready.','位置已保留，准备好再继续。');
    } else if (phase==='feedback') {
      info=feedback;
    } else if (phase==='over') {
      action=text('Play again','再来一局');
      info=(best>oldBest?text('New best','新纪录'):text('Round over','本局结束'))+'  ·  '+points+text(' points',' 分');
      caption=text('You caught '+hits+' birds. Center the bird’s head for a perfect shot.','本局拍到 '+hits+' 只飞鸟。越靠近框中心，得分越高。');
    } else {
      caption=text('Aim for the center. Chain successful shots for a bonus.','越靠近框中心，得分越高。连续命中有额外加分。');
    }
    ui('instructions').textContent=caption;
    ui('feedback').textContent=info;
    shot.textContent=action;
    view.setAttribute('aria-label',action);
  }
  function newBird() {
    const dir=hits===0 && lives===3 ? 1 : (Math.random()<.5?1:-1);
    const difficulty=1-Math.exp(-hits/11);
    const first=hits===0 && lives===3;
    const x=first ? W*.54 : random(.34,.66)*W;
    const y=first ? H*.36 : random(.24,.45)*H;
    target={x,y,r:88-42*difficulty};
    speed=(335+495*difficulty)*(first?1:random(.91,1.06));
    bird={x:dir>0?-25:W+25,y,dir,seed:random(0,2*Math.PI)};
    outcome='';feedback='';
    setPhase('running');
    previous=performance.now();
  }
  function reset(playing) {
    cancelAnimationFrame(raf);
    points=streak=hits=time=0;
    lives=3; oldBest=best;
    target={x:W*.54,y:H*.36,r:88};
    bird={x:W*.315,y:H*.35,dir:1,seed:-1.08};
    outcome=feedback='';
    view.classList.remove('flash');
    updateScore();
    if(playing) {
      newBird();
      raf=requestAnimationFrame(step);
    }else setPhase('ready');
    draw();
  }
  function finishPass(late) {
    if(phase!=='running') return;
    const ratio=Math.hypot(bird.x-target.x,bird.y-target.y)/target.r;
    if(!late && Math.abs(bird.x-target.x)<=target.r && Math.abs(bird.y-target.y)<=target.r) {
      const perfect=ratio<=.27;
      streak++; hits++;
      const gain=(perfect?100:Math.round(85-50*Math.min(1,ratio)))+Math.min(10,streak-1)*5;
      points+=gain;
      if(points>best){ best=points; saved.set('shutter-best',points); }
      outcome='hit';
      feedback=(perfect?text('Perfect','正中靶心'):text('Nice shot','拍到了'))+'  +'+gain;
    } else {
      streak=0; lives--; outcome='miss';
      feedback=late?text('Got away','飞走了'): (bird.x-target.x)*bird.dir<0?text('Too early','早了一点'):text('Too late','晚了一点');
    }
    if(!late && !reduced.matches) {
      view.classList.remove('flash');
      void view.offsetHeight;
      view.classList.add('flash');
    }
    updateScore();
    setPhase('feedback');
    feedbackEnd=performance.now()+(lives?620:800);
    draw();
  }
  function step(now) {
    if(!panel.open) return;
    if(phase==='feedback'){
      if(now>=feedbackEnd) {
        if(lives===0){setPhase('over');draw();return;}
        newBird();
      }
    }else if(phase==='running'){
      const dt=Math.max(0,Math.min(.05,(now-previous)/1000));
      time+=dt;previous=now;
      bird.x+=bird.dir*speed*dt;
      bird.y=target.y+Math.sin((bird.x-target.x)/116)*18;
      draw();
      if((bird.x-target.x)*bird.dir>target.r+120) finishPass(true);
    }else return;
    raf=requestAnimationFrame(step);
  }
  function draw() {
    ctx.clearRect(0,0,W,H);
    ctx.save();
    ctx.translate(target.x,target.y);
    const r=target.r;
    ctx.strokeStyle=outcome==='hit'?'#147b58':outcome==='miss'?'#b13e25':'#183e40';
    ctx.lineWidth=5;ctx.lineCap='round';ctx.lineJoin='round';
    ctx.fillStyle=outcome==='hit'?'#67e2b539':'#fff9db30';
    ctx.fillRect(-r,-r,r*2,r*2);
    for(let i=0;i<4;i++){
      ctx.beginPath();ctx.moveTo(-r*.56,-r);ctx.lineTo(-r,-r);ctx.lineTo(-r,-r*.56);ctx.stroke();
      ctx.rotate(Math.PI/2);
    }
    ctx.lineWidth=2.5;
    ctx.beginPath();ctx.moveTo(-11,0);ctx.lineTo(11,0);ctx.moveTo(0,-11);ctx.lineTo(0,11);ctx.stroke();
    ctx.beginPath();ctx.arc(0,0,r*.27,0,Math.PI*2);ctx.stroke();
    ctx.restore();
    drawBird();
  }
  // Stroke a swallow around the tracked head. The two wings lead and trail the downstroke.
  function drawBird() {
    const flap=Math.sin(14*time+bird.seed);
    const wingY=reduced.matches?-48:flap*45-16;
    ctx.save();ctx.translate(bird.x,bird.y);ctx.scale(bird.dir,1);
    ctx.rotate(.065*Math.sin(time*5));
    ctx.fillStyle='#305961';
    ctx.beginPath();ctx.moveTo(-18,2);ctx.quadraticCurveTo(-29,wingY*.7,-56,wingY*.75-10);
    ctx.quadraticCurveTo(-39,wingY*.43,-34,6);ctx.fill();
    ctx.fillStyle='#173844';
    ctx.beginPath();ctx.moveTo(10,2);ctx.bezierCurveTo(5,16,-23,19,-47,7);
    ctx.lineTo(-82,15);ctx.lineTo(-62,2);ctx.lineTo(-78,-9);ctx.lineTo(-44,-3);
    ctx.bezierCurveTo(-14,-16,-8,-5,10,2);ctx.fill();
    ctx.beginPath();ctx.arc(0,0,11,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#f5e2bc';ctx.beginPath();ctx.moveTo(6,9);
    ctx.quadraticCurveTo(-11,23,-39,8);ctx.quadraticCurveTo(-17,13,2,2);ctx.fill();
    ctx.fillStyle='#133139';ctx.beginPath();ctx.moveTo(-14,5);
    ctx.quadraticCurveTo(-24,wingY*.86,-72,wingY+6);
    ctx.quadraticCurveTo(-40,wingY*.5,-40,4);
    ctx.quadraticCurveTo(-30,10,-14,5);ctx.fill();
    ctx.fillStyle='#b4532f';ctx.beginPath();ctx.moveTo(8,-3);ctx.lineTo(23,1);ctx.lineTo(9,4);ctx.fill();
    ctx.fillStyle='#fffbe4';ctx.beginPath();ctx.arc(3,-3,2.6,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  function act(){
    if(!panel.open)return;
    if(phase==='ready'||phase==='over')reset(true);
    else if(phase==='running')finishPass(false);
    else if(phase==='paused')pauseOrResume();
  }
  function pauseOrResume(){
    if(phase==='running'){
      cancelAnimationFrame(raf);setPhase('paused');draw();
    }else if(phase==='paused' && !document.hidden){
      previous=performance.now();setPhase('running');raf=requestAnimationFrame(step);
    }
  }
  function suspend(){
    if(!panel.open)return;
    if(phase==='feedback'){
      cancelAnimationFrame(raf);
      if(!lives){setPhase('over');return;}
      newBird();
    }
    if(phase==='running')pauseOrResume();
  }
  panel.addEventListener('showactivity',()=>reset(false));
  panel.addEventListener('close',()=>{cancelAnimationFrame(raf);phase='ready';});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();});
  window.addEventListener('blur',suspend);
  document.addEventListener('keydown',event=>{
    if(!panel.open || event.altKey || event.metaKey || event.ctrlKey)return;
    if(event.code==='Space'||event.key===' '){
      event.preventDefault();
      if(!event.repeat) act();
    }else if(event.code==='KeyP'&&!event.repeat)pauseOrResume();
  });
  view.addEventListener('click',act);
  shot.addEventListener('click',act);
  pause.addEventListener('click',pauseOrResume);
})();
