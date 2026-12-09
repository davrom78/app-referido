/**
 * APP REFERIDO — DR Company California (Royal Prestige)
 * Versión 2 · 12/08/2026
 *   v2: "Mis citas" del vendedor (Venta, Solo referidos, Sin venta ni referidos, No home, Reset),
 *       cita instantánea ("+ Cita que saqué yo"), pestañas nuevas de Yenny y Post venta (servicios).
 *   v5 (12/09/2026): columnas nuevas Apodo referidor, Compra referidor (en sus referidos), Compró y Total venta
 *       (en la fila de la venta). Yenny ve qué compró el referidor y el total de la venta (su comisión).
 *   v4 (12/08/2026): la pantalla vive en https://referidos.drcc.online/ (dominio propio en GitHub Pages).
 *   v3 (12/08/2026): las citas de App1000 (cita_para = Amalia/David) salen en "Mis citas" del vendedor.
 *       El resultado de la visita se anota en la hoja de App1000 (columnas nuevas resultado_visita y fecha_visita).
 *       No home / Reset la devuelven arriba en la cola de App1000 para que Yenny la reagende.
 *
 * Dos pantallas usan este servidor (las pantallas viven aparte, en GitHub Pages):
 *   1) Planilla del vendedor (Amalia, David, y los socios que se agreguen): anota referidos en la visita.
 *   2) App Referido de Yenny: busca, llama, anota resultado, vuelve a llamar y agenda citas.
 *
 * Este script va PEGADO a la hoja "App Referido - DR Company California" (Extensiones > Apps Script).
 *   Pestañas: una por vendedor (Amalia, David...), "Llamadas" (registro de cada llamada) y "Accesos" (seguridad).
 *
 * SEGURIDAD (skill blindar-app):
 *   - Nadie tiene acceso a la hoja. Las pantallas solo hablan con este script.
 *   - Cada vendedor tiene su propio link secreto (t) + PIN de 4 dígitos. El servidor decide quién es por el link;
 *     nunca confía en lo que diga la pantalla. Un vendedor solo lee y escribe SU pestaña.
 *   - 5 PIN malos seguidos = ese link queda bloqueado 15 minutos (y queda anotado en "Accesos").
 *   - Los links y PINs viven en Propiedades del script (solo los ve la cuenta dueña), nunca en la pantalla ni en GitHub.
 *   - Repetidos: a un vendedor solo se le dice "ya está en el sistema", sin decir de quién (privacidad).
 *
 * PUBLICAR (una sola vez): Implementar > Nueva implementación > Aplicación web
 *   Ejecutar como: Yo · Quién tiene acceso: Cualquier usuario. La URL /exec va en config.js de la pantalla.
 *   Cambios después: Implementar > Gestionar implementaciones > lápiz > Versión: Nueva versión > Implementar.
 */

var VERSION = 5;
var ZONA = 'America/Los_Angeles';

// Vendedores fijos. Para agregar un socio NO hace falta tocar esto: menú App Referido > Agregar vendedor.
var VENDEDORES_BASE = [
  { id: 'amalia', nombre: 'Amalia', hoja: 'Amalia', prefijo: 'A', correos: ['amalialases@gmail.com'] },
  { id: 'david',  nombre: 'David',  hoja: 'David',  prefijo: 'D', correos: ['dr.davidroman@gmail.com'] }
];

var CORREO_YENNY_INICIAL = 'debarranca2000@gmail.com';   // Yenny lo puede cambiar en su app (botón "Mi correo")

// Hoja de Yenny App1000 ("Yenny 1000 - piloto 20"): solo se LEE para avisar números repetidos.
var ID_APP1000 = '1oP30i80m24iHZma-ub1XjSzf9L9--7yoCaZuH3B5lew';
var HOJA_APP1000 = 'Piloto';

// Dirección de las pantallas (se usa solo para armar los links en el menú).
var URL_PANTALLA = 'https://referidos.drcc.online/';

var LOG = 'Llamadas';
var ACCESOS = 'Accesos';
var NOMBRE_CAL_LLAMADAS = 'Llamadas Yenny';      // el mismo calendario aparte que usa App1000

var MAX_FALLOS_PIN = 5;
var MINUTOS_BLOQUEO = 15;
var MAX_REFERIDOS_POR_VISITA = 60;
var MAX_SEGUIDOS = 5;          // 5 "No contestó" seguidos = descansa 1 semana (igual que App1000)
var DIAS_DESCANSO = 7;

var CERRADOS = ['agendo', 'no_interesa', 'numero_malo', 'no_llamar'];
var DESCARTADOS = ['no_interesa', 'numero_malo', 'no_llamar'];
// Después de la visita estos resultados ya no vuelven a la cola de llamadas.
var FUERA_DE_COLA = ['agendo', 'venta', 'visita_referidos', 'visita_sin'];
var VISITAS = { venta: 'Venta', visita_referidos: 'Solo referidos', visita_sin: 'Sin venta ni referidos', no_home: 'No home', reset: 'Reset' };
var PREFIJO_VISITA = { venta: '💰 VENTA ·', visita_referidos: '🤝 REFERIDOS ·', visita_sin: '➖ SIN VENTA ·', no_home: '🏠 NO HOME ·' };
var SERVICIOS = ['Instalar filtro', 'Curar ollas', 'Otro'];
var ETIQUETAS = { agendo: 'Agendó cita', no_contesto: 'No contestó', seguimiento: 'Volver a llamar',
  contesto: 'Contestó, nada más', no_interesa: 'No le interesa', numero_malo: 'Número malo',
  no_llamar: 'Pidió que no llamemos', cancelo: 'Canceló la cita',
  venta: 'Venta', visita_referidos: 'Visita: solo referidos', visita_sin: 'Visita: sin venta ni referidos',
  no_home: 'No home', reset: 'Reset (cita movida)' };

var COLS = ['Fecha y hora', 'Referidor', 'Tel. referidor', 'Dirección referidor', 'Referido', 'Teléfono', 'Ciudad',
  'Relación', 'Mejor hora', 'Dato extra', 'Dirección exacta', 'WhatsApp/SMS', 'ID', 'Repetido', 'Estado', 'Intentos',
  'Última llamada', 'Resultado', 'Volver el', 'Hora volver', 'Seguidos sin contestar', 'Descansa hasta', 'Fecha cita',
  'Hora cita', 'Apto', 'Notas', 'Evento cita', 'Evento volver', 'Visita',
  'Resultado visita', 'Fecha visita', 'Origen', 'Servicio', 'Fecha servicio', 'Hora servicio', 'Evento servicio',
  'Apodo referidor', 'Compra referidor', 'Compró', 'Total venta'];
var COLS_LOG = ['Fecha y hora', 'Vendedor', 'ID', 'Referido', 'Teléfono', 'Referidor', 'Resultado', 'Detalle', 'Volver',
  'Cita', 'Notas', 'Quién'];
var COLS_ACCESOS = ['Fecha y hora', 'Quién', 'Evento', 'Detalle'];

// ================================================================ menú (solo lo ve la cuenta dueña)

function onOpen() {
  SpreadsheetApp.getUi().createMenu('App Referido')
    .addItem('1. Preparar (primera vez)', 'preparar')
    .addItem('Ver links y PINs', 'verLinks')
    .addSeparator()
    .addItem('Agregar vendedor', 'agregarVendedor')
    .addItem('Cambiar link de alguien (corta el acceso)', 'cambiarLink')
    .addItem('Cambiar PIN de alguien', 'cambiarPin')
    .addToUi();
}

function props_() { return PropertiesService.getScriptProperties(); }
function libro_() { return SpreadsheetApp.getActiveSpreadsheet(); }

function vendedores_() {
  var extra = [];
  try { extra = JSON.parse(props_().getProperty('VENDEDORES_EXTRA') || '[]'); } catch (e) { extra = []; }
  return VENDEDORES_BASE.concat(extra);
}
function vendedor_(id) {
  var v = vendedores_();
  for (var i = 0; i < v.length; i++) if (v[i].id === id) return v[i];
  return null;
}

function nuevoToken_() { return Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 8); }
function nuevoPin_() {
  var malos = ['0000', '1111', '1234', '4321', '2222', '9999', '1212', '0123'];
  var p;
  do { p = String(Math.floor(Math.random() * 10000)); while (p.length < 4) p = '0' + p; } while (malos.indexOf(p) >= 0);
  return p;
}

/** Crea lo que falte: pestañas, encabezados, links y PINs. Se puede correr las veces que sea. */
function preparar() {
  var ss = libro_();
  vendedores_().forEach(function (v) { hojaVendedor_(v); asegurarAcceso_(v.id); });
  asegurarAcceso_('yenny');
  hojaSimple_(ss, LOG, COLS_LOG);
  hojaSimple_(ss, ACCESOS, COLS_ACCESOS);
  if (!props_().getProperty('CORREO_YENNY')) props_().setProperty('CORREO_YENNY', CORREO_YENNY_INICIAL);
  // Pide los permisos de una vez (calendario y leer la hoja App1000).
  try { calLlamadas_(); } catch (e) {}
  try { telefonosApp1000_(true); } catch (e) {}
  verLinks();
}

