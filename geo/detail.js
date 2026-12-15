(() => {
  'use strict';
  const D = Math.PI / 180;
  const {islands, nemo, coastPath} = window.OSGeo;
  const group = new Set(['海域', '海峡', '河口', '海湾', '大洋']);
  const coast = new Set(['城市', '岛屿', '海角']);
  const aliases = {
    '珠江口':'大湾区|粤港澳|珠三角', '南海':'南中国海|中国南海',
    '尼莫点':'nemo|pointnemo|海洋难抵极', '迪西环礁':'迪西岛|杜西岛|ducie|pandora',
    '莫图努伊岛':'莫图努伊|莫图努伊小岛|motunui', '马赫岛':'马厄岛|maher',
    '加里曼丹岛':'婆罗洲', '大溪地岛':'塔希提岛', '瓦胡岛':'欧胡岛',
    '加拉帕戈斯群岛':'科隆群岛', '皮特凯恩岛':'皮特肯岛',
    '香港':'中国香港|香港特别行政区', '澳门':'中国澳门|澳门特别行政区',
    '台湾岛':'台湾省|中国台湾', '广州':'广州市|guangzhou'
  };
  const clean = s => String(s || '').toLowerCase().replace(/[\s·-]/g, '').trim();
  const data = [
    ...islands.map(({name, lat, lon}) => [name, '岛屿', lat, lon, 4]),
    ...window.OSNames
  ].map(([name, type, lat, lon, level]) => ({name, type, lat, lon, level}))
    .sort((a,b) => a.level - b.level);
  const lookup = [{name:'尼莫点', type:'参考点', lat:nemo.lat, lon:nemo.lon}, ...data];
  const anchors = data.filter(p => coast.has(p.type));
  const entry = ({name, type, lat, lon}) => ({name, type, lat, lon});

  function find(text) {
    const q = clean(text);
    if (!q) return [];
    const ranks = [[], [], [], []];
    for (const point of lookup) {
      const {name, type} = point;
      if (q === name || (type === '城市' && q === name+'市')) ranks[0].push(point);
      else if (name.startsWith(q)) ranks[1].push(point);
      else if (name.includes(q)) ranks[2].push(point);
      else if (Object.hasOwn(aliases, name) && clean(aliases[name]).split('|').some(a => a.includes(q))) {
        ranks[3].push(point);
      }
    }
    return ranks.flat().slice(0, 10).map(entry);
  }

  // A reference is a named location, not a replacement for the measured shore.
  function nearest(lat, lon) {
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat)>90) return null;
    let min = Math.sin(350 / 12742)**2, ref;
    const c = Math.cos(lat * D);
    for (const pt of anchors) {
      if (Math.abs(pt.lat - lat) > 3.2) continue;
      const a = Math.sin((pt.lat-lat) * D/2)**2 +
        c * Math.cos(pt.lat * D) * Math.sin((pt.lon-lon) * D/2)**2;
      if (a < min) { min = a; ref = pt; }
    }
    return ref ? {...entry(ref), km: 12742 * Math.asin(Math.sqrt(min))} : null;
  }

  const family = '"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif';
  const widths = new Map();
  function measure(ctx, text) {
    const key = ctx.font + text;
    if (!widths.has(key)) widths.set(key, ctx.measureText(text).width);
    return widths.get(key);
  }

  function drawLabels(ctx, {project, zoom=1, small, w,h,cx,cy,r,exclude=[],onLabel}) {
    const taken = [...(exclude || [])], visible = [];
    const level = zoom * (small ? .82 : 1);
    const pad = small ? 5 : 8;
    const maxCount = Math.max(4, Math.min(44, Math.round(w*h/(small ? 15000 : 24700))));
    function fits(box) {
      const {x,y,w:width,h:height} = box;
      if (x < pad || x + width > w-pad || y < pad || y + height > h-pad) return false;
      const dx = Math.max(Math.abs(x - cx), Math.abs(x + width - cx));
      const dy = Math.max(Math.abs(y - cy), Math.abs(y + height - cy));
      if (dx*dx + dy*dy > (r-4)**2) return false;
      return !taken.some(b => x < b.x+b.w+pad && x+width+pad > b.x &&
        y < b.y+b.h+pad && y+height+pad > b.y);
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const item of data) {
      if (item.level > level || visible.length >= maxCount) break;
      const {type,name} = item;
      if (visible.includes(name)) continue;
      const ocean = type === '大洋', water = group.has(type), city = type === '城市';
      const area = ocean || type === '海域' || type === '群岛' || type === '半岛';
      // Large-area anchors give way to individual islands and towns as the view narrows.
      if (ocean && (level > 5 || (name === '太平洋' || name === '大西洋') && level >= 2)) continue;
      if (area && level > Math.max(14,item.level*4)) continue;
      const p = project(item);
      if (p.z < .16 || p.x < pad || p.y < pad || p.x > w-pad || p.y > h-pad) continue;
      const size = (small ? 11 : 13) + (ocean ? 4 : area ? 1.5 : 0);
      ctx.font = (water ? '500 ' : '600 ') + size + 'px ' + family;
      const text = ocean ? [...name].join(' ') : name;
      const width = measure(ctx,text) + 6, height = size + 5;
      const offset = 5 + width/2;
      const candidates = area || water ? [[0,0]] :
        [[offset,0], [-offset,0], [0,-height], [0,height]];
      for (const [dx,dy] of candidates) {
        const x = p.x + dx, y = p.y + dy;
        const l = Math.min(x-width/2,p.x-3), t = Math.min(y-height/2,p.y-3);
        const box = {x:l, y:t, w:Math.max(x+width/2,p.x+3)-l, h:Math.max(y+height/2,p.y+3)-t};
        if (!fits(box)) continue;
        taken.push(box);
        visible.push(name);
        onLabel?.(name,box);
        ctx.globalAlpha = Math.min(1, (p.z - .13)*5) * (ocean ? .81 : .98);
        ctx.lineWidth = ocean ? 3.8 : 3.4;
        ctx.strokeStyle = 'rgba(2,16,32,.9)';
        ctx.strokeText(text, x, y);
        const color = water ? '#91eaff' : city ? '#fff6dc' : '#e0ffef';
        ctx.fillStyle = color;
        ctx.fillText(text, x, y);
        if (!area && !water) {
          ctx.beginPath();
          ctx.arc(p.x,p.y,city ? 2.3 : 2,0,Math.PI*2);
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fill();
        }
        break;
      }
    }
    return visible;
  }

  function draw(ctx, view) {
    const {zoom=1, coasts=true, labels=true, r} = view;
    let segments = 0, visible = [];
    if (r > 0 && (coasts || labels)) {
      ctx.save();
      ctx.setLineDash([]);
      if (coasts && zoom >= 3) {
        segments = coastPath(ctx, view);
        if (segments) {
          ctx.lineCap = 'round';
          ctx.globalAlpha = Math.min(.88, .25 + (zoom-3)*.15);
          if (zoom >= 6) {
            ctx.lineWidth = 2.6;
            ctx.strokeStyle = 'rgba(0,20,36,.69)';
            ctx.stroke();
          }
          ctx.lineWidth = zoom >= 10 ? 1.2 : .85;
          ctx.strokeStyle = '#8ce8dc';
          ctx.stroke();
        }
      }
      if (labels) visible = drawLabels(ctx, view);
      ctx.restore();
      ctx.beginPath();
    }
    return {segments, labels: visible};
  }

  window.OSDetail = {find, nearest, draw, count: data.length};
})();
