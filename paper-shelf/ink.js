// Wet ink that writes. Points are laid at even steps along a smoothed path, so a letter keeps one thickness however fast it is drawn.
// Pass one adds every point into a soft field; pass two reads the field as a surface and lights it.
const Ink = (() => {
  const MAX = 7000, STEP = 2.6, calm = matchMedia('(prefers-reduced-motion:reduce)').matches, cv = document.createElement('canvas'); cv.id = 'ink'; cv.setAttribute('aria-hidden', 'true');
  let gl, soft, lit, buf, tex, fbo, on = false, dead = false, raf = 0, W = 0, H = 0, D = 1, pts = [], pen = false, hue = [22, 150, 255], picked = false, books = [], s = null, last = 0, clock = 0, brief = 0, before = 0, wrote = 0, moved = 0, shown = false;
  const V1 = `#version 300 es
layout(location=0) in vec4 a;layout(location=1) in vec4 c;uniform vec2 res;out vec4 k;out vec2 q;void main(){vec2 u=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;q=u*3.;k=vec4(c.rgb,a.w);vec2 p=(a.xy+u*a.z*3.)/res*2.-1.;gl_Position=vec4(p.x,-p.y,0.,1.);}`;
  const F1 = `#version 300 es
precision highp float;in vec4 k;in vec2 q;out vec4 o;void main(){float f=k.a*max(0.,exp(-.5*dot(q,q))-.0111);o=vec4(k.rgb*f,f);}`;
  const V2 = `#version 300 es
void main(){vec2 u=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(u,0.,1.);}`;
  const F2 = `#version 300 es
precision highp float;uniform sampler2D t;uniform vec2 res,tip;uniform float D;out vec4 o;
float box(vec2 p,vec2 c,vec2 s,float b){vec2 q=abs(p-c)-s;return (1.-smoothstep(-b,b,q.x))*(1.-smoothstep(-b,b,q.y));}
float F(vec2 p){return texture(t,p/res).a;}
void main(){vec2 p=gl_FragCoord.xy/D;vec4 v=texture(t,p/res);float f=v.a;vec2 sh=p+vec2(-3.,6.);float under=smoothstep(.05,.75,F(sh))*.42;if(f<.02&&under<.004)discard;
vec2 g=vec2(F(p+vec2(1.,0.))-F(p-vec2(1.,0.)),F(p+vec2(0.,1.))-F(p-vec2(0.,1.)))*.5;float l=length(g);float a=smoothstep(-.65,.65,(f-.30)/max(l,.012));
float G=1.-exp(-2.3*f),m=clamp(1.-(G-.498)/.47,0.,1.);float slope=m/sqrt(max(1.-m*m,.03));vec2 n=-g/sqrt(l*l+.0012);vec3 nn=normalize(vec3(n*slope*1.05,1.));nn.y=-nn.y;
vec3 col=v.rgb/max(f,.001);vec3 r=vec3(2.*nn.z*nn.xy,2.*nn.z*nn.z-1.);vec2 e=r.xy+(vec2(p.x,res.y-p.y)-tip)*vec2(.0007,.0010);
float sun=box(e,vec2(-.42,-.58),vec2(.30,.15),.05)+.7*box(e,vec2(.22,-.66),vec2(.12,.12),.05);float strip=.40*box(e,vec2(.62,.40),vec2(.10,.32),.08);
float fres=pow(1.-nn.z,3.);vec3 body=mix(col,col*col*.55,smoothstep(.25,1.,m))*(1.-.22*nn.y);vec3 c=body+vec3(sun+strip)+vec3(.85,.8,1.)*fres*.35+col*.16*smoothstep(.2,1.,r.y);
float A=a*mix(.82,.96,smoothstep(.1,.9,m));o=vec4(min(c*A+vec3(sun+strip)*a*.25,vec3(1.)),max(A,min(1.,(sun+strip)*a)))+vec4(.0,.10,.24,1.)*under*(1.-A);}`;
  function setup() {
    gl = cv.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: false }); if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) { dead = true; return; }
    const make = (v, f) => { const p = gl.createProgram(); for (const [t, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(o)); dead = true; } gl.attachShader(p, o); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) dead = true; return p; };
    soft = make(V1, F1); lit = make(V2, F2); if (dead) return;
    for (const p of [soft, lit]) p.u = Object.fromEntries(['res', 'tip', 'D', 't'].map(k => [k, gl.getUniformLocation(p, k)]));
    buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, (MAX + 400) * 32, gl.DYNAMIC_DRAW);
    for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    fbo = gl.createFramebuffer(); cv.addEventListener('webglcontextlost', () => { dead = true; cv.remove(); });
  }
  function size() {
    W = innerWidth; H = innerHeight; D = Math.min(devicePixelRatio || 1, W > 900 ? 1.5 : 2); cv.width = Math.round(W * D); cv.height = Math.round(H * D);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, W, H, 0, gl.RGBA, gl.HALF_FLOAT, null); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { dead = true; cv.remove(); }
  }
  const rgb = v => { const m = v.match(/\d+(\.\d+)?/g); return m ? m.slice(0, 3).map(Number) : hue; };
  const survey = () => { books = [...document.querySelectorAll('#shelves [data-paper]')].map(e => { const r = e.getBoundingClientRect(); return { l: r.left + scrollX, r: r.right + scrollX, t: r.top + scrollY, b: r.bottom + scrollY, c: rgb(getComputedStyle(e).backgroundColor) }; }); };
  // a stroke: the finger's jitter is taken out first, then curves are drawn through the middles of what is left
  function start(x, y, trail) { x += scrollX; y += scrollY; s = { x, y, mx: x, my: y, v: 0, w: trail ? 3.1 : 4.6, over: 0, trail, n: 0 }; if (!trail) dot(x, y, 1.15); last = performance.now(); wake(); }
  function dot(x, y, k) { add({ x, y, w: s.w, k, j: Math.random() }); }
  function add(p) { p.c = hue; p.life = s.trail ? .75 : 1; p.t = s.trail ? brief : clock; pts.push(p); if (pts.length > MAX) pts.splice(0, pts.length - MAX); }
  function curve(x0, y0, cx, cy, x1, y1, w0, w1, over, put) {
    const len = Math.hypot(cx - x0, cy - y0) + Math.hypot(x1 - cx, y1 - cy), n = Math.max(1, Math.ceil(len / 1.2)); let px = x0, py = y0;
    for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t, x = u * u * x0 + 2 * u * t * cx + t * t * x1, y = u * u * y0 + 2 * u * t * cy + t * t * y1, d = Math.hypot(x - px, y - py); over += d;
      while (over >= STEP) { over -= STEP; const f = d ? 1 - over / d : 1, w = w0 + (w1 - w0) * t; put({ x: px + (x - px) * f, y: py + (y - py) * f, w, k: STEP / (w * 2.5066), j: 0 }); } px = x; py = y; }
    return over;
  }
  function move(cx, cy, now = performance.now()) {
    if (!s) return; const rx = cx + scrollX, ry = cy + scrollY, dt = Math.max(4, now - last); s.rx = rx; s.ry = ry; last = now;
    const gap = Math.hypot(rx - s.x, ry - s.y); if (gap < 1.2) return; const pull = Math.min(.86, .46 + gap / 60), x = s.x + (rx - s.x) * pull, y = s.y + (ry - s.y) * pull;
    s.v += (Math.min(3, Math.hypot(x - s.x, y - s.y) / dt) - s.v) * .3; const w0 = s.w, w1 = s.w += ((s.trail ? 3.3 : 5.2) - s.v * .72 - s.w) * .22, mx = (s.x + x) / 2, my = (s.y + y) / 2;
    const b = !picked && books.find(b => x > b.l && x < b.r && y > b.t && y < b.b); if (b) hue = hue.map((v, i) => v + (b.c[i] - v) * Math.min(.3, gap / 50));
    s.over = curve(s.mx, s.my, s.x, s.y, mx, my, w0, w1, s.over, add); s.x = x; s.y = y; s.mx = mx; s.my = my; wake();
  }
  function end() { if (!s) return; if (s.rx != null) curve(s.mx, s.my, s.x, s.y, s.rx, s.ry, s.w, s.w * .8, s.over, add); if (!s.trail) wrote = performance.now(); s = null; wake(); }
  const A = new Float32Array((MAX + 400) * 8);
  function frame(now) {
    raf = 0; if (!on || dead) return; const dt = Math.min(.05, (now - before) / 1000); before = now; const idle = now - last;
    brief += dt; if (!pen && !(s && !s.trail) && now - wrote > 3500) clock += dt; if (s?.trail && idle > 90) { end(); }
    const live = [...pts]; if (s && s.rx != null) curve(s.mx, s.my, s.x, s.y, s.rx, s.ry, s.w, s.w * .9, s.over, p => live.length < MAX + 380 && live.push({ ...p, c: hue, t: s.trail ? brief : clock, life: s.trail ? .75 : 1 }));
    let n = 0, i = 0, x0 = W, y0 = H, x1 = 0, y1 = 0; const keep = []; for (const p of live) { i++; const a = p.life < 1 ? (brief - p.t) / .9 : (clock - p.t) / 2.2, ripple = .5 + .5 * Math.sin(p.x * .19 + p.y * .23 + Math.sin(p.x * .07) * 2), k = 1 - Math.max(0, a - .35) / .65 * (.75 + .5 * ripple); if (k <= .12) continue; if (i <= pts.length) keep.push(p);
      const x = p.x - scrollX, y = p.y - scrollY; if (y < -30 || y > H + 30) continue; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); A.set([x, y, p.w, p.k * k, p.c[0] / 255, p.c[1] / 255, p.c[2] / 255, 1], n++ * 8); }
    pts = keep; gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (n) { gl.useProgram(soft); gl.uniform2f(soft.u.res, W, H); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, A, 0, n * 8); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.disable(gl.BLEND); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.clear(gl.COLOR_BUFFER_BIT); if (!n) { if (s || pts.length && !pen) wake(); return; }
    const e = live.at(-1); gl.useProgram(lit); gl.uniform2f(lit.u.res, W, H); gl.uniform2f(lit.u.tip, e.x - scrollX, e.y - scrollY); gl.uniform1f(lit.u.D, D); gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.floor(Math.max(0, x0 - 26) * D), Math.floor(Math.max(0, H - y1 - 32) * D), Math.ceil((x1 - x0 + 58) * D), Math.ceil((y1 - y0 + 62) * D)); gl.drawArrays(gl.TRIANGLES, 0, 3); // only the part of the wall with ink on it
    if (s || !pen) wake();
  }
  function wake() { if (on && !dead && !raf && !document.hidden) { raf = requestAnimationFrame(frame); if (performance.now() - before > 200) before = performance.now(); } }
  const free = t => !document.querySelector('dialog[open]') && !t.closest?.('.top,.tools,.pens,input,textarea'), paper = t => t.closest?.('#v-shelf');
  let id = null, ox = 0, oy = 0;
  addEventListener('pointerdown', e => { moved = 0; ox = e.clientX; oy = e.clientY; if (!on || !free(e.target) || id != null || e.button) return; shown = true; survey(); end(); id = e.pointerId; s = null; start(e.clientX, e.clientY, false); if (!paper(e.target) || !pen && e.target.closest?.('button') || e.target.closest?.('.pot,.pen')) pts.pop(); /* a tap on a book, a bottle or the pen leaves no dot */ }, { passive: true });
  addEventListener('pointermove', e => {
    if (!on) return; if (id == null) { if (e.pointerType !== 'mouse' || pen || !free(e.target)) return; if (!s) start(e.clientX, e.clientY, true); } else if (e.pointerId !== id) return;
    const all = e.getCoalescedEvents?.() || []; for (const p of all.length ? all : [e]) { moved = Math.max(moved, Math.abs(p.clientX - ox) + Math.abs(p.clientY - oy)); move(p.clientX, p.clientY, p.timeStamp || undefined); }
  }, { passive: true });
  const lift = e => { if (e.pointerId === id) { id = null; end(); } }; addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
  addEventListener('scroll', wake, { passive: true }); addEventListener('resize', () => { if (on && !dead) { size(); survey(); wake(); } }); document.addEventListener('visibilitychange', wake);
  document.addEventListener('click', e => { if (on && e.detail && (moved > 10 && e.target.closest('#shelves') || pen && e.target.closest('#shelves') && !e.target.closest('.pot,.pen'))) { e.preventDefault(); e.stopPropagation(); } moved = 0; }, true); // writing over a book does not open it
  function hello() { // one loop by itself, so it is clear that the wall takes ink
    const w = document.querySelector('.word .big')?.getBoundingClientRect(); if (!w || calm || shown || document.hidden || s) return; shown = true; const t0 = performance.now(), at = k => [w.left + w.width * (.06 + .86 * k) - Math.sin(k * 25) * w.width * .05, w.top + w.height * (.72 - .16 * Math.cos(k * 25) - .1 * k)];
    start(...at(0), false); const mine = s, go = now => { if (s !== mine || !on) return; const k = Math.min(1, (now - t0) / 1500), z = k * k * (3 - 2 * k); for (let q = mine.k || 0; q < z; q += .012) move(...at(q), now); mine.k = z; if (k < 1) requestAnimationFrame(go); else end(); }; requestAnimationFrame(go);
  }
  return {
    show(yes) { if (yes) { if (!on) { if (!gl && !dead) setup(); if (dead) return; on = true; document.body.append(cv); size(); if (dead) return; pts = []; s = null; id = null; setTimeout(hello, 900); } setTimeout(survey, 60); } else if (on) { on = false; pen = false; cancelAnimationFrame(raf); raf = 0; cv.remove(); } },
    pen(yes) { pen = yes; shown = true; wrote = yes ? performance.now() : 0; before = performance.now(); wake(); }, dip(c) { hue = c; picked = true; shown = true; }, wipe() { pts = []; s = null; wake(); }, get works() { return !dead; }, get count() { return pts.length; },
  };
})();
