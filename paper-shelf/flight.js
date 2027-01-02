// Butterflies on the shelf: one for each paper being read. They rest on their books, take off when the pointer comes near,
// circle, and settle again. Photographs: Smithsonian National Museum of Natural History, CC0.
const Flight = (() => {
  const cv = document.createElement('canvas'), g = cv.getContext('2d'), KINDS = 8, TAU = Math.PI * 2;
  cv.id = 'flight'; cv.setAttribute('aria-hidden', 'true');
  const pics = [], shades = [], rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let W = 0, H = 0, S = 1, on = false, raf = 0, prev = 0, stir = 0, px = -1e4, py = -1e4, all = [], owners = '';

  const load = () => pics.length || Array.from({ length: KINDS }, (_, i) => { const m = new Image(); m.onload = () => { // a soft shadow in the shape of the wings
    const c = document.createElement('canvas'); c.width = 50; c.height = Math.round(50 * m.height / m.width); const x = c.getContext('2d'); x.drawImage(m, 0, 0, c.width, c.height); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#12033f'; x.fillRect(0, 0, 50, 99); shades[i] = c; wake(); }; m.src = `art/b${i}.webp`; pics[i] = m; });
  function size() { const d = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; S = W < 720 ? .82 : 1; cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); }
  function home(b) { // its place on the top edge of its book, in page coordinates; null while the book is not shown
    const n = document.querySelector(`#shelves [data-paper="${b.id}"]`); if (!n) return null;
    const r = n.getBoundingClientRect(), row = n.closest('.row').getBoundingClientRect(), x = r.left + r.width * b.at;
    return x < row.left || x > row.right ? null : { x: x + scrollX, y: r.top + scrollY - 15 * S };
  }
  const leave = (b, now, dx = rnd(-1, 1), dy = -1) => { const l = Math.hypot(dx, dy) || 1; b.sat = false; b.since = now; b.stay = rnd(3200, 7000); b.vx += dx / l * 260; b.vy += dy / l * 200 - 120; b.turn = rnd(0, 9); };
  function step(b, now, dt) {
    const mx = px + scrollX, my = py + scrollY, dx = b.x - mx, dy = b.y - my, near = Math.hypot(dx, dy), h = home(b);
    if (b.sat) { if (!h) { b.gone = true; return; } b.gone = false; b.x = h.x; b.y = h.y; b.tilt += (b.rest - b.tilt) * Math.min(1, dt * 5); b.lift = Math.max(0, b.lift - dt * 3); if (near < 74 * S && now - stir < 200) leave(b, now, dx, dy); return; }
    b.gone = false; const t = now / 1000, landing = now - b.since > b.stay && h; let tx, ty, pull = 1.1;
    if (landing) { tx = h.x; ty = h.y; pull = 2.6; } else { tx = scrollX + W * (.5 + .4 * Math.sin(t * .43 + b.turn)); ty = scrollY + H * (.42 + .3 * Math.sin(t * .61 + b.turn * 2)); }
    const ex = tx - b.x, ey = ty - b.y, l = Math.hypot(ex, ey) || 1, want = Math.min(landing ? 330 : 240, l * 2.4);
    b.vx += (ex / l * want - b.vx) * pull * dt; b.vy += (ey / l * want - b.vy) * pull * dt;
    const calm = landing ? clamp(l / 160, 0, 1) : 1; b.vx += Math.sin(t * 5.1 + b.turn * 3) * 420 * calm * dt; b.vy += Math.cos(t * 6.7 + b.turn) * 620 * calm * dt; // the uneven, bobbing flight
    if (near < 150 && now - stir < 600) { b.vx += dx / near * 900 * dt; b.vy += dy / near * 900 * dt; }
    b.x += b.vx * dt; b.y += b.vy * dt; b.lift = Math.min(1, Math.max(landing ? clamp(l / 90, 0, 1) : 0, b.lift + (landing && l < 90 ? -dt * 2 : dt * 2)));
    b.tilt += (clamp(b.vx / 300, -.9, .9) - b.tilt) * Math.min(1, dt * 4);
    if (landing && l < 7) { b.sat = true; b.since = now; b.vx = b.vy = 0; }
  }
  function draw(b, now) {
    const pic = pics[b.kind]; if (b.gone || !shades[b.kind]) return;
    const beat = b.sat && b.lift < .05 ? .3 + .3 * Math.sin(now / b.slow + b.turn) + .1 * Math.sin(now / 310 + b.turn) : .55 + .8 * Math.sin(now / 38 + b.turn); // how far the wings are raised, in radians
    const w = (80 + 16 * b.lift) * S * b.big, h = w * pic.height / pic.width, open = Math.max(.16, Math.cos(clamp(beat, -.5, 1.38))), lean = Math.sin(beat) * .16;
    const wings = (img, k) => { for (const s of [-1, 1]) { g.save(); g.transform(s * open * k, -lean * k, 0, k, 0, 0); s > 0 ? g.drawImage(img, img.width / 2, 0, img.width / 2, img.height, 0, -h * .5, w / 2, h) : (g.scale(-1, 1), g.drawImage(img, 0, 0, img.width / 2, img.height, -w / 2, -h * .5, w / 2, h)); g.restore(); } };
    g.save(); g.globalAlpha = .34 - .2 * b.lift; g.translate(b.x + 5 + 26 * b.lift, b.y + 7 + 44 * b.lift); g.rotate(b.tilt); g.imageSmoothingQuality = 'high'; wings(shades[b.kind], 1 + .05 * b.lift); g.restore();
    g.save(); g.translate(b.x, b.y); g.rotate(b.tilt); wings(pic, 1); const c = pic.width * .035; g.drawImage(pic, pic.width / 2 - c, 0, c * 2, pic.height, -w * .035, -h * .5, w * .07, h); g.restore(); // the body does not fold
  }
  function frame(now) {
    raf = 0; if (!on) return; const dt = Math.min(.04, (now - prev) / 1000 || .016); prev = now;
    for (const b of all) step(b, now, dt);
    g.clearRect(0, 0, W, H); g.save(); g.translate(-scrollX, -scrollY); for (const b of all) draw(b, now); g.restore();
    if (now - stir > 20000 && all.every(b => b.sat)) return; // everyone rests until something moves
    raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (on && !raf && !document.hidden) { prev = performance.now(); raf = requestAnimationFrame(frame); } };
  const point = e => { if (!on) return; const p = e.touches ? e.touches[0] : e; if (!p) return; px = p.clientX; py = p.clientY; stir = performance.now(); wake(); };
  addEventListener('pointermove', point, { passive: true }); addEventListener('pointerdown', point, { passive: true }); addEventListener('touchmove', point, { passive: true });
  addEventListener('scroll', () => { if (on) wake(); }, { passive: true }); addEventListener('resize', () => { if (on) { size(); wake(); } }); document.addEventListener('visibilitychange', wake);
  return {
    show(yes, ids = []) { // ids: the papers that have a butterfly
      if (!yes) { if (on) { on = false; cancelAnimationFrame(raf); raf = 0; cv.remove(); } return; }
      const first = !on, key = ids.join(); on = true;
      if (first) { load(); document.body.append(cv); size(); px = py = -1e4; stir = performance.now(); }
      if (first || key !== owners) { const old = first ? [] : all; owners = key; const now = performance.now();
        all = ids.slice(0, 14).map((id, i) => old.find(b => b.id === id) || { id, kind: i % KINDS, at: [.78, .3, .62, .2][i % 4], big: [1, .84, .94, .78][i % 4], rest: [.35, -.5, .2, -.3][i % 4], slow: rnd(700, 1200), turn: rnd(0, 9), x: scrollX + (i % 2 ? W + 60 : -60), y: scrollY + H * rnd(.2, .7), vx: i % 2 ? -200 : 200, vy: 0, tilt: 0, lift: 1, sat: false, since: now, stay: 900 + i * 700 }); }
      wake();
    },
  };
})();
