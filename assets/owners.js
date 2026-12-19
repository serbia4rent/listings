/* Serbia4Rent · страница для собственников. Без сервера: собираем текст анкеты и открываем мессенджер. */
/* === НАСТРОЙКИ: номера в международном формате, только цифры, без «+» (например 381601234567). Пустая строка = кнопка неактивна с подписью «uskoro». === */
var CONTACTS = {
  whatsapp: '381677462566',
  viber: '381677462566',
  telegram: 'Manager_Serbia4Rent',
  phone: '381677462566'   /* кнопка «Pozovite» (tel:) */
};

(function(){
  'use strict';
  var RU = (document.documentElement.lang || '').indexOf('ru') === 0;
  var T = RU ? {
    soon: 'скоро',
    need: 'Укажите имя или телефон, чтобы мы могли с вами связаться.',
    copied: 'Текст скопирован. Вставьте его в чат',
    copyFail: 'Не удалось скопировать. Выделите текст вручную',
    vbNoApp: 'Если Viber не открылся, напишите нам в Viber на номер ',
    vbPaste: '. Текст анкеты уже скопирован, вставьте его в чат.',
    vbManual: '. Скопируйте текст анкеты ниже и вставьте его в чат.'
  } : {
    soon: 'uskoro',
    need: 'Upišite ime ili broj telefona da bismo mogli da vas kontaktiramo.',
    copied: 'Tekst je kopiran. Nalepite ga u čet',
    copyFail: 'Kopiranje nije uspelo. Označite tekst ručno',
    vbNoApp: 'Ako se Viber nije otvorio, pišite nam na Viber na broj ',
    vbPaste: '. Tekst prijave je već kopiran, nalepite ga u čet.',
    vbManual: '. Kopirajte tekst prijave ispod i nalepite ga u čet.'
  };

  function track(ev){ try{ window.s4rDL && window.s4rDL(ev); }catch(e){} try{ window.goatcounter && goatcounter.count && goatcounter.count({path:'owners/'+ev, title:'owners: '+ev, event:true}); }catch(e){} }
  function $(id){ return document.getElementById(id); }
  function digits(s){ return String(s||'').replace(/\D/g,''); }

  var toastEl = $('toast'), toastT;
  function toast(msg){
    if(!toastEl) return;
    toastEl.textContent = msg; toastEl.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(function(){ toastEl.classList.remove('on'); }, 3200);
  }

  /* Поля анкеты → строки сообщения (всегда по-сербски, только заполненные) */
  var FIELDS = [
    ['f-loc',   'Lokacija'],
    ['f-rooms', 'Struktura'],
    ['f-area',  'Površina', ' m²'],
    ['f-floor', 'Sprat'],
    ['f-price', 'Cena mesečno', ' €'],
    ['f-pets',  'Kućni ljubimci'],
    ['f-from',  'Slobodan od'],
    ['f-name',  'Ime'],
    ['f-phone', 'Telefon'],
    ['f-note',  'Komentar']
  ];

  function val(id){
    var el = $(id); if(!el) return '';
    var v = (el.value || '').trim();
    if(el.tagName === 'SELECT' && el.selectedIndex > 0) v = el.options[el.selectedIndex].getAttribute('data-sr') || v;
    if(el.type === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(v)){ var p = v.split('-'); v = p[2]+'.'+p[1]+'.'+p[0]+'.'; }
    return v;
  }

  function buildText(){
    var lines = ['Zdravo! Želim da izdam stan preko Serbia4Rent.', ''];
    FIELDS.forEach(function(f){
      var v = val(f[0]); if(!v) return;
      if(f[2] && /^[\d.,\s]+$/.test(v)) v += f[2];
      lines.push(f[1] + ': ' + v);
    });
    lines.push('', 'Fotografije šaljem u sledećoj poruci.');
    return lines.join('\n');
  }

  var errEl = $('formErr');
  function check(){
    var ok = !!(val('f-name') || val('f-phone'));
    ['f-name','f-phone'].forEach(function(id){ var p = $(id).closest('.f'); p.classList.toggle('err', !ok); });
    errEl.hidden = ok;
    if(!ok){ errEl.textContent = T.need; $('f-name').focus(); }
    return ok;
  }
  ['f-name','f-phone'].forEach(function(id){
    $(id).addEventListener('input', function(){ if(!errEl.hidden && (val('f-name') || val('f-phone'))) check(); });
  });

  function copy(text){
    if(navigator.clipboard && window.isSecureContext){
      return navigator.clipboard.writeText(text).then(function(){ return true; }, function(){ return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text){
    var ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly',''); ta.style.position='fixed'; ta.style.opacity='0';
    document.body.appendChild(ta); ta.select();
    var ok = false; try{ ok = document.execCommand('copy'); }catch(e){}
    document.body.removeChild(ta); return ok;
  }
  function fmt(n){ return '+' + n.replace(/^(\d{3})(\d{2})(\d{3})(\d+)$/, '$1 $2 $3 $4'); }
  function open(url){ window.location.href = url; }

  /* Кнопки мессенджеров */
  var btns = document.querySelectorAll('.mbtn[data-m]');
  Array.prototype.forEach.call(btns, function(b){
    var m = b.getAttribute('data-m');
    var has = m === 'telegram' ? !!CONTACTS.telegram : !!digits(CONTACTS[m]);
    if(!has){
      b.disabled = true; b.setAttribute('aria-disabled','true');
      var s = document.createElement('span'); s.className = 'soon'; s.textContent = T.soon; b.appendChild(s);
      return;
    }
    b.addEventListener('click', function(){
      if(!check()) return;
      var text = buildText();
      track('send_' + m);
      if(m === 'whatsapp'){
        copy(text);
        open('https://wa.me/' + digits(CONTACTS.whatsapp) + '?text=' + encodeURIComponent(text));
      } else if(m === 'telegram'){
        copy(text);
        open('https://t.me/' + CONTACTS.telegram.replace(/^@/,'') + '?text=' + encodeURIComponent(text));
      } else if(m === 'viber'){
        var num = digits(CONTACTS.viber);
        copy(text).then(function(ok){
          toast(ok ? T.copied : T.copyFail);
          var box = $('vbInfo');
          box.innerHTML = '';
          box.appendChild(document.createTextNode(T.vbNoApp));
          var bn = document.createElement('b'); bn.textContent = fmt(num); box.appendChild(bn);
          box.appendChild(document.createTextNode(ok ? T.vbPaste : T.vbManual));
          if(!ok){ var ta = document.createElement('textarea'); ta.readOnly = true; ta.value = text; ta.rows = 8; box.appendChild(ta); }
          setTimeout(function(){ box.hidden = false; }, 1500);
          setTimeout(function(){ open('viber://chat?number=%2B' + num); }, 600);
        });
      }
    });
  });

  /* Быстрые кнопки вверху страницы: без анкеты, короткое приветствие */
  var HELLO = 'Zdravo! Želim da izdam stan preko Serbia4Rent.';
  Array.prototype.forEach.call(document.querySelectorAll('[data-q]'), function(a){
    var m = a.getAttribute('data-q'), num = digits(CONTACTS[m]), href = '';
    if(m === 'whatsapp' && num) href = 'https://wa.me/' + num + '?text=' + encodeURIComponent(HELLO);
    if(m === 'viber' && num) href = 'viber://chat?number=%2B' + num;
    if(m === 'telegram' && CONTACTS.telegram) href = 'https://t.me/' + CONTACTS.telegram.replace(/^@/,'') + '?text=' + encodeURIComponent(HELLO);
    if(m === 'phone' && num) href = 'tel:+' + num;
    if(!href){ a.hidden = true; return; }
    a.href = href;
    a.addEventListener('click', function(){ track('quick_' + m); });
  });

  /* Номер телефона текстом (виден на компьютере, где tel: не звонит) */
  var pn = digits(CONTACTS.phone);
  Array.prototype.forEach.call(document.querySelectorAll('.js-phone'), function(el){
    if(!pn){ el.hidden = true; return; }
    el.textContent = fmt(pn);
  });
  Array.prototype.forEach.call(document.querySelectorAll('a.mbtn.ph'), function(a){
    if(!pn){ a.hidden = true; return; }
    a.href = 'tel:+' + pn;
    a.addEventListener('click', function(){ track('call'); });
  });

  /* Запасной вариант: просто скопировать текст анкеты */
  var cb = $('copyText');
  if(cb) cb.addEventListener('click', function(){
    if(!check()) return;
    copy(buildText()).then(function(ok){ toast(ok ? T.copied : T.copyFail); });
    track('copy_text');
  });

  /* Прочие клики для статистики */
  Array.prototype.forEach.call(document.querySelectorAll('[data-ev]'), function(a){
    a.addEventListener('click', function(){ track(a.getAttribute('data-ev')); });
  });
})();
