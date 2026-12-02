/* SentriX homepage: live inspection band.
   Items are replayed from the SentriX lab test set; each one stops at the engine
   that caught it in testing, or passes through to the network. */
(function () {
  var stage = document.querySelector('[data-stage]');
  if (!stage) return;
  var lanesEl = stage.querySelector('.lanes');
  var feed = stage.querySelector('.feed ol');
  var tip = stage.querySelector('.gate-tip');
  var gates = Array.prototype.slice.call(stage.querySelectorAll('.gate'));
  var laneEls = Array.prototype.slice.call(stage.querySelectorAll('.lane'));
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var ENGINE = ['SSL inspection', 'ClamAV', 'Fuzzy hash', 'DLP', 'ML engine'];
  // lane: 0 downloads, 1 uploads, 2 connections. stop: gate index that blocks, -1 = passes.
  var SCRIPT = [
    { lane: 0, label: 'eicar.com.txt', icon: 'malware', short: 'eicar.com', bad: true, stop: 1, tag: 'Blocked · ClamAV', log: ['Blocked', 'ClamAV · Eicar-Test-Signature'] },
    { lane: 2, label: 'HTTPS session · 192.168.3.60', icon: 'session', short: 'HTTPS session', stop: -1, log: ['Allowed', 'Normal user · web session'] },
    { lane: 1, label: 'payroll_november.pdf → chatgpt.com', icon: 'upload', short: 'payroll.pdf', bad: true, stop: 3, tag: 'Blocked · DLP · score 144', log: ['Blocked', 'DLP · IBAN ×18, CPR ×18 · score 144'] },
    { lane: 0, label: 'robots.txt', icon: 'file', short: 'robots.txt', stop: -1, log: ['Allowed', 'Download · clean'] },
    { lane: 2, label: 'SYN flood · 1,000 req/s', icon: 'flood', short: 'SYN flood', bad: true, stop: 4, tag: 'Blocked · SYN Flood', log: ['Blocked', 'ML engine · SYN Flood · auto-block'] },
    { lane: 0, label: 'agpl-3.0.txt (modified)', icon: 'malware', short: 'agpl-3.0.txt', bad: true, stop: 2, tag: 'Blocked · score 77', log: ['Blocked', 'Fuzzy hash · similarity 77 (limit 60)'] },
    { lane: 1, label: 'meeting-notes.docx → drive', icon: 'upload', short: 'notes.docx', stop: -1, log: ['Allowed', 'DLP · no sensitive data · score 0'] },
    { lane: 2, label: 'nmap -sS · ports 1–1000', icon: 'scan', short: 'port scan', bad: true, stop: 4, tag: 'Blocked · PortScan', log: ['Blocked', 'ML engine · PortScan · auto-block'] },
    { lane: 0, label: 'jquery.min.js', icon: 'file', short: 'jquery.js', stop: -1, log: ['Allowed', 'Download · clean'] },
    { lane: 1, label: 'proposal.pdf (Confidential)', icon: 'upload', short: 'proposal.pdf', stop: -1, alert: true, log: ['Alert', 'DLP · Confidential label · score 2'] },
    { lane: 2, label: 'UDP flood · 1,100 pkt/s', icon: 'flood', short: 'UDP flood', bad: true, stop: 4, tag: 'Blocked · UDP Flood', log: ['Blocked', 'ML engine · UDP Flood · auto-block'] },
    { lane: 2, label: 'SSH session · 192.168.3.60', icon: 'session', short: 'SSH session', stop: -1, log: ['Allowed', 'Normal user · SSH'] }
  ];

  // traffic icons (same set as the icon key under the band)
  function svg(d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  var DOC = '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>';
  var ICON = {
    file: svg(DOC),
    malware: svg('<rect x="8" y="8" width="8" height="11" rx="4"/><path d="M10 6.5 9 5M14 6.5 15 5M8 12H4M20 12h-4M8 16.5l-3 1.5M16 16.5l3 1.5M8.5 9.5 5.5 8M15.5 9.5l3-1.5M12 8v11"/>'),
    upload: svg(DOC + '<path d="M12 18v-6M9.5 14.5 12 12l2.5 2.5"/>'),
    flood: svg('<path d="M13 2 4.5 13.5H11L10 22l8.5-11.5H12z"/>'),
    scan: svg('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>'),
    session: svg('<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M7.5 9l3 2.5-3 2.5M12.5 14h4"/>'),
    shield: svg('<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M9.5 9.5l5 5M14.5 9.5l-5 5"/>')
  };

  // which gates inspect which lane
  var APPLIES = [[0, 1, 2], [0, 3], [4]];
  // travel direction per lane: downloads and connections come in from the internet (left to right),
  // uploads leave the network for the internet (right to left)
  var DIR = [1, -1, 1];

  function geom() {
    var r = lanesEl.getBoundingClientRect();
    var g0 = gates[0].getBoundingClientRect();
    var g4 = gates[4].getBoundingClientRect();
    var left = g0.left - r.left;
    var col = (g4.right - g0.left) / 5;
    return { w: r.width, left: left, col: col, end: left + col * 5 };
  }

  function makeTicks() {
    var g = geom();
    laneEls.forEach(function (lane, i) {
      lane.querySelectorAll('.tick').forEach(function (t) { t.remove(); });
      APPLIES[i].forEach(function (gi) {
        var t = document.createElement('span');
        t.className = 'tick';
        t.style.left = (g.left + g.col * gi) + 'px';
        lane.appendChild(t);
      });
    });
  }

  function clock(ago) {
    var d = new Date(Date.now() - (ago || 0) * 1000);
    return [d.getHours(), d.getMinutes(), d.getSeconds()].map(function (n) { return (n < 10 ? '0' : '') + n; }).join(':');
  }

  function log(item, ago) {
    var li = document.createElement('li');
    var cls = item.log[0] === 'Blocked' ? 'v--block' : item.log[0] === 'Alert' ? 'v--alert' : 'v--allow';
    li.innerHTML = '<span class="t"></span><span class="v ' + cls + '"></span><span class="d"></span>';
    li.querySelector('.t').textContent = clock(ago || 0);
    li.querySelector('.v').textContent = item.log[0] + (item.bad || item.alert ? '' : '');
    li.querySelector('.d').innerHTML = ICON[item.icon];
    li.querySelector('.d').appendChild(document.createTextNode(item.log[1]));
    feed.insertBefore(li, feed.firstChild);
    while (feed.children.length > 5) feed.removeChild(feed.lastChild);
  }

  function small() { return window.innerWidth < 720; }

  // where a packet stops: just inside the column of the engine that blocks it, on the side it arrives from
  function stopFor(item, w, g) {
    var d = DIR[item.lane], pad = Math.min(g.col * 0.5, w / 2 + 6);
    if (item.stop < 0) return d > 0 ? g.end + 60 : g.left - 60;
    return d > 0 ? g.left + g.col * item.stop + pad : g.left + g.col * (item.stop + 1) - pad;
  }

  function spawn(item) {
    var lane = laneEls[item.lane];
    var el = document.createElement('span');
    el.className = 'pkt' + (item.bad ? ' is-bad' : '');
    el.innerHTML = ICON[item.icon] + '<span></span>';
    el.querySelector('span').textContent = small() ? item.short : item.label;
    lane.appendChild(el);
    var g = geom();
    var w = el.offsetWidth;
    var d = DIR[item.lane];
    var startX = d > 0 ? g.left + w / 2 - 10 : g.end - w / 2 + 10;
    el.style.opacity = '0';
    return { item: item, el: el, x: startX, stopX: stopFor(item, w, g), w: w, dir: d, state: 'move', t: 0, speed: Math.max(70, g.w / 9) };
  }

  var live = [];
  var idx = 0;
  var last = 0;
  var spawnClock = 0;
  var running = false;
  var visible = true;

  function step(ts) {
    if (!running) return;
    var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0;
    last = ts;
    spawnClock -= dt;
    var g = geom();
    if (spawnClock <= 0) {
      var next = SCRIPT[idx % SCRIPT.length];
      var gap = Math.max(170, g.col * 1.6);
      var busy = live.some(function (p) { return p.item.lane === next.lane && p.state !== 'fade' && (p.state === 'held' || (p.dir > 0 ? p.x < g.left + gap : p.x > g.end - gap)); });
      if (busy) spawnClock = 0.25;
      else {
        live.push(spawn(next));
        idx++;
        spawnClock = small() ? 1.6 : 1.05;
      }
    }
    for (var i = live.length - 1; i >= 0; i--) {
      var p = live[i];
      if (p.state === 'move') {
        if (p.el.style.opacity !== '') { var op = Math.min(1, (parseFloat(p.el.style.opacity) || 0) + dt * 4); p.el.style.opacity = op >= 1 ? '' : op; }
        var remaining = (p.stopX - p.x) * p.dir;
        var v = p.speed;
        if (p.item.stop >= 0 && remaining < 60) v = Math.max(18, p.speed * (remaining / 60)); // ease into the gate
        p.x += v * dt * p.dir;
        if (p.item.stop < 0) {
          var gl = APPLIES[p.item.lane];
          var lastGate = gl[gl.length - 1];   // the deciding engine: last one passed going right, DLP going left
          var cleared = p.dir > 0 ? p.x > g.left + g.col * lastGate + 10 : p.x < g.left + g.col * lastGate - 10;
          if (cleared && !p.el.classList.contains('is-passed')) {
            p.el.classList.add('is-passed');
            log(p.item);
          }
          if (p.dir > 0 ? p.x > g.end + 40 : p.x - p.w / 2 < g.left + 2) { p.state = 'fade'; p.t = 0; }
        } else if (p.dir > 0 ? p.x >= p.stopX - 0.5 : p.x <= p.stopX + 0.5) {
          p.x = p.stopX; p.state = 'held'; p.t = 0;
          p.el.classList.add('is-stopped');
          var tag = document.createElement('span');
          tag.className = 'tag';
          tag.innerHTML = ICON.shield; tag.appendChild(document.createTextNode(p.item.tag));
          tag.style.left = p.x + 'px';
          p.el.parentNode.appendChild(tag);
          p.tagEl = tag;
          requestAnimationFrame(function (t) { return function () { t.classList.add('show'); }; }(tag));
          gates[p.item.stop].classList.add('is-hot');
          setTimeout(function (gi) { return function () { gates[gi].classList.remove('is-hot'); }; }(p.item.stop), 900);
          log(p.item);
        }
      } else if (p.state === 'held') {
        p.t += dt;
        if (p.t > 4.2) { p.state = 'fade'; p.t = 0; }
      } else if (p.state === 'fade') {
        p.t += dt;
        var o = Math.max(0, 1 - p.t / 0.5);
        p.el.style.opacity = o;
        if (p.tagEl) p.tagEl.style.opacity = o;
        if (p.item.stop < 0) p.x += p.speed * dt * p.dir;
        if (o === 0) {
          p.el.remove();
          if (p.tagEl) p.tagEl.remove();
          live.splice(i, 1);
          continue;
        }
      }
      p.el.style.left = p.x + 'px';
    }
    requestAnimationFrame(step);
  }

  function start() {
    if (running || reduce || !visible) return;
    running = true; last = 0;
    requestAnimationFrame(step);
  }
  function stop() { running = false; }

  function staticFrame() {
    var g = geom();
    var picks = [SCRIPT[0], SCRIPT[3], SCRIPT[2], SCRIPT[6], SCRIPT[4], SCRIPT[11], SCRIPT[5]];
    var spots = [null, 0.62, null, 0.8, null, 0.45, null];
    picks.forEach(function (it, k) {
      var p = spawn(it);
      p.el.style.opacity = '';
      if (it.stop >= 0) {
        p.x = p.stopX;
        p.el.classList.add('is-stopped');
        var tag = document.createElement('span');
        tag.className = 'tag show'; tag.innerHTML = ICON.shield; tag.appendChild(document.createTextNode(it.tag)); tag.style.left = p.x + 'px';
        p.el.parentNode.appendChild(tag);
      } else {
        p.x = g.left + (g.end - g.left) * (p.dir > 0 ? spots[k] : 1 - spots[k]);
        p.el.classList.add('is-passed');
      }
      p.el.style.left = p.x + 'px';
    });
    SCRIPT.slice(0, 5).forEach(log);
  }

  // engine tooltips
  function showTip(gate) {
    var r = stage.getBoundingClientRect();
    var gr = gate.getBoundingClientRect();
    tip.innerHTML = '';
    var b = document.createElement('b'); b.textContent = gate.dataset.title;
    var s = document.createElement('span'); s.textContent = gate.dataset.what;
    var e = document.createElement('em'); e.textContent = gate.dataset.proof;
    tip.appendChild(b); tip.appendChild(s); tip.appendChild(e);
    var x = Math.min(Math.max(gr.left - r.left + 8, 8), r.width - 270);
    tip.style.left = x + 'px';
    tip.style.top = (gr.top - r.top + 64) + 'px';
    tip.classList.add('show');
    gate.classList.add('is-hot');
  }
  function hideTip(gate) { tip.classList.remove('show'); gate.classList.remove('is-hot'); }
  gates.forEach(function (g) {
    var b = g.querySelector('button');
    ['mouseenter', 'focus'].forEach(function (ev) { (ev === 'focus' ? b : g).addEventListener(ev, function () { showTip(g); }); });
    ['mouseleave', 'blur'].forEach(function (ev) { (ev === 'blur' ? b : g).addEventListener(ev, function () { hideTip(g); }); });
    b.addEventListener('click', function () { tip.classList.contains('show') ? hideTip(g) : showTip(g); });
  });

  makeTicks();
  window.addEventListener('resize', function () {
    makeTicks();
    live.forEach(function (p) {
      var g = geom();
      p.stopX = stopFor(p.item, p.w, g);
      if (p.state === 'held') { p.x = p.stopX; p.el.style.left = p.x + 'px'; if (p.tagEl) p.tagEl.style.left = p.x + 'px'; }
    });
  });

  if (reduce) { staticFrame(); return; }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) {
      visible = en[0].isIntersecting;
      visible ? start() : stop();
    }, { threshold: 0.05 }).observe(stage);
  }
  document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
  // first paint: a mixed frame already in flight, and a feed with history
  [[SCRIPT[6], 14], [SCRIPT[3], 11], [SCRIPT[1], 8], [SCRIPT[9], 5], [SCRIPT[8], 2]].forEach(function (e) { log(e[0], e[1]); });
  (function seed() {
    var g = geom();
    var held = spawn(SCRIPT[0]);
    held.el.style.opacity = '';
    held.x = held.stopX; held.state = 'held'; held.t = 1.2;
    held.el.classList.add('is-stopped');
    var tag = document.createElement('span');
    tag.className = 'tag show'; tag.innerHTML = ICON.shield; tag.appendChild(document.createTextNode(SCRIPT[0].tag)); tag.style.left = held.x + 'px';
    held.el.parentNode.appendChild(tag); held.tagEl = tag;
    held.el.style.left = held.x + 'px';
    live.push(held);
    log(SCRIPT[0], 0);
    var a = spawn(SCRIPT[2]);
    a.el.style.opacity = ''; a.x = Math.max(a.stopX + g.col * 0.6, g.left + g.col * 4.3); a.el.style.left = a.x + 'px'; live.push(a);
    var b = spawn(SCRIPT[4]);
    b.el.style.opacity = ''; b.x = g.left + g.col * 2.3; b.el.style.left = b.x + 'px'; live.push(b);
    var c = spawn(SCRIPT[11]);
    c.el.style.opacity = ''; c.x = Math.min(g.left + g.col * 4.6, g.end - c.w / 2 - 6); c.el.style.left = c.x + 'px'; c.el.classList.add('is-passed'); live.push(c);
    idx = 5; spawnClock = 0.9;
  })();
  start();
})();
