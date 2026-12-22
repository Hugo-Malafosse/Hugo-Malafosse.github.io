(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;

  // Clair / sombre
  $('#theme').onclick = () => {
    const t = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = t;
    try { localStorage.setItem('theme', t); } catch {}
  };

  // Menu sur mobile
  const burger = $('.burger'), tabs = $('.tabs');
  burger.onclick = () => burger.setAttribute('aria-expanded', tabs.classList.toggle('open'));

  // Barre de progression, retour en haut, sommaire du CV
  const bar = $('#progress'), up = $('#top'), toc = $$('.toc a');
  const onScroll = () => {
    const max = root.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
    up.classList.toggle('show', scrollY > 400);
    if (toc.length) {
      let cur = toc[0];
      for (const a of toc) if ($(a.hash).getBoundingClientRect().top < 160) cur = a;
      if (max > 0 && scrollY >= max - 2) cur = toc[toc.length - 1];
      toc.forEach(a => a.classList.toggle('on', a === cur));
    }
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();
  up.onclick = () => scrollTo({ top: 0 });

  // Abstract / Bib
  $$('button[aria-controls]').forEach(b => b.onclick = () => {
    const open = b.getAttribute('aria-expanded') !== 'true';
    b.setAttribute('aria-expanded', open);
    $('#' + b.getAttribute('aria-controls')).classList.toggle('open', open);
  });

  // Adresse mail assemblée au clic, pour ne pas la laisser aux robots
  $$('[data-mail]').forEach(a => a.onclick = e => {
    e.preventDefault();
    location.href = 'mailto:' + a.dataset.mail.replace(' [at] ', '@');
  });

  // Liens « pending » : ils s'activent dès que le PDF existe dans le dossier
  $$('a.pending').forEach(async a => {
    a.setAttribute('aria-disabled', 'true');
    a.tabIndex = -1;
    a.title = 'Available soon';
    try {
      const r = await fetch(a.href, { method: 'HEAD', cache: 'no-cache' });
      if (!r.ok) return;
      a.classList.remove('pending');
      ['aria-disabled', 'tabindex', 'title'].forEach(k => a.removeAttribute(k));
    } catch {}
  });

  // Recherche (Ctrl K) : lit les titres et les fichiers des quatre pages
  const dlg = $('#search'), input = $('#search input'), out = $('#results');
  const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  let index, sel = 0;
  const load = async () => {
    const items = [];
    for (const tab of $$('.tabs a')) {
      const page = tab.textContent.trim();
      items.push({ t: page, p: 'Page', u: tab.href });
      try {
        const doc = new DOMParser().parseFromString(await (await fetch(tab.href)).text(), 'text/html');
        for (const h of $$('main h2, main h3', doc)) {
          const id = h.closest('[id]')?.id;
          items.push({ t: h.textContent.trim(), p: page, u: tab.href + (id && id !== 'main' ? '#' + id : '') });
        }
        for (const a of $$('main a[href]:not(.pending)', doc)) {
          const h = a.getAttribute('href');
          if (!/\.(pdf|csv)$/i.test(h)) continue;
          const tp = a.closest('.session')?.dataset.name;
          const near = a.closest('.pub')?.querySelector('h3')?.textContent;
          const name = a.textContent.trim() || a.getAttribute('aria-label');
          items.push({ t: [tp || near, name].filter(Boolean).join(' · '), p: 'File', u: new URL(h, tab.href).href });
        }
      } catch {}
    }
    // Un même titre présent sur plusieurs pages ne sort qu'une fois
    return [...new Map(items.map(i => [i.p === 'Page' ? i.u : i.t, i])).values()];
  };
  const render = async () => {
    index ??= load();
    const items = await index, words = norm(input.value).split(/\s+/).filter(Boolean);
    const hits = items.filter(i => words.every(w => norm(i.t + ' ' + i.p).includes(w))).slice(0, 12);
    sel = 0;
    out.replaceChildren(...hits.map((i, k) => {
      const a = document.createElement('a'), s = document.createElement('small'), t = document.createElement('span');
      a.href = i.u; t.textContent = i.t; s.textContent = i.p; a.append(t, s);
      if (!k) a.className = 'sel';
      a.onclick = () => dlg.close();
      return a;
    }));
    if (!hits.length) { const p = document.createElement('p'); p.textContent = 'No result.'; out.append(p); }
  };
  const open = () => { if (!dlg.open) { dlg.showModal(); input.value = ''; render(); } };
  $('#search-open').onclick = open;
  input.oninput = render;
  dlg.onclick = e => { if (e.target === dlg) dlg.close(); };
  addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); open(); }
    if (!dlg.open) return;
    const a = $$('a', out);
    if (e.key === 'Enter' && a[sel]) { e.preventDefault(); a[sel].click(); }
    if (/^Arrow(Up|Down)$/.test(e.key) && a.length) {
      e.preventDefault();
      a[sel].classList.remove('sel');
      sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + a.length) % a.length;
      a[sel].classList.add('sel');
      a[sel].scrollIntoView({ block: 'nearest' });
    }
  });
  if (/Mac|iPhone|iPad/.test(navigator.platform)) $('kbd').textContent = '⌘ K';
})();