function asegurarAcceso_(id) {
  var p = props_();
  if (!p.getProperty('TOKEN_' + id)) p.setProperty('TOKEN_' + id, nuevoToken_());
  if (!p.getProperty('PIN_' + id)) p.setProperty('PIN_' + id, nuevoPin_());
}

function verLinks() {
  var p = props_();
  var lineas = ['LINKS Y PINs (no los compartas en grupos)\n'];
  vendedores_().forEach(function (v) {
    lineas.push(v.nombre.toUpperCase() + ' (planilla)\n' + URL_PANTALLA + '?t=' + p.getProperty('TOKEN_' + v.id) +
      '\nPIN: ' + p.getProperty('PIN_' + v.id) + '\n');
  });
  lineas.push('YENNY (App Referido)\n' + URL_PANTALLA + 'yenny.html?t=' + p.getProperty('TOKEN_yenny') +
    '\nPIN: ' + p.getProperty('PIN_yenny') + '\n');
  lineas.push('Manda cada link por WhatsApp y el PIN en otro mensaje.');
  SpreadsheetApp.getUi().alert(lineas.join('\n'));
}

function pedir_(texto) {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt(texto, ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return null;
  return String(r.getResponseText() || '').trim();
}

function quien_(texto) {
  var ids = vendedores_().map(function (v) { return v.id; }).concat(['yenny']);
  var r = pedir_(texto + '\nEscribe uno: ' + ids.join(', '));
  if (r === null) return null;
  r = r.toLowerCase();
  if (ids.indexOf(r) < 0) { SpreadsheetApp.getUi().alert('No existe "' + r + '".'); return null; }
  return r;
}

function cambiarLink() {
  var id = quien_('¿A quién le cambio el link? El link viejo deja de servir.');
  if (!id) return;
  props_().setProperty('TOKEN_' + id, nuevoToken_());
  registrarAcceso_(id, 'Link cambiado', 'desde el menú');
  verLinks();
}

function cambiarPin() {
  var id = quien_('¿A quién le cambio el PIN?');
  if (!id) return;
  var pin = pedir_('PIN nuevo de 4 números (déjalo vacío y te invento uno):');
  if (pin === null) return;
  if (pin && !/^\d{4}$/.test(pin)) { SpreadsheetApp.getUi().alert('Tienen que ser 4 números.'); return; }
  props_().setProperty('PIN_' + id, pin || nuevoPin_());
  CacheService.getScriptCache().remove('fallos_' + id);
  registrarAcceso_(id, 'PIN cambiado', 'desde el menú');
  verLinks();
}

function agregarVendedor() {
  var nombre = pedir_('Nombre del vendedor nuevo (así sale el botón y la pestaña). Ej: Rocío');
  if (!nombre) return;
  var correos = pedir_('Correo(s) para las citas de este vendedor, separados por coma:');
  if (correos === null) return;
  var id = nombre.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
  if (!id || vendedor_(id) || id === 'yenny') { SpreadsheetApp.getUi().alert('Ese nombre ya existe o no sirve.'); return; }
  var usados = vendedores_().map(function (v) { return v.prefijo; });
  var prefijo = id.charAt(0).toUpperCase();
  var abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  if (usados.indexOf(prefijo) >= 0) prefijo = abc.filter(function (l) { return usados.indexOf(l) < 0; })[0];
  var lista = String(correos).split(',').map(function (c) { return c.trim().toLowerCase(); })
    .filter(function (c) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c); });
  var extra = [];
  try { extra = JSON.parse(props_().getProperty('VENDEDORES_EXTRA') || '[]'); } catch (e) {}
  var v = { id: id, nombre: nombre, hoja: nombre, prefijo: prefijo, correos: lista };
  extra.push(v);
  props_().setProperty('VENDEDORES_EXTRA', JSON.stringify(extra));
  hojaVendedor_(v);
  asegurarAcceso_(id);
  verLinks();
}

// ================================================================ hojas

