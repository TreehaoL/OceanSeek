// Tanhua et al. (2020), S1 Table. All statistics use the records with positions.
(() => {
  "use strict";
  const M=window.SeaMap, atlas=window.OSAtlas, {observations:all,samples:near,nemo}=window.OSGeo;
  const $=id=>document.getElementById(id);
  const stage=$("stage"), host=$("panel");
  const active=()=>stage.dataset.scene==="2"&&!stage.hasAttribute("data-replay");
  const positive=all.filter(s=>s.conc>0).length;
  const number=n=>String(n).padStart(2,"0");
  const fmt=n=>Math.round(n).toLocaleString("en-US");
  const date=s=>s.date.replaceAll("-",".");
  const maxId=all.reduce((a,s,j)=>s.conc>all[a].conc?j:a,0);
  const list=()=>local?near:all;
  const current=()=>list()[chosen];
  const action=(id,str,cls="")=>'<button type="button" data-sv="'+id+'" class="'+cls+'">'+str+'</button>';
  const value=s=>'<span class="sv-val">'+s.conc+' <small>± '+s.error+'</small></span> 粒 / 立方米';
  const lab=document.createElement("dialog");
  lab.id="sv-lab";lab.setAttribute("aria-label","微塑料观察台");
  document.body.append(lab);
  const shore=near.map(s=>OSGeo.query(s.lat,s.lon));
  const remote=shore.filter((p,i)=>p.km>2000&&near[i].conc>0).length;
  let local=false,story=false,chosen=-1,mode="count",size=0,numbered=false;
  let revealAt=0,strokeFrame=0,route="samples";
  let scaleGlobe, animation=0, mass=75;
  const equator=40075;
  const scaleCanvas=document.createElement("canvas");
  const scaleResize=new ResizeObserver(drawPlanet);
  function stopScale() {
    cancelAnimationFrame(animation);
    scaleResize.disconnect();
  }

  function reset(where="story",i=0) {
    stopScale();
    cancelAnimationFrame(strokeFrame);
    route=({nemo:"near",global:"distribution",story:"samples"})[where]||where;
    atlas.reset(where,i);
    if(lab.open)lab.close();
    story=where==="story";
    local=story||where==="nemo";
    revealAt=story&&!matchMedia("(prefers-reduced-motion: reduce)").matches?performance.now()+420:0;
    chosen=local?Math.max(0,Math.min(near.length-1,i)):-1;
    size=0;mode="count";numbered=false;
  }
  function target() {
    if(atlas.showing())return atlas.target();
    if(local)return {...nemo,zoom:1.93};
    if(current())return {...current(),zoom:1.45};
    return {lat:-5,lon:-28,zoom:1};
  }
  function legend() {
    if(atlas.showing())return atlas.legend();
    if(story)return "点击橙点查看水样　·　橙线连接平均采水位置和最近的岸";
    return local?"点击编号查看样本":"点击采水点查看浓度　　● 检出　○ 记录为零";
  }

  function chips() {
    return '<div class="sv-chips">'+near.map((s,i)=>'<button type="button" data-sv="point:'+i+
      '" aria-pressed="'+(i===chosen)+'" aria-label="第 '+(i+1)+' 份样本">'+number(i+1)+'</button>').join("")+'</div>';
  }
  function sampleNav() {
    const label="样本 "+number(chosen+1);
    if(!active())return '<div class="sv-nav">'+label+'</div>';
    const options=list().map((s,i)=>'<option value="'+i+'"'+(i===chosen?" selected":"")+'>'+
      number(i+1)+'　'+date(s)+'　'+s.conc+' 粒/m³</option>').join("");
    return '<div class="sv-nav">'+
      '<label>'+label+'<select id="sv-pick" aria-label="按编号查看样本">'+options+'</select></label>'+
      '<button type="button" data-sv="prev" aria-label="上一份样本">←</button>'+
      '<button type="button" data-sv="next" aria-label="下一份样本">→</button></div>';
  }
  function panel() {
    if(atlas.showing())return atlas.panel(!active());
    const s=current();
    if(story){
      return '<section class="sv sv-story"><div class="overline">尼莫点附近 · 2018 年 3 月 25 日</div>'+
        '<h1>离岸两千多公里，<br>海水里也有微塑料</h1>'+
        '<p>阿克苏诺贝尔号沿途过滤了约 '+fmt(s.liters)+' 升海水，平均采水位置距尼莫点约 '+fmt(s.km)+' 公里。</p>'+
        '<div class="sv-actions">'+action("nemo","对照四份水样　→","action")+action("global","全球分布","link")+'</div></section>';
    }
    if(!s){
      const title=all.length+" 份样本";
      const link=active()?'<button type="button" data-sv="point:0" title="按编号查看样本">'+title+'</button>':title;
      return '<section class="sv sv-world"><div class="overline">环球帆船赛 · 2017—2018</div>'+
        '<h1>海水里的微塑料</h1>'+
        '<p>图上的 '+link+'来自两艘帆船。<br>其中 <strong>'+positive+' 份</strong>检出了微塑料。</p>'+
        '<div class="sv-actions">'+action("nemo","看圆内四份　→","action")+action("global","回到分布图","link")+'</div></section>';
    }
    const heading=local?
      '<div class="overline">尼莫点周围 · 环球帆船赛</div><h1>四份水样都有微塑料</h1>'+
      '<p>其中 '+remote+' 份的采水位置离岸超过 2,000 公里。</p>':
      '<div class="overline">环球帆船赛 · '+date(s)+'</div><h1>微塑料浓度</h1>';
    const note=local?"距尼莫点 "+fmt(s.km)+" 公里　·　离岸约 "+fmt(shore[chosen].km)+" 公里":s.ship;
    return '<section class="sv sv-detail">'+heading+sampleNav()+
      '<div class="sv-metric">'+value(s)+'</div>'+
      '<div class="sv-note">'+note+(!local&&s.liters?'　·　过滤 '+s.liters+' 升':'')+'</div>'+
      '<div class="sv-actions">'+action("count","看颗粒　→","action")+action("log","全航程","link")+
      (local?action("circle","周边观测","link"):action("story","尼莫点","link"))+'</div></section>';
  }

  function refresh(ms=750) {
    if(!active())return;
    host.innerHTML=panel();
    try{history.replaceState(null,"","#"+route)}catch{}
    $("legend").textContent=legend();
    atlas.sync(true);
    M.paint();
    if(ms!=null)M.fly(target(),ms);
  }
  function inspect(i,focus) {
    if(!active()||!list()[i])return;
    if(story)reset("nemo",i);
    chosen=i;
    refresh(local?null:680);
    if(focus)host.querySelector(focus)?.focus({preventScroll:true});
  }
  function marker(a,s,i) {
    const p=a.project(s);
    if(!a.visiblePoint(p))return;
    const selected=chosen===i, pen=a.pen;
    const k=Math.min(1.42,Math.max(.8,a.r/a.zoom/310));
    const sz=local?(a.small?3.3:5):k*(selected?5.6:3.85);
    a.dot(p,selected?a.gold:"#ffdfa5",sz,false,()=>inspect(i));
    if(!s.conc) {
      pen.fillStyle="#0a2940";pen.beginPath();pen.arc(p.x,p.y,sz*.54,0,2*Math.PI);pen.fill();
    }
    if(selected) {
      pen.beginPath();pen.arc(p.x,p.y,sz+(a.small?4:6),0,2*Math.PI);
      pen.lineWidth=1.45;pen.strokeStyle="#fffaf3";pen.stroke();
    }
  }
  // Use the same nearest-coast calculation as the game, now at the sample position.
  function sampleToLand(a) {
    const s=current(), coast=shore[chosen], pen=a.pen;
    const start=a.project(s),end=a.project(coast);
    const t=revealAt?Math.max(0,Math.min(1,(performance.now()-revealAt)/1050)):1;
    if(t<1){
      cancelAnimationFrame(strokeFrame);
      strokeFrame=requestAnimationFrame(()=>{if(stage.dataset.scene==="2"&&story)M.paint()});
    }
    const rad=Math.PI/180;
    const vec=p=>[Math.cos(p.lat*rad)*Math.cos(p.lon*rad),Math.cos(p.lat*rad)*Math.sin(p.lon*rad),Math.sin(p.lat*rad)];
    const u=vec(s),v=vec(coast);
    function along(step) {
      const [x,y,z]=u.map((val,i)=>val+step*(v[i]-val));
      return a.project({lat:Math.atan2(z,Math.hypot(x,y))/rad,lon:Math.atan2(y,x)/rad});
    }
    pen.beginPath();
    let last=start;
    for(let i=0;i<=40;i++){
      const p=along(t*i/40);
      if(p.z>0&&last.z>0)pen.lineTo(p.x,p.y);
      else pen.moveTo(p.x,p.y);
      last=p;
    }
    pen.lineWidth=a.small?1.7:2.2;
    pen.strokeStyle=a.gold;pen.stroke();
    if(t<1)a.dot(last,a.gold,3);
    else a.dot(end,a.gold,4);
    if(story){
      const center=a.project(nemo);
      a.line(center,start,"#ffffff99",true);
      a.dot(center,a.white,4);
      a.label(center,"尼莫点",a.small?-24:-14,-28);
      marker(a,s,chosen);
      const inspectSample=active()?()=>inspect(0):null;
      a.label(start,"采水位置",a.small?49:71,a.small?-14:-15,inspectSample,"coast sample-station");
      if(t===1){
        a.label(along(.54),fmt(coast.km)+" km",a.small?-53:-67,3,null,"distance-tag");
        a.label(end,"最近陆地",a.small?-55:0,a.small?13:25);
      }
    }
  }
  function overlay(a) {
    if(atlas.showing())return atlas.overlay(a);
    a.pen.save();
    if(local) {
      a.ring(nemo,nemo.km,a.sea,"0a");
      for(const island of OSGeo.islands)a.dot(a.project(island),a.sea,a.small?2.6:3.7);
      sampleToLand(a);
      if(story){a.pen.restore();return}
      const center=a.project(nemo);
      a.dot(center,a.white,4.5);
      a.label(center,"尼莫点",0,-31,null,"");
      near.forEach((s,i)=>marker(a,s,i));
      const k=a.small?.69:1;
      near.forEach((s,i)=>{
        const p=a.project(s);
        const x=[58,56,-53,18][i]*k, y=[-31,51,40,42][i]*k;
        a.label(p,number(i+1),x,y,()=>inspect(i),"sample"+(chosen===i?" selected":""));
      });
    } else {
      all.forEach((s,i)=>{if(i!==chosen)marker(a,s,i)});
      if(current())marker(a,current(),chosen);
    }
    a.pen.restore();
  }

  function cube(s) {
    const n=s.conc, cols=Math.max(3,Math.ceil(Math.sqrt(n))), rows=Math.ceil(n/cols)||1;
    const step=386/cols,dy=386/rows;
    const size=Math.min(11,step*.29),font=Math.min(15,step*.46);
    let dots="";
    for(let i=0;i<n;i++) {
      const x=83+step*(.5+i%cols+Math.sin(i*19)*.105);
      const y=119+dy*(.5+Math.floor(i/cols)+Math.cos(i*1.88)*.102);
      const circle='<circle r="'+Math.min(14,step*.45)+'" fill="#ffbd75"/>';
      const text='<text y="'+font*.35+'" style="fill:#271907;font:'+font+'px Consolas, monospace" text-anchor="middle">'+(i+1)+'</text>';
      dots+='<g class="sv-grain" transform="translate('+x+' '+y+')">'+
      '<path transform="scale('+size/10+') rotate('+(i*37)+')" d="M-10 -3L-3 -10 9 -7 10 2 4 10 -7 7Z" fill="#ffac59" stroke="#ffe4b6" stroke-width=".95"/>'+circle+text+'</g>';
    }
    return '<svg class="sv-cube'+(numbered?" sv-numbered":"")+'" viewBox="0 0 650 590" role="img" aria-label="按每立方米浓度折算的 '+n+' 个橙点"><defs>'+
      '<linearGradient id="sv-fluid" x2=".2" y2="1"><stop stop-color="#197590"/><stop offset="1" stop-color="#093351"/></linearGradient>'+
      '<pattern id="sv-net" width="38.6" height="38.6" patternUnits="userSpaceOnUse"><path d="M0 38.6V0H38.6" stroke="#deffff" stroke-opacity=".16" fill="none"/></pattern></defs>'+
      '<g stroke="#95daea" stroke-width="1.5" stroke-linejoin="round">'+
      '<path d="M83 119L189 49H575L469 119Z" fill="#2f7b91"/><path d="M469 119L575 49V435L469 505Z" fill="#17607c"/>'+
      '<path d="M83 119H469V505H83Z" fill="url(#sv-fluid)"/><path d="M83 119H469V505H83Z" fill="url(#sv-net)"/>'+
      '<path d="M83 119H469L575 49M469 119V505" stroke="#defdff" stroke-width="2.4" fill="none"/>'+
      '<path d="M83 524V540M469 524V540M83 532H469M58 119H74M58 505H74M66 119V505" fill="none"/></g>'+
      '<text x="276" y="565" text-anchor="middle">1 米</text><text x="30" y="318" text-anchor="middle">1 米</text>'+
      '<text x="542" y="116" transform="rotate(-34 542 116)">1 米</text><text x="330" y="92" text-anchor="middle">1 立方米 = 1,000 升</text>'+dots+'</svg>';
  }

  function lens() {
    return `<svg viewBox="0 0 650 590" aria-label="同一比例下的铅芯和三种大小的微塑料碎片">
  <defs>
   <radialGradient id="sv-lens" cx=".54" cy=".53" r=".54"><stop stop-color="#154b69"/><stop offset=".82" stop-color="#0a324e"/><stop offset=".93" stop-color="#206483"/><stop offset=".965" stop-color="#517e92"/><stop offset="1" stop-color="#082239"/></radialGradient>
   <linearGradient id="sv-steel"><stop stop-color="#526874"/><stop offset=".16" stop-color="#9faeb1"/><stop offset=".29" stop-color="#effaff"/><stop offset=".42" stop-color="#9caeb6"/><stop offset=".79" stop-color="#263c4d"/><stop offset=".94" stop-color="#7b94a3"/><stop offset="1" stop-color="#405768"/></linearGradient>
   <linearGradient id="sv-graphite"><stop stop-color="#1a2529"/><stop offset=".19" stop-color="#525d64"/><stop offset=".36" stop-color="#394756"/><stop offset=".86" stop-color="#0e1c26"/><stop offset="1" stop-color="#233345"/></linearGradient>
   <linearGradient id="sv-amber" x2=".6" y2="1"><stop stop-color="#ffdd98"/><stop offset=".45" stop-color="#ffb456"/><stop offset="1" stop-color="#e66b2c"/></linearGradient>
   <pattern id="sv-net" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M0 20V0H20" stroke="#a0e7fb" stroke-opacity=".115" fill="none"/></pattern>
   <clipPath id="sv-disc"><circle cx="325" cy="295" r="262"/></clipPath>
   <filter id="sv-glimmer" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="6" result="glow"/><feMerge><feMergeNode in="glow"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <circle cx="325" cy="295" r="286" stroke="#74c4de" fill="none" opacity=".36"/>
  <g id="sv-ticks" stroke="#98d4e4"/>
  <circle cx="325" cy="295" r="266" fill="url(#sv-lens)" stroke="#a8deef" stroke-width="1.5"/>
  <g clip-path="url(#sv-disc)">
   <path d="M0 0H650V590H0Z" fill="url(#sv-net)"/>
   <g id="sv-dust"/>
   <path d="M118 337H548" stroke="#b9e9ed" stroke-dasharray="4 5" opacity=".62"/>
   <path d="M132 148H232V324L222 337H143L132 326Z" fill="url(#sv-graphite)" stroke="#728594"/>
   <path d="M108 -5H256V184L245 205H119L108 184Z" fill="url(#sv-steel)"/>
   <path d="M108 183H256M108 173H256M119 205H245" fill="none" stroke="#091f30" stroke-width="3" opacity=".55"/>
   <path d="M150 213V315M158 214V323M210 213V308" stroke="#fff" opacity=".11" stroke-width="1.3"/>
   <path d="M133 270V290M232 270V290M133 280H232" stroke="#fcfcfb" stroke-width="1.5"/>
   <path d="M246 151H280L302 130H360" stroke="#cdeefa" fill="none"/>
   <text x="310" y="115">自动铅笔芯</text>
   <text x="182" y="379" text-anchor="middle" class="measure">0.5</text>
   <g id="sv-chips"></g>
   <g id="sv-ruler" transform="translate(213 425)"></g>
   <text x="325" y="478" text-anchor="middle" fill="#d3f0ff">单位：毫米</text>
  </g>
 </svg>`;
  }
  function fragments() {
    const series=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join("");
    $("sv-ticks").innerHTML=series(120,i=>'<path transform="rotate('+i*3+' 325 295)" d="M325 10v'+(i%5?5:12)+'" opacity="'+(i%5?.48:1)+'"/>');
    $("sv-dust").innerHTML=series(135,i=>'<circle cx="'+(i*197%600)+'" cy="'+(i*i*41%560)+'" r="'+(.42+i%4*.34)+'" fill="#c6ffff" opacity="'+(.035+i%7*.022)+'"/>');
    $("sv-ruler").innerHTML='<path d="M0 0H224" stroke="#a5d4df"/>'+series(12,i=>'<path d="M'+i*20+' 0v'+(i%5?7:14)+'" stroke="#d1f5ff"/>');
    $("sv-chips").innerHTML=[20,60,100].map((w,i)=>{
     const x=[286,365,484][i];
     return '<g class="sv-particle"><g transform="translate('+(x-w/2)+' '+(337-w*.82)+') scale('+(w/100)+')"><path d="M0 34L20 4 56 0 65 11 93 16 100 47 74 71 34 82 9 66Z" fill="url(#sv-amber)"/><path d="M0 34L20 4 56 0 32 39Z M74 71L100 47 93 16 77 44Z" fill="#fff0be" opacity=".55"/><path d="M9 66L32 39 77 44 34 82Z" fill="#ae4b23" opacity=".26"/></g><path d="M'+(x-w/2)+' 343v9m0 -5h'+w+'m0 -4v9" stroke="#ffe2b9" fill="none"/><text class="measure" x="'+x+'" y="379" text-anchor="middle">0.'+(1+2*i)+'</text></g>';
    }).join("");
    lab.querySelectorAll(".sv-particle").forEach((el,i)=>{
      el.dataset.sv="size:"+i;
      el.classList.toggle("sv-selected",i===size);
    });
  }

  function countView(s) {
    let content='<div class="sv-over">样本 '+number(chosen+1)+'　/　'+list().length+'　·　距尼莫点 '+fmt(s.km)+' 公里</div>'+
      '<h2>每立方米的微塑料粒数</h2>'+
      (local?chips():'<div class="sv-step">'+action("prev","← 上一份")+'<span>'+date(s)+'</span>'+action("next","下一份 →")+'</div>')+
      '<div class="sv-metric">'+value(s)+'</div><p>± 表示论文报告的不确定度。</p>';
    if(s.liters) {
      content+='<div class="sv-volume"><div>实际过滤水量<strong>'+s.liters+' 升</strong></div><div>换成 500 毫升装<strong>约 '+fmt(s.liters*2)+' 瓶</strong></div></div>'+
        '<p>按过滤水量折算</p>'+
        '<b>'+s.conc+' × '+s.liters+' ÷ 1,000 ≈ '+(s.conc*s.liters/1000).toFixed(2)+' 粒</b>'+
        '<p>按浓度估算的粒数，非滤网上的原始计数。</p>';
    } else content+='<p>公开数据表中这条记录缺少过滤水量，图中仅展示每立方米的浓度估计值。</p>';
    return '<div>'+content+'</div><figure>'+cube(s)+'<figcaption>'+
      (s.conc?'橙点按每立方米浓度折算，大小为示意。'+action("numbers",numbered?"隐藏编号":"显示编号"):
        '这份样本报告的浓度为 0 粒/立方米。')+'</figcaption></figure>';
  }
  function sizeView() {
    return '<div><div class="sv-over">环球帆船赛 · 滤网里的微塑料</div>'+
      '<h2>微塑料的大小</h2>'+
      '<p>这次研究检测的是 0.1 至 0.5 毫米的颗粒。选一颗，和直径 0.5 毫米的自动铅笔芯比比看。</p>'+
      '<div class="sv-chips">'+["0.1","0.3","0.5"].map((v,i)=>'<button data-sv="size:'+i+'" aria-pressed="'+(size===i)+'">'+v+' mm</button>').join("")+'</div>'+
      '<div class="sv-step"><span class="sv-val">'+["1/5","3/5","1:1"][size]+'</span>'+
      ["五颗并排，刚好一根铅芯宽。","一颗约有铅芯直径的五分之三。","一颗就和铅芯一样宽。"][size]+'</div>'+
      action("count","样本浓度　→","sv-enter")+'</div>'+
      '<figure>'+lens()+'<figcaption>等比例放大示意 · 橙色表示塑料碎片</figcaption></figure>';
  }
  function scaleView() {
    const unep="https://www.unep.org/en/what-we-do/ocean-seas-and-coasts/ecosystem-degradation-pollution/plastic-pollution-marine-litter";
    const geography="https://education.nationalgeographic.org/resource/equator/";
    const rings=["#ffe2a3","#ffc879","#ffac59","#ff9148","#ff7040"].map((c,i)=>{
      const circle='<circle cx="300" cy="300" r="'+(222+15*i)+'" pathLength="1"';
      return circle+' class="sv-track"/>'+circle+' class="sv-arc" stroke="'+c+'" stroke-dasharray="1 1" stroke-dashoffset="1"/>';
    }).join("");
    return '<div class="sv-scale"><div class="sv-over">全球海洋 · 各种尺寸的塑料</div>'+
      '<h2>全球海洋塑料存量</h2>'+
      '<p>联合国环境规划署估计，海洋中约有 7,500 万至 1.99 亿吨塑料。</p>'+
      '<div class="sv-inline sv-mass"><output for="sv-mass" id="sv-tonnes"></output><span>拖动滑块换算</span></div>'+
      '<input type="range" id="sv-mass" aria-label="海洋塑料存量估计，单位百万吨" min="75" max="199" step="1" value="75">'+
      '<div class="sv-inline sv-limits">'+action("mass:75","下限 · 7,500 万吨")+action("mass:199","上限 · 1.99 亿吨")+'</div>'+
      '<div class="sv-haul"><svg viewBox="0 0 78 40" aria-hidden="true"><path d="M3 4H48V29H3Z M52 29V11H64L74 22V29H69 M55 15H62L68 21H55Z" fill="none" stroke="currentColor" stroke-width="2.3"/><path d="M7 8H44V25H7Z" fill="currentColor" opacity=".18"/><g stroke="#092035" fill="currentColor" stroke-width="2"><circle cx="15" cy="31" r="6"/><circle cx="36" cy="31" r="6"/><circle cx="62" cy="31" r="6"/></g></svg>'+
      '<span>假设每辆货车装 10 吨，车长 10 米，<br>把装满的货车首尾相接。</span></div>'+
      '<div class="sv-volume"><div>需要货车<strong id="sv-trucks"></strong></div><div>车队全长<strong id="sv-km"></strong></div></div>'+
      '<p class="sv-cite">全球存量来自 <a href="'+unep+'" target="_blank" rel="noopener">联合国环境规划署的独立估计 ↗</a><br>帆船赛样本只反映沿途的微塑料浓度。</p></div>'+
      '<figure><div id="sv-orbit" role="img" aria-label="车队绕赤道圈数示意">'+
      '<svg viewBox="0 0 600 600" aria-hidden="true"><g fill="none" stroke-width="7" transform="rotate(-90 300 300)">'+rings+
      '</g><circle id="sv-tip" r="7" fill="#fff9de"/></svg>'+
      '<div class="sv-laps">车队可绕赤道<div><span id="sv-turns"></span> 圈</div></div></div>'+
      '<figcaption>每一圈代表<a href="'+geography+'" target="_blank" rel="noopener">一个赤道周长，约 40,075 公里 ↗</a></figcaption></figure>';
  }
  function drawPlanet() {
    const disk=$("sv-orbit");
    if(!active()||!lab.open||!disk)return;
    const w=scaleCanvas.clientWidth;
    if(w)scaleGlobe.draw(7,-153,.34*w,w/2,w/2);
    disk.dataset.ready=String(!!w&&!!scaleGlobe.render);
  }
  function updateScale(v) {
    if(!active()||!lab.open||mode!=="scale")return;
    mass=v;
    const km=v*1000, laps=km/equator;
    const tonnes=v<100?fmt(v*100)+" 万吨":(v/100).toFixed(2)+" 亿吨";
    $("sv-tonnes").textContent=tonnes;
    $("sv-mass").value=v;
    $("sv-mass").setAttribute("aria-valuetext",tonnes);
    $("sv-mass").style.setProperty("--fill",100*(v-75)/124+"%");
    $("sv-trucks").textContent=fmt(v*10)+" 万辆";
    $("sv-km").textContent=fmt(km)+" 公里";
    $("sv-turns").textContent=laps.toFixed(2);
    const disk=$("sv-orbit");
    disk.dataset.value=v;
    disk.setAttribute("aria-label","车队可绕赤道约 "+laps.toFixed(2)+" 圈");
    disk.querySelectorAll(".sv-arc").forEach((c,i)=>{
      c.setAttribute("stroke-dashoffset",1-Math.max(0,Math.min(1,laps-i)));
    });
    const r=222+Math.floor(laps)*15, a=laps*2*Math.PI;
    $("sv-tip").setAttribute("cx",300+r*Math.sin(a));
    $("sv-tip").setAttribute("cy",300-r*Math.cos(a));
  }
  function startScale() {
    $("sv-orbit").prepend(scaleCanvas);
    if(!scaleGlobe) {
      scaleGlobe=new window.OceanGlobe(scaleCanvas);
      scaleGlobe.onready=drawPlanet;
    }
    scaleResize.observe(scaleCanvas);
    drawPlanet();
    $("sv-mass").oninput=e=>{cancelAnimationFrame(animation);updateScale(+e.target.value)};
    if(matchMedia("(prefers-reduced-motion: reduce)").matches){updateScale(199);return}
    const t0=performance.now();
    updateScale(75);
    const animate=()=>{
      if(!active()||!lab.open||mode!=="scale")return;
      const t=Math.min(1,Math.max(0,(performance.now()-t0-300)/1750));
      const v=Math.round(137-62*Math.cos(t*Math.PI));
      if(v!==mass)updateScale(v);
      if(t<1)animation=requestAnimationFrame(animate);
    };
    animation=requestAnimationFrame(animate);
  }
  function showScale() {
    if(!active())return;
    atlas.pause();
    mode="scale";
    showLab();
  }
  function openLab(tab) {
    mode=tab;
    showLab();
  }
  function showLab() {
    if(!active())return;
    stopScale();
    const focus=lab.contains(document.activeElement)?document.activeElement.dataset.sv:null;
    lab.setAttribute("aria-label",mode==="scale"?"全球海洋塑料存量":"微塑料观察台");
    lab.innerHTML='<div class="sv-head">'+action("scale","全球存量",mode==="scale"?"selected":"")+
      action("count","样本浓度",mode==="count"?"selected":"")+
      action("size","颗粒大小",mode==="size"?"selected":"")+action("close","返回海图 ×")+
      '</div><div class="sv-body">'+(mode==="scale"?scaleView():mode==="count"?countView(current()):sizeView())+'</div>';
    if(mode==="size")fragments();
    if(!lab.open){lab.showModal();lab.focus({preventScroll:true})}
    try{history.replaceState(null,"","#"+(mode==="scale"?"plastic":mode))}catch{}
    if(mode==="scale")startScale();
    if(focus)lab.querySelector('button[data-sv="'+focus+'"]')?.focus({preventScroll:true});
  }
  function adjacent(d) {
    const n=list().length;
    if(chosen<0)return d>0?0:n-1;
    return (chosen+d+n)%n;
  }
  function click(e) {
    if(!active())return;
    const id=e.target.closest("[data-sv]")?.dataset.sv;
    if(!id)return;
    const [cmd,arg]=id.split(":");
    if(["story","global","nemo","circle","stations","log"].includes(cmd)) {
      reset(cmd);refresh(cmd==="stations"?null:1100);
      if(!e.detail)host.querySelector(local&&!story?"#sv-pick":"button").focus({preventScroll:true});
    } else if(cmd==="point"||cmd==="prev"||cmd==="next") {
      const i=cmd==="point"?+arg:adjacent(cmd==="next"?1:-1);
      if(lab.open){chosen=i;showLab()}
      else inspect(i,cmd==="point"?(e.detail?null:"#sv-pick"):'[data-sv="'+cmd+'"]');
    } else if(cmd==="scale")showScale();
    else if(cmd==="mass") {
      cancelAnimationFrame(animation);
      updateScale(+arg);
    } else if(cmd==="count"||cmd==="size") {
      mode=cmd;
      if(arg!==undefined)size=+arg;
      if(chosen<0&&mode==="count")chosen=maxId;
      showLab();
    } else if(cmd==="numbers") {
      numbered=!numbered;
      lab.querySelector(".sv-cube").classList.toggle("sv-numbered",numbered);
      e.target.textContent=numbered?"隐藏编号":"显示编号";
    } else if(cmd==="close")lab.close();
  }
  host.addEventListener("click",click);
  host.addEventListener("change",e=>{
    if(e.target.id==="sv-pick")inspect(+e.target.value,"#sv-pick");
  });
  lab.addEventListener("click",click);
  lab.addEventListener("close",()=>{
    if(lab.open)return;
    stopScale();
    if(active())try{history.replaceState(null,"","#"+route)}catch{}
    if(active()&&current()){
      if(atlas.showing()){atlas.reset("log");route="log"}
      refresh(local?null:580);
      host.querySelector('[data-sv="count"]').focus({preventScroll:true});
    }
  });
  const key=e=>{
    if(host.querySelector(".at")&&!lab.open)return;
    if(e.target.id==="sv-pick"){e.stopPropagation();return}
    if(!active()||!["ArrowLeft","ArrowRight"].includes(e.key))return;
    if(!lab.open&&!e.target.closest("[data-sv]"))return;
    if(lab.open&&mode==="scale"&&e.target.id==="sv-mass")return;
    e.preventDefault();e.stopPropagation();
    const d=e.key==="ArrowRight"?1:-1;
    if(lab.open&&mode==="scale") {
      cancelAnimationFrame(animation);
      updateScale(Math.max(75,Math.min(199,mass+d)));
      return;
    }
    if(lab.open&&mode==="size"){size=(size+3+d)%3;showLab();return}
    const i=adjacent(d);
    if(lab.open){chosen=i;showLab()}
    else inspect(i,'[data-sv="'+(d>0?"next":"prev")+'"]');
  };
  lab.addEventListener("keydown",key);
  host.addEventListener("keydown",key);
  window.OSSurvey={panel,overlay,legend,target,reset,showScale,openLab,get route(){return route}};
})();
