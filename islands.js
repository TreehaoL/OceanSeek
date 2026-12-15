(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const stage = $('stage'), surface = $('surface'), pins = $('markers');
  const data = (window.OSIslandData || []).map(entry => {
    const item = OSGeo.islands.find(p => p.name === entry.name)
      || OSDetail.find(entry.name).find(p => p.name === entry.name);
    return {...item, ...entry};
  }).filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lon));
  if (!data.length) return;

  const layer = document.createElement('div');
  layer.id = 'island-layer';
  layer.innerHTML = '<div id="island-keys"></div><span id="island-ring" hidden></span>'+
    '<section id="island-card" role="dialog" aria-labelledby="island-title" aria-describedby="island-country island-issue" hidden>'+
    '<button type="button" id="island-close" aria-label="关闭岛屿介绍">×</button>'+
    '<div id="island-country"></div><div class="island-name"><h2 id="island-title"></h2><span lang="en"></span></div>'+
    '<p id="island-issue"></p><div class="island-links"><a target="_blank" rel="noopener noreferrer"></a>'+
    '<button type="button" id="island-visit">放大查看</button></div></section>';
  pins.after(layer);
  const card = $('island-card'), ring = $('island-ring'), dismiss = $('island-close');
  const source = card.querySelector('a'), visit = $('island-visit'), keys = $('island-keys');
  const proxy = new Map();
  const clamp = (v,a,b) => Math.max(a,Math.min(v,b));
  const distance = (p,q) => Math.hypot(p.x-q.x,p.y-q.y);
  const inBox = (p,b,pad=0) => b && p.x>=b.x-pad && p.x<=b.x+b.w+pad && p.y>=b.y-pad && p.y<=b.y+b.h+pad;
  let view, state = {}, targets = [], active, pinned = false, timer, lastMode, restoring = false;

  // Match the actual coast hit, not the centre of the player's circle.
  function coast(p) {
    if (!p || p.land) return;
    if (p.name) return data.find(i => i.name === p.name);
    const d = Math.PI / 180;
    let winner, best = Infinity;
    for (const i of data) {
      const a = Math.sin((i.lat-p.lat)*d/2)**2 +
        Math.cos(p.lat*d)*Math.cos(i.lat*d)*Math.sin((i.lon-p.lon)*d/2)**2;
      const km = 12742*Math.asin(Math.sqrt(a));
      if (km <= (i.radius ?? 12) && km < best) { best = km; winner = i; }
    }
    return winner;
  }
  function close(restore=false) {
    clearTimeout(timer);
    const trigger = active?.button;
    trigger?.setAttribute('aria-expanded','false');
    active = null;
    pinned = false;
    card.hidden = ring.hidden = true;
    if (restore) {
      restoring = true;
      (trigger?.isConnected ? trigger : surface).focus({preventScroll:true});
      restoring = false;
    }
  }
  function leave() {
    if (!pinned && active && !card.contains(document.activeElement)) {
      clearTimeout(timer);
      timer = setTimeout(close,200);
    }
  }
  function place() {
    const {p,box} = active;
    const {w,small,top,bottom} = view;
    ring.style.left = p.x+'px';
    ring.style.top = p.y+'px';
    const left = small ? 8 : Math.ceil(.365*w), right = w-8;
    card.style.maxHeight = Math.max(124,bottom-top-12)+'px';
    const cw = card.offsetWidth, ch = card.offsetHeight;
    const x = box ? box.x+box.w/2 : p.x, y = box ? box.y+box.h/2 : p.y;
    const gap = box ? 10 : 24;
    const below = Math.max(y+(box?.h || 0)/2+gap,p.y+20);
    const above = Math.min(y-(box?.h || 0)/2-gap,p.y-20)-ch;
    const candidates = [
      [x-cw/2,below], [x-cw/2,above],
      [Math.max(x+(box?.w || 0)/2+gap,p.x+20), y-ch/2],
      [Math.min(x-(box?.w || 0)/2-gap,p.x-20)-cw, y-ch/2],
      [x-cw+14,below], [x-14,below], [x-cw+14,above], [x-14,above]
    ];
    // Leave the trigger, neighbouring island names and map tools reachable.
    const controls = [$('zoom'),$('maptools'),...pins.children].filter(e=>!e.hidden).map(e => ({
      x:e.offsetLeft,y:e.offsetTop,w:e.offsetWidth,h:e.offsetHeight
    }));
    let best = Infinity, pos;
    for (const [u,v] of candidates) {
      const b = {x:clamp(u,left,right-cw),y:clamp(v,top+6,bottom-6-ch),w:cw,h:ch};
      let cost = Math.hypot(b.x-u,b.y-v);
      if (inBox(p,b,10)) cost += 900;
      if (inBox({x:view.cx,y:view.cy},b,14)) cost += 70;
      for (const obstacle of [...controls,box]) {
        if (!obstacle) continue;
        const width = Math.min(b.x+cw,obstacle.x+obstacle.w)-Math.max(b.x,obstacle.x);
        const height = Math.min(b.y+ch,obstacle.y+obstacle.h)-Math.max(b.y,obstacle.y);
        if (width>0 && height>0) cost += obstacle===box ? 1500 : Math.min(160,width*height*.06);
      }
      if (cost<best) { best=cost; pos=b; }
    }
    card.style.left = Math.round(pos.x)+'px';
    card.style.top = Math.round(pos.y)+'px';
  }
  function show(t,lock=false,keyboard=false) {
    clearTimeout(timer);
    if (active?.item !== t.item) {
      close();
      const i = t.item;
      $('island-title').textContent = i.name;
      $('island-country').textContent = i.country;
      $('island-issue').textContent = i.issue;
      card.querySelector('[lang=en]').textContent = i.en || '';
      source.hidden = !/^https?:\/\//i.test(i.url);
      if (!source.hidden) {
        source.href = i.url;
        source.textContent = (i.source || '资料来源')+' ↗';
      }
      visit.hidden = !t.visit;
      card.hidden = ring.hidden = false;
      card.scrollTop = 0;
      active = t;
      t.button?.setAttribute('aria-expanded','true');
      place();
    }
    pinned ||= lock;
    if (keyboard) dismiss.focus({preventScroll:true});
  }
  function draw(a, labels=[]) {
    view = a;
    const scene = stage.dataset.scene;
    const solving = stage.hasAttribute('data-replay');
    const lastStep = scene==='1' && solving && !stage.hasAttribute('data-film') &&
      OSSolver.index===OSSolver.length-1 && !OSSolver.playing;
    const enabled = scene!=='2' && (!solving || lastStep);
    const location = state.detail?.location || state.shore;
    const near = coast(location);
    const mode = [scene,solving,lastStep,!!state.detail,near?.name].join(':');
    if (mode !== lastMode) close();
    lastMode = mode;
    const buttons = [...pins.children].filter(el => !el.hidden);
    for (const el of buttons) {
      if (el.getAttribute('aria-controls')!==card.id) continue;
      for (const attr of ['aria-controls','aria-expanded','aria-haspopup']) el.removeAttribute(attr);
    }
    targets = [];
    if (enabled) for (const item of data) {
      if ((state.detail && near!==item) || (scene==='1' && !state.detail && !OSGeo.islands.some(i=>i.name===item.name))) continue;
      const shore = item===near;
      const p = a.project(shore ? location : item);
      if (!a.visiblePoint(p) || (!a.small && p.x<a.w*.355)) continue;
      let button = buttons.find(el => el.textContent===item.name || (shore && el.textContent==='最近陆地'));
      let box = labels.find(b=>b.name===item.name);
      const open = button?.onclick;
      if (button) {
        box = {x:button.offsetLeft,y:button.offsetTop,w:button.offsetWidth,h:button.offsetHeight};
        button.disabled = false;
      } else {
        if (p.z<.12 || (!box && !$('labels').checked)) continue;
        if (!proxy.has(item)) {
          const key = document.createElement('button');
          key.type = 'button';
          key.setAttribute('aria-label','了解'+item.name+'的海洋环境');
          keys.append(key);
          proxy.set(item,key);
        }
        button = proxy.get(item);
        button.style.left = p.x+'px';
        button.style.top = p.y+'px';
      }
      button.setAttribute('aria-controls',card.id);
      button.setAttribute('aria-haspopup','dialog');
      button.setAttribute('aria-expanded',String(active?.item===item));
      targets.push({item,p,box,button,visit:open});
    }
    for (const [item,button] of proxy) {
      if (!targets.some(t=>t.button===button)) { button.remove(); proxy.delete(item); }
    }
    if (!active) return;
    const next = targets.find(t=>t.item===active.item);
    if (!next || distance(active.p,next.p)>1 || active.button!==next.button) close();
    else { active = next; place(); }
  }

  function targetAt(pt,touch=false) {
    const draft = SeaMap.draft?.();
    if (draft && distance(view.project(draft),pt)<(view.small?26:19)) return;
    let match, nearest = touch ? 17 : 18;
    for (const t of targets) {
      if (inBox(pt,t.box,touch?2:4)) return t;
      // An unlabelled speck should never consume a normal tap on the ocean.
      if (touch && !t.box) continue;
      const d = distance(t.p,pt);
      if (d<nearest) { nearest=d; match=t; }
    }
    return match;
  }
  function tap(pt,type,hit) {
    const t = hit ? targets.find(t=>distance(hit.p,t.p)<1) : targetAt(pt,true);
    if (!t || (hit && type==='mouse')) return false;
    show(t,true);
    return true;
  }
  const triggerFor = el => targets.find(t=>t.button===el);
  stage.addEventListener('pointermove',e=>{
    if (pinned || e.buttons || e.pointerType==='touch' || !targets.length) return;
    if (card.contains(e.target)) { clearTimeout(timer); return; }
    const t = e.target===surface ? targetAt({x:e.offsetX,y:e.offsetY}) : triggerFor(e.target);
    if (t) show(t);
    else leave();
  });
  stage.addEventListener('pointerleave',leave);
  document.addEventListener('pointerdown',e=>{
    if (!card.contains(e.target)) close();
  },true);
  stage.addEventListener('wheel',e=>{if(!card.contains(e.target)) close();},{passive:true});
  stage.addEventListener('focusin',e=>{
    if (restoring || card.contains(e.target)) return;
    const t = triggerFor(e.target);
    if (t && e.target.matches(':focus-visible')) show(t);
    else if (active) close();
  });
  document.addEventListener('keydown',e=>{
    if (e.key==='Escape' && active) close(card.contains(document.activeElement));
  });
  stage.addEventListener('click',e=>{
    const t = triggerFor(e.target);
    if (!t) return;
    // Preserve the existing mouse shortcut to zoom; touch opens the same
    // preview as hover and exposes the original zoom action inside it.
    if (t.visit && e.pointerType==='mouse' && !view.small) return;
    e.preventDefault();
    e.stopPropagation();
    show(t,true,e.detail===0);
  },true);
  dismiss.onclick = () => close(true);
  visit.onclick = () => {
    const open = active?.visit;
    close();
    open?.();
  };
  window.OSIslands = {context:next=>{state=next;},draw,tap};
})();
