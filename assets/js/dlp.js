/* SentriX Data Guard: browser simulator of the DLP rule engine.
   Same rules, weights, check digits and thresholds as the SentriX DLP service.
   Everything runs locally in this page; nothing typed here is sent anywhere. */
(function () {
  var root = document.querySelector('[data-dlp]');
  if (!root) return;

  function luhnOk(d) {
    var total = 0, alt = false;
    for (var i = d.length - 1; i >= 0; i--) {
      var n = +d[i];
      if (alt) n = n > 4 ? n * 2 - 9 : n * 2;
      total += n; alt = !alt;
    }
    return total % 10 === 0;
  }
  function cardOk(text) {
    var g = text.split(/[ -]/);
    for (var i = 0; i < g.length; i++)
      for (var j = i + 1; j <= g.length; j++) {
        var d = g.slice(i, j).join('');
        if (d.length >= 13 && d.length <= 19 && luhnOk(d)) return true;
      }
    return false;
  }
  function ibanOk(text) {
    var s = text.replace(/\s/g, '').toUpperCase();
    s = s.slice(4) + s.slice(0, 4);
    var rem = 0;
    for (var i = 0; i < s.length; i++) {
      var v = parseInt(s[i], 36);
      if (isNaN(v)) return false;
      var str = String(v);
      for (var k = 0; k < str.length; k++) rem = (rem * 10 + +str[k]) % 97;
    }
    return rem === 1;
  }
  function ibanIn(text) {
    var g = text.split(/\s+/).filter(Boolean);
    for (var j = g.length; j > 0; j--) {
      var s = g.slice(0, j).join('');
      if (s.length >= 15 && s.length <= 34 && ibanOk(s)) return true;
    }
    return false;
  }

  var PRE = {
    credit_card: { re: /(?<![A-Za-z0-9])(?:\d[ -]?){12,18}\d(?![A-Za-z0-9])/g, check: cardOk },
    bh_cpr: { re: /(?<!\d)\d{2}(?:0[1-9]|1[0-2])\d{5}(?!\d)/g },
    iban: { re: /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]){11,30}\b/g, check: ibanIn },
    email: { re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g },
    bh_phone: { re: /(?:\+973|00973)[ -]?\d{4}[ -]?\d{4}\b/g },
    confidential: { re: /\b(?:top secret|strictly confidential|confidential|secret|internal use only)\b/gi }
  };

  var rules = [
    { name: 'Credit card', what: '13–19 digits passing the Luhn check', pat: 'credit_card', weight: 5, on: true },
    { name: 'IBAN', what: 'Bank account, verified with mod 97', pat: 'iban', weight: 5, on: true },
    { name: 'CPR number', what: 'Bahrain ID: 9 digits, YYMM + 5', pat: 'bh_cpr', weight: 3, on: true },
    { name: 'Confidential label', what: 'Confidential, Secret, Internal use only', pat: 'confidential', weight: 2, on: true },
    { name: 'Phone number', what: '+973 followed by 8 digits', pat: 'bh_phone', weight: 1, on: true },
    { name: 'Email address', what: 'name@domain', pat: 'email', weight: 1, on: false },
    { name: 'Employee ID', what: 'Custom rule: EMP-\\d{5}', regex: /EMP-\d{5}/g, weight: 3, on: true }
  ];

  var SAMPLES = {
    payroll: 'Qamar Trading Co. W.L.L.: Payroll, November 2026\nCONFIDENTIAL\n\nAli Hasan      CPR 850512345   IBAN BH67 BMAG 0000 1299 1234 56   BHD 640.000\nMaryam Saleh   CPR 920311234   IBAN BH85 NBOB 0000 0099 0123 45   BHD 712.500\nYousif Ahmed   CPR 880704321   IBAN BH17 KFHO 0000 0123 4567 89   BHD 598.250\n\n(All names and numbers are fictitious.)',
    card: 'Hi, please charge the March invoice to card 4111 1111 1111 1111, expiry 09/28. Thanks!',
    luhn: 'Order reference 4111 1111 1111 1112: same length as a card number, but the check digit is wrong.',
    memo: 'Strictly confidential: draft notes for the Q3 board meeting. Do not forward.',
    employee: 'Shift handover for EMP-12341, EMP-21212 is approved.',
    clean: 'Hi team, the client meeting moved to 10:30 tomorrow. Please bring the printed agenda.'
  };

  var ta = root.querySelector('textarea');
  var tbody = root.querySelector('.rules tbody');
  var alertIn = root.querySelector('[name=alert]');
  var blockIn = root.querySelector('[name=block]');
  var dest = root.querySelector('[name=dest]');
  var scoreN = root.querySelector('.score__n');
  var decision = root.querySelector('.decision');
  var hits = root.querySelector('.hits tbody');
  var bp = root.querySelector('.blockpage');
  var summary = root.querySelector('[data-summary]');

  rules.forEach(function (r, i) {
    var tr = document.createElement('tr');
    tr.innerHTML = '<td><input type="checkbox" aria-label="Enable rule ' + r.name + '"></td><td><b></b><div class="note"></div></td><td class="n"><input type="number" min="0" max="100" step="1" aria-label="Weight for ' + r.name + '"></td>';
    tr.querySelector('b').textContent = r.name;
    tr.querySelector('.note').textContent = r.what;
    var cb = tr.querySelector('input[type=checkbox]');
    var wt = tr.querySelector('input[type=number]');
    cb.checked = r.on; wt.value = r.weight;
    cb.addEventListener('change', function () { r.on = cb.checked; run(); });
    wt.addEventListener('input', function () { r.weight = Math.max(0, Math.min(100, parseInt(wt.value || '0', 10))); run(); });
    tbody.appendChild(tr);
  });

  function count(rule, text) {
    var re = rule.regex ? new RegExp(rule.regex.source, 'g') : new RegExp(PRE[rule.pat].re.source, PRE[rule.pat].re.flags);
    var check = rule.regex ? null : PRE[rule.pat].check;
    var n = 0, m;
    while ((m = re.exec(text)) !== null) {
      if (m[0] === '') { re.lastIndex++; continue; }
      if (!check || check(m[0])) n++;
    }
    return n;
  }

  function ref() {
    var h = '';
    for (var i = 0; i < 8; i++) h += '0123456789ABCDEF'[Math.floor(Math.random() * 16)];
    return 'DLP-' + h;
  }

  var t;
  function run() {
    clearTimeout(t);
    t = setTimeout(scan, 120);
  }

  function scan() {
    var text = ta.value.slice(0, 2000000);
    var a = Math.max(1, parseInt(alertIn.value || '2', 10));
    var b = Math.max(a, parseInt(blockIn.value || '5', 10));
    hits.innerHTML = '';
    var trusted = dest.value === 'portal.company.bh';
    if (trusted) {
      scoreN.textContent = 'n/a';
      setDecision('allow', 'SKIPPED');
      summary.textContent = 'portal.company.bh is on the Trusted Sites list, so the upload is logged and not scanned.';
      emptyRow('Trusted site: not scanned');
      bp.classList.remove('show');
      return;
    }
    var total = 0, found = [];
    rules.forEach(function (r) {
      if (!r.on) return;
      var n = count(r, text);
      if (n) { var pts = n * r.weight; total += pts; found.push({ r: r, n: n, pts: pts }); }
    });
    scoreN.textContent = total;
    if (!found.length) emptyRow(text.trim() ? 'No rule matched' : 'Paste text or choose a sample');
    found.forEach(function (f) {
      var tr = document.createElement('tr');
      tr.innerHTML = '<td></td><td class="n"></td><td class="n"></td><td class="n"></td>';
      tr.children[0].textContent = f.r.name;
      tr.children[1].textContent = f.n;
      tr.children[2].textContent = f.r.weight;
      tr.children[3].textContent = f.pts;
      hits.appendChild(tr);
    });
    var verdict = total >= b ? 'block' : total >= a ? 'alert' : 'allow';
    setDecision(verdict, verdict === 'block' ? 'BLOCK' : verdict === 'alert' ? 'ALERT' : 'ALLOW');
    summary.textContent = verdict === 'block'
      ? 'Score ' + total + ' reaches the block score (' + b + '). The upload is stopped and the user sees the page below.'
      : verdict === 'alert'
        ? 'Score ' + total + ' reaches the alert score (' + a + ') but not the block score (' + b + '). The upload goes through and the event is logged for review.'
        : 'Score ' + total + ' is under the alert score (' + a + '). The upload goes through.';
    if (verdict === 'block') {
      var host = dest.value;
      bp.querySelector('[data-host]').textContent = host;
      var bt = bp.querySelector('tbody');
      bt.innerHTML = '';
      found.forEach(function (f) {
        var tr = document.createElement('tr');
        tr.innerHTML = '<td></td><td></td>';
        tr.children[0].textContent = f.r.name; tr.children[1].textContent = f.n;
        bt.appendChild(tr);
      });
      bp.querySelector('[data-ref]').textContent = ref();
      bp.classList.add('show');
    } else bp.classList.remove('show');
  }
  function emptyRow(msg) {
    var tr = document.createElement('tr'); tr.className = 'empty';
    var td = document.createElement('td'); td.colSpan = 4; td.textContent = msg;
    tr.appendChild(td); hits.appendChild(tr);
  }
  function setDecision(kind, word) {
    decision.className = 'decision decision--' + kind;
    decision.textContent = word;
  }

  var chips = Array.prototype.slice.call(root.querySelectorAll('[data-sample]'));
  chips.forEach(function (c) {
    c.addEventListener('click', function () {
      chips.forEach(function (o) { o.setAttribute('aria-pressed', 'false'); });
      c.setAttribute('aria-pressed', 'true');
      ta.value = SAMPLES[c.dataset.sample];
      run();
    });
  });
  [ta, alertIn, blockIn].forEach(function (el) { el.addEventListener('input', run); });
  dest.addEventListener('change', run);
  root.querySelector('[data-reset]').addEventListener('click', function () {
    var defaults = [5, 5, 3, 2, 1, 1, 3], ons = [1, 1, 1, 1, 1, 0, 1];
    rules.forEach(function (r, i) { r.weight = defaults[i]; r.on = !!ons[i]; });
    tbody.querySelectorAll('tr').forEach(function (tr, i) {
      tr.querySelector('input[type=checkbox]').checked = rules[i].on;
      tr.querySelector('input[type=number]').value = rules[i].weight;
    });
    alertIn.value = 2; blockIn.value = 5;
    run();
  });

  ta.value = SAMPLES.payroll;
  chips[0].setAttribute('aria-pressed', 'true');
  scan();
})();
