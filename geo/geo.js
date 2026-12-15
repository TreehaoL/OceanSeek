(() => {
  'use strict';

  const RAD = Math.PI / 180;
  const A = 6378.137, F = 1 / 298.257223563, B = A * (1 - F);
  const E2 = F * (2 - F);
  const islands = [
    {name: '迪西环礁', en: 'Ducie (Pandora)', lat: -24.6776, lon: -124.79052},
    {name: '莫图努伊岛', en: 'Motu Nui', lat: -27.20814, lon: -109.4592},
    {name: '马赫岛', en: 'Maher', lat: -72.96584, lon: -126.3752202}
  ];
  const nemo = {lat: -(48 + 52.6 / 60), lon: -(123 + 23.6 / 60), km: 2688};
  const summary = window.OSOverview;
  const count = window.OSShore?.[0] ?? summary.count;
  let leaf,scale,geo,xyz,strips,tree,loading,mask;
  const probes = new Map();
  for(const [lat,lon,land,km,a,b] of summary?.points || []) {
    probes.set(lat+","+lon,{land:!!land,km,lat:a,lon:b});
  }
  function initialize() {
    if(tree)return;
    const [n,size,precision,data]=window.OSShore;
    if(n!==count)throw Error("Mismatched shoreline and overview");
    leaf=size;scale=precision;
    geo = new Float64Array(count * 4);
    xyz = new Float64Array(count * 6);
    strips = Array.from({length:360},()=>[]);
    decode(data);
    tree = new Float64Array((2 << Math.ceil(Math.log2(count/leaf))) * 6);
    build(1,0,count);
  }
  function loadShore(){
    if(tree)return Promise.resolve();
    if(!loading)loading=window.OSLoad.script("./geo/earth-data.js")
      .then(initialize).catch(err=>{loading=null;throw err});
    return loading;
  }

  // Inverse WGS84 distance (Vincenty). Only nearby shores are compared.
  function distance(lat1, lon1, lat2, lon2) {
    const u1 = Math.atan((1 - F) * Math.tan(lat1 * RAD));
    const u2 = Math.atan((1 - F) * Math.tan(lat2 * RAD));
    const s1 = Math.sin(u1), c1 = Math.cos(u1), s2 = Math.sin(u2), c2 = Math.cos(u2);
    const L = (lon2 - lon1) * RAD;
    let lambda = L, sinSigma, cosSigma, sigma, cos2a, m;
    for (let i = 0; i < 12; i++) {
      const sl = Math.sin(lambda), cl = Math.cos(lambda);
      sinSigma = Math.hypot(c2 * sl, c1 * s2 - s1 * c2 * cl);
      if (sinSigma === 0) return 0;
      cosSigma = s1 * s2 + c1 * c2 * cl;
      sigma = Math.atan2(sinSigma, cosSigma);
      const sina = c1 * c2 * sl / sinSigma;
      cos2a = Math.max(0, 1 - sina * sina);
      m = cos2a < 1e-14 ? 0 : cosSigma - 2 * s1 * s2 / cos2a;
      const C = F * cos2a * (4 + F * (4 - 3 * cos2a)) / 16;
      const prev = lambda;
      lambda = L + (1 - C) * F * sina *
        (sigma + C * sinSigma * (m + C * cosSigma * (2 * m * m - 1)));
      if (Math.abs(lambda - prev) < 1e-12) break;
    }
    const u = cos2a * E2 / (1 - E2);
    const a = 1 + u / 16384 * (4096 + u * (-768 + u * (320 - 175 * u)));
    const b = u / 1024 * (256 + u * (-128 + u * (74 - 47 * u)));
    const delta = b * sinSigma * (m + b / 4 * (cosSigma * (2 * m * m - 1) -
      b / 6 * m * (4 * sinSigma * sinSigma - 3) * (4 * m * m - 3)));
    return B * a * (sigma - delta);
  }

  function position(lat, lon, buffer, offset) {
    const s = Math.sin(lat * RAD);
    const n = A / Math.sqrt(1 - E2 * s * s);
    const r = n * Math.cos(lat * RAD);
    buffer[offset] = r * Math.cos(lon * RAD);
    buffer[offset + 1] = r * Math.sin(lon * RAD);
    buffer[offset + 2] = n * (1 - E2) * s;
  }

  function decode(encoded) {
    const bytes = atob(encoded);
    let cursor = 0, x = 0, y = 0;
    function read() {
      let v = 0, shift = 0, c;
      do {
        c = bytes.charCodeAt(cursor++);
        v |= (c & 127) << shift;
        shift += 7;
      } while (c & 128);
      return (v >>> 1) ^ -(v & 1);
    }
    for (let j = 0; j < count; j++) {
      const i = j * 4;
      for (let k = 0; k < 2; k++) {
        x += read();
        y += read();
        geo[i + 2*k] = x / scale;
        geo[i + 2*k+1] = y / scale;
        position(y / scale, x / scale, xyz, j * 6 + 3 * k);
      }
      const west = Math.floor(Math.min(geo[i], geo[i+2]));
      const east = Math.floor(Math.max(geo[i], geo[i+2]));
      for (let s = west; s <= east && s < 180; s++) strips[s + 180].push(i);
    }
    if (cursor !== bytes.length) throw new Error('Invalid shoreline payload');
    for (let j = 0; j < strips.length; j++) strips[j] = Int32Array.from(strips[j]);
  }

  // Binary hierarchy over the reordered segments. Bounding boxes use Cartesian
  // coordinates, so points on opposite sides of the date line remain neighbors.
  function build(node, start, end) {
    const i = node * 6;
    if (end - start > leaf) {
      const mid = (start + end) >> 1;
      build(2 * node, start, mid);
      build(2 * node + 1, mid, end);
      for (let k = 0; k < 3; k++) {
        tree[i+k] = Math.min(tree[2*i+k], tree[2*i+6+k]);
        tree[i+3+k] = Math.max(tree[2*i+3+k], tree[2*i+9+k]);
      }
    } else {
      for (let k = 0; k < 3; k++) {
        let min = Infinity, max = -Infinity;
        for (let j = start * 6 + k; j < end * 6; j += 3) {
          min = Math.min(min, xyz[j]);
          max = Math.max(max, xyz[j]);
        }
        tree[i+k] = min;
        tree[i+3+k] = max;
      }
    }
  }

  // Count crossings along a meridian to the North Pole, over the Arctic Ocean.
  function isLand(lat, lon) {
    if (lat <= -89.9999) return true;
    if (!tree) {
      const col=Math.floor((lon+180)*6)%2160;
      const row=Math.min(1079,Math.floor((90-lat)*6));
      return !seaMask(2160,1080)[row*2160+col];
    }
    let inside = false;
    const strip = strips[Math.floor(lon) + 180];
    for (let j = 0; j < strip.length; j++) {
      const i = strip[j], x = geo[i], x2 = geo[i+2];
      if ((x > lon) !== (x2 > lon) &&
          geo[i+1] + (geo[i+3] - geo[i+1]) * (lon - x) / (x2 - x) > lat) inside = !inside;
    }
    return inside;
  }

  function query(lat, lon) {
    if (!Number.isFinite(lat) || Math.abs(lat) > 90 || !Number.isFinite(lon)) {
      throw new RangeError('Expected valid latitude and longitude in degrees');
    }
    if(!tree) {
      const saved=probes.get(lat+","+lon);
      if(saved)return {...saved};
      throw Error("Load the shoreline before measuring an arbitrary point");
    }
    lon = ((lon + 180) % 360 + 360) % 360 - 180;
    const p = [0, 0, 0];
    position(lat, lon, p, 0);
    const [x,y,z] = p;
    let km = Infinity, limit = Infinity, nearLat, nearLon;

    function consider(a, b) {
      const d = distance(lat, lon, a, b);
      if (d < km) {
        km = d; nearLat = a; nearLon = b;
        // Upper chord bound from the largest WGS84 radius of curvature.
        const chord = 12800 * Math.sin(Math.min(d / 12800, Math.PI / 2)) + 0.15;
        limit = chord * chord;
      }
    }
    function lower(node) {
      const i = node * 6;
      const dx = Math.max(tree[i] - x, 0, x - tree[i+3]);
      const dy = Math.max(tree[i+1] - y, 0, y - tree[i+4]);
      const dz = Math.max(tree[i+2] - z, 0, z - tree[i+5]);
      return dx * dx + dy * dy + dz * dz;
    }
    function visit(node, start, end) {
      if (end - start > leaf) {
        const mid = (start + end) >> 1;
        const a = lower(2 * node), b = lower(2 * node + 1);
        if (a <= b) {
          if (a <= limit) visit(2 * node, start, mid);
          if (b <= limit) visit(2 * node + 1, mid, end);
        } else {
          if (b <= limit) visit(2 * node + 1, mid, end);
          if (a <= limit) visit(2 * node, start, mid);
        }
        return;
      }
      for (let j = start; j < end; j++) {
        const i = j * 6;
        const dx = x - xyz[i], dy = y - xyz[i+1], dz = z - xyz[i+2];
        const tx = xyz[i+3] - xyz[i], ty = xyz[i+4] - xyz[i+1], tz = xyz[i+5] - xyz[i+2];
        const t = Math.max(0, Math.min(1, (dx * tx + dy * ty + dz * tz) /
          (tx * tx + ty * ty + tz * tz)));
        const d = (dx - t * tx)**2 + (dy - t * ty)**2 + (dz - t * tz)**2;
        if (d > limit) continue;
        const k = j * 4;
        consider(geo[k+1] + t * (geo[k+3] - geo[k+1]), geo[k] + t * (geo[k+2] - geo[k]));
      }
    }
    visit(1, 0, count);
    // Include three tiny island vertices absent or generalized in the 1:10m map.
    for (const island of islands) {
      if (Math.abs(lat - island.lat) * 110 < km) consider(island.lat, island.lon);
    }
    return {land: km < 1e-7 || isLand(lat, lon), km, lat: nearLat, lon: nearLon};
  }

  function trace() {
    let cells = [], best = null, tested = 0;
    const rounds = [];
    for (let lat = -75; lat <= 75; lat += 30) {
      for (let lon = -165; lon <= 165; lon += 30) cells.push({lat, lon, parent: -1});
    }
    // Distance to a set can increase by at most the distance moved. Drop cells
    // whose center + corner bound cannot beat the current best ocean center.
    for (let half = 15; half > 0.00005; half /= 2) {
      const prev = best, next = [];
      let winner = null, upper = 0;
      for (const [id, cell] of cells.entries()) {
        const {lat, lon} = cell;
        const shore = query(lat, lon);
        const maxCos = Math.cos(Math.max(0, Math.abs(lat) - half) * RAD);
        const radius = half * 112 * Math.hypot(1, maxCos);
        // For a land center, distance to the set of all land is zero.
        const km = shore.land ? 0 : shore.km;
        Object.assign(cell, {id, half, shore, km, radius, bound: km + radius});
        if (!shore.land && (!winner || km > winner.km)) winner = cell;
        upper = Math.max(upper, cell.bound);
      }
      if (winner && (!best || winner.km > best.km)) best = winner;
      let kept = 0;
      const last = half / 2 <= 0.00005;
      for (const cell of cells) {
        cell.keep = cell.bound >= best.km;
        if (!cell.keep) continue;
        kept++;
        if (last) continue;
        const {lat, lon, id} = cell;
        for (const a of [-half/2, half/2]) {
          for (const b of [-half/2, half/2]) next.push({lat: lat + a, lon: lon + b, parent: id});
        }
      }
      tested += cells.length;
      rounds.push({round: rounds.length + 1, cells, half, best, winner, upper, kept,
        pruned: cells.length - kept, improved: best !== prev, tested});
      cells = next;
    }
    return rounds;
  }

  function search() {
    return trace().filter(row => row.improved).map(({best: {lat,lon,km}}) => ({lat,lon,km}));
  }

  // Clip entire ECEF subtrees before projecting any of their edges. Scaling the
  // polar axis removes flattening; each resulting point has length N/A in [1,1.004].
  function coastPath(ctx, {lat, lon, cx, cy, r, w, h}) {
    if(!tree){
      if(!loading)loadShore().then(()=>window.SeaMap?.paint()).catch(()=>{});
      return 0;
    }
    const sa = Math.sin(lat * RAD), ca = Math.cos(lat * RAD);
    const sb = Math.sin(lon * RAD), cb = Math.cos(lon * RAD);
    const polar = 1 / (1 - E2);
    const left = (-cx-2) / r * A * 1.004, right = (w-cx+2) / r * A * 1.004;
    const top = (cy+2) / r * A * 1.004, bottom = (cy-h-2) / r * A * 1.004;
    let drawn = 0;
    function render(node, start, end) {
      const i = node * 6;
      const x = (tree[i] + tree[i+3]) / 2, a = tree[i+3] - x;
      const y = (tree[i+1] + tree[i+4]) / 2, b = tree[i+4] - y;
      const z = (tree[i+2] + tree[i+5]) * polar / 2, c = tree[i+5] * polar - z;
      const across = cb * y - sb * x, dx = Math.abs(sb)*a + Math.abs(cb)*b;
      if (across < left-dx || across > right+dx) return;
      const radial = cb * x + sb * y, dr = Math.abs(cb)*a + Math.abs(sb)*b;
      if (ca * (radial + dr) + sa * z + Math.abs(sa) * c < 0) return;
      const north = ca * z - sa * radial, dy = ca*c + Math.abs(sa)*dr;
      if (north < bottom-dy || north > top+dy) return;
      if (end - start > leaf) {
        const mid = (start + end) >> 1;
        render(2 * node, start, mid);
        render(2 * node + 1, mid, end);
        return;
      }
      for (let j = start * 6; j < end * 6; j += 6) {
        const x1 = xyz[j], y1 = xyz[j+1], z1 = xyz[j+2]*polar;
        const x2 = xyz[j+3], y2 = xyz[j+4], z2 = xyz[j+5]*polar;
        const v1 = cb*x1 + sb*y1, v2 = cb*x2 + sb*y2;
        if (ca*v1 + sa*z1 < 0 || ca*v2 + sa*z2 < 0) continue;
        const k1 = r / Math.sqrt(x1*x1 + y1*y1 + z1*z1);
        const k2 = r / Math.sqrt(x2*x2 + y2*y2 + z2*z2);
        const ax = cx + k1*(cb*y1 - sb*x1), ay = cy - k1*(ca*z1 - sa*v1);
        const bx = cx + k2*(cb*y2 - sb*x2), by = cy - k2*(ca*z2 - sa*v2);
        if (Math.max(ax,bx) < -2 || Math.min(ax,bx) > w+2 ||
            Math.max(ay,by) < -2 || Math.min(ay,by) > h+2) continue;
        ctx.moveTo(ax,ay);
        ctx.lineTo(bx,by);
        drawn++;
      }
    }
    ctx.beginPath();
    render(1, 0, count);
    return drawn;
  }

  // Apply the spherical classroom circle to every filter mean, before considering concentration.
  const observations = window.OSFilters.map(([lat, lon, conc, error, yacht, liters, date]) => {
    const ship = yacht === 1 ? 'Turn the Tide on Plastic' : 'AkzoNobel';
    const a = Math.sin((lat - nemo.lat) * RAD / 2)**2 +
      Math.cos(lat * RAD) * Math.cos(nemo.lat * RAD) * Math.sin((lon - nemo.lon) * RAD / 2)**2;
    return {lat, lon, km: 12742 * Math.asin(Math.sqrt(a)), conc, error, ship, liters, date};
  });
  const samples = observations.filter(row => row.km <= nemo.km).sort((a,b) => a.km - b.km);

  if(window.OSShore)initialize();
  // Sweep each longitude once. The same coast crossings drive isLand and the raster mask.
  function seaMask(width,height) {
    if(summary && width===2160 && height===1080){
      if(!mask) {
        const data=atob(summary.runs);
        mask=new Uint8Array(width*height);
        let at=0,value=summary.first;
        for(let i=0;i<data.length;i++){
          const n=data.charCodeAt(i);
          mask.fill(value,at,at+n);
          at+=n;
          if(n!==255)value=1-value;
        }
        if(at!==mask.length)throw Error("Invalid sea mask");
      }
      return mask;
    }
    const raster=new Uint8Array(width*height);
    for(let x=0;x<width;x++){
      const lon=(x+.5)*360/width-180, cuts=[];
      for(const i of strips[Math.floor(lon)+180]){
        const a=geo[i],b=geo[i+2];
        if((a>lon)!==(b>lon))cuts.push(geo[i+1]+(geo[i+3]-geo[i+1])*(lon-a)/(b-a));
      }
      cuts.sort((a,b)=>b-a);
      let j=0;
      for(let y=0;y<height;y++){
        const lat=90-(y+.5)*180/height;
        while(j<cuts.length&&cuts[j]>lat)j++;
        raster[x+y*width]=1-(j&1);
      }
    }
    return raster;
  }
  window.OSGeo = {query, search, trace, coastPath, samples, observations, islands, nemo, count, seaMask, isLand,
    loadShore,canQuery:(lat,lon)=>!!tree||probes.has(lat+","+lon),get precise(){return !!tree}};
})();
