/* Native timeline controller. Source provenance: ../../evidence and ../../scripts/build.py. */
(async function () {
  const allowed = ['tnt', 'tnt_MX2004', 'desktop'];
  const requested = new URLSearchParams(location.search).get('version');
  const introVersion = requested === 'tnt_MX2004' ? 'tnt_MX2004' : 'tnt';
  let version = allowed.includes(requested) ? requested : 'tnt';
  const $ = id => document.getElementById(id);
  let desktop = version === 'desktop';
  document.body.classList.toggle('desktop', desktop);
  document.querySelector(`[data-version="${version}"]`).setAttribute('aria-current', 'page');
  const state = {frame:0, playing:false, sound:false, ready:false, scene:version, ballGeneration:0, ball:null};
  window.toonwriter = state;
  let meta, audioContext, buffers = new Map(), voices = [], last = 0, clock = 0;
  let handles = [], offsets = new Map(), dragging = null, velocity = {x:0,y:0};
  let pencilIndex = 0, ballKey = 'sprite16';
  const basePlace = window.place;
  let desktopEvents, physicsTimer, sceneScript;
  function stopSound(){voices.forEach(v=>{try{v.stop();}catch{}});voices=[];}
  function cue(from,to){
    if(!state.sound || !audioContext) return;
    for(const sound of meta.sounds){
      if(sound.frame < from || sound.frame > to) continue;
      const buffer=buffers.get(sound.file); if(!buffer) continue;
      const node=audioContext.createBufferSource();node.buffer=buffer;
      node.connect(audioContext.destination);node.loop=sound.loops>1;
      node.start(); if(node.loop)node.stop(audioContext.currentTime+buffer.duration*sound.loops);
      voices.push(node);
    }
  }
  function ui(){
    $('play').textContent=state.playing?'Pause':state.frame===meta.frames-1?'Replay':'Play';
    $('seek').value=state.frame;
    $('time').textContent=`${(state.frame/meta.fps).toFixed(1)} / ${((meta.frames-1)/meta.fps).toFixed(1)}s`;
  }
  function draw(){
    ctx.setTransform(1,0,0,1,0,0);
    ctx.fillStyle=desktop?'#9d7749':'#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
    handles=[];pencilIndex=0;
    if(desktop) sprite70(ctx,ctrans,Math.min(state.frame,64),0,state.frame);
    else main(ctx,ctrans,0,0,state.frame);
    const ball=handles.find(h=>h.key===ballKey);
    state.ball=ball?{x:(ball.x+ball.right)/2,y:(ball.y+ball.bottom)/2}:null;
    ui();
  }
  function pause(){state.playing=false;stopSound();ui();}
  function replay(){if(state.ready)void loadScene(introVersion,{autoplay:true});}
  function spawnBall(){
    if(!state.ready||!desktop)return;
    if(dragging?.key===ballKey)dragging=null;
    offsets.delete(ballKey);velocity={x:0,y:0};state.ballGeneration++;
    state.frame=Math.max(state.frame,73);draw();
  }
  $('new-ball').onclick=spawnBall;
  $('play').onclick=()=>{if(state.playing)pause();else if(state.frame===meta.frames-1)replay();else{state.playing=true;last=performance.now();cue(state.frame,state.frame);ui();}};
  $('replay').onclick=replay;
  $('seek').oninput=()=>{const target=Number($('seek').value);pause();state.frame=target;clock=0;offsets.clear();velocity={x:0,y:0};draw();};
  $('sound').onclick=async()=>{
    try{
      if(!audioContext)audioContext=new AudioContext();
      await audioContext.resume();
      state.sound=!state.sound;$('sound').textContent=state.sound?'Sound on':'Sound off';
      $('sound').setAttribute('aria-pressed',String(state.sound));
      if(!state.sound){stopSound();return;}
      $('sound').disabled=true;
      await Promise.all(meta.sounds.map(async s=>{if(!buffers.has(s.file)){const r=await fetch(s.file);if(!r.ok)throw Error('Audio unavailable');buffers.set(s.file,await audioContext.decodeAudioData(await r.arrayBuffer()));}}));
      $('sound').disabled=false;
      if(state.playing) cue(state.frame,state.frame);
    }catch(e){state.sound=false;$('sound').textContent='Sound unavailable';$('sound').setAttribute('aria-pressed','false');console.error(e);}
  };
  $('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.querySelector('.viewer').requestFullscreen();}catch{}};
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&state.ready)pause();});
  async function loadScene(name, {frame=0, autoplay=false}={}) {
    state.ready=false;state.playing=false;stopSound();
    clearInterval(physicsTimer);desktopEvents?.abort();window.place=basePlace;
    dragging=null;offsets.clear();velocity={x:0,y:0};clock=0;handles=[];
    $('objects').replaceChildren();sceneScript?.remove();
    version=name;desktop=name==='desktop';state.scene=name;state.frame=frame;state.ball=null;
    document.body.classList.toggle('desktop',desktop);
    document.querySelectorAll('[data-version]').forEach(a=>{a.removeAttribute('aria-current');if(a.dataset.version===name)a.setAttribute('aria-current','page');});
    $('desktop-note').hidden=!desktop;$('sound').hidden=desktop;$('new-ball').hidden=!desktop;
    $('loading').hidden=false;$('loading').textContent='Unpacking the desk…';
    for(const id of ['play','replay','seek','sound','new-ball'])$(id).disabled=true;
    try{
    const response=await fetch(`${version}/meta.json`);if(!response.ok)throw Error('Scene metadata unavailable');meta=await response.json();
    const fresh=$('myCanvas').cloneNode(false);fresh.width=meta.width;fresh.height=meta.height;$('myCanvas').replaceWith(fresh);
    await new Promise((resolve,reject)=>{const s=document.createElement('script');sceneScript=s;s.src=`${version}/scene.js`;s.onload=resolve;s.onerror=reject;document.head.appendChild(s);});
    // Embedded images must decode before color transforms read their pixels.
    const images=Object.keys(window).filter(k=>/^imageObj\d+$/.test(k)).map(k=>window[k]);
    await Promise.all(images.map(img=>img.decode()));
    if(desktop){
      $('desktop-note').hidden=false;
      $('description').textContent='Make yourself at home. Drag the desk objects or drop a new ball.';
      $('sound').hidden=true;
      installDesktop();
    }else{
      $('description').textContent='Follow the fuse. The interactive desktop opens after the explosion.';
    }
    $('format').textContent=`${meta.width} × ${meta.height} · ${meta.fps} FPS`;
    $('seek').max=meta.frames-1;
    for(const id of ['play','replay','seek','sound','new-ball'])$(id).disabled=false;
    state.ready=true;state.playing=autoplay;$('loading').hidden=true;draw();last=performance.now();if(autoplay)cue(frame,frame);
    }catch(e){state.ready=false;$('loading').textContent='This scene could not load. Please reload to try again.';console.error(e);}
  }
  await loadScene(version,{frame:desktop?138:0,autoplay:!desktop});requestAnimationFrame(tick);
  function tick(now){
    const elapsed=Math.min(now-last,100);last=now;
    if(state.playing){
      clock+=elapsed;const steps=Math.floor(clock/(1000/meta.fps));
      if(steps){clock-=steps*1000/meta.fps;const before=state.frame;state.frame=Math.min(meta.frames-1,state.frame+steps);cue(before+1,state.frame);draw();if(state.frame===meta.frames-1){if(desktop)pause();else void loadScene('desktop',{frame:138});}}
    }
    requestAnimationFrame(tick);
  }
  function installDesktop(){
    desktopEvents=new AbortController();
    const eventOptions={signal:desktopEvents.signal};
    const original=window.place;
    const bounds={sprite19:[-6940,-7620,6940,7620],sprite23:[-1860,-2560,1860,2560],sprite26:[-1570,-1000,1570,1000],sprite16:[-198,-198,198,198],sprite69:[-1917,-110,1919,110]};
    cacheDesktopSymbols(bounds);
    window.place=function(obj,c,context,matrix,color,blend,frame,ratio,time){
      if(obj==='sprite65')frame=Math.min(state.frame,73);
      let key=obj==='sprite69'?`pencil${pencilIndex++}`:obj;
      if(obj==='sprite66') key='sprite23';
      if(bounds[obj]||obj==='sprite66'){
        const offset=offsets.get(key)||{x:0,y:0};matrix=matrix.slice();matrix[4]+=offset.x;matrix[5]+=offset.y;
        if(bounds[obj]&&state.frame>=64){
          const [x0,y0,x1,y1]=bounds[obj];
          const points=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]].map(([x,y])=>({x:matrix[0]*x+matrix[2]*y+matrix[4],y:matrix[1]*x+matrix[3]*y+matrix[5]}));
          handles.push({key,matrix,points,x:Math.min(...points.map(p=>p.x)),y:Math.min(...points.map(p=>p.y)),right:Math.max(...points.map(p=>p.x)),bottom:Math.max(...points.map(p=>p.y))});
        }
      }
      return original(obj,c,context,matrix,color,blend,frame,ratio,time);
    };
    const point=e=>{const r=canvas.getBoundingClientRect();return{x:(e.clientX-r.left)*canvas.width/r.width,y:(e.clientY-r.top)*canvas.height/r.height};};
    canvas.addEventListener('pointerdown',e=>{const p=point(e);const hit=[...handles].reverse().find(h=>p.x>=h.x&&p.x<=h.right&&p.y>=h.y&&p.y<=h.bottom);if(!hit)return;pause();dragging={key:hit.key,p};canvas.setPointerCapture(e.pointerId);canvas.style.cursor='grabbing';e.preventDefault();},eventOptions);
    canvas.addEventListener('pointermove',e=>{if(!dragging)return;const p=point(e),o=offsets.get(dragging.key)||{x:0,y:0};const dx=p.x-dragging.p.x,dy=p.y-dragging.p.y;if(dragging.key===ballKey)velocity={x:dx,y:dy};o.x+=dx;o.y+=dy;offsets.set(dragging.key,o);dragging.p=p;draw();},eventOptions);
    const release=()=>{dragging=null;canvas.style.cursor='grab';};
    canvas.addEventListener('pointerup',release,eventOptions);canvas.addEventListener('pointercancel',release,eventOptions);
    const names={sprite19:'Script paper',sprite23:'To-do note',sprite26:'Name note',sprite16:'Ball',pencil0:'Pencil 1',pencil1:'Pencil 2',pencil2:'Pencil 3',pencil3:'Pencil 4',pencil4:'Pencil 5'};
    for(const [key,name] of Object.entries(names)){
      const b=document.createElement('button');b.textContent=name;b.title='Use arrow keys to move';
      b.onclick=()=>{pause();state.frame=meta.frames-1;draw();b.focus();};
      b.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();pause();state.frame=meta.frames-1;const o=offsets.get(key)||{x:0,y:0};const n=e.shiftKey?20:5;o.x+=e.key==='ArrowRight'?n:e.key==='ArrowLeft'?-n:0;o.y+=e.key==='ArrowDown'?n:e.key==='ArrowUp'?-n:0;offsets.set(key,o);draw();};
      $('objects').appendChild(b);
    }
    // Same gravity and restitution as frame_65/DoAction.as; fixed 30 Hz physics.
    physicsTimer=setInterval(()=>{
      if(document.hidden||state.frame<64||dragging?.key===ballKey)return;
      const ball=handles.find(h=>h.key===ballKey);if(!ball)return;
      const o=offsets.get(ballKey)||{x:0,y:0};velocity.y+=0.9;
      o.x+=velocity.x;o.y+=velocity.y;
      if(ball.right+velocity.x<0||ball.x+velocity.x>meta.width||ball.y+velocity.y>meta.height||ball.bottom+velocity.y<0){spawnBall();return;}
      for(const line of handles.filter(h=>h.key.startsWith('pencil'))){
        const [a,b]=line.points;const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy),nx=-dy/len,ny=dx/len;
        const x=(ball.x+ball.right)/2+velocity.x,y=(ball.y+ball.bottom)/2+velocity.y;
        const along=((x-a.x)*dx+(y-a.y)*dy)/len,dist=(x-a.x)*nx+(y-a.y)*ny,v=velocity.x*nx+velocity.y*ny;
        if(along>0&&along<len&&dist>-12&&dist<v&&v>0){o.x-=nx*(dist+12);o.y-=ny*(dist+12);velocity.x-=1.85*v*nx;velocity.y-=1.85*v*ny;}
      }
      offsets.set(ballKey,o);draw();
    },1000/30);
  }
})();
