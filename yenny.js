// App Referido de Yenny: elegir vendedor, buscar, llamar, anotar resultado, volver a llamar y agendar cita.
'use strict';
// Apodo del referidor: columna nueva (v5) o, en filas viejas, el que quedó entre comillas en el nombre.
function apodoDe(f) { if (f.apodoReferidor) return f.apodoReferidor; var m = /"([^"]+)"/.exec(f.referidor || ''); return m ? m[1] : ''; }
(function () {
  var h = App.h, app = document.getElementById('app');
  var info = { vendedores: [], correo: '' };
  var vista = { vendedor: null, nombre: '', lista: [], filtro: 'llamar' };

  if (!App.leerToken()) { App.sinLink(app); return; }
  if (App.leerLocal('pin')) {
    App.api('entrar').then(function (r) { if (r.error) pedirPin(); else listo(r); }).catch(pedirPin);
  } else pedirPin();

  function pedirPin() { App.pantallaPin(app, 'App Referido', listo); }
  function listo(r) { info = r; armar(); verInicio(); }
  function revisarSesion(r) { if (r && (r.codigo === 'pin' || r.codigo === 'bloqueado')) { App.toast(r.error); pedirPin(); return true; } return false; }

  var cuerpo, reloj;
  function armar() {
    App.limpiar(app);
    reloj = h('span', { class: 'reloj' });
    app.appendChild(h('header', { class: 'barra' },
      h('img', { src: 'logo.webp', alt: 'DR Company California', width: '124', height: '34' }),
      h('div', { class: 'quien' }, h('b', { text: 'App Referido' }), reloj)));
    cuerpo = h('main', { class: 'wrap' });
    app.appendChild(cuerpo);
    var tic = function () { reloj.textContent = 'California: ' + App.horaCalifornia(); };
    tic(); setInterval(tic, 30000);
  }

  // ------------------------------------------------------------ inicio
  function verInicio() {
    App.limpiar(cuerpo); window.scrollTo(0, 0);
    var q = h('input', { type: 'search', placeholder: 'Últimos 4 números o nombre', 'aria-label': 'Buscar referido o referidor', autocomplete: 'off', enterkeyhint: 'search' });
    var res = h('div', { 'aria-live': 'polite' });
    cuerpo.appendChild(h('section', { class: 'card' },
      h('h2', { text: 'Buscar' }),
      h('form', { onsubmit: function (e) { e.preventDefault(); buscar(q.value, res); } },
        q, h('button', { type: 'submit', class: 'btn pri', style: 'margin-top:10px', text: 'Buscar' })),
      res));
    cuerpo.appendChild(h('h2', { style: 'margin:18px 4px 6px;color:#00305E;font-size:19px', text: 'Referidores' }));
    (info.vendedores || []).forEach(function (v) {
      cuerpo.appendChild(h('button', { type: 'button', class: 'item vend', onclick: function () { abrirVendedor(v.id, v.nombre); } },
        h('div', {}, h('b', { text: 'Referidos de ' + v.nombre }),
          h('span', { class: 'lin', text: v.leToca ? v.leToca + ' le toca hoy · ' + v.total + ' en total' : v.total + ' en total' })),
        h('div', { style: 'text-align:right' }, h('div', { class: 'cuenta', text: String(v.paraHoy) }), h('span', { class: 'lin', text: 'para llamar' }))));
    });
    cuerpo.appendChild(h('button', { type: 'button', class: 'btn suave', style: 'margin-top:18px', text: 'Mi correo para invitaciones: ' + (info.correo || 'sin poner'), onclick: verCorreo }));
    cuerpo.appendChild(h('button', { type: 'button', class: 'btn suave', text: 'Actualizar', onclick: function () {
      App.api('entrar').then(function (r) { if (revisarSesion(r)) return; if (!r.error) { info = r; verInicio(); } });
    } }));
  }

  function buscar(texto, res) {
    App.limpiar(res).appendChild(h('p', { class: 'sub', text: 'Buscando…' }));
    App.api('buscar', { q: texto }).then(function (r) {
      App.limpiar(res);
      if (revisarSesion(r)) return;
      if (r.error) { res.appendChild(h('div', { class: 'aviso mal', text: r.error })); return; }
      if (!r.lista.length) { res.appendChild(h('div', { class: 'vacio', text: 'No encontré a nadie.' })); return; }
      if (r.total > r.lista.length) res.appendChild(h('p', { class: 'sub', text: 'Muestro ' + r.lista.length + ' de ' + r.total + '. Escribe más para afinar.' }));
      r.lista.forEach(function (f) { res.appendChild(filaItem(f, true, r.lista)); });
    }).catch(function (x) { App.limpiar(res).appendChild(h('div', { class: 'aviso mal', text: x.message })); });
  }

  function verCorreo() {
    var inp = h('input', { type: 'email', value: info.correo || '', placeholder: 'tucorreo@gmail.com', 'aria-label': 'Tu correo', autocomplete: 'email' });
    var velo, cerrar = function () { document.body.removeChild(velo); };
    velo = h('div', { class: 'velo', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Mi correo' },
      h('div', { class: 'modal' }, h('h2', { text: 'Tu correo' }),
        h('p', { class: 'sub', text: 'Ahí te llegan las citas y los recordatorios de volver a llamar.' }), inp,
        h('button', { type: 'button', class: 'btn pri', style: 'margin-top:10px', text: 'Guardar', onclick: function () {
          App.api('guardarCorreo', { correo: inp.value }).then(function (r) {
            if (revisarSesion(r)) return;
            if (r.error) { App.toast(r.error); return; }
            info.correo = r.correo; cerrar(); verInicio(); App.toast('Correo guardado');
          }).catch(function (x) { App.toast(x.message); });
        } }),
        h('button', { type: 'button', class: 'btn sec', text: 'Cancelar', onclick: cerrar })));
    document.body.appendChild(velo);
  }

  // ------------------------------------------------------------ lista de un vendedor
  function abrirVendedor(id, nombre) {
    vista.vendedor = id; vista.nombre = nombre;
    App.limpiar(cuerpo).appendChild(h('p', { class: 'sub', text: 'Cargando referidos de ' + nombre + '…' }));
    App.api('lista', { vendedor: id }).then(function (r) {
      if (revisarSesion(r)) return;
      if (r.error) { App.limpiar(cuerpo).appendChild(h('div', { class: 'aviso mal', text: r.error })); return; }
      vista.lista = r.lista; verLista();
    }).catch(function (x) { App.limpiar(cuerpo).appendChild(h('div', { class: 'aviso mal', text: x.message })); });
  }

  // El servidor decide el grupo de cada referido (f.grupo).
  var GRUPOS = [
    ['llamar', 'Para llamar', function (f) { return f.grupo === 'llamar'; }],
    ['seguimiento', 'Seguimiento', function (f) { return f.grupo === 'seguimiento'; }],
    ['citas', 'Citas agendadas', function (f) { return f.grupo === 'citas'; }],
    ['ventas', 'Ventas', function (f) { return f.grupo === 'ventas'; }],
    ['postventa', 'Post venta', function (f) { return f.grupo === 'postventa'; }],
    ['descartados', 'Descartados', function (f) { return f.grupo === 'descartados'; }],
    ['todos', 'Todos', function () { return true; }]
  ];

  function verLista() {
    App.limpiar(cuerpo); window.scrollTo(0, 0);
    cuerpo.appendChild(h('button', { type: 'button', class: 'volver', text: '← Referidores', onclick: function () {
      App.api('entrar').then(function (r) { if (!r.error) info = r; verInicio(); }).catch(verInicio);
    } }));
    cuerpo.appendChild(h('h2', { style: 'margin:0 4px 4px;color:#00305E', text: 'Referidos de ' + vista.nombre }));
    var nav = h('div', { class: 'tabs', role: 'tablist', style: 'padding:6px 0' });
    var cont = h('div');
    GRUPOS.forEach(function (g) {
      var n = vista.lista.filter(g[2]).length;
      nav.appendChild(h('button', { type: 'button', class: 'tab', role: 'tab', 'aria-selected': vista.filtro === g[0] ? 'true' : 'false',
        text: g[1] + ' (' + n + ')', onclick: function () { vista.filtro = g[0]; verLista(); } }));
    });
    cuerpo.appendChild(nav);
    var g = GRUPOS.filter(function (x) { return x[0] === vista.filtro; })[0];
    var l = vista.lista.filter(g[2]);
    if (vista.filtro === 'postventa') l.sort(function (a, b) { return (aISO(a.fechaServicio) || '9') < (aISO(b.fechaServicio) || '9') ? -1 : 1; });
    if (vista.filtro === 'seguimiento') l.sort(function (a, b) { return (aISO(a.volver || a.descansa) || '9') < (aISO(b.volver || b.descansa) || '9') ? -1 : 1; });
    if (vista.filtro === 'citas') l.sort(function (a, b) { return aISO(a.fechaCita) + a.horaCita < aISO(b.fechaCita) + b.horaCita ? -1 : 1; });
    if (!l.length) cont.appendChild(h('div', { class: 'vacio', text: vista.filtro === 'llamar' ? '¡Nadie pendiente por hoy!' : 'Nada aquí.' }));
    l.forEach(function (f) { cont.appendChild(filaItem(f, false, l)); });
    cuerpo.appendChild(cont);
  }

  function aISO(s) { var m = String(s || '').match(/^(\d{2})\/(\d{2})\/(\d{4})/); return m ? m[3] + '-' + m[1] + '-' + m[2] : ''; }

  function etiquetas(f) {
    var out = [];
    if (f.leToca && /^(No home|Reset)/.test(f.estado)) out.push(h('span', { class: 'etq rojo', text: f.estado }));
    else if (f.leToca) out.push(h('span', { class: 'etq morado', text: 'Le toca hoy' + (f.horaVolver ? ' ' + f.horaVolver : '') }));
    if (f.estado && !f.leToca) {
      var c = /^(Cita|Venta|Servicio)/.test(f.estado) ? 'verde' : /^(Cerrado|Post venta)/.test(f.estado) ? 'rojo' : /^Nuevo/.test(f.estado) ? 'mango' : '';
      out.push(h('span', { class: 'etq ' + c, text: f.estado }));
    }
    if (f.hora) out.push(h('span', { class: 'etq', text: 'Mejor: ' + f.hora }));
    if (f.wa) out.push(h('span', { class: 'etq verde', text: 'WhatsApp enviado' }));
    if (f.repetido) out.push(h('span', { class: 'etq rojo', text: 'Repetido' }));
    if (f.origen === 'Cita instantánea') out.push(h('span', { class: 'etq morado', text: 'Cita sacada por ' + f.vendedorNombre }));
    return out;
  }

  function filaItem(f, conVendedor, grupo) {
    return h('button', { type: 'button', class: 'item', onclick: function () { verFicha(f, grupo); } },
      h('b', { text: f.referido }),
      h('span', { class: 'lin', text: f.tel + (f.ciudad ? ' · ' + f.ciudad : '') }),
      h('span', { class: 'lin', text: 'De ' + f.referidor + (f.relacion ? ' (' + f.relacion + ')' : '') + (conVendedor ? ' · Referido de ' + f.vendedorNombre : '') }),
      etiquetas(f));
  }

  // ------------------------------------------------------------ ficha + resultado
  var OPS = [
    ['no_contesto', 'No contestó', ''], ['contesto', 'Contestó, nada más', ''],
    ['seguimiento', 'Volver a llamar', ''], ['agendo', 'Agendó cita', 'verde'],
    ['no_interesa', 'No le interesa', 'rojo'], ['numero_malo', 'Número malo', 'rojo'],
    ['no_llamar', 'Pidió que no llamemos', 'rojo'], ['cancelo', 'Canceló la cita', 'rojo']
  ];
  var DETALLES = { no_contesto: ['Buzón', 'Dejé mensaje', 'Ocupado', 'Colgó'], contesto: ['Ocupada, no pudo hablar', 'Lo va a pensar'] };

  function verFicha(f, grupo) {
    App.limpiar(cuerpo); window.scrollTo(0, 0);
    var elegido = { res: '', detalle: '' };
    cuerpo.appendChild(h('button', { type: 'button', class: 'volver', text: '← Volver', onclick: function () {
      if (vista.vendedor === f.vendedor && vista.lista.length) verLista(); else verInicio();
    } }));

    var copiar = h('button', { type: 'button', class: 'btn verde', text: 'Copiar número', onclick: function () {
      var n = App.tel10(f.tel);
      (navigator.clipboard ? navigator.clipboard.writeText(n) : Promise.reject()).then(function () { App.toast('Número copiado: ' + f.tel); })
        .catch(function () { App.toast(f.tel); });
    } });
    cuerpo.appendChild(h('section', { class: 'card' },
      h('p', { class: 'grande', text: f.referido }),
      h('div', { class: 'sub', text: (f.ciudad || 'Sin ciudad') + ' · ' + f.id }),
      h('div', {}, etiquetas(f)),
      h('div', { class: 'tel', text: f.tel }),
      copiar,
      h('a', { class: 'btn sec', href: 'tel:' + f.telE164, text: 'Llamar desde el celular' })));

    cuerpo.appendChild(h('section', { class: 'card' },
      h('span', { class: 'rot', style: 'margin-top:0', text: 'Referido de ' + f.vendedorNombre }),
      h('div', {}, h('b', { text: f.referidor }), f.relacion ? ' · ' + f.relacion : ''),
      h('div', { class: 'sub', text: (f.telReferidor || '') + (f.dirReferidor ? ' · ' + f.dirReferidor : '') }),
      apodoDe(f) ? h('div', { class: 'aviso ok', text: '💡 Sus amigos la conocen como «' + apodoDe(f) + '». Usa ese nombre: «te hablo de parte de ' + apodoDe(f) + ', tu amiga».' }) : null,
      f.compraReferidor ? h('div', { class: 'aviso ok', text: '🛍️ ' + String(f.referidor || '').replace(/\s*"[^"]*"/, '').split(' ')[0] + ' compró: ' + f.compraReferidor + '. Úsalo: «tu ' + (f.relacion || 'amiga').toLowerCase() + ' ya tiene su ' + f.compraReferidor.split(/[,·]/)[0].trim().toLowerCase() + '…»' }) : null,
      f.extra ? h('div', { class: 'aviso ojo', text: '⚠️ ' + f.extra }) : null,
      f.direccion ? h('div', { class: 'sub', style: 'margin-top:6px', text: 'Dirección: ' + f.direccion + (f.apto ? ' #' + f.apto : '') }) : null,
      f.repetido ? h('div', { class: 'aviso mal', text: 'Este número también está en: ' + f.repetido }) : null,
      f.fechaCita ? h('div', { class: 'aviso ok', text: 'Cita: ' + f.fechaCita + ' ' + f.horaCita }) : null,
      f.montoVenta ? h('div', { class: 'aviso ok', text: '💰 Venta: $' + f.montoVenta + (f.compra ? ' · ' + f.compra : '') + ' (dato interno: no se le dice al cliente)' }) : null,
      f.notas ? h('details', { class: 'extra' }, h('summary', { text: 'Historial (' + f.intentos + ' llamadas)' }), h('div', { class: 'hist', text: f.notas })) : null));

    if (f.grupo === 'ventas' || f.grupo === 'postventa') { cuerpo.appendChild(panelServicio(f, grupo)); return; }

    // resultado
    var ops = h('div', { class: 'ops', role: 'group', 'aria-label': 'Qué pasó' });
    var extra = h('div');
    OPS.forEach(function (o) {
      if (o[0] === 'cancelo' && !f.fechaCita) return;
      ops.appendChild(h('button', { type: 'button', class: 'op ' + o[2], 'aria-pressed': 'false', text: o[1], onclick: function (e) {
        Array.prototype.forEach.call(ops.children, function (x) { x.setAttribute('aria-pressed', 'false'); });
        e.currentTarget.setAttribute('aria-pressed', 'true');
        elegido.res = o[0]; elegido.detalle = '';
        pintarExtra(extra, f, elegido);
      } }));
    });
    var texto = h('input', { type: 'checkbox' });
    var notas = h('textarea', { placeholder: 'Notas (opcional)', 'aria-label': 'Notas' });
    var err = h('div', { 'aria-live': 'polite' });
    var guardarBtn = h('button', { type: 'button', class: 'btn pri', text: 'Guardar', onclick: function () {
      if (!elegido.res) { App.limpiar(err).appendChild(h('div', { class: 'aviso mal', text: 'Elige qué pasó.' })); return; }
      var datos = { vendedor: f.vendedor, id: f.id, resultado: elegido.res, detalle: elegido.detalle, texto: texto.checked, notas: notas.value.trim() };
      Object.assign(datos, elegido.campos ? elegido.campos() : {});
      if (elegido.res === 'agendo' && (!datos.fecha_cita || !datos.hora_cita || !datos.direccion)) {
        App.limpiar(err).appendChild(h('div', { class: 'aviso mal', text: 'Para la cita pon fecha, hora y dirección.' })); return;
      }
      if (elegido.res === 'agendo' && f.fechaCita) datos.cambio = true;
      guardarBtn.disabled = true; guardarBtn.textContent = 'Guardando…';
      App.api('guardar', datos).then(function (r) {
        guardarBtn.disabled = false; guardarBtn.textContent = 'Guardar';
        if (revisarSesion(r)) return;
        if (r.error) { App.limpiar(err).appendChild(h('div', { class: 'aviso mal', text: r.error })); return; }
        var msg = 'Guardado: ' + r.estado;
        if (r.citaCal === 'ok') msg = 'Cita guardada y enviada al calendario';
        if (r.citaCal === 'error') msg = 'Guardado, pero la cita NO entró al calendario. Avísale a David.';
        if (r.calendario === 'sin_correo') msg += ' (pon tu correo para recibir el recordatorio)';
        App.toast(msg);
        siguiente(f, grupo);
      }).catch(function (x) {
        guardarBtn.disabled = false; guardarBtn.textContent = 'Guardar';
        App.limpiar(err).appendChild(h('div', { class: 'aviso mal', text: x.message }));
      });
    } });
    cuerpo.appendChild(h('section', { class: 'card' }, h('h2', { text: '¿Qué pasó?' }), ops, extra,
      h('label', { class: 'check' }, texto, 'Le mandé texto'),
      h('span', { class: 'rot', text: 'Notas' }), notas, err,
      h('div', { style: 'margin-top:12px' }, guardarBtn)));
  }

  function pintarExtra(cont, f, elegido) {
    App.limpiar(cont); elegido.campos = null;
    var det = DETALLES[elegido.res];
    if (det) {
      var chips = h('div', { class: 'chips' });
      det.forEach(function (d) {
        chips.appendChild(h('button', { type: 'button', class: 'chip', 'aria-pressed': 'false', text: d, onclick: function (e) {
          var ya = e.currentTarget.getAttribute('aria-pressed') === 'true';
          Array.prototype.forEach.call(chips.children, function (x) { x.setAttribute('aria-pressed', 'false'); });
          if (!ya) e.currentTarget.setAttribute('aria-pressed', 'true');
          elegido.detalle = ya ? '' : d;
        } }));
      });
      cont.appendChild(h('div', { style: 'margin-top:10px' }, chips));
    }
    if (elegido.res === 'seguimiento' || elegido.res === 'cancelo') {
      var fe = h('input', { type: 'date', 'aria-label': 'Fecha para volver a llamar', min: hoyISO() });
      var ho = h('input', { type: 'time', 'aria-label': 'Hora para volver a llamar (opcional)' });
      cont.appendChild(h('div', {}, h('span', { class: 'rot', text: 'Volver a llamar el (hora de California)' }), h('div', { class: 'fila2' }, fe, ho)));
      elegido.campos = function () { return { volver_el: fe.value, hora_volver: ho.value }; };
    }
    if (elegido.res === 'agendo') {
      var fc = h('input', { type: 'date', 'aria-label': 'Fecha de la cita', min: hoyISO(), value: aISO(f.fechaCita) });
      var hc = h('input', { type: 'time', 'aria-label': 'Hora de la cita', value: f.horaCita || '' });
      var dir = h('input', { type: 'text', placeholder: 'Dirección exacta', 'aria-label': 'Dirección exacta', value: f.direccion || '', autocomplete: 'off' });
      var ciu = h('input', { type: 'text', placeholder: 'Ciudad', 'aria-label': 'Ciudad', value: f.ciudad || '', autocomplete: 'off' });
      var apto = h('input', { type: 'text', placeholder: 'Apto / espacio (opcional)', 'aria-label': 'Apartamento o espacio', value: f.apto || '', autocomplete: 'off' });
      cont.appendChild(h('div', {},
        h('span', { class: 'rot', text: 'Cita con ' + f.vendedorNombre + ' (hora de California)' }),
        h('div', { class: 'fila2' }, fc, hc),
        h('div', { style: 'margin-top:8px' }, dir),
        h('div', { class: 'fila2', style: 'margin-top:8px' }, App.ciudad(ciu), apto),
        h('p', { class: 'sub', text: 'Le llega la invitación a ' + f.vendedorNombre + ' y a ti.' })));
      elegido.campos = function () { return { fecha_cita: fc.value, hora_cita: hc.value, direccion: dir.value.trim(), ciudad: ciu.value.trim(), apto: apto.value.trim() }; };
    }
  }

  function hoyISO() {
    try { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' }); } catch (e) { return ''; }
  }

  /** Después de guardar: abre el siguiente de la lista para no perder tiempo. */
  function siguiente(f, grupo) {
    if (!vista.vendedor || vista.vendedor !== f.vendedor) { verInicio(); return; }
    App.api('lista', { vendedor: vista.vendedor }).then(function (r) {
      if (revisarSesion(r)) return;
      if (r.error) { verInicio(); return; }
      vista.lista = r.lista;
      var pos = (grupo || []).map(function (x) { return x.id; }).indexOf(f.id);
      var g = GRUPOS.filter(function (x) { return x[0] === vista.filtro; })[0];
      var nueva = vista.lista.filter(g[2]).filter(function (x) { return x.id !== f.id; });
      var sig = null;
      if (grupo && pos >= 0) {
        for (var i = pos + 1; i < grupo.length && !sig; i++) sig = nueva.filter(function (x) { return x.id === grupo[i].id; })[0] || null;
      }
      if (sig && vista.filtro === 'llamar') verFicha(sig, nueva); else verLista();
    }).catch(verLista);
  }

  // ------------------------------------------------------------ post venta (v2)
  function panelServicio(f, grupo) {
    var err = h('div', { 'aria-live': 'polite' });
    var notas = h('textarea', { placeholder: 'Notas (opcional)', 'aria-label': 'Notas' });
    var enviar = function (datos, btn, msg) {
      btn.disabled = true;
      App.api('servicio', Object.assign({ vendedor: f.vendedor, id: f.id, notas: notas.value.trim() }, datos)).then(function (r) {
        btn.disabled = false;
        if (revisarSesion(r)) return;
        if (r.error) { App.limpiar(err).appendChild(h('div', { class: 'aviso mal', text: r.error })); return; }
        App.toast(r.citaCal === 'error' ? 'Guardado, pero NO entró al calendario. Avísale a David.' : msg);
        abrirVendedor(f.vendedor, f.vendedorNombre);
      }).catch(function (x) { btn.disabled = false; App.limpiar(err).appendChild(h('div', { class: 'aviso mal', text: x.message })); });
    };
    var hoy = hoyISO();
    if (f.grupo === 'ventas') {
      var tipo = '';
      var chips = h('div', { class: 'chips' });
      ['Instalar filtro', 'Curar ollas', 'Otro'].forEach(function (t) {
        chips.appendChild(h('button', { type: 'button', class: 'chip', 'aria-pressed': 'false', text: t, onclick: function (e) {
          Array.prototype.forEach.call(chips.children, function (x) { x.setAttribute('aria-pressed', 'false'); });
          e.currentTarget.setAttribute('aria-pressed', 'true'); tipo = t;
        } }));
      });
      var det = h('input', { type: 'text', placeholder: 'Detalle (opcional)', 'aria-label': 'Detalle', autocomplete: 'off' });
      var fe = h('input', { type: 'date', 'aria-label': 'Para cuándo (opcional)', min: hoy });
      var b = h('button', { type: 'button', class: 'btn pri', style: 'margin-top:12px', text: 'Pasar a Post venta', onclick: function () {
        if (!tipo) { App.limpiar(err).appendChild(h('div', { class: 'aviso mal', text: 'Elige qué servicio necesita.' })); return; }
        enviar({ paso: 'pedir', tipo: tipo, detalle: det.value.trim(), fecha: fe.value }, b, 'Pasó a Post venta');
      } });
      return h('section', { class: 'card' }, h('h2', { text: '💰 Cliente con venta' }),
        h('p', { class: 'sub', style: 'margin-top:0', text: '¿Necesita un servicio?' }), chips,
        h('span', { class: 'rot', text: 'Detalle' }), det, h('span', { class: 'rot', text: 'Para cuándo (opcional)' }), fe,
        h('span', { class: 'rot', text: 'Notas' }), notas, err, b);
    }
    // post venta
    var fs = h('input', { type: 'date', 'aria-label': 'Fecha del servicio', min: hoy, value: aISO(f.fechaServicio) });
    var hs = h('input', { type: 'time', 'aria-label': 'Hora del servicio', value: f.horaServicio || '' });
    var dir = h('input', { type: 'text', placeholder: 'Dirección', 'aria-label': 'Dirección del servicio', value: f.direccion || '', autocomplete: 'off' });
    var bA = h('button', { type: 'button', class: 'btn verde', style: 'margin-top:10px', text: '📅 Agendar servicio', onclick: function () {
      if (!fs.value || !hs.value || !dir.value.trim()) { App.limpiar(err).appendChild(h('div', { class: 'aviso mal', text: 'Pon fecha, hora y dirección.' })); return; }
      enviar({ paso: 'agendar', fecha: fs.value, hora: hs.value, direccion: dir.value.trim() }, bA, 'Servicio agendado y enviado al calendario');
    } });
    var bN = h('button', { type: 'button', class: 'btn suave', text: 'No contestó', onclick: function () { enviar({ paso: 'nota', detalle: 'No contestó' }, bN, 'Anotado'); } });
    var bH = h('button', { type: 'button', class: 'btn sec', text: '✔️ Servicio hecho', onclick: function () {
      if (!confirm('¿Ya se hizo el servicio a ' + f.referido + '?')) return;
      enviar({ paso: 'hecho' }, bH, 'Servicio hecho: vuelve a Ventas');
    } });
    return h('section', { class: 'card' }, h('h2', { text: '🔧 Post venta: ' + f.servicio }),
      f.horaServicio ? h('div', { class: 'aviso ok', text: 'Agendado: ' + f.fechaServicio + ' ' + f.horaServicio }) :
        (f.fechaServicio ? h('div', { class: 'aviso ojo', text: 'Lo quiere para: ' + f.fechaServicio }) : null),
      h('span', { class: 'rot', text: 'Agendar servicio con ' + f.vendedorNombre + ' (hora de California)' }),
      h('div', { class: 'fila2' }, fs, hs), h('div', { style: 'margin-top:8px' }, dir), bA,
      h('span', { class: 'rot', text: 'Notas' }), notas, err,
      h('div', { style: 'margin-top:10px' }, bN, bH));
  }
})();
