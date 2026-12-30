(() => {
  'use strict';
  const canvas = document.getElementById('matrix');
  const toggle = document.getElementById('motion');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const media = matchMedia('(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)');
  const main = document.querySelector('main');
  const dx = 38, dy = 17, radius = 102, lifetime = 850;
  const active = new Set();
  let cells = [], textBoxes = [];
  let pointer, previous, frame = 0;
  let enabled = site.saved.get('motion') !== 'off';

  // Protect individual lines, so the trail can pass through the surrounding space.
  function measureText() {
    textBoxes = [];
    const range = document.createRange();
    for (const area of [main, document.querySelector('footer')]) {
      const nodes = document.createTreeWalker(area, NodeFilter.SHOW_TEXT);
      while (nodes.nextNode()) {
        if (!nodes.currentNode.textContent.trim()) continue;
        range.selectNodeContents(nodes.currentNode);
        for (const r of range.getClientRects()) {
          textBoxes.push({left:r.left-17, right:r.right+17, top:r.top+scrollY-7, bottom:r.bottom+scrollY+7});
        }
      }
    }
  }
  function paint(cell, intensity) {
    const { x, y, base, value, color } = cell;
    ctx.clearRect(x - dx/2, y - dy/2, dx, dy);
    if (!intensity && !base) return;
    ctx.fillStyle = intensity ? color : '#316c63';
    ctx.globalAlpha = base + intensity * (0.85 - base);
    const number = value + Math.sign(value) * 0.69 * intensity;
    ctx.fillText(number.toFixed(2), x + 14, y);
  }
  function reset() {
    cancelAnimationFrame(frame);
    frame = 0;
    pointer = previous = null;
    for (const cell of active) paint(cell, 0);
    active.clear();
  }
  function layout() {
    if (canvas.hidden) return;
    reset();
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const scale = Math.min(devicePixelRatio || 1, 2, Math.sqrt(8000000 / (w*h)));
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    ctx.font = '10px ui-monospace, Consolas, "Liberation Mono", monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const margin = main.getBoundingClientRect().left;
    cells = [];
    for (let y = dy/2; y < h + dy/2; y += dy) {
      const row = [];
      for (let x = dx/2; x < w + dx/2; x += dx) {
        // A stable, gently varying field in the margins, even after a resize.
        const seed = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
        const noise = seed - Math.floor(seed);
        const value = (noise - 0.5) * 0.56;
        const edge = Math.min(1, Math.max(0, (margin - Math.min(x, w-x) + 10) / 105));
        const wave = Math.cos(y / 79 + Math.sin(x / 108) * 2);
        const base = edge * (0.05 + Math.abs(value) * 0.15 + 0.052 * wave ** 8);
        const color = noise > 0.89 ? '#b06b1f' : value > 0 ? '#00735c' : '#206d78';
        const cell = { x, y, value, base, color, intensity:0 };
        row.push(cell);
        if (base) paint(cell, 0);
      }
      cells.push(row);
    }
    measureText();
  }
  function highlight(x, y, now, strength) {
    for (let r = Math.max(0, Math.floor((y-radius)/dy)); r < cells.length && r*dy <= y+radius; r++) {
      const row = cells[r];
      for (let c = Math.max(0, Math.floor((x-radius)/dx)); c < row.length && c*dx <= x+radius; c++) {
        const cell = row[c];
        const distance = Math.hypot(cell.x-x, cell.y-y) / radius;
        if (distance >= 1) continue;
        const peak = strength * (1 - distance * distance) ** 2;
        if (active.has(cell) && peak < cell.intensity) continue;
        cell.peak = peak;
        cell.start = now;
        cell.intensity = peak;
        active.add(cell);
      }
    }
  }
  function draw(now) {
    frame = 0;
    if (document.querySelector('dialog[open]')) return reset();
    if (pointer) {
      const {x,y} = pointer;
      const from = previous && now - previous.time < 100 ? previous : pointer;
      // Fill short gaps between events without drawing a line across a whole screen.
      const steps = Math.max(1, Math.ceil(Math.hypot(x-from.x,y-from.y)/24));
      for (let i=0; i<Math.min(steps, 7); i++) {
        highlight(x+(from.x-x)*i/steps, y+(from.y-y)*i/steps, now, 1 - i/7);
      }
      previous = {x,y,time:now};
      pointer = null;
    }
    for (const cell of active) {
      const y = cell.y + scrollY;
      const overText = textBoxes.some(r => y > r.top && y < r.bottom && cell.x > r.left && cell.x < r.right);
      cell.intensity = cell.peak * Math.max(0, 1-(now-cell.start)/lifetime) ** 2;
      if (cell.intensity < 0.008) {
        active.delete(cell);
        paint(cell, 0);
      } else {
        paint(cell, cell.intensity * (overText ? 0.055 : 1));
      }
    }
    // No animation loop at rest.
    if (active.size) frame = requestAnimationFrame(draw);
  }
  function configure() {
    reset();
    toggle.hidden = !media.matches;
    toggle.setAttribute('aria-pressed', String(enabled));
    canvas.hidden = !enabled || !media.matches;
    if (!canvas.hidden) layout();
  }
  toggle.addEventListener('click', () => {
    enabled = !enabled;
    site.saved.set('motion', enabled ? 'on' : 'off');
    configure();
  });
  window.addEventListener('pointermove', event => {
    if (canvas.hidden || event.pointerType === 'touch' || event.buttons || document.hidden) return;
    pointer = {x:event.clientX, y:event.clientY};
    if (!frame) frame = requestAnimationFrame(draw);
  }, {passive:true});
  document.documentElement.addEventListener('pointerleave', () => { pointer = previous = null; });
  window.addEventListener('blur', reset);
  window.addEventListener('scroll', reset, {passive:true});
  document.addEventListener('visibilitychange', reset);
  media.addEventListener('change', configure);
  window.addEventListener('resize', layout);
  new ResizeObserver(() => { if (!canvas.hidden) measureText(); }).observe(main);
  configure();
})();
