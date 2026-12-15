(() => {
  'use strict';
  const M = window.SeaMap;
  const {trace, islands} = window.OSGeo;
  const {max,min,abs,cos,sin,PI} = Math;
  const format = n => Math.round(n).toLocaleString('en-US');
  const deg = PI/180;
  const clamp = (n,lo,hi) => max(lo,min(hi,n));
  const orange = '#ffba70', cyan = '#8affec';
  const durations = [3600, 4800, 4100, 3900, 3000, 2900, 3900, 3500];
  const last = durations.length - 1;
  let cache, position = 0, fine = 7, timer = 0, container = null, onFinish = null;

  function run() {
    if (cache) return cache;
    const all = trace();
    const [first, second] = all;
    // Compare a real rejected ocean cell with the non-winning parent of the
    // next record. No coordinates or distance thresholds are supplied to trace().
    const out = first.cells.filter(p => !p.keep && p.km > 0)
      .sort((a,b) => abs(a.lon-first.best.lon)-abs(b.lon-first.best.lon) || b.km-a.km)[0];
    const parent = first.cells[second.winner.parent];
    const children = second.cells.filter(c => c.parent === parent.id);
    cache = {all, out, parent, children};
    return cache;
  }

  function step(i, roundIndex) {
    const {all,out,parent,children} = run();
    const row = all[[0,0,0,1,1,2,roundIndex,all.length-1][i]];
    const focus = i === 1 ? out : i === 2 ? parent : row.best;
    return {i,row,focus,parent,children,all};
  }
  const get = i => step(i ?? position, i == null ? fine : 7);

  function camera(i) {
    const {i:k,focus,parent} = get(i);
    const aimed = k === 3 ? parent : focus;
    const zoom = [1,1.32,1.65,2.8,1.04,1.97,1.33,1.67][k];
    return {
      lat: [2,focus.lat*.8,focus.lat,parent.lat,-32,focus.lat,focus.lat,focus.lat][k],
      lon: aimed.lon, zoom
    };
  }

  function explain(s) {
    const {i,row,focus:f,parent,children,all} = s;
    const {best,kept,pruned,cells} = row;
    const score = format(best.km);
    const n = cells.length;
    const formula = format(f.km)+' + '+format(f.radius)+' ≈ '+format(f.bound);
    const nx = all[row.round]?.cells.length;
    switch(i) {
      case 0:
        return ['哪里离岸最远？','把全球分成 6 行、12 列。从每个海上中心点画圆，碰到最近的岸时，量出半径。',
          '全球 '+n+' 格 · 首轮最大半径',score,'km','橙点在北太平洋，圆周刚好碰到夏威夷岛。'];
      case 1:
        return ['排除一整格','从中心移到格内任何位置，离岸距离最多增加走过的路程。这格的上限仍低于 '+score+' 公里。',
          '中心离岸 + 移动上界 ≈ 全格上限',formula,'km','上限低于当前最佳，整格排除。这一步叫剪枝。'];
      case 2:
        return ['这一格要留吗？','这格的中心离岸 '+format(f.km)+' 公里，比首轮最佳少 '+format(best.km-f.km)+' 公里。它的边角还可能更远。',
          '中心离岸 + 移动上界 ≈ 全格上限',formula,'km','上限超过 '+score+' 公里，保留这格继续找。'];
      case 3:
        return ['一格分成四格','把保留下来的一格沿经纬线各切一次，再量四个新中心。左下角刷新了纪录。',
          '原中心与四个新中心中的最佳值',format(parent.km)+' → '+format(max(...children.map(p=>p.km))),'km',
          '首轮留下 '+all[0].kept+' 格，分成 '+n+' 个新格。'];
      case 4:
        return ['哪些格子留下？','第二轮检查 '+n+' 个中心。把每格的上限和新纪录 '+score+' 公里比较，灰格出局，青格留下。',
          '保留格数 × 4 = 下一轮格数',kept+' × 4 = '+nx,'',
          '全球共排除 '+pruned+' 格，保留 '+kept+' 格。'];
      case 5:
        return ['目标在南太平洋','第三轮又排除了 '+pruned+' 格。全球只剩 '+kept+' 格还有机会，它们都在这片海上。',
          '新的离岸纪录',score,'km',
          '青色的 '+kept+' 格继续细分，一共得到 '+nx+' 格。'];
      case 6: {
        const latKm = row.half * 2 * 111.2;
        const span = latKm >= 1 ? latKm.toFixed(1)+' 公里' : format(1000*latKm)+' 米';
        return ['还可以再细分','每轮把青格分成四份。现在每格南北约 '+span+'，这轮又检查了 '+n+' 个中心。',
          '当前最佳离岸距离',best.km.toFixed(2),'km',
          '本轮排除 '+pruned+' 格，保留 '+kept+' 格。'];
      }
      default:
        return ['找到尼莫点','经过 '+row.round+' 轮，计算了 '+format(row.tested)+' 个中心。最远点到三座岛的距离几乎一样。',
          '程序算出的离岸距离',best.km.toFixed(2),'km',M.coord(best)];
    }
  }

  function reading(s) {
    const [title,msg,key,value,unit,hint] = explain(s);
    return '<div class="overline">分支限界搜索 · 第 '+s.row.round+' 轮</div>'+
      '<h1>'+title+'</h1><p>'+msg+'</p>'+
      '<div class="os-metric"><div>'+key+'</div><strong'+(s.i===1||s.i===2?' class="os-equation"':'')+'>'+value+'</strong> '+
      '<small>'+unit+'</small><div class="os-foot">'+hint+'</div></div>';
  }
  const action = (id, label) => '<button type="button" data-solver="'+id+'">'+label+'</button>';
  function html(i) {
    const s = get(i);
    return '<section class="os-solver"><div class="os-copy" aria-live="polite">'+reading(s)+'</div>'+
      '<div class="os-controls"><div class="os-rounds" '+(s.i===6?'':'hidden')+'>'+
      '<span>逐轮看</span><input type="range" aria-label="查看第几轮" min="4" max="'+s.all.length+
      '" value="'+s.row.round+'"><span>第 '+s.row.round+' 轮</span></div>'+
      '<div class="os-timeline"><input aria-label="算法步骤" type="range" min="0" max="'+last+'" value="'+s.i+'">'+
      '<span>'+(s.i+1)+' / '+(last+1)+'</span></div><div class="os-buttons">'+
      action('play','自动运行')+action('previous','上一步')+action('next','下一步')+'</div></div></section>';
  }

  // Curved parallels and meridians on the same orthographic projection as
  // SeaMap. Horizon-crossing cells are outlined only on their visible side.
  function polygon(a,cell,fill,stroke,width) {
    const {lat,lon,half:d} = cell, g = a.pen;
    const n = clamp(Math.ceil(a.r*deg*d/12),1,40);
    let lastVisible = false, complete = true;
    function add(x,y) {
      const p = a.project({lat:y,lon:x});
      if (p.z<0) {complete=false; lastVisible=false; return;}
      if (lastVisible) g.lineTo(p.x,p.y); else g.moveTo(p.x,p.y);
      lastVisible=true;
    }
    g.beginPath();
    for (let k=0; k<n; k++) add(lon-d+2*d*k/n,lat-d);
    for (let k=0; k<n; k++) add(lon+d,lat-d+2*d*k/n);
    for (let k=0; k<n; k++) add(lon+d-2*d*k/n,lat+d);
    for (let k=0; k<=n; k++) add(lon-d,lat+d-2*d*k/n);
    if (complete && fill) {
      g.closePath(); g.fillStyle=fill; g.fill();
    }
    g.lineWidth=width;g.strokeStyle=stroke;g.stroke();
  }

  function lineToShore(a,p) {
    const start = a.project(p), end = a.project(p.shore);
    a.ring(p,p.km,orange,'0f');
    a.line(start,end,'#fff7dd',true);
    a.dot(end,a.white,3);
    a.label(end,'最近的岸',-10,-26);
    a.dot(start,orange,5,true);
    a.label(start,format(p.km)+' km',13,30,null,'coast');
  }

  function globeCells(a, s) {
    const {row,focus,i,parent,children} = s;
    const g=a.pen;
    if (i===3) {
      for (const cell of children) {
        const best = cell === focus;
        polygon(a,cell,best?'#ffb56950':'#63ebce21',best?orange:cyan,1.4);
      }
      polygon(a,parent,null,'#cffff5',2.2);
      for (const cell of children) {
        const pt=a.project(cell),best=cell===focus;
        a.dot(pt,best?orange:cyan,4,best);
        a.label(pt,format(cell.km)+(a.small?'':' km'),0,cell.lat>parent.lat?-21:21,null,best?'coast':'');
      }
      a.dot(a.project(parent),a.white,3);
      return;
    }
    const scoring = i===0;
    for (const cell of row.cells) {
      const pt = a.project(cell);
      if (pt.z < -2*cell.half*deg) continue;
      if (scoring) polygon(a,cell,null,'#c0f7ff6e',.85);
      else if (cell.keep) polygon(a,cell,'#33e3c12e','#8affecd1',1.15);
      else polygon(a,cell,'#000e22a6','#9cb4c840',.8);
      if (pt.z < .08 || !a.visiblePoint(pt)) continue;
      const radius = cell.shore.land ? 1 : 1.5 + 1.4 * cell.km/row.best.km;
      if (scoring || cell.keep) {
        g.fillStyle=scoring?'#e5fbffdc':cyan;
        g.beginPath();g.arc(pt.x,pt.y,radius,0,PI*2);g.fill();
      } else if (pt.z > .25) {
        const t=a.small?1.9:2.7;
        g.beginPath();g.moveTo(pt.x-t,pt.y-t);g.lineTo(pt.x+t,pt.y+t);
        g.moveTo(pt.x-t,pt.y+t);g.lineTo(pt.x+t,pt.y-t);
        g.lineWidth=1.15;g.strokeStyle='#cbd4dd99';g.stroke();
      }
    }
    const pt=a.project(focus);
    polygon(a,focus,'#ffba7035',orange,2.2);
    if (i===0 || i===5) {
      lineToShore(a,focus);
    } else if (i===1 || i===2) {
      const corner = a.project({lat:focus.lat-Math.sign(focus.lat)*focus.half,lon:focus.lon+focus.half});
      a.line(pt,corner,'#fff8e2',true);
      a.dot(corner,a.white,3);
      a.dot(pt,orange,4.5,true);
      a.label(pt,'中心 '+format(focus.km)+' km',0,i===1?-26:28,null,'coast');
      a.label(corner,i===1?'排除这格':'保留这格',12,i===1?27:-25);
    } else {
      a.dot(pt,orange,5,true);
      a.label(pt,'最远 '+format(focus.km)+' km',0,29,null,'coast');
    }
  }

  // A local graticule, independent of the globe's zoom ceiling. Fit every tested
  // cell of this round, using the central latitude to scale the longitude axis.
  function magnifier(a,row) {
    const g=a.pen, {cells,best,half}=row;
    const height=min(a.bottom-a.top-22, a.h*.59);
    const width=min(a.w*(a.small?.93:.51),height*1.68);
    const left=a.cx-width/2, top=a.cy-height/2;
    const gridH=height-(a.small?67:88);
    if (gridH<=5 || width<=20) return;
    const loX=min(...cells.map(p=>p.lon))-half, hiX=max(...cells.map(p=>p.lon))+half;
    const loY=min(...cells.map(p=>p.lat))-half, hiY=max(...cells.map(p=>p.lat))+half;
    const k=cos((loY+hiY)*deg/2), scale=min((width-34)/((hiX-loX)*k),gridH/(hiY-loY));
    const dx=half*scale*k,dy=half*scale;
    const local=p=>({x:a.cx+(p.lon-(loX+hiX)/2)*scale*k,
      y:a.cy-(p.lat-(loY+hiY)/2)*scale});
    g.fillStyle='#05172bf5';g.strokeStyle='#8fdcea66';g.lineWidth=1;
    g.beginPath();g.roundRect(left,top,width,height,14);g.fill();g.stroke();
    g.textBaseline='middle';g.textAlign='left';
    g.font=(a.small?'12':'15')+'px "Microsoft YaHei",sans-serif';
    g.fillStyle='#d5f4ff';
    g.fillText('南太平洋 · 第 '+row.round+' 轮放大图',left+15,top+(a.small?17:24));
    g.textAlign='right';g.fillStyle='#84adcc';
    g.fillText('北 ↑',left+width-15,top+(a.small?17:24));
    for(const cell of cells) {
      const {x,y}=local(cell);
      g.fillStyle=cell.keep?'#1f8a80':'#233c54';
      g.fillRect(x-dx,y-dy,dx*2,dy*2);
      g.strokeStyle=cell.keep?'#89ffed':'#5d768b';g.lineWidth=.9;
      g.strokeRect(x-dx,y-dy,dx*2,dy*2);
      if(min(dx,dy)>4) {
        g.fillStyle=cell.keep?'#affff5':'#829bb4';
        g.beginPath();g.arc(x,y,min(2,min(dx,dy)*.22),0,PI*2);g.fill();
      }
    }
    const spot=local(best);
    g.beginPath();g.arc(spot.x,spot.y,5,0,2*PI);g.fillStyle=orange;g.fill();
    g.lineWidth=1.5;g.strokeStyle='#09192b';g.stroke();
    const noteY=top+height-(a.small?17:24);
    g.textAlign='left';
    for (const [j,[color,txt]] of [[cyan,'保留 '+row.kept],['#9bb1c8','排除 '+row.pruned],[orange,'最佳点']].entries()) {
      g.fillStyle=color;g.fillText('● '+txt,left+15+j*(width-18)/3,noteY);
    }
  }

  function draw(a,i) {
    const state = get(i);
    a.pen.save();
    a.pen.setLineDash([]);
    if (state.i===6) magnifier(a,state.row);
    else if (state.i===last) {
      const best=state.row.best, pt=a.project(best);
      a.ring(best,best.km);
      for(const [j,island] of islands.entries()) {
        const end=a.project(island);
        a.line(pt,end,'#b9fff4d9',true);a.dot(end,cyan,3.8);
        a.label(end,island.name,[-45,45,0][j],j===2?25:-24);
      }
      a.dot(pt,orange,5,true);
      a.label(pt,'尼莫点',0,-29,null,'coast');
    } else globeCells(a,state);
    a.pen.restore();
  }

  function update() {
    if (!container) return;
    const s=get();
    const controls=container.querySelector('.os-controls');
    container.querySelector('.os-copy').innerHTML=reading(s);
    controls.querySelector('.os-rounds').hidden=position!==6;
    controls.querySelector('.os-rounds input').value=s.row.round;
    controls.querySelector('.os-rounds span:last-child').textContent='第 '+s.row.round+' 轮';
    controls.querySelector('.os-timeline input').value=position;
    controls.querySelector('.os-timeline span').textContent=(position+1)+' / '+durations.length;
    controls.querySelector('[data-solver=previous]').disabled=!position;
    controls.querySelector('[data-solver=next]').textContent=position===last?'查看尼莫点':'下一步';
    controls.querySelector('[data-solver=play]').textContent=timer?'暂停运行':position===last?'重新运行':position?'继续运行':'自动运行';
  }
  function schedule() {
    clearTimeout(timer);
    timer=setTimeout(()=>{
      if (position===last) {finish();return;}
      position++;schedule();update();M.fly(camera(),680);
    },durations[position]);
  }
  function play() {
    if(timer||!container)return;
    if(position===last){position=0;fine=7;M.fly(camera(),650);}
    schedule();update();
  }
  function pause() {
    clearTimeout(timer);timer=0;update();
  }
  function stop() {
    clearTimeout(timer);timer=0;
    if(container)M.cancel();
    container=onFinish=null;
  }
  function reset() {stop();position=0;fine=7;}
  function seek(i,ms=480) {
    clearTimeout(timer);timer=0;
    position=clamp(Math.round(i),0,last);
    update();M.fly(camera(),ms);
  }
  function finish() {
    const fn=onFinish;stop();fn?.();
  }
  function bind(panel, done) {
    container=panel.querySelector('.os-solver');
    if(!container)return;
    onFinish=done;
    container.onclick=e=>{
      const action=e.target.closest('[data-solver]')?.dataset.solver;
      if(!action)return;
      e.stopPropagation();
      if(action==='play')timer?pause():play();
      if(action==='previous')seek(position-1);
      if(action==='next')position===last?finish():seek(position+1);
    };
    container.querySelector('.os-timeline input').oninput=e=>seek(+e.target.value,0);
    container.querySelector('.os-rounds input').oninput=e=>{
      fine=+e.target.value-1;seek(6,0);
    };
    update();
    M.fly(camera(),540);
  }
  window.OSSolver={html,bind,draw,play,pause,stop,reset,seek,camera,
    length:durations.length,
    get current(){return get();},get index(){return position;},get playing(){return !!timer;}
  };
})();
