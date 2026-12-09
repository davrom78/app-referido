// Planilla del vendedor: anotar referidos en la visita. Cada vendedor ve y escribe SOLO lo suyo (lo decide el servidor).
'use strict';
(function () {
  var h = App.h, app = document.getElementById('app');
  var RELACIONES = ['Familia', 'Amigo', 'Conocido', 'Trabajo'];
  var HORAS = ['Mañana', 'Tarde', 'Noche'];
  var yo = { nombre: '' };
  var estado = { modo: 'nueva', visita: '', referidor: null };   // modo: nueva | agregar
  var borradorT;

  // ------------------------------------------------------------ arranque
  if (!App.leerToken()) { App.sinLink(app); return; }
  entrarDirecto();

  function entrarDirecto() {
    if (!App.leerLocal('pin')) { pedirPin(); return; }
    App.api('entrar').then(function (r) {
      if (r.error) { pedirPin(); return; }
      listo(r);
    }).catch(function () { pedirPin(); });
  }
  function pedirPin() { App.pantallaPin(app, 'Referidos', listo); }

  function listo(r) {
    yo.nombre = r.nombre || '';
    armar();
    var b = App.leerLocal('borrador');
    if (b && b.referidos && b.referidos.some(function (x) { return x.nombre || x.tel; })) {
      estado = b.estado || estado;
      verNueva(b);
      App.toast('Recuperé lo que estabas anotando');
    } else verNueva();
  }

  // ------------------------------------------------------------ esqueleto
  var cuerpo, pie, tabs = {};
  function armar() {
    App.limpiar(app);
    app.appendChild(h('header', { class: 'barra' },
      h('img', { src: 'logo.webp', alt: 'DR Company California', width: '124', height: '34' }),
      h('div', { class: 'quien' }, h('b', { text: yo.nombre }), 'Referidos')));
    var nav = h('nav', { class: 'tabs', role: 'tablist', 'aria-label': 'Secciones' });
    [['nueva', 'Nueva visita'], ['citas', 'Mis citas'], ['agregar', 'Me dio otro'], ['mis', 'Mis referidos']].forEach(function (t) {
      tabs[t[0]] = h('button', { class: 'tab', role: 'tab', type: 'button', text: t[1], onclick: function () {
        if (t[0] === 'nueva') { estado = { modo: 'nueva', visita: '', referidor: null }; verNueva(App.leerLocal('borrador')); }
        if (t[0] === 'agregar') verAgregar();
        if (t[0] === 'mis') verMis();
        if (t[0] === 'citas') verCitas();
      } });
      nav.appendChild(tabs[t[0]]);
    });
    app.appendChild(nav);
    cuerpo = h('main', { class: 'wrap' });
    app.appendChild(cuerpo);
    pie = h('div', { class: 'pie oculto' }, h('div', { class: 'in' }));
    app.appendChild(pie);
  }
  function marcarTab(k) { Object.keys(tabs).forEach(function (x) { tabs[x].setAttribute('aria-selected', x === k ? 'true' : 'false'); }); }

  // ------------------------------------------------------------ formulario
  var campos = {}, lista, contador = 0;

  function chipsGrupo(opciones, valor, unico, alCambiar) {
    var cont = h('div', { class: 'chips', role: 'group' });
    opciones.forEach(function (o) {
      var b = h('button', { type: 'button', class: 'chip', 'aria-pressed': valor === o ? 'true' : 'false', text: o, onclick: function () {
        var ya = b.getAttribute('aria-pressed') === 'true';
        Array.prototype.forEach.call(cont.children, function (x) { x.setAttribute('aria-pressed', 'false'); });
        if (!ya) b.setAttribute('aria-pressed', 'true');
        alCambiar(ya ? '' : o);
      } });
      cont.appendChild(b);
    });
    return cont;
  }

  function tarjetaReferido(datos) {
    contador++;
    var d = datos || {};
    var n = contador;
    var r = { hora: d.hora || '' };
    r.nombre = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'words', placeholder: 'Nombre (apellido opcional)', value: d.nombre || '', 'aria-label': 'Nombre del referido ' + n });
    r.tel = h('input', { type: 'tel', inputmode: 'tel', autocomplete: 'off', placeholder: 'Teléfono', value: d.tel || '', 'aria-label': 'Teléfono del referido ' + n });
    App.mascaraTel(r.tel);
    r.ciudad = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'words', placeholder: 'Ciudad', value: d.ciudad || '', 'aria-label': 'Ciudad del referido ' + n });
    r.relacion = h('input', { type: 'text', autocomplete: 'off', placeholder: 'Familia, amigo, conocido, trabajo', value: d.relacion || '', 'aria-label': 'Relación ' + n });
    var chipsRel = chipsGrupo(RELACIONES, d.relacion, true, function (v) { r.relacion.value = v; guardarBorrador(); });
    r.relacion.addEventListener('input', function () {
      Array.prototype.forEach.call(chipsRel.children, function (x) { x.setAttribute('aria-pressed', x.textContent === r.relacion.value ? 'true' : 'false'); });
    });
    var chipsHora = chipsGrupo(HORAS, d.hora, true, function (v) { r.hora = v; guardarBorrador(); });
    r.extra = h('input', { type: 'text', autocomplete: 'off', placeholder: 'Dato extra (ej: le encanta cocinar)', value: d.extra || '', 'aria-label': 'Dato extra ' + n });
    r.direccion = h('input', { type: 'text', autocomplete: 'off', placeholder: 'Dirección exacta, si la dan', value: d.direccion || '', 'aria-label': 'Dirección exacta ' + n });
    r.wa = h('input', { type: 'checkbox', checked: !!d.wa });
    var det = h('details', { class: 'extra', open: d.direccion ? true : null },
      h('summary', { text: '+ Dirección exacta (opcional)' }), r.direccion);
    r.el = h('section', { class: 'card ref', 'aria-label': 'Referido ' + n },
      h('div', { class: 'cab' }, h('h3', {}, h('span', { class: 'num', text: String(n) }), 'Referido')),
      r.nombre,
      h('div', { class: 'fila2', style: 'margin-top:8px' }, r.tel, App.ciudad(r.ciudad)),
      h('span', { class: 'rot', text: 'Relación' }), r.relacion, chipsRel,
      h('span', { class: 'rot', text: 'Mejor hora para llamar' }), chipsHora,
      h('span', { class: 'rot', text: 'Dato extra' }), r.extra,
      det,
      h('label', { class: 'check' }, r.wa, 'Le mandamos WhatsApp / SMS'));
    r.el.addEventListener('input', guardarBorradorPronto);
    r.el.addEventListener('change', guardarBorradorPronto);
    return r;
  }

  var refs = [];
  function agregarRecuadros(k, datos) {
    for (var i = 0; i < k; i++) {
      var r = tarjetaReferido(datos ? datos[i] : null);
      refs.push(r); lista.appendChild(r.el);
    }
    actualizarPie();
  }

  function leerReferidos() {
    return refs.map(function (r) {
      return { nombre: r.nombre.value.trim(), tel: r.tel.value.trim(), ciudad: r.ciudad.value.trim(), relacion: r.relacion.value.trim(),
        hora: r.hora, extra: r.extra.value.trim(), direccion: r.direccion.value.trim(), wa: r.wa.checked };
    });
  }
  function llenos() { return leerReferidos().filter(function (x) { return x.nombre || x.tel; }).length; }

  function guardarBorradorPronto() { clearTimeout(borradorT); borradorT = setTimeout(guardarBorrador, 400); actualizarPie(); }
  function guardarBorrador() {
    if (!campos.nombre) return;
    App.guardarLocal('borrador', { estado: estado, guardado: Date.now(),
      referidor: { nombre: campos.nombre.value, alias: campos.alias.value, tel: campos.tel.value, direccion: campos.dir.value },
      referidos: leerReferidos() });
  }

  function actualizarPie() {
    var n = llenos();
    var b = pie.querySelector('button');
    if (b) b.textContent = n ? 'Guardar ' + n + (n === 1 ? ' referido' : ' referidos') : 'Guardar';
  }

  function verNueva(borrador) {
    marcarTab(estado.modo === 'agregar' ? 'agregar' : 'nueva');
    App.limpiar(cuerpo); refs = []; contador = 0;
    var b = borrador || {};
    var rf = b.referidor || estado.referidor || {};
    var fijo = estado.modo === 'agregar';
    campos.nombre = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'words', placeholder: 'Nombre y apellido', value: rf.nombre || '', readonly: fijo || null, 'aria-label': 'Nombre y apellido de la persona visitada' });
    campos.tel = h('input', { type: 'tel', inputmode: 'tel', autocomplete: 'off', placeholder: 'Teléfono', value: rf.tel ? App.telBonito(rf.tel) : '', readonly: fijo || null, 'aria-label': 'Teléfono de la persona visitada' });
    App.mascaraTel(campos.tel);
    campos.alias = h('input', { type: 'text', autocomplete: 'off', autocapitalize: 'words', placeholder: 'Ej: Georgina, la Güera, Doña Mary (opcional)', value: rf.alias || '', 'aria-label': 'Cómo la conocen sus amigos' });
    if (fijo) campos.alias.setAttribute('readonly', '');
    campos.dir = h('input', { type: 'text', autocomplete: 'off', placeholder: 'Dirección donde vive', value: rf.direccion || '', readonly: fijo || null, 'aria-label': 'Dirección de la persona visitada' });
    [campos.nombre, campos.alias, campos.tel, campos.dir].forEach(function (x) { x.addEventListener('input', guardarBorradorPronto); });
    var ahora = new Date().toLocaleString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric', hour: 'numeric', minute: '2-digit' });
    cuerpo.appendChild(h('section', { class: 'card' },
      h('h2', { text: fijo ? 'Agregar más referidos de:' : '1. Persona visitada' }),
      h('span', { class: 'rot', style: 'margin-top:0', text: 'Nombre y apellido' }), campos.nombre,
      fijo ? null : h('span', { class: 'rot', text: '¿Cómo la conocen sus amigos? (apodo o nombre que usa)' }), fijo ? null : campos.alias,
      h('span', { class: 'rot', text: 'Teléfono' }), campos.tel,
      h('span', { class: 'rot', text: 'Dirección' }), campos.dir,
      h('p', { class: 'sub', style: 'margin:8px 0 0', text: 'Fecha y hora: ' + ahora + ' (se guarda sola)' })));
    cuerpo.appendChild(h('div', { id: 'msg', 'aria-live': 'polite' }));
    cuerpo.appendChild(h('h2', { style: 'margin:18px 4px 0;color:#00305E;font-size:19px', text: '2. Sus referidos' }));
    cuerpo.appendChild(h('p', { class: 'sub', style: 'margin:2px 4px 0', text: 'Solo nombre y teléfono son obligatorios. Al final, botón verde Guardar.' }));
    lista = h('div');
    cuerpo.appendChild(lista);
    var guardados = (b.referidos || []).filter(function (x) { return x.nombre || x.tel || x.ciudad || x.extra; });
    var cuantos = Math.max(fijo ? 3 : 10, Math.ceil(guardados.length / 5) * 5);
    agregarRecuadros(cuantos, guardados);
    cuerpo.appendChild(h('button', { type: 'button', class: 'btn suave mas', text: '+ Agregar 5 más', onclick: function () {
      agregarRecuadros(5); refs[refs.length - 5].nombre.focus();
    } }));
    if (guardados.length || rf.nombre) {
      cuerpo.appendChild(h('button', { type: 'button', class: 'btn sec', style: 'margin-top:10px', text: 'Borrar todo y empezar de nuevo', onclick: function () {
        if (!confirm('¿Borrar todo lo anotado en esta pantalla?')) return;
        App.borrarLocal('borrador'); estado = { modo: 'nueva', visita: '', referidor: null }; verNueva();
      } }));
    }
    App.limpiar(pie.firstChild).appendChild(h('button', { type: 'button', class: 'btn verde', onclick: function () { guardar(false); } }));
    pie.classList.remove('oculto');
    actualizarPie();
  }

  function mostrar(tipo, texto) {
    var m = document.getElementById('msg'); if (!m) return;
    App.limpiar(m).appendChild(h('div', { class: 'aviso ' + tipo, role: tipo === 'mal' ? 'alert' : 'status', text: texto }));
    m.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function guardar(confirmar) {
    var nombre = campos.nombre.value.trim(), tel = App.tel10(campos.tel.value);
    if (!nombre) { campos.nombre.setAttribute('aria-invalid', 'true'); campos.nombre.focus(); mostrar('mal', 'Falta el nombre de la persona visitada.'); return; }
    if (tel.length !== 10) { campos.tel.setAttribute('aria-invalid', 'true'); campos.tel.focus(); mostrar('mal', 'El teléfono de la persona visitada debe tener 10 números.'); return; }
    var malos = [];
    refs.forEach(function (r, i) {
      var nom = r.nombre.value.trim(), t = App.tel10(r.tel.value);
      if (!nom && !t) return;
      if (!nom) { r.nombre.setAttribute('aria-invalid', 'true'); malos.push('Referido ' + (i + 1) + ': falta el nombre.'); }
      if (t.length !== 10) { r.tel.setAttribute('aria-invalid', 'true'); malos.push('Referido ' + (i + 1) + ': el teléfono debe tener 10 números.'); }
    });
    if (malos.length) { mostrar('mal', malos.join('\n')); return; }
    if (!llenos()) { mostrar('mal', 'Anota por lo menos un referido con nombre y teléfono.'); return; }

    guardarBorrador();
    var btn = pie.querySelector('button'); btn.disabled = true; btn.textContent = 'Guardando…';
    App.api('guardar', { referidor: { nombre: nombre, alias: campos.alias.value.trim(), compra: (estado.referidor && estado.referidor.compra) || '', tel: tel, direccion: campos.dir.value.trim() },
      referidos: leerReferidos(), visita: estado.visita || '', confirmar: !!confirmar })
      .then(function (r) {
        btn.disabled = false; actualizarPie();
        if (r.codigo === 'pin' || r.codigo === 'bloqueado') { App.toast(r.error); pedirPin(); return; }
        if (r.repetidos) { avisarRepetidos(r.repetidos); return; }
        if (r.error) { mostrar('mal', r.error); return; }
        App.borrarLocal('borrador');
        verListo(r, { nombre: nombre, tel: tel, direccion: campos.dir.value.trim() });
      })
      .catch(function (x) {
        btn.disabled = false; actualizarPie();
        mostrar('mal', x.message + '\nTodo lo anotado quedó guardado en este celular; no se pierde.');
      });
  }

  function avisarRepetidos(lista) {
    var velo, cerrar = function () { document.body.removeChild(velo); };
    velo = h('div', { class: 'velo', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Números repetidos' },
      h('div', { class: 'modal' },
        h('h2', { text: lista.length === 1 ? 'Un número ya existe' : lista.length + ' números ya existen' }),
        lista.map(function (x) { return h('div', { class: 'aviso ojo' }, h('b', { text: 'Referido ' + x.n + ' (' + x.nombre + '): ' }), x.texto); }),
        h('button', { type: 'button', class: 'btn verde', text: 'Guardar igual', onclick: function () { cerrar(); guardar(true); } }),
        h('button', { type: 'button', class: 'btn sec', text: 'Revisar primero', onclick: cerrar })));
    document.body.appendChild(velo);
  }

  function verListo(r, referidor) {
    pie.classList.add('oculto');
    App.limpiar(cuerpo);
    cuerpo.appendChild(h('section', { class: 'card', style: 'text-align:center' },
      h('div', { style: 'font-size:48px', 'aria-hidden': 'true', text: '✅' }),
      h('h2', { text: r.guardados + (r.guardados === 1 ? ' referido guardado' : ' referidos guardados') }),
      h('p', { class: 'sub', text: 'De ' + r.referidor + '. Yenny ya los puede llamar.' }),
      h('button', { type: 'button', class: 'btn pri', text: '+ Me dio otro (agregar a ' + r.referidor.split(' ')[0] + ')', onclick: function () {
        estado = { modo: 'agregar', visita: r.visita, referidor: referidor }; verNueva();
      } }),
      h('button', { type: 'button', class: 'btn sec', text: 'Nueva visita', onclick: function () {
        estado = { modo: 'nueva', visita: '', referidor: null }; verNueva();
      } })));
    // Cita instantánea: si alguno de estos referidos aceptó cita en el momento
    if (r.ids && r.ids.length) {
      var c = h('section', { class: 'card' }, h('h3', { text: '¿Alguno te dio cita ahí mismo?' }),
        h('p', { class: 'sub', style: 'margin-top:4px', text: 'Toca su nombre y Yenny la ve de una vez.' }));
      r.ids.forEach(function (x) {
        c.appendChild(h('button', { type: 'button', class: 'item', onclick: function () { formCita({ id: x.id, nombre: x.nombre, referidor: r.referidor }); } },
          h('b', { text: '📅 ' + x.nombre }), h('span', { class: 'lin', text: 'Le saqué cita' })));
      });
      cuerpo.appendChild(c);
    }
  }

  // ------------------------------------------------------------ agregar a un referidor
  function verAgregar() {
    var b = App.leerLocal('borrador');
    if (b && b.referidos && b.referidos.some(function (x) { return x.nombre || x.tel; }) &&
        !confirm('Tienes referidos anotados sin guardar. Si sigues, se borran. ¿Seguir?')) return;
    if (b) App.borrarLocal('borrador');
    marcarTab('agregar'); pie.classList.add('oculto');
    App.limpiar(cuerpo);
    var inp = h('input', { type: 'tel', inputmode: 'numeric', maxlength: '4', placeholder: 'Últimos 4 números', 'aria-label': 'Últimos 4 números del teléfono del referidor', autocomplete: 'off' });
    var res = h('div', { 'aria-live': 'polite' });
    var buscar = function (e) {
      if (e) e.preventDefault();
      var v = inp.value.replace(/\D/g, '');
      if (v.length !== 4) { App.limpiar(res).appendChild(h('div', { class: 'aviso mal', text: 'Escribe los últimos 4 números del teléfono.' })); return; }
      App.limpiar(res).appendChild(h('p', { class: 'sub', text: 'Buscando…' }));
      App.api('buscarReferidor', { ult4: v }).then(function (r) {
        App.limpiar(res);
        if (r.codigo === 'pin' || r.codigo === 'bloqueado') { pedirPin(); return; }
        if (r.error) { res.appendChild(h('div', { class: 'aviso mal', text: r.error })); return; }
        if (!r.referidores.length) { res.appendChild(h('div', { class: 'vacio', text: 'No encontré a nadie con esos números en tus referidos.' })); return; }
        r.referidores.forEach(function (x) {
          res.appendChild(h('button', { type: 'button', class: 'item', onclick: function () {
            estado = { modo: 'agregar', visita: x.visita, referidor: { nombre: x.referidor, tel: x.tel, direccion: x.direccion, alias: x.apodo || '', compra: x.compra || '' } };
            verNueva();
          } }, h('b', { text: x.referidor }),
            h('span', { class: 'lin', text: x.telBonito + (x.direccion ? ' · ' + x.direccion : '') }),
            h('span', { class: 'lin', text: x.cantidad + (x.cantidad === 1 ? ' referido' : ' referidos') + ' · ' + x.fecha })));
        });
      }).catch(function (x) { App.limpiar(res).appendChild(h('div', { class: 'aviso mal', text: x.message })); });
    };
    cuerpo.appendChild(h('section', { class: 'card' },
      h('h2', { text: '¿Se le olvidó alguien?' }),
      h('p', { class: 'sub', style: 'margin-top:0', text: 'Busca a la persona que te dio los referidos por los últimos 4 números de su teléfono.' }),
      h('form', { onsubmit: buscar }, inp, h('button', { type: 'submit', class: 'btn pri', style: 'margin-top:10px', text: 'Buscar' }))));
    cuerpo.appendChild(res);
    setTimeout(function () { inp.focus(); }, 50);
  }

  // ------------------------------------------------------------ mis referidos
  function verMis() {
    marcarTab('mis'); pie.classList.add('oculto');
    App.limpiar(cuerpo);
    var filtro = h('input', { type: 'search', placeholder: 'Buscar por nombre o teléfono', 'aria-label': 'Buscar en mis referidos', autocomplete: 'off' });
    var res = h('div', {}, h('p', { class: 'sub', text: 'Cargando…' }));
    cuerpo.appendChild(h('div', { class: 'card' }, filtro));
    cuerpo.appendChild(res);
    App.api('misReferidos').then(function (r) {
      if (r.codigo === 'pin' || r.codigo === 'bloqueado') { pedirPin(); return; }
      if (r.error) { App.limpiar(res).appendChild(h('div', { class: 'aviso mal', text: r.error })); return; }
      var abiertos = {};
      var limpiaNom = function (n) { return String(n || '').replace(/\s*"[^"]*"/, '').trim(); };
      var itemReferido = function (x) {
        var cls = x.resultado === 'venta' ? 'verde' : /^Cita/.test(x.estado) ? 'verde' : /^Cerrado/.test(x.estado) ? 'rojo' : /^Nuevo/.test(x.estado) ? 'mango' : '';
        var puedeCita = ['agendo', 'venta', 'no_interesa', 'numero_malo', 'no_llamar'].indexOf(x.resultado) < 0;
        return h('div', { class: 'item' }, h('b', { text: (x.resultado === 'venta' ? '💰 ' : '') + x.referido }),
          puedeCita ? h('button', { type: 'button', class: 'chip', style: 'float:right;margin-top:-4px', text: '📅 Cita', 'aria-label': 'Le saqué cita a ' + x.referido,
            onclick: function (e) { e.stopPropagation(); formCita({ id: x.id, nombre: x.referido, referidor: x.referidor, direccion: x.direccion, ciudad: x.ciudad }); } }) : null,
          h('span', { class: 'lin', text: x.tel + (x.ciudad ? ' · ' + x.ciudad : '') + (x.relacion ? ' · ' + x.relacion : '') }),
          h('span', { class: 'etq ' + cls, text: x.resultado === 'venta' ? 'Compró' : x.estado }));
      };
      var pintar = function () {
        var q = filtro.value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''), qd = q.replace(/\D/g, '');
        App.limpiar(res);
        var l = r.lista.filter(function (x) {
          if (!q) return true;
          var t = (x.referido + ' ' + x.referidor).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
          return t.indexOf(q) >= 0 || (qd.length >= 3 && (App.tel10(x.tel).indexOf(qd) >= 0 || App.tel10(x.telReferidor || '').indexOf(qd) >= 0));
        });
        if (!l.length) { res.appendChild(h('div', { class: 'vacio', text: r.lista.length ? 'Nada con esa búsqueda.' : 'Todavía no tienes referidos anotados.' })); return; }
        // Agrupa por la persona que refirió (lo más reciente arriba: la lista ya viene así)
        var grupos = [], porClave = {};
        l.forEach(function (x) {
          var nom = limpiaNom(x.referidor), k = (App.tel10(x.telReferidor || '') || nom.toLowerCase());
          var g = porClave[k];
          if (!g) { g = porClave[k] = { k: k, nombre: nom, apodo: x.apodoReferidor || (/"([^"]+)"/.exec(x.referidor || '') || [])[1] || '', fecha: x.fecha, refs: [] }; grupos.push(g); }
          g.refs.push(x);
        });
        res.appendChild(h('p', { class: 'sub', text: grupos.length + (grupos.length === 1 ? ' persona refirió · ' : ' personas refirieron · ') + l.length + ' referidos' }));
        grupos.forEach(function (g) {
          var citas = g.refs.filter(function (x) { return x.resultado === 'agendo' || /^Cita/.test(x.estado); }).length;
          var ventas = g.refs.filter(function (x) { return x.resultado === 'venta'; }).length;
          var abierto = !!q || abiertos[g.k];
          var lista = h('div', { hidden: !abierto, style: 'margin-top:8px' }, g.refs.map(itemReferido));
          var card = h('section', { class: 'card', style: 'cursor:pointer', role: 'button', 'aria-expanded': abierto ? 'true' : 'false', onclick: function () {
              abiertos[g.k] = !abiertos[g.k]; lista.hidden = !abiertos[g.k]; card.setAttribute('aria-expanded', abiertos[g.k] ? 'true' : 'false');
              flecha.textContent = abiertos[g.k] ? '▲' : '▼';
            } });
          var flecha = h('span', { style: 'float:right;color:#004D99', text: abierto ? '▲' : '▼' });
          card.appendChild(flecha);
          card.appendChild(h('h3', { style: 'font-size:20px;margin:0', text: g.nombre + (g.apodo ? ' "' + g.apodo + '"' : '') }));
          card.appendChild(h('div', { class: 'sub', text: g.refs.length + (g.refs.length === 1 ? ' referido' : ' referidos') + ' · ' + citas + (citas === 1 ? ' cita' : ' citas') +
            ' · ' + ventas + (ventas === 1 ? ' venta' : ' ventas') + ' · desde ' + g.fecha }));
          if (ventas) card.appendChild(h('span', { class: 'etq verde', text: '🎁 Se ganó su regalo (' + ventas + (ventas === 1 ? ' referida compró)' : ' referidas compraron)') }));
          card.appendChild(lista);
          res.appendChild(card);
        });
      };
      filtro.addEventListener('input', pintar);
      pintar();
    }).catch(function (x) { App.limpiar(res).appendChild(h('div', { class: 'aviso mal', text: x.message })); });
  }

  // ------------------------------------------------------------ mis citas (v2)
  var BOTONES_VISITA = [['venta', '💰 Venta', 'verde'], ['visita_referidos', '🤝 Solo referidos', ''], ['visita_sin', '➖ Sin venta ni referidos', ''],
    ['no_home', '🏠 No home', 'rojo'], ['reset', '🔄 Reset (se movió)', '']];

  function verCitas() {
    marcarTab('citas'); pie.classList.add('oculto');
    App.limpiar(cuerpo);
    cuerpo.appendChild(h('button', { type: 'button', class: 'btn pri', style: 'margin-top:8px', text: '+ Cita que saqué yo', onclick: function () { formCita({}); } }));
    var res = h('div', {}, h('p', { class: 'sub', text: 'Cargando…' }));
    cuerpo.appendChild(res);
    App.api('misCitas').then(function (r) {
      App.limpiar(res);
      if (r.codigo === 'pin' || r.codigo === 'bloqueado') { pedirPin(); return; }
      if (r.error) { res.appendChild(h('div', { class: 'aviso mal', text: r.error })); return; }
      // Una cita de otro día que ya marcaste hoy va a "Ya marcadas", no a "Sin marcar".
      r.citas.forEach(function (c) { if (c.marcado && c.cuando === 'pendiente') c.cuando = 'marcada'; });
      var grupos = [['hoy', 'Hoy'], ['pendiente', 'Sin marcar (días pasados)'], ['proxima', 'Próximas'], ['marcada', 'Ya marcadas hoy']];
      var algo = false;
      grupos.forEach(function (g) {
        var l = r.citas.filter(function (c) { return c.cuando === g[0]; });
        if (!l.length) return;
        algo = true;
        res.appendChild(h('h2', { style: 'margin:18px 4px 4px;color:#00305E;font-size:19px', text: g[1] + ' (' + l.length + ')' }));
        l.forEach(function (c) { res.appendChild(tarjetaCita(c)); });
      });
      if (!algo) res.appendChild(h('div', { class: 'vacio', text: 'No tienes citas en estos días.' }));
    }).catch(function (x) { App.limpiar(res).appendChild(h('div', { class: 'aviso mal', text: x.message })); });
  }

  function tarjetaCita(c) {
    var dir = [c.direccion, c.ciudad].filter(Boolean).join(', ') + (c.apto ? ' #' + c.apto : '');
    var card = h('section', { class: 'card' },
      h('div', { class: 'sub', style: 'font-weight:700;color:#004D99', text: (c.cuando === 'hoy' ? 'Hoy' : c.fecha) + ' · ' + horaBonita(c.hora) +
        (c.tipo === 'servicio' ? ' · 🔧 ' + c.servicio : '') }),
      h('h3', { style: 'font-size:21px;margin:2px 0', text: c.nombre }),
      h('div', { class: 'sub', text: dir || 'Sin dirección' }),
      h('div', { class: 'sub', text: c.origen === 'App1000' ? 'Cita de App1000 (la agendó Yenny)' : 'De ' + c.referidor + (c.origen === 'Cita instantánea' ? ' · la sacaste tú' : '') }),
      c.origen === 'App1000' ? h('span', { class: 'etq morado', text: 'App1000' }) : null,
      c.extra ? h('div', { class: 'aviso ojo', text: '⚠️ ' + c.extra }) : null,
      h('a', { class: 'btn sec', href: 'tel:' + c.telE164, style: 'margin-top:8px', text: '📞 ' + c.tel }));
    if (c.tipo === 'servicio') {
      card.appendChild(h('button', { type: 'button', class: 'btn verde', style: 'margin-top:8px', text: '✔️ Servicio hecho', onclick: function () {
        if (!confirm('¿Ya hiciste el servicio a ' + c.nombre + '?')) return;
        App.api('servicio', { id: c.id, paso: 'hecho' }).then(function (r) { if (r.error) { App.toast(r.error); return; } App.toast('Servicio hecho'); verCitas(); })
          .catch(function (x) { App.toast(x.message); });
      } }));
      return card;
    }
    if (c.marcado) {
      card.appendChild(h('span', { class: 'etq ' + (c.marcado === 'Venta' ? 'verde' : ''), text: 'Marcado: ' + c.marcado }));
      if (c.marcado === 'Venta' && c.origen !== 'App1000') card.appendChild(h('button', { type: 'button', class: 'btn suave', style: 'margin-top:8px', text: '🔧 Necesita servicio', onclick: function () { formServicio(c); } }));
      // Siguiente fase (pendiente): aquí irán "Sorteo + permiso" (lo llena el cliente en su propio formulario) y "Pedir reseña de Google".
      if (c.marcado === 'Venta' || c.marcado === 'Solo referidos') card.appendChild(h('button', { type: 'button', class: 'btn suave', style: 'margin-top:8px', text: 'Anotar sus referidos', onclick: function () {
        estado = { modo: 'nueva', visita: '', referidor: { nombre: c.nombre, tel: App.tel10(c.tel), direccion: [c.direccion, c.ciudad].filter(Boolean).join(', ') } }; verNueva();
      } }));
      return card;
    }
    var botones = c.cuando === 'proxima' ? BOTONES_VISITA.filter(function (b) { return b[0] === 'reset'; }) : BOTONES_VISITA;
    var ops = h('div', { class: 'ops', style: 'margin-top:10px' });
    botones.forEach(function (b) {
      ops.appendChild(h('button', { type: 'button', class: 'op ' + b[2], text: b[1], onclick: function () { marcarVisita(c, b); } }));
    });
    card.appendChild(h('span', { class: 'rot', text: '¿Qué pasó en la visita?' }));
    card.appendChild(ops);
    return card;
  }

  function horaBonita(hhmm) {
    var m = String(hhmm || '').match(/^(\d{1,2}):(\d{2})/); if (!m) return hhmm || '';
    var hh = Number(m[1]); return (hh % 12 || 12) + ':' + m[2] + (hh < 12 ? ' AM' : ' PM');
  }

  var PRODUCTOS = ['Sartenes', 'Ollas', 'Juego completo', 'Filtro de agua', 'Prefiltro', 'Extractor', 'Licuadora', 'Cuchillos', 'Olla de presión', 'Otro'];

  function marcarVisita(c, b) {
    if (b[0] === 'venta') { formVenta(c); return; }
    if (b[0] === 'reset' || b[0] === 'no_home') {
      if (!confirm(b[0] === 'reset' ? '¿La cita de ' + c.nombre + ' se movió? Vuelve a Yenny para reagendar.' : '¿No estaba ' + c.nombre + '? Vuelve a Yenny para reagendar.')) return;
    }
    enviarVisita(c, { id: c.id, resultado: b[0] });
  }

  /** Un solo envío: bloquea los botones mientras el servidor responde (antes había que tocar 2 veces). */
  var enviando = false;
  function enviarVisita(c, datos, alTerminar) {
    if (enviando) return;
    enviando = true;
    App.toast('Guardando…');
    App.api('visita', datos).then(function (r) {
      enviando = false;
      if (alTerminar) alTerminar();
      if (r.codigo === 'pin' || r.codigo === 'bloqueado') { pedirPin(); return; }
      if (r.error) { App.toast(r.error); return; }
      if (datos.resultado === 'venta' || datos.resultado === 'visita_referidos') {
        App.toast(datos.resultado === 'venta' ? '¡Felicidades! Ahora anota sus referidos' : 'Ahora anota sus referidos');
        var p = r.persona || { nombre: c.nombre, tel: App.tel10(c.tel), direccion: [c.direccion, c.ciudad].filter(Boolean).join(', ') };
        if (datos.compra) p.compra = datos.compra;
        estado = { modo: 'nueva', visita: '', referidor: p }; verNueva();
      } else { App.toast(r.estado || 'Listo'); verCitas(); }
    }).catch(function (x) { enviando = false; if (alTerminar) alTerminar(); App.toast(x.message); });
  }

  /** Venta: qué compró y cuánto. Yenny ve las dos cosas (cobra comisión por la venta). */
  function formVenta(c) {
    modal('💰 Venta a ' + c.nombre, function (cerrar) {
      var elegidos = [];
      var chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Qué compró' });
      PRODUCTOS.forEach(function (p) {
        var bt = h('button', { type: 'button', class: 'chip', 'aria-pressed': 'false', text: p, onclick: function () {
          var on = bt.getAttribute('aria-pressed') !== 'true';
          bt.setAttribute('aria-pressed', on ? 'true' : 'false');
          if (on) elegidos.push(p); else elegidos = elegidos.filter(function (x) { return x !== p; });
        } });
        chips.appendChild(bt);
      });
      var detalle = h('input', { type: 'text', placeholder: 'Detalle (opcional): ej. sartén de 10", filtro con prefiltro', 'aria-label': 'Detalle de la compra', autocomplete: 'off' });
      var monto = h('input', { type: 'text', inputmode: 'decimal', placeholder: 'Total de la venta $ (Yenny lo ve: es su comisión)', 'aria-label': 'Total de la venta', autocomplete: 'off' });
      var btn = h('button', { type: 'button', class: 'btn verde', style: 'margin-top:12px', text: '💰 Guardar venta', onclick: function () {
        if (!elegidos.length && !detalle.value.trim()) { App.toast('Toca qué compró'); return; }
        btn.disabled = true; btn.textContent = 'Guardando…';
        var compra = elegidos.join(', ') + (detalle.value.trim() ? (elegidos.length ? ' · ' : '') + detalle.value.trim() : '');
        enviarVisita(c, { id: c.id, resultado: 'venta', compra: compra, monto: monto.value.replace(/[^\d.]/g, '') }, function () { cerrar(); });
      } });
      return h('div', {},
        h('span', { class: 'rot', style: 'margin-top:0', text: '¿Qué compró? (toca uno o varios)' }), chips,
        h('div', { style: 'margin-top:8px' }, detalle),
        h('div', { style: 'margin-top:8px' }, monto),
        btn);
    });
  }

  function modal(titulo, contenido) {
    var velo = h('div', { class: 'velo', role: 'dialog', 'aria-modal': 'true', 'aria-label': titulo });
    var cerrar = function () { if (velo.parentNode) document.body.removeChild(velo); };
    velo.appendChild(h('div', { class: 'modal' }, h('h2', { text: titulo }), contenido(cerrar),
      h('button', { type: 'button', class: 'btn sec', style: 'margin-top:10px', text: 'Cancelar', onclick: cerrar })));
    document.body.appendChild(velo);
    return cerrar;
  }

  function hoyISO() { try { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' }); } catch (e) { return ''; } }

  /** "+ Cita que saqué yo". d = {id, nombre, referidor, direccion, ciudad} si viene de un referido. */
  function formCita(d) {
    modal(d.id ? 'Cita para ' + d.nombre : 'Cita que saqué yo', function (cerrar) {
      var f = {};
      f.nombre = h('input', { type: 'text', placeholder: 'Nombre y apellido', 'aria-label': 'Nombre', autocomplete: 'off', autocapitalize: 'words' });
      f.tel = h('input', { type: 'tel', inputmode: 'tel', placeholder: 'Teléfono', 'aria-label': 'Teléfono', autocomplete: 'off' }); App.mascaraTel(f.tel);
      f.dir = h('input', { type: 'text', placeholder: 'Dirección', 'aria-label': 'Dirección', value: d.direccion || '', autocomplete: 'off' });
      f.ciudad = h('input', { type: 'text', placeholder: 'Ciudad', 'aria-label': 'Ciudad', value: d.ciudad || '', autocomplete: 'off', autocapitalize: 'words' });
      f.apto = h('input', { type: 'text', placeholder: 'Apto (opcional)', 'aria-label': 'Apartamento', autocomplete: 'off' });
      f.fecha = h('input', { type: 'date', 'aria-label': 'Fecha', value: hoyISO(), min: hoyISO() });
      f.hora = h('input', { type: 'time', 'aria-label': 'Hora' });
      f.ref = h('input', { type: 'text', placeholder: '¿Quién te lo refirió? (opcional)', 'aria-label': 'Referido de', value: d.referidor || '', autocomplete: 'off' });
      f.nota = h('input', { type: 'text', placeholder: 'Nota (opcional)', 'aria-label': 'Nota', autocomplete: 'off' });
      var err = h('div', { 'aria-live': 'polite' });
      var btn = h('button', { type: 'button', class: 'btn verde', style: 'margin-top:12px', text: 'Guardar cita' });
      var enviar = function (confirmar) {
        var datos = { id: d.id || '', nombre: f.nombre.value.trim(), tel: f.tel.value, direccion: f.dir.value.trim(), ciudad: f.ciudad.value.trim(),
          apto: f.apto.value.trim(), fecha: f.fecha.value, hora: f.hora.value, referidor: f.ref.value.trim(), nota: f.nota.value.trim(), confirmar: !!confirmar };
        var mal = '';
        if (!d.id && !datos.nombre) mal = 'Falta el nombre.';
        else if (!d.id && App.tel10(datos.tel).length !== 10) mal = 'El teléfono debe tener 10 números.';
        else if (!datos.direccion) mal = 'Falta la dirección.';
        else if (!datos.fecha || !datos.hora) mal = 'Faltan la fecha y la hora.';
        if (mal) { App.limpiar(err).appendChild(h('div', { class: 'aviso mal', text: mal })); return; }
        btn.disabled = true; btn.textContent = 'Guardando…';
        App.api('citaInstantanea', datos).then(function (r) {
          btn.disabled = false; btn.textContent = 'Guardar cita';
          if (r.codigo === 'pin' || r.codigo === 'bloqueado') { cerrar(); pedirPin(); return; }
          if (r.repetidos) {
            if (confirm(r.repetidos[0].texto + ' ¿Guardar igual?')) enviar(true);
            return;
          }
          if (r.error) { App.limpiar(err).appendChild(h('div', { class: 'aviso mal', text: r.error })); return; }
          cerrar();
          App.toast(r.citaCal === 'error' ? 'Cita guardada, pero NO entró al calendario. Avísale a David.' : 'Cita guardada: Yenny ya la ve');
          if (document.querySelector('[aria-selected="true"]') && tabs.citas.getAttribute('aria-selected') === 'true') verCitas();
        }).catch(function (x) { btn.disabled = false; btn.textContent = 'Guardar cita'; App.limpiar(err).appendChild(h('div', { class: 'aviso mal', text: x.message })); });
      };
      btn.addEventListener('click', function () { enviar(false); });
      return h('div', {},
        d.id ? null : h('div', {}, h('span', { class: 'rot', text: 'Nombre' }), f.nombre, h('span', { class: 'rot', text: 'Teléfono' }), f.tel),
        h('span', { class: 'rot', text: 'Dirección' }), f.dir,
        h('div', { class: 'fila2', style: 'margin-top:8px' }, App.ciudad(f.ciudad), f.apto),
        h('span', { class: 'rot', text: 'Fecha y hora (California)' }), h('div', { class: 'fila2' }, f.fecha, f.hora),
        d.id ? null : h('div', {}, h('span', { class: 'rot', text: 'Referido de' }), f.ref),
        h('span', { class: 'rot', text: 'Nota' }), f.nota, err, btn);
    });
  }

  function formServicio(c) {
    modal('Servicio para ' + c.nombre, function (cerrar) {
      var tipo = '';
      var chips = h('div', { class: 'chips' });
      ['Instalar filtro', 'Curar ollas', 'Otro'].forEach(function (t) {
        chips.appendChild(h('button', { type: 'button', class: 'chip', 'aria-pressed': 'false', text: t, onclick: function (e) {
          Array.prototype.forEach.call(chips.children, function (x) { x.setAttribute('aria-pressed', 'false'); });
          e.currentTarget.setAttribute('aria-pressed', 'true'); tipo = t;
        } }));
      });
      var det = h('input', { type: 'text', placeholder: 'Detalle (opcional)', 'aria-label': 'Detalle del servicio', autocomplete: 'off' });
      var fecha = h('input', { type: 'date', 'aria-label': 'Para cuándo (opcional)', min: hoyISO() });
      var err = h('div', { 'aria-live': 'polite' });
      var btn = h('button', { type: 'button', class: 'btn verde', style: 'margin-top:12px', text: 'Avisar a Yenny', onclick: function () {
        if (!tipo) { App.limpiar(err).appendChild(h('div', { class: 'aviso mal', text: 'Elige qué servicio necesita.' })); return; }
        btn.disabled = true;
        App.api('servicio', { id: c.id, paso: 'pedir', tipo: tipo, detalle: det.value.trim(), fecha: fecha.value }).then(function (r) {
          btn.disabled = false;
          if (r.error) { App.limpiar(err).appendChild(h('div', { class: 'aviso mal', text: r.error })); return; }
          cerrar(); App.toast('Listo: Yenny lo ve en Post venta');
        }).catch(function (x) { btn.disabled = false; App.limpiar(err).appendChild(h('div', { class: 'aviso mal', text: x.message })); });
      } });
      return h('div', {}, h('span', { class: 'rot', text: '¿Qué necesita?' }), chips, h('span', { class: 'rot', text: 'Detalle' }), det,
        h('span', { class: 'rot', text: 'Para cuándo (opcional)' }), fecha, err, btn);
    });
  }
})();
