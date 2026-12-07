/* ARTORA — UI toolkit: state, DOM helpers, icons, toasts, modals, cart, formatting */
(function () {
  'use strict';

  /* ---------- state ---------- */
  const LS = {
    get(k, d) { try { const v = localStorage.getItem('artora:' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('artora:' + k, JSON.stringify(v)); } catch (e) {} }
  };

  const S = {
    locale: LS.get('locale', 'fa'),
    theme: LS.get('theme', 'dark'),
    currency: LS.get('currency', 'IRR'),   // toman is the default display currency
    cart: LS.get('cart', []),
    data: null,
    rates: { USD: 1, EUR: 0.92, AED: 3.67, IRR: 920000 },
    lastFocus: null
  };

  S.saveCart = () => LS.set('cart', S.cart);
  /* one-time migration: users who saved the old 'auto' mode now get toman */
  if (S.currency === 'auto') { S.currency = 'IRR'; LS.set('currency', 'IRR'); }
  S.setLocale = l => { S.locale = l; LS.set('locale', l); };
  S.setTheme = t => { S.theme = t; LS.set('theme', t); document.documentElement.dataset.theme = t; };
  S.setCurrency = c => { S.currency = c; LS.set('currency', c); };

  /* ---------- i18n shortcuts ---------- */
  const t = k => window.I18N.t(S.locale, k);
  const L = o => window.pick(o, S.locale);
  const dir = () => window.I18N.dir(S.locale);
  const isRTL = () => dir() === 'rtl';

  /* ---------- money ---------- */
  const curOf = w => (S.currency === 'auto' ? (w.currency || 'USD') : S.currency);
  const DOC_LANG = () => S.locale || 'fa';
  const SYM = { USD: '$', EUR: '€', AED: 'AED ' };
  const AR_DIGITS = '\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669';
  const localizeDigits = (str, locale) => locale === 'ar'
    ? str.replace(/[0-9]/g, d => AR_DIGITS[+d])
    : str;
  /* format only — amount is already in `currency`.
     IRR is displayed in toman: full grouped figure in Persian, compact in Latin. */
  function money(amount, currency) {
    const c = currency || 'USD';
    if (c === 'IRR') {
      const toman = Math.round(amount / 10);
      const faLike = isRTL();
      if (faLike) {
        const loc = DOC_LANG() === 'ar' ? 'ar-EG' : 'fa-IR';
        const grouped = toman.toLocaleString(loc, { maximumFractionDigits: 0 });
        return grouped + ' تومان';
      }
      if (toman >= 1e9) return (toman / 1e9).toFixed(2) + 'B toman';
      if (toman >= 1e6) return (toman / 1e6).toFixed(1) + 'M toman';
      return toman.toLocaleString('en-US') + ' toman';
    }
    const n = Math.round(amount).toLocaleString('en-US', { maximumFractionDigits: 0 });
    return localizeDigits((SYM[c] || '') + n, DOC_LANG());
  }
  const toUSD = (v, c) => c === 'EUR' ? v / 0.92 : c === 'AED' ? v / 3.67 : c === 'IRR' ? v / 920000 : v;
  /* price in native currency → active display currency (converted once) */
  function displayPrice(amount, nativeCurrency) {
    const native = nativeCurrency || 'USD';
    const target = S.currency === 'auto' ? native : (S.currency || 'IRR');
    if (target === native) return money(amount, native);
    return money(toUSD(amount, native) * (S.rates[target] || 1), target);
  }
  const priceOf = w => displayPrice(w.price, w.currency);

  /* compact form for narrow captions: «۱٫۱۶ میلیارد تومان» */
  function priceCompact(amount, nativeCurrency) {
    const native = nativeCurrency || 'USD';
    const target = S.currency === 'auto' ? native : (S.currency || 'IRR');
    const value = target === native ? amount : toUSD(amount, native) * (S.rates[target] || 1);
    if (target === 'IRR') {
      /* milliyard ("میلیارد") reads better than "۱٬۱۶ میلیارد" in tiny collage captions */
      const toman = Math.round(value / 10);
      const loc = DOC_LANG() === 'ar' ? 'ar-EG' : (isRTL() ? 'fa-IR' : 'en-US');
      const unit = DOC_LANG() === 'ar' ? 'مليار' : (isRTL() ? 'میلیارد' : 'B');
      if (toman >= 1e9) {
        const v = (toman / 1e9).toLocaleString(loc, { maximumFractionDigits: 1 });
        return v + (isRTL() ? ' ' + unit + ' تومان' : 'B toman');
      }
      return toman.toLocaleString(loc, { notation: 'compact', maximumFractionDigits: 2 }) + (isRTL() ? ' تومان' : ' toman');
    }
    return money(value, target);
  }

  /* split halves so cards can stack "number" over "unit" without truncation */
  function priceParts(amount, nativeCurrency) {
    const native = nativeCurrency || 'USD';
    const target = S.currency === 'auto' ? native : (S.currency || 'IRR');
    const value = target === native ? amount : toUSD(amount, native) * (S.rates[target] || 1);
    if (target === 'IRR') {
      const toman = Math.round(value / 10);
      const loc = DOC_LANG() === 'ar' ? 'ar-EG' : (isRTL() ? 'fa-IR' : 'en-US');
      return { num: toman.toLocaleString(loc, { maximumFractionDigits: 0 }), unit: isRTL() ? 'تومان' : 'toman', cur: 'IRR' };
    }
    const loc = DOC_LANG() === 'ar' ? 'ar-EG' : 'en-US';
    return { num: Math.round(value).toLocaleString(loc, { maximumFractionDigits: 0 }), unit: target, cur: target };
  }
  function num(n) { return Number(n).toLocaleString(isRTL() ? 'fa-IR' : 'en-US'); }
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const qs = (sel, el) => (el || document).querySelector(sel);
  const qsa = (sel, el) => Array.from((el || document).querySelectorAll(sel));
  const el = (html) => { const t2 = document.createElement('template'); t2.innerHTML = html.trim(); return t2.content.firstElementChild; };
  const debounce = (fn, ms = 220) => { let id; return (...a) => { clearTimeout(id); id = setTimeout(() => fn(...a), ms); }; };

  /* ---------- icons (inline svg, currentColor) ---------- */
  const I = {
    arrow: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    arrowL: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>',
    search: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/></svg>',
    globe: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9S14.5 18.4 12 21c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3z"/></svg>',
    cart: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h2l2.4 11.4a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.6L21 8H6"/><circle cx="10" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/></svg>',
    user: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c1.2-3.6 4-5.4 7.5-5.4S18.3 16.4 19.5 20"/></svg>',
    sun: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/></svg>',
    moon: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>',
    close: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    menu: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M3 7h18M3 12h18M3 17h18"/></svg>',
    check: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>',
    verified: '<svg class="verified" viewBox="0 0 24 24" fill="currentColor"><path d="M12 1.8l2.5 2.1 3.2-.3.9 3.1 2.7 1.8-1.3 3 .9 3.1-2.9 1.6-1.5 2.9-3.2-.5L12 22.2l-2.4-1.9-3.2.5-1.5-2.9-2.9-1.6.9-3.1L1.6 8.5l2.7-1.8.9-3.1 3.2.3z"/><path d="M8 12.4l2.6 2.6 5-5.4" stroke="#F5F0E6" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    plus: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    shield: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v6c0 4.2-3 7.5-7 9-4-1.5-7-4.8-7-9V6z"/><path d="M9 12l2 2 4-4"/></svg>',
    truck: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7h10v9H3zM13 10h4l3 3v3h-7z"/><circle cx="7" cy="18.5" r="1.5"/><circle cx="17" cy="18.5" r="1.5"/></svg>',
    cert: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12v12l-6 3-6-3z"/><path d="M9 9h6M9 12h4"/></svg>',
    star: '<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z"/></svg>',
    play: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5l12 7-12 7z"/></svg>',
    zoom: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6M8 11h6M11 8v6"/></svg>',
    filter: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 6h16M7 12h10M10 18h4"/></svg>',
    home: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11l8-7 8 7v8a1.6 1.6 0 0 1-1.6 1.6H5.6A1.6 1.6 0 0 1 4 19z"/><path d="M9.6 20.6V14h4.8v6.6"/></svg>',
    grid: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/></svg>',
    chart: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19V5M4 19h16"/><path d="M8 15l3.5-4 3 2.6L20 7.5"/></svg>',
    logo: '<svg width="26" height="26" viewBox="0 0 100 100" aria-hidden="true"><path d="M22 78 L50 20 L78 78 Z" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="50" cy="63" r="3.6" fill="currentColor"/></svg>'
  };

  /* ---------- toast ---------- */
  /* GitHub Pages build has no server: say so once, honestly, on the first save. */
  function staticNotice() {
    try {
      if (!window.ARTORA_STATIC || localStorage.getItem('artora:static-notice') === '1') return;
      localStorage.setItem('artora:static-notice', '1');
      setTimeout(() => toast(S.locale === 'fa'
        ? 'نسخهٔ گیت‌هاب استاتیک است: فرم‌ها فقط در همین مرورگر ذخیره می‌شوند. (دموی سروری، ثبت‌ها را واقعی ذخیره می‌کند.)'
        : 'This GitHub build is static: entries are saved in this browser only. (The hosted demo persists them on the server.)', 'info', 6000), 700);
    } catch (e) {}
  }

  function toast(msg, kind = 'ok', ms = 3800) {
    staticNotice();
    let box = qs('.toasts');
    if (!box) { box = el('<div class="toasts" role="status" aria-live="polite"></div>'); document.body.appendChild(box); }
    const ic = kind === 'ok' ? I.check : kind === 'err' ? I.close : I.arrow;
    const node = el(`<div class="toast ${kind}"><span style="color:var(--gold);flex:none">${ic}</span><span>${msg}</span></div>`);
    box.appendChild(node);
    setTimeout(() => { node.style.opacity = '0'; node.style.transform = 'translateY(10px)'; node.style.transition = 'all .3s'; setTimeout(() => node.remove(), 320); }, ms);
  }

  /* ---------- modal ---------- */
  function modal({ title, body, wide }) {
    closeModal();
    const node = el(`<div class="modal open" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="modal-bd" data-close></div>
      <div class="modal-panel" style="${wide ? 'width:min(860px,100%)' : ''}">
        <div class="modal-hd"><strong style="font-weight:500">${esc(title)}</strong><button class="icon-btn" data-close aria-label="close">${I.close}</button></div>
        <div class="modal-bd-in">${body}</div>
      </div></div>`);
    document.body.appendChild(node);
    document.body.style.overflow = 'hidden';
    S.lastFocus = document.activeElement;
    node.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeModal(); });
    setTimeout(() => { const f = node.querySelector('input,select,textarea,button'); f && f.focus(); }, 80);
    return node;
  }
  function closeModal() {
    const m = qs('.modal.open'); if (!m) return;
    m.remove(); document.body.style.overflow = '';
    S.lastFocus && S.lastFocus.focus && S.lastFocus.focus();
  }

  /* ---------- cart ---------- */
  function cartCount() { return S.cart.reduce((s, i) => s + i.qty, 0); }
  function addToCart(item) {
    const found = S.cart.find(i => i.id === item.id);
    if (found) found.qty += 1; else S.cart.push({ ...item, qty: 1 });
    S.saveCart(); paintCartCount(); toast(`${esc(L(item.title))} — ${t('add_cart')}`);
    if (qs('.cart-drawer.open')) renderCart();
  }
  function paintCartCount() {
    qsa('[data-cart-count]').forEach(n => { const c = cartCount(); n.textContent = c; n.classList.toggle('hide', !c); });
  }

  /* ---------- api ---------- */
  async function api(path, opts) {
    const r = await fetch(path, Object.assign({ headers: { 'Content-Type': 'application/json' } }, opts || {}));
    if (!r.ok) throw new Error('api ' + r.status);
    return r.json();
  }
  function track(name, path) {
    fetch('/api/events', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, path: path || location.pathname, locale: S.locale }) }).catch(() => {});
  }

  /* ---------- misc ---------- */
  function statusChip(status) {
    const map = { available: 'ok', sold: 'muted', reserved: 'gold' };
    return `<span class="chip ${map[status] === 'gold' ? 'gold' : ''}" style="${status === 'sold' ? 'opacity:.65' : ''}">${status === 'available' ? '<i class="dot"></i>' : ''}${t(status)}</span>`;
  }
  function catLabel(c) { const k = 'cat_' + c; const v = window.I18N.t(S.locale, k); return v === k ? c : v; }
  /* نسخهٔ سبک: WebP + سایز کوچک (اگر موجود بود به jpg برمی‌گردد) */
  function webp(path) {
    if (!path || typeof path !== 'string') return path;
    if (!/\.jpe?g$/i.test(path)) return path;
    return path.replace(/\.jpe?g$/i, '.webp');
  }
  function thumbSrc(path) {
    if (!path) return path;
    /* thumbnails live beside the image: /img/works/s/<id>.webp */
    const dir = path.replace(/\/[^/]+$/, '/');
    const file = path.replace(/^.*\//, '');
    const stem = file.replace(/\.(jpe?g|png|webp)$/i, '');
    return (/\/s\/$/.test(dir) ? dir : dir + 's/') + stem + '.webp';
  }
  function imgSrc(work, small) {
    if (!work) return '';
    if (small) return thumbSrc(work.thumb || work.img);
    return webp(work.img || work.thumb);
  }

  window.UI = {
    S, t, L, dir, isRTL, money, displayPrice, priceParts, priceCompact, toUSD, priceOf, num, esc, localizeDigits, qs, qsa, el, debounce, I, toast, modal, closeModal,
    cartCount, addToCart, paintCartCount, api, track, statusChip, catLabel, imgSrc, webp, thumbSrc, LS,
    /* re-render hook set by app.js */
    rerender: () => {},
    go: (p) => { location.hash = '#' + p; }
  };
})();
