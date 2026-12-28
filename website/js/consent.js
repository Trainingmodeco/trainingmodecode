/* Cookie choices. Metricool (our only tracker) loads only after ACCEPT, and never when the browser
   sends Global Privacy Control. The choice is remembered in localStorage; any "Cookie choices" link
   ([data-cookie-choices]) opens the bar again. */
(function () {
  var KEY = 'tm_cookie_choice'; // 'yes' | 'no'
  var gpc = navigator.globalPrivacyControl === true;
  var loaded = false, bar = null, memory = null;

  function read() { try { return localStorage.getItem(KEY) || memory; } catch (e) { return memory; } }
  function write(v) { memory = v; try { localStorage.setItem(KEY, v); } catch (e) { /* private mode */ } }

  function loadTracker() {
    if (loaded || gpc) return;
    // prerender-aware, so hover-prerendered pages don't inflate visit stats
    if (document.prerendering) { document.addEventListener('prerenderingchange', loadTracker, { once: true }); return; }
    loaded = true;
    var s = document.createElement('script');
    s.src = 'https://tracker.metricool.com/resources/be.js';
    s.onload = function () { window.beTracker.t({ hash: '3d56a61ca04317d5513c2b9ea70c6058' }); };
    document.head.appendChild(s);
  }

  function close() { if (bar) { bar.remove(); bar = null; } }
  function choose(v) {
    write(v);
    close();
    if (v === 'yes') loadTracker();
    else if (loaded) location.reload(); // the only way to stop a tracker that is already running
  }

  function open(focus) {
    close();
    bar = document.createElement('section');
    bar.className = 'consent';
    bar.setAttribute('aria-label', 'Cookie choices');
    var text = gpc
      ? 'Your browser sends Global Privacy Control, so visit statistics stay off.'
      : 'May we count your visit? If you accept, Metricool (an analytics service) measures visits to this site and may use cookies.';
    bar.innerHTML = '<p>' + text + ' <a href="https://apptrainingmode.com/privacy#website">Privacy</a></p><div class="consent__btns">' +
      (gpc ? '<button type="button" data-v="close">OK</button>'
        : '<button type="button" data-v="no">NO THANKS</button><button type="button" data-v="yes">ACCEPT</button>') + '</div>';
    bar.addEventListener('click', function (e) {
      var v = e.target.getAttribute && e.target.getAttribute('data-v');
      if (v === 'close') close(); else if (v) choose(v);
    });
    document.body.appendChild(bar);
    if (focus) bar.querySelector('button').focus();
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-cookie-choices]');
    if (t) { e.preventDefault(); open(true); }
  });

  if (read() === 'yes') loadTracker();
  else if (read() !== 'no' && !gpc) open(false);
})();
