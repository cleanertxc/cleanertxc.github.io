(() => {
  'use strict';
  const canvas = document.getElementById('matrix');
  const toggle = document.getElementById('motion');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const media = matchMedia('(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)');
  const main = document.querySelector('main');
  const dx = 38, dy = 17, radius = 124;
  let cells = [], textBoxes = [];
  let pointer, painted, frame = 0;
  let enabled = site.saved.get('motion') !== 'off';

  // Keep the surrounding whitespace interactive without obscuring the text.
  function measureText() {
    textBoxes = [];
    const range = document.createRange();
    const offset = scrollY;
    const protect = r => textBoxes.push({
      left:r.left-17, right:r.right+17, top:r.top+offset-7, bottom:r.bottom+offset+7
    });
    for (const area of [main, document.querySelector('footer')]) {
      for (const icon of area.querySelectorAll('svg, .divider')) protect(icon.getBoundingClientRect());
      const nodes = document.createTreeWalker(area, NodeFilter.SHOW_TEXT);
      while (nodes.nextNode()) {
        if (!nodes.currentNode.textContent.trim()) continue;
        range.selectNodeContents(nodes.currentNode);
        for (const r of range.getClientRects()) protect(r);
      }
    }
  }
  function clearance(x, pageY) {
    let gap = 14;
    for (const box of textBoxes) {
      const distance = Math.max(box.left-x, x-box.right, box.top-pageY, pageY-box.bottom);
      if (distance <= 0) return 0;
      gap = Math.min(gap, distance);
    }
    return gap / 14;
  }
  function paint(cell, intensity) {
    const { x, y, base, value, color } = cell;
    if (!intensity && !base) return;
    ctx.fillStyle = intensity ? color : '#316c63';
    ctx.globalAlpha = base + intensity * (1 - base);
    const number = value + Math.sign(value) * 0.69 * intensity;
    ctx.fillText(number.toFixed(2), x + 14, y);
  }
  function reset() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (painted) redrawArea(painted, false);
    pointer = painted = null;
  }
  function layout() {
    if (canvas.hidden) return;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    painted = null;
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
        const base = edge * (0.045 + Math.abs(value) * 0.07 + 0.02 * wave ** 8);
        const color = noise > 0.89 ? '#6b4726' : value > 0 ? '#003c32' : '#123942';
        const cell = { x, y, value, base, color };
        row.push(cell);
        if (base) paint(cell, 0);
      }
      cells.push(row);
    }
    measureText();
    scheduleDraw();
  }
  // Repaint complete cells, so moving the pointer leaves no dark trail.
  function redrawArea({x, y}, focused) {
    if (!cells.length) return;
    const left = Math.max(0, Math.floor((x-radius)/dx));
    const top = Math.max(0, Math.floor((y-radius)/dy));
    const right = Math.min(cells[0].length, Math.ceil((x+radius)/dx));
    const bottom = Math.min(cells.length, Math.ceil((y+radius)/dy));
    ctx.clearRect(left*dx, top*dy, (right-left)*dx, (bottom-top)*dy);
    if (focused) {
      const shade = ctx.createRadialGradient(x, y, 0, x, y, radius);
      shade.addColorStop(0, 'rgba(0, 77, 64, 0.12)');
      shade.addColorStop(0.55, 'rgba(0, 77, 64, 0.035)');
      shade.addColorStop(1, 'rgba(0, 77, 64, 0)');
      ctx.globalAlpha = 1;
      ctx.fillStyle = shade;
      ctx.fillRect(x-radius, y-radius, 2*radius, 2*radius);
    }
    const offset = scrollY;
    for (let r = top; r < bottom; r++) {
      for (let c = left; c < right; c++) {
        const cell = cells[r][c];
        const distance = focused ? Math.hypot(cell.x-x, cell.y-y) / radius : 1;
        if (distance >= 1) {
          paint(cell, 0);
          continue;
        }
        const intensity = 1 - distance * distance * (3 - 2 * distance);
        paint(cell, intensity * clearance(cell.x, cell.y + offset));
      }
    }
  }
  function draw() {
    frame = 0;
    if (document.querySelector('dialog[open]')) return reset();
    if (painted) redrawArea(painted, false);
    redrawArea(pointer, true);
    painted = pointer;
  }
  // A stationary cursor keeps its contrast without a continuous animation loop.
  function scheduleDraw() {
    if (pointer && !frame) frame = requestAnimationFrame(draw);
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
    if (canvas.hidden || document.hidden) return;
    if (event.pointerType === 'touch' || event.buttons) return reset();
    pointer = {x:event.clientX, y:event.clientY};
    scheduleDraw();
  }, {passive:true});
  document.documentElement.addEventListener('pointerleave', reset);
  window.addEventListener('pointercancel', reset);
  window.addEventListener('blur', reset);
  window.addEventListener('scroll', scheduleDraw, {passive:true});
  document.addEventListener('visibilitychange', reset);
  document.querySelectorAll('dialog').forEach(dialog => dialog.addEventListener('toggle', reset));
  media.addEventListener('change', configure);
  window.addEventListener('resize', layout);
  new ResizeObserver(() => {
    if (canvas.hidden) return;
    measureText();
    scheduleDraw();
  }).observe(main);
  configure();
})();
