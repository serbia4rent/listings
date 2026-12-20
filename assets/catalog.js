/* Serbia4Rent · каталог объявлений. Чистый JS, без сборки.
   Данные: listings.json (собирает ~/.config/flats-bot/build_index_v2.py).
   Весь текст из JSON попадает в разметку только через esc() или textContent. */
(function () {
  'use strict';

  var MGR = 'https://t.me/Manager_Serbia4Rent';
  var FAV_KEY = 's4r_fav';
  var STEP = 5;
  var PSTEP = 50;
  var LEAFLET = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/';
  var CLUSTER = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/';
  var ROOMS = [['S', 'Студия'], ['O', '1'], ['E', '1,5'], ['D', '2'], ['T', '2,5–3'], ['F', '3,5+'], ['H', 'Дом']];
  var ROOMS_ASK = { S: 'студия', O: '1 комната', E: '1,5 комнаты', D: '2 комнаты', T: '2,5–3 комнаты', F: 'от 3,5 комнат', H: 'дом' };
  var DIST_ORDER = ['Старый город', 'Врачар', 'Савски Венац', 'Новый Белград', 'Земун', 'Вождовац', 'Звездара', 'Палилула', 'Чукарица', 'Раковица'];
  var MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  var TOGGLES = [
    { k: 'pets', ic: '🐾', t: 'С питомцами', ask: 'с питомцем', test: function (x) { return !!x.pets; } },
    { k: 'park', ic: '🚗', t: 'Паркинг', ask: 'с паркингом', test: function (x) { return !!x.parking; } },
    { k: 'lift', ic: '🛗', t: 'Лифт', ask: 'с лифтом', test: function (x) { return x.lift === true; } },
    { k: 'now', ic: '⚡', t: 'Заезд сразу', ask: 'с заездом сразу', test: function (x) { return isNow(x); } },
    { k: 'sel', ic: '♥', t: 'Только подборка', ask: '', test: function (x) { return fav.indexOf(x.id) >= 0; } }
  ];
  var TG = {}; TOGGLES.forEach(function (t) { TG[t.k] = t; });

  /* ---------- утилиты ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function plural(n, a, b, c) {
    var m10 = n % 10, m100 = n % 100;
    return m10 === 1 && m100 !== 11 ? a : (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? b : c);
  }
  function kv(n) { return n + ' ' + plural(n, 'квартира', 'квартиры', 'квартир'); }
  function kvGen(n) { return n + ' ' + (n % 10 === 1 && n % 100 !== 11 ? 'квартиры' : 'квартир'); }  // «из 2 квартир»
  function track(ev) { try { window.s4rTrack && window.s4rTrack(ev); } catch (e) {} }
  function isDesk() { return window.matchMedia('(min-width:1000px)').matches; }
  function isPhone() { return window.matchMedia('(max-width:639px)').matches; }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function debounce(fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; }
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var NOW = new Date();
  var TODAY = NOW.getFullYear() + '-' + pad(NOW.getMonth() + 1) + '-' + pad(NOW.getDate());

  function isNow(x) { return !!(x.move_now || !x.move_in || (x.move_date && x.move_date <= TODAY)); }
  function moveLabel(x) {
    if (!x.move_in) return null;
    if (x.move_now || (x.move_date && x.move_date <= TODAY)) return { t: 'Заезд сразу', now: true };
    if (x.move_date) {
      var p = x.move_date.split('-'), y = +p[0], m = +p[1], d = +p[2];
      var yr = (y !== NOW.getFullYear() && m >= NOW.getMonth() + 1) ? ' ' + y : '';
      return { t: 'Заезд с ' + d + ' ' + MONTHS[m - 1] + yr, now: false };
    }
    return { t: 'Заезд: ' + x.move_in, now: false };
  }
  // «Новинка» только у 5 самых свежих объектов (и не старше 3 дней), чтобы метка не стояла на всём каталоге.
  var NEWEST = {};
  function isNew(x) {
    if (!x.added) return false;
    var d = (Date.parse(TODAY) - Date.parse(x.added)) / 864e5;
    return d >= 0 && d < 3 && !!NEWEST[x.id];
  }
  function idNum(x) { return parseInt(String(x.id).replace(/\D/g, ''), 10) || 0; }
  function areaTxt(x) { return x.area_n != null ? String(x.area_n).replace('.', ',') + ' м²' : (x.area ? x.area + ' м²' : ''); }
  function features(x) {
    return (x.features || []).filter(function (f) { return !/^(pet-friendly|паркинг)$/i.test(f); }).slice(0, 2);
  }
  // «1 250 €»: неразрывный пробел в тысячах и перед знаком евро
  function money(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + '\u00a0€'; }
  function hasPrice(x) { return typeof x.price === 'number' && x.price > 0; }
  function priceTxt(x) { return hasPrice(x) ? money(x.price) : ''; }
  function rangeLbl(r, lo, hi, f) { return r[0] <= lo ? 'до ' + f(r[1]) : r[1] >= hi ? 'от ' + f(r[0]) : f(r[0]).replace(/\u00a0€$/, '') + '–' + f(r[1]); }
  function placeTxt(x) { return (x.district || x.place || '') + (x.micro ? ' (' + x.micro + ')' : ''); }

  /* ---------- состояние ---------- */
  var L = [], BY = {}, AMIN = 0, AMAX = 0, PMIN = 0, PMAX = 0;
  var S = freshState();
  var fav = loadFav();
  var mapApi = null;         // появляется после загрузки Leaflet
  var view = null;           // границы карты для «Искать в видимой области»
  var lastEmptyKey = '';

  function freshState() {
    return { d: [], r: [], p: null, a: null, pets: false, park: false, lift: false, now: false, sel: false, sort: 'new', shared: null, inView: false };
  }
  function loadFav() {
    try { var v = JSON.parse(localStorage.getItem(FAV_KEY) || '[]'); return Array.isArray(v) ? v.filter(function (s) { return typeof s === 'string'; }) : []; }
    catch (e) { return []; }
  }
  function saveFav() { try { localStorage.setItem(FAV_KEY, JSON.stringify(fav)); } catch (e) {} }

  /* ---------- адрес страницы ---------- */
  function readHash() {
    var st = freshState();
    var h = location.hash.replace(/^#/, '');
    if (!h) return st;
    h.split('&').forEach(function (part) {
      var i = part.indexOf('='); if (i < 0) return;
      var k = part.slice(0, i), v;
      try { v = decodeURIComponent(part.slice(i + 1).replace(/\+/g, ' ')); } catch (e) { return; }
      if (k === 'd') st.d = v.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
      else if (k === 'r') st.r = v.split(',').filter(function (s) { return /^[SOEDTFH]$/.test(s); });
      else if (k === 'a') { var m = v.match(/^(\d+)-(\d+)$/); if (m) st.a = [+m[1], +m[2]]; }
      else if (k === 'p') { var mp = v.match(/^(\d+)-(\d+)$/); if (mp) st.p = [+mp[1], +mp[2]]; }
      else if (k === 'sort' && /^(new|price_asc|price_desc|area_asc|area_desc)$/.test(v)) st.sort = v;
      else if (k === 'fav') st.shared = v.split(',').map(function (s) { return s.trim().replace(/^#/, ''); }).filter(function (s) { return /^[A-Za-z0-9]{2,12}$/.test(s); });
      else if (TG[k] && v === '1') st[k] = true;
    });
    if (st.shared && !st.shared.length) st.shared = null;
    return st;
  }
  function writeHash() {
    var p = [];
    var enc = function (s) { return encodeURIComponent(s).replace(/%20/g, '+'); };
    if (S.shared) p.push('fav=' + S.shared.join(','));
    if (S.d.length) p.push('d=' + S.d.map(enc).join(','));
    if (S.r.length) p.push('r=' + S.r.join(','));
    if (S.p) p.push('p=' + S.p[0] + '-' + S.p[1]);
    if (S.a) p.push('a=' + S.a[0] + '-' + S.a[1]);
    TOGGLES.forEach(function (t) { if (S[t.k]) p.push(t.k + '=1'); });
    if (S.sort !== 'new') p.push('sort=' + S.sort);
    var url = location.pathname + location.search + (p.length ? '#' + p.join('&') : '');
    try { history.replaceState(history.state, '', url); } catch (e) {}
  }
  function normalize() {
    // площадь в пределах данных; полный диапазон = фильтр выключен
    if (S.a) {
      var lo = Math.max(AMIN, Math.min(S.a[0], AMAX)), hi = Math.min(AMAX, Math.max(S.a[1], AMIN));
      if (lo > hi) { var t = lo; lo = hi; hi = t; }
      S.a = (lo <= AMIN && hi >= AMAX) ? null : [lo, hi];
    }
    // цена так же; объекты без цены видны, только пока фильтр цены выключен
    if (S.p) {
      var plo = Math.max(PMIN, Math.min(S.p[0], PMAX)), phi = Math.min(PMAX, Math.max(S.p[1], PMIN));
      if (plo > phi) { var pt = plo; plo = phi; phi = pt; }
      S.p = (plo <= PMIN && phi >= PMAX) ? null : [plo, phi];
    }
    if (S.sel && !fav.length) S.sel = false;
  }

  /* ---------- фильтрация ---------- */
  function match(x, skip) {
    if (S.shared && S.shared.indexOf(x.id) < 0) return false;
    if (skip !== 'd' && S.d.length && S.d.indexOf(x.district) < 0) return false;
    if (skip !== 'r' && S.r.length && S.r.indexOf(x.rooms) < 0) return false;
    if (skip !== 'p' && S.p && (!hasPrice(x) || x.price < S.p[0] || x.price > S.p[1])) return false;
    if (skip !== 'a' && S.a && (x.area_n == null || x.area_n < S.a[0] || x.area_n > S.a[1])) return false;
    for (var i = 0; i < TOGGLES.length; i++) {
      var t = TOGGLES[i];
      if (skip !== t.k && S[t.k] && !t.test(x)) return false;
    }
    if (skip !== 'view' && S.inView && view && (x.lat == null || !view.contains([x.lat, x.lon]))) return false;
    return true;
  }
  function sorted(list) {
    var a = list.slice();
    // без цены всегда в конце
    var pr = function (x, d) { return hasPrice(x) ? x.price * d : Infinity; };
    if (S.sort === 'price_asc') a.sort(function (p, q) { return pr(p, 1) - pr(q, 1) || idNum(q) - idNum(p); });
    else if (S.sort === 'price_desc') a.sort(function (p, q) { return pr(p, -1) - pr(q, -1) || idNum(q) - idNum(p); });
    else if (S.sort === 'area_asc') a.sort(function (p, q) { return (p.area_n || 0) - (q.area_n || 0) || idNum(q) - idNum(p); });
    else if (S.sort === 'area_desc') a.sort(function (p, q) { return (q.area_n || 0) - (p.area_n || 0) || idNum(q) - idNum(p); });
    else a.sort(function (p, q) { return (q.added || '').localeCompare(p.added || '') || idNum(q) - idNum(p); });
    return a;
  }
  function activeCount() {
    var n = (S.d.length ? 1 : 0) + (S.r.length ? 1 : 0) + (S.p ? 1 : 0) + (S.a ? 1 : 0);
    TOGGLES.forEach(function (t) { if (S[t.k]) n++; });
    return n;
  }
  function countWith(patch) {
    // сколько получится, если применить patch поверх остальных фильтров
    var keep = {}, k;
    for (k in patch) { keep[k] = S[k]; S[k] = patch[k]; }
    var n = L.filter(function (x) { return match(x); }).length;
    for (k in keep) S[k] = keep[k];
    return n;
  }

  /* ---------- карточки ---------- */
  var cards = {};
  var HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3s-7.6-4.6-9.3-9.2C1.4 7.6 3.6 4.3 7 4.3c2 0 3.4 1.1 5 2.9 1.6-1.8 3-2.9 5-2.9 3.4 0 5.6 3.3 4.3 6.8-1.7 4.6-9.3 9.2-9.3 9.2z" stroke-linejoin="round"/></svg>';
  var ARR = function (d) { return '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="' + (d < 0 ? 'M10 3L5 8l5 5' : 'M6 3l5 5-5 5') + '" fill="none" stroke="#1f2a24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'; };

  function altOf(x) { return [x.district || x.place, x.rooms_label, areaTxt(x)].filter(Boolean).join(', '); }

  function buildCard(x, i) {
    var c = el('article', 'card');
    c.dataset.id = x.id;
    c.style.animationDelay = Math.min(i, 8) * 35 + 'ms';
    var photos = (x.photos && x.photos.length) ? x.photos : (x.img ? [x.img.replace(/^\.\.\//, '')] : []);
    var alt = esc(altOf(x));
    var eager = i < 4;
    var slides = photos.map(function (p, j) {
      if (j === 0) return '<div class="slide"><img src="' + esc(p) + '" alt="' + alt + '"' + (eager ? (i < 2 ? ' fetchpriority="high"' : '') : ' loading="lazy"') + ' decoding="async"></div>';
      return '<div class="slide" data-src="' + esc(p) + '"></div>';
    }).join('');
    var tags = [];
    if (isNew(x)) tags.push('<span class="tag new">Новинка</span>');
    if (x.pets) tags.push('<span class="tag">🐾 Pet-friendly</span>');
    if (x.parking) tags.push('<span class="tag">🚗 Паркинг</span>');
    var meta = [x.rooms_label, areaTxt(x), x.floor ? x.floor + ' этаж' : ''].filter(Boolean).map(esc).join('<span class="sep">·</span>');
    var f = features(x);
    var mv = moveLabel(x);
    var href = esc(x.id) + '/';
    c.innerHTML =
      '<div class="ph">' +
        '<a class="ph-link" href="' + href + '" tabindex="-1" aria-hidden="true"><div class="track">' + slides + '</div></a>' +
        (tags.length ? '<div class="tags">' + tags.join('') + '</div>' : '') +
        '<span class="badge">#' + esc(x.id) + '</span>' +
        (photos.length > 1 ? '<button type="button" class="nav prev" tabindex="-1" aria-label="Предыдущее фото" disabled>' + ARR(-1) + '</button><button type="button" class="nav next" tabindex="-1" aria-label="Следующее фото">' + ARR(1) + '</button>' +
          '<div class="dots" aria-hidden="true">' + photos.map(function (_, j) { return '<i' + (j ? '' : ' class="on"') + '></i>'; }).join('') + '</div>' : '') +
        '<button type="button" class="favb" aria-pressed="false" aria-label="Добавить #' + esc(x.id) + ' в подборку">' + HEART + '</button>' +
      '</div>' +
      '<a class="info" href="' + href + '">' +
        (hasPrice(x) ? '<span class="price">' + esc(money(x.price)) + '<small> / мес</small></span>' : '') +
        '<span class="place">📍 ' + esc(x.district || x.place) + (x.micro ? ' <span class="mi">(' + esc(x.micro) + ')</span>' : '') + '</span>' +
        (meta ? '<span class="meta">' + meta + '</span>' : '') +
        (f.length ? '<span class="feat">' + f.map(esc).join(' · ') + '</span>' : '') +
        (mv ? '<span class="move' + (mv.now ? '' : ' later') + '">' + (mv.now ? '⚡ ' : '🗓 ') + esc(mv.t) + '</span>' : '') +
        '<span class="vh">, объявление #' + esc(x.id) + '</span>' +
      '</a>';

    var img0 = c.querySelector('.slide img');
    if (img0) {
      var done = function () { img0.classList.add('ld'); img0.parentNode.classList.add('ok'); };
      if (img0.complete && img0.naturalWidth) done(); else { img0.addEventListener('load', done); img0.addEventListener('error', done); }
    }
    var track_ = c.querySelector('.track'), loaded = false;
    function loadAll() {
      if (loaded) return; loaded = true;
      $$('.slide[data-src]', c).forEach(function (s) {
        var im = new Image(); im.alt = altOf(x); im.decoding = 'async';
        im.onload = im.onerror = function () { im.classList.add('ld'); s.classList.add('ok'); };
        im.src = s.dataset.src; s.removeAttribute('data-src'); s.appendChild(im);
      });
    }
    function idx() { return Math.round(track_.scrollLeft / Math.max(1, track_.clientWidth)); }
    function sync() {
      var i2 = idx();
      $$('.dots i', c).forEach(function (d, j) { d.classList.toggle('on', j === i2); });
      var pv = $('.prev', c), nx = $('.next', c);
      if (pv) pv.disabled = i2 <= 0;
      if (nx) nx.disabled = i2 >= photos.length - 1;
    }
    if (photos.length > 1) {
      track_.addEventListener('scroll', function () { loadAll(); syncD(); }, { passive: true });
      var syncD = debounce(sync, 60);
      track_.addEventListener('touchstart', loadAll, { passive: true });
      c.addEventListener('mouseenter', loadAll);
      $$('.nav', c).forEach(function (b) {
        b.addEventListener('click', function (e) {
          e.preventDefault(); e.stopPropagation(); loadAll();
          var d = b.classList.contains('next') ? 1 : -1;
          track_.scrollTo({ left: (idx() + d) * track_.clientWidth, behavior: 'smooth' });
        });
      });
    }
    $('.favb', c).addEventListener('click', function (e) { e.preventDefault(); toggleFav(x.id, this); });
    $$('a', c).forEach(function (a) { a.addEventListener('click', function () { track('card_' + x.id); }); });
    c.addEventListener('mouseenter', function () { if (mapApi) mapApi.hover(x.id, true); });
    c.addEventListener('mouseleave', function () { if (mapApi) mapApi.hover(x.id, false); });
    return c;
  }

  /* ---------- подборка ---------- */
  function toggleFav(id, btn) {
    var i = fav.indexOf(id);
    if (i >= 0) fav.splice(i, 1); else { fav.push(id); track('fav_' + id); }
    saveFav();
    if (btn && i < 0) { btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop'); }
    if (S.sel && !fav.length) S.sel = false;
    render({ keepMap: true });
  }
  function favListed() { return fav.filter(function (id) { return BY[id]; }); }
  function favMessage(ids) {
    var items = ids.map(function (id) { var x = BY[id]; return '#' + id + ' (' + [x.district || x.place, areaTxt(x)].filter(Boolean).join(', ') + ')'; });
    return 'Здравствуйте! ' + (items.length === 1 ? 'Меня интересует квартира: ' : 'Меня интересуют квартиры: ') + items.join(', ') + '. Хочу записаться на просмотр.';
  }
  function shareUrl(ids) {   // 20.12: метки, чтобы видеть, сколько людей приходит по пересланным подборкам
    return location.origin + location.pathname + '?utm_source=share&utm_medium=user&utm_campaign=share_selection&utm_content=' + ids.length + '_kv#fav=' + ids.join(',');
  }
  function renderFavbar() {
    var ids = favListed();
    var bar = $('#favbar');
    var on = ids.length > 0;
    bar.hidden = !on;
    document.body.classList.toggle('has-fav', on);
    $$('.fav-tg').forEach(function (b) { b.hidden = !S.sel; });   // чип виден, только когда включён
    if (!on) return;
    $('#favTxt').innerHTML = '<span class="fl">В подборке </span><b>' + kv(ids.length) + '</b><small>в подборке</small>';
    $('#favSend').href = MGR + '?text=' + encodeURIComponent(favMessage(ids));
  }
  function copy(text) {
    function fallback() {
      var ta = el('textarea'); ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:-100px;opacity:0';
      document.body.appendChild(ta); ta.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
      ta.remove();
      return ok ? Promise.resolve() : Promise.reject();
    }
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).catch(fallback);
    return fallback();
  }
  var toastT;
  function toast(t) {
    var e = $('#toast'); e.textContent = t; e.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(function () { e.classList.remove('on'); }, 2200);
  }
  function shareFav() {
    var ids = favListed(); if (!ids.length) return;
    var url = shareUrl(ids);
    track('share_selection');
    var coarse = window.matchMedia('(pointer:coarse)').matches;
    if (coarse && navigator.share) {
      navigator.share({ title: 'Подборка квартир · Serbia4Rent', text: 'Подборка из ' + kvGen(ids.length) + ' в Белграде', url: url }).catch(function () {});
      return;
    }
    copy(url).then(function () { toast('Ссылка скопирована'); }, function () { window.prompt('Скопируйте ссылку на подборку', url); });
  }

  /* ---------- плашка «Подборка из N квартир» ---------- */
  function renderShared() {
    var box = $('#shared');
    if (!S.shared) { box.hidden = true; box.innerHTML = ''; return; }
    var have = S.shared.filter(function (id) { return BY[id]; });
    var gone = S.shared.filter(function (id) { return !BY[id]; });
    var allSaved = have.length && have.every(function (id) { return fav.indexOf(id) >= 0; });
    box.hidden = false;
    box.innerHTML = '<div class="shared-in"><div class="grow"><b>♥ ' + (have.length ? 'Подборка из ' + kvGen(have.length) : 'Квартиры из подборки уже сданы') + '</b>' +
      '<p>' + (have.length ? 'Вам прислали ссылку на эти квартиры.' : 'Посмотрите другие свободные варианты.') + '</p>' +
      (gone.length ? '<div class="gone">' + gone.map(function (id) { return '<span>#' + esc(id) + ' уже сдана</span>'; }).join('') + '</div>' : '') +
      '</div><div class="shared-acts">' +
      (have.length ? '<button type="button" class="btn btn-line" id="shSave"' + (allSaved ? ' disabled' : '') + '>' + (allSaved ? '✓ Сохранено' : '♡ Сохранить к себе') + '</button>' : '') +
      '<button type="button" class="btn btn-accent" id="shAll">Показать все</button></div></div>';
    var sv = $('#shSave');
    if (sv) sv.addEventListener('click', function () {
      have.forEach(function (id) { if (fav.indexOf(id) < 0) fav.push(id); });
      saveFav(); toast('Сохранено в вашу подборку'); render({ keepMap: true });
    });
    $('#shAll').addEventListener('click', function () { S.shared = null; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  }

  /* ---------- фильтры: общие элементы для поповера и шторки ---------- */
  var updaters = [];
  function setS(k, v, ev) {
    S[k] = v; normalize(); track('filter_' + (ev || k)); render();
  }
  function chipsDistricts() {
    var names = DIST_ORDER.filter(function (d) { return L.some(function (x) { return x.district === d; }); });
    L.forEach(function (x) { if (x.district && names.indexOf(x.district) < 0) names.push(x.district); });
    var box = el('div', 'chips');
    names.forEach(function (d) {
      var b = el('button', 'chip'); b.type = 'button';
      b.innerHTML = esc(d) + ' <small></small>';
      b.addEventListener('click', function () {
        var a = S.d.slice(), i = a.indexOf(d); if (i >= 0) a.splice(i, 1); else a.push(d);
        setS('d', a);
      });
      box.appendChild(b);
      updaters.push(function () {
        var n = L.filter(function (x) { return x.district === d && match(x, 'd'); }).length;
        b.setAttribute('aria-pressed', S.d.indexOf(d) >= 0);
        b.lastChild.textContent = n;
        b.classList.toggle('dim', n === 0);
      });
    });
    return box;
  }
  function chipsRooms() {
    var box = el('div', 'chips');
    ROOMS.forEach(function (r) {
      if (!L.some(function (x) { return x.rooms === r[0]; })) return;
      var b = el('button', 'chip'); b.type = 'button';
      b.innerHTML = esc(r[1]) + ' <small></small>';
      b.setAttribute('aria-label', r[1] === 'Студия' || r[1] === 'Дом' ? r[1] : r[1] + ' комн.');
      b.addEventListener('click', function () {
        var a = S.r.slice(), i = a.indexOf(r[0]); if (i >= 0) a.splice(i, 1); else a.push(r[0]);
        setS('r', a);
      });
      box.appendChild(b);
      updaters.push(function () {
        var n = L.filter(function (x) { return x.rooms === r[0] && match(x, 'r'); }).length;
        b.setAttribute('aria-pressed', S.r.indexOf(r[0]) >= 0);
        b.lastChild.textContent = n;
        b.classList.toggle('dim', n === 0);
      });
    });
    return box;
  }
  function rangeArea() { return rangeBox('a', AMIN, AMAX, STEP, 'Площадь', 'м²', function (n) { return n + ' м²'; }); }
  function rangePrice() { return rangeBox('p', PMIN, PMAX, PSTEP, 'Цена', '€ в месяц', money); }
  // двойной ползунок: key — поле состояния (S.a / S.p), fmt — подпись значения
  function rangeBox(key, MIN, MAX, step, name, unit, fmt) {
    var w = el('div', 'range');
    w.innerHTML = '<div class="range-val"></div><div class="dual"><span class="rail"></span><span class="fill"></span>' +
      '<input type="range" aria-label="' + name + ' от, ' + unit + '"><input type="range" aria-label="' + name + ' до, ' + unit + '"></div>' +
      '<div class="range-scale"><span>' + esc(fmt(MIN)) + '</span><span>' + esc(fmt(MAX)) + '</span></div>';
    var ins = $$('input', w), fill = $('.fill', w), val = $('.range-val', w);
    ins.forEach(function (i) { i.min = MIN; i.max = MAX; i.step = step; });
    function cur() { return S[key] || [MIN, MAX]; }
    function span2(lo, hi) { return fmt(lo).replace(/\u00a0€$/, '').replace(/ м²$/, '') + '–' + fmt(hi); }   // «400–1 500 €», «25–60 м²»
    function paint(lo, hi) {
      var span = Math.max(1, MAX - MIN);
      fill.style.left = ((lo - MIN) / span * 100) + '%';
      fill.style.right = ((MAX - hi) / span * 100) + '%';
      val.innerHTML = (lo <= MIN && hi >= MAX) ? 'Любая <small>' + esc(span2(MIN, MAX)) + '</small>' : esc(span2(lo, hi));
    }
    var commit = debounce(function () { track('filter_' + key); }, 600);
    ins.forEach(function (inp, k) {
      inp.addEventListener('input', function () {
        var lo = +ins[0].value, hi = +ins[1].value;
        if (lo > hi) { if (k === 0) { lo = hi; ins[0].value = lo; } else { hi = lo; ins[1].value = hi; } }
        S[key] = [lo, hi]; normalize(); paint(lo, hi); render({ fromRange: true }); commit();
      });
    });
    updaters.push(function () {
      var c = cur();
      ins.forEach(function (inp, k) { if (document.activeElement !== inp) inp.value = c[k]; });
      paint(c[0], c[1]);
    });
    return w;
  }
  function toggleRows(keys) {
    var box = el('div', 'tgls');
    keys.forEach(function (k) {
      var t = TG[k];
      var r = el('div', 'tgl'); r.setAttribute('role', 'switch'); r.tabIndex = 0;
      r.innerHTML = '<span><span aria-hidden="true">' + t.ic + '</span> ' + esc(t.t) + ' <small></small></span><span class="sw" aria-hidden="true"></span>';
      function flip() { setS(k, !S[k]); }
      r.addEventListener('click', flip);
      r.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); } });
      box.appendChild(r);
      updaters.push(function () {
        var o = {}; o[k] = true;
        var n = countWith(o);
        r.setAttribute('aria-checked', !!S[k]);
        r.querySelector('small').textContent = S[k] ? '' : n;
        r.classList.toggle('dim', !S[k] && n === 0);
        r.hidden = k === 'sel' && !favListed().length && !S.sel;
      });
    });
    return box;
  }
  function sortChips() {
    var box = el('div', 'chips sortchips');
    [['new', 'Сначала новые'], ['price_asc', 'Сначала дешевле'], ['price_desc', 'Сначала дороже'], ['area_asc', 'Площадь ↑'], ['area_desc', 'Площадь ↓']].forEach(function (o) {
      var b = el('button', 'chip'); b.type = 'button'; b.textContent = o[1];
      b.addEventListener('click', function () { S.sort = o[0]; $('#sort').value = o[0]; track('filter_sort'); render(); });
      box.appendChild(b);
      updaters.push(function () { b.setAttribute('aria-pressed', S.sort === o[0]); });
    });
    return box;
  }
  function section(title, node, id) {
    var s = el('section'); if (id) s.id = id;
    s.appendChild(el('h4', null, esc(title))); s.appendChild(node); return s;
  }
  function runUpdaters() { updaters.forEach(function (f) { f(); }); }

  /* поповер на десктопе */
  var popKey = null, popBtn = null;
  function openPop(key, btn) {
    var pop = $('#pop');
    if (popKey === key) return closePop();
    closePop(true);
    updaters = [];
    pop.innerHTML = '';
    if (key === 'd') pop.appendChild(section('Район', chipsDistricts()));
    if (key === 'p') pop.appendChild(section('Цена в месяц', rangePrice()));
    if (key === 'r') pop.appendChild(section('Комнаты', chipsRooms()));
    if (key === 'a') pop.appendChild(section('Площадь', rangeArea()));
    var foot = el('div', 'pop-foot');
    foot.innerHTML = '<button type="button" class="linkbtn">Очистить</button><button type="button" class="btn btn-accent">Готово</button>';
    foot.firstChild.addEventListener('click', function () { if (key === 'a' || key === 'p') setS(key, null); else setS(key, []); });
    foot.lastChild.addEventListener('click', function () { closePop(); });
    pop.appendChild(foot);
    pop.hidden = false;
    popKey = key; popBtn = btn;
    btn.setAttribute('aria-expanded', 'true');
    var bar = $('#fbar').getBoundingClientRect(), b = btn.getBoundingClientRect();
    var w = pop.offsetWidth;
    var left = Math.max(16, Math.min(b.left - bar.left, window.innerWidth - w - 16));
    pop.style.left = left + 'px';
    pop.style.top = (b.bottom - bar.top + 8) + 'px';
    runUpdaters();
    var f = pop.querySelector('button.chip, input'); if (f) f.focus({ preventScroll: true });
  }
  function closePop(silent) {
    var pop = $('#pop');
    if (!popKey) return;
    pop.hidden = true; pop.innerHTML = '';
    if (popBtn) { popBtn.setAttribute('aria-expanded', 'false'); if (!silent) popBtn.focus({ preventScroll: true }); }
    popKey = null; popBtn = null; updaters = [];
  }

  /* шторка (телефон, планшет, «Фильтры») */
  var sheetOpen = false, sheetReturn = null;
  function openSheet(focusSec) {
    closePop(true);
    updaters = [];
    var body = $('#sheetBody'); body.innerHTML = '';
    body.appendChild(section('Район', chipsDistricts(), 'shD'));
    body.appendChild(section('Цена в месяц', rangePrice(), 'shP'));
    body.appendChild(section('Комнаты', chipsRooms(), 'shR'));
    body.appendChild(section('Площадь', rangeArea(), 'shA'));
    var t = section('Дополнительно', toggleRows(['pets', 'park', 'lift', 'now', 'sel']));
    body.appendChild(t);
    body.appendChild(section('Сортировка', sortChips()));
    sheetReturn = document.activeElement;
    $('#sheet').hidden = false; sheetOpen = true;
    document.body.classList.add('lock');
    runUpdaters(); updateSheetBtn();
    if (focusSec) { var s = $('#' + focusSec, body); if (s) body.scrollTop += s.getBoundingClientRect().top - body.getBoundingClientRect().top - 8; }
    setTimeout(function () { var f = $('#sheet .sheet-box'); f && f.focus({ preventScroll: true }); }, 30);
  }
  function closeSheet() {
    if (!sheetOpen) return;
    $('#sheet').hidden = true; sheetOpen = false; updaters = [];
    if (!document.body.classList.contains('map-open')) document.body.classList.remove('lock');
    if (sheetReturn && sheetReturn.focus) sheetReturn.focus({ preventScroll: true });
  }
  function updateSheetBtn() {
    if (!sheetOpen) return;
    var n = L.filter(function (x) { return match(x); }).length;
    $('#sheetGo').textContent = n ? 'Показать ' + kv(n) : 'Ничего не найдено';
  }

  /* кнопки в строке фильтров */
  function renderBar(nFound) {
    var dB = $('[data-open="d"]'), rB = $('[data-open="r"]'), aB = $('[data-open="a"]'), pB = $('[data-open="p"]');
    $('.fbtn-t', dB).textContent = !S.d.length ? 'Район' : S.d.length === 1 ? S.d[0] : 'Район · ' + S.d.length;
    dB.classList.toggle('on', S.d.length > 0);
    var rl = S.r.map(function (k) { for (var i = 0; i < ROOMS.length; i++) if (ROOMS[i][0] === k) return ROOMS[i][1]; return k; });
    $('.fbtn-t', rB).textContent = !S.r.length ? 'Комнаты' : S.r.length <= 2 ? (S.r.length === 1 && /Студия|Дом/.test(rl[0]) ? rl[0] : rl.join(', ') + (/Студия|Дом/.test(rl.join()) ? '' : ' комн.')) : 'Комнаты · ' + S.r.length;
    rB.classList.toggle('on', S.r.length > 0);
    $('.fbtn-t', aB).textContent = S.a ? S.a[0] + '–' + S.a[1] + ' м²' : 'Площадь';
    aB.classList.toggle('on', !!S.a);
    $('.fbtn-t', pB).textContent = S.p ? rangeLbl(S.p, PMIN, PMAX, money) : 'Цена';
    pB.classList.toggle('on', !!S.p);
    $$('.fbtn.tg').forEach(function (b) {
      var k = b.dataset.tg;
      b.setAttribute('aria-pressed', !!S[k]);
      var o = {}; o[k] = true;
      b.classList.toggle('dim', !S[k] && countWith(o) === 0);
    });
    var ac = activeCount();
    // на телефоне в строке видны не все фильтры: на кнопке общее число, на широком экране только спрятанные
    var hiddenN = isPhone() ? ac : ['park', 'lift', 'now'].filter(function (k) { var b = $('.fbtn[data-tg="' + k + '"]'); return S[k] && !(b && b.offsetParent); }).length;
    var fc = $('#fcount'); fc.hidden = !hiddenN; fc.textContent = hiddenN;
    $('#moreBtn').classList.toggle('on', hiddenN > 0);
    $('#moreBtn').setAttribute('aria-label', 'Все фильтры' + (ac ? ', активно: ' + ac : ''));
    $('#reset').hidden = !(ac || S.inView);
    $('#found').innerHTML = '<span class="fw">' + (S.inView ? 'В области карты ' : (nFound % 10 === 1 && nFound % 100 !== 11 ? 'Найдена ' : 'Найдено ')) + '</span><b>' + nFound + '</b> ' + plural(nFound, 'квартира', 'квартиры', 'квартир');
    $('#sort').value = S.sort;
  }

  /* ---------- пустой результат ---------- */
  function askText() {
    var p = [];
    if (S.d.length) p.push(S.d.join(' или '));
    if (S.r.length) p.push(S.r.map(function (k) { return ROOMS_ASK[k]; }).join(' или '));
    if (S.p) p.push(rangeLbl(S.p, PMIN, PMAX, function (n) { return money(n).replace(/\u00a0/g, ' '); }));
    if (S.a) p.push(S.a[0] <= AMIN ? 'до ' + S.a[1] + ' м²' : S.a[1] >= AMAX ? 'от ' + S.a[0] + ' м²' : S.a[0] + '–' + S.a[1] + ' м²');
    ['pets', 'park', 'lift', 'now'].forEach(function (k) { if (S[k]) p.push(TG[k].ask); });
    return 'Здравствуйте! Ищу квартиру' + (p.length ? ': ' + p.join(', ') : '') + '.';
  }
  function renderEmpty(show) {
    var box = $('#empty');
    if (!show) { box.hidden = true; return; }
    var inView = S.inView && view;
    box.hidden = false;
    box.innerHTML = '<div class="em" aria-hidden="true">🔍</div>' +
      '<h3>' + (inView && !activeCount() ? 'В этой части карты квартир нет' : 'По таким параметрам сейчас ничего нет') + '</h3>' +
      '<p>' + (inView ? 'Сдвиньте или отдалите карту, либо выключите поиск в видимой области.' : 'Попробуйте убрать часть фильтров, расширить бюджет или площадь.') + '</p>' +
      '<div class="acts"><button type="button" class="btn btn-accent" id="emReset">Сбросить фильтры</button></div>' +
      '<div class="ask"><p>Напишите менеджеру, что ищете, и мы сообщим, когда появится подходящий вариант.</p>' +
      '<a class="btn btn-line" id="emAsk" href="' + esc(MGR + '?text=' + encodeURIComponent(askText())) + '">💬 Написать менеджеру</a></div>';
    $('#emReset').addEventListener('click', resetAll);
    $('#emAsk').addEventListener('click', function () { track('cta_manager'); });
    var key = location.hash;
    if (key !== lastEmptyKey) { lastEmptyKey = key; track('empty'); }
  }
  function resetAll() {
    var keep = { sort: S.sort, shared: S.shared };
    S = freshState(); S.sort = keep.sort; S.shared = keep.shared;
    var iv = $('#inView'); if (iv) iv.checked = false;
    track('filter_reset');
    render();
  }

  /* ---------- главный рендер ---------- */
  var firstPaint = true;
  function render(opt) {
    opt = opt || {};
    normalize();
    var base = L.filter(function (x) { return match(x, 'view'); });   // для карты
    var list = sorted(base.filter(function (x) { return match(x); }));
    var grid = $('#list');
    if (firstPaint) { grid.innerHTML = ''; firstPaint = false; }
    // карточки создаются один раз, дальше только переставляются (фото не перезагружаются)
    var frag = document.createDocumentFragment();
    list.forEach(function (x, i) {
      var c = cards[x.id] || (cards[x.id] = buildCard(x, i));
      var on = fav.indexOf(x.id) >= 0;
      var fb = c.querySelector('.favb');
      fb.setAttribute('aria-pressed', on);
      fb.setAttribute('aria-label', (on ? 'Убрать #' : 'Добавить #') + x.id + (on ? ' из подборки' : ' в подборку'));
      frag.appendChild(c);
    });
    grid.innerHTML = '';
    grid.appendChild(frag);
    renderEmpty(!list.length);
    renderBar(list.length);
    renderShared();
    renderFavbar();
    runUpdaters();
    updateSheetBtn();
    if (!opt.noHash) writeHash();
    if (mapApi) mapApi.update(base, list, opt);
    renderRibbon(list);
  }

  /* ---------- лента мини-карточек на полноэкранной карте ---------- */
  var ribbonIds = '';
  function renderRibbon(list) {
    var rb = $('#ribbon');
    var withGeo = list.filter(function (x) { return x.lat != null; });
    var key = withGeo.map(function (x) { return x.id + (fav.indexOf(x.id) >= 0 ? '+' : ''); }).join(',');
    if (key === ribbonIds) return;
    ribbonIds = key;
    rb.innerHTML = withGeo.map(function (x) {
      var ph = (x.photos && x.photos[0]) || (x.img || '').replace(/^\.\.\//, '');
      return '<a class="rc" href="' + esc(x.id) + '/" data-id="' + esc(x.id) + '">' +
        '<span class="rph" style="background-image:url(\'' + esc(ph) + '\')"><span class="rid">#' + esc(x.id) + '</span></span>' +
        '<span class="rtx">' + (hasPrice(x) ? '<span class="rpr">' + esc(money(x.price)) + '<small> / мес</small></span>' : '') + '<b>' + esc(placeTxt(x)) + (fav.indexOf(x.id) >= 0 ? '<span class="rfav" aria-label="в подборке">♥</span>' : '') + '</b>' +
        '<span>' + esc([x.rooms_label, areaTxt(x)].filter(Boolean).join(' · ')) + '</span></span></a>';
    }).join('');
    $$('.rc', rb).forEach(function (a) { a.addEventListener('click', function () { track('card_' + a.dataset.id); }); });
  }
  function ribbonFocus(id) {
    var rb = $('#ribbon'), a = rb.querySelector('.rc[data-id="' + id + '"]');
    $$('.rc.on', rb).forEach(function (r) { r.classList.remove('on'); });
    if (!a) return;
    a.classList.add('on');
    ribbonLock = Date.now();
    rb.scrollTo({ left: a.offsetLeft - (rb.clientWidth - a.offsetWidth) / 2, behavior: 'smooth' });
  }
  var ribbonLock = 0;
  function initRibbon() {
    var rb = $('#ribbon');
    rb.addEventListener('scroll', debounce(function () {
      if (!mapApi || Date.now() - ribbonLock < 700) return;
      var mid = rb.scrollLeft + rb.clientWidth / 2, best = null, bd = 1e9;
      $$('.rc', rb).forEach(function (a) { var d = Math.abs(a.offsetLeft + a.offsetWidth / 2 - mid); if (d < bd) { bd = d; best = a; } });
      if (!best) return;
      $$('.rc.on', rb).forEach(function (r) { r.classList.remove('on'); });
      best.classList.add('on');
      mapApi.select(best.dataset.id, { pan: true });
    }, 140), { passive: true });
  }

  /* ---------- карта ---------- */
  function loadCss(href) {
    return new Promise(function (res) { var l = el('link'); l.rel = 'stylesheet'; l.href = href; l.crossOrigin = ''; l.onload = l.onerror = res; document.head.appendChild(l); });
  }
  function loadJs(src) {
    return new Promise(function (res, rej) { var s = el('script'); s.src = src; s.crossOrigin = ''; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }
  var leafletP = null;
  function ensureMap() {
    if (leafletP) return leafletP;
    leafletP = Promise.all([loadCss(LEAFLET + 'leaflet.min.css'), loadCss(CLUSTER + 'MarkerCluster.min.css'), loadJs(LEAFLET + 'leaflet.min.js')])
      .then(function () { return loadJs(CLUSTER + 'leaflet.markercluster.min.js'); })
      .then(initMap)
      .catch(function () {
        leafletP = null;
        $('#map').innerHTML = '<div class="map-ph">Не удалось загрузить карту. <button type="button" class="linkbtn" id="mapRetry">Повторить</button></div>';
        $('#mapRetry').addEventListener('click', function () { $('#map').innerHTML = '<div class="map-ph"><span class="spin"></span>Загружаем карту…</div>'; ensureMap(); });
      });
    return leafletP;
  }

  /* Подложка: OpenFreeMap (векторная, без ключа, с русскими названиями), рисует MapLibre внутри Leaflet.
     Тайлы tile.openstreetmap.org остались запасными: они отдают картинку «Access blocked» браузерам,
     которые не передают Referer, поэтому основными их не делать. CARTO требует ключ. */
  var MAPLIBRE = 'https://cdnjs.cloudflare.com/ajax/libs/maplibre-gl/4.7.1/';
  var MAPLIBRE_LEAFLET = 'https://cdn.jsdelivr.net/npm/@maplibre/maplibre-gl-leaflet@0.0.22/leaflet-maplibre-gl.js';
  var BASE_STYLE = 'https://tiles.openfreemap.org/styles/positron';
  var OSM_ATTR = '© участники <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
  function addRaster(map) {
    window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, className: 'tiles', referrerPolicy: 'strict-origin-when-cross-origin', attribution: OSM_ATTR
    }).addTo(map);
  }
  function hasWebGL() {
    try { var c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
  }
  function russianStyle(st) {
    st.layers.forEach(function (l) {
      var tf = l.layout && l.layout['text-field'];
      if (tf && JSON.stringify(tf).indexOf('name') > -1) l.layout['text-field'] = ['coalesce', ['get', 'name:ru'], ['get', 'name']];
      if (/^label_/.test(l.id)) { l.paint = l.paint || {}; l.paint['text-color'] = '#7d867f'; }   // города и посёлки: мягче, чтобы не спорили с ценами
    });
    return st;
  }
  function addBase(map) {
    if (!hasWebGL()) { addRaster(map); return; }
    Promise.all([
      fetch(BASE_STYLE).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }),
      loadCss(MAPLIBRE + 'maplibre-gl.min.css'),
      loadJs(MAPLIBRE + 'maplibre-gl.js').then(function () { return loadJs(MAPLIBRE_LEAFLET); })
    ]).then(function (r) {
      window.L.maplibreGL({ style: russianStyle(r[0]), attribution: '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © OpenMapTiles, ' + OSM_ATTR }).addTo(map);
    }).catch(function (e) { if (window.console) console.warn('карта: запасная подложка', e); addRaster(map); });
  }

  function initMap() {
    var Lf = window.L;
    var mapEl = $('#map'); mapEl.innerHTML = '';
    var map = Lf.map(mapEl, { zoomControl: false, attributionControl: true, minZoom: 10, maxZoom: 18, tap: true, scrollWheelZoom: true });
    map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>');
    Lf.control.zoom({ position: 'topright', zoomInTitle: 'Приблизить', zoomOutTitle: 'Отдалить' }).addTo(map);
    addBase(map);
    map.setView([44.805, 20.46], 12);

    var cluster = Lf.markerClusterGroup({
      showCoverageOnHover: false, maxClusterRadius: 42, spiderfyOnMaxZoom: true, zoomToBoundsOnClick: true,
      spiderfyDistanceMultiplier: 1.6, chunkedLoading: false,
      iconCreateFunction: function (c) {
        var n = c.getChildCount();
        return Lf.divIcon({ html: '<div class="cl" aria-label="' + kv(n) + '">' + n + '</div>', className: 'clw', iconSize: [44, 44] });
      }
    });
    map.addLayer(cluster);

    var markers = {}, selected = null, shown = [];
    function pinHtml(x, on) {
      return '<div class="pin' + (on ? ' on' : '') + (fav.indexOf(x.id) >= 0 ? ' fav' : '') + '">' + esc(priceTxt(x) || areaTxt(x) || '#' + x.id) + '</div>';
    }
    function marker(x) {
      if (markers[x.id]) return markers[x.id];
      var m = Lf.marker([x.lat, x.lon], {
        icon: Lf.divIcon({ className: 'pinw', html: pinHtml(x), iconSize: [0, 0] }),
        title: '#' + x.id + ', ' + altOf(x), keyboard: true, riseOnHover: true
      });
      m._x = x;
      m.on('click', function () { onMarker(x.id); });
      markers[x.id] = m;
      return m;
    }
    function pinEl(id) { var m = markers[id]; var e = m && m.getElement(); return e && e.querySelector('.pin'); }
    function setPin(id, on) {
      var p = pinEl(id); if (p) p.classList.toggle('on', on);
      var m = markers[id]; if (m) m.setZIndexOffset(on ? 1000 : 0);
      var par = m && cluster.getVisibleParent(m);
      if (par && par !== m && par.getElement()) { var c = par.getElement().querySelector('.cl'); if (c) c.classList.toggle('on', on); }
    }
    function popupHtml(x) {
      var ph = (x.photos && x.photos[0]) || (x.img || '').replace(/^\.\.\//, '');
      return '<a class="mini" href="' + esc(x.id) + '/">' +
        '<span class="mph" style="background-image:url(\'' + esc(ph) + '\')"><span class="badge">#' + esc(x.id) + '</span></span>' +
        '<span class="mtx">' + (hasPrice(x) ? '<span class="mpr">' + esc(money(x.price)) + '<small> / мес</small></span>' : '') + '<b>📍 ' + esc(placeTxt(x)) + '</b><span>' + esc([x.rooms_label, areaTxt(x), x.floor ? x.floor + ' этаж' : ''].filter(Boolean).join(' · ')) + '</span>' +
        '<em>Открыть объявление →</em></span></a>';
    }
    function select(id, o) {
      o = o || {};
      if (selected && selected !== id) setPin(selected, false);
      selected = id; setPin(id, true);
      if (o.pan && markers[id]) {
        var m = markers[id];
        var vis = cluster.getVisibleParent(m) === m && map.getBounds().pad(-0.1).contains(m.getLatLng());
        if (!vis) cluster.zoomToShowLayer(m, function () { setPin(id, true); });
      }
    }
    function onMarker(id) {
      var x = BY[id]; if (!x) return;
      select(id);
      if (isDesk()) {
        Lf.popup({ offset: [0, -10], maxWidth: 260, minWidth: 250, autoPanPadding: [30, 30], className: 'pp' })
          .setLatLng([x.lat, x.lon]).setContent(popupHtml(x)).openOn(map);
        var c = cards[id];
        if (c && c.isConnected) {
          c.scrollIntoView({ behavior: 'smooth', block: 'center' });
          $$('.card.hl').forEach(function (k) { k.classList.remove('hl'); });
          c.classList.add('hl'); setTimeout(function () { c.classList.remove('hl'); }, 2200);
        }
      } else {
        ribbonFocus(id);
      }
      track('map_pin_' + id);
    }
    map.on('popupopen', function (e) {
      var a = e.popup.getElement().querySelector('.mini');
      if (a) a.addEventListener('click', function () { track('card_' + a.getAttribute('href').replace('/', '')); });
    });
    map.on('popupclose', function () { if (selected) { setPin(selected, false); selected = null; } });
    cluster.on('animationend spiderfied unspiderfied', function () { if (selected) setPin(selected, true); });
    map.on('zoomend', function () { if (selected) setTimeout(function () { setPin(selected, true); }, 0); toggleLabels(); });

    var moved = debounce(function () {
      view = map.getBounds();
      if (S.inView) render({ keepMap: true, fromMap: true, noHash: true });
    }, 250);
    map.on('moveend', moved);

    /* районы */
    var dLayer = null, labels = Lf.layerGroup();
    function dStyle(f) {
      var on = S.d.indexOf(f.properties.name) >= 0;
      return { color: '#2f6b4f', weight: on ? 2.4 : 1.4, opacity: on ? .9 : .55, dashArray: on ? null : '5 5', fillColor: '#2f6b4f', fillOpacity: on ? .12 : .035 };
    }
    function toggleLabels() {
      var z = map.getZoom();
      if (z >= 12 && !map.hasLayer(labels)) labels.addTo(map);
      if (z < 12 && map.hasLayer(labels)) map.removeLayer(labels);
    }
    fetch('assets/districts.geojson').then(function (r) { return r.ok ? r.json() : null; }).then(function (g) {
      if (!g) return;
      dLayer = Lf.geoJSON(g, {
        style: dStyle,
        onEachFeature: function (f, layer) {
          var name = f.properties.name;
          layer.on('click', function (e) {
            var a = S.d.slice(), i = a.indexOf(name);
            if (i >= 0) a.splice(i, 1); else a.push(name);
            S.d = a; track('filter_d_map');
            toast(i >= 0 ? 'Район «' + name + '» убран из фильтра' : 'Фильтр: ' + a.join(', '));
            render({ keepMap: true });
            Lf.DomEvent.stopPropagation(e);
          });
          layer.on('mouseover', function () { if (S.d.indexOf(name) < 0) layer.setStyle({ fillOpacity: .07, opacity: .7 }); });
          layer.on('mouseout', function () { dLayer.resetStyle(layer); });
          if (f.properties.label) {
            Lf.marker(f.properties.label, { icon: Lf.divIcon({ className: 'dlabel', html: esc(name), iconSize: null }), interactive: false, keyboard: false }).addTo(labels);
          }
        }
      }).addTo(map);
      dLayer.bringToBack();
      toggleLabels();
    }).catch(function () {});

    var firstFit = true;
    function fit(base, animate) {
      var pts = base.filter(function (x) { return x.lat != null; }).map(function (x) { return [x.lat, x.lon]; });
      if (!pts.length) return;
      var opts = { maxZoom: 15, animate: !!animate };
      if (isDesk()) {
        // карта прилипает к верху только после прокрутки: учитываем часть, которая пока ниже экрана
        var rc = mapEl.getBoundingClientRect(), hidden = Math.max(0, Math.min(rc.height - 200, rc.bottom - window.innerHeight));
        opts.paddingTopLeft = [50, 60]; opts.paddingBottomRight = [50, 50 + hidden];
      }
      else { opts.paddingTopLeft = [24, 70]; opts.paddingBottomRight = [24, 150]; }
      if (pts.length === 1) map.setView(pts[0], 15, { animate: !!animate });
      else map.fitBounds(Lf.latLngBounds(pts), opts);
    }

    mapApi = {
      map: map,
      update: function (base, list, opt) {
        var withGeo = base.filter(function (x) { return x.lat != null; });
        var key = withGeo.map(function (x) { return x.id + (fav.indexOf(x.id) >= 0 ? '+' : ''); }).join(',');
        if (key !== shown.key) {
          cluster.clearLayers();
          cluster.addLayers(withGeo.map(function (x) {
            var m = marker(x);
            m.setIcon(Lf.divIcon({ className: 'pinw', html: pinHtml(x, x.id === selected), iconSize: [0, 0] }));
            return m;
          }));
          var changedSet = shown.ids !== withGeo.map(function (x) { return x.id; }).join(',');
          shown = { key: key, ids: withGeo.map(function (x) { return x.id; }).join(',') };
          if (selected && !withGeo.some(function (x) { return x.id === selected; })) { map.closePopup(); selected = null; }
          if ((changedSet && !S.inView && !opt.fromMap) || firstFit) { fit(withGeo, !firstFit); firstFit = false; }
        }
        if (dLayer) dLayer.setStyle(dStyle);
        $$('.dlabel').forEach(function (e) { e.classList.toggle('sel', S.d.indexOf(e.textContent) >= 0); });
      },
      hover: function (id, on) {
        if (on) setPin(id, true); else if (id !== selected) setPin(id, false);
      },
      select: select,
      resize: function () { map.invalidateSize({ animate: false }); },
      refit: function () { fit(L.filter(function (x) { return match(x, 'view'); }), false); }
    };
    view = map.getBounds();
    render({ noHash: true });
    setTimeout(function () { map.invalidateSize(); mapApi.refit(); }, 60);
  }

  /* ---------- полноэкранная карта на телефоне ---------- */
  var mapOpen = false;
  function openMapMobile(push) {
    if (mapOpen) return;
    mapOpen = true;
    $('#mapCol').classList.add('open');
    document.body.classList.add('map-open', 'lock');
    var fab = $('#fab');
    $('.fab-i', fab).textContent = '☰'; $('.fab-t', fab).textContent = 'Список';
    fab.setAttribute('aria-label', 'Показать списком');
    if (push !== false) { try { history.pushState({ s4rMap: 1 }, '', location.href); } catch (e) {} }
    track('map_open');
    ensureMap().then(function () { if (mapApi) { mapApi.resize(); if (!S.inView) mapApi.refit(); } });
  }
  function closeMapMobile(fromPop) {
    if (!mapOpen) return;
    mapOpen = false;
    $('#mapCol').classList.remove('open');
    document.body.classList.remove('map-open');
    if (!sheetOpen) document.body.classList.remove('lock');
    var fab = $('#fab');
    $('.fab-i', fab).textContent = '🗺'; $('.fab-t', fab).textContent = 'Карта';
    fab.setAttribute('aria-label', 'Показать на карте');
    if (S.inView) { S.inView = false; $('#inView').checked = false; render(); }
    if (!fromPop && history.state && history.state.s4rMap) { try { history.back(); } catch (e) {} }
  }

  /* ---------- ошибки загрузки ---------- */
  function showError() {
    $('#list').innerHTML = '';
    var box = $('#empty'); box.hidden = false;
    box.innerHTML = '<div class="em" aria-hidden="true">😕</div><h3>Не удалось загрузить объявления</h3>' +
      '<p>Проверьте подключение и попробуйте ещё раз. Или напишите менеджеру, он пришлёт свободные варианты.</p>' +
      '<div class="acts"><button type="button" class="btn btn-line" id="errRetry">Обновить</button>' +
      '<a class="btn btn-accent" href="' + MGR + '" data-ev="cta_manager">💬 Написать менеджеру</a></div>';
    $('#errRetry').addEventListener('click', function () { location.reload(); });
    $('#found').textContent = '';
  }

  /* ---------- события ---------- */
  function bind() {
    $$('[data-open]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        var k = b.dataset.open;
        if (isPhone() || (!isDesk() && (k === 'a' || k === 'p'))) openSheet({ d: 'shD', r: 'shR', p: 'shP', a: 'shA' }[k]);
        else openPop(k, b);
      });
    });
    $$('.fbtn.tg').forEach(function (b) {
      b.addEventListener('click', function () { setS(b.dataset.tg, !S[b.dataset.tg]); });
    });
    $('#moreBtn').addEventListener('click', function () { openSheet(); });
    $('#reset').addEventListener('click', resetAll);
    $('#sort').addEventListener('change', function () { S.sort = this.value; track('filter_sort'); render(); });
    $('#sheetReset').addEventListener('click', resetAll);
    $$('#sheet [data-close]').forEach(function (b) { b.addEventListener('click', closeSheet); });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (sheetOpen) closeSheet(); else if (popKey) closePop(); else if (mapOpen) closeMapMobile();
    });
    document.addEventListener('pointerdown', function (e) {
      if (popKey && !$('#pop').contains(e.target) && !(popBtn && popBtn.contains(e.target))) closePop(true);
    });
    window.addEventListener('resize', debounce(function () {
      if (popKey) closePop(true);
      if (isDesk() && mapOpen) closeMapMobile();
      if (isDesk()) ensureMapIfVisible();
      if (mapApi) mapApi.resize();
    }, 150));
    // свайп шторки вниз закрывает её
    (function () {
      var box = $('.sheet-box'), y0 = null, dy = 0;
      $('.sheet-head').addEventListener('touchstart', function (e) { y0 = e.touches[0].clientY; dy = 0; box.style.transition = 'none'; }, { passive: true });
      $('.sheet-head').addEventListener('touchmove', function (e) { if (y0 == null) return; dy = Math.max(0, e.touches[0].clientY - y0); box.style.transform = 'translateY(' + dy + 'px)'; }, { passive: true });
      $('.sheet-head').addEventListener('touchend', function () { box.style.transition = ''; box.style.transform = ''; if (dy > 90) closeSheet(); y0 = null; });
    })();

    $('#fab').addEventListener('click', function () { if (mapOpen) closeMapMobile(); else openMapMobile(); });
    window.addEventListener('popstate', function () { if (mapOpen && !(history.state && history.state.s4rMap)) closeMapMobile(true); });
    window.addEventListener('hashchange', function () {
      var st = readHash(); st.inView = S.inView; S = st; render({ noHash: true });
    });

    $('#inView').addEventListener('change', function () {
      S.inView = this.checked; track('filter_view');
      if (mapApi) view = mapApi.map.getBounds();
      render({ keepMap: true, fromMap: true });
    });

    $('#favShow').addEventListener('click', function () {
      S.sel = true; track('filter_sel'); render();
        if (mapOpen) closeMapMobile();
      window.scrollTo({ top: Math.max(0, $('#layout').offsetTop - $('#fbar').offsetHeight - 8), behavior: 'smooth' });
    });
    $('#favShare').addEventListener('click', shareFav);
    $('#favSend').addEventListener('click', function () { track('send_selection'); });

    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('[data-ev]');
      if (a) track(a.dataset.ev);
    });

    // тень у прилипшей панели фильтров
    var sentinel = el('div'); sentinel.style.height = '1px';
    $('#fbar').parentNode.insertBefore(sentinel, $('#fbar'));
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { $('#fbar').classList.toggle('stuck', !en[0].isIntersecting); }).observe(sentinel);
    }
    var setBarH = function () { document.documentElement.style.setProperty('--barH', $('#fbar').offsetHeight + 'px'); };
    setBarH(); window.addEventListener('resize', debounce(setBarH, 100));
    if (window.ResizeObserver) new ResizeObserver(setBarH).observe($('#fbar'));
    initRibbon();
  }

  function ensureMapIfVisible() {
    if (!isDesk() || leafletP) return;
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (en) {
        if (en[0].isIntersecting) { io.disconnect(); ensureMap(); }
      });
      io.observe($('#mapCol'));
    } else ensureMap();
  }

  /* ---------- старт ---------- */
  function start(data) {
    L = (Array.isArray(data) ? data : []).filter(function (x) { return x && x.id; });
    L.forEach(function (x) { BY[x.id] = x; });
    var areas = L.map(function (x) { return x.area_n; }).filter(function (v) { return typeof v === 'number'; });
    AMIN = areas.length ? Math.floor(Math.min.apply(null, areas) / STEP) * STEP : 0;
    AMAX = areas.length ? Math.ceil(Math.max.apply(null, areas) / STEP) * STEP : 100;
    var prices = L.filter(hasPrice).map(function (x) { return x.price; });
    PMIN = prices.length ? Math.floor(Math.min.apply(null, prices) / PSTEP) * PSTEP : 0;
    PMAX = prices.length ? Math.ceil(Math.max.apply(null, prices) / PSTEP) * PSTEP : 0;
    if (PMAX <= PMIN) PMAX = PMIN + PSTEP;
    // сданные квартиры тихо убираем из локальной подборки
    var before = fav.length;
    fav = fav.filter(function (id) { return BY[id]; });
    if (fav.length !== before) saveFav();
    $('#total').textContent = kv(L.length);
    S = readHash();
    bind();
    render({ noHash: true });
    if (S.shared) track('shared_open');
    $('#fab').hidden = false;
    ensureMapIfVisible();
  }

  fetch('listings.json?v=' + Date.now(), { cache: 'no-store' })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (data) {
      (data || []).slice().sort(function (p, q) { return (q.added || '').localeCompare(p.added || '') || idNum(q) - idNum(p); })
        .slice(0, 5).forEach(function (x) { NEWEST[x.id] = 1; });
      start(data);
    })
    .catch(function (e) { if (window.console) console.error('listings.json', e); showError(); });
})();
