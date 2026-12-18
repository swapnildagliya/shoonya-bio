/* ─────────────────────────────────────────────────────────────────────────
   announce-bar.js — the dated announcement bar for three sites.

   WHY THIS EXISTS
   Squarespace's own announcement bar is typed by hand and nothing ever
   expires it. "Proefweek 14–19 sep" and "Opendeurdag 13 sep" both stayed up
   days after the date, and in Oct 2026 "Je kan nog instappen" outlived the
   close of registration. This bar reads announcements.json and picks today's
   message itself, so a message switches on and off on its own dates.

   USE — one tag per page, brand in data-brand (shoonya | abc | swapnil):

     <script src="https://links.shoonyadance.com/announce-bar.js"
             data-brand="abc" defer></script>

   Optional data-feed="<url>" points at another announcements.json (local
   preview / QA). No live message, a failed fetch, or a bad file = no bar,
   never a broken page.

   FIXED HEADERS — the bar sits in the page flow at the very top and scrolls
   away. A header that is position:fixed/sticky at top:0 would cover it, so
   name it in data-push=".site-header": while the bar is on screen the header
   sits just below it, and slides back to top:0 once the bar has scrolled off.

   LANGUAGE — picks text.nl when <html lang> starts with "nl", else text.en,
   and re-renders when Weglot switches the lang attribute. The bar is marked
   data-wg-notranslate so Weglot does not translate (and bill) it again.
   ───────────────────────────────────────────────────────────────────────── */