function hojaSimple_(ss, nombre, cols) {
  var sh = ss.getSheetByName(nombre) || ss.insertSheet(nombre);
  if (sh.getLastRow() === 0 || String(sh.getRange(1, 1).getValue()) !== cols[0]) {
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function hojaVendedor_(v) {
  var ss = libro_();
  var sh = ss.getSheetByName(v.hoja);
  if (!sh) { sh = ss.insertSheet(v.hoja); }
  if (sh.getMaxColumns() < COLS.length) sh.insertColumnsAfter(sh.getMaxColumns(), COLS.length - sh.getMaxColumns());
  var enc = sh.getRange(1, 1, 1, COLS.length).getValues()[0].map(String);
  if (enc[0] !== COLS[0]) {
    sh.getRange(1, 1, 1, COLS.length).setValues([COLS]).setFontWeight('bold');
    sh.setFrozenRows(1);
  } else {
    // Si a una pestaña vieja le falta una columna nueva, se agrega al final.
    var actuales = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
    COLS.forEach(function (c) {
      if (actuales.indexOf(c) < 0) {
        var col = sh.getLastColumn() + 1;
        if (col > sh.getMaxColumns()) sh.insertColumnsAfter(sh.getMaxColumns(), 1);
        sh.getRange(1, col).setValue(c).setFontWeight('bold');
        actuales.push(c);
      }
    });
  }
  sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).setNumberFormat('@');
  return sh;
}

function idx_(enc) { var m = {}; enc.forEach(function (h, i) { m[String(h).trim()] = i; }); return m; }

function datos_(v) {
  var sh = libro_().getSheetByName(v.hoja);
  if (!sh) sh = hojaVendedor_(v);
  var d = sh.getDataRange().getDisplayValues();
  var ix = idx_(d[0]);
  if (COLS.some(function (c) { return ix[c] === undefined; })) {      // pestaña vieja: le faltan columnas nuevas
    hojaVendedor_(v);
    d = sh.getDataRange().getDisplayValues();
    ix = idx_(d[0]);
  }
  return { sh: sh, d: d, ix: ix };
}

// ================================================================ utilidades

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/** Solo números, últimos 10 (quita el 1 de EE. UU.). */
function tel10_(t) {
  var n = String(t || '').replace(/\D/g, '');
  if (n.length === 11 && n.charAt(0) === '1') n = n.slice(1);
  return n;
}
function telBonito_(t) {
  var n = tel10_(t);
  return n.length === 10 ? '(' + n.slice(0, 3) + ') ' + n.slice(3, 6) + '-' + n.slice(6) : n;
}
function telE164_(t) { var n = tel10_(t); return n.length === 10 ? '+1' + n : (n ? '+' + n : ''); }

/** Texto seguro para la hoja: corto y sin fórmulas (= + - @ al inicio). */
function limpio_(s, max) {
  s = String(s === undefined || s === null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').trim();
  if (s.length > (max || 200)) s = s.slice(0, max || 200);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}
/** Total de la venta: solo números y punto (ej. 1499.50). */
function montoLimpio_(m) { var n = String(m || '').replace(/[^\d.]/g, ''); return n ? String(Math.round(Number(n) * 100) / 100 || '') : ''; }
function sinAcentos_(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }

function ahora_() { return Utilities.formatDate(new Date(), ZONA, 'MM/dd/yyyy h:mm a'); }
function hoyUS_() { return Utilities.formatDate(new Date(), ZONA, 'MM/dd/yyyy'); }
function hoyISO_() { return Utilities.formatDate(new Date(), ZONA, 'yyyy-MM-dd'); }
function aUS_(s) { var m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? (m[2] + '/' + m[3] + '/' + m[1]) : String(s || ''); }
function aISO_(s) { var m = String(s || '').match(/^(\d{2})\/(\d{2})\/(\d{4})/); return m ? (m[3] + '-' + m[1] + '-' + m[2]) : ''; }
function fechaOk_(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')); }
function horaOk_(s) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(s || '')); }

function registrarAcceso_(quien, evento, detalle) {
  try {
    var sh = libro_().getSheetByName(ACCESOS) || hojaSimple_(libro_(), ACCESOS, COLS_ACCESOS);
    sh.appendRow([ahora_(), quien, evento, limpio_(detalle, 120)]);
  } catch (e) {}
}

// ================================================================ entrada: quién es y PIN

/** Busca a quién pertenece el link. Devuelve 'yenny', el id del vendedor, o null. */
function quienEs_(t) {
  t = String(t || '');
  if (t.length < 20) return null;
  var p = props_().getProperties();
  var ids = vendedores_().map(function (v) { return v.id; }).concat(['yenny']);
  for (var i = 0; i < ids.length; i++) if (p['TOKEN_' + ids[i]] && p['TOKEN_' + ids[i]] === t) return ids[i];
  return null;
}

/** Revisa el PIN con límite de intentos. Devuelve null si está bien, o el error para la pantalla. */
function revisarPin_(id, pin) {
  var cache = CacheService.getScriptCache();
  var clave = 'fallos_' + id;
  var fallos = Number(cache.get(clave) || 0);
  if (fallos >= MAX_FALLOS_PIN) return { error: 'Demasiados intentos. Espera ' + MINUTOS_BLOQUEO + ' minutos.', codigo: 'bloqueado' };
  var bueno = props_().getProperty('PIN_' + id) || '';
  if (!/^\d{4}$/.test(String(pin || '')) || String(pin) !== bueno) {
    fallos++;
    cache.put(clave, String(fallos), MINUTOS_BLOQUEO * 60);
    registrarAcceso_(id, 'PIN malo', 'intento ' + fallos + (fallos >= MAX_FALLOS_PIN ? ' (bloqueado ' + MINUTOS_BLOQUEO + ' min)' : ''));
    return { error: fallos >= MAX_FALLOS_PIN ? 'Demasiados intentos. Espera ' + MINUTOS_BLOQUEO + ' minutos.' : 'PIN equivocado.', codigo: 'pin' };
  }
  if (fallos) cache.remove(clave);
  return null;
}

function doGet() { return json_({ ok: true, app: 'app-referido', version: VERSION }); }

/** Todo llega aquí como texto JSON: {accion, t, pin, ...}. */
function doPost(e) {
  var p;
  try {
    var cuerpo = (e && e.postData && e.postData.contents) || '{}';
    if (cuerpo.length > 60000) return json_({ error: 'Pedido demasiado grande.' });
    p = JSON.parse(cuerpo);
  } catch (x) { return json_({ error: 'Pedido mal armado.' }); }

  var quien = quienEs_(p.t);
  if (!quien) return json_({ error: 'Este link ya no sirve. Pídele el nuevo a David.', codigo: 'link' });
  var malPin = revisarPin_(quien, p.pin);
  if (malPin) return json_(malPin);

  try {
    var acc = String(p.accion || '');
    if (quien === 'yenny') {
      switch (acc) {
        case 'entrar': return json_(yInicio_());
        case 'lista': return json_(yLista_(p.vendedor));
        case 'buscar': return json_(yBuscar_(p.q));
        case 'guardar': return json_(yGuardar_(p));
        case 'guardarCorreo': return json_(yGuardarCorreo_(p.correo));
        case 'servicio': return json_(servicio_(vendedor_(String(p.vendedor || '')), p, 'Yenny'));
        default: return json_({ error: 'Acción desconocida.' });
      }
    }
    var v = vendedor_(quien);
    if (!v) return json_({ error: 'Este link ya no sirve.', codigo: 'link' });
    switch (acc) {
      case 'entrar': return json_({ ok: true, nombre: v.nombre, hoy: hoyUS_() });
      case 'buscarReferidor': return json_(vBuscarReferidor_(v, p.ult4));
      case 'guardar': return json_(vGuardar_(v, p));
      case 'misReferidos': return json_(vMisReferidos_(v));
      case 'misCitas': return json_(vCitas_(v));
      case 'visita': return json_(vVisita_(v, p));
      case 'citaInstantanea': return json_(vCitaInstantanea_(v, p));
      case 'servicio': return json_(servicio_(v, p, v.nombre));
      default: return json_({ error: 'Acción desconocida.' });
    }
  } catch (err) {
    console.error(err);
    return json_({ error: 'Algo falló en el servidor. Intenta otra vez.' });
  }
}

// ================================================================ repetidos

/** Teléfonos de App1000 (en caché 10 min para que sea rápido). */
function telefonosApp1000_(forzar) {
  var cache = CacheService.getScriptCache();
  var c = forzar ? null : cache.get('tels_app1000');
  if (c) return c.split(',');
  var out = [];
  try {
    var sh = SpreadsheetApp.openById(ID_APP1000).getSheetByName(HOJA_APP1000);
    var d = sh.getDataRange().getDisplayValues();
    var ix = idx_(d[0]);
    for (var r = 1; r < d.length; r++) {
      [ix.telefono, ix.otros_telefonos].forEach(function (col) {
        if (col === undefined) return;
        String(d[r][col] || '').split(/[,;\/|]| y /).forEach(function (x) { var n = tel10_(x); if (n.length === 10) out.push(n); });
      });
    }
    cache.put('tels_app1000', out.join(','), 600);
  } catch (e) { console.error('App1000: ' + e.message); }
  return out;
}

/**
 * Busca cada teléfono en todas las pestañas de vendedores y en App1000.
 * Al vendedor solo se le cuenta el detalle de SU pestaña; de lo demás solo "ya está en el sistema".
 */
function buscarRepetidos_(v, tels) {
  var res = {};
  var buscar = {};
  tels.forEach(function (t) { if (t.length === 10) buscar[t] = true; });
  vendedores_().forEach(function (otro) {
    var sh = libro_().getSheetByName(otro.hoja);
    if (!sh || sh.getLastRow() < 2) return;
    var d = sh.getDataRange().getDisplayValues();
    var ix = idx_(d[0]);
    for (var r = 1; r < d.length; r++) {
      var n = tel10_(d[r][ix['Teléfono']]);
      if (!buscar[n]) continue;
      var lista = res[n] || (res[n] = { propio: null, fuera: false, donde: [] });
      if (otro.id === v.id && !lista.propio) {
        lista.propio = { referido: d[r][ix['Referido']], referidor: d[r][ix['Referidor']], fecha: String(d[r][ix['Fecha y hora']]).split(' ')[0] };
      }
      if (otro.id !== v.id) lista.fuera = true;
      var etq = otro.nombre + ' ' + d[r][ix['ID']];
      if (lista.donde.indexOf(etq) < 0) lista.donde.push(etq);
    }
  });
  var app = telefonosApp1000_(false);
  var setApp = {};
  app.forEach(function (n) { setApp[n] = true; });
  Object.keys(buscar).forEach(function (n) {
    if (setApp[n]) {
      var lista = res[n] || (res[n] = { propio: null, fuera: false, donde: [] });
      lista.fuera = true;
      lista.donde.push('App1000');
    }
  });
  return res;
}

// ================================================================ VENDEDOR

function vBuscarReferidor_(v, ult4) {
  ult4 = String(ult4 || '').replace(/\D/g, '');
  if (ult4.length !== 4) return { error: 'Escribe los últimos 4 números.' };
  var x = datos_(v), d = x.d, ix = x.ix, vistos = {}, out = [];
  for (var r = d.length - 1; r >= 1; r--) {
    var tel = tel10_(d[r][ix['Tel. referidor']]);
    if (tel.slice(-4) !== ult4) continue;
    var llave = tel + '|' + sinAcentos_(d[r][ix['Referidor']]);
    if (vistos[llave]) { vistos[llave].cantidad++; continue; }
    vistos[llave] = { referidor: d[r][ix['Referidor']], tel: tel, telBonito: telBonito_(tel),
      direccion: d[r][ix['Dirección referidor']], visita: d[r][ix['Visita']],
      apodo: d[r][ix['Apodo referidor']] || '', compra: d[r][ix['Compra referidor']] || '',
      fecha: String(d[r][ix['Fecha y hora']]).split(' ')[0], cantidad: 1 };
    out.push(vistos[llave]);
    if (out.length >= 20) break;
  }
  return { ok: true, referidores: out };
}

function vGuardar_(v, p) {
  var ref = p.referidor || {};
  var nombreR = limpio_(ref.nombre, 80), telR = tel10_(ref.tel), dirR = limpio_(ref.direccion, 160);
  var apodoR = limpio_(ref.alias, 40), compraR = limpio_(ref.compra, 160);
  if (!nombreR) return { error: 'Falta el nombre de la persona que da los referidos.' };
  if (telR.length !== 10) return { error: 'El teléfono de la persona visitada debe tener 10 números.' };

  var lista = Array.isArray(p.referidos) ? p.referidos : [];
  if (lista.length > MAX_REFERIDOS_POR_VISITA) return { error: 'Máximo ' + MAX_REFERIDOS_POR_VISITA + ' referidos por vez.' };
  var filas = [], errores = [], telsVistos = {}, internos = [];
  lista.forEach(function (it, i) {
    it = it || {};
    var nombre = limpio_(it.nombre, 80), tel = tel10_(it.tel);
    if (!nombre && !tel) return;                                   // recuadro vacío: se ignora
    var n = i + 1;
    if (!nombre) { errores.push('Referido ' + n + ': falta el nombre.'); return; }
    if (tel.length !== 10) { errores.push('Referido ' + n + ' (' + nombre + '): el teléfono debe tener 10 números.'); return; }
    if (tel === telR) { errores.push('Referido ' + n + ': es el mismo teléfono de la persona visitada.'); return; }
    if (telsVistos[tel]) { internos.push('Referido ' + n + ' (' + nombre + ') repite el teléfono del referido ' + telsVistos[tel] + '.'); return; }
    telsVistos[tel] = n;
    filas.push({ n: n, nombre: nombre, tel: tel, ciudad: limpio_(it.ciudad, 60),
      relacion: limpio_(it.relacion, 40), hora: ['Mañana', 'Tarde', 'Noche'].indexOf(it.hora) >= 0 ? it.hora : '',
      extra: limpio_(it.extra, 300), dir: limpio_(it.direccion, 160), wa: it.wa ? 'Sí' : '' });
  });
  if (errores.length) return { error: errores.join('\n'), errores: errores };
  if (internos.length) return { error: internos.join('\n') };
  if (!filas.length) return { error: 'No hay ningún referido con nombre y teléfono.' };

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var rep = buscarRepetidos_(v, filas.map(function (f) { return f.tel; }));
    var avisos = [];
    filas.forEach(function (f) {
      var x = rep[f.tel];
      if (!x) return;
      f.repetido = x.donde.join(', ');
      if (x.propio) avisos.push({ n: f.n, nombre: f.nombre, texto: 'Ya lo anotaste el ' + x.propio.fecha + ' (' + x.propio.referido + ', referido de ' + x.propio.referidor + ').' });
      else avisos.push({ n: f.n, nombre: f.nombre, texto: 'Este número ya está en el sistema.' });
    });
    if (avisos.length && !p.confirmar) return { ok: false, repetidos: avisos };

    var x = datos_(v), sh = x.sh, ix = x.ix;
    var pr = props_();
    var visita = '';
    if (p.visita && /^[A-Z]V\d{1,6}$/.test(String(p.visita)) && String(p.visita).charAt(0) === v.prefijo) visita = String(p.visita);
    if (!visita) {
      var nv = Number(pr.getProperty('SEQV_' + v.id) || 0) + 1;
      pr.setProperty('SEQV_' + v.id, String(nv));
      visita = v.prefijo + 'V' + ('000' + nv).slice(-4);
    }
    var seq = Number(pr.getProperty('SEQ_' + v.id) || 0);
    var fecha = ahora_();
    var salida = [];
    var valores = filas.map(function (f) {
      seq++;
      var id = v.prefijo + ('000' + seq).slice(-4);
      salida.push({ id: id, nombre: f.nombre });
      var fila = new Array(sh.getLastColumn()).fill('');
      var poner = function (col, val) { if (ix[col] !== undefined) fila[ix[col]] = val; };
      poner('Fecha y hora', fecha); poner('Referidor', nombreR); poner('Tel. referidor', telBonito_(telR));
      poner('Dirección referidor', dirR); poner('Referido', f.nombre); poner('Teléfono', telBonito_(f.tel));
      poner('Ciudad', f.ciudad); poner('Relación', f.relacion); poner('Mejor hora', f.hora); poner('Dato extra', f.extra);
      poner('Dirección exacta', f.dir); poner('WhatsApp/SMS', f.wa); poner('ID', id);
      poner('Repetido', f.repetido || ''); poner('Estado', 'Nuevo'); poner('Intentos', '0'); poner('Visita', visita);
      poner('Origen', 'Referido');
      poner('Apodo referidor', apodoR); poner('Compra referidor', compraR);
      return fila;
    });
    pr.setProperty('SEQ_' + v.id, String(seq));
    var inicio = sh.getLastRow() + 1;
    sh.getRange(inicio, 1, valores.length, valores[0].length).setNumberFormat('@').setValues(valores);
    return { ok: true, guardados: salida.length, ids: salida, visita: visita, referidor: nombreR };
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

function vMisReferidos_(v) {
  var x = datos_(v), d = x.d, ix = x.ix, out = [];
  for (var r = d.length - 1; r >= 1 && out.length < 300; r--) {
    if (!d[r][ix['ID']]) continue;
    out.push({ id: d[r][ix['ID']], referido: d[r][ix['Referido']], tel: d[r][ix['Teléfono']], ciudad: d[r][ix['Ciudad']],
      relacion: d[r][ix['Relación']], referidor: d[r][ix['Referidor']], fecha: String(d[r][ix['Fecha y hora']]).split(' ')[0],
      estado: d[r][ix['Estado']] || 'Nuevo', cita: d[r][ix['Fecha cita']] ? (d[r][ix['Fecha cita']] + ' ' + d[r][ix['Hora cita']]).trim() : '',
      direccion: d[r][ix['Dirección exacta']], resultado: d[r][ix['Resultado']],
      telReferidor: d[r][ix['Tel. referidor']], apodoReferidor: d[r][ix['Apodo referidor']] || '', compra: d[r][ix['Compró']] || '' });
  }
  return { ok: true, nombre: v.nombre, lista: out };
}

// ================================================================ YENNY

function yInicio_() {
  var hoy = hoyISO_();
  var vs = vendedores_().map(function (v) {
    var l = filasVendedor_(v, hoy);
    return { id: v.id, nombre: v.nombre,
      paraHoy: l.filter(function (f) { return f.enCola; }).length,
      leToca: l.filter(function (f) { return f.leToca; }).length,
      total: l.length };
  });
  return { ok: true, vendedores: vs, correo: props_().getProperty('CORREO_YENNY') || '', hoy: hoyUS_() };
}

/** Todas las filas de un vendedor, ya listas para la pantalla. */
function filasVendedor_(v, hoy) {
  var x = datos_(v), d = x.d, ix = x.ix, out = [];
  var g = function (f, c) { return ix[c] === undefined ? '' : f[ix[c]]; };
  for (var r = 1; r < d.length; r++) {
    var f = d[r];
    if (!g(f, 'ID')) continue;
    var res = g(f, 'Resultado');
    var ult = aISO_(g(f, 'Última llamada'));
    var vol = aISO_(g(f, 'Volver el'));
    var desc = aISO_(g(f, 'Descansa hasta'));
    var enCola = true, leToca = false;
    var rv = g(f, 'Resultado visita'), serv = g(f, 'Servicio');
    if (DESCARTADOS.indexOf(res) >= 0 || FUERA_DE_COLA.indexOf(res) >= 0) enCola = false;
    else if (res === 'no_home' || res === 'reset') leToca = true;      // vuelve arriba para reagendar
    else if (desc && desc > hoy) enCola = false;
    else if ((res === 'seguimiento' || res === 'cancelo') && vol) { if (vol > hoy) enCola = false; else leToca = true; }
    else if (ult === hoy) enCola = false;
    var grupo = serv ? 'postventa' : rv === 'venta' ? 'ventas' : DESCARTADOS.indexOf(res) >= 0 ? 'descartados' :
      res === 'agendo' ? 'citas' : enCola ? 'llamar' : 'seguimiento';
    out.push({ vendedor: v.id, vendedorNombre: v.nombre, id: g(f, 'ID'), fecha: g(f, 'Fecha y hora'),
      referido: g(f, 'Referido'), tel: telBonito_(g(f, 'Teléfono')), telE164: telE164_(g(f, 'Teléfono')),
      ciudad: g(f, 'Ciudad'), relacion: g(f, 'Relación'), hora: g(f, 'Mejor hora'), extra: g(f, 'Dato extra'),
      direccion: g(f, 'Dirección exacta'), wa: g(f, 'WhatsApp/SMS'), repetido: g(f, 'Repetido'),
      referidor: g(f, 'Referidor'), telReferidor: g(f, 'Tel. referidor'), dirReferidor: g(f, 'Dirección referidor'),
      estado: g(f, 'Estado'), intentos: g(f, 'Intentos'), ultLlamada: g(f, 'Última llamada'), resultado: res,
      volver: g(f, 'Volver el'), horaVolver: g(f, 'Hora volver'), descansa: (desc && desc > hoy) ? g(f, 'Descansa hasta') : '',
      fechaCita: g(f, 'Fecha cita'), horaCita: g(f, 'Hora cita'), apto: g(f, 'Apto'), notas: g(f, 'Notas'),
      resultadoVisita: rv, fechaVisita: g(f, 'Fecha visita'), origen: g(f, 'Origen'), servicio: serv,
      fechaServicio: g(f, 'Fecha servicio'), horaServicio: g(f, 'Hora servicio'),
      apodoReferidor: g(f, 'Apodo referidor'), compraReferidor: g(f, 'Compra referidor'),
      compra: g(f, 'Compró'), montoVenta: g(f, 'Total venta'),
      enCola: enCola, leToca: leToca, grupo: grupo, orden: r });
  }
  return out;
}

function yLista_(idV) {
  var v = vendedor_(String(idV || ''));
  if (!v) return { error: 'Ese vendedor no existe.' };
  var hoy = hoyISO_();
  var l = filasVendedor_(v, hoy);
  l.sort(function (a, b) {
    if (a.leToca !== b.leToca) return a.leToca ? -1 : 1;
    if (a.leToca) {
      var ka = aISO_(a.volver) + (a.horaVolver || '99:99'), kb = aISO_(b.volver) + (b.horaVolver || '99:99');
      if (ka !== kb) return ka < kb ? -1 : 1;
    }
    return a.orden - b.orden;
  });
  return { ok: true, vendedor: v.id, nombre: v.nombre, lista: l, hoy: hoyUS_() };
}

function yBuscar_(q) {
  q = String(q || '').trim();
  var dig = q.replace(/\D/g, '');
  var porTel = dig.length >= 4 && dig.length === q.replace(/[\s()\-.+]/g, '').length;
  var texto = sinAcentos_(q);
  if (!porTel && texto.length < 2) return { error: 'Escribe los últimos 4 números o al menos 2 letras del nombre.' };
  var hoy = hoyISO_(), out = [];
  vendedores_().forEach(function (v) {
    filasVendedor_(v, hoy).forEach(function (f) {
      var ok;
      if (porTel) {
        var a = tel10_(f.tel), b = tel10_(f.telReferidor), k = dig.slice(-Math.min(dig.length, 10));
        ok = a.slice(-k.length) === k || b.slice(-k.length) === k;
      } else {
        ok = sinAcentos_(f.referido).indexOf(texto) >= 0 || sinAcentos_(f.referidor).indexOf(texto) >= 0;
      }
      if (ok) out.push(f);
    });
  });
  return { ok: true, lista: out.slice(0, 60), total: out.length };
}

function yGuardarCorreo_(correo) {
  correo = String(correo || '').trim().toLowerCase();
  if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return { error: 'Ese correo no se ve bien.' };
  if (correo) props_().setProperty('CORREO_YENNY', correo); else props_().deleteProperty('CORREO_YENNY');
  return { ok: true, correo: correo };
}

// ---------------------------------------------------------------- calendarios

function calLlamadas_() {
  var id = props_().getProperty('CAL_LLAMADAS_YENNY');
  var cal = id ? CalendarApp.getCalendarById(id) : null;
  if (!cal) {
    var ya = CalendarApp.getCalendarsByName(NOMBRE_CAL_LLAMADAS);
    cal = ya.length ? ya[0] : CalendarApp.createCalendar(NOMBRE_CAL_LLAMADAS, { timeZone: ZONA });
    props_().setProperty('CAL_LLAMADAS_YENNY', cal.getId());
  }
  return cal;
}

function borrarEvento_(cal, idEv) {
  if (!idEv) return;
  try { var e = cal.getEventById(idEv); if (e) e.deleteEvent(); } catch (x) {}
}

function eventoVolver_(datos, fechaISO, hora, idViejo) {
  var cal = calLlamadas_();
  borrarEvento_(cal, idViejo);
  var correo = props_().getProperty('CORREO_YENNY') || '';
  var titulo = '📞 Referido de ' + datos.vendedor + ': ' + datos.referido + ' (' + datos.id + ')';
  var desc = ['☎️ ' + datos.tel,
    datos.ciudad ? '📍 ' + datos.ciudad : null,
    'Referido de: ' + datos.referidor + (datos.relacion ? ' (' + datos.relacion + ')' : ''),
    datos.hora ? 'Mejor hora: ' + datos.hora : null,
    datos.extra ? '⚠️ ' + datos.extra : null,
    datos.nota ? '\nÚltima nota: ' + datos.nota : null,
    '\nBúscalo en App Referido: ' + datos.id].filter(function (l) { return l !== null; }).join('\n');
  var op = { description: desc };
  if (correo) { op.guests = correo; op.sendInvites = true; }
  var ev;
  if (hora) {
    var ini = Utilities.parseDate(fechaISO + ' ' + hora, ZONA, 'yyyy-MM-dd HH:mm');
    ev = cal.createEvent(titulo, ini, new Date(ini.getTime() + 15 * 60000), op);
    try { ev.addPopupReminder(10); } catch (e) {}
  } else {
    ev = cal.createAllDayEvent(titulo, Utilities.parseDate(fechaISO + ' 12:00', ZONA, 'yyyy-MM-dd HH:mm'), op);
  }
  return ev.getId();
}

/** Cita en el calendario PRINCIPAL de drcompanycalifornia, con copia al vendedor dueño del referido y a Yenny. */
function eventoCita_(v, datos, fechaISO, hora, idViejo, quien, encabezado) {
  var cal = CalendarApp.getDefaultCalendar();
  borrarEvento_(cal, idViejo);
  var invitados = (v.correos || []).slice();
  var yenny = props_().getProperty('CORREO_YENNY') || '';
  if (yenny) invitados.push(yenny);
  var titulo = (encabezado || '✅ ' + v.nombre.toUpperCase()) + ': ' + datos.referido + ' (' + datos.id + ')' + (encabezado ? '' : ' · Referido');
  // El apto NO va en la ubicación (Maps a veces cambia la dirección). Solo en la descripción.
  var dir = [datos.direccion, datos.ciudad].filter(String).join(', ');
  var lineas = [
    '📍 ' + (dir || 'Sin dirección'),
    datos.apto ? '#️⃣ ' + datos.apto : null,
    '☎️ ' + datos.tel,
    datos.extra ? '⚠️ ' + datos.extra : null,
    '',
    'Referido de: ' + datos.referidor + (datos.telReferidor ? ' · ' + datos.telReferidor : '') +
      (datos.relacion ? ' (' + datos.relacion + ')' : ''),
    datos.hora ? 'Mejor hora: ' + datos.hora : null,
    '',
    'Historial de llamadas:',
    datos.historial || '—',
    '',
    'Agendó: ' + (quien || 'Yenny') + ' · App Referido ' + datos.id
  ];
  var desc = lineas.filter(function (l) { return l !== null; }).join('\n');
  var ini = Utilities.parseDate(fechaISO + ' ' + hora, ZONA, 'yyyy-MM-dd HH:mm');
  var op = { description: desc, location: dir, sendInvites: true };
  if (invitados.length) op.guests = invitados.join(',');
  var ev = cal.createEvent(titulo, ini, new Date(ini.getTime() + 60 * 60000), op);
  return ev.getId();
}

// ---------------------------------------------------------------- guardar una llamada

/**
 * p = {vendedor, id, resultado, detalle, texto, notas, volver_el, hora_volver,
 *      fecha_cita, hora_cita, direccion, ciudad, apto, cambio}
 */
function yGuardar_(p) {
  var v = vendedor_(String(p.vendedor || ''));
  if (!v) return { error: 'Ese vendedor no existe.' };
  var res = String(p.resultado || '').trim();
  if (!ETIQUETAS[res]) return { error: 'Falta decir qué pasó.' };
  if ((res === 'seguimiento' || res === 'cancelo') && p.volver_el && !fechaOk_(p.volver_el)) return { error: 'La fecha para volver a llamar no se ve bien.' };
  if (p.hora_volver && !horaOk_(p.hora_volver)) return { error: 'La hora para volver a llamar no se ve bien.' };
  if (res === 'agendo') {
    if (!fechaOk_(p.fecha_cita) || !horaOk_(p.hora_cita)) return { error: 'Para la cita faltan la fecha y la hora.' };
    if (!String(p.direccion || '').trim()) return { error: 'Para la cita falta la dirección exacta.' };
  }

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var x = datos_(v), sh = x.sh, d = x.d, ix = x.ix;
    var fila = -1;
    for (var r = 1; r < d.length; r++) if (d[r][ix['ID']] === String(p.id)) { fila = r; break; }
    if (fila < 0) return { error: 'No encuentro ese referido.' };
    var F = d[fila];
    var g = function (c) { return ix[c] === undefined ? '' : F[ix[c]]; };
    var poner = function (col, val) { if (ix[col] !== undefined) sh.getRange(fila + 1, ix[col] + 1).setNumberFormat('@').setValue(val); };

    var ahora = new Date();
    var ahoraTxt = ahora_(), fechaTxt = hoyUS_();
    var notaNueva = limpio_(p.notas, 400), detalle = limpio_(p.detalle, 120);

    var seguidos = (res === 'no_contesto') ? (Number(g('Seguidos sin contestar')) || 0) + 1 : 0;
    var descansaHasta = '';
    if (seguidos >= MAX_SEGUIDOS) {
      descansaHasta = Utilities.formatDate(new Date(ahora.getTime() + DIAS_DESCANSO * 86400000), ZONA, 'MM/dd/yyyy');
      seguidos = 0;
    }

    var etiqueta = (res === 'agendo' && p.cambio) ? 'Cambió la cita' : ETIQUETAS[res];
    var partes = [ahoraTxt, etiqueta];
    if (detalle) partes.push(detalle);
    if (p.texto) partes.push('Le mandé texto');
    if (descansaHasta) partes.push(MAX_SEGUIDOS + ' sin contestar seguidos: descansa hasta ' + descansaHasta);
    if ((res === 'seguimiento' || res === 'cancelo') && p.volver_el) partes.push('Volver el ' + aUS_(p.volver_el) + (p.hora_volver ? ' ' + p.hora_volver : ''));
    if (res === 'agendo') partes.push('Cita para ' + v.nombre + ' ' + aUS_(p.fecha_cita) + ' ' + p.hora_cita);
    if (notaNueva) partes.push(notaNueva);
    var previas = g('Notas');
    var notas = partes.join(' · ') + (previas ? '\n' + previas : '');

    var estado = 'Llamado';
    if (res === 'no_contesto') estado = descansaHasta ? 'Descansa hasta ' + descansaHasta : 'No contestó';
    if (res === 'contesto') estado = 'Contestó';
    if (res === 'seguimiento' || res === 'cancelo') estado = p.volver_el ? 'Volver a llamar ' + aUS_(p.volver_el) : ETIQUETAS[res];
    if (res === 'agendo') estado = 'Cita ' + aUS_(p.fecha_cita) + ' ' + p.hora_cita;
    if (res === 'no_interesa' || res === 'numero_malo' || res === 'no_llamar') estado = 'Cerrado: ' + ETIQUETAS[res];

    poner('Intentos', String((Number(g('Intentos')) || 0) + 1));
    poner('Última llamada', fechaTxt);
    poner('Resultado', res);
    poner('Estado', estado);
    poner('Notas', notas);
    poner('Seguidos sin contestar', String(seguidos));
    poner('Descansa hasta', descansaHasta);

    var avisoCita = '';
    var cal = CalendarApp.getDefaultCalendar();
    if (res === 'cancelo') {
      if (g('Evento cita')) { borrarEvento_(cal, g('Evento cita')); avisoCita = 'cancelada'; }
      ['Evento cita', 'Fecha cita', 'Hora cita'].forEach(function (c) { poner(c, ''); });
    }
    if (res === 'agendo') {
      var dirN = limpio_(p.direccion, 160), ciuN = limpio_(p.ciudad, 60), aptoN = limpio_(p.apto, 30);
      poner('Dirección exacta', dirN);
      if (ciuN) poner('Ciudad', ciuN);
      poner('Apto', aptoN);
      poner('Fecha cita', aUS_(p.fecha_cita));
      poner('Hora cita', String(p.hora_cita));
      try {
        var idCita = eventoCita_(v, { id: String(p.id), referido: g('Referido'), tel: telE164_(g('Teléfono')),
          direccion: dirN, ciudad: ciuN || g('Ciudad'), apto: aptoN, extra: g('Dato extra'), referidor: g('Referidor'),
          telReferidor: g('Tel. referidor'), relacion: g('Relación'), hora: g('Mejor hora'), historial: notas },
          p.fecha_cita, String(p.hora_cita), g('Evento cita'));
        poner('Evento cita', idCita);
        avisoCita = 'ok';
      } catch (e) { avisoCita = 'error'; console.error('Cita: ' + e.message); }
    }

    var eventoViejo = g('Evento volver');
    var avisoCal = '';
    if ((res === 'seguimiento' || res === 'cancelo') && p.volver_el) {
      poner('Volver el', aUS_(p.volver_el));
      poner('Hora volver', String(p.hora_volver || ''));
      try {
        var idEv = eventoVolver_({ vendedor: v.nombre, id: String(p.id), referido: g('Referido'), tel: telE164_(g('Teléfono')),
          ciudad: g('Ciudad'), referidor: g('Referidor'), relacion: g('Relación'), hora: g('Mejor hora'),
          extra: g('Dato extra'), nota: notaNueva }, p.volver_el, String(p.hora_volver || ''), eventoViejo);
        poner('Evento volver', idEv);
        avisoCal = props_().getProperty('CORREO_YENNY') ? 'en_calendario' : 'sin_correo';
      } catch (e) { avisoCal = 'error'; console.error('Volver: ' + e.message); }
    } else if (eventoViejo && CERRADOS.indexOf(res) >= 0) {
      try { borrarEvento_(calLlamadas_(), eventoViejo); } catch (e) {}
      poner('Evento volver', ''); poner('Volver el', ''); poner('Hora volver', '');
    }

    var det = [detalle, p.texto ? 'Le mandé texto' : '', descansaHasta ? 'Descansa hasta ' + descansaHasta : ''].filter(String).join(' · ');
    var log = libro_().getSheetByName(LOG) || hojaSimple_(libro_(), LOG, COLS_LOG);
    log.appendRow([ahoraTxt, v.nombre, String(p.id), g('Referido'), telBonito_(g('Teléfono')), g('Referidor'), etiqueta,
      det, (res === 'seguimiento' || res === 'cancelo') ? aUS_(p.volver_el) + (p.hora_volver ? ' ' + p.hora_volver : '') : '',
      res === 'agendo' ? aUS_(p.fecha_cita) + ' ' + p.hora_cita : '', notaNueva, 'Yenny']);

    return { ok: true, resultado: res, estado: estado, historial: notas, calendario: avisoCal, citaCal: avisoCita, descansa: descansaHasta };
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

// ================================================================ v2: citas del vendedor, cita instantánea y post venta

function sumarDiasISO_(iso, n) {
  var d = Utilities.parseDate(iso + ' 12:00', ZONA, 'yyyy-MM-dd HH:mm');
  return Utilities.formatDate(new Date(d.getTime() + n * 86400000), ZONA, 'yyyy-MM-dd');
}

function filaPorId_(x, id) {
  for (var r = 1; r < x.d.length; r++) if (x.d[r][x.ix['ID']] === String(id || '')) return r;
  return -1;
}

function ponerEn_(x, fila) {
  return function (col, val) { if (x.ix[col] !== undefined) x.sh.getRange(fila + 1, x.ix[col] + 1).setNumberFormat('@').setValue(val); };
}

function anotarLlamada_(v, id, referido, tel, referidor, etiqueta, detalle, cita, notas, quien) {
  var log = libro_().getSheetByName(LOG) || hojaSimple_(libro_(), LOG, COLS_LOG);
  log.appendRow([ahora_(), v.nombre, String(id), referido, telBonito_(tel), referidor, etiqueta, detalle || '', '', cita || '', notas || '', quien]);
}

function retitular_(idEv, prefijo) {
  if (!idEv || !prefijo) return;
  try {
    var ev = CalendarApp.getDefaultCalendar().getEventById(idEv);
    if (!ev) return;
    var t = String(ev.getTitle()).replace(/^(💰 VENTA ·|🤝 REFERIDOS ·|➖ SIN VENTA ·|🏠 NO HOME ·|✔️ HECHO ·)\s*/, '');
    ev.setTitle(prefijo + ' ' + t);
  } catch (e) { console.error('Título: ' + e.message); }
}

/** Citas del vendedor: hoy, pendientes de marcar (últimos 7 días) y próximas (14 días). También servicios. */
function vCitas_(v) {
  var x = datos_(v), d = x.d, ix = x.ix, hoy = hoyISO_();
  var desde = sumarDiasISO_(hoy, -7), hasta = sumarDiasISO_(hoy, 14), out = [];
  var g = function (f, c) { return ix[c] === undefined ? '' : f[ix[c]]; };
  for (var r = 1; r < d.length; r++) {
    var f = d[r];
    if (!g(f, 'ID')) continue;
    var base = { id: g(f, 'ID'), nombre: g(f, 'Referido'), tel: telBonito_(g(f, 'Teléfono')), telE164: telE164_(g(f, 'Teléfono')),
      direccion: g(f, 'Dirección exacta'), ciudad: g(f, 'Ciudad'), apto: g(f, 'Apto'), referidor: g(f, 'Referidor'),
      extra: g(f, 'Dato extra'), origen: g(f, 'Origen') };
    var res = g(f, 'Resultado'), rv = g(f, 'Resultado visita');
    var fc = aISO_(g(f, 'Fecha cita')), fv = aISO_(g(f, 'Fecha visita'));
    if (fc && fc >= desde && fc <= hasta && (res === 'agendo' || (rv && fv === hoy))) {
      out.push(Object.assign({ tipo: 'cita', fecha: g(f, 'Fecha cita'), hora: g(f, 'Hora cita'), llave: fc + ' ' + g(f, 'Hora cita'),
        cuando: fc < hoy ? 'pendiente' : fc === hoy ? 'hoy' : 'proxima', marcado: res === 'agendo' ? '' : (VISITAS[rv] || '') }, base));
    }
    var fs = aISO_(g(f, 'Fecha servicio'));
    if (g(f, 'Servicio') && fs && g(f, 'Hora servicio') && fs >= desde && fs <= hasta) {
      out.push(Object.assign({ tipo: 'servicio', servicio: g(f, 'Servicio'), fecha: g(f, 'Fecha servicio'), hora: g(f, 'Hora servicio'),
        llave: fs + ' ' + g(f, 'Hora servicio'), cuando: fs < hoy ? 'pendiente' : fs === hoy ? 'hoy' : 'proxima', marcado: '' }, base));
    }
  }
  try { out = out.concat(citasApp1000_(v, desde, hasta, hoy)); } catch (e) { console.error('Citas App1000: ' + e.message); }
  out.sort(function (a, b) { return a.llave < b.llave ? -1 : a.llave > b.llave ? 1 : 0; });
  return { ok: true, citas: out, hoy: hoyUS_() };
}

/** El vendedor marca qué pasó en la visita. */
function vVisita_(v, p) {
  var res = String(p.resultado || '');
  if (!VISITAS[res]) return { error: 'Elige qué pasó en la visita.' };
  if (String(p.id || '').indexOf(PREFIJO_APP1000) === 0) return visitaApp1000_(v, p, res);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var x = datos_(v), fila = filaPorId_(x, p.id);
    if (fila < 0) return { error: 'No encuentro esa cita.' };
    var F = x.d[fila], g = function (c) { return x.ix[c] === undefined ? '' : F[x.ix[c]]; };
    if (!g('Fecha cita')) return { error: 'Esa persona no tiene cita.' };
    var poner = ponerEn_(x, fila), hoyTxt = hoyUS_();
    var estado = res === 'venta' ? 'Venta ' + hoyTxt : res === 'no_home' ? 'No home ' + hoyTxt + ': reagendar' :
      res === 'reset' ? 'Reset ' + hoyTxt + ': reagendar' : 'Visitado: ' + VISITAS[res].toLowerCase();
    var compra = res === 'venta' ? limpio_(p.compra, 160) : '', total = res === 'venta' ? montoLimpio_(p.monto) : '';
    var linea = ahora_() + ' · Visita: ' + VISITAS[res] + ' (' + v.nombre + ')' + (compra ? ' · Compró: ' + compra : '') + (total ? ' · Total $' + total : '') +
      (String(p.notas || '').trim() ? ' · ' + limpio_(p.notas, 300) : '');
    if (res === 'venta') { poner('Compró', compra); poner('Total venta', total); }
    poner('Resultado', res);
    poner('Resultado visita', res);
    poner('Fecha visita', hoyTxt);
    poner('Estado', estado);
    poner('Notas', linea + (g('Notas') ? '\n' + g('Notas') : ''));
    var citaTxt = (g('Fecha cita') + ' ' + g('Hora cita')).trim();
    if (res === 'reset') {
      try { borrarEvento_(CalendarApp.getDefaultCalendar(), g('Evento cita')); } catch (e) {}
      ['Evento cita', 'Fecha cita', 'Hora cita'].forEach(function (c) { poner(c, ''); });
    } else {
      retitular_(g('Evento cita'), PREFIJO_VISITA[res]);
    }
    anotarLlamada_(v, p.id, g('Referido'), g('Teléfono'), g('Referidor'), 'Visita: ' + VISITAS[res], [compra, total ? '$' + total : ''].filter(String).join(' · '), citaTxt, limpio_(p.notas, 300), v.nombre);
    var dir = [g('Dirección exacta'), g('Ciudad')].filter(String).join(', ');
    return { ok: true, estado: estado, persona: { nombre: g('Referido'), tel: tel10_(g('Teléfono')), direccion: dir, compra: compra } };
  } finally { try { lock.releaseLock(); } catch (e) {} }
}

/** "+ Cita que saqué yo": el vendedor agenda en la visita. Aparece de una vez en Citas agendadas de Yenny. */
function vCitaInstantanea_(v, p) {
  var nombre = limpio_(p.nombre, 80), tel = tel10_(p.tel), dir = limpio_(p.direccion, 160), ciudad = limpio_(p.ciudad, 60);
  var apto = limpio_(p.apto, 30), nota = limpio_(p.nota, 300), referidor = limpio_(p.referidor, 80);
  if (!p.id && !nombre) return { error: 'Falta el nombre.' };
  if (!p.id && tel.length !== 10) return { error: 'El teléfono debe tener 10 números.' };
  if (!fechaOk_(p.fecha) || !horaOk_(p.hora)) return { error: 'Faltan la fecha y la hora de la cita.' };
  if (!dir) return { error: 'Falta la dirección de la cita.' };
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var x = datos_(v), fila = -1;
    if (p.id) fila = filaPorId_(x, p.id);
    if (fila < 0 && tel.length === 10) {
      for (var r = 1; r < x.d.length; r++) if (tel10_(x.d[r][x.ix['Teléfono']]) === tel) { fila = r; break; }
    }
    if (p.id && fila < 0) return { error: 'No encuentro a esa persona.' };
    var id;
    if (fila < 0) {
      var rep = buscarRepetidos_(v, [tel])[tel];
      if (rep && rep.fuera && !p.confirmar) return { ok: false, repetidos: [{ n: 1, nombre: nombre, texto: 'Este número ya está en el sistema.' }] };
      var pr = props_(), seq = Number(pr.getProperty('SEQ_' + v.id) || 0) + 1;
      pr.setProperty('SEQ_' + v.id, String(seq));
      id = v.prefijo + ('000' + seq).slice(-4);
      var nueva = new Array(x.sh.getLastColumn()).fill('');
      var pon = function (c, val) { if (x.ix[c] !== undefined) nueva[x.ix[c]] = val; };
      pon('Fecha y hora', ahora_()); pon('Referidor', referidor || 'Cita de ' + v.nombre); pon('Referido', nombre);
      pon('Teléfono', telBonito_(tel)); pon('Ciudad', ciudad); pon('ID', id); pon('Intentos', '0');
      pon('Repetido', rep ? rep.donde.join(', ') : ''); pon('Origen', 'Cita instantánea');
      x.sh.getRange(x.sh.getLastRow() + 1, 1, 1, nueva.length).setNumberFormat('@').setValues([nueva]);
      x = datos_(v); fila = filaPorId_(x, id);
    }
    var F = x.d[fila], g = function (c) { return x.ix[c] === undefined ? '' : F[x.ix[c]]; };
    id = g('ID');
    var poner = ponerEn_(x, fila);
    var cita = aUS_(p.fecha) + ' ' + p.hora;
    var notas = ahora_() + ' · Cita que sacó ' + v.nombre + ' en visita: ' + cita + (nota ? ' · ' + nota : '') + (g('Notas') ? '\n' + g('Notas') : '');
    poner('Resultado', 'agendo'); poner('Estado', 'Cita ' + cita); poner('Fecha cita', aUS_(p.fecha)); poner('Hora cita', p.hora);
    poner('Dirección exacta', dir); if (ciudad) poner('Ciudad', ciudad); poner('Apto', apto); poner('Notas', notas);
    poner('Resultado visita', ''); poner('Fecha visita', '');
    if (!g('Origen') || g('Origen') === 'Referido') poner('Origen', 'Cita instantánea');
    var aviso = '';
    try {
      var idEv = eventoCita_(v, { id: id, referido: g('Referido'), tel: telE164_(g('Teléfono')), direccion: dir, ciudad: ciudad || g('Ciudad'),
        apto: apto, extra: nota || g('Dato extra'), referidor: g('Referidor'), telReferidor: g('Tel. referidor'), relacion: g('Relación'),
        hora: g('Mejor hora'), historial: notas }, p.fecha, p.hora, g('Evento cita'), v.nombre + ' (en visita)');
      poner('Evento cita', idEv); aviso = 'ok';
    } catch (e) { aviso = 'error'; console.error('Cita instantánea: ' + e.message); }
    anotarLlamada_(v, id, g('Referido'), g('Teléfono'), g('Referidor'), 'Cita instantánea', '', cita, nota, v.nombre);
    return { ok: true, id: id, citaCal: aviso, estado: 'Cita ' + cita };
  } finally { try { lock.releaseLock(); } catch (e) {} }
}

/** Evento de servicio (post venta) en el calendario principal, con copia al vendedor y a Yenny. */
function eventoServicio_(v, datos, fechaISO, hora, idViejo) {
  return eventoCita_(v, datos, fechaISO, hora, idViejo, datos.quien, '🔧 SERVICIO ' + v.nombre.toUpperCase() + ' (' + datos.servicio + ')');
}

/**
 * Post venta. p.paso: 'pedir' (tipo, detalle, fecha), 'agendar' (fecha, hora), 'hecho', 'nota' (detalle, notas).
 * Lo puede usar el vendedor (solo en su pestaña) o Yenny.
 */
function servicio_(v, p, quien) {
  if (!v) return { error: 'Ese vendedor no existe.' };
  var paso = String(p.paso || '');
  if (['pedir', 'agendar', 'hecho', 'nota'].indexOf(paso) < 0) return { error: 'Acción de servicio desconocida.' };
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var x = datos_(v), fila = filaPorId_(x, p.id);
    if (fila < 0) return { error: 'No encuentro a esa persona.' };
    var F = x.d[fila], g = function (c) { return x.ix[c] === undefined ? '' : F[x.ix[c]]; };
    var poner = ponerEn_(x, fila), detalle = limpio_(p.detalle, 120), notaNueva = limpio_(p.notas, 300);
    var serv = g('Servicio'), estado = g('Estado'), etiqueta = '', citaTxt = '', aviso = '';
    if (paso === 'pedir') {
      if (g('Resultado visita') !== 'venta') return { error: 'El servicio es solo para clientes con venta.' };
      var tipo = SERVICIOS.indexOf(p.tipo) >= 0 ? p.tipo : '';
      if (!tipo) return { error: 'Elige qué servicio necesita.' };
      if (tipo === 'Otro' && !detalle) return { error: 'Escribe qué servicio necesita.' };
      if (p.fecha && !fechaOk_(p.fecha)) return { error: 'La fecha no se ve bien.' };
      serv = tipo === 'Otro' ? detalle : tipo + (detalle ? ' (' + detalle + ')' : '');
      estado = 'Post venta: ' + serv + (p.fecha ? ' · para ' + aUS_(p.fecha) : '');
      poner('Servicio', serv); poner('Fecha servicio', p.fecha ? aUS_(p.fecha) : ''); poner('Hora servicio', '');
      etiqueta = 'Necesita servicio: ' + serv;
    } else {
      if (!serv) return { error: 'Esa persona no tiene servicio pendiente.' };
    }
    if (paso === 'agendar') {
      if (!fechaOk_(p.fecha) || !horaOk_(p.hora)) return { error: 'Faltan la fecha y la hora del servicio.' };
      var dir = limpio_(p.direccion, 160) || g('Dirección exacta');
      if (!dir) return { error: 'Falta la dirección.' };
      if (limpio_(p.direccion, 160)) poner('Dirección exacta', dir);
      citaTxt = aUS_(p.fecha) + ' ' + p.hora;
      try {
        var idEv = eventoServicio_(v, { id: g('ID'), referido: g('Referido'), tel: telE164_(g('Teléfono')), direccion: dir,
          ciudad: g('Ciudad'), apto: g('Apto'), extra: g('Dato extra'), referidor: g('Referidor'), telReferidor: g('Tel. referidor'),
          relacion: g('Relación'), hora: '', historial: g('Notas'), servicio: serv, quien: quien }, p.fecha, p.hora, g('Evento servicio'));
        poner('Evento servicio', idEv); aviso = 'ok';
      } catch (e) { aviso = 'error'; console.error('Servicio: ' + e.message); }
      poner('Fecha servicio', aUS_(p.fecha)); poner('Hora servicio', p.hora);
      estado = 'Servicio ' + citaTxt + ': ' + serv;
      etiqueta = 'Servicio agendado: ' + serv;
    }
    if (paso === 'hecho') {
      retitular_(g('Evento servicio'), '✔️ HECHO ·');
      ['Servicio', 'Fecha servicio', 'Hora servicio', 'Evento servicio'].forEach(function (c) { poner(c, ''); });
      estado = 'Venta · servicio hecho ' + hoyUS_();
      etiqueta = 'Servicio hecho: ' + serv;
    }
    if (paso === 'nota') etiqueta = 'Post venta: ' + (detalle || 'nota');
    var linea = ahora_() + ' · ' + etiqueta + (citaTxt ? ' ' + citaTxt : '') + (paso !== 'nota' && detalle && paso !== 'pedir' ? ' · ' + detalle : '') +
      (notaNueva ? ' · ' + notaNueva : '') + ' (' + quien + ')';
    poner('Notas', linea + (g('Notas') ? '\n' + g('Notas') : ''));
    poner('Estado', estado);
    anotarLlamada_(v, g('ID'), g('Referido'), g('Teléfono'), g('Referidor'), etiqueta, paso === 'nota' ? detalle : '', citaTxt, notaNueva, quien);
    return { ok: true, estado: estado, citaCal: aviso };
  } finally { try { lock.releaseLock(); } catch (e) {} }
}

