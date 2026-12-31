(() => {
  'use strict';

  const domain = 'xichentan.com';
  const siteId = '1d80a472-619b-4f49-97df-980b3b5aca68'; // Public FeedPulse widget ID.
  const api = 'https://feed-pulse.com/api/';
  const regions = window.visitRegions;
  const { text } = window.site;
  const summary = document.getElementById('visit-count');
  const list = document.getElementById('visit-list');
  const points = document.getElementById('visit-points');
  const live = [`https://${domain}`, `https://www.${domain}`].includes(location.origin);
  const privateMode = navigator.globalPrivacyControl === true || navigator.doNotTrack === '1';
  let stats;

  function breakdown(countries, number) {
    list.hidden = true;
    list.replaceChildren();
    if (countries.length < 2) return;
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.textContent = summary.textContent;
    toggle.title = text('Visits by country or region', '按国家和地区查看访问次数');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-controls', list.id);
    toggle.addEventListener('click', () => {
      list.hidden = !list.hidden;
      toggle.setAttribute('aria-expanded', String(!list.hidden));
    });
    summary.replaceChildren(toggle);
    list.setAttribute('aria-label', toggle.title);
    for (const {name, n} of countries) {
      const row = document.createElement('li');
      const count = document.createElement('span');
      count.textContent = number.format(n);
      row.append(name + ' ', count);
      list.append(row);
    }
  }

  function render() {
    if (!live) {
      summary.textContent = text('Statistics are available on the live site.', '仅在正式网站显示统计数据');
      return;
    }
    if (privateMode) {
      summary.textContent = text('Statistics disabled by your privacy settings.', '已按浏览器隐私偏好停用统计');
      return;
    }
    if (!stats) {
      summary.textContent = stats === null
        ? text('Visitor data temporarily unavailable', '访客统计暂不可用')
        : text('Last 30 days', '近 30 天');
      return;
    }
    const lang = document.documentElement.lang;
    const number = new Intl.NumberFormat(lang);
    const visits = n => text(`${number.format(n)} ${n === 1 ? 'visit' : 'visits'}`, `${number.format(n)} 次访问`);
    const total = visits(stats.total);
    summary.textContent = text(`${total} in the last 30 days`, `近 30 天 · ${total}`);
    const labels = Intl.DisplayNames && new Intl.DisplayNames([lang], {type:'region'});
    const countries = Array.from(stats.countries, ([code, n]) => {
      const [x, y] = regions[code];
      return {x, y, name:labels?.of(code) || code, n};
    }).sort((a,b) => b.n - a.n);
    breakdown(countries, number);
    points.replaceChildren();
    for (const {x, y, name, n} of countries) {
      const pin = document.createElement('button');
      pin.type = 'button';
      pin.className = 'visit-point';
      pin.setAttribute('aria-label', `${name} · ${visits(n)}`);
      pin.style.left = `${x / 560 * 100}%`;
      pin.style.top = `${y / 248 * 100}%`;
      // Shrink hit areas only where neighboring labels would otherwise obscure each other.
      const gap = Math.min(...countries.map(p => Math.hypot(x - p.x, y - p.y) || 560));
      pin.style.setProperty('--target', `${gap / 560 * 100}%`);
      pin.style.setProperty('--diameter', Math.min(11, 5 + Math.log2(n + 1)) + 'px');
      if (x < 160 || x > 400) pin.dataset.edge = x < 160 ? 'left' : 'right';
      pin.addEventListener('click', () => pin.focus({preventScroll:true}));
      pin.addEventListener('keydown', e => { if (e.key === 'Escape') pin.blur(); });
      points.append(pin);
    }
  }

  // Only display country aggregates at fixed label positions, never individual visits.
  function parseStats(data) {
    if (data.domain !== domain || !Number.isSafeInteger(data.total_visits) || data.total_visits < 0 ||
        !Array.isArray(data.countries)) throw new Error('Invalid visitor data');
    const codes = new Map([['uk','GB'], ['usa','US'], ['united states of america','US']]);
    if (Intl.DisplayNames) {
      const english = new Intl.DisplayNames(['en'], {type:'region'});
      for (const code of Object.keys(regions)) codes.set(english.of(code).toLowerCase(), code);
    }
    const countries = new Map();
    for (const item of data.countries) {
      const label = String(item?.country_code || item?.code || item?.country || item?.name || item?.[0] || '').trim();
      const code = label.length === 2 && regions[label.toUpperCase()] ? label.toUpperCase() : codes.get(label.toLowerCase());
      const n = Number(item?.visits ?? item?.count ?? item?.[1]);
      if (code && Number.isSafeInteger(n) && n > 0) countries.set(code, (countries.get(code) || 0) + n);
    }
    return {total:data.total_visits, countries};
  }

  async function request(path, options = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const response = await fetch(api + path, {
        credentials:'omit', referrerPolicy:'no-referrer', cache:'no-store', signal:controller.signal, ...options
      });
      if (!response.ok) throw new Error('Visitor service unavailable');
      if (!options.method) return await response.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async function recordVisit() {
    // Keep the session in this tab. Do not forward the referring page, query string or fragment.
    let id = crypto.randomUUID?.() || Math.random().toString(36).slice(2);
    try {
      if (localStorage.getItem('_fp_ignore_' + siteId) === '1') return;
      id = sessionStorage.getItem('xt:visit') || id;
      sessionStorage.setItem('xt:visit', id);
    } catch { /* Storage is optional. */ }
    await request('track/' + siteId, {
      method:'POST', keepalive:true, headers:{'Content-Type':'application/json'},
      body:JSON.stringify({host:domain, landing_page:'/', title:'Xichen Tan', referrer:'', session_id:id})
    });
  }

  async function start() {
    if (document.visibilityState !== 'visible') return;
    document.removeEventListener('visibilitychange', start);
    // One page view per navigation. Language changes and paper filters only re-render the UI.
    const recorded = recordVisit().catch(() => {});
    async function load() {
      await recorded;
      try {
        stats = parseStats(await request('public/site/' + domain));
      } catch {
        stats = null;
      }
      render();
    }
    if (!window.IntersectionObserver) return load();
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect();
        load();
      }
    }, {rootMargin:'600px'});
    observer.observe(summary);
  }

  document.getElementById('language').addEventListener('click', render);
  render();
  if (!live || privateMode) return;
  document.addEventListener('visibilitychange', start);
  start();
})();