(function () {
  var me = document.currentScript;
  if (!me) return;
  var brand = me.getAttribute('data-brand');
  var feed = me.getAttribute('data-feed') || 'https://links.shoonyadance.com/announcements.json';
  var pushSel = me.getAttribute('data-push');
  if (!brand) return;

  // Translate only the standard Squarespace notice. Leave consent state,
  // the controls themselves, and custom notices under Squarespace's control.
  if (brand === 'shoonya' && /^(www[.])?shoonyadance[.]com$/.test(location.hostname)) {
    // Only the home FAQ uses this purple code block, in both languages.
    var faq = document.createElement('style');
    faq.textContent = '[data-section-id="6a9926d9e7108267af39e984"] pre code{color:#000000!important}';
    document.head.appendChild(faq);
    var cookieLabels = [
      ['.disclaimer-text','By using this website, you agree to our use of cookies. We use cookies to provide you with a great experience and to help our website run effectively.','Door deze website te gebruiken, gaat u akkoord met ons gebruik van cookies. We gebruiken cookies om u een optimale ervaring te bieden en ervoor te zorgen dat onze website goed functioneert.'],
      ['.accept span','Accept','Accepteren'], ['.decline span','Decline','Weigeren','Afname']
    ];
    function syncNotice() {
      var panel = document.querySelector('.gdpr-cookie-banner');
      if (!panel) return;
      var nl = /^nl/i.test(document.documentElement.lang);
      cookieLabels.forEach(function (row) {
        var n = panel.querySelector(row[0]);
        if (!n || n.children.length || row.indexOf(n.textContent.trim()) < 1) return;
        var text = row[nl ? 2 : 1];
        if (n.textContent !== text) n.textContent = text;
      });
    }
    function noticeReady() {
      syncNotice();
      var wait = new MutationObserver(function () {
        syncNotice();
        if (document.querySelector('.gdpr-cookie-banner .decline span')) wait.disconnect();
      });
      wait.observe(document.body,{childList:true,subtree:true});
      setTimeout(function(){wait.disconnect();syncNotice();},10000);
      new MutationObserver(syncNotice).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    }
    if (document.body) noticeReady();
    else document.addEventListener('DOMContentLoaded',noticeReady,{once:true});
  }

  // Each site's own look: Shoonya mirrors the native Squarespace bar it
  // replaces; ABC sits on its marigold; Swapnil on black (D-125).
  var LOOK = {
    shoonya: { bg: '#000000', fg: '#FFFFFF' },
    abc:     { bg: '#FBC70F', fg: '#000000' },
    swapnil: { bg: '#000000', fg: '#FFFFFF' }
  };
  var look = LOOK[brand] || LOOK.shoonya;

  // Today in Ghent, as YYYY-MM-DD — en-CA formats dates that way.
  var today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(new Date());

  function pick(list) {
    var live = (list || []).filter(function (m) {
      return m && m.approved === true && m.text &&
        (!m.from || m.from <= today) && (!m.until || today <= m.until) &&
        (!m.from_at || Date.now() >= Date.parse(m.from_at)) &&
        (!m.until_at || Date.now() < Date.parse(m.until_at));
    });
    live.sort(function (a, b) { return (a.priority || 9) - (b.priority || 9); });
    return live[0] || null;
  }

  var DISMISS_KEY = 'announce-bar-dismissed';
  function dismissed(id) {
    try { return sessionStorage.getItem(DISMISS_KEY) === brand + ':' + id; } catch (e) { return false; }
  }

  // text and link are each { nl, en } (link may also be one plain string).
  function inLang(v) {
    if (!v || typeof v === 'string') return v || '';
    var nl = /^nl/i.test(document.documentElement.lang || '');
    return (nl ? v.nl : v.en) || v.en || v.nl || '';
  }
  function textFor(msg) { return inLang(msg.text); }

  function paint(msg) {
    if (brand === 'shoonya' && /^\/register\/?$/.test(location.pathname) &&
        /^weekly-registration-/.test(msg.id || '') &&
        new URL(inLang(msg.link), location.href).pathname.replace(/\/$/, '') === '/register') return;
    var css = document.createElement('style');
    css.textContent =
      '.announce-bar{position:relative;z-index:2;display:block;background:' + look.bg + ';color:' + look.fg + ';' +
      // Squarespace sets its font per element, not on <body>: use its token.
      'font:inherit;font-family:var(--body-font-font-family,inherit);font-size:16px;line-height:1.4;text-align:center;padding:14px 48px;margin:0}' +
      '.announce-bar a{color:inherit;text-decoration:none}' +
      '.announce-bar a:hover,.announce-bar a:focus-visible{text-decoration:underline;text-underline-offset:3px}' +
      '.announce-bar button{position:absolute;right:8px;top:50%;transform:translateY(-50%);width:36px;height:36px;' +
      'border:0;background:none;color:inherit;font:inherit;font-size:20px;line-height:1;cursor:pointer;opacity:.8}' +
      '.announce-bar button:hover{opacity:1}' +
      '@media (max-width:600px){.announce-bar{font-size:15px;padding:12px 44px}}';
    if (brand === 'shoonya') css.textContent +=
      '.announce-bar{height:auto!important;max-height:none!important;min-height:44px;box-sizing:border-box;overflow-wrap:anywhere}' +
      '.announce-bar a{display:inline-block;white-space:normal!important;line-height:1.35}' +
      '.announce-bar button{width:44px;height:44px;right:0}';
    document.head.appendChild(css);

    var bar = document.createElement('div');
    bar.className = 'announce-bar';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'Announcement');
    bar.setAttribute('data-wg-notranslate', '');
    bar.setAttribute('data-announce-id', msg.id || '');

    var label = document.createElement(msg.link ? 'a' : 'span');
    if (msg.link) label.href = inLang(msg.link);
    label.textContent = textFor(msg);
    bar.appendChild(label);

    var close = document.createElement('button');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close announcement');
    close.textContent = '×';
    bar.appendChild(close);

    document.body.insertBefore(bar, document.body.firstChild);

    // Keep an overlaid header below the bar. fixed/sticky: follow the bar
    // until it scrolls off. absolute (Squarespace over a hero): shift by the
    // overlap once. Position is re-read each time — some headers switch to
    // fixed on scroll.
    var header = pushSel && document.querySelector(pushSel);
    function place() {
      if (!header) return;
      header.style.top = '';
      if (!bar.isConnected) return;
      var cs = getComputedStyle(header);
      if (cs.position === 'fixed' || cs.position === 'sticky') {
        var gap = Math.max(0, bar.getBoundingClientRect().bottom);
        if (gap) header.style.top = gap + 'px';
      } else if (cs.position === 'absolute') {
        var overlap = bar.getBoundingClientRect().bottom - header.getBoundingClientRect().top;
        if (overlap > 0) header.style.top = ((parseFloat(cs.top) || 0) + overlap) + 'px';
      }
    }
    var observer;
    if (header) {
      place();
      if (window.ResizeObserver) {
        observer = new ResizeObserver(place);
        observer.observe(bar);
      }
      window.addEventListener('scroll', place, { passive: true });
      window.addEventListener('resize', place);
    }

    close.addEventListener('click', function () {
      try { sessionStorage.setItem(DISMISS_KEY, brand + ':' + msg.id); } catch (e) {}
      if (observer) observer.disconnect();
      window.removeEventListener('scroll', place);
      window.removeEventListener('resize', place);
      bar.remove();
      place();
    });

    new MutationObserver(function () {
      label.textContent = textFor(msg);
      if (msg.link) label.href = inLang(msg.link);
    })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }

  fetch(feed, { cache: 'no-cache' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (data) {
      var msg = data && pick(data[brand]);
      if (!msg || dismissed(msg.id)) return;
      if (document.body) paint(msg);
      else document.addEventListener('DOMContentLoaded', function () { paint(msg); });
    })
    .catch(function () { /* no bar beats a broken page */ });
})();