// ================================================================ v3: citas de App1000 en "Mis citas"
// App1000 es la app de llamadas de Yenny (hoja "Yenny 1000 - piloto 20"). Aquí solo:
//  - se LEEN sus citas con cita_para = nombre del vendedor;
//  - se ESCRIBE el resultado de la visita en 2 columnas nuevas (resultado_visita, fecha_visita), una línea arriba en notas
//    y una fila en su pestaña Llamadas. No home / Reset: resultado = cancelo + volver_el = hoy, así App1000 la pone
//    arriba en la cola de Yenny para reagendar (igual que cuando alguien cancela). No se toca nada más.

var PREFIJO_APP1000 = 'APP1000-';
var LOG_APP1000 = 'Llamadas';

function hojaApp1000_() { return SpreadsheetApp.openById(ID_APP1000).getSheetByName(HOJA_APP1000); }

function asegurarColApp1000_(sh, nombre) {
  var enc = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  if (enc.indexOf(nombre) >= 0) return false;
  var c = sh.getLastColumn() + 1;
  if (c > sh.getMaxColumns()) sh.insertColumnsAfter(sh.getMaxColumns(), c - sh.getMaxColumns());
  sh.getRange(1, c, sh.getMaxRows(), 1).setNumberFormat('@');
  sh.getRange(1, c).setValue(nombre).setFontWeight('bold');
  return true;
}

