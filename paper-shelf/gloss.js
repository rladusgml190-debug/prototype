// Laminated covers under one lamp. The lamp follows the finger or the mouse; every cover on the page mirrors it from where it lies.
// Each .gloss element gets a canvas that holds only the reflection. Without WebGL a soft drawn glare is used instead.
const Gloss = (() => {
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, root = document.documentElement, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lamp = { x: 0, y: 0, tx: 0, ty: 0, on: false }; let list = [], raf = 0, gl, prog, at = {}, gone = false, sheet;
  const VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;v.y=1.-v.y;gl_Position=vec4(p,0.,1.);}';
  const FS = `precision highp float;varying vec2 v;uniform vec2 size,lamp;uniform float seed,fold;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float relief(vec2 q){return n(q*.0075+seed)*17.+n(q*.021+seed*2.)*2.1+n(q*.42)*.035;}
float pane(vec2 d,vec2 b,float s){vec2 q=abs(d)-b;float o=length(max(q,0.))+min(max(q.x,q.y),0.);return 1.-smoothstep(-s,s,o);}
void main(){vec2 q=v*size;float e=1.;vec2 g=vec2(relief(q+vec2(e,0.))-relief(q-vec2(e,0.)),relief(q+vec2(0.,e))-relief(q-vec2(0.,e)))*.5;
float x=q.x/size.x;g.x+=fold*(1.1*exp(-pow((x-.045)/.018,2.))-1.3*exp(-pow((x-.075)/.02,2.)))+.22*smoothstep(.93,1.,x);
vec2 d=q-lamp+g*size.x*.34;float a=-.38;d=mat2(cos(a),-sin(a),sin(a),cos(a))*d;float k=size.x;
float box=pane(d,vec2(k*.13,k*.52),k*.026)*(.80+.2*smoothstep(k*.5,-k*.5,d.y));float second=pane(d-vec2(k*.30,-k*.05),vec2(k*.022,k*.46),k*.014)*.6;
float haze=exp(-dot(d,d)/(k*k*.36))*.24;float edge=.05*smoothstep(.0,.9,1.-v.y);
float grain=(h(q*1.7+seed)-.5)*.018;float r=clamp(box*.56+second*.5+haze+edge*.6+grain*(haze*4.),0.,.86);
vec3 c=mix(vec3(1.,.985,.96),vec3(.93,.97,1.),smoothstep(-k*.3,k*.4,d.x));gl_FragColor=vec4(c*r,r);}`;
  function setup() {
    sheet = document.createElement('canvas'); gl = sheet.getContext('webgl', { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false }); if (!gl) { gone = true; return; }
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(o)); gone = true; } return o; };
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); if (gone || !gl.getProgramParameter(prog, gl.LINK_STATUS)) { gone = true; return; }
    gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
    for (const u of ['size', 'lamp', 'seed', 'fold']) at[u] = gl.getUniformLocation(prog, u);
    sheet.addEventListener('webglcontextlost', () => { gone = true; });
  }
  function shine(c) {
    const b = c.host.getBoundingClientRect(); if (b.bottom < -60 || b.top > innerHeight + 60 || !b.width) return;
    const w = c.host.offsetWidth, h = c.host.offsetHeight, lx = lamp.x - b.left, ly = lamp.y - b.top, d = Math.min(devicePixelRatio || 1, 2), W = Math.round(w * d), H = Math.round(h * d);
    if (c.cv.width !== W || c.cv.height !== H) { c.cv.width = W; c.cv.height = H; }
    c.host.style.setProperty('--gx', lx.toFixed(1) + 'px'); c.host.style.setProperty('--gy', ly.toFixed(1) + 'px');
    const ax = clamp((lx - w / 2) / w, -1.4, 1.4), ay = clamp((ly - h / 2) / h, -1.4, 1.4); c.host.style.setProperty('--sx', (-ax * 9).toFixed(1) + 'px'); c.host.style.setProperty('--sy', (10 - ay * 7).toFixed(1) + 'px');
    if (!calm && c.host.classList.contains('tilts')) { c.host.style.setProperty('--ry', (ax * 7).toFixed(2) + 'deg'); c.host.style.setProperty('--rx', (-ay * 5).toFixed(2) + 'deg'); }
    // on small covers the mirrored lamp keeps close, so each one still catches it
    const pull = w > 260 ? 1 : .8, px = w / 2 + (lx - w / 2) * pull, py = h / 2 + (ly - h / 2) * pull;
    c.g.clearRect(0, 0, W, H);
    if (gone) { const r = c.g.createRadialGradient(px * d, py * d, 0, px * d, py * d, W * .8); r.addColorStop(0, '#ffffffb0'); r.addColorStop(.3, '#ffffff50'); r.addColorStop(1, '#fff0'); c.g.fillStyle = r; c.g.fillRect(0, 0, W, H); return; }
    if (sheet.width < W || sheet.height < H) { sheet.width = Math.max(sheet.width, W); sheet.height = Math.max(sheet.height, H); }
    gl.viewport(0, 0, W, H); gl.uniform2f(at.size, w, h); gl.uniform2f(at.lamp, px, py); gl.uniform1f(at.seed, c.seed); gl.uniform1f(at.fold, 1); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
    c.g.drawImage(sheet, 0, sheet.height - H, W, H, 0, 0, W, H);
  }
  function frame() {
    raf = 0; if (!list.length) return; const dx = lamp.tx - lamp.x, dy = lamp.ty - lamp.y, s = calm ? 1 : .16; lamp.x += dx * s; lamp.y += dy * s;
    root.style.setProperty('--lx', lamp.x.toFixed(0) + 'px'); root.style.setProperty('--ly', lamp.y.toFixed(0) + 'px'); list.forEach(shine);
    if (Math.abs(dx) + Math.abs(dy) > .4) wake();
  }
  const wake = () => { if (!raf && list.length && !document.hidden) raf = requestAnimationFrame(frame); };
  const aim = (x, y) => { lamp.tx = x; lamp.ty = y; wake(); };
  addEventListener('pointermove', e => { if (e.pointerType !== 'touch') aim(e.clientX, e.clientY); }, { passive: true });
  for (const n of ['touchstart', 'touchmove']) addEventListener(n, e => { const t = e.touches[0]; if (t) aim(t.clientX, t.clientY); }, { passive: true }); // also while the page scrolls
  for (const n of ['scroll', 'resize']) addEventListener(n, wake, { passive: true, capture: true }); document.addEventListener('visibilitychange', wake);
  return { find(box) { // call after the page part was drawn
    const hosts = box ? [...box.querySelectorAll('.gloss')] : []; if (hosts.length && !sheet && !gone) setup();
    if (hosts.length && !lamp.on) { lamp.on = true; lamp.x = calm ? innerWidth * .4 : -innerWidth * .3; lamp.y = innerHeight * .1; lamp.tx = innerWidth * .4; lamp.ty = innerHeight * .3; } // one sweep on arrival
    list = hosts.map((host, i) => { const cv = document.createElement('canvas'); cv.className = 'shine'; cv.setAttribute('aria-hidden', 'true'); host.append(cv); return { host, cv, g: cv.getContext('2d'), seed: i * 3.7 + 1.3 }; }); wake(); if (list.length) frame();
  } };
})();
