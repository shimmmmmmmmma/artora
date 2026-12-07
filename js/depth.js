/* ============================================================================
   ARTORA — depth: چرخش سه‌بعدی ملایم کارت‌ها + بازتاب نور با اشارهٔ ماوس
   بدون کتابخانه. فقط روی دستگاه‌های دقیق (ماوس) و بدون prefers-reduced-motion.
   ========================================================================= */
(function () {
  if (!window.matchMedia) return;
  var fine = window.matchMedia('(pointer:fine)').matches;
  var calm = window.matchMedia('(prefers-reduced-motion:reduce)').matches;
  if (!fine || calm) return;

  var MAX = 5.5;                 /* درجه — بیشتر از این «اسباب‌بازی» می‌شود */
  var bound = new WeakSet();
  var raf = 0, last = null;

  function onMove(e) {
    last = e;
    if (raf) return;
    raf = requestAnimationFrame(apply);
  }
  function apply() {
    raf = 0;
    var e = last; if (!e) return;
    var card = e.target.closest && e.target.closest('.art-card,.artist-card,.plan,.fx-panel');
    if (!card) return;
    var r = card.getBoundingClientRect();
    if (!r.width) return;
    var px = (e.clientX - r.left) / r.width;
    var py = (e.clientY - r.top) / r.height;
    card.style.setProperty('--ry', ((px - 0.5) * MAX * 2).toFixed(2) + 'deg');
    card.style.setProperty('--rx', ((0.5 - py) * MAX * 2).toFixed(2) + 'deg');
    card.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
    card.style.setProperty('--my', (py * 100).toFixed(1) + '%');
    /* پارالاکس داخل قاب: تصویر کمی مخالف اشاره می‌لغزد */
    var img = card.querySelector('.px > img, .frame img, .ph img');
    if (img) {
      img.style.setProperty('--pxx', ((0.5 - px) * 12).toFixed(2) + 'px');
      img.style.setProperty('--pxy', ((0.5 - py) * 12).toFixed(2) + 'px');
    }
  }
  function reset(e) {
    var card = e.target.closest && e.target.closest('.art-card,.artist-card,.plan,.fx-panel');
    if (!card) return;
    card.style.setProperty('--ry', '0deg');
    card.style.setProperty('--rx', '0deg');
    var im = card.querySelector('.px > img, .frame img, .ph img');
    if (im) { im.style.setProperty('--pxx', '0px'); im.style.setProperty('--pxy', '0px'); }
  }

  function bind(root) {
    (root || document).querySelectorAll('.art-card,.artist-card,.plan,.fx-panel').forEach(function (el) {
      if (bound.has(el)) return;
      bound.add(el);
      el.classList.add('tilt');
      var fr = el.querySelector('.frame, .ph, .post-img, .figure-stack');
      if (fr && fr.querySelector('img')) fr.classList.add('px');
      el.addEventListener('pointerenter', function () { el.style.willChange = 'transform'; });
      el.addEventListener('pointerleave', function () { el.style.willChange = ''; });
    });
  }
  document.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('pointerout', reset, { passive: true });
  document.addEventListener('DOMContentLoaded', function () { bind(document); });
  document.addEventListener('artora:navigate', function (e) { bind((e.detail && e.detail.main) || document); });
  /* هر بار محتوای اصلی عوض شد (SPA)، کارت‌های تازه را وصل کن */
  var main = document.getElementById('main');
  if (main) new MutationObserver(function () { bind(main); }).observe(main, { childList: true, subtree: true });
  window.setTimeout(function () { bind(document); }, 800);

  /* ---- پارالاکس اسکرول: جابه‌جایی بسیار ملایم تصویر داخل قاب ---- */
  var frames = [];
  var collect = function (root) {
    frames = [].slice.call((root || document).querySelectorAll('.px, .art-card .frame, .artist-card .ph, .figure-stack, .work-img'));
  };
  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      var vh = window.innerHeight;
      for (var i = 0; i < frames.length; i++) {
        var el = frames[i];
        var r = el.getBoundingClientRect();
        if (r.bottom < -80 || r.top > vh + 80) continue;
        var img = el.querySelector('img');
        if (!img) continue;
        var prog = (r.top + r.height / 2 - vh / 2) / vh;      /* -1 … 1 */
        var shift = Math.max(-10, Math.min(10, prog * -12));
        img.style.setProperty('--pxy', shift.toFixed(2) + 'px');
        img.style.setProperty('--psc', (1.055 + Math.abs(prog) * 0.012).toFixed(3));
      }
    });
  }
  document.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('artora:navigate', function () { collect(); onScroll(); });
  if (main) new MutationObserver(function () { collect(); }).observe(main, { childList: true, subtree: true });
  window.setTimeout(function () { collect(); onScroll(); }, 900);
})();
