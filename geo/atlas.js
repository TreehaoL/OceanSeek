// Monthly sea-surface estimates and individual measurements have separate spatial supports.
(() => {
  "use strict";
  const {nemo,seaMask,isLand}=OSGeo;
  let months,stations,records,count;
  const nearby=[];
  function readMonths(values){
    months=values.map(str=>{
      const bytes=atob(str), data=new Uint16Array(72*90);
      for(let i=0;i<data.length;i++)data[i]=bytes.charCodeAt(2*i)+256*bytes.charCodeAt(2*i+1);
      return data;
    });
  }
  const missing=65535;
  const width=2160,height=1080;
  const palette=["#224475","#1a5e92","#1381af","#169fae","#47c3b0","#a2d9ad","#f4d28b","#ffac62","#f67442","#d53e36"];
  const colors=palette.map(hex=>hex.match(/\w\w/g).map(x=>parseInt(x,16)));
  const levels=[0,.13,.25,.37,.47,.57,.68,.77,.88,1];
  const gradient=palette.map((c,i)=>c+" "+100*levels[i]+"%").join(",");
  const fields=new Map();
  let sea;
  function cell({lat,lon}){
    return Math.min(89,Math.max(0,Math.floor((90-lat)/2)))*72+Math.floor(((lon+180)%360+360)%360/5);
  }
  function estimate(p,m){
    if(!months)return null;
    const v=months[m-1][cell(p)];
    return v===missing?null:v/1000;
  }
  // Positive cubic B-spline weights smooth the display without ringing. Apply
  // the same weights to the valid-data mask to normalize near missing cells.
  function kernel(scale) {
    const weights=new Float32Array(scale*4);
    for(let i=0;i<scale;i++){
      const t=(i+.5)/scale, u=1-t;
      weights.set([u*u*u/6,(4-6*t*t+3*t*t*t)/6,(4-6*u*u+3*u*u*u)/6,t*t*t/6],i*4);
    }
    return weights;
  }
  const dx=width/72,dy=height/90,kx=kernel(dx),ky=kernel(dy);
  const ramp=new Uint8Array(1024*3);
  for(let i=0,k=0;i<1024;i++){
    const t=i/1023;
    while(t>levels[k+1])k++;
    const f=(t-levels[k])/(levels[k+1]-levels[k]);
    for(let c=0;c<3;c++)ramp[3*i+c]=Math.round(colors[k][c]*(1-f)+colors[k+1][c]*f);
  }
  // Distance to the nearest unsupported cell, in half-degree steps. The
  // overlap at the date line keeps the opacity field periodic in longitude.
  const pad=28,stride=720+2*pad;
  function coverage(data){
    const d=new Float32Array(stride*360);
    for(let y=1;y<359;y++){
      const row=(y>>2)*72;
      for(let x=1;x<stride-1;x++){
        if(data[row+(((x+720-pad)%720)/10|0)]===missing)continue;
        const i=y*stride+x;
        d[i]=Math.min(13,d[i-1]+1,d[i-stride]+1,d[i-stride-1]+1.414,d[i-stride+1]+1.414);
      }
    }
    for(let i=d.length-stride-2;i>stride;i--){
      if(d[i])d[i]=Math.min(d[i],d[i+1]+1,d[i+stride]+1,d[i+stride-1]+1.414,d[i+stride+1]+1.414);
    }
    // Smooth the inward distance instead of blurring the final map: this rounds
    // rectangular corners while retaining the exact extent of the observations.
    const tmp=new Float32Array(d.length), soft=d.slice();
    for(let pass=0;pass<3;pass++){
      for(let y=0;y<360;y++){
        let sum=0;
        for(let x=y*stride;x<(y+1)*stride;x++){
          sum+=soft[x];
          if(x>=y*stride+9)sum-=soft[x-9];
          if(x>=y*stride+8)tmp[x-4]=sum/9;
        }
      }
      for(let x=0;x<stride;x++){
        let sum=0;
        for(let i=x;i<d.length;i+=stride){
          sum+=tmp[i];
          if(i>=9*stride)sum-=tmp[i-9*stride];
          if(i>=8*stride)soft[i-4*stride]=sum/9;
        }
      }
    }
    for(let i=0;i<d.length;i++){
      const edge=.27*d[i]+.73*soft[i];
      const broad=.89*smooth((d[i]-.5)/2.5)*(.87*smooth((edge-1.8)/10.5)+.13*smooth((edge-.3)/5));
      // Keep narrow strips and isolated valid cells visible after feathering.
      const narrow=.16*smooth((d[i]-.8)/2)*smooth((2.5-soft[i])/2.3);
      d[i]=Math.sqrt(broad*broad+narrow*narrow);
    }
    return d;
  }
  const smooth=t=>t>=1?1:t<=0?0:t*t*(3-2*t);
  // The probe always returns the published value; the display never fills gaps.
  function field(month) {
    if(fields.has(month))return fields.get(month);
    sea??=seaMask(width,height);
    const data=months[month-1], rgba=new Uint8Array(width*height*4);
    const shade=Float32Array.from(data,v=>v===missing?-1:Math.log10(Math.max(1,v))/4);
    const dist=coverage(data);
    const sum=new Float32Array(width*90),weight=new Float32Array(width*90);
    for(let row=0;row<90;row++)for(let x=0;x<width;x++){
      const i=row*width+x, left=Math.floor((x-dx/2)/dx)-1;
      const a=((x+dx/2)%dx)*4;
      for(let j=0;j<4;j++){
        const v=shade[row*72+(left+j+72)%72];
        if(v<0)continue;
        sum[i]+=kx[a+j]*v;
        weight[i]+=kx[a+j];
      }
    }
    for(let y=0;y<height;y++){
      const block=Math.floor(y/dy)*72, north=Math.floor((y-dy/2)/dy)-1;
      const b=((y+dy/2)%dy)*4;
      const fy=(y+.5)/3-.5,top=Math.floor(fy),ty=fy-top;
      for(let x=0;x<width;x++){
        const i=y*width+x;
        if(!sea[i]||data[block+Math.floor(x/dx)]===missing)continue;
        let val=0,w=0;
        for(let j=0;j<4;j++){
          if(north+j<0||north+j>=90)continue;
          const idx=(north+j)*width+x;
          val+=sum[idx]*ky[b+j];w+=weight[idx]*ky[b+j];
        }
        const k=3*Math.round(Math.min(1,val/w)*1023);
        const fx=(x+.5)/3-.5,left=Math.floor(fx),tx=fx-left;
        const p=top*stride+pad+left;
        const alpha=(dist[p]*(1-tx)+dist[p+1]*tx)*(1-ty)+
          (dist[p+stride]*(1-tx)+dist[p+stride+1]*tx)*ty;
        for(let c=0;c<3;c++)rgba[i*4+c]=Math.round(ramp[k+c]*alpha);
        rgba[i*4+3]=Math.round(alpha*255);
      }
    }
    const result={width,height,rgba};
    if(fields.size>=3)fields.delete(fields.keys().next().value);
    fields.set(month,result);
    return result;
  }

  // Fit an unsampled disk entirely inside the study area. Both limits on
  // its radius can grow by at most the distance its center moves.
  function findGap(points){
    const rad=Math.PI/180;
    function km(p,q){
      const h=Math.sin((p.lat-q.lat)*rad/2)**2+
        Math.cos(p.lat*rad)*Math.cos(q.lat*rad)*Math.sin((p.lon-q.lon)*rad/2)**2;
      return 12742*Math.asin(Math.sqrt(Math.min(1,h)));
    }
    let best={...nemo,km:0}, cells=[];
    for(let lat=-75;lat<90;lat+=30){
      for(let lon=-165;lon<180;lon+=30)cells.push({lat,lon});
    }
    for(let half=15;cells.length;half/=2){
      const next=[];
      for(const p of cells){
        let radius=nemo.km-km(p,nemo);
        const reach=half*112*Math.SQRT2;
        if(radius+reach<best.km)continue;
        for(const station of points)radius=Math.min(radius,km(p,station));
        if(radius>best.km)best={...p,km:radius};
        if(radius+reach<best.km || reach<0.1)continue;
        for(const y of [-half/2,half/2]){
          for(const x of [-half/2,half/2])next.push({lat:p.lat+y,lon:p.lon+x});
        }
      }
      cells=next;
    }
    return best;
  }
  function readStations({rows,sources}){
    const byCoord=new Map(),rad=Math.PI/180;
    for(const [lat,lon,conc,year,source] of rows){
      const id=lat+","+lon;
      if(!byCoord.has(id)){
        const h=Math.sin((lat-nemo.lat)*rad/2)**2+
          Math.cos(lat*rad)*Math.cos(nemo.lat*rad)*Math.sin((lon-nemo.lon)*rad/2)**2;
        byCoord.set(id,{lat,lon,km:12742*Math.asin(Math.sqrt(h)),records:[]});
      }
      byCoord.get(id).records.push({conc,year,source:sources[source]});
    }
    stations=[...byCoord.values()];
    nearby.push(...stations.filter(s=>s.km<=nemo.km).sort((a,b)=>a.km-b.km));
    records=nearby.flatMap(s=>s.records);
    count=rows.length.toLocaleString("en-US");
  }
  let layer="global",month=3,timer=0,probe=null,index=0,gap=null;
  const $=id=>document.getElementById(id);
  const stationMode=()=>layer==="stations"||layer==="circle";
  const showing=()=>layer==="global"||stationMode();
  const stop=()=>{clearInterval(timer);timer=0};
  const grid={url:"./geo/months.js",key:"OSMonths",read:readMonths};
  const observations={url:"./geo/surface-data.js",key:"OSSurface",read:readStations};
  const source=()=>layer==="global"?grid:stationMode()?observations:null;
  function refreshWaiting(data){
    // A pending download may outlive a hash change, the film, or even the survey.
    if(data!==source()||$("panel").querySelector("[data-at-wait]")?.dataset.atWait!==data.key)return;
    $("panel").innerHTML=panel($("stage").hasAttribute("data-replay"));
    $("legend").textContent=legend();
    sync(true);
    SeaMap.paint();
  }
  async function load(data){
    if(!data||data.ready||data.loading)return;
    data.loading=true;
    data.failed=false;
    try{
      if(!window[data.key])await window.OSLoad.script(data.url);
      data.read(window[data.key]);
      data.ready=true;
    }catch{
      data.failed=true;
    }finally{
      data.loading=false;
    }
    refreshWaiting(data);
  }
  function reset(where,m){
    stop();layer=where;probe=null;index=0;gap=null;
    if(where==="global")month=m||3;
    load(source());
  }
  function sync(enabled){
    if(!enabled)stop();
    SeaMap.setField(enabled&&layer==="global"&&grid.ready?field(month):null);
    if(enabled)$("meta").textContent=layer==="global"?"Isobe 等，2021　/　Level 3pm":stationMode()?"NOAA NCEI　/　0306475":"NOAA NCEI 0170967　/　Tanhua 等，2020";
  }
  const target=()=>layer==="circle"?{...nemo,zoom:1.93}:{lat:3,lon:-162,zoom:1};
  const legend=()=>!source()?.ready?"":layer==="global"?"点击海面读取网格浓度":"每个圆点代表一个观测位置　·　点选查看记录";
  function reading(){
    if(!probe)return "";
    if(stationMode()){
      const {conc,year,source}=probe.records[index];
      const n=probe.records.length;
      const nav=n>1?'<button data-at="another">下一条　'+(index+1)+' / '+n+'</button>':"";
      return year+' 年　<strong>'+conc+' 粒/m³</strong>'+nav+'<br>'+source;
    }
    if(isLand(probe.lat,probe.lon===180?-180:probe.lon))return "陆地　·　请点选海面";
    const value=estimate(probe,month);
    return SeaMap.coord(probe)+'　<strong>'+(value===null?"该格无估算值":value+" 粒/m³")+'</strong>';
  }
  function panel(replay){
    const action=(id,name,cls="link")=>'<button data-sv="'+id+'" class="'+cls+'">'+name+'</button>';
    const data=source();
    if(!data.ready){
      const title=layer==="global"?"全球微塑料分布":layer==="circle"?"尼莫点周围":"实测位置";
      const label=stationMode()?"海面观测记录":"逐月浓度数据";
      const status=data.failed?label+"加载失败，请检查网络后重试。":"正在加载"+label+"…";
      const retry=data.failed?'<button class="action" data-at="retry">重新加载</button>':"";
      const other=stationMode()?action("global","全球分布"):action("stations","实测位置");
      return '<section class="sv at" data-at-wait="'+data.key+'"><div class="overline">海洋微塑料调查</div><h1>'+title+'</h1>'+
        '<p role="status">'+status+'</p>'+(replay?"":'<div class="sv-actions">'+retry+action("story","回尼莫点")+other+'</div>')+'</section>';
    }
    const open='<section class="sv at"><div class="overline">';
    if(stationMode()){
      const circle=layer==="circle";
      if(circle&&gap){
        return open+'补采选址示例 · NOAA 海面观测</div><h1>下一处采样点</h1>'+
          '<p>在大圆内找一个尽可能大的圆，避开已有的 '+nearby.length+' 处采样位置。橙色圆心距最近的采样点约 <strong>'+
          Math.round(gap.km).toLocaleString("en-US")+' 公里</strong>。</p>'+
          '<div id="at-reading" aria-live="polite">'+reading()+'</div>'+
          '<div class="sv-actions"><button class="action" data-at="gap">回到观测记录</button>'+action("story","回尼莫点")+'</div></section>';
      }
      const text=circle?'半径 2,688 公里的圆内有 '+records.length+' 条记录，<br>其中 <strong>'+records.filter(r=>r.conc>0).length+' 条</strong>检出了微塑料。':
        '全球共 <strong>'+count+' 条</strong>海面观测记录。<br>同一位置可能有多次采样。';
      const links=circle?'<button class="action" data-at="gap">试选补采点</button>'+action("story","回尼莫点"):action("circle","尼莫点周围　→","action");
      return open+'NOAA 海面观测 · 1972—2024</div><h1>'+(circle?"尼莫点周围":"实测位置")+'</h1>'+
        '<p>'+text+'</p><div id="at-reading" aria-live="polite">'+reading()+'</div>'+
        '<div class="sv-actions">'+links+action("global","全球分布")+'</div></section>';
    }
    const key='<div class="at-key" style="--ramp:linear-gradient(90deg,'+gradient+')">'+
      '<div>海面微塑料浓度（粒/立方米）</div><div class="at-bar"></div>'+
      '<div class="at-ticks"><span>≤0.001</span><span>0.01</span><span>0.1</span><span>1</span><span>≥10</span></div></div>';
    const controls=replay?'<div class="at-season">'+month+' 月</div>':
      '<div class="at-season"><button data-at="play" aria-label="播放月份">▶</button>'+
      '<output id="at-month" for="at-time">'+month+' 月</output>'+
      '<input type="range" min="1" max="12" value="'+month+'" id="at-time" aria-label="月份"></div>';
    return open+'2000—2019 年观测 · 多年月均估算</div><h1>全球微塑料分布</h1>'+
      key+controls+'<div id="at-reading" aria-live="polite">'+(reading()||"未着色的海域缺少估算值。")+'</div>'+
      '<div class="sv-actions">'+action("story","回尼莫点　→","action")+action("stations","实测位置")+action("scale","塑料总量")+'</div></section>';
  }
  function pick(p){
    if(!source()?.ready||stationMode()&&!p.records)return;
    probe=p;index=0;
    $("at-reading").innerHTML=reading();SeaMap.paint();
  }
  function overlay(a){
    if(!source()?.ready)return;
    const pen=a.pen;
    pen.save();
    if(stationMode()){
      const circle=layer==="circle";
      if(circle)a.ring(nemo,nemo.km,a.sea,"06");
      if(circle&&gap){
        const center=a.project(gap);
        a.ring(gap,gap.km,"#ffa755","32");
        a.dot(center,"#ffa755",5.5,true);
        a.label(center,"补采候选点",0,-29,null,"coast");
      }
      const points=circle?nearby:stations;
      const r=circle?(a.small?3:4.3):Math.min(3.8,Math.max(1.45,a.r/190));
      // Preserve every record in the lookup; coalesce only overlapping screen symbols.
      const occupied=new Set();
      for(const station of points){
        const p=a.project(station);
        if(!a.visiblePoint(p))continue;
        if(!circle){
          const bin=Math.floor(p.x/(r*2.3))+100000*Math.floor(p.y/(r*2.3));
          if(occupied.has(bin))continue;
          occupied.add(bin);
        }
        a.dot(p,"#ffe0a4",r,false,()=>pick(station));
      }
    }
    if(layer!=="stations"){
      const p=a.project(nemo);
      a.dot(p,a.white,3.6);
      a.label(p,"尼莫点",gap?(a.small?-45:-83):0,gap?-12:layer==="circle"?-29:24,null,"");
    }
    if(probe){
      const p=a.project(probe);
      if(a.visiblePoint(p)){
        pen.beginPath();pen.arc(p.x,p.y,9,0,2*Math.PI);
        pen.strokeStyle="#032437";pen.lineWidth=4;pen.stroke();
        pen.strokeStyle="#fff";pen.lineWidth=2;pen.stroke();
      }
    }
    pen.restore();
  }
  function advance(m){
    month=m;
    $("at-month").textContent=month+" 月";$("at-time").value=month;
    if(probe)$("at-reading").innerHTML=reading();
    SeaMap.setField(field(month));
  }
  function pause(){
    stop();
    const btn=$("panel").querySelector('[data-at="play"]');
    if(btn){btn.textContent="▶";btn.setAttribute("aria-label","播放月份")}
  }
  $("panel").addEventListener("input",e=>{
    if(e.target.id==="at-time"){pause();advance(+e.target.value)}
  });
  $("panel").addEventListener("click",e=>{
    if(e.target.dataset.at==="gap"&&layer==="circle"&&observations.ready){
      gap=gap?null:findGap(nearby);
      probe=null;
      $("panel").innerHTML=panel(false);
      if(!e.detail)$("panel").querySelector('[data-at="gap"]').focus({preventScroll:true});
      SeaMap.fly(target(),400);
      SeaMap.paint();
      return;
    }
    if(e.target.dataset.at==="retry"){
      const data=source();
      load(data);
      refreshWaiting(data);
      return;
    }
    if(e.target.dataset.at==="play"){
      if(timer){pause();return}
      e.target.textContent="Ⅱ";e.target.setAttribute("aria-label","暂停");
      timer=setInterval(()=>advance(month%12+1),950);
    }
    if(e.target.dataset.at==="another"&&probe){
      index=(index+1)%probe.records.length;
      $("at-reading").innerHTML=reading();
      $("at-reading").querySelector("button").focus({preventScroll:true});
    }
  });
  window.OSAtlas={reset,sync,showing,panel,overlay,legend,target,pick,pause,estimate,nearby};
})();
