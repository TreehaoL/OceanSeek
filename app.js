(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const M=SeaMap, {format,coord}=M, {nemo,islands,samples,query}=OSGeo;
  const stage=$("stage"), panel=$("panel"), tabs=[...document.querySelectorAll("[data-goto]")];
  const hashes=["explore","algorithm","samples","atlas"];
  const pearl={lat:22.15,lon:113.79,zoom:51};
  const small=()=>stage.clientWidth<=800;
  const close=()=>({...nemo,zoom:small()?1.46:1.75});
  const focus=p=>({...p,zoom:Math.min(8,Math.max(1.1,4000/p.shore.km))});
  const game=()=>({shots:[],selected:-1,draft:null,compare:false,round:null});
  const S=OSSolver, ocean=OSSurvey;
  let g=game(), free=null, solution=false;
  let scene=0, detail=null, views=[], replay=null, frame=0, expand=null;
  const solving=()=>scene===1&&!solution&&!replay;
  const shot=p=>({...p,shore:query(p.lat,p.lon)});
  const draft=p=>OSGeo.canQuery(p.lat,p.lon)?shot(p):{...p,shore:{pending:true}};
  let measuring=null;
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
  function historyLink(){
    if(g.draft)return "";
    const current=g.round?'<span>本局 <b>'+g.round.score+'</b> 分</span>':"";
    const best=OSHistory.best;
    const record=best?'<span>最高 '+best.score+' 分</span>':"";
    const board=OSBoard.enabled?btn("board",g.round?"提交上榜":"课堂榜","ob-link"):"";
    return '<div class="ob-entry">'+current+(current&&board?"":record)+btn("records","历史分数","ob-link")+board+'</div>';
  }
  function challenge(){
    const n=g.shots.length, p=active(), d=g.draft;
    if(d){
      if(d.shore.waiting||d.shore.failed){
        return heading("第 "+(n+1)+" 次选点",d.shore.failed?"海岸线加载失败":"正在测距",
          d.shore.failed?"落点已保留，可以重新加载。":"首次测距要下载完整海岸线。")+
          '<div class="coords">'+coord(d)+'</div>'+scores()+
          (d.shore.failed?act("commit","重试",btn("clear","取消")):act("clear","取消"));
      }
      const land=d.shore.land;
      return heading("第 "+(n+1)+" 次选点",land?"这里是陆地":"确认落点",land?"把橙点拖到海里，次数照旧。":"按住光点可以拖动，也可以直接点另一片海。")+
        '<div class="coords">'+coord(d)+'</div>'+scores()+(land?act("clear","重新选点"):act("commit","确定落点",btn("clear","取消")));
    }
    if(!p){
      return heading(n?"还剩 "+(3-n)+" 次机会":"反向图寻",n?"选择下一个点":"寻找离岸<br>最远的海",
        n?"转一转地球，找一片比上次更远的海。":"在海上选三个点，离岸越远，分数越高。只取最高分，小岛也算陆地。")+
        scores()+act("center","选准星位置",btn("random","随机转一转"));
    }
    if(n===3&&g.compare){
      const diff=nemo.km-Math.round(leader().shore.km);
      return heading("本局最佳 · 第 "+(g.shots.indexOf(leader())+1)+" 次",diff>0?"还差 "+format(diff)+" km":"找到了！",diff>0?"你的落点离岸 "+distance(leader())+" 公里。尼莫点离最近的陆地约 2,688 公里。":"你找到了尼莫点附近的海！离岸距离约 2,688 公里。")+
        '<div class="keys"><span>你的落点</span><span>尼莫点</span></div>'+scores()+
        act("solve","查看搜索过程",btn("again","再来一局"));
    }
    const diff=g.selected?Math.round(p.shore.km)-Math.round(g.shots[g.selected-1].shore.km):0;
    const near=OSDetail.nearest(p.shore.lat,p.shore.lon);
    const where=near&&near.km<50?"圆碰到了"+near.name+"附近的海岸。":"沿着虚线走，橙点就是最近的岸。";
    const compare=g.selected?(diff?"比上次"+(diff>0?"远 ":"近 ")+format(Math.abs(diff))+" 公里。":"和上次一样远。"):"";
    return heading("第 "+(g.selected+1)+" 次落点"+(n===3?" · 本局结束":""),"离岸 "+distance(p)+" km",(n===3?"本局最远 "+distance(leader())+" 公里。":compare)+where)+
      '<div class="coords">'+coord(p)+'</div>'+scores()+
      act(n===3?"compare":"next",n===3?"对比尼莫点":"继续选点",btn("shore","看最近的岸"));
  }
  function atlas(){
    return heading("地图测距",!free?"沿岸探索":free.shore.land?"这里是陆地":"离岸距离",
      !free?"点击海面测量离岸距离。用放大镜查找城市、岛屿或坐标。":free.shore.land?"沿着海岸找一找，在水面上点一下。":"换一个位置试试。")+
      (!free||free.shore.land?'<div class="coords">'+coord(free||M.center())+'</div>':results(free))+
      act("game","回到挑战",free&&!free.shore.land?btn("shore","看最近的岸"):btn("find","查找地点"));
  }
  function answer(){
    return heading("南太平洋 · 海洋难抵极","尼莫点","从这里出发，往北有两座小岛，往南有一座。到三座岛的距离几乎一样。")+
      stat("到最近的陆地约",format(nemo.km),"km","48°52.6′S　123°23.6′W",replay?"":small()?"轻点岛名，看看当地的塑料污染记录。":"鼠标移到岛名上可看污染记录，点击可放大。")+
      (replay?"":act("survey","查看圆内的水样",btn("solve","重算一遍")));
  }
  function panelContent(){
    if(replay){
      if(replay.phase==="trial")return heading("反向图寻 · 第 "+(replay.i+1)+" 次落点",["南海","印度洋","太平洋"][replay.i],"从落点往外画圆，直到碰到陆地。")+results(replay.point);
      if(replay.phase==="grid")return S.html(replay.i);
      if(replay.phase==="answer")return answer();
      return ocean.panel();
    }
    if(detail){
      const a=detail.location, near=detail.near;
      return heading(detail.island?"离尼莫点最近的三座岛之一":"最近的岸",detail.island?a.name:"从这里上岸",
        detail.island?a.en:near?"从橙点到"+near.name+"的地图标记约 "+format(near.km)+" 公里。":"橙点标出了离你最近的岸边。")+
        '<div class="coords">'+coord(a)+'</div>'+act("back",detail.island?"回到尼莫点":"回到落点",btn("find","查找地点"));
    }
    return [()=>challenge()+historyLink(),solution?answer:()=>S.html(),()=>ocean.panel(),atlas][scene]();
  }
  function finish(){
    S.stop();solution=true;render();address();M.fly(close(),1050);
  }
  function render(){
    const mode=replay?replay.phase==="trial"?0:replay.phase==="water"?2:1:scene;
    stage.dataset.scene=mode;
    stage.toggleAttribute("data-replay",!!replay||solving());
    stage.toggleAttribute("data-film",!!replay);
    M.locked=!!replay||solving();
    panel.innerHTML=panelContent();
    panel.classList.toggle("score",!replay&&!detail&&!scene&&!g.draft&&!!active());
    tabs.forEach((tab,i)=>tab.setAttribute("aria-pressed",i===mode));
    $("play").setAttribute("aria-pressed",!!replay);
    $("play").querySelector("span").textContent=replay?"退出演示":"演示";
    $("aim").hidden=!!(detail||replay||scene===2||scene===1||scene===0&&(active()||g.draft)||scene===3&&free);
    $("meta").textContent=mode===2?"NOAA NCEI 0170967　/　Tanhua 等，2020":"NASA Blue Marble　/　Natural Earth";
    OSAtlas.sync(mode===2);
    $("legend").textContent=replay?"Esc 退出回放":mode===2?ocean.legend():mode===1?solution?"查看小岛　·　点海面测距":"按步骤查看搜索过程":"拖动旋转　·　滚轮缩放　·　点击选点";
    if(solving())S.bind(panel,finish);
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
  function nemoLayer(a){
    const center=a.project(nemo), m=a.small?.85:Math.min(1.5,Math.max(1,a.w/1360));
    a.ring(nemo,nemo.km);
    a.dot(center,a.white,4,true);
    a.label(center,"尼莫点",0,-32*m);
    islands.forEach((island,i)=>{
      const p=a.project(island), visit=replay?null:()=>showIsland(island);
      a.line(center,p,"#b6fff59c",true);
      a.dot(p,a.sea,a.small?3:4,false,visit);
      a.label(p,island.name,[-50,50,0][i]*m,(i===2?27:-26)*m,visit,"island");
    });
  }
  M.overlay=a=>{
    const shore=scene===3?free?.shore:scene===0&&!g.compare&&!g.draft?active()?.shore:null;
    window.OSIslands?.context({detail,shore:detail?null:shore});
    if(replay){
      if(replay.phase==="trial")pointLayer(a,replay.point,replay.progress);
      else if(replay.phase==="grid")S.draw(a,replay.i);
      else if(replay.phase==="answer")nemoLayer(a);
      else ocean.overlay(a);
      return;
    }
    if(detail){
      const p=a.project(detail.location);
      a.dot(p,a.gold,4,true);
      a.label(p,detail.island?detail.location.name:"最近陆地",0,-32);
    }else if(scene===2)ocean.overlay(a);
    else if(solving())S.draw(a);
    else if(scene===1)nemoLayer(a);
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
    if(scene===2)return ocean.target();
    if(scene===1)return solution?close():S.camera(S.index);
    if(scene===0&&g.compare)return compareView();
    if(scene===0&&g.draft)return {...g.draft,zoom:Math.min(5,M.view.zoom)};
    const p=active();
    return p&&!p.shore.land?focus(p):M.start;
  }
  M.fit=()=>{if(!replay)M.fly(target())};
  M.draft=()=>scene===0&&!replay&&!detail&&g.draft;
  M.moveDraft=p=>{
    g.draft=draft(p);
    const coords=panel.querySelector(".coords");
    if(coords)coords.textContent=coord(p);
  };
  M.dropDraft=()=>{
    if(g.draft?.shore.pending)resolveDraft(g.draft);
    render();
  };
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
    if(replay)return;
    if(scene===2){OSAtlas.pick(p);return}
    expand=null;
    if(!scene){
      if(g.shots.length===3)return;
      detail=null;g.draft=draft(p);render();
      if(g.draft.shore.pending)resolveDraft(g.draft);
    }else{
      measuring=null;
      if(!OSGeo.canQuery(p.lat,p.lon)){
        measuring=p;
        panel.innerHTML=heading("地图测距","正在测距","首次测距要下载完整海岸线。")+
          '<div class="coords">'+coord(p)+'</div>';
        OSGeo.loadShore().then(()=>{if(measuring===p)M.pick(p)}).catch(()=>{
          if(measuring===p)panel.innerHTML=heading("地图测距","海岸线加载失败","请再点一次海面。");
        });
        return;
      }
      scene=3;solution=false;detail=null;address();
      free=shot(p);
      if(free.shore.land||M.view.zoom>3)render();else reveal(free);
    }
  };
  function resolveDraft(point){
    if(point.shore.loading)return;
    point.shore.loading=true;
    OSGeo.loadShore().then(()=>{
      if(point!==g.draft)return;
      const {lat,lon}=point;
      g.draft=shot({lat,lon});
      if(point.shore.waiting&&!g.draft.shore.land)commit();
      else if(!scene&&!replay&&!detail)render();
    }).catch(()=>{
      if(point!==g.draft)return;
      point.shore={pending:true,failed:true};
      if(!scene&&!replay&&!detail)render();
    });
  }
  function commit(){
    if(!g.draft||g.draft.shore.land||g.shots.length>=3)return;
    if(g.draft.shore.pending){
      Object.assign(g.draft.shore,{waiting:true,failed:false});
      render();resolveDraft(g.draft);return;
    }
    const p=g.draft;
    g.selected=g.shots.push(p)-1;
    g.draft=null;
    if(g.shots.length===3)g.round=OSHistory.save(g.shots);
    if(!scene&&!replay&&!detail)reveal(p);
    else views[0]=focus(p);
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
  function change(n,instant=false,variant=""){
    measuring=null;
    if(replay)stop();
    S.stop();M.cancel();
    views[scene]=detail?null:{...M.view};
    detail=null;expand=null;scene=n;
    solution=n===1&&variant==="answer";
    if(n===2)ocean.reset(variant==="near"?"nemo":variant||"story");
    if(solving())S.reset();
    render();
    if(!solving())M.fly(n===0&&views[0]?views[0]:target(),instant?0:760);
    address();
  }
  function address(){
    const hash=replay?"demo":scene===1&&solution?"nemo":scene===2?ocean.route:hashes[scene];
    try{history.replaceState(null,"","#"+hash)}catch{}
  }
  const actions={
    records:()=>OSHistory.open(),
    board:()=>OSHistory.open(true,"board"),
    center:()=>M.pick(M.center()),
    random:()=>M.fly({lat:Math.random()*112-56,lon:Math.random()*360-180,zoom:1},950),
    commit,clear:()=>{g.draft=null;render()},
    next:()=>{g.selected=-1;expand=null;render();M.fly({...M.center(),zoom:1})},
    again:()=>{g=game();expand=null;render();M.fit()},
    compare:()=>{g.compare=true;expand=null;render();M.fit()},
    back:()=>{detail=null;render();M.fit()},
    survey:()=>change(2),game:()=>change(0),shore:showShore,
    notes:()=>$("notes").showModal(),solve:()=>change(1),
    find:findPlaces
  };
  panel.onclick=e=>{
    const id=e.target.closest("[data-act]")?.dataset.act;
    if(!id)return;
    if(actions[id])actions[id]();
    else if(id.startsWith("view"))review(+id.slice(-1));
  };
  tabs.forEach((tab,i)=>tab.onclick=()=>change(i));
  $("home").onclick=e=>{e.preventDefault();change(0);M.fly(M.start)};
  $("info").onclick=actions.notes;
  $("play").onclick=()=>replay?stop():play();
  $("full").onclick=async()=>{
    if(document.fullscreenElement)await document.exitFullscreen();else await stage.requestFullscreen();
  };
  function visit(place){
    $("places").close();
    detail=null;
    if(place.name==="尼莫点"){change(1,false,"answer");return}
    free=null;
    if(scene!==0||g.shots.length===3)change(3,true);
    if(scene===0)g.draft=null;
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
      if(e.target!==dialog)return;
      const box=dialog.getBoundingClientRect();
      if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)dialog.close();
    });
  }
  function stop(){
    if(!replay)return;
    cancelAnimationFrame(frame);M.cancel();
    Object.assign(M.view,replay.restore);
    if(scene===2&&replay.touchedSurvey)ocean.reset("story");
    replay=null;
    $("time").style.width="0";
    render();address();
    if(scene===2)M.fit();
  }
  function play(){
    if(replay)return;
    measuring=null;
    OSLoad.script("./geo/surface-data.js").catch(()=>{});
    S.stop();M.cancel();expand=null;
    const state=replay={restore:{...M.view},phase:"",i:-1};
    Object.assign(M.view,M.start);address();
    const sequence=[{lat:14,lon:115},{lat:-13,lon:85},{lat:1,lon:-145}].map(shot);
    const t0=performance.now();
    function tick(now){
      const t=Math.max(0,(now-t0)/1000);
      if(t>=52){stop();return}
      $("time").style.width=(t/52*100)+"%";
      if(t<15){
        const i=Math.floor(t/5);
        state.progress=Math.min(1,(t-i*5)/2);
        if(state.i!==i){
          state.i=i;state.phase="trial";state.point=sequence[i];
          render();M.fly({...state.point,zoom:1},2060);
        }else if(state.progress<1)M.paint();
      }else if(t<28){
        const i=t<18?0:t<21.5?1:t<25?3:5;
        if(state.phase!=="grid"||state.i!==i){
          state.i=i;state.phase="grid";render();
          M.fly(S.camera(i),720);
        }
      }else if(t<34){
        if(state.phase!=="answer"){
          state.phase="answer";render();M.fly(close(),850);
        }
      }else{
        const i=t<42?-2:t<48?Math.floor((t-42)/1.5):-1;
        if(state.phase!=="water"||state.i!==i){
          state.phase="water";state.touchedSurvey=true;state.i=i;
          ocean.reset(i===-2?"story":i<0?"circle":"nemo",Math.max(0,i));
          render();M.fly(ocean.target(),i===-2?780:0);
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
    const url=new URL(location.href);
    const key=location.hash.slice(1)||url.searchParams.get("p")||"";
    // A query link survives Office's separate handling of hyperlink fragments.
    if(url.searchParams.has("p")){
      url.searchParams.delete("p");
      try{history.replaceState(null,"",url)}catch{}
    }
    if($("notes").open)$("notes").close();
    if($("places").open)$("places").close();
    if(!OSField.has(key))OSField.close();
    if(key!=="history"&&key!=="board")OSHistory.close();
    if(key!=="recycle")OSRecycle.close();
    if($("sv-lab").open)$("sv-lab").close();
    if(key==="demo"){play();return}
    if(OSField.has(key)){
      change(0,true);
      history.replaceState(null,"","#"+key);
      OSField.open(key);
    }else if(key==="history"||key==="board"){
      change(0,true);
      OSHistory.open(false,key);
    }else if(key==="recycle"){
      change(0,true);
      OSRecycle.open();
      history.replaceState(null,"","#recycle");
    }else if(key==="size"||key==="count"){
      change(2,true,"near");
      ocean.openLab(key);
    }
    else if(key==="pearl"){free=null;change(3,true);M.fly(pearl,0)}
    else if(key==="plastic"){change(2,true,"global");ocean.showScale()}
    else if(key==="distribution")change(2,true,"global");
    else if(["log","circle","stations"].includes(key))change(2,true,key);
    else if(key==="near")change(2,true,"near");
    else if(key==="prune"||key==="divide"){
      change(1,true);
      S.seek(key==="prune"?1:3,0);
      history.replaceState(null,"","#"+key);
    }
    else if(key==="free")change(1,true);
    else if(key==="nemo")change(1,true,"answer");
    else change(Math.max(0,hashes.indexOf(key)),true);
  }
  addEventListener("hashchange",route);
  M.resize();
  if(stage.dataset.ready)route();
  else addEventListener("earthready",route,{once:true});
})();
