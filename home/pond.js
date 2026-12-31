/* Goose Pond — a two-stage, locally played sorting puzzle. */
(() => {
  'use strict';
  const toys = [
    ['goose', 'Goose', '白鹅'], ['frog', 'Frog', '青蛙'], ['koi', 'Goldfish', '金鱼'],
    ['berry', 'Strawberry', '草莓'], ['lotus', 'Lotus', '荷花'], ['bee', 'Bee', '蜜蜂'],
    ['bird', 'Bluebird', '蓝鸟'], ['snail', 'Snail', '蜗牛'], ['acorn', 'Acorn', '橡果'],
    ['camera', 'Camera', '相机'], ['dragonfly', 'Dragonfly', '蜻蜓'], ['buoy', 'Life ring', '救生圈'],
    ['crab', 'Crab', '螃蟹'], ['turtle', 'Turtle', '小乌龟'], ['sail', 'Sailboat', '帆船'],
    ['mushroom', 'Mushroom', '蘑菇'], ['sunflower', 'Sunflower', '向日葵'], ['grapes', 'Grapes', '葡萄'],
    ['melon', 'Watermelon', '西瓜'], ['icepop', 'Ice pop', '冰棒'], ['ladybug', 'Ladybug', '瓢虫'],
    ['treasure', 'Treasure chest', '宝箱']
  ];
  const capacity = 6;
  const shallowKinds=[0,1,2,3];
  const deepSets=30;
  const locations = [
    [[21,17],[41,18],[61,15],[81,21],[12,47],[37,48],[63,45],[86,51],[21,76],[42,82],[62,76],[81,78]],
    [[25,15],[49,15],[73,15],[11,38],[30,39],[50,39],[70,37],[89,39],[19,61],[40,61],[61,60],[81,61],[27,84],[50,84],[73,84]]
  ];
  const rand = n => Math.floor(Math.random()*n);
  function mix(list) {
    const items = [...list];
    for (let i=items.length-1; i>0; --i) {
      const j = rand(i+1);
      [items[i],items[j]] = [items[j],items[i]];
    }
    return items;
  }
  function supply(level) {
    // Every figure occurs in multiples of three. The shallow pond has no hidden pieces.
    const kinds = level
      ? [...toys.keys(), 0, ...mix([...toys.keys()].slice(1)).slice(0,deepSets-toys.length-1)]
      : shallowKinds;
    return kinds.flatMap(k => [k,k,k]);
  }
  function arrange(level, pieces, held) {
    const piles = locations[level].map(() => []);
    const remaining = toys.map(() => 0);
    for (const k of pieces) remaining[k]++;
    const needed = [...new Set(held)].map(k => [k, 3-held.filter(h=>h===k).length]);
    needed.sort((a,b) => a[1]-b[1]);
    for (const [k,n] of needed) remaining[k]-=n;
    const groups = remaining.flatMap((n,k)=>Array.from({length:n/3},()=>[k,3]));
    const order = [...needed];
    const pool = mix(groups);
    // Spread repeated sets out so the next three rarely surface side by side.
    while (pool.length) {
      const recent=order.slice(3-toys.length).map(([k])=>k);
      const i=pool.findIndex(([k])=>!recent.includes(k));
      order.push(...pool.splice(i<0 ? 0 : i,1));
    }
    const depth = Math.ceil(pieces.length/piles.length);
    const opening = level ? needed.length || 1 : order.length;
    // Deal top to bottom in one valid play order. Finish any sets in the boat
    // first. Then interleave pieces from later sets, reserving three free
    // slots for the current one. The last piece clears before checking capacity.
    let reserved=0;
    for (let g=0;g<order.length;g++) {
      const [kind,n]=order[g];
      const pack=[];
      if (g>=opening) {
        for (let slots=capacity-3-reserved;slots>0;slots--) {
          const choices=order.slice(g+1,g+6).filter(([v,m])=>m>1 && v!==kind);
          if (!choices.length) break;
          const chosen=choices[rand(choices.length)];
          pack.push(chosen[0]);
          chosen[1]--;
          reserved++;
        }
        reserved-=3-n;
      }
      pack.push(...Array(n).fill(kind));
      for (const k of pack) {
        let options=piles.filter(p=>p.length<depth);
        const distinct=options.filter(p=>p.at(-1)!==k);
        if (distinct.length) options=distinct;
        if (g<opening) {
          const empty=options.filter(p=>!p.length);
          if (empty.length) options=empty;
        } else if (rand(4)!==0) {
          const tallest=Math.max(...options.map(p=>p.length));
          options=options.filter(p=>p.length===tallest);
        }
        const p=options[rand(options.length)];
        p.push(k);
      }
    }
    return piles;
  }
  function layout(level) {
    return locations[level].map(([x,y],i) => ({
      x: x+(Math.random()-.5)*(level ? 3.1 : 3.6),
      y: y+(Math.random()-.5)*(level ? 4.1 : 6.2),
      turn: rand(25)-12, side: (i%2 ? 1 : -1)*(x>80 || x<20 ? .64 : 1),
      phase: rand(2200)
    }));
  }
  function newLevel(level,base) {
    const pieces=supply(level);
    return {
      level,base,score:base,groups:0,target:pieces.length/3,piles:arrange(level,pieces,[]),
      positions:layout(level), held:[],previous:-1,run:0,undos:2,waves:1
    };
  }
  function take(round,i) {
    const k=round.piles[i].shift();
    const inserted=round.held.lastIndexOf(k);
    const at=inserted<0 ? round.held.length : inserted+1;
    round.held.splice(at,0,k);
    const snapshot=round.held.slice();
    round.run=round.previous===k ? round.run+1 : 1;
    round.previous=k;
    const matched=round.held.filter(x=>x===k).length===3;
    let reward=0;
    if (matched) {
      round.held=round.held.filter(x=>x!==k);
      reward=round.run>=3 ? 150 : 100;
      round.score+=reward;
      round.groups++;
      round.run=0;
      if (k===0 && round.level) round.waves++;
    }
    return {k,at,snapshot,reward,full:round.held.length===capacity,clear:round.groups===round.target};
  }
  function stir(round) {
    round.piles=arrange(round.level,round.piles.flat(),round.held);
    round.positions=layout(round.level);
    round.waves--;
    round.run=0;
  }

  // Browser interface. All images, counters and audio belong to the modal.
  const {text,saved}=window.site;
  const panel=document.getElementById('pond');
  const get=id=>panel.querySelector('#pond-'+id);
  const water=get('water'), field=get('piles'), boat=get('boat'), overlay=get('result');
  const undo=get('undo'), wave=get('wave'), restart=get('restart'), sound=get('sound');
  const next=get('next'), again=get('again'), live=get('live'), help=get('help');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const art='home/media/pond/';
  const picture=k=>art+toys[k][0]+'.webp';
  const name=k=>text(toys[k][1],toys[k][2]);
  const maxBest=Number(saved.get('pondBest'));
  let best=Number.isSafeInteger(maxBest) && maxBest>0 ? maxBest : 0;
  let round, history=[], phase='play', loaded=false, timer=0, hintTimer=0;
  let touch=null, handledAt=-Infinity, focusIndex=0, audio=null, muted=true;
  const urlList=[art+'pond.webp',...toys.map((_,i)=>picture(i))];
  const images = [];
  function loadArt() {
    return Promise.all(urlList.map((src,i)=>new Promise((resolve,reject)=>{
      if (images[i]?.naturalWidth) return resolve();
      const img=new Image();
      images[i]=img;
      img.onload=resolve;
      img.onerror=reject;
      img.src=src;
    })));
  }
  function labelSound() {
    sound.setAttribute('aria-pressed',String(!muted));
    sound.title=text('Water sounds','水滴音效');
    sound.setAttribute('aria-label',sound.title);
  }
  // Short, non-musical droplets. Off until explicitly enabled.
  function pop(clear=false) {
    if (muted || !audio) return;
    const now=audio.currentTime;
    const osc=audio.createOscillator(), gain=audio.createGain();
    osc.frequency.setValueAtTime(clear?420:650,now);
    osc.frequency.exponentialRampToValueAtTime(clear?1120:270,now+.072);
    gain.gain.setValueAtTime(.0001,now);
    gain.gain.exponentialRampToValueAtTime(.095,now+.006);
    gain.gain.exponentialRampToValueAtTime(.0001,now+.14);
    osc.connect(gain).connect(audio.destination);
    osc.start(now);
    osc.stop(now+.15);
  }
  sound.addEventListener('click',()=>{
    try {
      if (!audio) audio=new (window.AudioContext || window.webkitAudioContext)();
      muted=!muted;
      labelSound();
      if (!muted) {audio.resume().catch(()=>{});pop();}
    } catch {sound.hidden=true;}
  });
  function image(k,cls) {
    const el=document.createElement('img');
    el.src=picture(k);
    el.className=cls;
    el.alt='';
    el.draggable=false;
    return el;
  }
  function motion(el,keyframes,opts) {
    if (reduce.matches || !el.animate) return null;
    return el.animate(keyframes,opts);
  }
  function announce(s) {live.textContent=s;}
  function baseHint() {
    if (phase==='clear') return round.level
      ? text('Three in a row earn 150 points.', '连续点中三个相同的小物，每组可得 150 分。')
      : text('One stir rearranges the remaining pieces.', '翻浪可以重新排列水面和水下的小物。');
    if (phase==='full') return text('Make room by matching three before the boat fills.', '小船共有六格，装满前要凑齐三个。');
    if (round.held.length===5 && new Set(round.held).size===5 && !round.undos)
      return text('No matches fit. Restart to try again.', '还剩一格，已凑不齐三个，可以重玩本关。');
    if (round.held.length===5 && new Set(round.held).size===5)
      return text('Five different pieces. Undo or restart.', '五件都不同，请先撤回一步或重玩。');
    if (round.held.length===5) return text('One space left. Finish a set or undo.', '还剩一格，凑齐一组或撤回一步。');
    if (round.level) return text('Drag to peek below. Match three geese for a stir.', '划水看下层，凑齐三只白鹅可多翻浪一次。');
    return text('Match three alike before all six spaces fill up.', '点选相同的小物，凑齐三个消除，别装满六格。');
  }
  function hint(s) {
    clearTimeout(hintTimer);
    help.textContent=s || baseHint();
    if (s) hintTimer=setTimeout(()=>{help.textContent=baseHint();},2400);
  }
  function update() {
    const {level,score,groups,target,undos,waves}=round;
    get('level').textContent=text('Level '+(level+1)+'/2','第 '+(level+1)+' / 2 关');
    get('progress').textContent=text(groups+'/'+target+' sets', '已消 '+groups+'/'+target+' 组');
    get('score').textContent=score;
    if (score>best) {best=score;saved.set('pondBest',best);}
    get('best').textContent=best;
    undo.querySelector('b').textContent=undos;
    wave.querySelector('b').textContent=waves;
    undo.disabled=!undos || !history.length || phase!=='play';
    wave.disabled=!waves || phase!=='play' || new Set(round.held).size===5;
    restart.disabled=phase!=='play';
    water.inert=phase!=='play';
    boat.classList.toggle('tight',round.held.length>=5);
    boat.setAttribute('aria-label',text('Boat','小船')+' '+round.held.length+'/'+capacity+' '+round.held.map(name).join(', '));
    hint();
  }
  function drawBoat(items=round.held, incoming=null) {
    boat.replaceChildren();
    for (let i=0;i<capacity;i++) {
      const slot=document.createElement('span');
      if (i<items.length) {
        slot.append(image(items[i],'pond-cargo'));
        if (incoming && incoming.at===i) slot.classList.add('pond-arrive');
        if (incoming?.reward && incoming.k===items[i]) slot.classList.add('pond-match');
      }
      boat.append(slot);
    }
  }
  function drawPile(stack,i,enter) {
    const pile=round.piles[i], pos=round.positions[i];
    stack.replaceChildren();
    if (!pile.length) return;
    stack.style.left=pos.x+'%';
    stack.style.top=pos.y+'%';
    stack.style.setProperty('--turn',pos.turn+'deg');
    stack.style.setProperty('--offset',pos.side*32+'%');
    stack.style.setProperty('--delay',-pos.phase+'ms');
    if (pile.length>1) {
      const under=image(pile[1],'pond-under');
      stack.append(under);
    }
    const button=document.createElement('button');
    button.type='button';
    button.className='pond-piece';
    button.dataset.pile=i;
    button.dataset.toy=toys[pile[0]][0];
    button.tabIndex=i===focusIndex ? 0 : -1;
    const below=pile.length>1 ? text(', next is '+name(pile[1])+', '+(pile.length-1)+' below',
      '，下一件是'+name(pile[1])+'，下方还有 '+(pile.length-1)+' 件') : '';
    button.setAttribute('aria-label',name(pile[0])+below);
    button.append(image(pile[0],'pond-float'));
    stack.append(button);
    if (enter) motion(button,[{transform:'scale(.48)',opacity:.3},{transform:'scale(1.1)',offset:.72},{transform:'none',opacity:1}],{duration:270,easing:'ease-out'});
  }
  function drawPond(swirl=false) {
    water.classList.toggle('deep',!!round.level);
    field.replaceChildren();
    focusIndex=round.piles.findIndex(p=>p.length);
    round.piles.forEach((pile,i)=>{
      const stack=document.createElement('div');
      stack.className='pond-stack';
      field.append(stack);
      drawPile(stack,i,false);
      if (swirl && pile.length) {
        const pos=round.positions[i];
        motion(stack,[
          {transform:'translate(-50%,-50%)',opacity:.85},
          {transform:'translate(-50%,-50%) translate('+(50-pos.y)*3+'%,'+(pos.x-50)*2+'%) rotate(30deg) scale(.82)',offset:.42},
          {transform:'translate(-50%,-50%)'}
        ],{duration:470+rand(125),easing:'ease-in-out'});
      }
    });
  }
  function ripple(x,y) {
    if (reduce.matches) return;
    const ring=document.createElement('i');
    ring.className='pond-ring';
    ring.style.left=x+'px';
    ring.style.top=y+'px';
    get('splash').append(ring);
    ring.addEventListener('animationend',()=>ring.remove(),{once:true});
  }
  function flight(k,rect,at) {
    if (reduce.matches || !panel.animate) return;
    const body=panel.getBoundingClientRect(), end=boat.children[at].getBoundingClientRect();
    const f=image(k,'pond-flight');
    f.style.left=(rect.left+rect.width/2-body.left+panel.scrollLeft)+'px';
    f.style.top=(rect.top+rect.height/2-body.top+panel.scrollTop)+'px';
    f.style.width=rect.width+'px';
    panel.append(f);
    const x=end.left+end.width/2-rect.left-rect.width/2;
    const y=end.top+end.height/2-rect.top-rect.height/2;
    const form=(a,b,r,s)=>'translate(-50%,-50%) translate('+a+'px,'+b+'px) rotate('+r+'deg) scale('+s+')';
    motion(f,[{transform:form(0,0,0,1)},{transform:form(.35*x,.17*y-16,-10,1.09),offset:.34},
      {transform:form(x,y,0,end.width*.87/rect.width)}],{duration:222,easing:'ease-in-out'}).finished.then(()=>f.remove(),()=>f.remove());
  }
  function cheer(action) {
    get('splash').querySelector('.pond-cheer')?.remove();
    const msg=action.k===0 && round.level ? text(' +1 stir',' 翻浪 +1') : action.reward===150 ? text(' · Clean set',' · 连选') : '';
    const el=document.createElement('strong');
    el.className='pond-cheer';
    el.textContent='+'+action.reward+msg;
    get('splash').append(el);
    setTimeout(()=>el.remove(),880);
  }
  function clearAnimations() {
    water.classList.remove('key-peek');
    clearTimeout(timer);
    clearTimeout(hintTimer);
    panel.querySelectorAll('.pond-flight').forEach(e=>e.remove());
    get('splash').replaceChildren();
    field.getAnimations?.({subtree:true}).filter(a=>!a.animationName).forEach(a=>a.cancel());
  }
  function focusPile(i,focus) {
    const buttons=[...field.querySelectorAll('button')];
    if (!buttons.length) return;
    const target=buttons.find(b=>+b.dataset.pile===i) || buttons.find(b=>+b.dataset.pile>i) || buttons[0];
    focusIndex=+target.dataset.pile;
    buttons.forEach(b=>b.tabIndex=b===target?0:-1);
    if (focus) target.focus({preventScroll:true});
  }
  function remember() {
    history.push({...round,held:round.held.slice(),piles:round.piles.map(p=>p.slice())});
    if (history.length>2) history.shift();
  }
  function pick(btn,keyboard) {
    if (phase!=='play') return;
    const i=+btn.dataset.pile;
    if (!round.piles[i]?.length || !field.contains(btn)) return;
    clearTimeout(timer);
    const rect=btn.getBoundingClientRect(), pondBox=water.getBoundingClientRect();
    remember();
    const action=take(round,i);
    phase=action.full ? 'full' : action.clear ? 'clear' : 'play';
    drawPile(field.children[i],i,true);
    focusPile(i,keyboard && phase==='play');
    ripple(rect.left+rect.width/2-pondBox.left,rect.top+rect.height/2-pondBox.top);
    drawBoat(action.snapshot,action);
    flight(action.k,rect,action.at);
    update();
    pop(!!action.reward);
    if (action.reward) {
      cheer(action);
      announce(name(action.k)+text(' matched. Score ',' 已消除，得分 ')+round.score);
    } else announce(boat.getAttribute('aria-label'));
    if (action.reward || phase!=='play') {
      timer=setTimeout(()=>{
        drawBoat();
        if (phase!=='play' && panel.open) showResult();
      },reduce.matches?0:action.reward?475:245);
    }
  }
  function redraw() {
    clearAnimations();
    overlay.hidden=true;
    drawPond();
    drawBoat();
    update();
    if (phase!=='play') showResult();
  }
  function start(level=0,base=0) {
    round=newLevel(level,base);
    history=[];
    phase='play';
    redraw();
    announce(get('level').textContent+'. '+help.textContent);
  }
  function stepBack() {
    if (!history.length || !round.undos) return;
    const remaining=round.undos-1;
    round=history.pop();
    round.undos=remaining;
    phase='play';
    redraw();
    announce(text('Last move undone.', '已撤回上一步。'));
    focusPile(focusIndex,true);
  }
  function showResult() {
    const confirmed=phase==='confirm', full=phase==='full', rescue=full && round.undos && history.length;
    const won=phase==='clear', final=won && round.level===1;
    overlay.hidden=false;
    get('mascot').src=picture(full ? 1 : 0);
    get('outcome').textContent=confirmed ? text('Restart this level?', '重玩本关？') :
      full ? text('The boat is full', '小船装满了') :
      final ? text('Pond cleared!', '鹅塘清空啦！') : text('Ready for deeper water?', '第一关过啦！');
    const resultText=text(round.groups+' sets · '+round.score+' points','消除 '+round.groups+' 组 · 得分 '+round.score);
    get('recap').textContent=confirmed ? text('You’ll lose this level’s progress.', '本关的分数和进度会清零。') :
      won && !final ? text(deepSets*3+' pieces in the deep pond. Drag the water to peek underneath.', '深水区有 '+deepSets*3+' 件小物。划开水面，看看下面藏着什么。') :
      final ? text((round.groups+shallowKinds.length)+' sets in total · '+round.score+' points',
        '两关共消除 '+(round.groups+shallowKinds.length)+' 组 · 得分 '+round.score) : resultText;
    next.textContent=confirmed ? text('Keep playing','继续游戏') : rescue ? text('Undo last pick','撤回一步') :
      full ? text('Retry level','重试本关') : final ? text('Play again','再来一局') : text('Start level 2','挑战第二关');
    again.hidden=!(confirmed || full);
    again.textContent=confirmed || rescue ? text('Restart level','重玩本关') : text('Back to level 1','从第一关开始');
    if (full && !round.level && !rescue) again.hidden=true;
    announce(get('outcome').textContent+' '+get('recap').textContent);
    next.focus({preventScroll:true});
  }
  next.addEventListener('click',()=>{
    if (phase==='confirm') {phase='play';redraw();}
    else if (phase==='full') {
      if (round.undos && history.length) stepBack();
      else start(round.level,round.base);
    } else if (phase==='clear') {
      if (round.level===0) start(1,round.score); else start();
    }
    focusPile(focusIndex,true);
  });
  again.addEventListener('click',()=>{
    if (phase==='full' && !round.undos) start();
    else start(round.level,round.base);
    focusPile(focusIndex,true);
  });
  undo.addEventListener('click',stepBack);
  restart.addEventListener('click',()=>{
    if (phase!=='play') return;
    if (!round.held.length && !round.groups) {start(round.level,round.base);return;}
    phase='confirm';
    clearAnimations();
    drawBoat();
    update();
    showResult();
  });
  wave.addEventListener('click',()=>{
    if (wave.disabled) return;
    clearAnimations();
    remember();
    stir(round);
    drawBoat();
    drawPond(true);
    update();
    hint(text('The current brought fresh pieces to the surface.', '水面已翻动，看看能凑齐哪一组。'));
    announce(help.textContent);
    pop();
  });

  // Drag the surface aside without picking up a toy. Pointer capture makes a
  // swipe that ends outside the pond behave just like one that ends inside.
  water.addEventListener('pointerdown',e=>{
    if (phase!=='play' || !e.isPrimary || e.button!==0) return;
    handledAt=-Infinity;
    const target=e.target.closest('button') || water;
    const {clientX:x,clientY:y}=e;
    touch={id:e.pointerId,x,y,lastX:x,lastY:y,dragging:false};
    target.setPointerCapture(e.pointerId);
  });
  water.addEventListener('pointermove',e=>{
    if (!touch || e.pointerId!==touch.id) return;
    const dx=e.clientX-touch.x,dy=e.clientY-touch.y;
    const distance=Math.hypot(dx,dy);
    if (!touch.dragging && distance<8) return;
    touch.dragging=true;
    const rect=water.getBoundingClientRect();
    const factor=Math.min(1,rect.width*.083/Math.max(distance,1));
    water.classList.add('peeking');
    water.style.setProperty('--dx',dx*factor+'px');
    water.style.setProperty('--dy',dy*factor+'px');
    if (Math.hypot(e.clientX-touch.lastX,e.clientY-touch.lastY)>38) {
      ripple(e.clientX-rect.left,e.clientY-rect.top);
      touch.lastX=e.clientX;
      touch.lastY=e.clientY;
    }
  });
  function endTouch(e) {
    if (!touch || (e && e.pointerId!==touch.id)) return;
    const dragged=touch.dragging || (e && Math.hypot(e.clientX-touch.x,e.clientY-touch.y)>=8);
    touch=null;
    water.classList.remove('peeking');
    water.style.removeProperty('--dx');
    water.style.removeProperty('--dy');
    if (dragged) {handledAt=performance.now();return;}
    if (e?.type!=='pointerup') return;
    const button=e.target.closest('.pond-piece');
    if (!button) {
      const rect=water.getBoundingClientRect();
      ripple(e.clientX-rect.left,e.clientY-rect.top);
    } else if (e.pointerType==='touch' || e.pointerType==='pen') {
      // Mobile browsers can suppress click right after a swipe. Handle the tap
      // here and ignore any compatibility click before the next pointerdown.
      handledAt=performance.now();
      pick(button,false);
    }
  }
  for (const type of ['pointerup','pointercancel','lostpointercapture']) water.addEventListener(type,endTouch);
  field.addEventListener('click',e=>{
    if (e.detail && performance.now()-handledAt<350) return;
    const button=e.target.closest('.pond-piece');
    if (button) pick(button,e.detail===0);
  });
  field.addEventListener('keydown',e=>{
    if (e.key==='Shift' && round.level && phase==='play') water.classList.add('key-peek');
    const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    const button=e.target.closest('.pond-piece');
    if (!button || !Object.hasOwn(directions,e.key) || phase!=='play') return;
    e.preventDefault();
    const pos=round.positions[+button.dataset.pile], [vx,vy]=directions[e.key];
    let distance=Infinity, dest=+button.dataset.pile;
    round.positions.forEach((to,i)=>{
      if (!round.piles[i].length) return;
      const x=to.x-pos.x, y=(to.y-pos.y)*.8;
      const along=x*vx+y*vy, across=Math.abs(y*vx-x*vy);
      if (along<=3 || across>along*1.5) return;
      const d=along+across*1.55;
      if (d<distance) {distance=d;dest=i;}
    });
    focusPile(dest,true);
  });
  const hidePeek=()=>water.classList.remove('key-peek');
  field.addEventListener('keyup',e=>{if (e.key==='Shift') hidePeek();});
  field.addEventListener('focusout',hidePeek);
  panel.addEventListener('cancel',e=>{
    if (phase==='confirm') {
      e.preventDefault();
      next.click();
    }
  });
  panel.addEventListener('close',()=>{
    endTouch();
    clearAnimations();
    if (phase==='confirm') phase='play';
  });
  window.site.openPond=async()=>{
    if (!loaded) {await loadArt();loaded=true;}
    if (!panel.open) return;
    get('boot').hidden=true;
    get('body').hidden=false;
    sound.hidden=!(window.AudioContext || window.webkitAudioContext);
    labelSound();
    wave.title=text('Rearrange the remaining pieces','重新排列剩下的小物');
    undo.title=text('Undo the previous pick or stir','撤回上一次点选或翻浪');
    water.setAttribute('aria-label',text('Pond. Arrow keys move, Enter selects, Shift reveals the next layer.',
      '鹅塘，方向键移动，回车选择，按住 Shift 查看下一层。'));
    if (!round) start();
    else redraw();
  };
})();
