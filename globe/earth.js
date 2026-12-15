// NASA Earth Observatory, Blue Marble: Next Generation, August 2004.
// https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/
(() => {
  "use strict";
  const url = new URL("blue-marble.js", document.currentScript.src);
  const rad = Math.PI / 180;
  let atlas;

  // A local data URI keeps both WebGL and getImageData usable under file://.
  function loadAtlas() {
    if (atlas) return atlas;
    atlas = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.onload = () => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = OceanGlobe.texture;
        delete OceanGlobe.texture;
        s.remove();
      };
      s.onerror = reject;
      s.src = url.href;
      document.head.append(s);
    });
    return atlas;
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
    uniform float radius;
    uniform float density;
    out vec4 color;
    const float PI = 3.141592653589793;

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
      vec2 grid = vec2(24.,12.);
      vec2 width = (abs(dx)+abs(dy))*grid*density;
      vec2 gap = abs(fract(uv*grid + 0.5)-0.5) / max(width,vec2(0.000001));
      float line = 1.0 - smoothstep(0.,0.91,min(gap.x,gap.y));
      base = mix(base,vec3(0.68,0.93,1.),line * 0.155 * smoothstep(0.1,0.52,z));

      float haze = pow(1.-z,2.8);
      base = mix(base,vec3(0.10,0.53,1.0),haze*(0.48+0.43*sun));
      base = mix(base,vec3(0.70,0.97,1.),(0.27+0.69*sun)*exp(-0.004*haloWidth*z*z*65.));
      color = mix(atmosphere,vec4(base,1.),coverage);
    }`;

  function graphics(gl, image) {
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
    const target = gl.TEXTURE_2D;
    gl.bindTexture(target, gl.createTexture());
    gl.texParameteri(target, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    if (image.width > max) image = scaled(image, max);
    gl.texImage2D(target,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    gl.generateMipmap(target);
    return (lat,lon,r,x,y,sx,sy) => {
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
    for (let i=-180; i<180; i+=15) {
      visible = false;
      for (let j=-90; j<=90; j+=2) point(j*rad,i*rad);
      if (Math.abs(i)>=90) continue;
      visible = false;
      for (let j=-180; j<=180; j+=2) point(i*rad,j*rad);
    }
    g.strokeStyle = "rgba(171,232,255,0.15)";
    g.lineWidth = 0.8;
    g.stroke();
  }

  // Software path for classrooms with disabled hardware acceleration.
  function software(canvas,image) {
    const g = canvas.getContext("2d"), w = 3072, h = w/2;
    const pixels = scaled(image,w).getContext("2d").getImageData(0,0,w,h).data;
    const tile = document.createElement("canvas"), pen = tile.getContext("2d");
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
          const col = ((1.5 + (lon + Math.atan2(u,z*c-v*s))/(2*Math.PI))*w|0)%w;
          const row = Math.min(h-1,(0.5-Math.asin(v*c+z*s)/Math.PI)*h|0);
          const a = 4*(row*w+col);
          const water = pixels[a+2] > pixels[a]+8 && pixels[a]<140;
          const light = 0.59+0.49*z-0.29*u+0.31*v;
          const fog = (1-z)**3;
          rows[b] = (pixels[a]+(water?3:24))*light + fog*55;
          rows[b+1] = (pixels[a+1]*1.17+(water?21+pixels[a+2]*0.33:26))*light+fog*130;
          rows[b+2] = (pixels[a+2]*1.06+(water?52:31))*light + fog*198;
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
      drawGrid(g,s,c,lon,r,x,y);
    }
    return render;
  }

  class OceanGlobe {
    constructor(canvas) {
      this.canvas = canvas;
      this.onready = null;
      const gl = canvas.getContext("webgl2",{
        alpha:true, antialias:false, depth:false, preserveDrawingBuffer:true
      });
      const init = image => {
        this.render = gl ? graphics(gl,image) : software(canvas,image);
        this.frame = null;
        if (this.view) this.draw(...this.view);
        if (this.onready) this.onready();
      };
      loadAtlas().then(init);
      canvas.addEventListener("webglcontextlost", e => {
        e.preventDefault();
        this.render = null;
      });
      canvas.addEventListener("webglcontextrestored", () => loadAtlas().then(init));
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
      this.render(lat*rad,(lon%360)*rad,radius,cx,cy,ww/w,hh/h);
    }
  }

  window.OceanGlobe = OceanGlobe;
})();
