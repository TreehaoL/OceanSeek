(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const stage = $("stage"), map = $("surface"), pen = map.getContext("2d");
  const globe = new OceanGlobe($("globe"));
  const {sin,cos,asin,atan2,hypot,abs,min,max,PI} = Math, D=PI/180;
  const clamp = (v,a,b) => min(b,max(a,v));
  const wrap = lon => lon-360*Math.floor((lon+180)/360);
  const start = {lat:-8,lon:-163,zoom:1};
  const view = {...start};
  const sea="#8affeb", gold="#ffb568", white="#f4fcff";
  const format = n => Math.round(n).toLocaleString("en-US");
  const coord = p => abs(p.lat).toFixed(2)+"°"+(p.lat<0?"S":"N")+"  "+abs(p.lon).toFixed(2)+"°"+(p.lon<0?"W":"E");
  let w,h,small,base,cx,cy,r,s,c,top,bottom,raf=0,motion=0,prevGlobe="";
  let features=[],buttons=[],pinCount=0,exclude=[],noText=[],ready=false;
  let moved=false,pinch=null,gesture=null,draggingPin=false;
  const pointers=new Map();
  const settings={labels:true,coasts:true,grid:true,brightness:1};
  const lerp=(a,b,k)=>a+(b-a)*k;
  const ease=k=>(1-cos(k*PI))*.5;
  const center=()=>({lat:view.lat,lon:view.lon});

  // Both canvases use the same north-up orthographic projection.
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
  // Keep the geographical point under the pointer as the radius changes.
  function anchor(q,x,y){
    const a=(x-cx)/r,b=(cy-y)/r,t=1-a*a-b*b;
    if(!q||t<=.001||abs(a)>cos(q.lat*D))return false;
    const z=Math.sqrt(t);
    const tilt=asin(clamp(sin(q.lat*D)/hypot(z,b),-1,1))-atan2(b,z);
    if(abs(tilt)>PI/2)return false;
    view.lat=tilt/D;
    view.lon=wrap(q.lon-atan2(a,z*cos(tilt)-b*sin(tilt))/D);
    return true;
  }
  function layout(){
    small=w<=800;
    top=small?100:Math.round(document.querySelector("header").offsetHeight);
    bottom=small?$("panel").offsetTop-10:h-document.querySelector("footer").offsetHeight;
    cx=w*(small?.5:.655);
    cy=small?(top+bottom)*.5:h*.511;
    base=small?max(65,min(w*.43,(bottom-top)*.458)):min(w*.296,h*.398);
    r=base*view.zoom;
    s=sin(view.lat*D);c=cos(view.lat*D);
  }
  function ring(p,km,color=sea,opacity="14"){
    const t=km/6371,a=p.lat*D,steps=clamp(Math.round(r*t*.6),144,660);
    pen.beginPath();
    let last=false,full=true;
    for(let i=0;i<=steps;i++){
      const b=i*2*PI/steps;
      const lat=asin(clamp(sin(a)*cos(t)+cos(a)*sin(t)*cos(b),-1,1));
      const lon=p.lon+atan2(sin(b)*sin(t)*cos(a),cos(t)-sin(a)*sin(lat))/D;
      const pt=project({lat:lat/D,lon});
      if(pt.z<0){last=false;full=false;continue}
      if(last)pen.lineTo(pt.x,pt.y);else pen.moveTo(pt.x,pt.y);
      last=true;
    }
    if(full){pen.fillStyle=color+opacity;pen.fill()}
    pen.lineWidth=small?1.35:1.85;pen.strokeStyle=color;pen.stroke();
  }
  function line(a,b,color,dashes=false){
    if(a.z<0||b.z<0)return;
    pen.setLineDash(dashes?[4,5]:[]);pen.beginPath();pen.moveTo(a.x,a.y);
    pen.lineTo(b.x,b.y);pen.lineWidth=1.25;pen.strokeStyle=color;pen.stroke();pen.setLineDash([]);
  }
  function visiblePoint(p){return p.z>=0&&p.x>=0&&p.x<=w&&p.y>top-4&&p.y<bottom+8}
  function dot(p,color,sz=4,halo=false,onClick){
    if(!visiblePoint(p))return;
    if(onClick)features.push({p,onClick});
    if(halo){
      pen.fillStyle=color+"26";pen.beginPath();pen.arc(p.x,p.y,sz*3.25,0,2*PI);pen.fill();
      pen.strokeStyle=color;pen.lineWidth=1;pen.stroke();
    }
    pen.beginPath();pen.arc(p.x,p.y,sz,0,2*PI);pen.fillStyle=color;
    pen.lineWidth=1.25;pen.strokeStyle="#061924";pen.fill();pen.stroke();
    exclude.push({x:p.x-11,y:p.y-11,w:22,h:22});
  }
  function intersects(a,b){
    return a.x < b.x+b.w+4 && b.x < a.x+a.w+4 && a.y < b.y+b.h+3 && b.y < a.y+a.h+3;
  }
  function label(p,str,dx,dy,click=null,cls=""){
    if(!visiblePoint(p)||p.x<(!small?w*.35:0))return;
    let el=buttons[pinCount];
    if(!el){
      el=document.createElement("button");
      el.type="button";buttons.push(el);$("markers").append(el);
    }
    if(el.textContent!==str)el.textContent=str;
    el.hidden=false;
    el.className="pin "+cls;
    el.disabled=!click;
    el.onclick=click;
    const width=el.offsetWidth,height=el.offsetHeight;
    const left=small?4:w*.356;
    let box;
    for(const [u,v] of [[dx,dy],[dx,dy>0?dy+height+8:dy-height-8],[-dx,-dy],[0,38],[0,-38],[dx*1.55,0],[0,72],[0,-72],[-50,50],[50,-50]]){
      const x=clamp(p.x+u-width*.5,left,w-width-5);
      const y=clamp(p.y+v-height*.5,top+5,bottom-height-4);
      const t={x,y,w:width,h:height};
      if(!noText.some(area=>intersects(area,t))){box=t;break}
    }
    if(!box){el.hidden=true;return}
    if((click||cls.includes("sample"))&&hypot(dx,dy)>34)line(p,{x:box.x+width*.5,y:box.y+height*.5,z:1},cls.includes("sample")?gold:sea);
    el.style.left=Math.round(box.x)+"px";el.style.top=Math.round(box.y)+"px";
    noText.push(box);exclude.push(box);pinCount++;
  }
  function scale(){
    const km=6371*min(1,85/r);
    const base10=10**Math.floor(Math.log10(km));
    const bar=(km/base10>=5?5:km/base10>=2?2:1)*base10;
    $("scale").textContent=format(bar)+" km";
    $("scale").style.width=(r*sin(bar/6371))+"px";
    $("magnification").textContent=view.zoom.toFixed(1)+"×";
    $("out").disabled=view.zoom<=.721;
    $("in").disabled=view.zoom>=63.999;
  }
  function paint(){
    const islandLabels=[];
    if(!w)return;
    if(raf)cancelAnimationFrame(raf);raf=0;
    layout();
    const cache=[view.lat,view.lon,r,cx,cy,w,h].join(",");
    if(prevGlobe!==cache){globe.draw(view.lat,view.lon,r,cx,cy);prevGlobe=cache}
    pen.clearRect(0,0,w,h);
    pinCount=0;exclude=[];noText=[];features=[];
    for(const name of ["zoom","maptools","ruler"]){
      const el=$(name);
      if(el.offsetWidth)noText.push({x:el.offsetLeft,y:el.offsetTop,w:el.offsetWidth,h:el.offsetHeight});
    }
    if(small){pen.save();pen.beginPath();pen.rect(0,top,w,max(0,bottom-top+6));pen.clip()}
    const api={pen,cx,cy,w,h,r,small,top,bottom,zoom:view.zoom,project,ring,line,dot,label,visiblePoint,sea,gold,white};
    window.SeaMap.overlay?.(api);
    while(buttons.length>pinCount)buttons.pop().remove();
    if(window.OSDetail&&(settings.labels||settings.coasts)&&!stage.hasAttribute("data-replay")){
      pen.save();
      const bounds=[...exclude,...noText,{x:0,y:0,w,h:top},{x:0,y:bottom,w,h:h-bottom}];
      if(!small)bounds.push({x:0,y:0,w:w*.36,h});
      OSDetail.draw(pen,{...api,...view,coasts:settings.coasts,labels:settings.labels,exclude:bounds,
        onLabel:(name,box)=>islandLabels.push({name,...box})});
      pen.restore();
    }
    window.OSIslands?.draw(api,islandLabels);
    if(small)pen.restore();
    $("aim").style.left=cx+"px";$("aim").style.top=cy+"px";
    $("ruler").style.top=(bottom-38)+"px";
    $("cursor").textContent=coord(center());
    scale();
  }
  function queue(){if(!raf)raf=requestAnimationFrame(paint)}
  function resize(){
    w=stage.clientWidth;h=stage.clientHeight;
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
      stars.arc(random()*w,random()*h,random()*.9+.2,0,2*PI);stars.fill();
    }
    prevGlobe="";paint();
  }
  function cancel(){cancelAnimationFrame(motion);motion=0}
  function fly(target,ms=800,step=null){
    cancel();
    const from={...view},t0=performance.now(),endZ=target.zoom??view.zoom;
    const far=hypot(target.lat-from.lat,wrap(target.lon-from.lon))>20;
    const startZ=from.zoom;
    if(matchMedia("(prefers-reduced-motion: reduce)").matches)ms=0;
    function frame(now){
      const t=ms?clamp((now-t0)/ms,0,1):1,k=ease(t);
      view.lat=lerp(from.lat,target.lat,k);
      view.lon=wrap(from.lon+wrap(target.lon-from.lon)*k);
      view.zoom=far&&max(startZ,endZ)>4
        ?(t<.5?startZ**(1-ease(t*2)):endZ**ease((t-.5)*2))
        :startZ*(endZ/startZ)**k;
      step?.(k);paint();motion=t<1?requestAnimationFrame(frame):0;
    }
    if(ms)motion=requestAnimationFrame(frame);else frame(t0);
  }
  function zoom(f,x=cx,y=cy){
    if(window.SeaMap.locked)return;
    cancel();layout();
    const p=invert(x,y);
    view.zoom=clamp(view.zoom*f,.72,64);
    layout();anchor(p,x,y);queue();
  }
  function position(e){
    const rect=map.getBoundingClientRect();
    return {x:e.clientX-rect.left,y:e.clientY-rect.top};
  }
  function resetGesture(){
    const [a,b]=pointers.values();
    if(!a){gesture=null;pinch=null;draggingPin=false;return}
    layout();
    if(b){
      moved=true;draggingPin=false;
      pinch={distance:max(1,hypot(b.x-a.x,b.y-a.y)),zoom:view.zoom,p:invert((b.x+a.x)/2,(a.y+b.y)/2)};
    }else{
      pinch=null;gesture={...a,...view,p:invert(a.x,a.y)};
    }
  }
  function closest(point){
    let found,dist=small?18:10;
    for(const f of features){
      const d=hypot(point.x-f.p.x,point.y-f.p.y);
      if(d<dist){found=f;dist=d}
    }
    return found;
  }
  map.onpointerdown=e=>{
    if(window.SeaMap.locked||e.button!==0||pointers.size>=2)return;
    const pt=position(e);
    if(small&&(pt.y<top||pt.y>bottom))return;
    cancel();map.setPointerCapture(e.pointerId);
    if(!pointers.size){
      moved=false;
      const selected=window.SeaMap.draft?.();
      const pin=selected&&project(selected);
      draggingPin=!!(pin&&pin.z>0&&hypot(pin.x-pt.x,pin.y-pt.y)<(small?26:19));
    }
    pointers.set(e.pointerId,pt);resetGesture();
  };
  map.onpointermove=e=>{
    if(window.SeaMap.locked)return;
    const pt=position(e);
    if(!pointers.has(e.pointerId)){
      if(pointers.size)return;
      const pos=invert(pt.x,pt.y);
      const pin=window.SeaMap.draft?.(),projected=pin&&project(pin);
      const onPin=projected&&projected.z>0&&hypot(projected.x-pt.x,projected.y-pt.y)<19;
      map.style.cursor=onPin?"move":closest(pt)?"pointer":pos?"crosshair":"grab";
      $("cursor").textContent=coord(pos??center());
      return;
    }
    pointers.set(e.pointerId,pt);
    if(pinch){
      const [a,b]=pointers.values();
      view.zoom=clamp(pinch.zoom*hypot(b.x-a.x,b.y-a.y)/pinch.distance,.72,64);
      layout();anchor(pinch.p,(b.x+a.x)/2,(a.y+b.y)/2);
    }else{
      const dx=pt.x-gesture.x,dy=pt.y-gesture.y;
      if(hypot(dx,dy)<5&&!moved)return;
      moved=true;
      if(draggingPin){
        const q=invert(pt.x,pt.y);
        if(q&&pt.y>=top&&pt.y<=bottom)window.SeaMap.moveDraft(q);
      }else if(!anchor(gesture.p,pt.x,pt.y)){
        view.lon=wrap(gesture.lon-dx/r/D/max(.2,cos(gesture.lat*D)));
        view.lat=clamp(gesture.lat+dy/r/D,-89.99,89.99);
      }
    }
    map.style.cursor="grabbing";queue();
  };
  function release(e){
    if(!pointers.delete(e.pointerId))return;
    const pt=position(e);
    if(draggingPin&&moved){
      window.SeaMap.dropDraft();
    }else if(!moved&&e.type==="pointerup"&&!window.SeaMap.locked){
      const hit=closest(pt),p=invert(pt.x,pt.y);
      if(!window.OSIslands?.tap(pt,e.pointerType,hit)){
        if(hit)hit.onClick();else if(p)window.SeaMap.pick?.(p);
      }
    }
    map.style.cursor="crosshair";resetGesture();
  }
  map.onpointerup=map.onpointercancel=map.onlostpointercapture=release;
  map.addEventListener("wheel",e=>{
    if(window.SeaMap.locked)return;
    e.preventDefault();
    const {x,y}=position(e);
    const delta=e.deltaY*(e.deltaMode?16:1);
    zoom(Math.exp(clamp(-delta*.0019,-.65,.65)),x,y);
  },{passive:false});
  map.onkeydown=e=>{
    if(window.SeaMap.locked||!["+","=","-","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Enter"].includes(e.key))return;
    cancel();e.preventDefault();
    if(e.key==="Enter")window.SeaMap.pick?.(center());
    else if(["+","=","-"].includes(e.key))zoom(e.key==="-"?.7:1.43);
    else{
      const step=7/view.zoom;
      view.lat=clamp(view.lat+(e.key==="ArrowUp"?step:e.key==="ArrowDown"?-step:0),-90,90);
      view.lon=wrap(view.lon+(e.key==="ArrowRight"?step:e.key==="ArrowLeft"?-step:0));
      paint();
    }
  };
  $("in").onclick=()=>zoom(1.65);$("out").onclick=()=>zoom(1/1.65);
  $("fit").onclick=()=>window.SeaMap.fit?.();
  const layers=open=>{
    $("layers").setAttribute("aria-expanded",String(open));$("layerMenu").hidden=!open;
  };
  $("layers").onclick=()=>layers($("layerMenu").hidden);
  document.addEventListener("pointerdown",e=>{if(!$("maptools").contains(e.target))layers(false)});
  document.addEventListener("keydown",e=>{if(e.key==="Escape")layers(false)});
  for(const key of ["coasts","labels","grid","light"]){
    $(key).oninput=e=>{
      if(key==="light")settings.brightness=Number(e.target.value)/100;
      else settings[key]=e.target.checked;
      globe.setOptions?.({grid:settings.grid,brightness:settings.brightness});
      queue();
    };
  }
  const setField=field=>globe.setOptions({field});
  window.SeaMap={view,start,paint,fly,cancel,center,coord,format,resize,setField,locked:false};
  addEventListener("resize",resize);
  new ResizeObserver(resize).observe(stage);
  new ResizeObserver(queue).observe($("panel"));
  globe.onready=()=>{
    if(ready)return;
    ready=true;stage.dataset.ready="true";queue();
    window.dispatchEvent(new Event("earthready"));
  };
})();
