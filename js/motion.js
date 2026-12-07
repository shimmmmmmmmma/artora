/* ARTORA — motion layer
   Built on two libraries with very large, very happy user bases:
     • GSAP 3 + ScrollTrigger + ScrollToPlugin  (github.com/greensock/GSAP — ~19k★)
     • Lenis                                    (github.com/darkroomengineering/lenis — ~13k★)
   Everything degrades gracefully: no library → the site keeps working, just without movement.
   Every effect respects prefers-reduced-motion and is skipped on small screens where it would cost more than it gives. */
(function () {
  'use strict';

  const G = window.gsap, L = window.Lenis;
  const hasGSAP = !!(G && window.ScrollTrigger);
  if (hasGSAP) G.registerPlugin(window.ScrollTrigger, window.ScrollToPlugin);
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isPhone = () => window.matchMedia('(max-width: 640px)').matches;
  const $ = (s, r) => Array.from((r || document).querySelectorAll(s));

  /* ------------------------------------------------------------------ Lenis */
  let lenis = null;
  function initSmoothScroll() {
    if (!L || reduced() || lenis) return;
    lenis = new L({ duration: 1.15, smoothWheel: true, wheelMultiplier: 1, touchMultiplier: 1.6, lerp: 0.09 });
    const raf = t => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
    /* the cart drawer / modals / search lock the page — Lenis has to obey that lock */
    const obs = new MutationObserver(() => {
      const locked = document.body.style.overflow === 'hidden' || $('.modal.open,.search-ov,.cart-drawer.open,.drawer.open').length > 0;
      if (locked) lenis.stop(); else lenis.start();
      if (locked) document.documentElement.classList.add('is-locked'); else document.documentElement.classList.remove('is-locked');
    });
    obs.observe(document.body, { attributes: true, childList: true, subtree: true, attributeFilter: ['style', 'class'] });
    /* the app resets scroll on route change; Lenis must not lag behind it */
    window.addEventListener('resize', () => lenis.resize());
  }

  /* ---------------------------------------------------- scene: the atrium */
  function heroScene() {
    const stage = document.querySelector('[data-fx-stage]');
    if (!stage) return;
    const cam = stage.querySelector('[data-fx-cam]');
    if (!cam) return;

    if (!hasGSAP) {                      /* no GSAP: plain intro, still lovely */
      $('.fx-title, .fx-lede, .fx-actions, .fx-stats, .fx-eyebrow', stage).forEach((el, i) => {
        el.style.transition = `opacity .8s ${i * 90}ms, transform .8s ${i * 90}ms`;
        el.style.opacity = '1'; el.style.transform = 'none';
      });
      return;
    }

    /* 1. the title rises out of the dark, letter by letter in spirit (line by line in practice) */
    const lines = $('.fx-title .l1, .fx-title .l2', stage);
    const head = $('.fx-eyebrow, .fx-lede, .fx-actions, .fx-stats', stage);
    const tl = G.timeline({ defaults: { ease: 'expo.out' } });
    tl.fromTo('.fx-eyebrow', { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 1.1 }, 0)
      .fromTo(lines, { autoAlpha: 0, y: 46, rotateX: -38, transformPerspective: 900 },
        { autoAlpha: 1, y: 0, rotateX: 0, duration: 1.5, stagger: 0.13 }, 0.1)
      .fromTo(head, { autoAlpha: 0, y: 26 }, { autoAlpha: 1, y: 0, duration: 1.15, stagger: 0.09 }, 0.55)
      .fromTo(cam, { autoAlpha: 0, scale: 0.86, y: 40 }, { autoAlpha: 1, scale: 1, y: 0, duration: 1.8 }, 0.25)
      .fromTo('.fx-panel', { autoAlpha: 0, filter: 'blur(14px)' }, { autoAlpha: 1, filter: 'blur(0px)', duration: 1.3, stagger: 0.045 }, 0.5);

    /* 2. the whole room parallaxes away as you leave the invitation */
    if (!reduced()) {
      G.to(cam, {
        yPercent: 16, scale: 0.94, ease: 'none',
        scrollTrigger: { trigger: stage, start: 'top bottom', end: 'bottom top', scrub: 0.6 }
      });
      G.to('.fx-title', {
        yPercent: -12, autoAlpha: 0.35, ease: 'none',
        scrollTrigger: { trigger: stage, start: 'top top', end: 'bottom top', scrub: 0.5 }
      });
    }
  }

  /* --------------------------------------------- section reveals (global) */
  function revealScene(root) {
    const items = $('.sec-head, .art-card, .pillar, .plan, .artist-card, .post, .post-row, .figure-stack, .float-card', root);
    if (!items.length) return;
    if (!hasGSAP || reduced()) { items.forEach(el => { el.style.opacity = '1'; el.style.transform = 'none'; }); return; }
    items.forEach(el => {
      if (el.dataset.mxDone) return;
      el.dataset.mxDone = '1';
      G.fromTo(el, { autoAlpha: 0, y: isPhone() ? 22 : 40 }, {
        autoAlpha: 1, y: 0, duration: 1.05, ease: 'expo.out',
        scrollTrigger: { trigger: el, start: 'top 92%', once: true }
      });
    });
  }

  /* ------------------------------------------ the artworks come forward */
  function cardDepth(root) {
    if (!hasGSAP || reduced()) return;
    $('.art-card .frame img', root).forEach(img => {
      if (img.dataset.mxTilt) return;
      img.dataset.mxTilt = '1';
      G.fromTo(img, { scale: 1.001 }, {
        scale: 1.06, ease: 'none',
        scrollTrigger: { trigger: img.closest('.art-card'), start: 'top bottom', end: 'bottom top', scrub: 0.8 }
      });
    });
  }

  /* -------------------------------------------- counters in the stats strip */
  function counters(root) {
    if (!hasGSAP) return;
    $('.fx-stats .v, .hero-stats .v, .band .v', root).forEach(el => {
      if (el.dataset.mxCount) return;
      const raw = el.textContent.trim();
      const digits = raw.replace(/[^\d۰-۹٫،,]/g, '');
      if (!digits) return;
      el.dataset.mxCount = '1';
      if (reduced()) return;
      const fa = /[\u06F0-\u06F9]/.test(raw);
      const clean = digits.replace(/[،,٫]/g, '');
      const target = parseInt(fa ? clean.replace(/[\u06F0-\u06F9]/g, d => String(d.charCodeAt(0) - 0x06F0)) : clean, 10);
      if (!target || target < 10) return;
      const obj = { n: 0 };
      G.to(obj, {
        n: target, duration: 2.1, ease: 'power2.out',
        scrollTrigger: { trigger: el, start: 'top 95%', once: true },
        onUpdate() {
          const v = Math.round(obj.n).toLocaleString(fa ? 'fa-IR' : 'en-US');
          el.textContent = raw.replace(digits, v);
        },
        onComplete() { el.textContent = raw; }
      });
    });
  }

  /* ------------------------------------- pointer spotlight on the big rooms */
  function spotlight(root) {
    if (!hasGSAP || reduced() || !window.matchMedia('(pointer:fine)').matches) return;
    $('.pillar', root).forEach(card => {
      if (card.dataset.mxSpot) return;
      card.dataset.mxSpot = '1';
      const glow = document.createElement('span');
      glow.className = 'mx-spot';
      glow.setAttribute('aria-hidden', 'true');
      card.appendChild(glow);
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect();
        G.to(glow, { opacity: 1, duration: 0.35, overwrite: true });
        G.to(glow, {
          x: e.clientX - r.left - 130, y: e.clientY - r.top - 130,
          duration: 0.7, ease: 'power2.out', overwrite: 'auto'
        });
      });
      card.addEventListener('pointerleave', () => G.to(glow, { opacity: 0, duration: 0.5 }));
    });
  }

  /* --------------------------------------------------- page-out transition */
  let transitioning = false;
  function pageTransition() {
    if (!hasGSAP || reduced()) return;
    const veil = document.createElement('div');
    veil.className = 'mx-veil';
    veil.setAttribute('aria-hidden', 'true');
    document.body.appendChild(veil);
    document.addEventListener('click', e => {
      const a = e.target.closest('a[href^="#/"], .art-card a, .pillar');
      if (!a || transitioning) return;
      const href = a.getAttribute('href') || '';
      if (!href.startsWith('#/')) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      transitioning = true;
      G.timeline()
        .set(veil, { display: 'block' })
        .fromTo(veil, { xPercent: 100 }, { xPercent: 0, duration: 0.42, ease: 'expo.inOut' })
        .to(veil, { xPercent: -100, duration: 0.5, ease: 'expo.inOut', delay: 0.06 })
        .set(veil, { display: 'none' })
        .call(() => { transitioning = false; });
    }, true);
  }

  /* ------------------------------------------------------------- bootstrap */
  function page(main, path) {
    if (window.ScrollTrigger) window.ScrollTrigger.getAll().forEach(t => { if (t.trigger && t.trigger !== document.body) t.kill(); });
    if (hasGSAP) G.set('.mx-revealed', { clearProps: 'all' });
    heroScene();
    revealScene(main || document);
    cardDepth(main || document);
    spotlight(main || document);
    counters(main || document);
    if (window.ScrollTrigger) window.ScrollTrigger.refresh();
    if (lenis && (!main || !main.querySelector('[data-fx-stage]'))) lenis.scrollTo(0, { immediate: true });
  }

  function boot() {
    initSmoothScroll();
    /* keep Lenis in step with the page lock done by modals/drawers (ui.js sets body.style.overflow) */
    if (lenis) {
      let wasLocked = false;
      window.setInterval(() => {
        const locked = document.body.style.overflow === 'hidden';
        if (locked === wasLocked) return;
        wasLocked = locked;
        if (locked) lenis.stop(); else lenis.start();
      }, 220);
    }
    pageTransition();
    page(document.querySelector('#main'), '/');
    window.addEventListener('load', () => { if (window.ScrollTrigger) window.ScrollTrigger.refresh(); });
    /* expose for the app router */
    window.MOTION = { page, lenis: () => lenis };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else setTimeout(boot, 0);
})();
