// Tanhua et al. (2020), S1 Table. All statistics use the records with positions.
(() => {
  "use strict";
  const M=window.SeaMap, {observations:all,samples:near,nemo}=window.OSGeo;
  const $=id=>document.getElementById(id);
  const stage=$("stage"), host=$("panel");
  const active=()=>stage.dataset.scene==="2"&&!stage.hasAttribute("data-replay");
  const positive=all.filter(s=>s.conc>0).length;
  const warm=["#8ba9c4","#ffdc9a","#ffb052","#ff8240","#ff5141"];
  const band=n=>n===0?0:n<20?1:n<50?2:n<100?3:4;
  const number=n=>String(n).padStart(2,"0");
  const fmt=n=>Math.round(n).toLocaleString("en-US");
  const date=s=>s.date.replaceAll("-",".");
  const directions=[[-5,-28,"大西洋"],[-12,72,"印度洋"],[-16,160,"太平洋"]];
  const maxId=all.reduce((a,s,j)=>s.conc>all[a].conc?j:a,0);
  const ordered=all.map((s,i)=>i).sort((a,b)=>all[a].conc-all[b].conc);
  const list=()=>local?near:all;
  const current=()=>list()[chosen];
  const action=(id,str,cls="")=>'<button type="button" data-sv="'+id+'" class="'+cls+'">'+str+'</button>';
  const value=s=>'<span class="sv-val">'+s.conc+' <small>± '+s.error+'</small></span> 粒 / 立方米';
  const lab=document.createElement("dialog");
  lab.id="sv-lab";lab.setAttribute("aria-label","微塑料观察台");
  document.body.append(lab);
  let local=false,chosen=-1,angle=0,mode="count",size=0,numbered=false;
  let scaleGlobe, animation=0, mass=75;
  const equator=40075;
  const scaleCanvas=document.createElement("canvas");
  const scaleResize=new ResizeObserver(drawPlanet);
  function stopScale() {
    cancelAnimationFrame(animation);
    scaleResize.disconnect();
  }

  function reset(where="global",i=0) {
    stopScale();
    if(lab.open)lab.close();
    local=where==="nemo";
    chosen=local?Math.max(0,Math.min(near.length-1,i)):-1;
    angle=0;size=0;mode="count";numbered=false;
  }
  function target() {
    if(local)return {...nemo,zoom:1.93};
    if(current())return {...current(),zoom:1.45};
    const [lat,lon]=directions[angle];
    return {lat,lon,zoom:1};
  }
  function legend() {
    return local?"圆心为尼莫点　·　点击编号切换样本":"地球上每个点代表一份样本的平均采水位置";
  }

  function matrix() {
    return '<div class="sv-grid" aria-label="两艘帆船的公开记录，按原始数据顺序排列">'+
      all.map((s,i)=>{
        const title="第 "+(i+1)+" 份 · "+date(s)+" · "+s.conc+" ± "+s.error+" 粒/立方米";
        return '<button type="button" data-sv="point:'+i+'" aria-pressed="'+(i===chosen)+'" title="'+title+
         '" aria-label="'+title+'" style="--sv-color:'+warm[band(s.conc)]+'" class="'+(s.conc?"":"sv-zero")+'"></button>';
      }).join("")+'</div><div class="sv-key">'+
      ["记为 0","1–19","20–49","50–99","≥100"].map((str,i)=>'<span style="--sv-color:'+warm[i]+'">'+str+'</span>').join("")+"</div>";
  }
  function chips() {
    return '<div class="sv-chips">'+near.map((s,i)=>'<button type="button" data-sv="point:'+i+
      '" aria-pressed="'+(i===chosen)+'" aria-label="第 '+(i+1)+' 份样本">'+number(i+1)+'</button>').join("")+'</div>';
  }
  function panel() {
    const s=current();
    if(local)return '<section class="sv sv-local"><div class="overline">南太平洋 · 2018 年 3 月</div>'+
      '<h1>尼莫点附近的海水</h1><div class="sv-sub">半径 2,688 公里的圆内，四份样本都检出了微塑料。</div>'+chips()+
      '<div class="sv-station">样本 '+number(chosen+1)+'　·　距尼莫点 '+fmt(s.km)+' 公里</div>'+
      '<div class="sv-metric">'+value(s)+'</div><div class="sv-note">± 表示论文报告的不确定度</div>'+
      '<div class="sv-note sv-water">过滤 '+s.liters+' 升，约合 '+fmt(2*s.liters)+' 瓶 500 毫升的水。</div>'+
      '<div class="sv-actions">'+action("count","看颗粒示意图　→","action")+action("global","返回全航程","link")+'</div></section>';
    const focused=s?
      '<div class="sv-selection"><div class="sv-inline"><span>第 '+(chosen+1)+' 份　·　'+date(s)+'</span>'+action("global","返回概览")+'</div>'+
      '<div class="sv-inline"><span>'+value(s)+'</span>'+action("count","放大看　↗")+'</div></div>':
      '<div class="sv-directions"><span>转向</span>'+directions.map((d,i)=>action("turn:"+i,d[2])).join("")+'</div>';
    return '<section class="sv sv-world"><div class="overline">环球帆船赛 · 2017—2018</div>'+
      '<h1>'+all.length+' 份有坐标的样本</h1><div class="sv-main"><strong>'+positive+
      '</strong><span>份的微塑料浓度大于 0</span></div>'+
      '<div class="sv-inline sv-hint"><span>一格一份，点击定位</span><span>粒 / 立方米</span></div>'+
      matrix()+focused+
      '<div class="sv-actions">'+action("nemo","看尼莫点的四份样本　→","action")+action("scale","全球有多少？","link")+'</div></section>';
  }

  function refresh(ms=750) {
    if(!active())return;
    host.innerHTML=panel();
    $("legend").textContent=legend();
    M.paint();
    if(ms!=null)M.fly(target(),ms);
  }
  function inspect(i) {
    if(!active()||!list()[i])return;
    chosen=i;
    refresh(local?null:680);
  }
  function marker(a,s,i) {
    const p=a.project(s);
    if(!a.visiblePoint(p))return;
    const color=warm[band(s.conc)], selected=chosen===i;
    const k=Math.min(1.4,Math.max(.76,a.r/a.zoom/300));
    const sz=local?(selected?7.4:5.3)*(a.small?.54:1):k*(s.conc===0?3.8:3.4+Math.sqrt(s.conc)*.37);
    const pen=a.pen;
    if(s.conc>0) {
      const radius=sz*(selected?4:3.1);
      const glow=pen.createRadialGradient(p.x,p.y,sz*.35,p.x,p.y,radius);
      glow.addColorStop(0,color+"c8");glow.addColorStop(.52,color+"5e");glow.addColorStop(1,color+"00");
      pen.fillStyle=glow;pen.fillRect(p.x-radius,p.y-radius,radius*2,radius*2);
    }
    a.dot(p,color,sz,false,()=>inspect(i));
    pen.beginPath();pen.arc(p.x,p.y,sz-.5,0,2*Math.PI);
    pen.strokeStyle=s.conc?"#fff2ceab":"#f0f9ff";pen.lineWidth=1;pen.stroke();
    if(!s.conc) {
      pen.fillStyle="#122f49";pen.beginPath();pen.arc(p.x,p.y,sz*.66,0,2*Math.PI);pen.fill();
    }
    if(selected) {
      pen.beginPath();pen.arc(p.x,p.y,sz+(a.small?3:6),0,2*Math.PI);
      pen.lineWidth=1.6;pen.strokeStyle="#fffaf3";pen.stroke();
    }
  }
  function overlay(a) {
    a.pen.save();
    if(local) {
      a.ring(nemo,nemo.km,a.sea,"0a");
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
      for(const i of ordered)if(i!==chosen)marker(a,all[i],i);
      if(current()) {
        marker(a,current(),chosen);
        a.label(a.project(current()),"第 "+(chosen+1)+" 份 · "+current().conc+" 粒/m³",0,-43,null,"coast");
      } else {
        // At most two measured values; no interpolation between sampling positions.
        const used=[];
        for(let j=ordered.length-1;j>=0&&used.length<(a.small?1:2);j--){
          const i=ordered[j],p=a.project(all[i]);
          if(p.z<.36||all[i].conc<40||!a.visiblePoint(p)||
              used.some(q=>Math.hypot(q.x-p.x,q.y-p.y)<145))continue;
          a.label(p,all[i].conc+" 粒/m³",p.x>a.cx?54:-54,p.y>a.cy?45:-45,()=>inspect(i),"coast");
          used.push(p);
        }
      }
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
      '<h2>一立方米海水里，<br>有多少粒微塑料？</h2>'+
      (local?chips():'<div class="sv-step">'+action("prev","← 上一份")+'<span>'+date(s)+'</span>'+action("next","下一份 →")+'</div>')+
      '<div class="sv-metric">'+value(s)+'</div><p>± 表示论文报告的不确定度。</p>';
    if(s.liters) {
      content+='<div class="sv-volume"><div>实际过滤水量<strong>'+s.liters+' 升</strong></div><div>换成 500 毫升装<strong>约 '+fmt(s.liters*2)+' 瓶</strong></div></div>'+
        '<p>把浓度换算回这份样本的水量：</p>'+
        '<b>'+s.conc+' × '+s.liters+' ÷ 1,000 ≈ '+(s.conc*s.liters/1000).toFixed(2)+' 粒</b>'+
        '<p>按浓度估算的粒数，非滤网上的原始计数。</p>';
    } else content+='<p>公开数据表中这条记录缺少过滤水量，图中仅展示每立方米的浓度估计值。</p>';
    return '<div>'+content+'</div><figure>'+cube(s)+'<figcaption>'+
      (s.conc?'橙点按每立方米浓度折算，大小为示意。'+action("numbers",numbered?"隐藏编号":"显示编号"):
        '这份样本报告的浓度为 0 粒/立方米。')+'</figcaption></figure>';
  }
  function sizeView() {
    return '<div><div class="sv-over">环球帆船赛 · 滤网里的微塑料</div>'+
      '<h2>比一比，<br>微塑料有多小？</h2>'+
      '<p>这次研究检测的是 0.1 至 0.5 毫米的颗粒。选一颗，和直径 0.5 毫米的自动铅笔芯比比看。</p>'+
      '<div class="sv-chips">'+["0.1","0.3","0.5"].map((v,i)=>'<button data-sv="size:'+i+'" aria-pressed="'+(size===i)+'">'+v+' mm</button>').join("")+'</div>'+
      '<div class="sv-step"><span class="sv-val">'+["1/5","3/5","1:1"][size]+'</span>'+
      ["五颗并排，刚好一根铅芯宽。","一颗约有铅芯直径的五分之三。","一颗就和铅芯一样宽。"][size]+'</div>'+
      action("count","看看水里有多少粒　→","sv-enter")+'</div>'+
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
      '<h2>海里有多少塑料？</h2>'+
      '<p>全球海洋塑料存量约为 7,500 万至 1.99 亿吨。</p>'+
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
    mode="scale";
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
    if(mode==="scale")startScale();
    if(focus)lab.querySelector('button[data-sv="'+focus+'"]')?.focus({preventScroll:true});
  }
  function click(e) {
    if(!active())return;
    const id=e.target.closest("[data-sv]")?.dataset.sv;
    if(!id)return;
    const [cmd,arg]=id.split(":");
    if(cmd==="turn") {
      angle=+arg;chosen=-1;refresh(960);
    } else if(cmd==="global"||cmd==="nemo") {
      reset(cmd);refresh(1100);
    } else if(cmd==="point"||cmd==="prev"||cmd==="next") {
      const i=cmd==="point"?+arg:(chosen+(cmd==="next"?1:-1)+list().length)%list().length;
      if(lab.open){chosen=i;showLab()}
      else {
        inspect(i);
        if(e.detail===0)host.querySelector('button[data-sv="point:'+i+'"]')?.focus({preventScroll:true});
      }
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
  lab.addEventListener("click",click);
  lab.addEventListener("close",()=>{
    stopScale();
    if(active()&&current())refresh(local?null:580);
  });
  const key=e=>{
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
    const i=(chosen+d+list().length)%list().length;
    if(lab.open){chosen=i;showLab()}
    else {inspect(i);host.querySelector('[data-sv="point:'+i+'"]')?.focus({preventScroll:true})}
  };
  lab.addEventListener("keydown",key);
  host.addEventListener("keydown",key);
  window.OSSurvey={panel,overlay,legend,target,reset,showScale};
})();
