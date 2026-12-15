(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const stage = $("stage"), map = $("surface"), pen = map.getContext("2d");
  const world = new OceanGlobe($("globe"));
  const {nemo, islands, samples, query, search} = OSGeo;
  const D = Math.PI/180, PI = Math.PI, TAU = PI*2;
  const {sin, cos, asin, atan2, max, min, abs} = Math;
  const clamp = (x,a,b) => max(a,min(x,b));
  const wrap = x => x - Math.floor((x+180)/360)*360;
  const conv = num => Math.round(num).toLocaleString("en-US");
  const coord = p => abs(p.lat).toFixed(2)+"°"+(p.lat<0?"S":"N")+"  "+abs(p.lon).toFixed(2)+"°"+(p.lon<0?"W":"E");
  const sea="#87ffed", gold="#ffb364", white="#f3fcff";
  const start = {lat:-7,lon:-160,zoom:1}, close = {...nemo,zoom:1.77};
  const menus = Array.from(document.querySelectorAll("[data-goto]"));
  const views = ["intro","nemo","samples"], hashes=["explore","nemo","samples"];
  const stageTitles = ["地球影像 · NASA Blue Marble","全球海岸线 · Natural Earth","海水样本 · Tanhua 等，2020"];
  const captions = ["拖动旋转　/　滚轮缩放　/　点击选点","青色圆周　/　距尼莫点约 2,688 km","橙点　/　采样平均位置　　标注　/　至尼莫点的距离"];
  let w,h,cx,cy,base,small,r,s,c,scene=0,selected=0,best=0,spot,near;
  let view={...start},grid,history,focus,searching=false,pass=0;
  let motion=0,autoplay=false,since=0,next=0,anim=0,expanded=1;
  const samplePicker = document.querySelector(".samples");
  samples.forEach((sample,i)=>{
    const b=document.createElement("button");
    b.textContent="0"+(i+1);
    b.title=sample.ship+" · "+conv(sample.km)+" km";
    b.setAttribute("aria-label","样本 "+(i+1)+"，距离 "+conv(sample.km)+" 公里");
    b.onclick=()=>{stop();choose(i);paint()};
    samplePicker.append(b);
  });
  document.querySelectorAll("dialog a").forEach(link=>{
    link.target="_blank";link.rel="noopener noreferrer";
  });

  function resize(){
    w=stage.clientWidth;h=stage.clientHeight;
    small=w<=800;
    const dpr=min(devicePixelRatio,2);
    for(const item of [map,$("stars")]){
      item.width=w*dpr;item.height=h*dpr;
      item.getContext("2d").setTransform(dpr,0,0,dpr,0,0);
    }
    const stars=$("stars").getContext("2d");
    let seed=579;
    const random=()=> (seed=seed*16807%2147483647)/2147483647;
    for(let i=0;i<w*h/1350;i++){
      stars.globalAlpha=random()**3*.61+.06;
      stars.fillStyle="#cfe4ff";stars.beginPath();
      stars.arc(random()*w,random()*h,random()*.9+.2,0,TAU);stars.fill();
    }
    paint();
  }
  // The overlay and the texture share a north-up orthographic projection.
  function project({lat,lon}){
    const a=lat*D,b=(lon-view.lon)*D;
    return {x:cx+r*cos(a)*sin(b),y:cy-r*(c*sin(a)-s*cos(a)*cos(b)),z:s*sin(a)+c*cos(a)*cos(b)};
  }
  function invert(x,y){
    const a=(x-cx)/r,b=(cy-y)/r,t=1-a*a-b*b;
    if(t<0)return null;
    const z=Math.sqrt(t);
    return {lat:asin(clamp(b*c+z*s,-1,1))/D,lon:wrap(view.lon+atan2(a,z*c-b*s)/D)};
  }
  function ring(p,km){
    const a=p.lat*D,t=km/6371;
    pen.beginPath();
    let last=false,full=true;
    for(let i=0;i<=192;i++){
      const q=i*TAU/192;
      const lat=asin(clamp(sin(a)*cos(t)+cos(a)*sin(t)*cos(q),-1,1));
      const lon=p.lon+atan2(sin(q)*sin(t)*cos(a),cos(t)-sin(a)*sin(lat))/D;
      const pt=project({lat:lat/D,lon});
      if(pt.z<0){last=false;full=false;continue}
      if(last)pen.lineTo(pt.x,pt.y);else pen.moveTo(pt.x,pt.y);
      last=true;
    }
    if(full){pen.fillStyle="#46ffdf14";pen.fill()}
    pen.strokeStyle=sea;pen.lineWidth=small?1.3:1.8;pen.stroke();
  }
  function line(a,b,color,dots=false){
    if(a.z<0||b.z<0)return;
    pen.setLineDash(dots?[4,5]:[]);pen.beginPath();pen.moveTo(a.x,a.y);
    pen.lineTo(b.x,b.y);pen.lineWidth=1.3;pen.strokeStyle=color;pen.stroke();pen.setLineDash([]);
  }
  function dot(p,color,sz=4,halo=false){
    if(p.z<0)return;
    if(halo){
      pen.fillStyle=color+"30";pen.beginPath();pen.arc(p.x,p.y,sz*3.5,0,TAU);pen.fill();
      pen.strokeStyle=color;pen.lineWidth=1;pen.stroke();
    }
    pen.beginPath();pen.arc(p.x,p.y,sz,0,TAU);pen.fillStyle=color;
    pen.fill();pen.lineWidth=1.2;pen.strokeStyle="#032031";pen.stroke();
  }
  function label(p,str,dx,dy,index){
    if(p.z<0||p.x<0||p.x>w||p.y<0||p.y>h)return;
    const btn=index!==undefined;
    const el=document.createElement(btn?"button":"span");
    el.className="pin"+(btn&&index===selected?" selected":"");
    el.textContent=str;
    const pad=small?44:66;
    const x=clamp(p.x+dx,pad,w-pad),y=clamp(p.y+dy,small?122:80,small?cy+base+2:h-60);
    if(btn){
      line(p,{x,y,z:1},gold);
      el.onclick=()=>{stop();choose(index);paint()};
    }
    el.style.left=x+"px";el.style.top=y+"px";$("markers").append(el);
  }
  function paint(){
    if(!w)return;
    cx=w*(small?.5:.655);
    const top=small?110:0;
    const bottom=small?$(views[scene]).offsetTop-16:h;
    cy=small?(top+bottom)/2:h*.512;
    base=small?min(w*.426,(bottom-top)*.46):min(w*.297,h*.398);
    r=base*view.zoom*(small&&scene!==0?.84:1);s=sin(view.lat*D);c=cos(view.lat*D);
    world.draw(view.lat,view.lon,r,cx,cy);
    pen.clearRect(0,0,w,h);$("markers").replaceChildren();
    if(scene===0&&spot){
      const a=project(spot),b=project(near);
      if(!near.land){
        ring(spot,near.km*expanded);line(a,b,white,true);
        dot(b,gold,4);label(b,"最近陆地",0,b.y<a.y?-25:26);
      }
      dot(a,near.land?gold:sea,5,true);
    }else if(searching){
      const bound=[0,500,1000,1500,2000,2300,2500,2600][pass]??2600;
      pen.fillStyle=sea+"a8";
      for(const cell of grid){
        if(cell.km<bound)continue;
        const p=project(cell);if(p.z>0)pen.fillRect(p.x-1.3,p.y-1.3,2.6,2.6);
      }
      if(focus){ring(focus,focus.km);dot(project(focus),gold,5,true)}
    }else if(scene>0){
      const center=project(nemo),m=small?1:clamp(w/1360,1,1.6);
      ring(nemo,nemo.km);
      islands.forEach((island,i)=>{
        const p=project(island);
        if(scene===1)line(center,p,"#b6fff5c4",true);
        dot(p,sea,small?3:5);
        if(scene===1){
          const dx=[-1,1,0][i]*(small?35:49)*m;
          label(p,island.name,dx,(i===2?24:-23)*m);
        }
      });
      dot(center,white,4,true);label(center,"尼莫点",0,-27*m);
      if(scene===2)samples.forEach((rec,i)=>{
        const p=project(rec),dx=[1,1,-1,.14][i]*(small?54:76)*m;
        const dy=[-19,25,15,40][i]*m;
        label(p,conv(rec.km)+" km",dx,dy,i);dot(p,gold,small?3:4,selected===i);
      });
    }
  }
  function choose(i){
    selected=i;
    const item=samples[i];
    Array.from(samplePicker.children).forEach((b,j)=>b.setAttribute("aria-pressed",i===j));
    $("ship").textContent=item.ship+" · "+item.date.slice(-2)+" 日";
    $("conc").textContent=item.conc+" ± "+item.error;
    $("sampleLoc").textContent=coord(item);
    $("water").textContent="距尼莫点 "+conv(item.km)+" km  ·  过滤海水约 "+Math.round(item.liters)+" L";
  }
  function score(p,first=false){
    spot=p;near=query(p.lat,p.lon);
    $("scoreLabel").textContent=near.land?"陆地落点 · 请改选海面":first?"起始落点 · 离岸距离":"本次离岸距离";
    $("score").textContent=near.land?"—":conv(near.km);
    $("location").textContent=coord(p);
    if(!near.land&&!first)best=max(best,near.km);
    $("best").textContent=best?"本轮最佳  "+conv(best)+" km":"拖动旋转，点击海面重新落点";
  }
  function cancelMotion(){
    cancelAnimationFrame(motion);expanded=1;
  }
  function fly(target,millis,expand=false){
    cancelMotion();
    let from={...view},time=performance.now();
    function frame(now){
      const t=clamp((now-time)/millis,0,1),k=t*t*(3-2*t);
      view.lat=from.lat+k*(target.lat-from.lat);
      view.lon=wrap(from.lon+k*wrap(target.lon-from.lon));
      view.zoom=from.zoom+k*(target.zoom-from.zoom);
      if(expand)expanded=k;
      paint();if(t<1)motion=requestAnimationFrame(frame);
    }
    motion=requestAnimationFrame(frame);
  }
  function display(n){
    scene=n;stage.dataset.scene=n;
    views.forEach((id,i)=>{$(id).hidden=i!==n;menus[i].setAttribute("aria-pressed",n===i)});
    $("meta").textContent=stageTitles[n];$("legend").textContent=captions[n];
  }
  function settle(){
    searching=false;
    $("searchLabel").textContent="南太平洋 · 海洋难抵极";
    $("nemoTitle").textContent="尼莫点";
    $("nemoMessage").textContent="从这里向四周出发，最近的三处陆地，几乎同样遥远。";
    $("radiusLabel").textContent="至最近陆地约";
    $("radius").textContent=conv(nemo.km);
    $("nemoCoord").textContent="48°52.6′S  123°23.6′W";
    $("searchMeta").textContent=history?"搜索结果 "+coord(history.at(-1)):"坐标与距离参考 NOAA";
    $("reveal").disabled=false;
  }
  function jump(n,instant=false){
    cancelMotion();settle();display(n);choose(0);
    const dest=n?close:start;
    if(instant){view={...dest};paint()}else fly(dest,1100);
  }
  function buildGrid(){
    if(grid)return;
    grid=[];
    for(let lat=-87;lat<=87;lat+=3){
      for(let lon=-180;lon<180;lon+=3){
        const {land,km}=query(lat,lon);if(!land)grid.push({lat,lon,km});
      }
    }
  }
  function startSearch(){
    cancelMotion();display(1);searching=true;pass=0;
    $("searchLabel").textContent="海岸线搜索 · 计算回放";
    $("nemoTitle").textContent="寻找远海";
    $("radiusLabel").textContent="当前最远候选点";
    $("nemoMessage").textContent="先在全球布点，再把可能更远的海域分成更小的网格。";
    $("reveal").disabled=true;
    $("legend").textContent="青点为候选海域示意　/　圆心为本轮最优点";
    history=search();buildGrid();
    const begin=performance.now(),from={...view};
    const milestones=[0,1,2,3,4,5,6,history.length-1].map(i=>history[min(i,history.length-1)]);
    const cuts=[0,500,1000,1500,2000,2300,2500,2600];
    function tick(now){
      const elapsed=max(0,(now-begin)/1000);
      if(elapsed>=13){jump(1,true);return}
      pass=min(7,Math.floor(elapsed/1.625));focus=milestones[pass];
      const prev=pass?milestones[pass-1]:from;
      const t=clamp((elapsed-pass*1.625)/1.44,0,1),k=(1-cos(PI*t))/2;
      view.lat=prev.lat+(focus.lat-prev.lat)*k;
      view.lon=wrap(prev.lon+wrap(focus.lon-prev.lon)*k);
      view.zoom=1+.77*clamp((elapsed-4)/8,0,1);
      $("radius").textContent=conv(focus.km);
      $("nemoCoord").textContent=coord(focus);
      $("searchMeta").textContent="显示离岸超过 "+conv(cuts[pass])+" km 的网格点";
      paint();motion=requestAnimationFrame(tick);
    }
    motion=requestAnimationFrame(tick);
  }
  function stop(){
    if(!autoplay)return;
    autoplay=false;cancelAnimationFrame(anim);$("play").setAttribute("aria-pressed","false");
    $("play").querySelector("span").textContent="自动演示";$("time").style.width="0";
    if(searching)jump(1,true);
    else {cancelMotion();paint()}
  }
  function play(){
    if(autoplay){stop();return}
    autoplay=true;best=0;next=0;
    $("play").setAttribute("aria-pressed","true");$("play").querySelector("span").textContent="结束演示";
    jump(0,true);
    const pick=(lat,lon)=>{score({lat,lon});fly({lat,lon,zoom:1},2100,true)};
    const cues=[
      [0,()=>pick(14,115)],[5,()=>pick(-13,85)],[10,()=>pick(1,-145)],
      [15,startSearch],[34,()=>jump(2,true)],[38,()=>choose(1)],[42,()=>choose(2)],[46,()=>choose(3)]
    ];
    since=performance.now();
    function tick(now){
      const t=max(0,(now-since)/1000);
      if(t>=52){stop();return}
      while(next<cues.length&&t>=cues[next][0]){cues[next++][1]();paint()}
      $("time").style.width=(100*t/52)+"%";
      anim=requestAnimationFrame(tick);
    }
    anim=requestAnimationFrame(tick);
  }
  function navigate(i){
    stop();
    if(i===0){best=0;score({lat:1,lon:-145},true)}
    jump(i);
  }
  function zoom(f){
    if(searching||scene!==0)return;
    stop();cancelMotion();view.zoom=clamp(view.zoom*f,.72,4);paint();
  }
  let drag=null;
  map.onpointerdown=e=>{
    if(scene!==0||e.button!==0)return;
    stop();cancelMotion();map.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,...view,id:e.pointerId,moved:false};
  };
  map.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.hypot(dx,dy)<4&&!drag.moved)return;
    drag.moved=true;view.lon=wrap(drag.lon-dx/r/D);view.lat=clamp(drag.lat+dy/r/D,-90,90);paint();
  };
  map.onpointerup=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    if(!drag.moved&&scene===0){
      const rect=map.getBoundingClientRect(),p=invert(e.clientX-rect.left,e.clientY-rect.top);
      if(p){score(p);fly({...p,zoom:view.zoom},680,true)}
    }
    drag=null;
  };
  map.onpointercancel=()=>drag=null;
  map.addEventListener("wheel",e=>{
    if(scene!==0)return;
    e.preventDefault();zoom(Math.exp(-e.deltaY*.0013));
  },{passive:false});
  map.onkeydown=e=>{
    if(scene!==0)return;
    if(!["+","=","-","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Enter"].includes(e.key))return;
    stop();cancelMotion();e.preventDefault();
    if(e.key==="Enter")score({...view});
    else if(e.key==="-"||e.key==="+"||e.key==="=")zoom(e.key==="-"?.8:1.25);
    else {
      view.lat=clamp(view.lat+(e.key==="ArrowUp"?5:e.key==="ArrowDown"?-5:0),-90,90);
      view.lon=wrap(view.lon+(e.key==="ArrowRight"?5:e.key==="ArrowLeft"?-5:0));
    }
    paint();
  };
  $("in").onclick=()=>zoom(1.3);$("out").onclick=()=>zoom(1/1.3);
  $("fit").onclick=()=>{stop();fly({...spot,zoom:1},620)};
  $("home").onclick=e=>{e.preventDefault();navigate(0)};
  $("play").onclick=play;
  $("find").onclick=()=>{stop();startSearch()};
  $("reveal").onclick=()=>navigate(2);
  $("story").onclick=$("info").onclick=()=>{stop();$("notes").showModal();$("notes").scrollTop=0};
  $("full").onclick=()=>document.fullscreenElement?document.exitFullscreen():stage.requestFullscreen?.();
  menus.forEach((m,i)=>m.onclick=()=>navigate(i));
  document.addEventListener("keydown",e=>{
    if($("notes").open)return;
    if(e.key==="Escape")stop();
    if(["1","2","3"].includes(e.key))navigate(+e.key-1);
  });
  addEventListener("resize",resize);
  world.onready=()=>{stage.dataset.ready="true";paint();if(location.hash==="#demo")play()};
  score({lat:1,lon:-145},true);
  jump(max(0,hashes.indexOf(location.hash.slice(1))),true);
  resize();
})();
