// Piezas compartidas por la planilla del vendedor y la App Referido de Yenny.
// Nunca guarda datos en el código: todo viene del servidor (Apps Script) con el link + PIN.
'use strict';

var App = (function () {
  var API = window.REFERIDO_API_URL || '';
  var LLAVE = document.documentElement.getAttribute('data-app') || 'vendedor';      // separa lo guardado de cada pantalla
  var token = '', pin = '';

  /** Crea elementos sin innerHTML (así ningún dato puede meter código en la página). */
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.indexOf('on') === 0) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c === null || c === undefined || c === false) continue;
      if (Array.isArray(c)) c.forEach(function (x) { if (x) el.appendChild(typeof x === 'string' ? document.createTextNode(x) : x); });
      else el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return el;
  }

  function guardarLocal(k, v) { try { localStorage.setItem(LLAVE + '_' + k, JSON.stringify(v)); } catch (e) {} }
  function leerLocal(k) { try { return JSON.parse(localStorage.getItem(LLAVE + '_' + k) || 'null'); } catch (e) { return null; } }
  function borrarLocal(k) { try { localStorage.removeItem(LLAVE + '_' + k); } catch (e) {} }

  /** El link trae ?t=. Se guarda en el celular y se quita de la barra (para que no salga en capturas). */
  function leerToken() {
    var u = new URL(location.href);
    var t = u.searchParams.get('t');
    if (t && /^[a-f0-9]{20,80}$/i.test(t)) {
      if (leerLocal('t') !== t) { borrarLocal('pin'); }
      guardarLocal('t', t);
      u.searchParams.delete('t');
      history.replaceState(null, '', u.pathname + (u.search || '') + u.hash);
    }
    token = leerLocal('t') || '';
    var p = leerLocal('pin');
    if (p && p.hasta > Date.now()) pin = p.pin; else borrarLocal('pin');
    return token;
  }

  function ponerPin(p, recordar) {
    pin = p;
    if (recordar) guardarLocal('pin', { pin: p, hasta: Date.now() + 30 * 86400 * 1000 });  // 30 días: para no pedirlo en cada visita
  }
  function olvidarPin() { pin = ''; borrarLocal('pin'); }

  /** Habla con el servidor. Se manda como texto para que el navegador no pida permisos extra. */
  function api(accion, datos) {
    var cuerpo = Object.assign({}, datos || {}, { accion: accion, t: token, pin: pin });
    if (!API) return Promise.reject(new Error('Falta configurar el servidor (config.js).'));
    var ctrl = ('AbortController' in window) ? new AbortController() : null;
    var reloj = ctrl ? setTimeout(function () { ctrl.abort(); }, 40000) : null;
    return fetch(API, { method: 'POST', redirect: 'follow', cache: 'no-store', credentials: 'omit',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(cuerpo), signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { return r.json(); })
      .catch(function () { var e = new Error('Sin señal o el servidor no respondió. Intenta otra vez.'); e.sinRed = true; throw e; })
      .then(function (j) {
        if (reloj) clearTimeout(reloj);
        if (j && (j.codigo === 'pin' || j.codigo === 'bloqueado')) olvidarPin();
        return j || { error: 'Respuesta vacía.' };
      });
  }

  var toastT;
  function toast(msg) {
    var t = document.getElementById('toast');
    if (!t) { t = h('div', { id: 'toast', class: 'toast', role: 'status', 'aria-live': 'polite' }); document.body.appendChild(t); }
    t.textContent = msg; t.classList.remove('oculto');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.add('oculto'); }, 3200);
  }

  function limpiar(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

  /** Pantalla del PIN. Llama a listo(respuesta) cuando el servidor acepta. */
  function pantallaPin(cont, titulo, listo) {
    limpiar(cont);
    var err = h('div', { class: 'aviso mal oculto', role: 'alert' });
    var inp = h('input', { type: 'password', inputmode: 'numeric', pattern: '[0-9]*', maxlength: '4', autocomplete: 'off',
      'aria-label': 'PIN de 4 números', placeholder: '••••', name: 'pin' });
    var rec = h('input', { type: 'checkbox', checked: true });
    var btn = h('button', { class: 'btn pri', type: 'submit', text: 'Entrar' });
    var form = h('form', { class: 'pinbox', onsubmit: function (e) {
      e.preventDefault();
      var v = inp.value.replace(/\D/g, '');
      if (v.length !== 4) { err.textContent = 'El PIN tiene 4 números.'; err.classList.remove('oculto'); return; }
      btn.disabled = true; btn.textContent = 'Entrando…';
      ponerPin(v, false);
      api('entrar').then(function (r) {
        btn.disabled = false; btn.textContent = 'Entrar';
        if (r.error) { err.textContent = r.error; err.classList.remove('oculto'); inp.value = ''; inp.focus(); return; }
        ponerPin(v, rec.checked);
        listo(r);
      }).catch(function (x) { btn.disabled = false; btn.textContent = 'Entrar'; err.textContent = x.message; err.classList.remove('oculto'); });
    } },
      h('img', { src: 'logo.webp', alt: 'DR Company California', width: '320', height: '88' }),
      h('h1', { text: titulo, style: 'font-size:22px;color:#00305E;margin:0 0 6px' }),
      h('p', { class: 'sub', text: 'Escribe tu PIN de 4 números' }),
      inp,
      h('label', { class: 'check', style: 'justify-content:center' }, rec, 'Recordarme en este celular'),
      err, btn);
    cont.appendChild(form);
    setTimeout(function () { inp.focus(); }, 50);
  }

  function sinLink(cont) {
    limpiar(cont);
    cont.appendChild(h('div', { class: 'pinbox' },
      h('img', { src: 'logo.webp', alt: 'DR Company California', width: '320', height: '88' }),
      h('div', { class: 'aviso ojo', text: 'Abre esta app con tu link personal. Si no lo tienes, pídeselo a David.' })));
  }

  function tel10(t) { var n = String(t || '').replace(/\D/g, ''); if (n.length === 11 && n[0] === '1') n = n.slice(1); return n; }
  function telBonito(t) { var n = tel10(t); return n.length === 10 ? '(' + n.slice(0, 3) + ') ' + n.slice(3, 6) + '-' + n.slice(6) : t; }

  /** Pone (xxx) xxx-xxxx mientras se escribe. */
  function mascaraTel(inp) {
    inp.addEventListener('input', function () {
      var n = tel10(inp.value).slice(0, 10), out = n;
      if (n.length > 6) out = '(' + n.slice(0, 3) + ') ' + n.slice(3, 6) + '-' + n.slice(6);
      else if (n.length > 3) out = '(' + n.slice(0, 3) + ') ' + n.slice(3);
      inp.value = out;
      inp.removeAttribute('aria-invalid');
    });
  }

  function horaCalifornia() {
    try { return new Date().toLocaleTimeString('es-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: '2-digit' }); }
    catch (e) { return ''; }
  }


  // ---- Ciudad con autocompletado (misma lista y estilo que drcompany.online) ----
  var CIUDADES = ["Riverside", "Moreno Valley", "Corona", "Jurupa Valley", "Eastvale", "Norco", "Perris", "Menifee", "Murrieta", "Temecula", "Hemet", "San Jacinto", "Lake Elsinore", "Wildomar", "Canyon Lake", "Banning", "Beaumont", "Calimesa", "Coachella", "Indio", "Palm Springs", "Palm Desert", "La Quinta", "Cathedral City", "Desert Hot Springs", "Blythe", "Mira Loma", "Mead Valley", "Nuevo", "Romoland", "Winchester", "Sun City", "Home Gardens", "Highgrove", "March Air Reserve Base", "San Bernardino", "Fontana", "Rancho Cucamonga", "Ontario", "Rialto", "Colton", "Chino", "Chino Hills", "Upland", "Montclair", "Redlands", "Highland", "Loma Linda", "Yucaipa", "Bloomington", "Grand Terrace", "Mentone", "Muscoy", "Victorville", "Hesperia", "Apple Valley", "Adelanto", "Barstow", "Twentynine Palms", "Yucca Valley", "Big Bear Lake", "Los Angeles", "Long Beach", "Pomona", "Pasadena", "Glendale", "Burbank", "El Monte", "West Covina", "Norwalk", "Downey", "Whittier", "Alhambra", "Baldwin Park", "Lakewood", "Bellflower", "Pico Rivera", "Montebello", "Monterey Park", "La Puente", "Covina", "Azusa", "Glendora", "San Dimas", "Diamond Bar", "Walnut", "Rowland Heights", "Hacienda Heights", "Compton", "Carson", "Inglewood", "Hawthorne", "Torrance", "Lancaster", "Palmdale", "Santa Clarita", "South Gate", "Huntington Park", "Lynwood", "Paramount", "Cerritos", "Arcadia", "Rosemead", "South El Monte", "Industry", "Anaheim", "Santa Ana", "Orange", "Garden Grove", "Fullerton", "Buena Park", "Placentia", "Yorba Linda", "Costa Mesa", "Irvine", "Huntington Beach", "La Habra", "San Diego", "Escondido", "Oceanside", "Vista", "San Marcos", "Fallbrook", "Chula Vista", "El Cajon"];
  /** Recibe el <input> de ciudad y devuelve una cajita con la lista desplegable. Usar la cajita en el diseño. */
  function ciudad(inp) {
    var lista = h('ul', { class: 'ciu-lista', role: 'listbox', hidden: true });
    var caja = h('div', { class: 'ciu-caja' }, inp, lista);
    inp.setAttribute('autocomplete', 'off'); inp.setAttribute('autocapitalize', 'words');
    function cerrar() { lista.hidden = true; lista.textContent = ''; }
    function pintar() {
      var t = inp.value.trim().toLowerCase(); lista.textContent = '';
      if (t.length < 2) { cerrar(); return; }
      var m = CIUDADES.filter(function (c) { return c.toLowerCase().indexOf(t) === 0; })
        .concat(CIUDADES.filter(function (c) { var x = c.toLowerCase(); return x.indexOf(t) > 0; })).slice(0, 8);
      m.forEach(function (c) {
        lista.appendChild(h('li', { class: 'ciu-item', role: 'option', text: c,
          onmousedown: function (e) { e.preventDefault(); inp.value = c; cerrar(); inp.dispatchEvent(new Event('change')); } }));
      });
      lista.appendChild(h('li', { class: 'ciu-item ciu-otra', role: 'option', text: m.length ? '✏️ Otra ciudad (usar lo que escribí)' : '✏️ Otra ciudad o estado: escríbela',
        onmousedown: function (e) { e.preventDefault(); cerrar(); } }));
      lista.hidden = false;
    }
    inp.addEventListener('input', pintar);
    inp.addEventListener('focus', pintar);
    inp.addEventListener('blur', function () {
      setTimeout(cerrar, 150);
      var t = inp.value.trim().toLowerCase();                       // si la escribió igual pero en minúsculas, la deja bien escrita
      var ok = CIUDADES.filter(function (c) { return c.toLowerCase() === t; })[0];
      if (ok) inp.value = ok;
    });
    return caja;
  }

  // Service worker: solo guarda la pantalla (nunca datos de clientes).
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }

  return { h: h, api: api, toast: toast, limpiar: limpiar, leerToken: leerToken, pantallaPin: pantallaPin, sinLink: sinLink,
    olvidarPin: olvidarPin, guardarLocal: guardarLocal, leerLocal: leerLocal, borrarLocal: borrarLocal,
    tel10: tel10, telBonito: telBonito, mascaraTel: mascaraTel, horaCalifornia: horaCalifornia, ciudad: ciudad };
})();
