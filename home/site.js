(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const saved = {
    get(key) {
      try { return localStorage.getItem('xt:' + key); } catch { return null; }
    },
    set(key, value) {
      try { localStorage.setItem('xt:' + key, String(value)); } catch {}
    }
  };
  const url = new URL(location.href);
  const language = [url.searchParams.get('lang'), saved.get('lang')].find(x => x === 'en' || x === 'zh');
  let zh = language ? language === 'zh' : /^zh/i.test(navigator.language);
  let allPapers = false;
  const text = (en, cn) => zh ? cn : en;
  const labels = all('[data-zh]').map(node => [node, node.textContent, node.dataset.zh]);
  const profile = window.profile;
  const publications = window.publications;
  // The complete list follows the file. Sort only a filtered copy for the short list.
  const selectedPapers = publications.filter(p => p.selectedOrder > 0)
    .sort((a, b) => a.selectedOrder - b.selectedOrder);
  window.site = { saved, text };
  function element(tag, className, content) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (content) el.textContent = content;
    return el;
  }
  function icon(id) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    const use = document.createElementNS(svg.namespaceURI, 'use');
    use.setAttribute('href','#' + id);
    svg.setAttribute('aria-hidden','true');
    svg.append(use);
    return svg;
  }
  function link(name, href, arrow = false) {
    const a = element('a', '', name);
    a.href = href;
    if (arrow) a.append(icon('arrow'));
    return a;
  }
  const figureDialog = $('#paper-figure');
  const viewport = $('#figure-view');
  const fullImage = $('#figure-image');
  const placeholder = $('#figure-placeholder');
  const scaleButton = $('#figure-scale');
  let pan = null;
  fullImage.addEventListener('load', () => {
    placeholder.hidden = true;
    fullImage.hidden = false;
    scaleButton.disabled = false;
  });

  function scaleFigure(zoom, x = 0.5, y = 0.5) {
    viewport.classList.toggle('zoomed', zoom);
    viewport.tabIndex = zoom ? 0 : -1;
    scaleButton.textContent = zoom ? text('Fit','适应窗口') : text('Zoom in','放大');
    // Keep the part of the diagram the reader selected in view.
    viewport.scrollLeft = zoom ? fullImage.clientWidth * x - viewport.clientWidth / 2 : 0;
    viewport.scrollTop = zoom ? fullImage.clientHeight * y - viewport.clientHeight / 2 : 0;
  }
  scaleButton.addEventListener('click', () => {
    scaleFigure(!viewport.classList.contains('zoomed'));
    if (viewport.tabIndex === 0) viewport.focus({preventScroll:true});
  });
  // A zoomed figure uses native scrolling on touchscreens and drag-to-pan with a mouse.
  fullImage.addEventListener('pointerdown', event => {
    pan = null;
    if (event.pointerType !== 'mouse' || event.button !== 0 || !viewport.classList.contains('zoomed')) return;
    pan = {x:event.clientX, y:event.clientY, left:viewport.scrollLeft, top:viewport.scrollTop};
    fullImage.setPointerCapture(event.pointerId);
  });
  fullImage.addEventListener('pointermove', event => {
    if (!pan || !fullImage.hasPointerCapture(event.pointerId)) return;
    const dx = event.clientX - pan.x, dy = event.clientY - pan.y;
    if (!pan.moved && Math.hypot(dx,dy) < 4) return;
    pan.moved = true;
    viewport.scrollTo(pan.left - dx, pan.top - dy);
  });
  fullImage.addEventListener('click', event => {
    if (pan?.moved) return;
    const rect = fullImage.getBoundingClientRect();
    scaleFigure(!viewport.classList.contains('zoomed'),
      (event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
  });
  function figureButton(paper) {
    const figure = paper.figure;
    const path = 'home/media/figures/';
    const description = figure ? text(figure.en,figure.zh) : paper.title;
    const button = element('button','paper-figure');
    button.type = 'button';
    button.title = text('View figure','查看大图');
    button.setAttribute('aria-label', button.title + ' · ' + description);
    button.setAttribute('aria-haspopup','dialog');
    const preview = element('img');
    preview.alt = description;
    preview.loading = 'lazy';
    const sourceImage = figure ? path + figure.file : paper.cover;
    preview.addEventListener('error', () => {
      if (preview.getAttribute('src') !== sourceImage) preview.src = sourceImage;
      else {
        button.closest('.work')?.classList.add('compact');
        button.remove();
      }
    });
    preview.src = figure ? path + (figure.thumb || figure.file) : paper.cover;
    button.append(preview,icon('expand'));
    button.addEventListener('click', () => {
      const source = $('#figure-link');
      source.href = paper.url;
      source.title = paper.title;
      source.querySelector('span').textContent = paper.shortVenue + ' ' + paper.year +
        (figure?.number ? text(' · Fig. ',' · 图 ') + figure.number : '');
      $('#figure-title').textContent = description;
      // Show this paper's thumbnail while its full diagram loads, even on a slow connection.
      placeholder.src = preview.src;
      placeholder.hidden = false;
      fullImage.hidden = true;
      scaleButton.disabled = true;
      fullImage.alt = description;
      fullImage.onerror = () => {
        fullImage.onerror = null;
        fullImage.src = preview.src;
      };
      fullImage.src = sourceImage;
      pan = null;
      scaleFigure(false);
      figureDialog.showModal();
    });
    return button;
  }
  function cameraComparison(links) {
    const details = element('div', 'comparison');
    const toggle = element('button','compare',text('Compare scenes','场景对照'));
    details.hidden = true;
    details.id = 'campus-pair';
    toggle.setAttribute('aria-controls',details.id);
    toggle.setAttribute('aria-expanded','false');
    toggle.addEventListener('click', () => {
      details.hidden = !details.hidden;
      toggle.setAttribute('aria-expanded',String(!details.hidden));
    });
    links.append(toggle);
    const grid = element('div','cameras');
    for(const path of [false,true]){
      const example=element('figure');
      const image=element('div','art campus' + (path ? ' path' : ''));
      const still=element('img');
      still.src='home/media/campus.jpg';
      still.alt=path ? text('Cycling along the lake','在湖畔步道骑车') : text('Cycling across the road','在校内车道骑车');
      image.append(still);
      example.append(image,element('figcaption','',path ? text('Lakeside path · anomalous','湖畔步道 · 异常') : text('Campus road · normal','校内车道 · 正常')));
      grid.append(example);
    }
    details.append(grid,element('p','',text(
      'The NWPU Campus dataset labels the same action, cycling, differently in these two scenes. We train a model to match events to their surroundings.',
      '同样是骑车，NWPU Campus 数据集在这两个场景中给出了不同标注。我们用场景标签和对比学习，让模型判断事件和环境是否相符。')));
    return details;
  }
  function renderWork(paper) {
    const item = element('article', 'work');
    const body = element('div','work-body');
    if (paper.figure || paper.cover) {
      item.append(figureButton(paper));
    } else {
      item.classList.add('compact');
    }
    const meta = element('div', 'metadata');
    const label = element('span', 'venue', paper.shortVenue + ' ' + paper.year);
    label.title = paper.venue;
    meta.append(label);
    if (paper.role) {
      const role = paper.role === 'Co-first author' ? '共同第一作者' : '共同通讯作者';
      meta.append(element('span', 'flag', text(paper.role,role)));
    }
    const title = element('h3');
    title.append(link(paper.title,paper.url));
    const authors = element('p','authors');
    paper.authors.split(', ').forEach((a,idx) => {
      if (idx) authors.append(', ');
      authors.append(element(a === 'Xichen Tan' ? 'strong' : 'span','',a));
    });
    const links = element('div','paper-links');
    links.append(link(text('Paper','论文'),paper.url,true));
    if (paper.huggingFace) links.append(link('Hugging Face',paper.huggingFace,true));
    if (paper.openReview) links.append(link('OpenReview',paper.openReview,true));
    if (paper.code) links.append(link(text('Code','代码'),paper.code,true));
    if (paper.project) links.append(link(text('Project','项目'),paper.project,true));
    body.append(meta,title,authors,links);
    if (paper.compareScenes) body.append(cameraComparison(links));
    item.append(body);
    return item;
  }
  function renderPapers() {
    all('[data-view]').forEach(el => el.setAttribute('aria-pressed', String(allPapers === (el.dataset.view === 'all'))));
    const papers = allPapers ? publications : selectedPapers;
    $('#works').replaceChildren(...papers.map(renderWork));
    $('#total').textContent = '(' + publications.length + ')';
  }
  function renderPatents() {
    const patents = window.patents;
    const grants = patents.filter(p => p.granted).length;
    const filed = patents.filter(p => p.filed && !p.granted).length;
    const pending = patents.filter(p => p.preExamination && !p.filed && !p.granted).length;
    const counts = [];
    if (grants) counts.push(text(grants + ' granted', '已授权 ' + grants + ' 项'));
    if (filed) counts.push(text(filed + (filed === 1 ? ' application filed' : ' applications filed'), '申请已受理 ' + filed + ' 项'));
    if (pending) counts.push(text(pending + ' in pre-examination', '预审中 ' + pending + ' 项'));
    $('#patent-count').textContent = counts.join(' · ');
    const rows = patents.map(p => {
      const item = element('li');
      const info = element('div');
      info.append(element('strong', '', text(p.en, p.zh)));
      item.append(info);
      if (p.granted) {
        const meta = element('div', 'patent-meta');
        const url = 'https://patents.google.com/patent/' + p.publication + text('/en','/zh');
        meta.append(link(p.patentNumber, url, true));
        if (p.role) meta.append(element('span','',text(p.role.en, p.role.zh)));
        info.append(meta);
        const date = new Date(p.granted).toLocaleDateString('en-US', {
          year:'numeric', month:'short', day:'numeric', timeZone:'UTC'
        });
        const granted = element('time','',text('Granted ' + date, p.granted.replaceAll('-', '.') + ' 授权'));
        granted.dateTime = p.granted;
        item.append(granted);
      } else if (p.filed) {
        item.append(element('span','pending',text('Application filed','申请已受理')));
      } else if (p.preExamination) {
        item.append(element('span','pending',text('Under pre-examination','预审中')));
      }
      return item;
    });
    $('#patent-list').replaceChildren(...rows);
  }
  const themePicker = $('.theme-picker');
  const themeButton = $('#theme-button');
  const themeMenu = $('#theme-menu');
  const themeOptions = all('[data-theme-option]');
  function renderTheme() {
    const mode = document.documentElement.dataset.themeMode;
    const title = text('Theme', '主题');
    themeMenu.setAttribute('aria-label', title);
    for (const option of themeOptions) {
      const active = option.dataset.themeOption === mode;
      option.setAttribute('aria-checked', String(active));
      if (active) {
        themeButton.title = title + ' · ' + option.textContent.trim();
        themeButton.setAttribute('aria-label', themeButton.title);
      }
    }
    themePicker.hidden = false;
  }
  function toggleThemeMenu(show, focus = false) {
    themeMenu.hidden = !show;
    themeButton.setAttribute('aria-expanded', String(show));
    if (show) themeMenu.querySelector('[aria-checked=true]').focus({preventScroll:true});
    else if (focus) themeButton.focus({preventScroll:true});
  }
  themeButton.addEventListener('click', () => toggleThemeMenu(themeMenu.hidden));
  themeButton.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      toggleThemeMenu(true);
    }
  });
  themeMenu.addEventListener('keydown', e => {
    const i = themeOptions.indexOf(document.activeElement), n = themeOptions.length;
    const positions = {ArrowDown:(i+1)%n, ArrowUp:(i+n-1)%n, Home:0, End:n-1};
    if (e.key === 'Escape' || (e.key === 'Tab' && e.shiftKey)) toggleThemeMenu(false, true);
    else if (Object.hasOwn(positions,e.key)) themeOptions[positions[e.key]].focus({preventScroll:true});
    else return;
    e.preventDefault();
  });
  themeOptions.forEach(option => option.addEventListener('click', () => {
    const choice = option.dataset.themeOption;
    siteTheme.apply(choice);
    saved.set('theme', choice);
    renderTheme();
    toggleThemeMenu(false, true);
  }));
  function closeOutside(e) {
    if (!themeMenu.hidden && !themePicker.contains(e.target)) toggleThemeMenu(false);
  }
  document.addEventListener('pointerdown', closeOutside);
  document.addEventListener('focusin', closeOutside);
  window.addEventListener('storage', e => {
    if (e.key !== 'xt:theme' && e.key !== null) return;
    siteTheme.apply(e.newValue);
    renderTheme();
  });

  function renderPage() {
    document.documentElement.lang = text('en','zh-CN');
    document.title = text('Xichen Tan · 谭熙晨', '谭熙晨 · Xichen Tan');
    $('#language').textContent = text('中文', 'EN');
    $('#language').setAttribute('aria-label',text('切换至中文','Switch to English'));
    labels.forEach(([node, en, cn]) => {node.textContent = text(en,cn);});
    renderTheme();
    const copy = zh ? profile.zh : profile.en;
    for (const field of ['role', 'affiliation']) $('#' + field).textContent = copy[field];
    $('#bio').setAttribute('aria-label', text('Research interests', '研究兴趣'));
    $('#bio').replaceChildren(...copy.interests.map(topic => element('li', '', topic)));
    all('[data-contact]').forEach(a=>{
      const name = a.dataset.contact;
      a.href = (name === 'email' ? 'mailto:' : '') + (copy[name] || profile[name]);
      if (name === 'cv') a.hreflang = document.documentElement.lang;
      if (name === 'email') a.title = profile.email;
    });
    all('[data-close]').forEach(b => b.setAttribute('aria-label', text('Close','关闭')));
    renderPapers();
    renderPatents();
  }
  $('#language').addEventListener('click', () => {
    zh = !zh;
    saved.set('lang',zh ? 'zh' : 'en');
    if (location.protocol.startsWith('http')) {
      const current = new URL(location.href);
      current.searchParams.set('lang', zh ? 'zh' : 'en');
      history.replaceState(null, '', current);
    }
    renderPage();
  });
  all('[data-view]').forEach(button => button.addEventListener('click', () => {
    allPapers = button.dataset.view === 'all';
    renderPapers();
  }));
  // The pond has its own artwork and rules. Fetch them only after a visitor opens it.
  const pond = $('#pond');
  const lazyAssets = new Map();
  function loadPondAsset(url, type) {
    if (lazyAssets.has(url)) return lazyAssets.get(url);
    const asset = element(type);
    if (type === 'link') { asset.rel = 'stylesheet'; asset.href = url; }
    else asset.src = url;
    const ready = new Promise((resolve, reject) => {
      asset.onload = resolve;
      asset.onerror = () => { lazyAssets.delete(url); asset.remove(); reject(); };
      document.head.append(asset);
    });
    lazyAssets.set(url, ready);
    return ready;
  }
  let loadingPond = false;
  async function openPond() {
    if (loadingPond) return;
    loadingPond = true;
    const status = $('#pond-boot span'), retry = $('#pond-retry');
    status.textContent = text('Preparing the pond…', '正在布置鹅塘…');
    retry.hidden = true;
    try {
      await Promise.all([loadPondAsset(pond.dataset.css,'link'), loadPondAsset(pond.dataset.js,'script')]);
      if (pond.open) await site.openPond();
    } catch {
      status.textContent = text('Could not load the pond.', '鹅塘加载失败。');
      retry.hidden = false;
    } finally {
      loadingPond = false;
    }
  }
  pond.addEventListener('showactivity', openPond);
  $('#pond-retry').addEventListener('click', openPond);
  all('[data-dialog]').forEach(b => b.addEventListener('click', () => {
    const modal = document.getElementById(b.dataset.dialog);
    modal.showModal();
    modal.dispatchEvent(new Event('showactivity'));
  }));
  all('dialog').forEach(dialog => {
    dialog.querySelector('[data-close]').addEventListener('click',() => dialog.close());
    dialog.addEventListener('click', e => {
      if (e.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) dialog.close();
    });
  });
  renderPage();
  // A shared link may open the pond directly. Ordinary visits stay on the profile.
  function openLinkedPond() {
    if (location.hash === '#pond' && !pond.open) $('[data-dialog=pond]').click();
  }
  window.addEventListener('hashchange', openLinkedPond);
  pond.addEventListener('close', () => {
    if (location.hash === '#pond' && location.protocol.startsWith('http')) {
      history.replaceState(null, '', location.pathname + location.search);
    }
  });
  openLinkedPond();
})();
