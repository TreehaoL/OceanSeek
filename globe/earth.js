// NASA Earth Observatory, Blue Marble: Next Generation, August 2004.
// https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/
// Source: world.topo.bathy.200408.3x21600x21600.{A1..D2}.jpg.
// preview.js: blue-marble.js (5400 x 2700), Lanczos to 2048 x 1024, WebP Q80.
// 0..799: JPEG 1/2 decode, 40 x 20 tiles at WebP Q73. 800..871: 1/8, 12 x 6 at Q83.
(() => {
  "use strict";
  const url = new URL("blue-marble.js", document.currentScript.src);
  const rad = Math.PI / 180;
  const tau = Math.PI * 2;
  const pageSize = 1080, midSize = 900, tileCount = 872;
  const slots = (navigator.deviceMemory || 8) <= 4 || matchMedia("(max-width:800px)").matches ? 10 : 16;
  let preview, atlas, fullImage;

  // A local data URI keeps both WebGL and getImageData usable under file://.
  function loadImage(lite) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.onload = () => {
        const key = lite ? "preview" : "texture";
        const image = new Image();
        image.decoding = "async";
        image.onload = () => resolve(image);
        image.onerror = reject;
        if (OceanGlobe[key]) image.src = OceanGlobe[key];
        else reject(new Error("Missing globe texture"));
        delete OceanGlobe[key];
        s.remove();
      };
      s.onerror = e => { s.remove(); reject(e); };
      s.fetchPriority = lite ? "high" : "low";
      s.src = lite ? new URL("preview.js",url).href : url.href;
      document.head.append(s);
    });
  }
  function loadAtlas() {
    return atlas ??= loadImage(false).then(image=>fullImage=image).catch(error=>{
      atlas = null;
      throw error;
    });
  }
  function firstFrame() {
    if (fullImage) return Promise.resolve(fullImage);
    return preview ??= loadImage(true).catch(loadAtlas);
  }

  function gridStep(r) {
    return r<980 ? 15 : r<2600 ? 5 : r<6100 ? 2 : r<12600 ? 1 : r<25000 ? 0.5 : 0.25;
  }

  // The two detail levels use a common page table. Coordinates are row-major,
  // west to east and north to south; longitude wraps at the date line.
  function page(u,v,cols) {
    return (cols===40 ? 0 : 800) + Math.floor(u*cols) + Math.floor(v*cols/2)*cols;
  }

  function visibleTiles(lat,lon,r,x,y,w,h,top=0,bottom=h) {
    if (r < Math.max(690,h*0.61)) return [];
    const s = Math.sin(lat), c = Math.cos(lat);
    const scores = new Map(), mid = new Map();
    const high = r > Math.max(2120,Math.max(w,h)*1.27);
    function mark(map,id,value) {
      if (!map.has(id) || value < map.get(id)) map.set(id,value);
    }
    function sample(xx,yy) {
      const X = (xx-x)/r, Y = (y-yy)/r;
      const a = 1 - X*X - Y*Y;
      if (a<=0) return;
      const z = Math.sqrt(a);
      const u = (2.5 + (lon+Math.atan2(X,z*c-Y*s))/tau)%1;
      const v = Math.max(0,Math.min(0.99999999,0.5-Math.asin(Y*c+z*s)/Math.PI));
      const score = X*X+Y*Y;
      mark(mid,page(u,v,12),score);
      if (high) mark(scores,page(u,v,40),score);
    }
    sample(x,y);
    for (let i=0; i<=32; ++i) {
      for (let j=0; j<=24; ++j) sample(i*w/32,top+j*(bottom-top)/24);
    }
    const order = map => Array.from(map.keys()).sort((a,b)=>map.get(a)-map.get(b));
    if (!high) return order(mid).slice(0,slots);
    if (scores.size <= slots) return order(scores);
    const base = order(mid).slice(0,Math.floor(slots/2));
    return [...base,...order(scores).slice(0,slots-base.length)];
  }

  // Script-wrapped WebP avoids cross-origin restrictions when opened from disk.
  const pending = new Map();
  function loadTile(id) {
    if (pending.has(id)) return pending.get(id).promise;
    const s = document.createElement("script");
    let resolve;
    const promise = new Promise(done=>{resolve=done});
    const finish = img => {
      s.remove();
      pending.delete(id);
      resolve(img);
    };
    pending.set(id,{promise,finish});
    s.onerror = () => finish(null);
    s.src = new URL("tiles/"+id+".js",url).href;
    document.head.append(s);
    return promise;
  }

  class TileCache {
    constructor(refresh) {
      this.refresh = refresh;
      this.ids = [];
      this.busy = new Set();
      this.errors = new Map();
      this.wanted = [];
    }

    pause() {
      this.wanted = [];
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }

    repaint() {
      if (!this.raf) this.raf = requestAnimationFrame(()=>{
        this.raf = 0;
        this.refresh();
      });
    }

    fill() {
      for (const id of this.wanted) {
        if (this.busy.size >= 4) break;
        if (this.ids.includes(id) || this.busy.has(id) || this.errors.get(id)>Date.now()) continue;
        this.busy.add(id);
        loadTile(id).then(img=>{
          this.busy.delete(id);
          if (!img) this.errors.set(id,Date.now()+30000);
          if (img && this.wanted.includes(id)) {
            const index = this.ids.length < slots ? this.ids.length :
              this.ids.findIndex(old=>!this.wanted.includes(old));
            if (index>=0) {
              this.upload(index,id,img,this.ids[index]);
              this.ids[index] = id;
              this.repaint();
            }
          }
          this.fill();
        });
      }
    }
  }

  const vertex = `#version 300 es
    void main() {
      vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
      gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
    }`;

  const fragment = `#version 300 es
    precision highp float;
    uniform vec2 origin;
    uniform vec2 scale;
    uniform vec3 camera;  // sin(lat), cos(lat), lon
    uniform sampler2D surface;
    uniform sampler2D overview;
    uniform float surfaceBlend;
    uniform float tileBlend[16];
    uniform highp sampler2DArray atlas;
    uniform highp usampler2D pages;
    uniform sampler2D fieldData;
    uniform bool showField;
    uniform float brightness;
    uniform float spacing;
    uniform float radius;
    uniform float density;
    out vec4 color;
    const float PI = 3.141592653589793;

    vec3 detail(vec2 loc,vec2 dx,vec2 dy,vec3 fallback) {
      vec2 cells = vec2(40.,20.);
      vec2 q = loc*cells;
      int id = int(q.x)+40*int(q.y);
      int layer = int(texelFetch(pages,ivec2(id,0),0).r)-1;
      float side = 1080.;
      if (layer < 0) {
        cells = vec2(12.,6.);
        side = 900.;
        q = loc*cells;
        id = 800 + int(q.x)+12*int(q.y);
        layer = int(texelFetch(pages,ivec2(id,0),0).r)-1;
      }
      if (layer < 0) return fallback;
      vec2 pos = clamp(fract(q)*side,vec2(0.5),vec2(side-0.5))/1080.;
      vec3 samplePos = vec3(pos,float(layer));
      float footprint = max(length(dx*cells),length(dy*cells))*side;
      if (footprint < 1.45) return mix(fallback,texture(atlas,samplePos).rgb,tileBlend[layer]);
      vec2 off = min(vec2(1.5),0.23*(abs(dx)+abs(dy))*cells*side)/1080.;
      off = min(off,max(vec2(0.),vec2((side-0.5)/1080.)-pos));
      vec3 fine = 0.25*(texture(atlas,samplePos+vec3(off,0.)).rgb
                 + texture(atlas,samplePos-vec3(off,0.)).rgb
                 + texture(atlas,samplePos+vec3(off.x,-off.y,0.)).rgb
                 + texture(atlas,samplePos-vec3(off.x,-off.y,0.)).rgb);
      return mix(fallback,fine,tileBlend[layer]);
    }

    void main() {
      vec2 p = (gl_FragCoord.xy - origin) / scale;
      float r = length(p);
      float sun = clamp(0.58 + dot(p, vec2(-0.29,0.34)), 0.1, 1.);
      float haloWidth = min(radius, 560.);
      float d = max(0.0, (r - 1.0) * radius / haloWidth);
      float glow = (0.25 + 0.75*sun) *
                   (0.57*exp(-162.0*d) + 0.26*exp(-33.0*d) + 0.095*exp(-10.0*d));
      vec3 halo = mix(vec3(0.02,0.37,0.96),vec3(0.54,0.94,1.),exp(-142.0*d));
      vec4 atmosphere = vec4(halo * glow, glow);
      float coverage = clamp((1.0-r)*radius*density + 0.5, 0.0, 1.0);
      if (coverage == 0.0) {
        color = atmosphere;
        return;
      }

      // Invert an orthographic camera: east and north are screen x and y.
      float z = sqrt(max(0.0, 1.0 - dot(p,p)));
      float north = p.y*camera.y + z*camera.x;
      float along = z*camera.y - p.y*camera.x;
      float lat = atan(north, length(vec2(p.x,along)));
      float lon = camera.z + atan(p.x,along);
      vec2 uv = vec2(0.5 + lon/(2.0*PI),0.5 - lat/PI);
      vec2 dx = dFdx(uv), dy = dFdy(uv);
      dx.x -= round(dx.x);
      dy.x -= round(dy.x);
      vec3 raw = textureGrad(surface,uv,0.78*dx,0.78*dy).rgb;
      if (surfaceBlend<1.) {
        raw = mix(textureGrad(overview,uv,0.78*dx,0.78*dy).rgb,raw,surfaceBlend);
      }
      if (radius > 665.) {
        vec2 loc = vec2(fract(uv.x),clamp(uv.y,0.,0.9999998));
        raw = mix(raw,detail(loc,dx,dy,raw),smoothstep(665.,900.,radius));
      }

      // Lift low-contrast seafloor relief without bleaching the ice caps.
      float water = smoothstep(0.01,0.065,raw.b - raw.r);
      vec3 sea = vec3(0.012,0.079,0.193) + raw*vec3(0.80,1.17,1.06);
      sea.g += 0.33 * raw.b;
      vec3 land = pow(raw,vec3(0.78)) * vec3(0.94,1.04,1.05)
                  + vec3(0.014,0.034,0.056);
      water *= 1. - smoothstep(0.43,0.73,raw.r);
      vec3 base = mix(land,sea,water);
      vec3 n = vec3(p,z);
      float light = dot(n,vec3(-0.49,0.54,0.68));
      float diffuse = smoothstep(-0.58,0.88,light);
      base *= mix(vec3(0.19,0.27,0.38),vec3(1.08,1.12,1.17),diffuse);
      float spec = max(0.,dot(n,normalize(vec3(-0.49,0.54,1.68))));
      base += vec3(0.13,0.24,0.31)*water*(0.27*pow(spec,15.)+0.49*pow(spec,75.));

      // Grid distances in CSS pixels, with longitude seams unwrapped.
      vec2 grid = vec2(360.,180.)/max(spacing,0.25);
      vec2 width = (abs(dx)+abs(dy))*grid*density;
      vec2 gap = abs(fract(uv*grid + 0.5)-0.5) / max(width,vec2(0.000001));
      float line = 1.0 - smoothstep(0.,0.91,min(gap.x,gap.y));
      if (spacing > 0.) base = mix(base,vec3(0.68,0.93,1.),line * 0.155 * smoothstep(0.1,0.52,z));
      base *= brightness;

      float haze = pow(1.-z,2.8);
      base = mix(base,vec3(0.10,0.53,1.0),haze*(0.48+0.43*sun));
      base = mix(base,vec3(0.70,0.97,1.),(0.27+0.69*sun)*exp(-0.004*haloWidth*z*z*65.));
      // Premultiplied field colors keep transparent shorelines free of dark fringes.
      if (showField) {
        vec4 ink = textureLod(fieldData,uv,0.);
        base = base*(1.-ink.a) + ink.rgb;
      }
      color = mix(atmosphere,vec4(base,1.),coverage);
    }`;

  function graphics(gl, image, tiles, options) {
    const program = gl.createProgram();
    function attach(type, src) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(shader));
      }
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER, vertex);
    attach(gl.FRAGMENT_SHADER, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program));
    }
    gl.useProgram(program);
    const param = name => gl.getUniformLocation(program, name);
    const origin = param("origin"), scale = param("scale"), camera = param("camera");
    const radius = param("radius"), density = param("density");
    const spacing = param("spacing"), exposure = param("brightness");
    const target = gl.TEXTURE_2D;
    const max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    const overview = param("overview"), surfaceBlend = param("surfaceBlend");
    const tileBlend = param("tileBlend[0]");
    const starts = new Float64Array(slots).fill(-Infinity), weights = new Float32Array(slots);
    const duration = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 175;
    const weight = (now, start) => duration ? Math.min(1,(now-start)/duration) : 1;
    const surface = gl.createTexture();
    function uploadSurface(img, texture) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(target,texture);
      gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      if (img.width > max) img = scaled(img,max);
      gl.texImage2D(target,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
      gl.generateMipmap(target);
    }
    uploadSurface(image,surface);
    let transition = null;
    tiles.upgrade = img => {
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(target,surface);
      gl.uniform1i(overview,4);
      uploadSurface(img,gl.createTexture());
      transition = performance.now();
    };
    const tex = gl.TEXTURE_2D_ARRAY, table = new Uint8Array(tileCount);
    gl.activeTexture(gl.TEXTURE1);
    gl.uniform1i(param("atlas"),1);
    gl.bindTexture(tex,gl.createTexture());
    gl.texParameteri(tex,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(tex,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(tex,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(tex,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texImage3D(tex,0,gl.RGBA8,1,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.activeTexture(gl.TEXTURE2);
    gl.uniform1i(param("pages"),2);
    gl.bindTexture(target,gl.createTexture());
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texImage2D(target,0,gl.R8UI,tileCount,1,0,gl.RED_INTEGER,gl.UNSIGNED_BYTE,table);
    const showField = param("showField");
    let uploaded;
    gl.activeTexture(gl.TEXTURE3);
    gl.uniform1i(param("fieldData"),3);
    gl.bindTexture(target,gl.createTexture());
    gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.REPEAT);
    gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    tiles.upload = (index,id,img,old)=>{
      gl.activeTexture(gl.TEXTURE1);
      if (!tiles.ids.length) {
        gl.texImage3D(tex,0,gl.RGBA8,pageSize,pageSize,slots,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      }
      gl.texSubImage3D(tex,0,0,0,index,img.width,img.height,1,gl.RGBA,gl.UNSIGNED_BYTE,img);
      if (old!==undefined) table[old]=0;
      table[id]=index+1;
      starts[index]=performance.now();
      gl.activeTexture(gl.TEXTURE2);
      gl.texSubImage2D(target,0,0,0,tileCount,1,gl.RED_INTEGER,gl.UNSIGNED_BYTE,table);
    };
    return (lat,lon,r,x,y,sx,sy) => {
      const now = performance.now();
      const blend = transition===null ? 1 : weight(now,transition);
      gl.uniform1f(surfaceBlend,blend);
      if (transition!==null && blend===1) {
        gl.uniform1i(overview,0);
        gl.deleteTexture(surface);
        transition = null;
      }
      let fading = blend<1;
      for (let i=0;i<slots;i++) {
        weights[i] = weight(now,starts[i]);
        if (weights[i]<1) fading = true;
      }
      gl.uniform1fv(tileBlend,weights);
      if (fading) tiles.repaint();
      const field = options.field;
      if (field !== uploaded) {
        gl.activeTexture(gl.TEXTURE3);
        // The sampler needs a complete texture even while the layer is off.
        gl.texImage2D(target,0,gl.RGBA,field?.width ?? 1,field?.height ?? 1,
          0,gl.RGBA,gl.UNSIGNED_BYTE,field?.rgba ?? null);
        gl.uniform1i(showField,field ? 1 : 0);
        uploaded = field;
      }
      const {width, height} = gl.canvas;
      gl.viewport(0,0,width,height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const extent = r + Math.min(r,560)*0.42;
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(Math.floor((x-extent)*sx), Math.floor(height-(y+extent)*sy),
        Math.ceil(extent*2*sx)+2,Math.ceil(extent*2*sy)+2);
      gl.uniform2f(origin,x*sx,height-y*sy);
      gl.uniform2f(scale,r*sx,r*sy);
      gl.uniform3f(camera,Math.sin(lat),Math.cos(lat),lon);
      gl.uniform1f(radius,r);
      gl.uniform1f(density,sx);
      gl.uniform1f(spacing,options.grid ? gridStep(r) : 0);
      gl.uniform1f(exposure,options.brightness);
      gl.drawArrays(gl.TRIANGLES,0,3);
      gl.disable(gl.SCISSOR_TEST);
    };
  }

  function scaled(image,width) {
    const c = document.createElement("canvas");
    c.width = width;
    c.height = width/2;
    c.getContext("2d").drawImage(image,0,0,width,width/2);
    return c;
  }

  function drawGrid(g,s,c,lon,r,x,y) {
    g.beginPath();
    let visible = false;
    function point(phi,lambda) {
      const a = Math.cos(phi), b = Math.sin(phi);
      const p = a*Math.cos(lambda-lon);
      if (s*b + c*p < 0.13) {
        visible = false;
        return;
      }
      const u = x + r*a*Math.sin(lambda-lon);
      const v = y - r*(c*b - s*p);
      if (visible) g.lineTo(u,v);
      else g.moveTo(u,v);
      visible = true;
    }
    const step = gridStep(r), inset = Math.min(step,2);
    const lonRadius = Math.min(180,Math.ceil(1.6*g.canvas.width/(rad*r*Math.max(0.02,c))));
    const latRadius = Math.min(90,Math.ceil(1.6*g.canvas.height/(rad*r)));
    const phi0 = Math.atan2(s,c)/rad;
    const lo = Math.max(-90,Math.floor(phi0-latRadius));
    const hi = Math.min(90,Math.ceil(phi0+latRadius));
    const west = Math.floor((lon/rad-lonRadius)/step)*step;
    const east = Math.ceil((lon/rad+lonRadius)/step)*step;
    for (let i=west; i<east; i+=step) {
      visible = false;
      for (let j=lo; j<=hi; j+=inset) point(j*rad,i*rad);
    }
    for (let i=Math.ceil(lo/step)*step; i<hi; i+=step) {
      visible = false;
      for (let j=west; j<=east; j+=inset) point(i*rad,j*rad);
    }
    g.strokeStyle = "rgba(171,232,255,0.15)";
    g.lineWidth = 0.8;
    g.stroke();
  }

  function interpolate(data,offset,stride,x,y) {
    const top = data[offset]*(1-x)+data[offset+4]*x;
    const bottom = data[offset+stride]*(1-x)+data[offset+stride+4]*x;
    return top*(1-y)+bottom*y;
  }

  // Software path for classrooms with disabled hardware acceleration.
  function software(canvas,image,tiles,options) {
    const g = canvas.getContext("2d");
    let pixels,w,h;
    tiles.upgrade = img => {
      w = Math.min(3072,img.width);
      h = w/2;
      pixels = scaled(img,w).getContext("2d").getImageData(0,0,w,h).data;
    };
    tiles.upgrade(image);
    const tile = document.createElement("canvas"), pen = tile.getContext("2d");
    const detail = new Array(tileCount);
    const buf = document.createElement("canvas"), ctx = buf.getContext("2d",{willReadFrequently:true});
    tiles.upload = (index,id,img,old)=>{
      if (old!==undefined) detail[old]=null;
      buf.width = buf.height = img.width;
      ctx.drawImage(img,0,0);
      detail[id] = ctx.getImageData(0,0,img.width,img.height).data;
    };
    let cache, pending, last = -Infinity;
    function render(lat,lon,r,x,y,sx,sy,fine = false) {
      const now = performance.now();
      const moving = !fine && now-last < 90;
      last = now;
      clearTimeout(pending);
      if (moving) pending = setTimeout(()=>render(lat,lon,r,x,y,sx,sy,true),105);
      const left = Math.max(0,x-r), top = Math.max(0,y-r);
      const width = Math.min(x+r,canvas.width/sx)-left;
      const height = Math.min(y+r,canvas.height/sy)-top;
      g.setTransform(sx,0,0,sy,0,0);
      g.clearRect(0,0,canvas.width/sx,canvas.height/sy);
      if (width<=0 || height<=0) return;
      const factor = Math.min(sx,(moving?490:1000)/Math.sqrt(width*height));
      const cols = Math.ceil(width*factor), lines = Math.ceil(height*factor);
      if (cols !== tile.width || lines !== tile.height || !cache) {
        tile.width = cols;
        tile.height = lines;
        cache = pen.createImageData(cols,lines);
      }
      const rows = cache.data;
      const field = options.field, ink = field?.rgba;
      const s = Math.sin(lat), c = Math.cos(lat);
      for (let i=0; i<lines; ++i) {
        const v = (y-top - (i+0.5)*height/lines)/r;
        for (let j=0; j<cols; ++j) {
          const u = (left-x + (j+0.5)*width/cols)/r;
          const q = 1 - u*u - v*v;
          const b = 4*(i*cols+j);
          if (q<0) {
            rows[b+3] = 0;
            continue;
          }
          const z = Math.sqrt(q);
          const U = (2.5 + (lon + Math.atan2(u,z*c-v*s))/tau)%1;
          const V = Math.min(0.99999999,Math.max(0,0.5-Math.asin(v*c+z*s)/Math.PI));
          let a = 4*((V*h|0)*w+(U*w|0)), data = pixels;
          let tx=0, ty=0, stride=0;
          if (r>665) {
            const high = detail[page(U,V,40)];
            const tileData = high || detail[page(U,V,12)];
            if (tileData) {
              const span = high ? 40 : 12;
              const size = high ? pageSize : midSize;
              tx = Math.min(size-1.00001,Math.max(0,U*span%1*size-0.5));
              ty = Math.min(size-1.00001,Math.max(0,V*span/2%1*size-0.5));
              a = 4*((ty|0)*size+(tx|0));
              tx -= tx|0;
              ty -= ty|0;
              stride = 4*size;
              data = tileData;
            }
          }
          const red   = stride ? interpolate(data,a,  stride,tx,ty) : data[a];
          const green = stride ? interpolate(data,a+1,stride,tx,ty) : data[a+1];
          const blue  = stride ? interpolate(data,a+2,stride,tx,ty) : data[a+2];
          const water = blue > red+8 && red<140;
          const light = (0.59+0.49*z-0.29*u+0.31*v)*options.brightness;
          const fog = (1-z)**3;
          rows[b] = (red+(water?3:24))*light + fog*55;
          rows[b+1] = (green*1.17+(water?21+blue*0.33:26))*light+fog*130;
          rows[b+2] = (blue*1.06+(water?52:31))*light + fog*198;
          if (ink) {
            const k = 4*((V*field.height|0)*field.width+(U*field.width|0));
            const bg = 1-ink[k+3]/255;
            rows[b] = rows[b]*bg+ink[k];
            rows[b+1] = rows[b+1]*bg+ink[k+1];
            rows[b+2] = rows[b+2]*bg+ink[k+2];
          }
          rows[b+3] = 255;
        }
      }
      pen.putImageData(cache,0,0);
      const halo = g.createRadialGradient(x,y,Math.max(0,r-1),x,y,r*1.2);
      halo.addColorStop(0,"#8feaff");
      halo.addColorStop(0.07,"#23a6fa52");
      halo.addColorStop(0.35,"#1973f51f");
      halo.addColorStop(1,"#116cff00");
      g.fillStyle = halo;
      g.fillRect(x-r*1.2,y-r*1.2,r*2.4,r*2.4);
      g.drawImage(tile,left,top,width,height);
      if (options.grid) drawGrid(g,s,c,lon,r,x,y);
    }
    return render;
  }

  class OceanGlobe {
    static tile(id,b64) {
      const item = pending.get(id);
      if (!item) return;
      const img = new Image();
      img.onload = () => item.finish(img);
      img.onerror = () => item.finish(null);
      img.src = "data:image/webp;base64,"+b64;
    }

    constructor(canvas) {
      this.canvas = canvas;
      this.onready = null;
      this.options = {grid:true,brightness:1,field:null};
      const gl = canvas.getContext("webgl2",{
        alpha:true, antialias:false, depth:false, preserveDrawingBuffer:true
      });
      const init = image => {
        if (gl?.isContextLost()) return;
        this.full = image===fullImage;
        this.tiles = new TileCache(()=>this.refresh());
        this.render = gl ? graphics(gl,image,this.tiles,this.options) :
                           software(canvas,image,this.tiles,this.options);
        this.frame = null;
        if (this.view) this.draw(...this.view);
        if (this.onready) this.onready();
      };
      firstFrame().then(init);
      canvas.addEventListener("webglcontextlost", e => {
        e.preventDefault();
        clearTimeout(this.timer);
        this.tiles?.pause();
        this.render = null;
      });
      canvas.addEventListener("webglcontextrestored", () => firstFrame().then(init));
      document.addEventListener("visibilitychange",()=>this.schedule());
      document.addEventListener("toggle",e=>{
        if (e.target.tagName==="DIALOG") this.schedule();
      },true);
    }

    visible() {
      return !document.hidden && this.canvas.clientWidth>0 &&
        (!document.querySelector("dialog[open]") || !!this.canvas.closest("dialog[open]"));
    }

    schedule() {
      clearTimeout(this.timer);
      if (!this.render || !this.frame) return;
      const tiles = this.tiles;
      tiles.wanted = [];
      const [lat,lon,r,x,y,dpr] = this.args;
      const w = this.frame[5], h = this.frame[6];
      const detail = r >= Math.max(690,h*.61);
      // A phone's unzoomed disc fits the overview. Deep zoom uses local
      // tiles directly instead of first downloading the entire world.
      const full = !this.full && r*dpr>255 && (w>800 || r>w*.45) &&
        r<=Math.max(2120,Math.max(w,h)*1.27);
      if (!detail && !full) return;
      this.timer = setTimeout(()=>{
        if (!this.visible()) return;
        if (detail) {
          // The bottom sheet is opaque and covers part of the phone canvas.
          const panel = w<=800 && this.canvas.closest("#stage")?.querySelector("#panel");
          tiles.wanted = visibleTiles(lat,lon,r,x,y,w,h,0,panel ? panel.offsetTop : h);
          tiles.fill();
        }
        if (full && !this.loading) {
          this.loading = true;
          loadAtlas().then(img=>{
            if (this.render && this.tiles===tiles && this.visible()) {
              this.full = true;
              tiles.upgrade(img);
              tiles.repaint();
            }
          },()=>{}).finally(()=>{this.loading=false;});
        }
      },detail ? 220 : 800);
    }

    setOptions({grid,brightness,field=this.options.field}={}) {
      const current = this.options;
      if (typeof grid!=="boolean") grid=current.grid;
      brightness=Number.isFinite(brightness) ? Math.max(0.2,Math.min(2,brightness)) : current.brightness;
      if (grid===current.grid && brightness===current.brightness && field===current.field) return;
      Object.assign(current,{grid,brightness,field});
      this.refresh();
    }

    refresh() {
      if (this.render && this.args) this.render(...this.args);
    }

    draw(lat, lon, radius, cx, cy) {
      this.view = [lat,lon,radius,cx,cy];
      if (!this.render || radius <= 0) return;
      const el = this.canvas;
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2, 4096/Math.max(w,h));
      const ww = Math.round(w*dpr), hh = Math.round(h*dpr);
      const frame = [...this.view,w,h,ww,hh];
      if (this.frame && el.width===ww && el.height===hh &&
          frame.every((value,i)=>this.frame[i]===value)) return;
      this.frame = frame;
      if (el.width !== ww) el.width = ww;
      if (el.height !== hh) el.height = hh;
      const phi = lat*rad, lambda = (lon%360)*rad;
      this.args = [phi,lambda,radius,cx,cy,ww/w,hh/h];
      this.refresh();
      this.schedule();
    }
  }

  window.OceanGlobe = OceanGlobe;
})();
