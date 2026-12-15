// Monthly sea-surface estimates and individual measurements have separate spatial supports.
(() => {
  "use strict";
  const {nemo,seaMask,isLand}=OSGeo;
  const months=OSMonths.map(str=>{
    const bytes=atob(str), data=new Uint16Array(72*90);
    for(let i=0;i<data.length;i++)data[i]=bytes.charCodeAt(2*i)+256*bytes.charCodeAt(2*i+1);
    return data;
  });
  const missing=65535;
  const width=1440,height=720;
  const palette=["#263f78","#226caa","#23b7bc","#b1dfb6","#ffcc75","#eb7644","#b7353e"];
  const colors=palette.map(hex=>hex.match(/\w\w/g).map(x=>parseInt(x,16)));
  const levels=[0,.21,.42,.59,.75,.9,1];
  const gradient=palette.map((c,i)=>c+" "+100*levels[i]+"%").join(",");
  const fields=new Map();
  let sea;
  function cell({lat,lon}){
    return Math.min(89,Math.max(0,Math.floor((90-lat)/2)))*72+Math.floor(((lon+180)%360+360)%360/5);
  }
  function estimate(p,m){
    const v=months[m-1][cell(p)];
    return v===missing?null:v/1000;
  }
  // Log colour scale, clamped below .001 and above 10. Interpolate for display
  // only, inside cells with estimates. The probe always returns the published cell.
  function field(month) {
    if(fields.has(month))return fields.get(month);
    sea??=seaMask(width,height);
    const data=months[month-1], rgba=new Uint8Array(width*height*4);
    const shade=Float32Array.from(data,v=>v===missing?-1:Math.min(1,Math.log10(Math.max(1,v))/4));
    for(let y=0;y<height;y++){
      const v=(y+.5)/8, north=Math.floor(v-.5), fy=v-.5-north;
      const block=Math.floor(v)*72;
      if(north<0||north>=89)continue;
      for(let x=0;x<width;x++){
        const i=y*width+x;
        if(!sea[i])continue;
        const u=(x+.5)/20;
        if(data[block+Math.floor(u)]===missing)continue;
        const west=Math.floor(u-.5), fx=u-.5-west;
        const a=north*72+(west+72)%72, b=north*72+(west+1)%72;
        const wa=shade[a]<0?0:(1-fx)*(1-fy), wb=shade[b]<0?0:fx*(1-fy);
        const wc=shade[a+72]<0?0:(1-fx)*fy, wd=shade[b+72]<0?0:fx*fy;
        const weight=wa+wb+wc+wd;
        const t=(shade[a]*wa+shade[b]*wb+shade[a+72]*wc+shade[b+72]*wd)/weight;
        let k=0;
        while(k<levels.length-2&&levels[k+1]<t)k++;
        const edge=Math.min(1,Math.max(0,(weight-.48)/.5));
        const f=(t-levels[k])/(levels[k+1]-levels[k]),alpha=.86*edge*(2-edge);
        for(let c=0;c<3;c++)rgba[i*4+c]=Math.round((colors[k][c]*(1-f)+colors[k+1][c]*f)*alpha);
        rgba[i*4+3]=Math.round(alpha*255);
      }
    }
    const result={width,height,rgba};
    if(fields.size>=3)fields.delete(fields.keys().next().value);
    fields.set(month,result);
    return result;
  }

  const byCoord=new Map();
  const rad=Math.PI/180;
  for(const [lat,lon,conc,year,source] of OSSurface.rows){
    const id=lat+","+lon;
    if(!byCoord.has(id)){
      const h=Math.sin((lat-nemo.lat)*rad/2)**2+
        Math.cos(lat*rad)*Math.cos(nemo.lat*rad)*Math.sin((lon-nemo.lon)*rad/2)**2;
      byCoord.set(id,{lat,lon,km:12742*Math.asin(Math.sqrt(h)),records:[]});
    }
    byCoord.get(id).records.push({conc,year,source:OSSurface.sources[source]});
  }
  const stations=[...byCoord.values()];
  const nearby=stations.filter(s=>s.km<=nemo.km).sort((a,b)=>a.km-b.km);
  const records=nearby.flatMap(s=>s.records);
  const count=OSSurface.rows.length.toLocaleString("en-US");
  let layer="global",month=3,timer=0,probe=null,index=0;
  const $=id=>document.getElementById(id);
  const stationMode=()=>layer==="stations"||layer==="circle";
  const showing=()=>layer==="global"||stationMode();
  const stop=()=>{clearInterval(timer);timer=0};
  function reset(where,m){
    stop();layer=where;probe=null;index=0;
    if(where==="global")month=m||3;
  }
  function sync(enabled){
    if(!enabled)stop();
    SeaMap.setField(enabled&&layer==="global"?field(month):null);
    if(enabled)$("meta").textContent=layer==="global"?"Isobe 等，2021　/　Level 3pm":stationMode()?"NOAA NCEI　/　0306475":"NOAA NCEI 0170967　/　Tanhua 等，2020";
  }
  const target=()=>layer==="circle"?{...nemo,zoom:1.93}:{lat:3,lon:-162,zoom:1};
  const legend=()=>layer==="global"?"点击海面读取网格浓度":"每个圆点代表一个观测位置　·　点选查看记录";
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
    const open='<section class="sv at"><div class="overline">';
    if(stationMode()){
      const circle=layer==="circle";
      const text=circle?'半径 2,688 公里的圆内有 '+records.length+' 条记录，<br>其中 <strong>'+records.filter(r=>r.conc>0).length+' 条</strong>检出了微塑料。':
        '全球共 <strong>'+count+' 条</strong>海面观测记录。<br>同一位置可能有多次采样。';
      const links=circle?action("nemo","看四份帆船样本　→","action"):action("circle","去尼莫点　→","action");
      return open+'NOAA 海面观测 · 1972—2024</div><h1>'+(circle?"尼莫点周围":"实测位置")+'</h1>'+
        '<p>'+text+'</p><div id="at-reading" aria-live="polite">'+reading()+'</div>'+
        '<div class="sv-actions">'+links+action("global","回到分布图")+'</div></section>';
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
      '<div class="sv-actions">'+action("circle","去尼莫点　→","action")+action("stations","实测位置")+action("scale","塑料总量")+'</div></section>';
  }
  function pick(p){
    if(!showing()||stationMode()&&!p.records)return;
    probe=p;index=0;
    $("at-reading").innerHTML=reading();SeaMap.paint();
  }
  function overlay(a){
    const pen=a.pen;
    pen.save();
    if(stationMode()){
      const circle=layer==="circle";
      if(circle)a.ring(nemo,nemo.km,a.sea,"06");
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
      a.label(p,"尼莫点",0,layer==="circle"?-29:24,null,"");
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
