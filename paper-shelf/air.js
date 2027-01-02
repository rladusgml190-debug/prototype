// Soap bubbles drifting up behind the books. A finger or the mouse pops the ones it meets.
const Air = (() => {
  let box = null; const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  function fill() { box = document.createElement('div'); box.className = 'air'; box.setAttribute('aria-hidden', 'true');
    for (let n = 0; n < 9; n++) { const i = document.createElement('i'), s = [5, 11, 7, 17, 6, 9, 22, 8, 13][n], t = 22 + (n * 7) % 17; i.style.cssText = `--x:${[4, 17, 31, 44, 55, 66, 76, 87, 93][n]}%;--s:${s}vmin;--t:${t}s;--d:${-(n * 5.3) % t}s`; box.append(i); } }
  addEventListener('pointermove', e => { if (!box?.isConnected) return; for (const i of box.children) { if (i.classList.contains('pop')) continue; const b = i.getBoundingClientRect(), r = b.width / 2; if (Math.hypot(e.clientX - b.left - r, e.clientY - b.top - r) < r * .9) { i.classList.add('pop'); setTimeout(() => i.classList.remove('pop'), 9000); } } }, { passive: true });
  return { show(yes) { if (yes && !calm) { if (!box) fill(); if (!box.isConnected) document.getElementById('home').prepend(box); } else box?.remove(); } };
})();
