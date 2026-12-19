/* Serbia4Rent: Google Tag Manager (GTM-NWFJ9GPG) + согласие на cookie + события в dataLayer.
   GoatCounter работает отдельно и без cookie. Google включается только после «Принять». */
(function () {
  var GTM = 'GTM-NWFJ9GPG', KEY = 's4r_consent';
  var w = window, d = document, p = location.pathname;
  w.dataLayer = w.dataLayer || [];
  function gtag() { w.dataLayer.push(arguments); }
  w.gtag = w.gtag || gtag;

  var saved = null; try { saved = localStorage.getItem(KEY); } catch (e) {}
  gtag('consent', 'default', {
    analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
    functionality_storage: 'granted', security_storage: 'granted', wait_for_update: 500
  });
  if (saved === 'granted') gtag('consent', 'update', { analytics_storage: 'granted' });

  // язык и раздел страницы
  var sr = /^\/sr\//.test(p) || /^\/vlasnici\/?$/.test(p) || /^\/privacy\/sr\//.test(p);
  var m = p.match(/^\/(?:sr\/)?([A-Z0-9]{3,12})\/?$/);
  var listing = m ? m[1] : '';
  var section = listing ? 'listing' : /^\/vlasnici/.test(p) ? 'owners' : /^\/privacy/.test(p) ? 'privacy' : 'catalog';
  w.dataLayer.push({ site_lang: sr ? 'sr' : 'ru', s4r_section: section, listing_id: listing });

  // s4rTrack('card_E4810') → событие GA4 card с listing_id=E4810
  function toGA(ev) {
    ev = String(ev || '');
    var action = ev, label = ev, id = listing, mm;
    if ((mm = ev.match(/^(card|fav|similar|map_pin)_(.+)$/))) { action = mm[1]; id = mm[2]; }
    else if ((mm = ev.match(/^(filter|send|quick)_(.+)$/))) { action = (section === 'owners' && mm[1] !== 'filter' ? 'owner_' : '') + mm[1]; label = mm[2]; }
    else if (section === 'owners') action = 'owner_' + ev;
    action = action.replace(/[^A-Za-z0-9_]/g, '_').replace(/^([^A-Za-z])/, 'e_$1').slice(0, 40);
    w.dataLayer.push({ event: 's4r', s4r_action: action, s4r_label: label, listing_id: id });
  }
  w.s4rDL = toGA;
  // страницы сами задают window.s4rTrack (GoatCounter) — оборачиваем, чтобы событие шло и в Google
  var cur = w.s4rTrack;
  function wrap(fn) { return function (ev) { try { toGA(ev); } catch (e) {} if (fn) return fn.apply(this, arguments); }; }
  try {
    Object.defineProperty(w, 's4rTrack', { configurable: true, get: function () { return cur; }, set: function (fn) { cur = wrap(fn); } });
    cur = wrap(cur);
  } catch (e) {}

  // GTM
  w.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
  var s = d.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtm.js?id=' + GTM;
  (d.head || d.documentElement).appendChild(s);

  // баннер согласия
  if (saved) return;
  var T = sr
    ? { t: 'Koristimo kolačiće za analitiku da bismo poboljšali sajt.', a: 'Prihvatam', n: 'Samo neophodni', l: 'Više', h: '/privacy/sr/' }
    : { t: 'Мы используем cookie для аналитики, чтобы делать сайт удобнее.', a: 'Принять', n: 'Только необходимые', l: 'Подробнее', h: '/privacy/' };
  function show() {
    var b = d.createElement('div'); b.id = 's4r-consent'; b.setAttribute('role', 'dialog'); b.setAttribute('aria-label', 'cookie');
    b.innerHTML = '<span>' + T.t + ' <a href="' + T.h + '">' + T.l + '</a></span>' +
      '<span class="b"><button type="button" data-v="denied">' + T.n + '</button><button type="button" data-v="granted" class="ok">' + T.a + '</button></span>';
    var st = d.createElement('style');
    st.textContent = '#s4r-consent{position:fixed;left:12px;right:12px;bottom:12px;z-index:9999;max-width:720px;margin:0 auto;display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;justify-content:space-between;padding:10px 14px;border-radius:12px;background:#1f2328;color:#f3f3f3;font:14px/1.4 system-ui,-apple-system,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.25)}' +
      '#s4r-consent a{color:#fff;text-decoration:underline}#s4r-consent .b{display:flex;gap:8px;margin-left:auto}' +
      '#s4r-consent button{font:inherit;padding:7px 12px;border-radius:8px;border:1px solid #6b7178;background:transparent;color:#f3f3f3;cursor:pointer}' +
      '#s4r-consent button.ok{background:#fff;color:#1f2328;border-color:#fff}';
    d.head.appendChild(st); d.body.appendChild(b);
    b.addEventListener('click', function (e) {
      var v = e.target && e.target.getAttribute && e.target.getAttribute('data-v'); if (!v) return;
      try { localStorage.setItem(KEY, v); } catch (x) {}
      if (v === 'granted') gtag('consent', 'update', { analytics_storage: 'granted' });
      w.dataLayer.push({ event: 's4r_consent', s4r_consent: v });
      b.remove();
    });
  }
  if (d.body) show(); else d.addEventListener('DOMContentLoaded', show);
})();
