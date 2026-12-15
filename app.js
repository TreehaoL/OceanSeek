(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const M=SeaMap, {format,coord}=M, {nemo,islands,samples,query}=OSGeo;
  const stage=$("stage"), panel=$("panel"), tabs=[...document.querySelectorAll("[data-goto]")];
  const hashes=["explore","free","samples"];
  const pearl={lat:22.15,lon:113.79,zoom:51};
  const small=()=>stage.clientWidth<=800;
  const close=()=>({...nemo,zoom:small()?1.46:1.75});
  const focus=p=>({...p,zoom:Math.min(8,Math.max(1.1,4000/p.shore.km))});
  const game=()=>({shots:[],selected:-1,draft:null,compare:false});
  const records=OSGeo.observations.slice().sort((a,b)=>a.km-b.km);
  const investigation=()=>({guess:null,seen:new Set(),chosen:-1,log:-1});
  let g=game(), survey=investigation(), free=null, solution=false;
  let scene=0, detail=null, best=0, views=[], replay=null, frame=0, expand=null;
  let grid,steps;
  try{best=Number(localStorage.getItem("OceanSeek.best"))||0}catch{}
  const shot=p=>({...p,shore:query(p.lat,p.lon)});
  const leader=()=>g.shots.reduce((a,b)=>a.shore.km>=b.shore.km?a:b);
  const active=()=>scene===0?g.shots[g.selected]:free;
  const heading=(caption,title,msg="")=>'<div class="overline">'+caption+'</div><h1>'+title+'</h1>'+(msg?'<p>'+msg+'</p>':"");
  const stat=(title,value,unit,sub="",hint="")=>'<div class="readout"><div class="tag">'+title+'</div><div class="value"><strong>'+value+'</strong>'+unit+'</div>'+(sub?'<div class="coord">'+sub+'</div>':"")+(hint?'<div class="hint">'+hint+'</div>':"")+'</div>';
  const btn=(id,txt,cls="link")=>'<button data-act="'+id+'" class="'+cls+'">'+txt+(cls==="action"?'<i aria-hidden="true">→</i>':"")+'</button>';
  const act=(id,txt,other="")=>'<div class="actions">'+btn(id,txt,"action")+other+'</div>';
  const distance=p=>p.shore.km<1?'< 1':format(p.shore.km);
  const results=p=>stat("到最近的陆地",distance(p),"km",coord(p));
  function scores(){
    return '<div class="scores">'+[0,1,2].map(i=>{
      const p=g.shots[i], current=g.compare?p===leader():g.draft?g.shots.length===i:g.selected===i;
      return '<button data-act="view'+i+'" '+(p?'aria-pressed="'+current+'"':'disabled')+' class="'+(current?'current':'')+'"><span>第'+"一二三"[i]+'次</span><b>'+(p?distance(p)+' <small>km</small>':'—')+'</b></button>';
    }).join("")+'</div>';
  }
  function challenge(){
    const n=g.shots.length, p=active(), d=g.draft;
    if(d){
      const land=d.shore.land;
      return heading("第 "+(n+1)+" 次选点",land?"这里是陆地":"就选这里？",land?"把橙点拖到海里，次数照旧。":"按住光点可以拖动，也可以直接点另一片海。")+
        '<div class="coords">'+coord(d)+'</div>'+scores()+(land?act("clear","重新选点"):act("commit","确定落点",btn("clear","取消")));
    }
    if(!p){
      return heading(n?"还剩 "+(3-n)+" 次机会":"反向图寻",n?"再往哪儿走？":"你能离岸<br>多远？",
        n?"转一转地球，找一片比上次更远的海。":"点海面，选一个离陆地最远的地方。三次机会，取最好成绩。小岛也算陆地。")+
        scores()+act("center","选准星位置",btn("random","随机转一转"))+
        (best?'<div class="hint record">个人纪录　'+format(best)+' km</div>':"");
    }
    if(n===3&&g.compare){
      const diff=nemo.km-Math.round(leader().shore.km);
      return heading("本局最佳 · 第 "+(g.shots.indexOf(leader())+1)+" 次",diff>0?"还差 "+format(diff)+" km":"找到了！",diff>0?"你的落点离岸 "+distance(leader())+" 公里。尼莫点离最近的陆地约 2,688 公里。":"你找到了尼莫点附近的海！离岸距离约 2,688 公里。")+
        '<div class="keys"><span>你的落点</span><span>尼莫点</span></div>'+scores()+
        act("survey","看看圈里的海水",btn("again","再来一局"));
    }
    const diff=g.selected?Math.round(p.shore.km)-Math.round(g.shots[g.selected-1].shore.km):0;
    const near=OSDetail.nearest(p.shore.lat,p.shore.lon);
    const where=near&&near.km<50?"圆碰到了"+near.name+"附近的海岸。":"沿着虚线走，橙点就是最近的岸。";
    const compare=g.selected?(diff?"比上次"+(diff>0?"远 ":"近 ")+format(Math.abs(diff))+" 公里。":"和上次一样远。"):"";
    return heading("第 "+(g.selected+1)+" 次落点"+(n===3?" · 本局结束":""),"离岸 "+distance(p)+" km",(n===3?"本局最远 "+distance(leader())+" 公里。":compare)+where)+
      '<div class="coords">'+coord(p)+'</div>'+scores()+
      act(n===3?"compare":"next",n===3?"和尼莫点比一比":"继续选点",btn("shore","看最近的岸"));
  }
  function explore(){
    if(solution)return answer();
    if(!free)return heading("自由探索","去海边看看","放大地图，在海面点一下，就能量出离岸距离。")+
      '<div class="links">'+btn("pearl","珠江口")+btn("hawaii","夏威夷")+btn("find","查找地点")+'</div>'+
      act("solve","搜索最远的海");
    return heading("自由探索",free.shore.land?"这儿是陆地":"从这里出发",free.shore.land?"沿着海岸找一找，在水面上点一下。":"想换个地方量一量？再点一下海面就行。")+
      (free.shore.land?'<div class="coords">'+coord(free)+'</div>':results(free))+
      act("solve","搜索最远的海",free.shore.land?btn("find","换个地方"):btn("shore","看最近的岸"));
  }
  function answer(){
    return heading("南太平洋 · 海洋难抵极","尼莫点","从这里出发，往北有两座小岛，往南有一座。到三座岛的距离几乎一样。")+
      stat("到最近的陆地约",format(nemo.km),"km","48°52.6′S　123°23.6′W",replay?"":"点岛名可以放大看。")+
      (replay?"":act("survey","看看圈里的海水",btn("solve","重算一遍")+btn("sea","返回")));
  }
  function water(info,playing=false){
    const {chosen:i,guess,seen}=info, n=seen.size;
    if(guess===null&&!playing){
      return heading("尼莫点周围 2,688 公里","海水里有<br>塑料吗？","2018 年，两艘帆船经过这片海。猜猜看，四份样本里有几份能找到微塑料？")+
        '<div class="samples guess">'+[0,1,2,3,4].map(j=>btn("guess"+j,j+" 份","choice")).join("")+'</div><div class="actions">'+btn("skip","直接看样本")+btn("log","看全部 95 份")+'</div>';
    }
    const count=[...seen].filter(j=>samples[j].conc>0).length;
    const checked=typeof guess==="number"?"你猜 "+guess+" 份 · ":"";
    const caption=playing?"2018 年 3 月 · 环球帆船赛":checked+"已查 "+n+" / 4 份";
    let html=heading(caption,n===4?"四份都检出了":n?"检出 "+count+" 份":"先看哪一份？",i<0?"点橙色编号，看看这艘船滤了多少海水，找到了什么。":"");
    if(!playing)html+='<div class="samples">'+samples.map((_,j)=>'<button data-act="open'+j+'" class="'+(seen.has(j)?"seen":"")+'" aria-pressed="'+(i===j)+'" aria-label="样本 '+(j+1)+'">0'+(j+1)+'</button>').join("")+'</div>';
    if(i>=0){
      const s=samples[i];
      html+=stat("样本 0"+(i+1)+"　·　微塑料浓度",s.conc+" ± "+s.error,"粒/m³",
        "距尼莫点 "+format(s.km)+" km　·　过滤 "+s.liters.toFixed(1)+" L",s.ship+"　"+s.date);
    }
    if(playing)return html;
    const next=samples.findIndex((_,j)=>!seen.has(j));
    return html+ (next===-1?act("log","看全部 95 份",btn("notes","塑料从哪儿来？")+btn("resetWater","重猜")):
      act("open"+next,i<0?"打开第一份":"看下一份",btn("waterHome","看全图")));
  }
  function logbook(){
    const i=survey.log,s=records[i];
    return heading("环球帆船赛 · 样本 "+(i+1)+" / "+records.length,"沿途的海水","按离尼莫点的距离排列。拖动滑块，或点地图上的采样点。")+
      stat(s.ship+"　"+s.date,s.conc+" ± "+s.error,"粒/m³","距尼莫点 "+format(s.km)+" km"+(s.liters?"　·　过滤 "+s.liters.toFixed(1)+" L":""),coord(s))+
      '<div class="track"><input id="seek" type="range" min="0" max="'+(records.length-1)+'" value="'+i+'" aria-label="按离尼莫点的距离查看记录"></div>'+
      act("toWater","回到四份样本",btn("notes","塑料从哪儿来？"));
  }
  function panelContent(){
    if(replay){
      if(replay.phase==="trial")return heading("反向图寻 · 第 "+(replay.i+1)+" 次落点",["南海","印度洋","太平洋"][replay.i],"从落点往外画圆，直到碰到陆地。")+results(replay.point);
      if(replay.phase==="grid")return heading("全球搜索 · 计算回放","寻找远海","先算每个点离岸多远，再把有希望的海域分成更小的格子。")+
        stat("目前最远",format(replay.point.km),"km",coord(replay.point),"亮点表示离岸超过 "+format(replay.cut)+" 公里的海域")+
        (replay.full?"":act("finish","看结果"));
      if(replay.phase==="answer")return answer();
      return water(replay.water,true);
    }
    if(detail){
      const a=detail.location, near=detail.near;
      return heading(detail.island?"离尼莫点最近的三座岛之一":"最近的岸",detail.island?a.name:"从这里上岸",
        detail.island?a.en:near?"从橙点到"+near.name+"的地图标记约 "+format(near.km)+" 公里。":"橙点标出了离你最近的岸边。")+
        '<div class="coords">'+coord(a)+'</div>'+act("back",detail.island?"回到尼莫点":"回到落点",btn("find","查找地点"));
    }
    return [challenge,explore,()=>survey.log>=0?logbook():water(survey)][scene]();
  }
  function render(){
    const mode=replay?replay.phase==="trial"?0:replay.phase==="water"?2:1:scene;
    stage.dataset.scene=mode;
    stage.toggleAttribute("data-replay",!!replay);
    M.locked=!!replay;
    panel.innerHTML=panelContent();
    panel.classList.toggle("score",!replay&&!detail&&!scene&&!g.draft&&!!active());
    if($("seek"))$("seek").oninput=e=>inspect(+e.target.value,true);
    tabs.forEach((tab,i)=>tab.setAttribute("aria-pressed",i===mode));
    $("play").setAttribute("aria-pressed",!!replay);
    $("play").querySelector("span").textContent=replay?"退出"+(replay.full?"演示":"搜索"):"课堂演示";
    $("aim").hidden=!!(detail||replay||scene===2||scene===0&&(active()||g.draft)||scene===1&&(free||solution));
    $("meta").textContent=mode===2?"Tanhua et al. (2020)　/　附表 S1":"NASA Blue Marble　/　Natural Earth";
    $("legend").textContent=replay?"Esc 退出回放":mode===2?(survey.log>=0?"橙色为选中的样本　·　白色为其他样本":"点编号查看样本　·　拖动地球查看周围"):mode===1&&solution?"点岛名放大　·　点海面测距":"拖动旋转　·　滚轮缩放　·　点击选点";
    M.paint();
  }
  function pointLayer(a,p,progress=1,interactive=false){
    const start=a.project(p), end=a.project(p.shore);
    if(!p.shore.land){
      a.ring(p,p.shore.km*progress);
      a.line(start,end,a.white,true);
      a.dot(end,a.gold,4,false,interactive?showShore:null);
      if(progress>.8)a.label(end,"最近陆地",0,end.y<start.y?-25:26,interactive?showShore:null,"coast");
    }
    a.dot(start,p.shore.land?a.gold:a.sea,5,true);
  }
  function nemoLayer(a,info){
    const center=a.project(nemo), m=a.small?.85:Math.min(1.5,Math.max(1,a.w/1360));
    a.ring(nemo,nemo.km);
    a.dot(center,a.white,4,true);
    a.label(center,"尼莫点",0,-32*m);
    islands.forEach((island,i)=>{
      const p=a.project(island), visit=replay?null:()=>showIsland(island);
      if(!info)a.line(center,p,"#b6fff59c",true);
      a.dot(p,a.sea,a.small?3:4,false,info?null:visit);
      if(!info)a.label(p,island.name,[-50,50,0][i]*m,(i===2?27:-26)*m,visit,"island");
    });
    if(!info)return;
    samples.forEach((s,i)=>{
      const p=a.project(s), click=replay?null:()=>open(i);
      a.dot(p,a.gold,4,info.chosen===i,click);
      const label=replay?format(s.km)+" km":"0"+(i+1);
      const dx=a.small?[59,4,-52,53]:[70,65,-64,23];
      const dy=a.small?[-25,55,27,37]:[-17,42,20,48];
      a.label(p,label,dx[i]*m,dy[i]*m,click,"sample"+(i===info.chosen?" selected":info.seen.has(i)?" visited":""));
    });
  }
  M.overlay=a=>{
    if(replay){
      const p=replay.point;
      if(replay.phase==="trial")pointLayer(a,p,replay.progress);
      else if(replay.phase==="grid"){
        a.pen.fillStyle=a.sea+"aa";
        for(const cell of grid){
          if(cell.km<replay.cut)continue;
          const pt=a.project(cell);
          if(pt.z>0)a.pen.fillRect(pt.x-1.2,pt.y-1.2,2.4,2.4);
        }
        a.ring(p,p.km);a.dot(a.project(p),a.gold,5,true);
      }else nemoLayer(a,replay.phase==="water"?replay.water:null);
      return;
    }
    if(detail){
      const p=a.project(detail.location);
      a.dot(p,a.gold,4,true);
      a.label(p,detail.island?detail.location.name:"最近陆地",0,-32);
    }else if(scene===2&&survey.log>=0){
      a.ring(nemo,nemo.km);
      records.forEach((s,i)=>{
        if(i!==survey.log)a.dot(a.project(s),a.white,3,false,()=>inspect(i));
      });
      const p=a.project(records[survey.log]);
      a.dot(p,a.gold,5,true);
      a.label(p,"第 "+(survey.log+1)+" 份",0,-32,null,"coast");
    }else if(scene===2||scene===1&&solution)nemoLayer(a,scene===2?survey:null);
    else if(scene===0&&g.compare){
      const win=leader();
      a.ring(win,win.shore.km,a.gold);
      a.dot(a.project(win),a.gold,5,true);a.label(a.project(win),"你的最佳",0,31,null,"coast");
      a.ring(nemo,nemo.km);a.dot(a.project(nemo),a.sea,4,true);a.label(a.project(nemo),"尼莫点",0,-31);
    }else{
      if(scene===0)g.shots.forEach((p,i)=>{
        if(!g.draft&&g.selected===i)return;
        const pt=a.project(p), cb=()=>review(i);
        a.dot(pt,a.white,3,false,cb);
        a.label(pt,String(i+1),0,-23,cb,"previous");
      });
      if(scene===0&&g.draft){
        const pt=a.project(g.draft);
        a.dot(pt,g.draft.shore.land?a.gold:a.sea,6,true);
        a.label(pt,g.draft.shore.land?"陆地":"暂选",0,-32);
      }else if(active())pointLayer(a,active(),expand?.progress??1,!active().shore.land);
    }
  };
  function compareView(){
    const win=leader(), d=Math.PI/180;
    // The midpoint of the shorter arc keeps both markers on the visible hemisphere.
    const xyz=p=>[Math.cos(p.lat*d)*Math.cos(p.lon*d),Math.cos(p.lat*d)*Math.sin(p.lon*d),Math.sin(p.lat*d)];
    const point=xyz(win);
    const [x,y,z]=xyz(nemo).map((v,i)=>v+point[i]);
    return {lat:Math.atan2(z,Math.hypot(x,y))/d,lon:Math.atan2(y,x)/d,zoom:Math.hypot(x,y,z)<1.4?.84:1.05};
  }
  function target(){
    if(detail)return {...detail.location,zoom:36};
    if(scene===2&&survey.log>=0)return {...records[survey.log],zoom:1.15};
    if(scene===2||scene===1&&solution)return close();
    if(scene===0&&g.compare)return compareView();
    if(scene===0&&g.draft)return {...g.draft,zoom:Math.min(5,M.view.zoom)};
    const p=active();
    return p&&!p.shore.land?focus(p):M.start;
  }
  M.fit=()=>{if(!replay)M.fly(target())};
  M.draft=()=>scene===0&&!replay&&!detail&&g.draft;
  M.moveDraft=p=>{
    g.draft=shot(p);
    const coords=panel.querySelector(".coords");
    if(coords)coords.textContent=coord(p);
  };
  M.dropDraft=()=>render();
  function reveal(p){
    const motion={progress:0}, begin=performance.now();
    expand=motion;
    render();
    M.fly(focus(p),790);
    function loop(now){
      if(expand!==motion)return;
      motion.progress=1-(1-Math.max(0,Math.min(1,(now-begin)/820)))**3;
      M.paint();
      if(motion.progress<1)requestAnimationFrame(loop);else expand=null;
    }
    if(!matchMedia("(prefers-reduced-motion: reduce)").matches)requestAnimationFrame(loop);
    else{expand=null;M.paint()}
  }
  M.pick=p=>{
    if(replay||scene===2)return;
    expand=null;
    if(!scene){
      if(g.shots.length===3)return;
      detail=null;g.draft=shot(p);render();
    }else{
      solution=false;detail=null;address();
      free=shot(p);
      if(free.shore.land||M.view.zoom>3)render();else reveal(free);
    }
  };
  function commit(){
    if(!g.draft||g.draft.shore.land||g.shots.length>=3)return;
    const p=g.draft;
    g.selected=g.shots.push(p)-1;
    g.draft=null;
    if(p.shore.km>best){
      best=p.shore.km;
      try{localStorage.setItem("OceanSeek.best",String(best))}catch{}
    }
    reveal(p);
  }
  function review(i){
    if(!g.shots[i])return;
    g.draft=null;g.selected=i;g.compare=false;expand=null;detail=null;
    render();M.fit();
  }
  function showShore(){
    const p=active().shore;
    detail={location:p,near:window.OSDetail?.nearest(p.lat,p.lon)};
    expand=null;render();M.fit();
  }
  function showIsland(island){
    detail={location:island,island:true};
    render();M.fit();
  }
  function open(i){
    if(survey.guess===null)survey.guess="skip";
    survey.chosen=i;survey.seen.add(i);
    render();
    if(M.view.zoom>2.5||Math.abs(M.view.lon-nemo.lon)>16||Math.abs(M.view.lat-nemo.lat)>12)M.fit();
  }
  function inspect(i,sliding=false){
    survey.log=i;
    if(sliding){
      // Keep the range element and pointer capture alive until the thumb is released.
      const temp=document.createElement("div");
      temp.innerHTML=logbook();
      for(const cls of [".overline",".readout"])panel.querySelector(cls).replaceWith(temp.querySelector(cls));
    }else{render();address()}
    M.fly(target(),sliding?0:560);
  }
  function change(n,instant=false){
    if(replay)stop();
    views[scene]=detail?null:{...M.view};
    detail=null;expand=null;scene=n;
    render();M.fly(views[n]??target(),instant?0:750);
    address();
  }
  function address(){
    const hash=replay?.full?"demo":scene===1&&solution?"nemo":scene===2&&survey.log>=0?"log":hashes[scene];
    try{history.replaceState(null,"","#"+hash)}catch{}
  }
  const actions={
    center:()=>M.pick(M.center()),
    random:()=>M.fly({lat:Math.random()*112-56,lon:Math.random()*360-180,zoom:1},950),
    commit,clear:()=>{g.draft=null;render()},
    next:()=>{g.selected=-1;expand=null;render();M.fly({...M.center(),zoom:1})},
    again:()=>{g=game();expand=null;render();M.fit()},
    compare:()=>{g.compare=true;expand=null;render();M.fit()},
    back:()=>{detail=null;render();M.fit()},
    survey:()=>{survey.log=-1;change(2);M.fit()},
    log:()=>inspect(Math.max(0,survey.chosen)),
    toWater:()=>{survey.log=-1;render();address();M.fit()},
    sea:()=>{solution=false;free=null;render();address();M.fit()},
    shore:showShore,waterHome:()=>M.fit(),
    skip:()=>{survey.guess="skip";render()},
    resetWater:()=>{survey=investigation();render();M.fit()},
    notes:()=>$("notes").showModal(),solve:()=>play(false),finish:()=>stop(true),
    pearl:()=>visit(pearl),
    hawaii:()=>visit({lat:20.8,lon:-157,zoom:25}),
    find:findPlaces
  };
  panel.onclick=e=>{
    const id=e.target.closest("[data-act]")?.dataset.act;
    if(!id)return;
    if(actions[id])actions[id]();
    else if(id.startsWith("view"))review(+id.slice(-1));
    else if(id.startsWith("guess")){survey.guess=+id.slice(-1);render()}
    else if(id.startsWith("open"))open(+id.slice(-1));
  };
  tabs.forEach((tab,i)=>tab.onclick=()=>change(i));
  $("home").onclick=e=>{e.preventDefault();change(0);M.fly(M.start)};
  $("info").onclick=actions.notes;
  $("play").onclick=()=>replay?stop():play(true);
  $("full").onclick=async()=>{
    if(document.fullscreenElement)await document.exitFullscreen();else await stage.requestFullscreen();
  };
  function visit(place){
    $("places").close();
    detail=null;
    if(place.name==="尼莫点"){
      solution=true;free=null;change(1);M.fit();return;
    }
    if(scene===2||scene===0&&g.shots.length===3)change(1);
    if(scene===1){free=null;solution=false}
    render();address();M.fly({zoom:place.type==="海域"?5:32,...place},1050);
  }
  function matches(){
    const term=$("place").value.trim();
    const pair=term.split(/[\s,，、]+/).map(Number);
    let list;
    if(!term)list=[{name:"珠江口",...pearl},{name:"夏威夷",lat:20.8,lon:-157,zoom:25},{name:"冰岛",lat:64.93,lon:-18.9,zoom:14},{name:"尼莫点",...nemo}];
    else if(pair.length===2&&Math.abs(pair[0])<=90&&Math.abs(pair[1])<=180)list=[{name:"前往坐标",lat:pair[0],lon:pair[1]}];
    else list=window.OSDetail?.find(term)||[];
    const out=$("results");out.replaceChildren();
    for(const p of list){
      const button=document.createElement("button"), sub=document.createElement("span");
      button.type="button";button.textContent=p.name;
      sub.textContent=coord(p);button.append(sub);
      button.onclick=()=>visit(p);out.append(button);
    }
    if(!list.length)out.textContent="试试附近的城市、岛屿，或输入经纬度。";
  }
  function findPlaces(){
    $("place").value="";matches();$("places").showModal();$("place").focus();
  }
  $("locate").onclick=findPlaces;
  $("place").oninput=matches;
  $("place").onkeydown=e=>{
    if(e.key==="Enter"&&!e.isComposing){
      e.preventDefault();$("results").firstElementChild?.click();
    }
  };
  for(const dialog of document.querySelectorAll("dialog")){
    dialog.addEventListener("click",e=>{
      const box=dialog.getBoundingClientRect();
      if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)dialog.close();
    });
  }
  // The dot field illustrates the changing distance threshold. The orange point
  // follows the independent branch-and-bound search in OSGeo.search().
  function prepare(){
    if(grid)return;
    grid=[];
    for(let lat=-87;lat<=87;lat+=3)for(let lon=-180;lon<180;lon+=3){
      const {land,km}=query(lat,lon);
      if(!land)grid.push({lat,lon,km});
    }
    const path=OSGeo.search();
    steps=[0,500,1000,1500,2000,2300,2500,2600].map((cut,i)=>({cut,p:path[i===7?path.length-1:i]}));
  }
  function stop(showResult=false){
    if(!replay)return;
    cancelAnimationFrame(frame);M.cancel();
    Object.assign(M.view,replay.restore);
    replay=null;
    $("time").style.width="0";
    if(showResult){
      detail=null;solution=true;free=null;
      Object.assign(M.view,close());
    }
    render();address();
  }
  function play(full){
    if(replay)return;
    M.cancel();expand=null;
    const state=replay={full,restore:{...M.view},water:investigation(),phase:"",i:-1};
    if(full)Object.assign(M.view,M.start);
    prepare();address();
    const sequence=[{lat:14,lon:115},{lat:-13,lon:85},{lat:1,lon:-145}].map(shot);
    const t0=performance.now(),length=full?52:8;
    function tick(now){
      const time=Math.max(0,(now-t0)/1000);
      if(time>=length){stop(!full);return}
      $("time").style.width=(time/length*100)+"%";
      const t=full?time:15+time*13/8;
      if(t<15){
        const i=Math.floor(t/5);
        state.progress=Math.min(1,(t-i*5)/2);
        if(state.i!==i){
          state.i=i;state.phase="trial";state.point=sequence[i];
          render();M.fly({...state.point,zoom:1},2060);
        }else if(state.progress<1)M.paint();
      }else if(t<28){
        const i=Math.floor((t-15)*8/13);
        if(state.phase!=="grid"||state.i!==i){
          state.i=i;state.phase="grid";state.point=steps[i].p;state.cut=steps[i].cut;
          render();M.fly({...state.point,zoom:1+(close().zoom-1)*i/7},full?1320:790);
        }
      }else if(t<34){
        if(state.phase!=="answer"){
          M.fly(close(),0);state.phase="answer";render();
        }
      }else{
        const i=Math.min(3,Math.floor((t-34)/4));
        if(state.phase!=="water"||state.water.chosen!==i){
          state.phase="water";state.water.chosen=i;
          for(let j=0;j<=i;j++)state.water.seen.add(j);
          M.fly(close(),0);render();
        }
      }
      frame=requestAnimationFrame(tick);
    }
    tick(t0);
  }
  addEventListener("keydown",e=>{
    if(document.querySelector("dialog[open]")||e.ctrlKey||e.altKey||e.metaKey)return;
    if(e.key==="Escape"&&replay)stop();
    if(/^[123]$/.test(e.key))change(+e.key-1);
  });
  function route(){
    const key=location.hash.slice(1);
    if(key==="demo"){play(true);return}
    if(key==="samples"&&survey.log>=0){
      survey.log=-1;change(2,true);M.fly(close(),0);return;
    }
    if(key==="free"&&solution){
      solution=false;free=null;change(1,true);M.fly(M.start,0);return;
    }
    if(key==="pearl"){free=null;solution=false;change(1,true);M.fly(pearl,0)}
    else if(key==="log"){survey.log=0;change(2,true);M.fly(target(),0)}
    else if(key==="nemo"){solution=true;free=null;change(1,true);M.fly(close(),0)}
    else change(Math.max(0,hashes.indexOf(key)),true);
  }
  addEventListener("hashchange",route);
  M.resize();
  if(stage.dataset.ready)route();
  else addEventListener("earthready",route,{once:true});
})();
