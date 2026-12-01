/* SentriX: shared behaviour (menu, reveal, forms, video slots) */
(function () {
  document.documentElement.classList.add('js');

  // light / dark theme switch (light is the default)
  var tbtn = document.querySelector('[data-theme-toggle]');
  function syncTheme() {
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    if (tbtn) { tbtn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme'); tbtn.setAttribute('aria-pressed', dark ? 'true' : 'false'); }
    var meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.setAttribute('content', dark ? '#06101D' : '#F6F9FC');
  }
  if (tbtn) tbtn.addEventListener('click', function () {
    var dark = document.documentElement.getAttribute('data-theme') !== 'dark';
    if (dark) document.documentElement.setAttribute('data-theme', 'dark'); else document.documentElement.removeAttribute('data-theme');
    try { localStorage.setItem('sentrix-theme', dark ? 'dark' : 'light'); } catch (e) {}
    syncTheme();
  });
  syncTheme();

  // mobile menu
  var head = document.querySelector('.site-head');
  var btn = document.querySelector('.menu-btn');
  if (head && btn) {
    btn.addEventListener('click', function () {
      var open = head.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && head.classList.contains('open')) { head.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); btn.focus(); }
    });
  }

  // reveal on scroll (content is visible without JS)
  var els = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    els.forEach(function (el) { io.observe(el); });
  } else els.forEach(function (el) { el.classList.add('in'); });

  // year
  document.querySelectorAll('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });

  // video slots: paste a YouTube link into data-youtube and the player appears
  document.querySelectorAll('[data-youtube]').forEach(function (slot) {
    var url = slot.getAttribute('data-youtube').trim();
    if (!url) return;
    var m = url.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([A-Za-z0-9_-]{11})/);
    if (!m) return;
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + m[1] + '?rel=0';
    f.title = slot.getAttribute('data-title') || 'SentriX demo video';
    f.loading = 'lazy';
    f.allow = 'accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    f.allowFullscreen = true;
    slot.innerHTML = '';
    slot.appendChild(f);
  });

  // result rings and bars grow in once when they scroll into view
  var grows = document.querySelectorAll('[data-grow]');
  if (grows.length && 'IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    var gio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { requestAnimationFrame(function () { en.target.classList.remove('pre'); }); gio.unobserve(en.target); }
      });
    }, { threshold: 0.35 });
    grows.forEach(function (g) {
      var r = g.getBoundingClientRect();
      if (r.top < window.innerHeight && r.bottom > 0) return;   // already on screen: show as is
      g.classList.add('pre'); gio.observe(g);
    });
  }

  // screenshots: the dot (or the picture) opens it full size in the same frame
  var shots = document.querySelectorAll('figure.shot');
  if (shots.length && window.HTMLDialogElement) {
    var box = document.createElement('dialog');
    box.className = 'lightbox';
    box.setAttribute('aria-label', 'Full-size screenshot');
    document.body.appendChild(box);
    var opener = null;
    var close = function () { if (box.open) box.close(); };
    box.addEventListener('close', function () {
      document.documentElement.classList.remove('lb-open');
      box.innerHTML = '';
      if (opener) opener.focus();
    });
    box.addEventListener('click', function (e) { if (e.target === box || e.target.closest('.shot__zoom') || e.target.tagName === 'IMG') close(); });
    var open = function (fig, from) {
      opener = from;
      var copy = fig.cloneNode(true);
      var img = copy.querySelector('img');
      img.removeAttribute('loading'); img.removeAttribute('width'); img.removeAttribute('height');
      var b = copy.querySelector('.shot__zoom');
      b.setAttribute('aria-label', 'Close full-size view'); b.title = 'Close';
      b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>';
      box.appendChild(copy);
      document.documentElement.classList.add('lb-open');
      box.showModal();
      b.focus();
    };
    shots.forEach(function (fig) {
      var b = fig.querySelector('.shot__zoom');
      var img = fig.querySelector('img');
      if (b) b.addEventListener('click', function () { open(fig, b); });
      if (img) img.addEventListener('click', function () { open(fig, b); });
    });
  }

  // contact form
  var form = document.querySelector('[data-contact]');
  if (form) {
    var status = form.querySelector('.form-status');
    function check(field) {
      var input = field.querySelector('input,textarea,select');
      if (!input) return true;
      var ok = input.checkValidity();
      field.classList.toggle('invalid', !ok);
      input.setAttribute('aria-invalid', ok ? 'false' : 'true');
      return ok;
    }
    form.querySelectorAll('.field').forEach(function (f) {
      var input = f.querySelector('input,textarea,select');
      if (input) input.addEventListener('blur', function () { if (input.value) check(f); });
      if (input) input.addEventListener('input', function () { if (f.classList.contains('invalid')) check(f); });
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var fields = form.querySelectorAll('.field');
      var first = null;
      fields.forEach(function (f) { if (!check(f) && !first) first = f; });
      if (first) { first.querySelector('input,textarea,select').focus(); return; }
      var to = form.getAttribute('data-to');
      var submit = form.querySelector('[type=submit]');
      submit.disabled = true; submit.textContent = 'Sending…';
      status.className = 'form-status';
      var data = new FormData(form);
      var picks = data.getAll('interest');
      data.delete('interest');
      if (picks.length) data.append('interest', picks.join(', '));
      fetch(form.getAttribute('action'), {
        method: 'POST', headers: { 'Accept': 'application/json' }, body: data
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok || j.success !== true) throw new Error((j.body && j.body.message) || j.message || ('HTTP ' + r.status));
        });
      })
        .then(function () {
          status.className = 'form-status ok';
          status.textContent = 'Thank you. Your request reached the SentriX team, and we will reply by email.';
          form.reset();
        })
        .catch(function (err) {
          if (window.console) console.warn('Contact form:', err && err.message);
          status.className = 'form-status bad';
          status.textContent = 'The message could not be sent. Please email us directly at ' + to + '.';
        })
        .finally(function () { submit.disabled = false; submit.textContent = 'Send request'; });
    });
  }
})();
