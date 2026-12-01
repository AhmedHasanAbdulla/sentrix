/* SentriX Threat Alerts replay: timelines taken from the SentriX lab runs
   (average times across three runs per attack). Plays in real time. */
(function () {
  var root = document.querySelector('[data-replay]');
  if (!root) return;
  var log = root.querySelector('.replay__log');
  var out = {
    flows: root.querySelector('[data-k=flows]'),
    alerts: root.querySelector('[data-k=alerts]'),
    blocked: root.querySelector('[data-k=blocked]'),
    user: root.querySelector('[data-k=user]')
  };
  var status = root.querySelector('[data-status]');
  var btns = Array.prototype.slice.call(root.querySelectorAll('[data-run]'));

  // t = seconds after the attack starts; flowsPerSec feeds the counter
  var RUNS = {
    syn: {
      name: 'SYN flood, 1,000 requests/s on port 80', flowsPerSec: 900, end: 30, stopFlowsAt: 13.3,
      events: [
        { t: 0.8, eng: 'IDS', v: 'alert', text: 'Suricata · high SYN rate alert from 192.168.3.50' },
        { t: 10.2, eng: 'ML', v: 'alert', text: 'ML engine · SYN Flood named in this 10-second batch' },
        { t: 13.3, eng: 'ML', v: 'block', text: 'Auto-block · 192.168.3.50 added to ml_block, states killed' },
        { t: 20.4, eng: 'ML', v: 'allow', text: 'Firewall · flood dropped, server replying normally again' }
      ],
      note: 'In the lab the block landed 11–15 s after the start (13.3 s average). All 18 heartbeat downloads succeeded.'
    },
    udp: {
      name: 'UDP flood, 1,100 packets/s on port 80', flowsPerSec: 700, end: 25, stopFlowsAt: 7.7,
      events: [
        { t: 6.1, eng: 'ML', v: 'alert', text: 'ML engine · UDP Flood named in this 10-second batch' },
        { t: 7.7, eng: 'ML', v: 'block', text: 'Auto-block · 192.168.3.50 added to ml_block' },
        { t: 9.0, eng: 'IDS', v: 'allow', text: 'Suricata · no alert raised for this flood' }
      ],
      note: 'Blocked 6–9 s after the start (7.7 s average). Only the ML engine caught it: the signature IDS stayed silent.'
    },
    scan: {
      name: 'Port scan, nmap connect scan of ports 1–1000', flowsPerSec: 90, end: 20, stopFlowsAt: 12.9,
      events: [
        { t: 0.6, eng: 'IDS', v: 'alert', text: 'Suricata · LOCAL SCAN high SYN rate' },
        { t: 10.4, eng: 'ML', v: 'alert', text: 'ML engine · PortScan, 1,000 ports in this batch' },
        { t: 12.9, eng: 'ML', v: 'block', text: 'Auto-block · 192.168.3.50 added to ml_block' }
      ],
      note: 'Every scan in the lab (9 of 9) was named PortScan and blocked 7–14 s after it started.'
    },
    normal: {
      name: 'Normal office traffic: web, SSH, file transfers', flowsPerSec: 6, end: 20, stopFlowsAt: 99,
      events: [
        { t: 10.0, eng: 'ML', v: 'allow', text: 'ML engine · batch scored, nothing unusual' },
        { t: 20.0, eng: 'ML', v: 'allow', text: 'ML engine · batch scored, nothing unusual' }
      ],
      note: '15-minute baseline in the lab: 745 flows, 0 alerts, 0 blocks, 180 of 180 heartbeat downloads succeeded.'
    }
  };

  var timer = null;
  function fmt(s) { return 'T+' + (s < 10 ? '0' : '') + s.toFixed(1) + 's'; }
  function add(ev) {
    var li = document.createElement('li');
    var cls = ev.v === 'block' ? 'v--block' : ev.v === 'alert' ? 'v--alert' : 'v--allow';
    li.innerHTML = '<span class="t"></span><span class="eng"></span><span class="d"></span><span class="verdict"></span>';
    li.querySelector('.t').textContent = fmt(ev.t);
    var e = li.querySelector('.eng'); e.textContent = ev.eng; e.className = 'eng eng--' + ev.eng.toLowerCase();
    li.querySelector('.d').textContent = ev.text;
    var v = li.querySelector('.verdict');
    v.className = 'verdict verdict--' + ev.v;
    v.textContent = ev.v === 'block' ? 'Blocked' : ev.v === 'alert' ? 'Alert' : 'OK';
    log.insertBefore(li, log.firstChild);
  }
  function play(key) {
    var run = RUNS[key];
    clearInterval(timer);
    log.innerHTML = '';
    btns.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.run === key ? 'true' : 'false'); });
    status.textContent = run.name;
    var t0 = performance.now(), fired = 0, flows = 0, alerts = 0, blocked = 0, lastT = 0;
    out.flows.textContent = '0'; out.alerts.textContent = '0'; out.blocked.textContent = '0';
    out.user.textContent = 'OK'; out.user.className = 'v--allow';
    timer = setInterval(function () {
      var t = (performance.now() - t0) / 1000;
      var dt = t - lastT; lastT = t;
      if (t < run.stopFlowsAt) flows += run.flowsPerSec * dt;
      else flows += 3 * dt;
      out.flows.textContent = Math.round(flows).toLocaleString('en-US');
      while (fired < run.events.length && run.events[fired].t <= t) {
        var ev = run.events[fired++];
        add(ev);
        if (ev.v === 'alert') alerts++;
        if (ev.v === 'block') blocked++;
        out.alerts.textContent = alerts; out.blocked.textContent = blocked;
      }
      if (t >= run.end) {
        clearInterval(timer);
        add({ t: run.end, eng: 'LAB', v: 'allow', text: run.note });
        log.firstChild.querySelector('.eng').className = 'eng eng--ids';
      }
    }, 100);
  }
  btns.forEach(function (b) { b.addEventListener('click', function () { play(b.dataset.run); }); });
})();
