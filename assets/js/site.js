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
