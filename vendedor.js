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
    [['nueva', 'Nueva visita'], ['agregar', 'Agregar a un referidor'], ['mis', 'Mis referidos']].forEach(function (t) {
      tabs[t[0]] = h('button', { class: 'tab', role: 'tab', type: 'button', text: t[1], onclick: function () {
        if (t[0] === 'nueva') { estado = { modo: 'nueva', visita: '', referidor: null }; verNueva(App.leerLocal('borrador')); }
        if (t[0] === 'agregar') verAgregar();
        if (t[0] === 'mis') verMis();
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
      h('div', { class: 'fila2', style: 'margin-top:8px' }, r.tel, r.ciudad),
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
      referidor: { nombre: campos.nombre.value, tel: campos.tel.value, direccion: campos.dir.value },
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
    campos.dir = h('input', { type: 'text', autocomplete: 'off', placeholder: 'Dirección donde vive', value: rf.direccion || '', readonly: fijo || null, 'aria-label': 'Dirección de la persona visitada' });
    [campos.nombre, campos.tel, campos.dir].forEach(function (x) { x.addEventListener('input', guardarBorradorPronto); });
    var ahora = new Date().toLocaleString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric', hour: 'numeric', minute: '2-digit' });
    cuerpo.appendChild(h('section', { class: 'card' },
      h('h2', { text: fijo ? 'Agregar más referidos de:' : '1. Persona visitada' }),
      h('span', { class: 'rot', style: 'margin-top:0', text: 'Nombre y apellido' }), campos.nombre,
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
    App.api('guardar', { referidor: { nombre: nombre, tel: tel, direccion: campos.dir.value.trim() },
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
            estado = { modo: 'agregar', visita: x.visita, referidor: { nombre: x.referidor, tel: x.tel, direccion: x.direccion } };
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
      var pintar = function () {
        var q = filtro.value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''), qd = q.replace(/\D/g, '');
        App.limpiar(res);
        var l = r.lista.filter(function (x) {
          if (!q) return true;
          var t = (x.referido + ' ' + x.referidor).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
          return t.indexOf(q) >= 0 || (qd.length >= 3 && App.tel10(x.tel).indexOf(qd) >= 0);
        });
        res.appendChild(h('p', { class: 'sub', text: l.length + ' de ' + r.lista.length + ' referidos' }));
        if (!l.length) { res.appendChild(h('div', { class: 'vacio', text: r.lista.length ? 'Nada con esa búsqueda.' : 'Todavía no tienes referidos anotados.' })); return; }
        l.slice(0, 150).forEach(function (x) {
          var cls = /^Cita/.test(x.estado) ? 'verde' : /^Cerrado/.test(x.estado) ? 'rojo' : /^Nuevo/.test(x.estado) ? 'mango' : '';
          res.appendChild(h('div', { class: 'item' }, h('b', { text: x.referido }),
            h('span', { class: 'lin', text: x.tel + (x.ciudad ? ' · ' + x.ciudad : '') }),
            h('span', { class: 'lin', text: 'De ' + x.referidor + (x.relacion ? ' (' + x.relacion + ')' : '') + ' · ' + x.fecha }),
            h('span', { class: 'etq ' + cls, text: x.estado })));
        });
      };
      filtro.addEventListener('input', pintar);
      pintar();
    }).catch(function (x) { App.limpiar(res).appendChild(h('div', { class: 'aviso mal', text: x.message })); });
  }
})();