function citasApp1000_(v, desde, hasta, hoy) {
  var sh = hojaApp1000_();
  if (!sh) return [];
  var d = sh.getDataRange().getDisplayValues(), ix = idx_(d[0]), out = [];
  if (ix.cita_para === undefined || ix.fecha_cita === undefined) return [];
  var g = function (f, c) { return ix[c] === undefined ? '' : f[ix[c]]; };
  for (var r = 1; r < d.length; r++) {
    var f = d[r];
    if (!g(f, 'id') || g(f, 'cita_para') !== v.nombre) continue;
    var fc = aISO_(g(f, 'fecha_cita'));
    if (!fc || fc < desde || fc > hasta || !g(f, 'evento_cita')) continue;
    var rv = g(f, 'resultado_visita'), fv = aISO_(g(f, 'fecha_visita'));
    if (rv && fv < fc) rv = '';                             // lo marcado era de una cita anterior
    if (rv && fv !== hoy) continue;                         // esta cita ya se marcó otro día
    out.push({ tipo: 'cita', fuente: 'App1000', id: PREFIJO_APP1000 + g(f, 'id'),
      nombre: (g(f, 'nombre') + ' ' + g(f, 'apellido')).trim(), tel: telBonito_(g(f, 'telefono')), telE164: telE164_(g(f, 'telefono')),
      direccion: g(f, 'direccion'), ciudad: [g(f, 'ciudad'), g(f, 'zip')].filter(String).join(' '), apto: g(f, 'apto'),
      referidor: g(f, 'referida_de') || 'Cliente App1000', extra: g(f, 'dato_durable'), origen: 'App1000',
      fecha: g(f, 'fecha_cita'), hora: g(f, 'hora_cita'), llave: fc + ' ' + g(f, 'hora_cita'),
      cuando: fc < hoy ? 'pendiente' : fc === hoy ? 'hoy' : 'proxima', marcado: rv ? (VISITAS[rv] || rv) : '' });
  }
  return out;
}

