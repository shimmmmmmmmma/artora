/* ARTORA — application shell, router and views */
(function () {
  'use strict';
  const { S, t, L, dir, isRTL, money, displayPrice, priceParts, priceCompact, toUSD, priceOf, num, esc, qs, qsa, el, debounce, I, toast, modal, closeModal,
    cartCount, addToCart, paintCartCount, api, track, statusChip, catLabel, imgSrc, webp, thumbSrc, LS } = window.UI;

  let DATA = null;
  const state = { works: { category: 'all', status: 'all', sort: 'curated', q: '', page: 1 }, list: [], total: 0, facets: null };
  const PILLAR_ICONS = {};

  /* ============================================================ helpers */
  const D = () => window.UI.S.locale;
  const localNum = n => Number(n).toLocaleString(isRTL() ? 'fa-IR' : 'en-US');
  /* "12,480" → «۱۲٬۴۸۰» for RTL locales */
  const statNum = v => {
    const n = Number(String(v).replace(/[^0-9.]/g, ''));
    if (!isFinite(n) || !isRTL()) return String(v);
    return n.toLocaleString(S.locale === 'ar' ? 'ar-EG' : 'fa-IR', { maximumFractionDigits: 0 });
  };

  function verified() { return I.verified; }
  /* "≈ $12,650 · نرخ مرجع" style note under the price */
  function fxNote(item) {
    const usd = toUSD(item.price, item.currency);
    const alt = S.currency === 'USD' ? money(usd * 92000, 'IRR') : money(usd, 'USD');
    return isRTL() ? `معادل ${alt} · نرخ مرجع امروز` : `≈ ${alt} · reference rate`;
  }

  function initials(name) {
    const parts = String(name || 'A').replace(/^(Dr\.|Mr\.|Ms\.)\s*/i, '').split(/\s+/).filter(Boolean);
    return ((parts[0] || 'A')[0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
  }

  function artCard(w, opts = {}) {
    const statusCls = w.status === 'sold' ? 'sold' : w.status === 'reserved' ? 'reserved' : '';
    return `<article class="art-card ${statusCls}" data-work="${w.id}">
      <a class="frame" href="#/works/${w.id}" aria-label="${esc(L(w.title))}">
        <img src="${imgSrc(w, true)}" alt="${esc(L(w.title))} — ${esc(L(w.artistName))}" loading="lazy" decoding="async" width="360" height="450">
        <div class="tags">
          <span class="pill-status ${statusCls}">${w.status === 'available' ? t('available') : w.status === 'reserved' ? t('reserved') : t('sold')}</span>
        </div>
        <div class="overlay"><span class="chip" style="backdrop-filter:blur(6px);background:rgba(255,255,255,.92);border:0;color:#171410;font-weight:500">${t('details')} ${I.arrow}</span></div>
      </a>
      <div class="body">
        <a class="t" href="#/works/${w.id}">${esc(L(w.title))}</a>
        <a class="a" href="#/artists/${w.artistId}">${esc(L(w.artistName))} · ${w.year}</a>
        <div class="p">
          ${w.restricted
            ? `<span class="muted" style="font-size:12px">${t('private_sale')}</span>`
            : (() => { const pp = priceParts(w.price, w.currency); return `<span class="price"><b>${pp.num}</b><i>${pp.unit}</i></span>`; })()}
          <span class="tiny muted">${catLabel(w.category)}</span>
        </div>
      </div>
    </article>`;
  }

  function sectionHead(title, sub, action, kicker) {
    return `<div class="sec-head">
      <div style="max-width:64ch">
        ${kicker ? `<div class="k"><span class="eyebrow" style="margin:0">${esc(kicker)}</span></div>` : ''}
        <h2 class="h2">${esc(title)}</h2>
        ${sub ? `<p class="lead" style="font-size:15px;margin-top:4px">${esc(sub)}</p>` : ''}
      </div>
      ${action ? `<div style="padding-bottom:4px">${action}</div>` : ''}
    </div>`;
  }

  function pillarCard(p, i) {
    return `<a class="pillar d${(i % 5) + 1}" href="#/${p.slug}" aria-label="${esc(L(p.title))}">
      <img src="${p.hero}" alt="" loading="lazy">
      <span class="tags-top chip" style="background:rgba(255,255,255,.16);border-color:rgba(255,255,255,.28);color:#fff;backdrop-filter:blur(6px);font-size:11px">${esc(L(p.tag))}</span>
      <h3>${esc(L(p.title))}</h3>
      <p>${esc(L(p.features[0]))}</p>
      <span class="go">${t('view')} ${I.arrow}</span>
    </a>`;
  }

  function artistCard(a, mini) {
    return `<a class="artist-card" href="#/artists/${a.id}">
      <div class="ph">${a.photo ? `<img src="${a.photo}" alt="${esc(L(a.name))}" loading="lazy">` : `<div class="mono-tile"><span>${esc(initials(L(a.name)))}</span><i>${esc((a.disciplines || [])[0] || '')}</i></div>`}</div>
      <div class="bd">
        <div class="nm">${esc(L(a.name))} ${a.verified ? verified() : ''}</div>
        <div class="tiny muted" style="margin-top:3px">${esc(a.origin)} · ${esc((a.disciplines || []).join(' · '))}</div>
        ${mini ? '' : `<div class="tiny muted" style="margin-top:8px;display:flex;gap:10px"><span>${localNum(a.followers)} ${isRTL() ? 'دنبال‌کننده' : 'followers'}</span></div>`}
      </div></a>`;
  }

  function band() {
    return `<div class="band"><div class="band-grid">
      ${DATA.stats.map(s => `<div><div class="v">${esc(s.v)}</div><div class="l">${esc(L(s.label))}</div></div>`).join('')}
    </div></div>`;
  }

  /* ============================================================ shell */
  function logoBlock() {
    return `<a class="logo" href="#/" aria-label="ARTORA">
      ${I.logo}<span><b>ARTORA</b><small>GLOBAL ART PLATFORM</small></span>
    </a>`;
  }

  function masthead() {
    return `<div class="masthead"><div class="in">
      <div class="row" style="gap:6px">
        <span>${isRTL() ? 'تهران' : 'Tehran'}</span><span class="sep">·</span>
        <span>${isRTL() ? 'دبی' : 'Dubai'}</span><span class="sep">·</span>
        <span>${isRTL() ? 'لندن' : 'London'}</span>
        <span class="sep">|</span>
        <span class="toman-note" style="color:inherit">${isRTL() ? 'قیمت‌ها به تومان' : 'Prices in toman'}</span>
      </div>
      <div class="right">
        <span class="welcome-line" data-welcome>${isRTL() ? 'خوش آمدید · ⌘K برای جست‌وجو' : 'Welcome · ⌘K to search'}</span>
        <a href="#/journal">${isRTL() ? 'ژورنال' : 'Journal'}</a>
        <a href="#/membership">${isRTL() ? 'باشگاه کلکسیونر' : 'Collector Club'}</a>
        <a href="#/experts">${isRTL() ? 'کارشناسان' : 'Experts'}</a>
        <button data-open-search aria-label="${t('search')}">${isRTL() ? 'جست‌وجو' : 'Search'} <span class="kbd-hint">⌘K</span></button>
      </div>
    </div></div>`;
  }

  function header() {
    const p = DATA.pillars;
    const navItems = p.slice(0, 6).map(x => `<a href="#/${x.slug}" data-nav="${x.slug}">${esc(shortPillar(x))}</a>`).join('');
    return `<header class="hdr" id="hdr">
      <div class="wrap-wide hdr-in">
        ${logoBlock()}
        <nav class="nav" aria-label="Main">
          ${navItems}
          <a href="#/" data-mega-toggle="1" style="display:inline-flex;align-items:center;gap:6px">${t('nav_more')}
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg></a>
        </nav>
        <div class="hdr-tools">
          <button class="tool" data-open-search aria-label="${t('search')}">${I.search}<span class="lbl hide-sm" style="font-size:12.5px">${t('search')}</span>
            <kbd style="font-family:Inter,sans-serif;font-size:10px;border:1px solid var(--line);border-radius:4px;padding:1px 5px;color:var(--muted)" class="hide-sm">⌘K</kbd></button>
          <button class="tool has-label" data-lang-toggle aria-label="${t('lang')}">${I.globe}<span class="lbl" style="font-size:12.5px">${(window.LOCALES.find(x => x.code === S.locale) || {}).label || 'فارسی'}</span></button>
          <button class="tool" data-theme-toggle aria-label="${t('theme')}">${S.theme === 'dark' ? I.sun : I.moon}</button>
          <button class="tool" data-cart-open aria-label="${t('cart')}">${I.cart}<span class="badge" data-cart-count>0</span></button>
          <button class="tool has-label" data-join aria-label="${t('login')}">${I.user}<span class="lbl" style="font-size:12.5px">${t('login')}</span></button>
          <button class="tool burger" data-burger aria-label="menu">${I.menu}</button>
        </div>
      </div>
    </header>
    <div id="mega"></div>`;
  }

  const shortPillar = p => {
    const map = {
      artists: t('nav_artists'), collections: t('nav_collections'), experts: t('nav_experts'),
      market: t('nav_market'), shops: t('nav_shops'), studio: t('nav_studio'), heritage: t('nav_heritage'), journal: t('nav_journal')
    };
    return map[p.slug] || L(p.title);
  };

  function megaMenu() {
    return `<div class="mega-wrap" id="mega-panel"><div class="wrap-wide"><div class="mega">
      ${DATA.pillars.map(p => `<a href="#/${p.slug}"><span class="n">${p.n}</span><span><span class="t">${esc(L(p.title))}</span><span class="d">${esc(L(p.tag))}</span></span></a>`).join('')}
      <a href="#/works"><span class="n">09</span><span><span class="t">${t('nav_works')}</span><span class="d">${t('section_works')}</span></span></a>
      <a href="#/membership"><span class="n">10</span><span><span class="t">${t('members_t')}</span><span class="d">${esc(L(DATA.memberships[1].name))}</span></span></a>
      <a href="#/admin"><span class="n">11</span><span><span class="t">${isRTL() ? 'پنل مدیریت' : 'Admin panel'}</span><span class="d">${isRTL() ? 'دادهٔ زندهٔ دمو' : 'Live demo data'}</span></span></a>
    </div></div></div>`;
  }

  function footer() {
    const col = (title, items) => `<div><h4>${title}</h4>${items.map(([txt, href]) => `<a href="${href}">${txt}</a>`).join('')}</div>`;
    return `<footer>
      <div class="wrap-wide">
        <div class="ft-grid">
          <div>
            <div class="ft-logo"><b>ARTORA</b></div>
            <p style="font-size:13px;margin-top:14px;max-width:34ch;line-height:1.8">${t('footer_about')}</p>
            <div class="ft-news">
              <input type="email" placeholder="${t('email')}" aria-label="${t('email')}" data-news-input>
              <button class="btn btn-gold btn-sm" data-news-submit>${t('subscribe')}</button>
            </div>
            <div class="ft-langs">
              ${window.LOCALES.map(l => `<button data-set-locale="${l.code}" aria-pressed="${l.code === S.locale}">${l.label}</button>`).join('')}
            </div>
          </div>
          ${col(t('footer_platform'), DATA.pillars.slice(0, 5).map(p => [L(p.title), '#/' + p.slug]))}
          ${col(t('footer_services'), DATA.pillars.slice(5).map(p => [L(p.title), '#/' + p.slug]).concat([[t('nav_works'), '#/works']]))}
          <div>
            <h4>${t('footer_company')}</h4>
            <a href="#/admin">${isRTL() ? 'پنل مدیریت' : 'Admin'}</a>
            <a href="#/membership">${t('members_t')}</a>
            <a href="#/journal">${t('journal_t')}</a>
            <a href="#/about">${isRTL() ? 'دربارهٔ ما' : 'About'}</a>
            <div style="margin-top:14px;display:flex;gap:8px">
              ${['Instagram', 'LinkedIn', 'X', 'YouTube'].map(s => `<a href="#/about" class="chip" style="border-color:rgba(245,240,230,.22);color:rgba(245,240,230,.8);font-size:11px">${s}</a>`).join('')}
            </div>
            <div class="ft-offices" style="margin-top:16px;font-size:11.5px;line-height:1.7">
              ${isRTL() ? 'دفتر مرکزی: تهران · دبی · لندن' : 'Offices: Tehran · Dubai · London'}
            </div>
          </div>
        </div>
        <div class="ft-bottom">
          <span>© ${new Date().getFullYear()} ARTORA — ${t('rights')}</span>
          <span style="max-width:62ch;text-align:end">${t('demo_note')}</span>
        </div>
      </div>
    </footer>`;
  }

  /* نوار پایین مخصوص انگشت: سه مقصد اصلی، همیشه در دسترس، با هدف لمسی ۵۲px */
  function mobileDock() {
    const p = currentPath().replace(/\/+$/, '') || '/';
    const on = key => {
      if (key === '/') return p === '/';
      const base = key.replace(/\/+$/, '');
      return p === base || p.indexOf(base + '/') === 0;
    };
    const item = (href, label, svg) =>
      `<a class="dock-i${on(href) ? ' on' : ''}" href="#${href}" aria-label="${label}" ${on(href) ? 'aria-current="page"' : ''}>
         <span class="dock-g">${svg}</span><span class="dock-t">${label}</span></a>`;
    const cart = (S.cart || []).reduce((n, l) => n + (l.qty || 1), 0);
    return `<nav class="dock" data-p="${p}" aria-label="${isRTL() ? 'دسترسی سریع' : 'Quick access'}">
      ${item('/', isRTL() ? 'خانه' : 'Home', I.home || I.search)}
      ${item('/works', t('nav_works'), I.grid || I.search)}
      ${item('/market', isRTL() ? 'بازار' : 'Market', I.chart || I.search)}
      <button class="dock-i" data-cart-open aria-label="${t('cart')}">
        <span class="dock-g">${I.cart}${cart ? `<b class="dock-b">${cart}</b>` : ''}</span>
        <span class="dock-t">${t('cart')}</span></button>
    </nav>`;
  }

  /* نوار پایین بعد از هر مسیریابی هم‌گام می‌شود (SPA: پوسته یک‌بار ساخته می‌شود) */
  function syncDock() {
    const dock = document.querySelector('.dock');
    if (!dock) return;
    const p = currentPath().replace(/\/+$/, '') || '/';
    dock.dataset.p = p;
    [].slice.call(dock.querySelectorAll('a.dock-i')).forEach(a => {
      const href = (a.getAttribute('href') || '').replace(/^#/, '');
      const on = href === '/' ? p === '/' : (p === href || p.indexOf(href + '/') === 0);
      a.classList.toggle('on', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }

  function demoBar() {
    return `<div class="demo-bar" role="toolbar" aria-label="demo">
      <span class="badge-demo">DEMO</span>
      <button data-demo-lang>${t('demo_lang')} · ${(window.LOCALES.find(x => x.code === S.locale) || {}).label}</button>
      <button data-demo-theme>${S.theme === 'dark' ? t('light') : t('dark')}</button>
      <button data-demo-admin>${isRTL() ? 'پنل داده' : 'Data panel'}</button>
      <button data-demo-reset>${isRTL() ? 'ریست' : 'Reset'}</button>
    </div>`;
  }

  /* ============================================================ views: home */

  /* the signature hero: a 3D "atrium" of framed works that turns with the pointer,
     gently self-rotates, and can be dragged. Pure CSS 3D, GPU-composited, no libraries. */
  function atriumHero() {
    const pick = [0, 2, 5, 7, 9, 12, 14, 17, 22, 26, 31, 35].map(i => DATA.works[i]).filter(Boolean);
    const n = pick.length;
    const panel = (w, i) => `<figure class="fx-panel" style="--i:${i};--a:${(360 / n) * i}deg" data-fx-panel>
        <a href="#/works/${w.id}" aria-label="${esc(L(w.title))} — ${esc(L(w.artistName))}">
          <span class="fx-mat"><img src="${imgSrc(w, true)}" alt="${esc(L(w.title))}" ${i % 4 === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"></span>
          <figcaption><b>${esc(L(w.title))}</b><i>${esc(L(w.artistName))}</i></figcaption>
        </a></figure>`;
    return `
    <section class="hero-fx" id="hero-fx" data-fx-stage>
      <div class="fx-sky" aria-hidden="true">
        <span class="fx-orb o1"></span><span class="fx-orb o2"></span><span class="fx-orb o3"></span>
        <span class="fx-spot"></span><span class="fx-floor"></span>
        <svg class="fx-glyph" viewBox="0 0 400 400" aria-hidden="true">
          <defs><linearGradient id="gA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#C9A227"/><stop offset=".55" stop-color="#F2E3B4"/><stop offset="1" stop-color="#8A6A26"/></linearGradient></defs>
          <circle cx="200" cy="200" r="192" fill="none" stroke="url(#gA)" stroke-width=".8" opacity=".55"/>
          <circle cx="200" cy="200" r="152" fill="none" stroke="url(#gA)" stroke-width=".5" opacity=".3" stroke-dasharray="1 10"/>
          <path d="M200 8 L200 392 M8 200 L392 200" stroke="url(#gA)" stroke-width=".4" opacity=".2"/>
          <path d="M200 108 L280 246 L120 246 Z" fill="none" stroke="url(#gA)" stroke-width="1" opacity=".6"/>
          <path d="M200 164 L240 234 L160 234 Z" fill="none" stroke="url(#gA)" stroke-width=".7" opacity=".38"/>
          <circle cx="200" cy="214" r="2.4" fill="#C9A227"/>
        </svg>
      </div>

      <div class="wrap-wide fx-in">
        <div class="fx-eyebrow">
          <span>${isRTL() ? 'کاتالوگ شمارهٔ ۱' : 'CATALOGUE No. 1'}</span><i></i>
          <span>${isRTL() ? 'زمستان ۱۴۰۵' : 'WINTER 2027'}</span><i></i>
          <span>${isRTL() ? 'تهران · دبی · لندن' : 'TEHRAN · DUBAI · LONDON'}</span>
        </div>

        <h1 class="fx-title">
          <span class="l1">${isRTL() ? 'هنر، جایی که' : 'ART, WHERE'}</span>
          <em class="l2">${isRTL() ? 'دیده می‌شود' : 'IT IS SEEN'}</em>
        </h1>

        <div class="fx-stage">
          <div class="fx-cam" data-fx-cam aria-hidden="true">
            <div class="fx-ring" data-fx-ring>${pick.map(panel).join('')}</div>
            <span class="fx-plinth"></span>
          </div>
          <div class="fx-vignette" aria-hidden="true"></div>
        </div>

        <div class="fx-meta">
          <p class="fx-lede">${t('hero_sub')}</p>
          <div class="fx-actions">
            <a class="btn btn-gold btn-lg" href="#/works">${t('cta_explore')} ${I.arrow}</a>
            <a class="btn btn-line btn-lg" href="#/experts">${t('cta_expert')}</a>
            <button class="btn btn-line btn-lg" data-tour>${I.play} ${t('cta_tour')}</button>
          </div>
        </div>

        <div class="fx-stats">
          ${DATA.stats.map(st => `<div><span class="v">${esc(statNum(st.v))}</span><span class="l">${esc(L(st.label))}</span></div>`).join('')}
        </div>
      </div>
    </section>`;
  }

  /* pointer / drag / keyboard control for the atrium */
  function mountAtrium() {
    const stage = qs('[data-fx-stage]'); if (!stage) return;
    const cam = qs('[data-fx-cam]', stage); if (!cam) return;
    const st = { tx: 0, ty: 0, x: 0, y: 0, dragging: false, spin: 0, last: performance.now(), idle: 0 };
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fine = window.matchMedia('(pointer:fine)').matches;
    const panels = qsa('[data-fx-panel]', stage).map(el => ({ el, a: parseFloat(el.style.getPropertyValue('--a')) || 0 }));
    const apply = () => {
      cam.style.transform = `rotateX(${(st.y + 7).toFixed(2)}deg) rotateY(${st.x.toFixed(2)}deg)`;
      /* panels: fade + blur + brighten by how far they are from the viewer */
      for (const p of panels) {
        const rel = ((p.a + st.x) % 360 + 360) % 360;          /* 0 = facing the viewer */
        const d = Math.min(rel, 360 - rel) / 180;               /* 0 front … 1 back */
        /* عمق ملایم‌تر: کارت‌های عقب محو می‌شوند ولی خوانا می‌مانند */
        p.el.style.opacity = (1 - d * 0.52).toFixed(2);
        p.el.style.filter = `blur(${(d * 1.9).toFixed(1)}px) brightness(${(1 - d * 0.18).toFixed(2)})`;
        p.el.style.zIndex = String(Math.round((1 - d) * 100));
      }
    };
    const onMove = e => {
      if (st.dragging) return;
      const r = stage.getBoundingClientRect();
      st.tx = ((e.clientX - r.left) / r.width - .5) * 34;
      st.ty = -((e.clientY - r.top) / r.height - .5) * 10;
      st.idle = 0;
    };
    if (fine && !reduced) stage.addEventListener('pointermove', onMove, { passive: true });
    /* drag to turn — works with touch and mouse */
    let sx = 0, sy = 0, base = 0;
    stage.addEventListener('pointerdown', e => {
      if (e.target.closest('a,button')) return;
      st.dragging = true; sx = e.clientX; sy = e.clientY; base = st.tx;
      stage.classList.add('is-dragging'); st.idle = 0;
    });
    window.addEventListener('pointerup', () => { if (st.dragging) { st.dragging = false; stage.classList.remove('is-dragging'); } });
    stage.addEventListener('pointermove', e => {
      if (!st.dragging) return;
      st.tx = base + (e.clientX - sx) * .34;
      st.ty = Math.max(-14, Math.min(14, st.y + (e.clientY - sy) * .06));
    }, { passive: true });
    stage.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft') { st.tx += 22; e.preventDefault(); }
      if (e.key === 'ArrowRight') { st.tx -= 22; e.preventDefault(); }
    });
    stage.setAttribute('tabindex', '0');
    qsa('[data-fx-hint]', stage).forEach(b => b.addEventListener('click', () => { st.tx += 60; st.idle = 0; }));
    /* reduced motion: freeze the ring, keep it beautiful */
    if (reduced) { cam.style.transform = 'rotateX(7deg) rotateY(-12deg)'; return; }
    let acc = 0;
    const loop = now => {
      const dt = Math.min(64, now - st.last); st.last = now;
      acc += dt;
      st.idle += dt;
      if (!st.dragging && st.idle > 2600) st.spin += dt * 0.0032;     /* slow autonomous turn */
      if (!st.dragging) { st.ty += (-2 - st.ty) * 0.02; }
      st.x += ((st.tx + st.spin) - st.x) * 0.07;
      st.y += (st.ty - st.y) * 0.08;
      if (acc >= 22) { acc = 0; apply(); }   /* ~45fps fade/blur writes — smooth, never wasteful */
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    apply();
  }

  function viewHome() {
    const w = DATA.works;
    const featured = w.slice(0, 8);
    const artists = DATA.artists;
    return `
    ${atriumHero()}

    <div class="ticker" aria-hidden="true"><div class="ticker-in">
      ${[...Array(2)].map(() => `<span><i></i>${isRTL() ? 'حراج زنده: ۴ اثر جدید در اتاق دیدار ۰۱' : 'Live auction: 4 new works in Viewing Room 01'}</span>
        <span><i></i>${isRTL() ? 'موزهٔ هنر شیکاگو ۱۲ اثر تازه را در آرشیو منتشر کرد' : 'Art Institute of Chicago published 12 new archive works'}</span>
        <span><i></i>${isRTL() ? 'کارشناس جدید: پژوهش پیشینه — سودابه پارسا' : 'New specialist: provenance research — Soodabeh Parsa'}</span>
        <span><i></i>${isRTL() ? 'ادیشن محدود «پس از دیوار» — ۱۲ نسخه باقی مانده' : 'Limited edition “After the Wall” — 12 left'}</span>
        <span><i></i>${isRTL() ? 'بازار: شاخص هنر خاورمیانه +۴.۲٪ این ماه' : 'Market: Middle East art index +4.2% this month'}</span>`).join('')}
    </div></div>

    <section class="section">
      <div class="wrap-wide">
        ${sectionHead(t('pillars_t'), t('pillars_s'), `<a class="arrow-link" href="#/works">${t('view_all')} ${I.arrow}</a>`, isRTL() ? 'اکوسیستم' : 'ECOSYSTEM')}
        <div class="pillars">${DATA.pillars.map(pillarCard).join('')}</div>
      </div>
    </section>

    <section class="section" style="background:var(--paper-2);border-block:1px solid var(--line)">
      <div class="wrap-wide">
        ${sectionHead(t('section_works'), t('section_works_s'), `<a class="arrow-link" href="#/works">${t('view_all')} ${I.arrow}</a>`, isRTL() ? 'کیوریت‌شده' : 'CURATED')}
        <div class="works-grid asym">${featured.map(x => artCard(x)).join('')}</div>
      </div>
    </section>

    <section class="section">
      <div class="wrap-wide">
        <div class="split">
          <div>
            <div class="eyebrow" style="margin-bottom:10px">${isRTL() ? 'فضای هنرمندان' : 'ARTIST SPACE'}</div>
            <h2 class="h2">${t('artists_t')}</h2>
            <p class="lead" style="margin-top:14px">${t('artists_s')}</p>
            <ul class="feature-list">
              ${DATA.pillars[0].features.map(f => `<li>${I.check}<span>${esc(L(f))}</span></li>`).join('')}
            </ul>
            <div class="row" style="margin-top:26px;gap:10px;flex-wrap:wrap">
              <a class="btn btn-primary" href="#/artists">${isRTL() ? 'همهٔ هنرمندان' : 'All artists'} ${I.arrow}</a>
              <a class="btn btn-ghost" href="#/artists">${isRTL() ? 'درخواست نمایندگی' : 'Apply for representation'}</a>
            </div>
          </div>
          <div class="grid" style="grid-template-columns:1fr 1fr">
            ${artists.slice(0, 4).map(a => artistCard(a, true)).join('')}
          </div>
        </div>
      </div>
    </section>

    <section class="section tight" style="background:var(--paper-2);border-block:1px solid var(--line)">
      <div class="wrap-wide">
        ${sectionHead(t('experts_t'), t('experts_s'), `<a class="arrow-link" href="#/experts">${t('view_all')} ${I.arrow}</a>`, isRTL() ? 'اتاق ۰۳' : 'ROOM 03')}
        <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(240px,1fr))">
          ${DATA.experts.slice(0, 4).map(e => `<div class="plan" style="background:var(--paper)">
            <div class="row" style="justify-content:space-between"><span class="chip gold">${esc(L(e.field))}</span><span class="tiny muted">${e.years} ${t('years')}</span></div>
            <div style="font-size:17px;font-weight:500;margin-top:4px">${esc(L(e.name))}</div>
            <div class="row" style="gap:6px;color:var(--gold)">${I.star}<span class="tiny" style="color:var(--ink-2)">${e.rating} · ${e.reviews} ${t('reviews')}</span></div>
            <div class="between" style="margin-top:auto">
              <span class="tiny muted">${t('fee')} <b class="num" style="color:var(--ink)">${displayPrice(e.fee, 'USD')}</b></span>
              <button class="btn btn-ghost btn-sm" data-book="${e.id}">${t('book')}</button>
            </div>
          </div>`).join('')}
        </div>
      </div>
    </section>

    <section class="section">
      <div class="wrap-wide">
        <div class="split rev">
          <div class="figure-stack">
            <img src="img/site/museum.webp" alt="Museum partnership" loading="lazy">
            <div class="float-card">
              <div class="eyebrow" style="margin-bottom:4px">${isRTL() ? 'پروژهٔ جاری' : 'CURRENT LOAN'}</div>
              <div style="font-size:13.5px;font-weight:500">${isRTL() ? 'پس از دیوار — موزهٔ هنرهای معاصر تهران' : 'After the Wall — Tehran Museum of Contemporary Art'}</div>
              <div class="tiny muted" style="margin-top:4px">8 ${isRTL() ? 'اثر' : 'works'} · ${DATA.collections[0].loanWindow}</div>
            </div>
          </div>
          <div>
            <div class="eyebrow" style="margin-bottom:10px">${isRTL() ? 'فضای مجموعه' : 'COLLECTIONS'}</div>
            <h2 class="h2">${t('collections_t')}</h2>
            <p class="lead" style="margin-top:14px">${t('collections_s')}</p>
            <div class="grid" style="grid-template-columns:1fr 1fr;margin-top:24px;gap:12px">
              ${DATA.collections.slice(0, 4).map(m => `<a href="#/collections" class="row" style="gap:10px;border:1px solid var(--line);border-radius:var(--r-m);padding:12px;background:var(--paper-2)">
                <span style="width:32px;height:32px;border-radius:8px;background:var(--paper-3);display:grid;place-items:center;font-family:Fraunces,serif;font-size:13px;color:var(--muted)">${esc(m.country)}</span>
                <span><span style="display:block;font-size:12.8px;font-weight:500;line-height:1.4">${esc(L(m.name))}</span><span class="tiny muted">${esc(m.city)} · ${localNum(m.works)}</span></span>
              </a>`).join('')}
            </div>
            <a class="btn btn-primary" style="margin-top:22px" href="#/collections">${t('loan_req')} ${I.arrow}</a>
          </div>
        </div>
      </div>
    </section>

    <section class="section tight">
      <div class="wrap-wide"><div class="band">${bandInner()}</div></div>
    </section>

    <section class="section">
      <div class="wrap-wide">
        <div class="split">
          <div>
            <div class="eyebrow" style="margin-bottom:10px">${isRTL() ? 'بازار، مراقبت و حفظ' : 'MARKET & CARE'}</div>
            <h2 class="h2">${t('market_t')}</h2>
            <p class="lead" style="margin-top:14px">${t('market_s')}</p>
            <div class="grid" style="grid-template-columns:1fr 1fr;gap:12px;margin-top:22px">
              ${[['provenance', 'shield'], ['care', 'cert'], ['shipping', 'truck'], ['payment', 'check']].map(([k, ic]) => `
                <div class="row" style="gap:10px;align-items:flex-start"><span style="color:var(--gold);margin-top:3px">${I[ic] || I.check}</span>
                <span style="font-size:13.5px">${t(k)}</span></div>`).join('')}
            </div>
            <div class="row" style="gap:10px;margin-top:24px;flex-wrap:wrap">
              <a class="btn btn-primary" href="#/market">${isRTL() ? 'ارزش‌گذاری مجموعه' : 'Value my collection'} ${I.arrow}</a>
              <button class="btn btn-ghost" data-valuation>${isRTL() ? 'محاسبهٔ سریع' : 'Quick estimate'}</button>
            </div>
          </div>
          <div class="figure-stack" style="aspect-ratio:4/3.1">
            <img src="img/site/conservation.webp" alt="Conservation studio" loading="lazy">
            <div class="float-card" style="max-width:86%">
              <div class="between" style="gap:10px">
                <div><div class="tiny muted">${isRTL() ? 'وضعیت اثر' : 'Condition'}</div><div style="font-size:13px;font-weight:500">${isRTL() ? 'پایدار — بازدید بعدی ۲۰۲۷/۰۳' : 'Stable — next review 2027/03'}</div></div>
                <span class="chip gold">A+</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="section" style="background:var(--paper-2);border-block:1px solid var(--line)">
      <div class="wrap-wide">
        ${sectionHead(t('shop_t'), t('shop_s'), `<a class="arrow-link" href="#/shops">${t('view_all')} ${I.arrow}</a>`, isRTL() ? 'فروشگاه ۰۵' : 'SHOP 05')}
        <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(210px,1fr))">
          ${DATA.products.slice(0, 4).map(p => `<div class="plan" style="background:var(--paper);padding:0;overflow:hidden">
            <div style="aspect-ratio:4/3;overflow:hidden"><img src="${webp(p.img)}" alt="${esc(L(p.title))}" loading="lazy" style="width:100%;height:100%;object-fit:cover"></div>
            <div style="padding:14px;display:flex;flex-direction:column;gap:8px;flex:1">
              <div class="tiny muted">${esc(p.brand)}</div>
              <div style="font-size:13.8px;font-weight:500;line-height:1.5">${esc(L(p.title))}</div>
              <div class="between" style="margin-top:auto"><b class="num">${displayPrice(p.price, p.currency)}</b>
                <button class="btn btn-ghost btn-sm" data-add-product="${p.id}" data-name="${esc(L(p.title))}" data-price="${p.price}" data-cur="${p.currency}" data-img="${p.img}">${t('add_cart')}</button></div>
            </div>
          </div>`).join('')}
        </div>
        <div style="margin-top:34px">
          <div class="between" style="margin-bottom:16px"><h3 class="h3">${t('prints_t')}</h3><a class="arrow-link" href="#/studio">${isRTL() ? 'استودیو چاپ' : 'Print studio'} ${I.arrow}</a></div>
          <div class="works-grid wide">
            ${DATA.prints.slice(0, 4).map(pr => `<article class="art-card"><a class="frame" href="#/studio"><img src="${thumbSrc(pr.img)}" alt="${esc(L(pr.title))}" loading="lazy">
              <div class="tags"><span class="pill-status">${esc(pr.badge)}</span></div></a>
              <div class="body"><span class="t">${esc(L(pr.title))}</span><span class="a">${esc(pr.size)} · ${esc(pr.paper)}</span>
              <div class="p"><b>${displayPrice(pr.price, pr.currency)}</b><button class="btn btn-ghost btn-sm" data-add-product="${pr.id}" data-name="${esc(L(pr.title))}" data-price="${pr.price}" data-cur="${pr.currency}" data-img="${pr.img}">${t('add_cart')}</button></div></div></article>`).join('')}
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="wrap-wide">
        <div class="split rev">
          <div class="figure-stack" style="aspect-ratio:4/3">
            <img src="img/site/heritage.webp" alt="Heritage archive" loading="lazy">
            <div class="float-card"><div class="eyebrow" style="margin-bottom:4px">${isRTL() ? 'آرشیو' : 'ARCHIVE'}</div>
              <div style="font-size:13px">${localNum(8240)} ${isRTL() ? 'قطعهٔ مستندشده' : 'documented objects'}</div></div>
          </div>
          <div>
            <div class="eyebrow" style="margin-bottom:10px">${isRTL() ? 'گالری دائمی و میراث' : 'PERMANENT & HERITAGE'}</div>
            <h2 class="h2">${t('heritage_t')}</h2>
            <p class="lead" style="margin-top:14px">${t('heritage_s')}</p>
            <div class="grid" style="grid-template-columns:repeat(3,1fr);margin-top:22px;gap:10px">
              ${DATA.heritage.slice(0, 3).map(h => `<a href="#/heritage" style="border-radius:var(--r-m);overflow:hidden;background:var(--paper-3);position:relative;aspect-ratio:1">
                <img src="${h.thumb}" alt="${esc(L(h.title))}" loading="lazy" style="width:100%;height:100%;object-fit:cover">
                <span class="chip" style="position:absolute;bottom:8px;inset-inline-start:8px;font-size:10px;background:rgba(255,255,255,.9);border:0">${esc(h.origin)}</span></a>`).join('')}
            </div>
            <a class="btn btn-primary" style="margin-top:22px" href="#/heritage">${isRTL() ? 'ورود به آرشیو' : 'Enter the archive'} ${I.arrow}</a>
          </div>
        </div>
      </div>
    </section>

    <section class="section" style="background:var(--paper-2);border-block:1px solid var(--line)">
      <div class="wrap-wide">
        <div class="journal-grid">
          <div>
            ${sectionHead(t('journal_t'), t('journal_s'), '', isRTL() ? 'تحریریه' : 'EDITORIAL')}
            ${(() => { const a = DATA.articles[0]; return `<a class="post" href="#/journal/${a.slug}">
              <div class="post-img"><img src="${webp(a.img)}" alt="" loading="lazy"></div>
              <div class="meta"><span class="chip">${esc(a.tag)}</span><span>${esc(a.date)}</span><span>${a.read} ${t('read_time')}</span></div>
              <h3>${esc(L(a.title))}</h3><p class="muted" style="font-size:14px">${esc(L(a.excerpt))}</p>
              <span class="arrow-link" style="width:max-content">${isRTL() ? 'خواندن' : 'Read'} ${I.arrow}</span></a>`; })()}
          </div>
          <div>
            <div class="post-list">
              ${DATA.articles.slice(1).map(a => `<a class="post-row" href="#/journal/${a.slug}">
                <img src="${thumbSrc(a.img)}" alt="" loading="lazy">
                <div><h4>${esc(L(a.title))}</h4><span>${esc(a.date)} · ${a.read} ${t('read_time')}</span></div></a>`).join('')}
            </div>
            <div class="nl-card" style="margin-top:22px;padding:20px;border-radius:var(--r-l)">
              <div class="eyebrow nl-eyebrow" style="margin-bottom:8px">${t('newsletter')}</div>
              <p style="font-size:13.5px;line-height:1.75;color:rgba(245,240,230,.82)">${isRTL() ? 'تحلیل هفتگی بازار، آثار تازه و دعوت به اتاق خصوصی.' : 'Weekly market brief, new works and private room invitations.'}</p>
              <div class="ft-news" style="margin-top:14px"><input placeholder="${t('email')}" data-news-input aria-label="${t('email')}">
                <button class="btn btn-gold btn-sm" data-news-submit>${t('subscribe')}</button></div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="wrap-wide">
        ${sectionHead(t('members_t'), t('members_s'), `<a class="arrow-link" href="#/membership">${isRTL() ? 'مقایسهٔ کامل' : 'Compare all'} ${I.arrow}</a>`, isRTL() ? 'عضویت' : 'MEMBERSHIP')}
        <div class="plans">${DATA.memberships.map((m, i) => planCard(m, i === 1)).join('')}</div>
        <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr));margin-top:44px">
          ${DATA.testimonials.map(tm => `<div style="border:1px solid var(--line);border-radius:var(--r-l);padding:22px;background:var(--paper)">
            <div style="color:var(--gold);display:flex;gap:2px;margin-bottom:12px">${I.star.repeat(5)}</div>
            <p style="font-size:14.5px;line-height:1.85">«${esc(L(tm.quote))}»</p>
            <div class="row" style="gap:10px;margin-top:16px"><span style="width:34px;height:34px;border-radius:50%;background:var(--paper-3);display:grid;place-items:center;font-size:12px">${esc(L(tm.name)[0])}</span>
              <span><b style="display:block;font-size:12.5px;font-weight:500">${esc(L(tm.name))}</b><span class="tiny muted">${esc(L(tm.role))}</span></span></div>
          </div>`).join('')}
        </div>
      </div>
    </section>`;
  }

  function bandInner() {
    return `<div class="band-grid">
      ${DATA.stats.map(s => `<div><div class="v">${esc(statNum(s.v))}</div><div class="l">${esc(L(s.label))}</div></div>`).join('')}
      <div><div class="v">${esc(statNum(window.LOCALES.length))}</div><div class="l">${isRTL() ? 'زبان فعال' : 'live locales'}</div></div>
      <div><div class="v">${isRTL() ? '۹۹٬۹۸٪' : '99.98%'}</div><div class="l">${isRTL() ? 'دسترس‌پذیری اپ' : 'uptime'}</div></div>
    </div>`;
  }

  function planCard(m, featured) {
    /* price row: number and unit are separate elements, so «سالانه» can never sit on top of the digits */
    let amount, unit = '';
    if (m.price == null) {
      amount = `<span class="plan-num plan-num--word">${isRTL() ? 'تماس بگیرید' : 'On request'}</span>`;
    } else if (m.price === 0) {
      amount = `<span class="plan-num plan-num--word">${t('plan_free')}</span>`;
    } else {
      const pp = priceParts(m.price, 'USD');
      amount = `<span class="plan-num">${pp.num}</span>`;
      unit = `<span class="plan-unit">${pp.unit}</span>`;
    }
    return `<div class="plan ${featured ? 'feat' : ''}">
      <div class="plan-top">
        <span class="plan-name ${featured ? 'gold' : ''}">${esc(L(m.name))}</span>
        ${featured ? `<span class="plan-flag">${isRTL() ? 'پیشنهاد ما' : 'MOST POPULAR'}</span>` : ''}
      </div>
      <div class="plan-price">
        <span class="plan-amount">${amount}</span>
        ${unit}
        ${m.price ? `<span class="plan-cycle">${isRTL() ? 'سالانه' : 'per year'}</span>` : ''}
      </div>
      <ul>${m.perks[isRTL() && m.perks.fa ? 'fa' : 'en'].map(x => `<li>${I.check}<span>${esc(x)}</span></li>`).join('')}</ul>
      <button class="btn ${featured ? 'btn-gold' : 'btn-ghost'} btn-block plan-cta" data-join-plan="${m.id}">${t('members_join')}</button>
    </div>`;
  }

  /* ============================================================ views: works */
  function viewWorks() {
    return `<section class="section" style="padding-top:36px">
      <div class="wrap-wide">
        <div class="between works-head">
          <div>
            <div class="eyebrow" style="margin-bottom:8px">${isRTL() ? 'کاتالوگ' : 'CATALOGUE'}</div>
            <h1 class="h2 works-title">${t('nav_works')}</h1>
            <p class="lead works-lede">${isRTL() ? 'هر اثر با ابردادهٔ کامل، گواهی اصالت و پیشینهٔ نمایش.' : 'Every work with full metadata, certificate of authenticity and exhibition history.'}</p>
          </div>
          <div class="row works-meta"><span class="chip">${localNum(DATA.works.length)} ${isRTL() ? 'اثر' : 'works'}</span>
            <span class="chip gold">${isRTL() ? 'ارسال جهانی' : 'Worldwide shipping'}</span></div>
        </div>
        <div class="filters">
          <input class="input search" placeholder="${t('search_ph')}" data-filter-search value="${esc(state.works.q)}" aria-label="${t('search')}">
          <select class="select" data-filter-sort aria-label="${t('sort')}">
            ${[['curated', 'sort_curated'], ['new', 'sort_new'], ['price_asc', 'sort_price_asc'], ['price_desc', 'sort_price_desc'], ['popular', 'sort_popular']].map(([v, k]) => `<option value="${v.replace('_', '-')}" ${state.works.sort === v.replace('_', '-') ? 'selected' : ''}>${t(k)}</option>`).join('')}
          </select>
          <select class="select" data-filter-status aria-label="${t('filter_status')}">
            ${[['all', 'filter_all'], ['available', 'available'], ['reserved', 'reserved'], ['sold', 'sold']].map(([v, k]) => `<option value="${v}" ${state.works.status === v ? 'selected' : ''}>${t(k)}</option>`).join('')}
          </select>
          <div class="seg" role="group" aria-label="${t('currency')}">
            ${[['IRR', isRTL() ? 'تومان' : 'toman'], ['USD', 'USD'], ['EUR', 'EUR'], ['AED', 'AED']].map(([c, lb]) => `<button data-cur-set="${c}" aria-pressed="${S.currency === c}">${lb}</button>`).join('')}
          </div>
          <button class="btn btn-ghost btn-sm" data-clear-filters>${isRTL() ? 'پاک‌کردن' : 'Clear'}</button>
        </div>
        <div class="chips-scroll" style="margin-top:14px" role="group">
          ${(() => {
            /* only offer categories that exist in the catalogue (data-driven, never an empty filter) */
            const present = new Set((DATA.works || []).map(w => w.category));
            const all = [['all', 'filter_all'], ['painting', 'cat_painting'], ['photography', 'cat_photography'], ['sculpture', 'cat_sculpture'], ['edition', 'cat_edition'], ['miniature', 'cat_miniature'], ['craft', 'cat_craft']];
            return all.filter(([v]) => v === 'all' || present.has(v)).map(([v, k]) => `<button class="chip" data-cat="${v}" aria-pressed="${state.works.category === v}">${t(k)}</button>`).join('');
          })()}
        </div>
        <div id="works-list" style="margin-top:26px"></div>
      </div>
    </section>`;
  }

  async function mountWorks() {
    const box = qs('#works-list');
    if (!box) return;
    box.innerHTML = `<div class="works-grid">${Array.from({ length: 8 }).map(() => `<div class="sk" style="aspect-ratio:4/5.6"></div>`).join('')}</div>`;
    const p = new URLSearchParams({ category: state.works.category, status: state.works.status, sort: state.works.sort, q: state.works.q, per: 24, page: state.works.page });
    const r = await api('/api/works?' + p.toString());
    state.facets = r.facets;
    box.innerHTML = `${r.items.length ? `<div class="works-grid">${r.items.map(x => artCard(x)).join('')}</div>`
      : `<div class="emptystate">${t('no_result')}<div style="margin-top:12px"><button class="btn btn-ghost btn-sm" data-clear-filters>${t('filter_all')}</button></div></div>`}
      <div class="between" style="margin-top:26px;flex-wrap:wrap;gap:12px">
        <span class="tiny muted">${localNum(r.total)} ${t('results')} · ${isRTL() ? 'صفحهٔ' : 'page'} ${r.page}</span>
        <div class="row" style="gap:8px">
          <button class="btn btn-ghost btn-sm" data-page="${r.page - 1}" ${r.page <= 1 ? 'disabled style="opacity:.4"' : ''}>${isRTL() ? 'قبلی' : 'Prev'}</button>
          <button class="btn btn-ghost btn-sm" data-page="${r.page + 1}" ${r.page * r.per >= r.total ? 'disabled style="opacity:.4"' : ''}>${isRTL() ? 'بعدی' : 'Next'}</button>
        </div>
      </div>`;
  }

  /* ============================================================ work detail */
  function viewWork(id) {
    const w = DATA.worksAll && DATA.worksAll.find(x => x.id === id) || DATA.works.find(x => x.id === id);
    return `<section class="section" style="padding-top:26px"><div class="wrap-wide" id="work-detail" data-wid="${esc(id)}">
      <div class="crumb" style="color:var(--muted);margin-bottom:18px">
        <a href="#/">${isRTL() ? 'خانه' : 'Home'}</a> / <a href="#/works">${t('nav_works')}</a> / <span>${esc(id)}</span>
      </div><div class="sk" style="height:60vh"></div></div></section>`;
  }

  async function mountWork() {
    const host = qs('#work-detail'); if (!host) return;
    const wid = host.dataset.wid;
    let w;
    try { w = await api('/api/works/' + wid); } catch (e) { host.innerHTML = `<div class="emptystate">${t('no_result')}</div>`; return; }
    document.title = `${L(w.title)} — ${L(w.artistName)} | ARTORA`;
    const artist = w.artist || {};
    host.innerHTML = `
      <div class="work-hero">
        <div class="work-stage">
          <div class="work-img" data-zoom>
            <img src="${webp(w.img)}" alt="${esc(L(w.title))} — ${esc(L(w.artistName))}, ${w.year}" fetchpriority="high">
            <span class="zoom-hint">${I.zoom} ${isRTL() ? 'برای زوم کلیک کنید' : 'Click to zoom'}</span>
          </div>
          <div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap">
            <button class="btn btn-ghost btn-sm" data-zoom>${I.zoom} ${isRTL() ? 'زوم جزئیات' : 'Deep zoom'}</button>
            <a class="btn btn-ghost btn-sm" href="#/artists/${w.artistId}">${isRTL() ? 'آثار هنرمند' : 'Artist’s works'}</a>
            <button class="btn btn-ghost btn-sm" data-share>${isRTL() ? 'اشتراک‌گذاری' : 'Share'}</button>
            <button class="btn btn-ghost btn-sm" data-print>${isRTL() ? 'چاپ برگهٔ اثر' : 'Print label'}</button>
          </div>
        </div>
        <div class="work-panel">
          <div>
            <div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:12px">
              <span class="chip gold">${catLabel(w.category)}</span>${statusChip(w.status)}${w.edition ? `<span class="chip">${esc(w.edition)}</span>` : ''}
            </div>
            <h1 class="h2" style="margin-bottom:8px">${esc(L(w.title))}</h1>
            <div class="muted" style="font-size:14px">${esc(L(w.artistName))} ${artist.verified ? verified() : ''} · ${w.year} · ${esc(w.origin)}</div>
          </div>
          <div class="between" style="align-items:flex-end;flex-wrap:wrap;gap:12px">
            <div>
              <div class="eyebrow">${isRTL() ? 'قیمت' : 'PRICE'}</div>
              <div class="price-big" style="margin-top:6px">${w.status === 'sold' ? `<span class="muted" style="font-size:18px">${t('sold')}</span>` : priceOf(w)}</div>
              ${w.status !== 'sold' ? `<div class="toman-note" style="margin-top:8px">${fxNote(w)}</div>` : ''}
              <div class="tiny muted" style="margin-top:8px">${isRTL() ? 'شامل بیمهٔ حمل و گواهی اصالت' : 'Includes transit insurance & certificate'}</div>
            </div>
            <div class="stack" style="gap:8px;min-width:200px">
              ${w.status === 'available' ? `<button class="btn btn-primary btn-block" data-add-work="${w.id}" data-name="${esc(L(w.title))}" data-price="${w.price}" data-cur="${w.currency}" data-img="${w.img}">${I.cart} ${t('add_cart')}</button>` : ''}
              <button class="btn btn-ghost btn-block" data-inquire="${w.id}">${t('inquire')}</button>
              <button class="btn btn-ghost btn-block" data-viewroom="${w.id}">${t('view_room')}</button>
            </div>
          </div>
          <div class="trust">
            <div>${I.shield}<span>${t('provenance')}</span></div>
            <div>${I.truck}<span>${t('shipping')}</span></div>
            <div>${I.cert}<span>${t('payment')}</span></div>
          </div>
          ${w.certificate ? `<div class="cert">${I.cert}<div><div class="tiny muted">${t('spec_cert')}</div><code>${esc(w.certificate)}</code></div></div>` : ''}
          <dl class="spec">
            <dt>${t('spec_artist')}</dt><dd>${esc(L(w.artistName))}</dd>
            <dt>${t('spec_year')}</dt><dd class="num">${w.year}</dd>
            <dt>${t('spec_medium')}</dt><dd>${esc(w.medium)}</dd>
            <dt>${t('spec_dims')}</dt><dd class="ltr">${esc(w.dimensions)}</dd>
            <dt>${t('spec_origin')}</dt><dd>${esc(w.origin)}</dd>
            ${w.edition ? `<dt>${t('spec_edition')}</dt><dd class="ltr">${esc(w.edition)}</dd>` : ''}
            <dt>${t('spec_museum')}</dt><dd>${esc(w.museum)}</dd>
            <dt>${isRTL() ? 'بازدید' : 'Views'}</dt><dd class="num">${localNum(w.views)}</dd>
          </dl>
          ${artist.bio ? `<div style="border-top:1px solid var(--line);padding-top:18px">
            <div class="row" style="gap:12px;margin-bottom:10px">${artist.photo ? `<img src="${artist.photo}" alt="" style="width:46px;height:46px;border-radius:50%;object-fit:cover">` : ''}
              <div><b style="font-size:14px;font-weight:500">${esc(L(artist.name))}</b><div class="tiny muted">${esc(artist.origin)} · ${esc((artist.disciplines || []).join(' · '))}</div></div></div>
            <p style="font-size:13.5px;color:var(--ink-2);line-height:1.85">${esc(L(artist.bio))}</p>
            <p style="font-size:13px;font-style:italic;color:var(--muted);margin-top:8px">«${esc(L(artist.statement || ''))}»</p>
            <a class="arrow-link" style="margin-top:12px" href="#/artists/${artist.id}">${isRTL() ? 'پروفایل کامل هنرمند' : 'Full artist profile'} ${I.arrow}</a>
          </div>` : ''}
          <div class="acc">
            ${[[t('provenance'), isRTL() ? 'این اثر از مجموعهٔ ' + w.museum + ' مستندسازی شده و گواهی اصالت دیجیتال با کد رهگیری دارد.' : 'Documented from ' + w.museum + '; carries a digital certificate of authenticity with a tracking code.'],
               [t('care'), isRTL() ? 'دمای ۱۸–۲۲ درجه، رطوبت ۴۵–۵۵٪، نور زیر ۲۰۰ لوکس و پرهیز از نور مستقیم UV.' : 'Keep 18–22 °C, 45–55% RH, under 200 lux, away from direct UV.'],
               [t('shipping'), isRTL() ? 'بسته‌بندی آرشیوی، بیمهٔ تمام‌ارزش و تحویل با پیک تخصصی هنر.' : 'Archival crating, full-value insurance and specialist art courier.']].map(([q, a], i) => `
              <div class="acc-item" ${i === 0 ? 'open' : ''}><button class="acc-btn">${q}<span class="ic">${I.plus}</span></button><div class="acc-body">${a}</div></div>`).join('')}
          </div>
        </div>
      </div>
      <div style="margin-top:60px">
        ${sectionHead(t('related'), '', `<a class="arrow-link" href="#/works">${t('view_all')} ${I.arrow}</a>`)}
        <div class="works-grid">${(w.related || []).slice(0, 8).map(x => artCard(x)).join('')}</div>
      </div>`;
  }

  /* ============================================================ artists */
  function viewArtists() {
    return `<section class="section" style="padding-top:34px"><div class="wrap-wide">
      ${sectionHead(t('artists_t'), t('artists_s'), `<a class="btn btn-primary" href="#/works">${t('cta_explore')} ${I.arrow}</a>`, isRTL() ? 'فضای ۰۱' : 'SPACE 01')}
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(230px,1fr))">${DATA.artists.map(a => artistCard(a)).join('')}</div>
      <div style="margin-top:52px" class="split">
        <div class="figure-stack" style="aspect-ratio:4/3"><img src="img/site/studio.webp" alt="Studio" loading="lazy">
          <div class="float-card"><div class="between"><div><div class="tiny muted">${isRTL() ? 'استودیو آنالیتیکس' : 'Studio analytics'}</div><div style="font-size:13px;font-weight:500">${localNum(12480)} ${isRTL() ? 'بازدید این ماه' : 'views this month'}</div></div><span class="chip gold">+18%</span></div></div>
        </div>
        <div>
          <h3 class="h2" style="font-size:clamp(22px,2.6vw,32px)">${isRTL() ? 'ابزار حرفه‌ای هنرمند' : 'A professional artist toolkit'}</h3>
          <p class="lead" style="margin-top:12px">${isRTL() ? 'از آپلود اثر تا قرارداد و تسویهٔ چندارزی — همه در یک جریان.' : 'From upload to contract and multi-currency payout — one flow.'}</p>
          <ul class="feature-list">${DATA.pillars[0].features.map(f => `<li>${I.check}<span>${esc(L(f))}</span></li>`).join('')}</ul>
          <div class="row" style="gap:10px;margin-top:24px;flex-wrap:wrap">
            <button class="btn btn-primary" data-apply-artist>${isRTL() ? 'ارسال پورتفولیو' : 'Submit portfolio'}</button>
            <a class="btn btn-ghost" href="#/experts">${isRTL() ? 'مشاورهٔ کارشناس' : 'Expert advice'}</a>
          </div>
        </div>
      </div>
    </div></section>`;
  }

  function viewArtist(id) {
    const a = DATA.artists.find(x => x.id === id);
    if (!a) return `<section class="section"><div class="wrap-wide"><div class="emptystate">${t('no_result')}</div></div></section>`;
    const works = (DATA.worksAll || DATA.works).filter(w => w.artistId === id);
    return `<section class="section" style="padding-top:30px"><div class="wrap-wide">
      <div class="split" style="align-items:end">
        <div>
          <div class="crumb" style="color:var(--muted);margin-bottom:16px"><a href="#/artists">${t('nav_artists')}</a> / <span>${esc(L(a.name))}</span></div>
          <h1 class="display" style="font-size:clamp(30px,4.6vw,58px)">${esc(L(a.name))} ${a.verified ? verified() : ''}</h1>
          <p class="lead" style="margin-top:16px">${esc(L(a.bio))}</p>
          <div class="row" style="gap:10px;margin-top:20px;flex-wrap:wrap">
            <span class="chip">${esc(a.origin)}</span><span class="chip">${esc((a.disciplines || []).join(' · '))}</span>
            <span class="chip gold">${localNum(a.followers)} ${isRTL() ? 'دنبال‌کننده' : 'followers'}</span>
            <span class="chip">${isRTL() ? 'عضویت از' : 'Member since'} ${a.memberSince}</span>
          </div>
          <p style="margin-top:18px;font-size:15px;font-style:italic;color:var(--muted)">«${esc(L(a.statement || ''))}»</p>
        </div>
        <div style="border-radius:var(--r-l);overflow:hidden;aspect-ratio:1;background:var(--paper-3);max-width:340px;width:100%;justify-self:end">
          ${a.photo ? `<img src="${a.photo}" alt="${esc(L(a.name))}" style="width:100%;height:100%;object-fit:cover">` : `<div class="mono-tile"><span>${esc(initials(L(a.name)))}</span><i>${esc(a.origin)}</i></div>`}
        </div>
      </div>
      <div style="margin-top:44px">
        ${sectionHead(isRTL() ? 'آثار موجود' : 'Available works', '', `<span class="chip">${works.length} ${isRTL() ? 'اثر' : 'works'}</span>`)}
        <div class="works-grid">${works.map(w => artCard(w)).join('')}</div>
      </div>
      <div style="margin-top:48px" class="grid" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr))">
        <div class="plan"><div class="eyebrow">${isRTL() ? 'نمایشگاه‌ها' : 'EXHIBITIONS'}</div>
          <div class="tl" style="margin-top:10px">
            <div class="tl-item"><b>${isRTL() ? 'پس از دیوار' : 'After the Wall'}</b><span>ARTORA · 2026</span></div>
            <div class="tl-item"><b>${isRTL() ? 'گروهی: خاک و آینه' : 'Group: Soil & Mirror'}</b><span>Dubai · 2025</span></div>
            <div class="tl-item"><b>${isRTL() ? 'دوسالانهٔ تهران' : 'Tehran Biennial'}</b><span>Tehran · 2024</span></div>
          </div></div>
        <div class="plan"><div class="eyebrow">${isRTL() ? 'مجموعه‌ها' : 'COLLECTIONS'}</div>
          <div class="stack" style="margin-top:10px;font-size:13.5px">
            <span>Tehran Museum of Contemporary Art</span><span>Private collection, Dubai</span><span>Private collection, London</span></div></div>
        <div class="plan"><div class="eyebrow">${isRTL() ? 'همکاری' : 'WORK WITH ' + L(a.name)[0]}</div>
          <p class="tiny muted" style="margin-top:8px">${isRTL() ? 'سفارش اثر، امانت موزه‌ای یا خرید خصوصی.' : 'Commissions, museum loans or private acquisition.'}</p>
          <button class="btn btn-primary btn-block" style="margin-top:auto" data-inquire="${works[0] ? works[0].id : ''}">${t('inquire')}</button></div>
      </div>
    </div></section>`;
  }

  /* ============================================================ collections */
  function viewCollections() {
    const c = DATA.collections;
    return `<section class="page-hero"><img src="img/site/museum.webp" alt="">
      <div class="page-hero-in">
        <div class="crumb"><a href="#/">${isRTL() ? 'خانه' : 'Home'}</a> / ${t('nav_collections')}</div>
        <h1>${t('collections_t')}</h1><p>${t('collections_s')}</p>
        <div class="row" style="gap:8px;margin-top:18px;flex-wrap:wrap"><span class="chip" style="background:rgba(255,255,255,.14);border-color:rgba(255,255,255,.28);color:#fff">${localNum(37)} ${isRTL() ? 'نهاد' : 'institutions'}</span>
          <span class="chip" style="background:rgba(255,255,255,.14);border-color:rgba(255,255,255,.28);color:#fff">${localNum(52)} ${isRTL() ? 'کشور' : 'countries'}</span></div>
      </div></section>
      <section class="section"><div class="wrap-wide">
        ${sectionHead(isRTL() ? 'نهادهای همکار' : 'Partner institutions', isRTL() ? 'دسترسی به پروندهٔ نهادی، درخواست امانت و کاتالوگ مشترک.' : 'Institutional dossiers, loan requests and joint catalogues.', `<button class="btn btn-primary" data-loan>${t('loan_req')} ${I.arrow}</button>`)}
        <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(280px,1fr))">
          ${c.map(m => `<div class="plan" style="padding:0;overflow:hidden">
            <div style="aspect-ratio:16/8;overflow:hidden"><img src="${m.img}" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover"></div>
            <div style="padding:18px;display:flex;flex-direction:column;gap:10px;flex:1">
              <div class="between"><span class="chip">${esc(m.country)} · ${esc(m.city)}</span><span class="tiny muted">${isRTL() ? 'تأسیس' : 'since'} ${m.since}</span></div>
              <div style="font-size:15.5px;font-weight:500;line-height:1.5">${esc(L(m.name))}</div>
              <div class="tiny muted">${localNum(m.works)} ${isRTL() ? 'اثر در مجموعه' : 'objects in collection'}</div>
              <p style="font-size:12.8px;color:var(--ink-2);line-height:1.7">${esc(L(m.focus))}</p>
              <div class="between" style="margin-top:auto;gap:8px">
                <span class="tiny">${isRTL() ? 'پنجرهٔ امانت:' : 'Loan window:'} <b>${m.loanWindow}</b></span>
                <button class="btn btn-ghost btn-sm" data-loan="${m.id}">${t('loan_req')}</button>
              </div>
            </div></div>`).join('')}
        </div>

        <div style="margin-top:56px">
          ${sectionHead(t('exhibitions'), isRTL() ? 'اتاق‌های دیدار و نمایشگاه‌های دیجیتال.' : 'Viewing rooms and digital exhibitions.', `<a class="arrow-link" href="#/works">${t('view_all')} ${I.arrow}</a>`)}
          <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">
            ${DATA.exhibitions.map(x => `<div class="plan" style="padding:0;overflow:hidden">
              <div style="aspect-ratio:16/9;overflow:hidden;position:relative"><img src="${x.img}" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover">
                <span class="chip" style="position:absolute;top:10px;inset-inline-start:10px;background:rgba(255,255,255,.92);border:0">${t(x.status === 'open' ? 'open_now' : x.status === 'upcoming' ? 'upcoming' : 'closed')}</span></div>
              <div style="padding:16px;display:flex;flex-direction:column;gap:8px;flex:1">
                <div style="font-size:16px;font-weight:500">${esc(L(x.title))}</div>
                <div class="tiny muted">${esc(x.dates)} · ${esc(x.room)}</div>
                <p style="font-size:13px;line-height:1.7">${esc(L(x.blurb))}</p>
                <div class="row" style="gap:6px;margin-top:auto;flex-wrap:wrap">
                  ${x.works.slice(0, 4).map(wid => { const w = (DATA.worksAll || DATA.works).find(y => y.id === wid); return w ? `<a href="#/works/${w.id}" style="width:40px;height:40px;border-radius:6px;overflow:hidden"><img src="${w.thumb}" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover"></a>` : ''; }).join('')}
                  <button class="btn btn-ghost btn-sm" style="margin-inline-start:auto" data-viewroom="${x.id}" data-title="${esc(L(x.title))}">${t('view_room')}</button>
                </div>
              </div></div>`).join('')}
          </div>
        </div>

        <div style="margin-top:56px">
          ${sectionHead(isRTL() ? 'تیم کیوریتوری' : 'Curatorial team', '', '')}
          <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr))">
            ${DATA.curators.map(cu => `<div class="plan"><div class="row" style="gap:10px"><span style="width:40px;height:40px;border-radius:50%;background:var(--paper-3);display:grid;place-items:center;font-family:Fraunces,serif">${esc(L(cu.name).replace('Dr. ', '')[0])}</span>
              <div><b style="font-size:13.5px;font-weight:500">${esc(L(cu.name))}</b><div class="tiny muted">${esc(L(cu.title))}</div></div></div>
              <div class="tiny muted">${isRTL() ? 'مستقر در' : 'Based in'} ${esc(cu.based)}</div>
              <button class="btn btn-ghost btn-sm" data-loan="${cu.id}">${t('inquire')}</button></div>`).join('')}
          </div>
        </div>
      </div></section>`;
  }

  /* ============================================================ experts */
  function viewExperts() {
    return `<section class="page-hero" style="min-height:clamp(280px,34vw,400px)"><img src="img/site/experts.webp" alt="">
      <div class="page-hero-in"><div class="crumb"><a href="#/">${isRTL() ? 'خانه' : 'Home'}</a> / ${t('nav_experts')}</div>
      <h1>${t('experts_t')}</h1><p>${t('experts_s')}</p></div></section>
      <section class="section"><div class="wrap-wide">
        <div class="filters" style="position:static">
          <span class="chip solid">${isRTL() ? 'فیلتر تخصص' : 'Filter field'}</span>
          ${[...new Set(DATA.experts.map(e => L(e.field)))].map(f => `<button class="chip" data-expert-filter="${esc(f)}" aria-pressed="false">${esc(f)}</button>`).join('')}
          <span style="margin-inline-start:auto" class="tiny muted">${DATA.experts.length} ${isRTL() ? 'کارشناس' : 'specialists'}</span>
        </div>
        <div class="grid" id="experts-grid" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr));margin-top:22px">
          ${DATA.experts.map(e => `<div class="plan" data-field="${esc(L(e.field))}" style="gap:14px">
            <div class="between"><span class="chip gold">${esc(L(e.field))}</span><span class="row" style="gap:4px;color:var(--gold);font-size:12px">${I.star}${e.rating}</span></div>
            <div><div style="font-size:17px;font-weight:500">${esc(L(e.name))}</div>
              <div class="tiny muted">${isRTL() ? 'تأییدشده ·' : 'Vetted ·'} ${e.years} ${t('years')} · ${e.reviews} ${t('reviews')}</div></div>
            <div class="row" style="gap:5px">${(e.langs || []).map(l => `<span class="chip" style="font-size:10.5px;padding:3px 8px">${l.toUpperCase()}</span>`).join('')}</div>
            <div class="between" style="margin-top:auto"><span class="tiny muted">${t('fee')} <b class="num" style="color:var(--ink)">${displayPrice(e.fee, 'USD')}</b></span>
              <button class="btn btn-primary btn-sm" data-book="${e.id}">${t('book')}</button></div>
          </div>`).join('')}
        </div>
        <div class="grid" style="grid-template-columns:1fr 1fr;margin-top:56px;gap:26px">
          <div class="plan" style="gap:16px">
            <h3 class="h3">${isRTL() ? 'فرایند کار' : 'How it works'}</h3>
            <div class="tl">
              <div class="tl-item"><b>${isRTL() ? '۱. ارسال درخواست' : '1. Request'}</b><span>${isRTL() ? 'فرم کوتاه + تصاویر اثر' : 'Short form + images'}</span></div>
              <div class="tl-item"><b>${isRTL() ? '۲. تعیین کارشناس و زمان' : '2. Matching & slot'}</b><span>${isRTL() ? 'تا ۲۴ ساعت کاری' : 'within 1 business day'}</span></div>
              <div class="tl-item"><b>${isRTL() ? '۳. بررسی و جلسه' : '3. Review & session'}</b><span>${isRTL() ? 'ویدیویی یا حضوری' : 'video or in-person'}</span></div>
              <div class="tl-item"><b>${isRTL() ? '۴. گزارش قابل استناد' : '4. Citable report'}</b><span>${isRTL() ? 'با کد رهگیری و امضای دیجیتال' : 'tracking code & digital signature'}</span></div>
            </div>
          </div>
          <div class="figure-stack" style="aspect-ratio:auto;min-height:320px"><img src="img/site/conservation.webp" alt="" loading="lazy">
            <div class="float-card"><div class="tiny muted">${isRTL() ? 'نمونهٔ گزارش' : 'Sample report'}</div>
              <div style="font-size:13px;font-weight:500">${isRTL() ? 'اصالت: تأییدشده · وضعیت: A' : 'Authenticity: confirmed · Condition: A'}</div>
              <code style="font-size:11px" class="ltr">ARTORA-RPT-88421</code></div></div>
        </div>
      </div></section>`;
  }

  /* ============================================================ market */
  function viewMarket() {
    const w = DATA.works;
    return `<section class="page-hero" style="min-height:clamp(280px,34vw,400px)"><img src="img/site/conservation.webp" alt="">
      <div class="page-hero-in"><div class="crumb"><a href="#/">${isRTL() ? 'خانه' : 'Home'}</a> / ${t('nav_market')}</div>
      <h1>${t('market_t')}</h1><p>${t('market_s')}</p></div></section>
      <section class="section"><div class="wrap-wide">
        <div class="grid" style="grid-template-columns:1.3fr .7fr">
          <div class="plan" style="gap:16px">
            <div class="between"><h3 class="h3">${isRTL() ? 'سبد ارزش‌گذاری' : 'Collection valuation'}</h3><span class="chip gold">${isRTL() ? 'آنلاین' : 'live'}</span></div>
            <p class="lead" style="font-size:14px">${isRTL() ? 'ارزش تقریبی مجموعه را با شاخص بازار آرتورا برآورد کنید.' : 'Estimate your collection with the ARTORA market index.'}</p>
            <div class="grid" style="grid-template-columns:1fr 1fr;gap:12px">
              <div class="field"><label>${isRTL() ? 'تعداد اثر' : 'Works'}</label><input class="input" type="number" min="1" max="500" value="6" id="val-count"></div>
              <div class="field"><label>${isRTL() ? 'میانگین ارزش هر اثر (دلار)' : 'Avg. value (USD)'}</label><input class="input" type="number" min="100" step="100" value="8000" id="val-avg"></div>
              <div class="field"><label>${isRTL() ? 'افق نگهداری' : 'Horizon'}</label>
                <select class="select" id="val-years"><option value="1">1 ${isRTL() ? 'سال' : 'yr'}</option><option value="3" selected>3 ${isRTL() ? 'سال' : 'yr'}</option><option value="5">5 ${isRTL() ? 'سال' : 'yr'}</option><option value="10">10 ${isRTL() ? 'سال' : 'yr'}</option></select></div>
              <div class="field"><label>${isRTL() ? 'بیمه' : 'Insurance'}</label><select class="select" id="val-ins"><option value="1">${isRTL() ? 'دارد' : 'Yes'}</option><option value="0">${isRTL() ? 'ندارد' : 'No'}</option></select></div>
            </div>
            <div style="border-top:1px solid var(--line);padding-top:16px">
              <div class="tiny muted" style="margin-bottom:8px">${isRTL() ? 'برآورد به تومان (نرخ مرجع)' : 'Estimate in toman (reference rate)'}</div>
              <div class="between"><span class="tiny muted">${isRTL() ? 'ارزش فعلی' : 'Current value'}</span><b class="num" id="val-now">—</b></div>
              <div class="between" style="margin-top:8px"><span class="tiny muted">${isRTL() ? 'برآورد آینده (سالانه ۶.۵٪)' : 'Projected (6.5% p.a.)'}</span><b class="num" id="val-future" style="color:var(--ok)">—</b></div>
              <div class="between" style="margin-top:8px"><span class="tiny muted">${isRTL() ? 'هزینهٔ بیمهٔ سالانه' : 'Annual insurance'}</span><b class="num" id="val-inscost">—</b></div>
            </div>
            <button class="btn btn-primary" data-valuation-full>${isRTL() ? 'درخواست ارزیابی رسمی' : 'Request formal appraisal'}</button>
          </div>
          <div class="stack" style="gap:14px">
            <div class="plan"><div class="eyebrow">${isRTL() ? 'خدمات' : 'SERVICES'}</div>
              <ul style="list-style:none;padding:0;margin:8px 0 0;display:grid;gap:10px;font-size:13.5px">
                ${['provenance', 'care', 'shipping', 'payment'].map(k => `<li class="row" style="gap:8px">${I.check}<span>${t(k)}</span></li>`).join('')}
                <li class="row" style="gap:8px">${I.check}<span>${isRTL() ? 'انبار اقلیم‌کنترل (ژنو/دبی)' : 'Climate-controlled storage (Geneva/Dubai)'}</span></li>
                <li class="row" style="gap:8px">${I.check}<span>${isRTL() ? 'بازار ثانویه با کارمزد ۸٪ شفاف' : 'Secondary market, transparent 8% fee'}</span></li>
              </ul></div>
            <div class="plan feat"><div class="eyebrow" style="color:rgba(245,240,230,.6)">${isRTL() ? 'نرخ‌های لحظه‌ای' : 'LIVE RATES'}</div>
              <div class="stack" style="gap:8px;margin-top:8px;font-size:13px">
                ${[['USD/EUR', '0.92'], ['USD/AED', '3.67'], ['ARTORA INDEX', '+4.2%'], ['AVG. HOLDING', '6.8 yr']].map(([k, v]) => `<div class="between"><span style="opacity:.72">${k}</span><b class="num">${v}</b></div>`).join('')}
              </div></div>
          </div>
        </div>

        <div style="margin-top:56px">
          ${sectionHead(isRTL() ? 'حراج و فروش خصوصی' : 'Auction & private sale', isRTL() ? 'آثار منتخب با پیشنهاد قیمت شفاف.' : 'Selected works with transparent bids.', `<a class="arrow-link" href="#/works">${t('view_all')} ${I.arrow}</a>`)}
          <div class="table-wrap" style="overflow:auto;border:1px solid var(--line);border-radius:var(--r-l)">
            <table class="table">
              <thead><tr><th>${t('nav_works')}</th><th>${t('spec_artist')}</th><th>${isRTL() ? 'پیشنهاد پایه' : 'Opening bid'}</th><th>${isRTL() ? 'پایان' : 'Ends'}</th><th></th></tr></thead>
              <tbody>${w.slice(0, 7).map((x, i) => `<tr>
                <td><div class="row" style="gap:10px"><img src="${x.thumb}" alt="" style="width:40px;height:48px;object-fit:cover;border-radius:6px"><span style="font-size:13px">${esc(L(x.title)).slice(0, 46)}</span></div></td>
                <td style="font-size:12.5px">${esc(L(x.artistName))}</td>
                <td class="num">${priceOf(x)}</td>
                <td class="tiny muted">${isRTL() ? (3 + i) + ' روز مانده' : (3 + i) + 'd left'}</td>
                <td><button class="btn btn-ghost btn-sm" data-bid="${x.id}">${isRTL() ? 'ثبت پیشنهاد' : 'Bid'}</button></td></tr>`).join('')}
              </tbody></table>
          </div>
        </div>
      </div></section>`;
  }

  function mountMarket() {
    const c = qs('#val-count'), a = qs('#val-avg'), y = qs('#val-years'), ins = qs('#val-ins');
    if (!c) return;
    const calc = () => {
      const total = (+c.value || 0) * (+a.value || 0);
      const years = +y.value || 1;
      const fut = total * Math.pow(1.065, years);
      qs('#val-now').textContent = displayPrice(total, 'USD');
      qs('#val-future').textContent = displayPrice(fut, 'USD');
      qs('#val-inscost').textContent = (+ins.value) ? displayPrice(total * 0.004, 'USD') : '—';
    };
    [c, a, y, ins].forEach(x => x.addEventListener('input', calc));
    calc();
  }

  /* ============================================================ shops */
  function viewShops() {
    const cats = [...new Set(DATA.products.map(p => p.cat))];
    return `<section class="page-hero" style="min-height:clamp(260px,30vw,360px)"><img src="img/site/print.webp" alt="">
      <div class="page-hero-in"><div class="crumb"><a href="#/">${isRTL() ? 'خانه' : 'Home'}</a> / ${t('nav_shops')}</div>
      <h1>${t('shop_t')}</h1><p>${t('shop_s')}</p></div></section>
      <section class="section"><div class="wrap-wide">
        <div class="chips-scroll" style="margin-bottom:22px">
          <button class="chip" data-product-cat="all" aria-pressed="true">${t('filter_all')}</button>
          ${cats.map(c => `<button class="chip" data-product-cat="${c}" aria-pressed="false">${esc(c)}</button>`).join('')}
        </div>
        <div class="grid" id="shop-grid" style="grid-template-columns:repeat(auto-fit,minmax(230px,1fr))">
          ${DATA.products.map(p => `<div class="plan" data-pcat="${p.cat}" style="padding:0;overflow:hidden">
            <div style="aspect-ratio:4/3;overflow:hidden"><img src="${p.img}" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover"></div>
            <div style="padding:14px;display:flex;flex-direction:column;gap:8px;flex:1">
              <div class="between"><span class="tiny muted">${esc(p.brand)}</span><span class="row" style="gap:3px;color:var(--gold);font-size:11px">${I.star}${p.rating}</span></div>
              <div style="font-size:13.8px;font-weight:500;line-height:1.5">${esc(L(p.title))}</div>
              <div class="tiny" style="color:var(--ok)">${isRTL() ? 'موجود در انبار' : 'In stock'} · ${p.stock}</div>
              <div class="between" style="margin-top:auto"><b class="num">${displayPrice(p.price, p.currency)}</b>
                <button class="btn btn-ghost btn-sm" data-add-product="${p.id}" data-name="${esc(L(p.title))}" data-price="${p.price}" data-cur="${p.currency}" data-img="${p.img}">${t('add_cart')}</button></div>
            </div></div>`).join('')}
        </div>
        <div style="margin-top:56px">
          ${sectionHead(t('prints_t'), isRTL() ? 'ادیشن‌های محدود با گواهی شماره‌دار.' : 'Limited editions with numbered certificates.', `<a class="btn btn-ghost btn-sm" href="#/studio">${t('studio_t')} ${I.arrow}</a>`)}
          <div class="works-grid wide">${DATA.prints.map(pr => `<article class="art-card">
            <div class="frame"><img src="${thumbSrc(pr.img)}" alt="${esc(L(pr.title))}" loading="lazy">
              <div class="tags"><span class="pill-status">${esc(pr.badge)}</span></div></div>
            <div class="body"><span class="t">${esc(L(pr.title))}</span><span class="a">${esc(pr.size)} · ${esc(pr.paper)}</span>
              <div class="p"><b>${displayPrice(pr.price, pr.currency)}</b>
                <button class="btn btn-ghost btn-sm" data-add-product="${pr.id}" data-name="${esc(L(pr.title))}" data-price="${pr.price}" data-cur="${pr.currency}" data-img="${pr.img}">${t('buy')}</button></div></div>
          </article>`).join('')}</div>
        </div>
      </div></section>`;
  }

  /* ============================================================ studio */
  function viewStudio() {
    return `<section class="page-hero"><img src="img/site/print.webp" alt="">
      <div class="page-hero-in"><div class="crumb"><a href="#/">${isRTL() ? 'خانه' : 'Home'}</a> / ${t('nav_studio')}</div>
      <h1>${t('studio_t')}</h1><p>${t('studio_s')}</p></div></section>
      <section class="section"><div class="wrap-wide">
        <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(250px,1fr))">
          ${[['giclée', isRTL() ? 'چاپ جیکله ۱۲ رنگ با پروف رنگ اختصاصی' : '12-colour giclée with bespoke ICC profile'],
             ['edition', isRTL() ? 'شماره‌گذاری، امضا و گواهی هولوگرام' : 'Numbering, signature & holographic certificate'],
             ['catalogue', isRTL() ? 'طراحی کاتالوگ و کتاب هنرمند' : 'Catalogue & artist-book design'],
             ['4k', isRTL() ? 'عکاسی اثر ۴K و ویدیوی هنری' : '4K artwork photography & art video']].map(([k, v], i) => `
            <div class="plan"><div class="row" style="justify-content:space-between"><span class="eyebrow">0${i + 1}</span>${I.check}</div>
              <div style="font-size:15px;font-weight:500;line-height:1.6">${v}</div>
              <div class="tiny muted">${isRTL() ? 'تحویل ۵ تا ۱۰ روز کاری' : '5–10 business days'}</div></div>`).join('')}
        </div>
        <div class="split" style="margin-top:56px">
          <div>
            <h3 class="h2" style="font-size:clamp(22px,2.8vw,34px)">${isRTL() ? 'سفارش چاپ اثر شما' : 'Order a print of your work'}</h3>
            <p class="lead" style="margin-top:12px">${isRTL() ? 'فایل اثر را بفرستید؛ پروف رنگ، نوع کاغذ و ادیشن را با هم انتخاب می‌کنیم.' : 'Send the file; we define colour proof, paper and edition together.'}</p>
            <form class="stack" id="print-form" style="margin-top:20px;max-width:520px">
              <div class="form-grid">
                <div class="field"><label>${t('name')}</label><input class="input" name="name" required></div>
                <div class="field"><label>${t('email')}</label><input class="input" type="email" name="email" required></div>
                <div class="field full"><label>${isRTL() ? 'نوع خدمت' : 'Service'}</label>
                  <select class="select" name="service"><option>${isRTL() ? 'چاپ فاین‌آرت' : 'Fine-art print'}</option><option>${isRTL() ? 'ادیشن محدود' : 'Limited edition'}</option><option>${isRTL() ? 'کاتالوگ' : 'Catalogue'}</option><option>${isRTL() ? 'عکاسی/ویدیو' : 'Photo/video'}</option></select></div>
                <div class="field full"><label>${t('message')}</label><textarea class="textarea" name="message" placeholder="${isRTL() ? 'ابعاد، کاغذ مورد نظر، تعداد نسخه…' : 'Size, paper, edition size…'}"></textarea></div>
              </div>
              <button class="btn btn-primary" type="submit">${t('send')}</button>
            </form>
          </div>
          <div class="grid" style="grid-template-columns:1fr 1fr;align-content:start">
            ${DATA.prints.slice(0, 4).map(pr => `<div class="plan" style="padding:0;overflow:hidden">
              <img src="${pr.img}" alt="${esc(L(pr.title))}" loading="lazy" style="width:100%;aspect-ratio:4/5;object-fit:cover">
              <div style="padding:12px"><div style="font-size:13px;font-weight:500;line-height:1.5">${esc(L(pr.title))}</div>
                <div class="between" style="margin-top:8px"><b class="num">${displayPrice(pr.price, pr.currency)}</b>
                  <button class="btn btn-ghost btn-sm" data-add-product="${pr.id}" data-name="${esc(L(pr.title))}" data-price="${pr.price}" data-cur="${pr.currency}" data-img="${pr.img}">${t('add_cart')}</button></div></div></div>`).join('')}
          </div>
        </div>
      </div></section>`;
  }

  /* ============================================================ heritage */
  function viewHeritage() {
    return `<section class="page-hero"><img src="img/site/heritage.webp" alt="">
      <div class="page-hero-in"><div class="crumb"><a href="#/">${isRTL() ? 'خانه' : 'Home'}</a> / ${t('nav_heritage')}</div>
      <h1>${t('heritage_t')}</h1><p>${t('heritage_s')}</p>
      <div class="row" style="gap:8px;margin-top:16px"><span class="chip" style="background:rgba(255,255,255,.14);border-color:rgba(255,255,255,.28);color:#fff">${localNum(8240)} ${isRTL() ? 'قطعه' : 'objects'}</span>
        <span class="chip" style="background:rgba(255,255,255,.14);border-color:rgba(255,255,255,.28);color:#fff">Dublin Core · IIIF</span></div></div></section>
      <section class="section"><div class="wrap-wide">
        <div class="filters" style="position:static">
          <input class="input search" placeholder="${isRTL() ? 'جست‌وجو در آرشیو…' : 'Search the archive…'}" data-heritage-search>
          <span class="tiny muted" style="margin-inline-start:auto">${isRTL() ? 'ابرداده با استاندارد موزه‌ای' : 'Museum-standard metadata'}</span>
        </div>
        <div class="works-grid" id="heritage-grid" style="margin-top:22px">
          ${DATA.heritage.map(h => `<article class="art-card" data-hsearch="${esc(JSON.stringify([L(h.title), h.origin, h.period, h.medium]).toLowerCase())}">
            <a class="frame" href="#/heritage" data-heritage-open="${h.id}"><img src="${h.thumb}" alt="${esc(L(h.title))}" loading="lazy">
              <div class="tags"><span class="pill-status ${h.status === 'restoring' ? 'reserved' : ''}">${t(h.status === 'restoring' ? 'restoring' : 'documented')}</span></div></a>
            <div class="body"><span class="t">${esc(L(h.title))}</span><span class="a">${esc(h.origin)} · ${esc(h.period)}</span>
              <div class="p"><b class="tiny muted">${h.metadataFields} ${t('metadata')}</b><span class="tiny muted">${esc(h.accession)}</span></div></div>
          </article>`).join('')}
        </div>
        <div class="grid" style="grid-template-columns:1fr 1fr;margin-top:56px;gap:26px">
          <div class="plan"><h3 class="h3">${isRTL() ? 'برنامهٔ مستندسازی' : 'Documentation programme'}</h3>
            <div class="tl" style="margin-top:12px">
              <div class="tl-item"><b>${isRTL() ? 'اسکن ۱۰۰۰ نقطه‌ای' : '1,000-ppi scanning'}</b><span>IIIF + colour target</span></div>
              <div class="tl-item"><b>${isRTL() ? 'ابردادهٔ دوزبانه' : 'Bilingual metadata'}</b><span>Dublin Core / CIDOC-CRM</span></div>
              <div class="tl-item"><b>${isRTL() ? 'مرمت و گزارش وضعیت' : 'Restoration & condition report'}</b><span>${isRTL() ? 'با همکاری موزه‌های ملی' : 'with national museums'}</span></div>
            </div></div>
          <div class="plan feat"><h3 class="h3" style="color:#F5F0E6">${isRTL() ? 'همکاری نهادی' : 'Institutional partnership'}</h3>
            <p style="font-size:13.5px;color:rgba(245,240,230,.78);line-height:1.8;margin-top:8px">${isRTL() ? 'برای موزه‌ها و آرشیوهای ملی: دسترسی به زیرساخت دیجیتال، API ابرداده و آموزش تیم.' : 'For museums and national archives: digital infrastructure, metadata API and team training.'}</p>
            <button class="btn btn-gold" style="margin-top:auto" data-loan>${isRTL() ? 'درخواست همکاری' : 'Request partnership'}</button></div>
        </div>
      </div></section>`;
  }

  /* ============================================================ journal */
  function viewJournal(slug) {
    if (slug) {
      const a = DATA.articles.find(x => x.slug === slug);
      if (!a) return `<section class="section"><div class="wrap-wide"><div class="emptystate">${t('no_result')}</div></div></section>`;
      return `<section class="section" style="padding-top:30px"><div class="wrap-wide" style="max-width:860px">
        <div class="crumb" style="color:var(--muted);margin-bottom:16px"><a href="#/journal">${t('nav_journal')}</a> / <span>${esc(a.tag)}</span></div>
        <span class="chip gold">${esc(a.tag)}</span>
        <h1 class="display" style="font-size:clamp(26px,3.8vw,46px);margin:16px 0 18px">${esc(L(a.title))}</h1>
        <div class="meta muted" style="display:flex;gap:14px;font-size:13px;flex-wrap:wrap;margin-bottom:24px">
          <span>${t('by')} ${esc(L(a.author))}</span><span>${esc(a.date)}</span><span>${a.read} ${t('read_time')}</span></div>
        <div style="border-radius:var(--r-l);overflow:hidden;aspect-ratio:16/8;margin-bottom:30px"><img src="${a.img}" alt="" style="width:100%;height:100%;object-fit:cover"></div>
        <div style="font-size:16.5px;line-height:2;color:var(--ink-2)">
          <p style="font-size:18px;color:var(--ink)">${esc(L(a.excerpt))}</p>
          <p style="margin-top:18px">${isRTL()
            ? 'بازار هنر در سال گذشته سه نشانهٔ روشن داد: نخست، رشد پایدار تقاضا برای هنر خاورمیانه و شمال آفریقا که در فروش‌های نهادی و خصوصی هر دو دیده شد. دوم، بازگشت ادیشن‌های محدود به‌عنوان ورودی کم‌ریسک برای کلکسیونر تازه‌کار. سوم، افزایش سهم خریداران نهادی در مزایده‌ها که قیمت‌های پایه را در بخش هنر معاصر بالا برد.'
            : 'The art market gave three clear signals over the past year: sustained demand for Middle East and North African art across both institutional and private sales; the return of limited editions as a low-risk entry point for new collectors; and a rising institutional share in auctions that pushed base prices in contemporary art.'}</p>
          <p style="margin-top:18px">${isRTL()
            ? 'برای هنرمند، نتیجهٔ عملی روشن است: کیفیت آرشیو و شفافیت پیشینه به‌اندازهٔ خود اثر تعیین‌کننده شده است. کلکسیونری که امروز خرید می‌کند، پیش از هر چیز به مستندات، گواهی اصالت و تاریخ نمایش تکیه می‌کند.'
            : 'For artists the practical conclusion is clear: the quality of the archive and the transparency of provenance now matter as much as the work itself. Today’s collector leans first on documentation, certificates and exhibition history.'}</p>
        </div>
        <div style="margin-top:36px;padding-top:22px;border-top:1px solid var(--line)" class="between">
          <span class="tiny muted">${isRTL() ? 'اشتراک‌گذاری' : 'Share'}</span>
          <div class="row" style="gap:8px">${['X', 'LinkedIn', 'WhatsApp'].map(s => `<button class="chip">${s}</button>`).join('')}</div>
        </div>
        <div style="margin-top:44px">
          ${sectionHead(isRTL() ? 'بیشتر بخوانید' : 'Read next', '', `<a class="arrow-link" href="#/journal">${t('view_all')} ${I.arrow}</a>`)}
          <div class="post-list">${DATA.articles.filter(x => x.slug !== slug).slice(0, 4).map(x => `<a class="post-row" href="#/journal/${x.slug}"><img src="${x.img}" alt="" loading="lazy"><div><h4>${esc(L(x.title))}</h4><span>${esc(x.date)} · ${x.read} ${t('read_time')}</span></div></a>`).join('')}</div>
        </div>
      </div></section>`;
    }
    return `<section class="page-hero" style="min-height:clamp(240px,28vw,320px)"><img src="img/site/gallery.webp" alt="">
      <div class="page-hero-in"><div class="crumb"><a href="#/">${isRTL() ? 'خانه' : 'Home'}</a> / ${t('nav_journal')}</div><h1>${t('journal_t')}</h1><p>${t('journal_s')}</p></div></section>
      <section class="section"><div class="wrap-wide">
        <div class="chips-scroll" style="margin-bottom:24px">
          <button class="chip" data-jtag="all" aria-pressed="true">${t('journal_tag_all')}</button>
          ${[...new Set(DATA.articles.map(a => a.tag))].map(g => `<button class="chip" data-jtag="${g}" aria-pressed="false">${esc(g)}</button>`).join('')}
        </div>
        <div class="grid" id="journal-grid" style="grid-template-columns:repeat(auto-fit,minmax(280px,1fr))">
          ${DATA.articles.map(a => `<a class="post" data-jcat="${a.tag}" href="#/journal/${a.slug}">
            <div class="post-img"><img src="${webp(a.img)}" alt="" loading="lazy"></div>
            <div class="meta"><span class="chip">${esc(a.tag)}</span><span>${esc(a.date)}</span><span>${a.read} ${t('read_time')}</span></div>
            <h3 style="font-size:19px">${esc(L(a.title))}</h3>
            <p class="muted" style="font-size:13.5px;line-height:1.75">${esc(L(a.excerpt))}</p></a>`).join('')}
        </div>
      </div></section>`;
  }

  /* ============================================================ membership */
  function viewMembership() {
    return `<section class="page-hero" style="min-height:clamp(240px,28vw,320px)"><img src="img/site/gallery.webp" alt="">
      <div class="page-hero-in"><div class="crumb"><a href="#/">${isRTL() ? 'خانه' : 'Home'}</a> / ${t('members_t')}</div><h1>${t('members_t')}</h1><p>${t('members_s')}</p></div></section>
      <section class="section"><div class="wrap-wide">
        <div class="plans">${DATA.memberships.map((m, i) => planCard(m, i === 1)).join('')}</div>
        <div class="grid" style="grid-template-columns:1fr 1fr;margin-top:50px;gap:26px">
          <div class="plan"><h3 class="h3">${isRTL() ? 'پرسش‌های متداول' : 'FAQ'}</h3>
            <div class="acc" style="margin-top:10px">
              ${[[isRTL() ? 'آیا خرید برای همه آزاد است؟' : 'Is buying open to everyone?', isRTL() ? 'بله. مرور و خرید آزاد است؛ عضویت امکانات ارزش‌گذاری و دسترسی پیش‌فروش می‌افزاید.' : 'Yes. Browsing and buying are open; membership adds valuation and pre-sale access.'],
                 [isRTL() ? 'گواهی اصالت چگونه است؟' : 'How does the certificate work?', isRTL() ? 'هر اثر گواهی دیجیتال با کد رهگیری دارد که با انتقال مالکیت به‌روز می‌شود.' : 'Each work carries a digital certificate with a tracking code that follows ownership.'],
                 [isRTL() ? 'ارسال بین‌المللی؟' : 'International shipping?', isRTL() ? 'بله، با بسته‌بندی آرشیوی، بیمهٔ تمام‌ارزش و پیک تخصصی.' : 'Yes — archival packing, full-value insurance and specialist couriers.']].map(([q, a], i) => `
                <div class="acc-item" ${i === 0 ? 'open' : ''}><button class="acc-btn">${q}<span class="ic">${I.plus}</span></button><div class="acc-body">${a}</div></div>`).join('')}
            </div></div>
          <div class="plan feat"><h3 class="h3" style="color:#F5F0E6">${isRTL() ? 'برای نهادها' : 'For institutions'}</h3>
            <p style="font-size:13.5px;color:rgba(245,240,230,.78);line-height:1.8;margin-top:8px">${isRTL() ? 'پنل موزه، مدیریت امانت، API ابرداده و گزارش‌های سالانه.' : 'Museum panel, loan management, metadata API and annual reports.'}</p>
            <button class="btn btn-gold" style="margin-top:auto" data-join-plan="mo4">${isRTL() ? 'درخواست دسترسی' : 'Request access'}</button></div>
        </div>
      </div></section>`;
  }

  /* ============================================================ about + admin */
  function viewAbout() {
    return `<section class="section" style="padding-top:40px"><div class="wrap-wide">
      ${sectionHead(isRTL() ? 'دربارهٔ آرتورا' : 'About ARTORA', isRTL() ? 'ما زیرساخت حرفه‌ای هنر می‌سازیم: برای دیده‌شدن، فروش و حفظ اثر — با استاندارد موزه‌ای و تجربهٔ ساده.' : 'We build professional art infrastructure: to be seen, to sell and to preserve — museum standards, effortless experience.', '', 'ARTORA')}
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(240px,1fr))">
        ${[[isRTL() ? 'مأموریت' : 'Mission', isRTL() ? 'شفافیت کامل قیمت، پیشینه و اصالت برای همه.' : 'Full transparency on price, provenance and authenticity.'],
           [isRTL() ? 'فناوری' : 'Technology', isRTL() ? 'API ابرداده، IIIF، گواهی دیجیتال، پرداخت چندارزی.' : 'Metadata API, IIIF, digital certificates, multi-currency payments.'],
           [isRTL() ? 'دسترس‌پذیری' : 'Accessibility', isRTL() ? 'راست‌به‌چپ و چپ‌به‌راست، ۱۱ زبان، کنتراست AA.' : 'RTL & LTR, 11 locales, AA contrast.']].map(([h, p]) => `<div class="plan"><div class="eyebrow">${h}</div><p style="font-size:14px;line-height:1.85">${p}</p></div>`).join('')}
      </div>
    </div></section>`;
  }

  function viewAdmin() {
    return `<section class="section" style="padding-top:36px"><div class="wrap-wide">
      ${sectionHead(isRTL() ? 'پنل دادهٔ دمو' : 'Demo data panel', isRTL() ? 'همهٔ فرم‌های این دمو واقعاً روی سرور ذخیره می‌شوند؛ خروجی زیر زنده است.' : 'Every form in this demo really persists on the server; the feed below is live.', `<button class="btn btn-ghost btn-sm" data-admin-refresh>${isRTL() ? 'به‌روزرسانی' : 'Refresh'}</button>`, 'ADMIN')}
      <div id="admin-body"><div class="sk" style="height:240px"></div></div>
    </div></section>`;
  }

  async function mountAdmin() {
    const box = qs('#admin-body'); if (!box) return;
    const d = await api('/api/admin/overview');
    const card = (title, v) => `<div class="plan"><div class="eyebrow">${title}</div><div class="amt">${v}</div></div>`;
    const moneyCard = (title, amount, base) => {
      const pp = priceParts(amount || 0, base || 'USD');
      return `<div class="plan"><div class="eyebrow">${title}</div><div class="p" style="margin-top:6px"><span class="price"><b>${pp.num}</b><i>${pp.unit}</i></span></div></div>`;
    };
    box.innerHTML = `
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr))">
        ${card(isRTL() ? 'درخواست‌ها' : 'Inquiries', d.totals.inquiries)}
        ${card(isRTL() ? 'رزرو کارشناس' : 'Bookings', d.totals.bookings)}
        ${card(isRTL() ? 'سفارش‌ها' : 'Orders', d.totals.orders)}
        ${moneyCard(isRTL() ? 'گردش مالی (خالص، تومان)' : 'Revenue (normalised)', d.totals.revenue, 'USD')}
        ${card(isRTL() ? 'مشترکان خبرنامه' : 'Subscribers', d.subscribers)}
      </div>
      <div class="grid" style="grid-template-columns:1fr 1fr;margin-top:24px;gap:20px">
        <div class="plan"><h3 class="h3">${isRTL() ? 'آخرین درخواست‌ها' : 'Latest inquiries'}</h3>
          ${d.inquiries.length ? `<table class="table" style="margin-top:10px"><thead><tr><th>${t('name')}</th><th>${t('email')}</th><th>${isRTL() ? 'کد' : 'Ref'}</th></tr></thead><tbody>
            ${d.inquiries.slice(0, 8).map(i => `<tr><td>${esc(i.name)}</td><td class="ltr">${esc(i.email)}</td><td class="num tiny">${esc(i.id)}</td></tr>`).join('')}</tbody></table>`
            : `<p class="tiny muted" style="margin-top:10px">${isRTL() ? 'هنوز درخواستی ثبت نشده — فرم «درخواست اطلاعات» را در صفحهٔ یک اثر امتحان کنید.' : 'No inquiries yet — try the “request details” form on a work page.'}</p>`}
        </div>
        <div class="plan"><h3 class="h3">${isRTL() ? 'بازدید صفحات' : 'Top pages'}</h3>
          ${d.topPages.length ? `<div class="stack" style="margin-top:10px;gap:8px">${d.topPages.map(p => `<div class="between tiny"><span class="ltr">${esc(p.k)}</span><b class="num">${p.v}</b></div>`).join('')}</div>`
            : `<p class="tiny muted" style="margin-top:10px">${isRTL() ? 'در حال جمع‌آوری داده…' : 'Collecting…'}</p>`}
        </div>
      </div>
      <div class="grid" style="grid-template-columns:1fr 1fr;margin-top:20px;gap:20px">
        <div class="plan"><h3 class="h3">${isRTL() ? 'رزروها' : 'Bookings'}</h3>
          ${d.bookings.length ? d.bookings.slice(0, 6).map(b => `<div class="between tiny" style="padding:7px 0;border-bottom:1px solid var(--line-soft)"><span>${esc(b.name)} · ${esc(b.expert)}</span><span class="num">${esc(b.id)}</span></div>`).join('') : `<p class="tiny muted" style="margin-top:10px">—</p>`}
        </div>
        <div class="plan"><h3 class="h3">${isRTL() ? 'سفارش‌ها' : 'Orders'}</h3>
          ${d.orders.length ? d.orders.slice(0, 6).map(o => `<div class="between tiny" style="padding:7px 0;border-bottom:1px solid var(--line-soft)"><span>${esc(o.id)} · ${o.lines.length} ${isRTL() ? 'قلم' : 'item'} · <span class="muted">${esc(o.currency)}</span></span><b class="num">${priceCompact(o.total, o.currency)}</b></div>`).join('') : `<p class="tiny muted" style="margin-top:10px">—</p>`}
        </div>
      </div>`;
    qsa('[data-admin-refresh]').forEach(b => b.onclick = mountAdmin);
  }

  /* ============================================================ router */
  const ROUTES = [
    [/^\/?$/, () => ({ html: viewHome(), mount: mountAtrium, title: `${t('home_title')} — ARTORA` })],
    [/^\/works$/, () => ({ html: viewWorks(), mount: mountWorks, title: t('nav_works') + ' — ARTORA' })],
    [/^\/works\/([\w-]+)$/, m => ({ html: viewWork(m[1]), mount: mountWork, title: 'ARTORA' })],
    [/^\/artists$/, () => ({ html: viewArtists(), title: t('artists_t') + ' — ARTORA' })],
    [/^\/artists\/([\w-]+)$/, m => { const a = DATA.artists.find(x => x.id === m[1]); return { html: viewArtist(m[1]), title: (a ? L(a.name) : t('nav_artists')) + ' — ARTORA' }; }],
    [/^\/collections$/, () => ({ html: viewCollections(), title: t('collections_t') + ' — ARTORA' })],
    [/^\/experts$/, () => ({ html: viewExperts(), title: t('experts_t') + ' — ARTORA' })],
    [/^\/market$/, () => ({ html: viewMarket(), mount: mountMarket, title: t('market_t') + ' — ARTORA' })],
    [/^\/shops$/, () => ({ html: viewShops(), title: t('shop_t') + ' — ARTORA' })],
    [/^\/studio$/, () => ({ html: viewStudio(), title: t('studio_t') + ' — ARTORA' })],
    [/^\/heritage$/, () => ({ html: viewHeritage(), title: t('heritage_t') + ' — ARTORA' })],
    [/^\/journal$/, () => ({ html: viewJournal(), title: t('journal_t') + ' — ARTORA' })],
    [/^\/journal\/([\w-]+)$/, m => { const a = DATA.articles.find(x => x.slug === m[1]); return { html: viewJournal(m[1]), title: (a ? L(a.title) : t('journal_t')) + ' — ARTORA' }; }],
    [/^\/membership$/, () => ({ html: viewMembership(), title: t('members_t') + ' — ARTORA' })],
    [/^\/about$/, () => ({ html: viewAbout(), title: 'About — ARTORA' })],
    [/^\/admin$/, () => ({ html: viewAdmin(), mount: mountAdmin, title: 'Admin — ARTORA' })]
  ];

  /* Where is this build mounted? GitHub Pages may serve it from a repo sub-path (/artora/),
     a custom domain (/) or a local folder — derive it from app.js's own URL, allow an override. */
  const SITE_ROOT = (() => {
    if (window.ARTORA_BASE) return window.ARTORA_BASE;
    try {
      /* app.js lives at <root>/js/app.js → the site root is one level above js/ */
      const src = (document.currentScript && document.currentScript.src) || '';
      return src ? new URL('../', src).pathname : '/';
    } catch (e) { return '/'; }
  })();

  function currentPath() {
    const h = location.hash.replace(/^#/, '');
    if (h) return h.startsWith('/') ? h : '/' + h;
    let p = location.pathname.replace(/\/+$/, '');
    const root = SITE_ROOT.replace(/\/+$/, '');        /* '' when mounted at the domain root */
    if (root && (p === root || p.startsWith(root + '/'))) p = p.slice(root.length);
    return p || '/';
  }

  function navigate(push) {
    const p = currentPath();
    let route = null, match = null;
    for (const [re, fn] of ROUTES) { const m = p.match(re); if (m) { route = fn(m); match = m; break; } }
    if (!route) route = { html: `<section class="section"><div class="wrap-wide"><div class="emptystate">404 — ${t('no_result')}<div style="margin-top:14px"><a class="btn btn-ghost btn-sm" href="#/">${isRTL() ? 'خانه' : 'Home'}</a></div></div></div></section>`, title: '404 — ARTORA' };
    const main = qs('#main');
    main.innerHTML = route.html;
    document.title = route.title || 'ARTORA';
    const md = document.querySelector('meta[name="description"]');
    if (md) md.setAttribute('content', t('home_lede'));
    const og = document.querySelector('meta[property="og:locale"]');
    if (og) og.setAttribute('content', (S.locale || 'fa').replace('-', '_'));
    syncDock();
    // nav active state
    qsa('.nav a[data-nav]').forEach(a => a.classList.toggle('active', '/' + a.dataset.nav === p || p.startsWith('/' + a.dataset.nav)));
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
    paintCurrencySegs();
    wireAccordions();
    attachReveal();
    if (route.mount) route.mount();
    track('page_view', p);
    window.UI.S.lastPath = p;
    /* motion layer: re-arm the scene after every route change */
    if (window.MOTION) { try { window.MOTION.page(main, p); } catch (e) {} }
  }

  function paintCurrencySegs() {
    qsa('[data-cur-set]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.curSet === S.currency)));
  }

  /* ============================================================ overlays */
  /* جست‌وجوی محلی: در بیلدِ استاتیک (GitHub Pages) سروری نیست، پس ایندکس در خودِ صفحه ساخته می‌شود */
  function localSearch(q) {
    const norm = v => String(v == null ? '' : v).toLowerCase()
      .replace(/[\u064A\u06CC]/g, 'ی').replace(/[\u0643\u06A9]/g, 'ک')
      .replace(/[\u200c\u200f\u200e]/g, ' ').replace(/[ًٌٍَُِّْ]/g, '')
      .replace(/\s+/g, ' ').trim();
    const needle = norm(q);
    if (!needle) return { works: [], artists: [], articles: [], counts: { works: 0, artists: 0, articles: 0 } };
    const hit = v => typeof v === 'string' && norm(v).includes(needle);
    const objHit = o => o && typeof o === 'object' ? Object.values(o).some(hit) : hit(o);
    const worksAll = (DATA && (DATA.worksAll || DATA.works)) || [];
    const words = needle.split(' ').filter(w => w.length > 1);
    const score = arr => arr.reduce((n, v) => n + (objHit(v) ? 1 : 0), 0);
    const works = worksAll.filter(w =>
      score([w.title, w.artistName, w.medium, w.origin, w.category, w.museum, w.style, w.tags]) > 0 ||
      words.some(x => score([w.title, w.artistName, w.medium, w.museum, w.origin]) > 0)
    ).slice(0, 12);
    const artists = ((DATA && DATA.artists) || []).filter(a =>
      score([a.name, a.origin, a.disciplines, a.bio]) > 0 || words.some(x => score([a.name, a.origin]) > 0)
    ).slice(0, 6);
    const articles = ((DATA && DATA.articles) || []).filter(a =>
      score([a.title, a.excerpt, a.tag]) > 0 || words.some(x => score([a.title, a.tag]) > 0)
    ).slice(0, 5);
    return { works, artists, articles, counts: { works: works.length, artists: artists.length, articles: articles.length } };
  }

  function searchOverlay() {
    if (qs('.search-ov')) return;
    const node = el(`<div class="search-ov" role="dialog" aria-modal="true" aria-label="${t('search')}">
      <div style="display:flex;justify-content:flex-end;padding:18px 22px"><button class="icon-btn" data-close-search>${I.close}</button></div>
      <div class="search-box">
        <input class="search-input" placeholder="${t('search_ph')}" autocomplete="off" aria-label="${t('search')}">
        <div class="row" style="justify-content:space-between;margin-top:12px"><span class="tiny muted">${t('search_hint')}</span><span class="tiny muted" id="search-meta"></span></div>
        <div id="search-body"></div>
        <div style="margin-top:26px"><div class="eyebrow" style="margin-bottom:10px">${t('quick_actions')}</div>
          <div class="row" style="gap:8px;flex-wrap:wrap">
            ${[['#/works', t('nav_works')], ['#/experts', t('nav_experts')], ['#/collections', t('nav_collections')], ['#/membership', t('members_t')], ['#/admin', isRTL() ? 'پنل داده' : 'Admin']].map(([h, l]) => `<a class="chip" href="${h}" data-close-search>${l}</a>`).join('')}
          </div></div>
      </div></div>`);
    node.classList.add('open');           /* ← باگ: بدون این کلاس، لایهٔ جست‌وجو display:none می‌ماند */
    document.body.appendChild(node);
    document.body.style.overflow = 'hidden';
    const input = qs('.search-input', node);
    const body = qs('#search-body', node);
    const meta = qs('#search-meta', node);
    const run = debounce(async () => {
      const q = input.value.trim();
      if (!q) { body.innerHTML = ''; meta.textContent = ''; return; }
      body.innerHTML = `<div class="tiny muted" style="margin-top:20px">${t('loading')}</div>`;
      const t0 = performance.now();
      let r = null;
      try {
        const raw = await api('/api/search?q=' + encodeURIComponent(q));
        if (raw && raw.counts) r = raw;
      } catch (e) { r = null; }
      /* در بیلدِ استاتیک، شبیهِ API پاسخِ خالی می‌دهد؛ پس جست‌وجوی محلی همیشه حساب می‌شود
         و هر کدام نتیجهٔ بیشتری داشت برنده است (ادغام بر اساس شناسه) */
      const loc = localSearch(q);
      const totalOf = x => x && x.counts ? (x.counts.works || 0) + (x.counts.artists || 0) + (x.counts.articles || 0) : 0;
      if (!r || totalOf(r) === 0) {
        r = { counts: loc.counts, results: loc, tookMs: 1 };
      } else if (totalOf(loc) > totalOf(r)) {
        const merge = (a, b, n) => {
          const seen = new Set(); const out = [];
          [...(a || []), ...(b || [])].forEach(x => { const k = x && (x.id || x.slug); if (k && seen.has(k)) return; if (k) seen.add(k); out.push(x); });
          return out.slice(0, n);
        };
        const rr = r.results || {};
        r = {
          counts: { works: merge(rr.works, loc.works, 12).length, artists: merge(rr.artists, loc.artists, 6).length, articles: merge(rr.articles, loc.articles, 5).length },
          results: { works: merge(rr.works, loc.works, 12), artists: merge(rr.artists, loc.artists, 6), articles: merge(rr.articles, loc.articles, 5) },
          tookMs: r.tookMs
        };
      }
      const c = r.counts || {};
      meta.textContent = `${(c.works || 0) + (c.artists || 0) + (c.articles || 0)} ${t('results')} · ${Math.round(performance.now() - t0)}ms`;
      const works = (r.results && r.results.works) || [], arts = (r.results && r.results.artists) || [], posts = (r.results && r.results.articles) || [];
      body.innerHTML = `
        ${works.length ? `<div class="eyebrow" style="margin:22px 0 10px">${t('nav_works')}</div><div class="hits">${works.map(w => `<a class="hit" href="#/works/${w.id}" data-close-search><img src="${thumbSrc(w.img || w.thumb)}" alt="" loading="lazy"><div class="hb"><div class="ht">${esc(L(w.title))}</div><div class="tiny muted" style="margin-top:3px">${priceOf(w)}</div></div></a>`).join('')}</div>` : ''}
        ${arts.length ? `<div class="eyebrow" style="margin:22px 0 10px">${t('nav_artists')}</div><div class="row" style="gap:8px;flex-wrap:wrap">${arts.map(a => `<a class="chip" href="#/artists/${a.id}" data-close-search>${esc(L(a.name))} ${a.verified ? verified() : ''}</a>`).join('')}</div>` : ''}
        ${posts.length ? `<div class="eyebrow" style="margin:22px 0 10px">${t('nav_journal')}</div><div class="post-list">${posts.map(a => `<a class="post-row" href="#/journal/${a.slug}" data-close-search><img src="${a.img}" alt=""><div><h4>${esc(L(a.title))}</h4><span>${esc(a.tag)}</span></div></a>`).join('')}</div>` : ''}
        ${!works.length && !arts.length && !posts.length ? `<div class="emptystate" style="margin-top:20px">${t('no_result')}</div>` : ''}`;
    }, 200);
    input.addEventListener('input', run);
    node.addEventListener('click', e => { if (e.target === node || e.target.closest('[data-close-search]')) closeSearch(); });
    setTimeout(() => input.focus(), 60);
  }
  function closeSearch() { const n = qs('.search-ov'); if (n) { n.remove(); document.body.style.overflow = ''; } }

  function langPop(anchor) {
    qsa('.pop.lang').forEach(p => p.remove());
    const pop = el(`<div class="pop lang" role="menu">
      <div class="ttl">${t('lang')}</div>
      <div class="lang-grid">${window.LOCALES.map(l => `<button class="lang-opt" role="menuitemradio" aria-checked="${l.code === S.locale}" data-set-locale="${l.code}">
        <span>${l.label}${l.beta ? '<span class="lang-tag">beta</span>' : ''}</span><span class="tiny muted ltr">${l.cc} · ${l.dir.toUpperCase()}</span></button>`).join('')}</div>
      <div class="sep"></div>
      <div class="ttl">${t('currency')}</div>
      <div class="row" style="padding:4px 8px;gap:6px;flex-wrap:wrap">
        ${[['IRR', isRTL() ? 'تومان' : 'toman'], ['USD', 'USD'], ['EUR', 'EUR'], ['AED', 'AED']].map(([c, lb]) => `<button class="chip" data-set-currency="${c}" aria-pressed="${S.currency === c}">${lb}</button>`).join('')}
      </div></div>`);
    anchor.parentElement.style.position = 'relative';
    anchor.parentElement.appendChild(pop);
    document.addEventListener('click', function off(ev) {
      if (!pop.contains(ev.target) && ev.target !== anchor) { pop.remove(); document.removeEventListener('click', off); }
    });
  }

  function cartDrawer() {
    let node = qs('.cart-drawer');
    if (!node) {
      node = el(`<div class="cart-drawer"><div class="cart-bd" style="position:absolute;inset:0;background:rgba(12,10,8,.5);backdrop-filter:blur(3px)"></div>
        <aside class="cart-panel" role="dialog" aria-modal="true" aria-label="${t('cart')}">
          <div class="cart-hd"><strong style="font-weight:500">${t('cart')}</strong><button class="icon-btn" data-cart-close>${I.close}</button></div>
          <div class="cart-body"></div>
          <div class="cart-ft"></div>
        </aside></div>`);
      node.addEventListener('click', e => { if (e.target.closest('[data-cart-close]') || e.target.classList.contains('cart-bd')) { node.classList.remove('open'); document.body.style.overflow = ''; } });
      document.body.appendChild(node);
    }
    node.classList.add('open'); document.body.style.overflow = 'hidden';
    renderCart();
  }

  const baseUSD = (price, cur) => cur === 'EUR' ? price / 0.92 : cur === 'AED' ? price / 3.67 : cur === 'IRR' ? price / 920000 : price;

  function renderCart() {
    const body = qs('.cart-body'), ft = qs('.cart-ft'); if (!body) return;
    if (!S.cart.length) {
      body.innerHTML = `<div class="emptystate" style="margin-top:30px">${t('cart_empty')}<div style="margin-top:14px"><a class="btn btn-ghost btn-sm" href="#/works" data-cart-close>${t('cta_explore')}</a></div></div>`;
      ft.innerHTML = ''; return;
    }
    const cur = S.currency === 'auto' ? 'USD' : S.currency;
    let total = 0;
    body.innerHTML = S.cart.map(i => {
      const unit = toUSD(i.price, i.currency || 'USD');
      total += unit * i.qty;
      return `<div class="cart-line">
        <img src="${i.img || 'img/site/gallery.webp'}" alt="">
        <div><div style="font-size:12.8px;font-weight:500;line-height:1.45">${esc(L(i.name))}</div>
          <div class="row" style="gap:6px;margin-top:4px"><span class="tiny muted num">${displayPrice(unit, 'USD')}</span>
          <span class="qty"><button data-qty="-1" data-id="${i.id}">−</button><span>${i.qty}</span><button data-qty="1" data-id="${i.id}">+</button></span></div></div>
        <button class="icon-btn" style="width:28px;height:28px" data-remove="${i.id}" aria-label="${t('remove')}">${I.close}</button>
      </div>`;
    }).join('');
    ft.innerHTML = `<div class="between" style="margin-bottom:12px"><span class="tiny muted">${t('total')}</span><b class="num" style="font-size:18px">${displayPrice(total, 'USD')}</b></div>
      <button class="btn btn-primary btn-block" data-checkout>${t('checkout')} ${I.arrow}</button>
      <div class="tiny muted" style="margin-top:9px;text-align:center">${isRTL() ? 'پرداخت امن · بیمهٔ حمل · بازگشت ۱۴ روزه' : 'Secure pay · insured shipping · 14-day returns'}</div>`;
  }

  function checkout() {
    const cur = S.currency === 'auto' ? 'USD' : S.currency;
    const total = S.cart.reduce((s, i) => s + baseUSD(i.price, i.currency || 'USD') * i.qty, 0);
    modal({ title: t('checkout'), body: `
      <div class="stack">
        <div class="ok-box" style="background:var(--paper-2);border-color:var(--line)">${S.cart.map(i => `<div class="between tiny" style="padding:4px 0"><span>${esc(L(i.name))} × ${i.qty}</span><b class="num">${displayPrice(toUSD(i.price, i.currency) * i.qty, 'USD')}</b></div>`).join('')}
          <div class="between" style="margin-top:8px;padding-top:8px;border-top:1px solid var(--line)"><b>${t('total')}</b><b class="num">${displayPrice(total, 'USD')}</b></div></div>
        <div class="form-grid">
          <div class="field"><label>${t('name')}</label><input class="input" name="name" required></div>
          <div class="field"><label>${t('email')}</label><input class="input" type="email" name="email" required></div>
          <div class="field full"><label>${isRTL() ? 'آدرس' : 'Address'}</label><input class="input" name="address"></div>
        </div>
        <div class="row" style="gap:6px;flex-wrap:wrap">${['Visa', 'Mastercard', 'Amex', 'SEPA', 'Crypto'].map(p => `<span class="chip">${p}</span>`).join('')}</div>
        <button class="btn btn-primary btn-block" data-place-order>${isRTL() ? 'ثبت سفارش (دمو)' : 'Place order (demo)'}</button>
        <p class="form-note">${isRTL() ? 'در این دمو پرداخت واقعی انجام نمی‌شود؛ سفارش روی سرور ثبت و در پنل داده دیده می‌شود.' : 'No real payment in this demo; the order is stored server-side and visible in the data panel.'}</p>
      </div>`, wide: false });
    qs('[data-place-order]').onclick = async () => {
      const name = qs('.modal input[name=name]').value, email = qs('.modal input[name=email]').value;
      try {
        const r = await api('/api/orders', { method: 'POST', body: JSON.stringify({ items: S.cart.map(i => ({ id: i.id, qty: i.qty })), email, currency: cur }) });
        S.cart = []; S.saveCart(); paintCartCount(); renderCart();
        qs('.modal-bd-in').innerHTML = `<div class="ok-box"><b>${isRTL() ? 'سفارش ثبت شد' : 'Order placed'}</b><div style="margin-top:8px">${isRTL() ? 'کد سفارش:' : 'Order:'} <code class="ltr">${esc(r.order.id)}</code></div>
          <div class="tiny muted" style="margin-top:8px">${isRTL() ? 'فاکتور نمونه به ایمیل شما ارسال می‌شود.' : 'A sample invoice goes to your email.'}</div></div>
          <div class="row" style="gap:8px;margin-top:16px"><a class="btn btn-primary btn-sm" href="#/admin" data-close-btn>${isRTL() ? 'دیدن در پنل داده' : 'See in data panel'}</a>
          <button class="btn btn-ghost btn-sm" data-close-btn2>${isRTL() ? 'بستن' : 'Close'}</button></div>`;
        qsa('[data-close-btn],[data-close-btn2]').forEach(b => b.onclick = () => { closeModal(); if (b.dataset.closeBtn) location.hash = '#/admin'; });
        toast(isRTL() ? 'سفارش ثبت شد' : 'Order placed');
      } catch (e) { toast(t('form_err'), 'err'); }
    };
  }

  function inquiryModal(work) {
    modal({ title: t('inquiry_t'), body: `
      <div class="stack">
        <p class="tiny muted">${t('inquiry_s')}</p>
        ${work ? `<div class="row" style="gap:12px;padding:10px;border:1px solid var(--line);border-radius:var(--r-m)">
          <img src="${work.thumb}" alt="" style="width:52px;height:60px;object-fit:cover;border-radius:6px">
          <div><div style="font-size:13px;font-weight:500">${esc(L(work.title))}</div><div class="tiny muted">${esc(L(work.artistName))} · ${priceOf(work)}</div></div></div>` : ''}
        <form id="inq-form" class="form-grid">
          <div class="field"><label>${t('name')} *</label><input class="input" name="name" required></div>
          <div class="field"><label>${t('email')} *</label><input class="input" type="email" name="email" required></div>
          <div class="field"><label>${t('phone')}</label><input class="input" name="phone"></div>
          <div class="field"><label>${isRTL() ? 'نوع درخواست' : 'Request type'}</label>
            <select class="select" name="type"><option value="work">${isRTL() ? 'اطلاعات اثر / خرید' : 'Work details / purchase'}</option>
              <option value="loan">${isRTL() ? 'امانت موزه‌ای' : 'Museum loan'}</option>
              <option value="commission">${isRTL() ? 'سفارش اثر' : 'Commission'}</option>
              <option value="press">${isRTL() ? 'رسانه و مصاحبه' : 'Press'}</option></select></div>
          <div class="field full"><label>${t('message')}</label><textarea class="textarea" name="message"></textarea></div>
          <div class="full"><button class="btn btn-primary btn-block" type="submit" data-send>${t('send')}</button>
            <p class="form-note">${isRTL() ? 'با ارسال، قوانین حریم خصوصی را می‌پذیرید. داده‌ها فقط در این دمو ذخیره می‌شوند.' : 'By sending you accept the privacy policy. Data stored in this demo only.'}</p></div>
        </form>
        <div id="inq-result"></div>
      </div>` });
    qs('#inq-form').onsubmit = async e => {
      e.preventDefault();
      const f = e.target, btn = f.querySelector('[data-send]');
      btn.textContent = t('sending'); btn.disabled = true;
      try {
        const r = await api('/api/inquiries', { method: 'POST', body: JSON.stringify({
          name: f.name.value, email: f.email.value, type: f.type.value, message: f.message.value,
          workId: work ? work.id : '', subject: work ? L(work.title) : f.type.value
        }) });
        qs('#inq-result').innerHTML = `<div class="ok-box" style="margin-top:6px"><b>${t('form_ok')}</b> <code class="ltr">${esc(r.id)}</code>
          <div class="tiny muted" style="margin-top:6px">${esc(r.sla)}</div></div>`;
        f.reset(); btn.textContent = t('send'); btn.disabled = false;
        toast(r.id);
      } catch (err) {
        toast(t('form_err'), 'err'); btn.disabled = false; btn.textContent = t('send');
      }
    };
  }

  function bookingModal(expertId) {
    const e = DATA.experts.find(x => x.id === expertId) || DATA.experts[0];
    const slots = ['2026-12-09 10:00', '2026-12-09 15:30', '2026-12-10 11:00', '2026-12-11 17:00'];
    modal({ title: t('book'), body: `
      <div class="stack">
        <div class="row" style="gap:12px;padding:12px;border:1px solid var(--line);border-radius:var(--r-m)">
          <span style="width:44px;height:44px;border-radius:50%;background:var(--paper-3);display:grid;place-items:center;font-family:Fraunces,serif">${esc(L(e.name)[0])}</span>
          <div><div style="font-size:14px;font-weight:500">${esc(L(e.name))}</div><div class="tiny muted">${esc(L(e.field))} · ${e.years} ${t('years')}</div></div>
          <span class="chip gold" style="margin-inline-start:auto">${displayPrice(e.fee, 'USD')}</span>
        </div>
        <form id="book-form" class="form-grid">
          <div class="field"><label>${t('name')} *</label><input class="input" name="name" required></div>
          <div class="field"><label>${t('email')} *</label><input class="input" type="email" name="email" required></div>
          <div class="field"><label>${isRTL() ? 'زمان' : 'Slot'}</label><select class="select" name="slot">${slots.map(s => `<option>${s}</option>`).join('')}</select></div>
          <div class="field"><label>${isRTL() ? 'نوع جلسه' : 'Mode'}</label><select class="select" name="mode"><option value="video">${isRTL() ? 'ویدیویی' : 'Video'}</option><option value="inperson">${isRTL() ? 'حضوری' : 'In person'}</option></select></div>
          <div class="field full"><label>${t('message')}</label><textarea class="textarea" name="note" placeholder="${isRTL() ? 'توضیح اثر و هدف جلسه' : 'Work details and goal'}"></textarea></div>
          <div class="full"><button class="btn btn-primary btn-block" data-send-book>${t('book')}</button></div>
        </form><div id="book-result"></div>
      </div>` });
    qs('#book-form').onsubmit = async ev => {
      ev.preventDefault();
      const f = ev.target;
      try {
        const r = await api('/api/bookings', { method: 'POST', body: JSON.stringify({ expertId: e.id, name: f.name.value, email: f.email.value, slot: f.slot.value, mode: f.mode.value, note: f.note.value }) });
        qs('#book-result').innerHTML = `<div class="ok-box" style="margin-top:6px"><b>${isRTL() ? 'جلسه رزرو شد' : 'Session booked'}</b> · <code class="ltr">${esc(r.id)}</code>
          <div class="tiny muted" style="margin-top:6px">${f.slot.value} · ${isRTL() ? 'لینک جلسه ایمیل می‌شود.' : 'Meeting link sent by email.'}</div></div>`;
        toast(r.id);
      } catch (err) { toast(t('form_err'), 'err'); }
    };
  }

  /* فرم عضویت: واقعاً فرم است، نه پیام «در نسخهٔ نهایی» */
  function joinModal(planId) {
    const plan = (DATA.memberships || []).find(m => m.id === planId) || (DATA.memberships || [])[0] || {};
    modal({ title: (isRTL() ? 'درخواست عضویت' : 'Membership request') + (plan.name ? ' · ' + L(plan.name) : ''), body: `
      <form id="join-form" class="form-grid">
        <div class="field"><label>${t('name')} *</label><input class="input" name="name" required autocomplete="name"></div>
        <div class="field"><label>${t('email')} *</label><input class="input" type="email" name="email" required autocomplete="email" inputmode="email"></div>
        <div class="field"><label>${isRTL() ? 'تلفن' : 'Phone'}</label><input class="input" type="tel" name="phone" inputmode="tel" autocomplete="tel" placeholder="0912 000 0000"></div>
        <div class="field"><label>${isRTL() ? 'نهاد / مجموعه' : 'Institution'}</label><input class="input" name="org"></div>
        <div class="field full"><label>${t('message')}</label><textarea class="textarea" name="note" placeholder="${isRTL() ? 'حوزهٔ علاقه، اندازهٔ مجموعه، مقصد خرید' : 'Interests, collection size, acquisition goals'}"></textarea></div>
        <div class="full"><button class="btn btn-gold btn-block" type="submit">${isRTL() ? 'ارسال درخواست' : 'Send request'}</button></div>
      </form>
      <p class="form-note">${isRTL() ? 'پاسخ کارشناس تا ۲۴ ساعت کاری؛ اطلاعات محرمانه می‌ماند.' : 'A specialist replies within 24 business hours. Your details stay confidential.'}</p>` });
    qs('#join-form').onsubmit = async ev => {
      ev.preventDefault();
      const f = ev.target;
      try {
        const r = await api('/api/inquiries', { method: 'POST', body: JSON.stringify({
          name: f.name.value, email: f.email.value, phone: f.phone.value, message: f.note.value,
          kind: 'membership', plan: plan.id || planId || 'mo1', org: f.org.value
        }) });
        toast((isRTL() ? 'درخواست ثبت شد · ' : 'Request received · ') + (r.id || ''), 'ok');
        closeModal();
      } catch (err) { toast(t('form_err'), 'err'); }
    };
  }

  function viewRoomModal(title) {
    modal({ title: title || t('view_room'), wide: true, body: `
      <div class="stack">
        <div class="between"><span class="chip gold">${isRTL() ? 'دسترسی خصوصی' : 'Private access'}</span><span class="tiny muted">${isRTL() ? 'رمز در ایمیل ارسال می‌شود' : 'Password sent by email'}</span></div>
        <div class="works-grid" style="grid-template-columns:repeat(auto-fill,minmax(140px,1fr))">
          ${(DATA.worksAll || DATA.works).slice(6, 14).map(w => `<a href="#/works/${w.id}" style="border-radius:10px;overflow:hidden;background:var(--paper-2)">
            <img src="${w.thumb}" alt="" style="width:100%;aspect-ratio:4/5;object-fit:cover"><div style="padding:8px;font-size:11.5px">${esc(L(w.title)).slice(0, 30)}<div class="tiny muted">${priceOf(w)}</div></div></a>`).join('')}
        </div>
        <div class="form-grid"><div class="field full"><label>${t('email')}</label><input class="input" placeholder="${t('email')}" data-vr-email></div>
          <div class="full"><button class="btn btn-primary btn-block" data-vr-send>${isRTL() ? 'درخواست دسترسی' : 'Request access'}</button></div></div>
        <p class="form-note">${isRTL() ? 'اتاق دیدار خصوصی برای پیش‌فروش و بررسی محرمانهٔ آثار است.' : 'Private viewing rooms support pre-sales and confidential review.'}</p>
      </div>` });
    qs('[data-vr-send]').onclick = async () => {
      const email = qs('[data-vr-email]').value;
      try { const r = await api('/api/inquiries', { method: 'POST', body: JSON.stringify({ name: 'Viewing room request', email, type: 'viewing_room', subject: title || '' }) }); toast(r.id); closeModal(); }
      catch (e) { toast(t('form_err'), 'err'); }
    };
  }

  function tourModal() {
    modal({ title: t('cta_tour'), wide: true, body: `
      <div class="stack">
        <p class="lead" style="font-size:14.5px">${isRTL() ? 'در ۹۰ ثانیه: هشت فضا، یک اکوسیستم داده. روی هر مرحله بزنید.' : 'In 90 seconds: eight spaces, one data ecosystem. Tap any step.'}</p>
        <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">
          ${DATA.pillars.map(p => `<a href="#/${p.slug}" data-close-tour class="plan" style="gap:6px">
            <div class="row" style="justify-content:space-between"><span class="eyebrow">${p.n}</span><span style="color:var(--gold)">${I.arrow}</span></div>
            <div style="font-size:13.5px;font-weight:500">${esc(L(p.title))}</div>
            <div class="tiny muted">${esc(L(p.tag))}</div></a>`).join('')}
        </div>
        <div class="ok-box">${isRTL() ? 'نکتهٔ فنی: همهٔ بخش‌ها از یک API واحد تغذیه می‌شوند — موتور جست‌وجو، سئوی ساختاریافته (VisualArtwork، Person، Article) و فید دادهٔ زنده.' : 'Under the hood: every section is fed by one API — search engine, structured data (VisualArtwork, Person, Article) and a live data feed.'}</div>
      </div>` });
    qsa('[data-close-tour]').forEach(a => a.addEventListener('click', closeModal));
  }

  function wireAccordions() {
    qsa('.acc-btn').forEach(b => {
      b.onclick = () => {
        const item = b.closest('.acc-item');
        const open = item.hasAttribute('open');
        qsa('.acc-item', item.parentElement).forEach(x => x.removeAttribute('open'));
        if (!open) item.setAttribute('open', '');
      };
    });
  }

  function attachReveal() {
    const els = qsa('.reveal');
    if (!els.length) return;
    els.forEach(e => e.style.opacity = '1');
  }

  /* ============================================================ global events */
  function addProductFromBtn(btn) {
    addToCart({ id: btn.dataset.addProduct, name: { fa: btn.dataset.name, en: btn.dataset.name, [S.locale]: btn.dataset.name },
      price: +btn.dataset.price, currency: btn.dataset.cur, img: btn.dataset.img, kind: 'product' });
  }

  document.addEventListener('click', async e => {
    const tgt = e.target;
    const closest = s => tgt.closest(s);

    /* header + demo bar */
    if (closest('[data-open-search]') || closest('[data-cmdk]')) { e.preventDefault(); searchOverlay(); return; }
    if (closest('[data-lang-toggle]')) {
      const lb = closest('[data-lang-toggle]');
      /* inside the mobile menu: no popover — jump to (and highlight) the locale chips already in the sheet */
      const panel = lb.closest('.drawer-panel');
      if (panel) {
        const chipRow = panel.querySelector('[data-lang-chips]');
        if (chipRow) { chipRow.scrollIntoView({ block: 'center', behavior: 'smooth' }); chipRow.classList.add('flash'); setTimeout(() => chipRow.classList.remove('flash'), 1200); }
        return;
      }
      langPop(lb); return;
    }
    if (closest('[data-theme-toggle]') || closest('[data-demo-theme]')) {
      S.setTheme(S.theme === 'dark' ? 'light' : 'dark'); S.saveCart(); rerender(); return;
    }
    if (closest('[data-set-locale]')) { const c = closest('[data-set-locale]').dataset.setLocale; changeLocale(c); return; }
    if (closest('[data-set-currency]')) { S.setCurrency(closest('[data-set-currency]').dataset.setCurrency); document.documentElement.lang = S.locale; rerender(); return; }
    if (closest('[data-cur-set]')) { S.setCurrency(closest('[data-cur-set]').dataset.curSet); rerender(); return; }
    if (closest('[data-demo-lang]')) { const idx = window.LOCALES.findIndex(l => l.code === S.locale); changeLocale(window.LOCALES[(idx + 1) % window.LOCALES.length].code); return; }
    if (closest('[data-cart-open]')) { cartDrawer(); return; }
    if (closest('[data-join]')) { location.hash = '#/membership'; return; }
    if (closest('[data-demo-admin]')) { location.hash = '#/admin'; return; }
    if (closest('[data-demo-reset]')) {
      S.cart = []; S.saveCart(); paintCartCount(); toast(isRTL() ? 'سبد خالی شد' : 'Cart cleared'); rerender(); return;
    }
    if (closest('[data-burger]')) {
      const d = el(`<div class="drawer open"><div class="drawer-bd" data-drawer-close></div><div class="drawer-panel">
        <div class="between" style="margin-bottom:14px"><span>${I.logo}</span><button class="icon-btn" data-drawer-close>${I.close}</button></div>
        <div class="d-sheet">
        ${DATA.pillars.map(p => `<a href="#/${p.slug}" data-drawer-close><span>${esc(L(p.title))}</span><span class="tiny muted">${p.n}</span></a>`).join('')}
        <div class="row-tools">
          <button class="btn ghost sm" data-lang-toggle>${I.globe} ${(window.LOCALES.find(x => x.code === S.locale) || {}).label || 'فارسی'}</button>
          <button class="btn ghost sm" data-theme-toggle>${S.theme === 'dark' ? I.sun : I.moon} ${t('theme')}</button>
          <button class="btn ghost sm" data-cart-open>${I.cart} ${t('cart')}</button>
          <button class="btn ghost sm" data-join>${I.user} ${t('login')}</button>
        </div>
        </div>
        <a href="#/works" data-drawer-close><span>${t('nav_works')}</span><span class="tiny muted">09</span></a>
        <a href="#/membership" data-drawer-close><span>${t('members_t')}</span><span class="tiny muted">10</span></a>
        <a href="#/admin" data-drawer-close><span>${isRTL() ? 'پنل داده' : 'Data panel'}</span><span class="tiny muted">11</span></a>
        <div class="ttl tiny muted" style="margin-top:20px;letter-spacing:.16em;text-transform:uppercase">${t('lang')} · ${t('currency')}</div>
        <div data-lang-chips style="margin-top:8px;display:flex;flex-wrap:wrap;gap:6px">${window.LOCALES.map(l => `<button class="chip" data-set-locale="${l.code}" aria-pressed="${l.code === S.locale}">${l.label}</button>`).join('')}
          <span style="width:100%;height:0"></span>
          ${[['IRR', isRTL() ? 'تومان' : 'toman'], ['USD', 'USD'], ['EUR', 'EUR'], ['AED', 'AED']].map(([c, lb2]) => `<button class="chip" data-set-currency="${c}" aria-pressed="${S.currency === c}">${lb2}</button>`).join('')}
        </div>
      </div></div>`);
      document.body.appendChild(d);
      d.addEventListener('click', ev => { if (ev.target.closest('[data-drawer-close]') || ev.target.classList.contains('drawer-bd')) d.remove(); });
      return;
    }
    if (closest('[data-mega-toggle]')) {
      e.preventDefault();
      const m = qs('#mega-panel');
      if (qs('#mega')) { qs('#mega').remove(); }
      else { const holder = el('<div id="mega"></div>'); holder.innerHTML = megaMenu(); qs('#mega').replaceWith(holder); }
      return;
    }
    if (closest('a[href^="#/"]')) { setTimeout(() => { const m = qs('#mega'); if (m && m.innerHTML) m.innerHTML = ''; }, 30); }

    /* works page filters */
    if (closest('[data-cat]')) { state.works.category = closest('[data-cat]').dataset.cat; state.works.page = 1; qsa('[data-cat]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cat === state.works.category))); mountWorks(); return; }
    if (closest('[data-page]')) { state.works.page = Math.max(1, +closest('[data-page]').dataset.page); mountWorks(); window.scrollTo({ top: 220, behavior: 'smooth' }); return; }
    if (closest('[data-clear-filters]')) { state.works = { category: 'all', status: 'all', sort: 'curated', q: '', page: 1 }; rerender(); return; }

    /* add to cart */
    if (closest('[data-add-product]')) { addProductFromBtn(closest('[data-add-product]')); return; }
    if (closest('[data-add-work]')) {
      const b = closest('[data-add-work]');
      addToCart({ id: b.dataset.addWork, name: { fa: b.dataset.name, en: b.dataset.name, [S.locale]: b.dataset.name }, price: +b.dataset.price, currency: b.dataset.cur, img: b.dataset.img, kind: 'work' });
      return;
    }
    if (closest('[data-qty]')) {
      const b = closest('[data-qty]'), it = S.cart.find(i => i.id === b.dataset.id);
      if (it) { it.qty += +b.dataset.qty; if (it.qty < 1) S.cart = S.cart.filter(i => i !== it); S.saveCart(); paintCartCount(); renderCart(); }
      return;
    }
    if (closest('[data-remove]')) { S.cart = S.cart.filter(i => i.id !== closest('[data-remove]').dataset.remove); S.saveCart(); paintCartCount(); renderCart(); return; }
    if (closest('[data-checkout]')) { if (S.cart.length) checkout(); return; }

    /* modals */
    if (closest('[data-inquire]')) {
      const id = closest('[data-inquire]').dataset.inquire;
      const w = (DATA.worksAll || DATA.works).find(x => x.id === id);
      inquiryModal(w); return;
    }
    if (closest('[data-book]')) { bookingModal(closest('[data-book]').dataset.book); return; }
    if (closest('[data-viewroom]')) { viewRoomModal(closest('[data-viewroom]').dataset.title); return; }
    if (closest('[data-tour]')) { tourModal(); return; }
    if (closest('[data-loan]')) { inquiryModal(null); return; }
    if (closest('[data-join-plan]')) { joinModal(closest('[data-join-plan]').dataset.joinPlan); return; }
    if (closest('[data-apply-artist]')) { inquiryModal(null); return; }
    if (closest('[data-bid]')) { inquiryModal((DATA.worksAll || DATA.works).find(x => x.id === closest('[data-bid]').dataset.bid)); return; }
    if (closest('[data-valuation]') || closest('[data-valuation-full]')) { location.hash = '#/market'; return; }
    if (closest('[data-share]')) {
      const url = location.href;
      if (navigator.share) navigator.share({ title: document.title, url }).catch(() => {});
      else { navigator.clipboard && navigator.clipboard.writeText(url); toast(isRTL() ? 'لینک کپی شد' : 'Link copied'); }
      return;
    }
    if (closest('[data-print]')) { window.print(); return; }
    if (closest('[data-zoom]')) { const im = qs('.work-img'); if (im) im.classList.toggle('zoom'); return; }
    if (closest('[data-heritage-open]')) { e.preventDefault(); heritageModal(closest('[data-heritage-open]').dataset.heritageOpen); return; }

    /* shop filters */
    if (closest('[data-product-cat]')) {
      const c = closest('[data-product-cat]').dataset.productCat;
      qsa('[data-product-cat]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.productCat === c)));
      qsa('#shop-grid [data-pcat]').forEach(card => card.classList.toggle('hide', c !== 'all' && card.dataset.pcat !== c));
      return;
    }
    if (closest('[data-jtag]')) {
      const g = closest('[data-jtag]').dataset.jtag;
      qsa('[data-jtag]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.jtag === g)));
      qsa('#journal-grid [data-jcat]').forEach(card => card.classList.toggle('hide', g !== 'all' && card.dataset.jcat !== g));
      return;
    }
    if (closest('[data-expert-filter]')) {
      const f = closest('[data-expert-filter]');
      const active = f.getAttribute('aria-pressed') === 'true';
      qsa('[data-expert-filter]').forEach(b => b.setAttribute('aria-pressed', 'false'));
      f.setAttribute('aria-pressed', String(!active));
      qsa('#experts-grid [data-field]').forEach(card => card.classList.toggle('hide', !active && card.dataset.field !== f.dataset.expertFilter));
      return;
    }

    /* newsletter */
    if (closest('[data-news-submit]')) {
      const input = closest('[data-news-submit]').parentElement.querySelector('input');
      try { await api('/api/subscribe', { method: 'POST', body: JSON.stringify({ email: input.value, locale: S.locale }) }); toast(t('subscribed')); input.value = ''; }
      catch (err) { toast(t('form_err'), 'err'); }
      return;
    }
    if (closest('[data-admin-refresh]')) { mountAdmin(); return; }

    /* print form */
    if (closest('#print-form button[type=submit]')) { /* handled by submit */ }
  });

  document.addEventListener('input', debounce(e => {
    if (e.target.matches('[data-filter-search]')) { state.works.q = e.target.value; state.works.page = 1; mountWorks(); }
    if (e.target.matches('[data-heritage-search]')) {
      const q = e.target.value.toLowerCase();
      qsa('#heritage-grid [data-hsearch]').forEach(c => c.classList.toggle('hide', q && !c.dataset.hsearch.includes(q)));
    }
  }, 240));

  document.addEventListener('change', e => {
    if (e.target.matches('[data-filter-sort]')) { state.works.sort = e.target.value; state.works.page = 1; mountWorks(); }
    if (e.target.matches('[data-filter-status]')) { state.works.status = e.target.value; state.works.page = 1; mountWorks(); }
  });

  document.addEventListener('submit', async e => {
    if (e.target.id === 'print-form') {
      e.preventDefault();
      const f = e.target;
      try {
        const r = await api('/api/inquiries', { method: 'POST', body: JSON.stringify({ name: f.name.value, email: f.email.value, type: 'print_studio', subject: f.service.value, message: f.message.value }) });
        toast(t('form_ok') + ' ' + r.id); f.reset();
      } catch (err) { toast(t('form_err'), 'err'); }
    }
  });

  document.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); searchOverlay(); }
    if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement.tagName)) { e.preventDefault(); searchOverlay(); }
    if (e.key === 'Escape') { closeSearch(); closeModal(); const c = qs('.cart-drawer.open'); if (c) { c.classList.remove('open'); document.body.style.overflow = ''; } qsa('.pop.lang').forEach(p => p.remove()); qsa('.drawer').forEach(d => d.remove()); }
  });

  /* scroll progress + header shadow */
  function progress() {
    const bar = qs('.progress') || el('<div class="progress"></div>');
    if (!bar.parentElement) document.body.appendChild(bar);
    const h = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.width = (h > 0 ? (window.scrollY / h) * 100 : 0) + '%';
    const hd = qs('#hdr'); if (hd) hd.classList.toggle('scrolled', window.scrollY > 8);
  }
  window.addEventListener('scroll', progress, { passive: true });

  /* ---------- heritage modal ---------- */
  function heritageModal(id) {
    const h = DATA.heritage.find(x => x.id === id); if (!h) return;
    modal({ title: L(h.title), wide: true, body: `<div class="grid" style="grid-template-columns:1fr 1fr;gap:20px">
      <img src="${h.img}" alt="" style="width:100%;border-radius:12px;border:1px solid var(--line)">
      <div class="stack">
        <span class="chip gold">${esc(h.origin)} · ${esc(h.period)}</span>
        <dl class="spec" style="border:0;padding:0">
          <dt>${t('spec_medium')}</dt><dd>${esc(h.medium)}</dd>
          <dt>${t('provenance')}</dt><dd>${esc(h.provenance)}</dd>
          <dt>${isRTL() ? 'شمارهٔ اموال' : 'Accession'}</dt><dd class="ltr">${esc(h.accession)}</dd>
          <dt>${t('metadata')}</dt><dd class="num">${h.metadataFields}</dd>
          <dt>${isRTL() ? 'وضعیت' : 'Status'}</dt><dd>${t(h.status === 'restoring' ? 'restoring' : 'documented')}</dd>
        </dl>
        <div class="ok-box" style="font-size:12.5px">${isRTL() ? 'این رکورد با استاندارد Dublin Core و سازگار با IIIF ارائه شده است؛ برای پژوهشگران قابل استناد است.' : 'This record follows Dublin Core and is IIIF-compatible; citable for researchers.'}</div>
        <button class="btn btn-primary" data-loan>${isRTL() ? 'درخواست دسترسی پژوهشگر' : 'Researcher access request'}</button>
      </div></div>` });
  }

  /* ============================================================ locale + render */
  function changeLocale(code) {
    S.setLocale(code);
    document.documentElement.lang = code;
    document.documentElement.dir = window.I18N.dir(code);
    S.saveCart();
    paintShell();
    navigate();
    toast((window.LOCALES.find(l => l.code === code) || {}).label || code, 'ok', 1600);
  }

  function paintShell() {
    document.documentElement.lang = S.locale;
    document.documentElement.dir = dir();
    document.documentElement.dataset.theme = S.theme;
    qs('#app').innerHTML = `${masthead()}
      ${header()}
      <main id="main"></main>
      ${footer()}
      ${mobileDock()}
      ${demoBar()}`;
    paintCartCount();
    qsa('[data-nav]').forEach(a => a.classList.toggle('active', '/' + a.dataset.nav === currentPath()));
  }

  function rerender() { paintShell(); navigate(); if (qs('.cart-drawer.open')) renderCart(); }

  /* ============================================================ boot */
  async function boot() {
    document.documentElement.dataset.theme = S.theme;
    document.documentElement.lang = S.locale;
    document.documentElement.dir = dir();
    try {
      DATA = await api('/api/bootstrap');
      const all = await api('/api/works?per=48&page=1');
      DATA.worksAll = all.items;
      // full set for detail pages & related
      const all2 = await api('/api/works?per=48&page=2'); DATA.worksAll = DATA.worksAll.concat(all2.items);
      const all3 = await api('/api/works?per=48&page=3'); DATA.worksAll = DATA.worksAll.concat(all3.items);
      window.DATA = DATA;            /* برای جست‌وجوی محلی و دیباگ */
    } catch (e) {
      qs('#app').innerHTML = `<div style="padding:60px;text-align:center;font-family:sans-serif"><h2>ARTORA</h2><p>${isRTL() ? 'خطا در اتصال به سرور دمو.' : 'Could not reach the demo API.'}</p></div>`;
      return;
    }
    paintShell();
    navigate();
    window.addEventListener('hashchange', () => navigate());
    window.addEventListener('resize', debounce(() => { qsa('.pop.lang').forEach(p => p.remove()); }, 200));
    track('session_start', '/');
    /* welcome is a quiet line inside the header, not a toast — nothing floats over the atrium */
    const hint = qs('[data-welcome]');
    if (hint) { hint.classList.add('show'); setTimeout(() => hint.classList.remove('show'), 9000); }
    /* prefetch a couple of images for the hero */
    ['img/site/gallery.webp'].forEach(s => { const i = new Image(); i.src = s; });
  }

  window.UI.rerender = rerender;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