function visitaApp1000_(v, p, res) {
  var idApp = String(p.id).slice(PREFIJO_APP1000.length);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = hojaApp1000_();
    if (!sh) return { error: 'No encuentro la hoja de App1000.' };
    asegurarColApp1000_(sh, 'resultado_visita');
    asegurarColApp1000_(sh, 'fecha_visita');
    asegurarColApp1000_(sh, 'compro');
    asegurarColApp1000_(sh, 'total_venta');
    var d = sh.getDataRange().getDisplayValues(), ix = idx_(d[0]), fila = -1;
    for (var r = 1; r < d.length; r++) if (d[r][ix.id] === idApp) { fila = r; break; }
    if (fila < 0) return { error: 'No encuentro esa cita en App1000.' };
    var F = d[fila], g = function (c) { return ix[c] === undefined ? '' : F[ix[c]]; };
    if (g('cita_para') !== v.nombre) return { error: 'Esa cita no es tuya.' };
    if (!g('fecha_cita')) return { error: 'Esa persona ya no tiene cita.' };
    var poner = function (col, val) { if (ix[col] !== undefined) sh.getRange(fila + 1, ix[col] + 1).setNumberFormat('@').setValue(val); };
    var hoyTxt = hoyUS_(), ahoraTxt = ahora_();
    var nombre = (g('nombre') + ' ' + g('apellido')).trim();
    var citaTxt = (g('fecha_cita') + ' ' + g('hora_cita')).trim();
    var nota = limpio_(p.notas, 300);
    var compra = res === 'venta' ? limpio_(p.compra, 160) : '', total = res === 'venta' ? montoLimpio_(p.monto) : '';
    if (res === 'venta') { poner('compro', compra); poner('total_venta', total); }
    var linea = ahoraTxt + ' · Visita: ' + VISITAS[res] + ' (marcado por ' + v.nombre + ')' + (compra ? ' · Compró: ' + compra : '') + (total ? ' · Total $' + total : '') +
      (res === 'no_home' || res === 'reset' ? ' · reagendar' : '') + (nota ? ' · ' + nota : '');
    poner('resultado_visita', res === 'no_home' || res === 'reset' ? '' : res);   // no home / reset: queda en notas y en Llamadas
    poner('fecha_visita', res === 'no_home' || res === 'reset' ? '' : hoyTxt);
    poner('notas', linea + (g('notas') ? '\n' + g('notas') : ''));
    if (res === 'no_home' || res === 'reset') {
      if (res === 'reset') { try { borrarEvento_(CalendarApp.getDefaultCalendar(), g('evento_cita')); } catch (e) {} }
      else retitular_(g('evento_cita'), PREFIJO_VISITA[res]);
      poner('resultado', 'cancelo');                       // App1000 la pone arriba en la cola (le toca hoy)
      poner('volver_el', hoyTxt);
      poner('hora_volver', '');
      ['evento_cita', 'fecha_cita', 'hora_cita', 'cita_para'].forEach(function (c) { poner(c, ''); });
    } else {
      retitular_(g('evento_cita'), PREFIJO_VISITA[res]);
    }
    try {
      var log = SpreadsheetApp.openById(ID_APP1000).getSheetByName(LOG_APP1000);
      if (log) log.appendRow([ahoraTxt, idApp, nombre, telE164_(g('telefono')), 'Visita: ' + VISITAS[res], nota,
        (res === 'no_home' || res === 'reset') ? hoyTxt : '', g('fecha_cita'), g('hora_cita'), '', v.nombre]);
    } catch (e) { console.error('Log App1000: ' + e.message); }
    anotarLlamada_(v, 'App1000 ' + idApp, nombre, g('telefono'), g('referida_de') || 'App1000', 'Visita: ' + VISITAS[res], 'App1000', citaTxt, nota, v.nombre);
    var estado = res === 'no_home' || res === 'reset' ? VISITAS[res] + ': vuelve a Yenny en App1000 para reagendar' : 'Visita: ' + VISITAS[res];
    var dir = [g('direccion'), g('ciudad'), g('zip')].filter(String).join(', ');
    return { ok: true, estado: estado, persona: { nombre: nombre, tel: tel10_(g('telefono')), direccion: dir, compra: compra } };
  } finally { try { lock.releaseLock(); } catch (e) {} }
}
