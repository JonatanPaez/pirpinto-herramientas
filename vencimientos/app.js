/* Vencimientos de pirpinto: qué se vence y cuándo. */
(function () {
  'use strict';
  const { $, $$, esc, numero, num, leer, guardar, uid, hoyISO, fecha, fechaDeISO, diasEntre, sumarDias, ICONOS } = P;

  P.iniciar({
    id: 'vencimientos', nombre: 'Vencimientos', version: '1.0.0',
    bajada: 'qué se vence y cuándo',
    descripcion: 'Anotá las fechas de vencimiento de tu mercadería y mirá de un vistazo qué se vence esta semana, este mes y qué ya venció.',
    pestanas: [
      { id: 'proximos', nombre: 'Próximos' },
      { id: 'cargar', nombre: 'Cargar' },
      { id: 'historial', nombre: 'Historial' },
      { id: 'ajustes', nombre: 'Ajustes' },
    ],
  });

  const MOTIVOS = { vendido: 'Vendido', retirado: 'Retirado', descartado: 'Descartado', devuelto: 'Devuelto al proveedor' };
  const GRUPOS = [
    { id: 'vencidos', nombre: 'Vencidos' },
    { id: 'semana', nombre: 'Esta semana' },
    { id: 'mes', nombre: 'Este mes' },
    { id: 'despues', nombre: 'Más adelante' },
  ];
  const TITULO = document.title;

  let productos = leer('productos', []);
  let historial = leer('historial', []);
  const ajustes = Object.assign({ semana: 7, mes: 30, negocio: '' }, leer('ajustes', {}));
  let ultimosIds = leer('ultimos', []);

  function guardarTodo() {
    guardar('productos', productos); guardar('historial', historial); guardar('ajustes', ajustes); guardar('ultimos', ultimosIds);
  }

  // ---------- Fechas ----------
  /** Suma meses a una fecha ISO; si el día no existe (31 de abril) usa el último del mes. */
  function sumarMeses(iso, n) {
    const d = fechaDeISO(iso);
    const dia = d.getDate();
    d.setDate(1); d.setMonth(d.getMonth() + n);
    const ultimo = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(dia, ultimo));
    return hoyISO(d);
  }
  function esISO(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')) && !isNaN(fechaDeISO(s)); }
  /** Lee "dd/mm/aaaa", "d/m/aa", "dd-mm-aaaa" o "aaaa-mm-dd". Devuelve ISO o ''. */
  function leerFecha(txt) {
    const s = String(txt || '').trim();
    let a, m, d, r;
    if ((r = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) { a = +r[1]; m = +r[2]; d = +r[3]; }
    else if ((r = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/))) { d = +r[1]; m = +r[2]; a = +r[3]; if (a < 100) a += 2000; }
    else return '';
    const f = new Date(a, m - 1, d);
    if (f.getFullYear() !== a || f.getMonth() !== m - 1 || f.getDate() !== d) return '';
    return hoyISO(f);
  }
  function dias(p, hoy) { return diasEntre(hoy || hoyISO(), p.vence); }
  function grupoDe(d) {
    if (d < 0) return 'vencidos';
    if (d <= ajustes.semana) return 'semana';
    if (d <= ajustes.mes) return 'mes';
    return 'despues';
  }
  /** Texto y color de la etiqueta según los días que faltan. */
  function etiqueta(d) {
    let txt;
    if (d < -1) txt = `venció hace ${d * -1} días`;
    else if (d === -1) txt = 'venció ayer';
    else if (d === 0) txt = 'vence hoy';
    else if (d === 1) txt = 'vence mañana';
    else txt = `vence en ${d} días`;
    const clase = d <= 0 ? 'mal' : d <= ajustes.semana ? 'aviso' : d <= ajustes.mes ? '' : 'ok';
    return { txt, clase };
  }
  function ordenar(lista) {
    return lista.slice().sort((a, b) => a.vence < b.vence ? -1 : a.vence > b.vence ? 1 : a.producto.localeCompare(b.producto, 'es'));
  }
  /** Agrupa los productos: { vencidos:[], semana:[], mes:[], despues:[] } ordenados por fecha. */
  function agrupar(lista, hoy) {
    const g = { vencidos: [], semana: [], mes: [], despues: [] };
    ordenar(lista || productos).forEach(p => g[grupoDe(dias(p, hoy))].push(p));
    return g;
  }
  function cantidadTxt(c) { return numero(c, 2); }

  // ---------- Productos ----------
  function limpiar(p) {
    return {
      producto: String(p.producto || '').trim(),
      vence: p.vence,
      cantidad: Number(p.cantidad) > 0 ? Number(p.cantidad) : 1,
      lugar: String(p.lugar || '').trim(),
      lote: String(p.lote || '').trim(),
    };
  }
  function agregar(p) {
    const n = Object.assign({ id: uid(), creado: Date.now() }, limpiar(p));
    productos.push(n);
    ultimosIds = [n.id].concat(ultimosIds.filter(x => x !== n.id)).slice(0, 5);
    guardarTodo();
    return n;
  }
  function editar(id, datos) {
    const p = productos.find(x => x.id === id); if (!p) return null;
    Object.assign(p, limpiar(datos)); guardarTodo(); return p;
  }
  function borrarProducto(id) { productos = productos.filter(x => x.id !== id); guardarTodo(); }
  /** Pasa un producto (o parte) al historial. Si sale menos de lo que hay, el resto queda en la lista. */
  function sacar(id, motivo, cantidad, cuando) {
    const p = productos.find(x => x.id === id); if (!p) return null;
    let c = Number(cantidad);
    if (!(c > 0) || c >= p.cantidad) c = p.cantidad;
    const h = { id: uid(), producto: p.producto, vence: p.vence, cantidad: c, lugar: p.lugar, lote: p.lote, sacado: cuando || hoyISO(), motivo: MOTIVOS[motivo] ? motivo : 'retirado' };
    historial.unshift(h);
    if (c < p.cantidad) p.cantidad = Math.round((p.cantidad - c) * 1000) / 1000;
    else productos = productos.filter(x => x.id !== id);
    guardarTodo();
    return h;
  }
  function devolver(hid) {
    const h = historial.find(x => x.id === hid); if (!h) return;
    historial = historial.filter(x => x.id !== hid);
    productos.push({ id: uid(), creado: Date.now(), producto: h.producto, vence: h.vence, cantidad: h.cantidad, lugar: h.lugar, lote: h.lote });
    guardarTodo();
  }
  function borrarHistorial(hid) { historial = historial.filter(x => x.id !== hid); guardarTodo(); }
  /** Unidades descartadas que ya estaban vencidas al sacarlas, en los últimos 30 días. */
  function descartadasVencidas(hoy) {
    hoy = hoy || hoyISO();
    const desde = sumarDias(hoy, -30);
    return historial.filter(h => h.motivo === 'descartado' && h.sacado > desde && h.sacado <= hoy && h.vence < h.sacado)
      .reduce((s, h) => s + (Number(h.cantidad) || 0), 0);
  }

  // ---------- CSV ----------
  function csvProductos() {
    return P.aCSV([['producto', 'vencimiento', 'cantidad', 'lugar', 'lote']].concat(
      ordenar(productos).map(p => [p.producto, fecha(p.vence), cantidadTxt(p.cantidad).replace(/\./g, ''), p.lugar, p.lote])));
  }
  function csvHistorial() {
    return P.aCSV([['producto', 'vencimiento', 'cantidad', 'lugar', 'lote', 'sacado', 'motivo']].concat(
      historial.map(h => [h.producto, fecha(h.vence), cantidadTxt(h.cantidad).replace(/\./g, ''), h.lugar, h.lote, fecha(h.sacado), MOTIVOS[h.motivo] || h.motivo])));
  }
  /** Parte un CSV (separado por ; o ,) respetando comillas. */
  function partirCSV(txt) {
    txt = String(txt || '').replace(/^\ufeff/, '');
    const primera = txt.split(/\r?\n/)[0] || '';
    const sep = primera.includes(';') ? ';' : primera.includes('\t') ? '\t' : ',';
    const filas = []; let fila = [], campo = '', comillas = false;
    for (let i = 0; i < txt.length; i++) {
      const c = txt[i];
      if (comillas) {
        if (c === '"') { if (txt[i + 1] === '"') { campo += '"'; i++; } else comillas = false; }
        else campo += c;
      } else if (c === '"') comillas = true;
      else if (c === sep) { fila.push(campo); campo = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && txt[i + 1] === '\n') i++;
        fila.push(campo); filas.push(fila); fila = []; campo = '';
      } else campo += c;
    }
    if (campo || fila.length) { fila.push(campo); filas.push(fila); }
    return filas.filter(f => f.some(c => String(c).trim()));
  }
  /** Lee las filas del CSV. Devuelve { nuevos:[], malas: n, repetidos: n }. */
  function leerCSV(txt) {
    const filas = partirCSV(txt);
    if (filas.length && /^\s*producto/i.test(filas[0][0] || '') && !leerFecha(filas[0][1])) filas.shift();
    const nuevos = []; let malas = 0, repetidos = 0;
    const clave = p => [p.producto.toLowerCase(), p.vence, p.lugar.toLowerCase(), p.lote.toLowerCase()].join('|');
    const existentes = new Set(productos.map(p => clave(limpiar(p))));
    filas.forEach(f => {
      const vence = leerFecha(f[1]);
      const producto = String(f[0] || '').trim();
      if (!producto || !vence) { malas++; return; }
      const cant = num(f[2]);
      const p = limpiar({ producto, vence, cantidad: isNaN(cant) ? 1 : cant, lugar: f[3], lote: f[4] });
      const k = clave(p);
      if (existentes.has(k)) { repetidos++; return; }
      existentes.add(k); nuevos.push(p);
    });
    return { nuevos, malas, repetidos };
  }
  function importar(txt) {
    const r = leerCSV(txt);
    r.nuevos.forEach(p => productos.push(Object.assign({ id: uid(), creado: Date.now() }, p)));
    guardarTodo();
    return r;
  }

  // ---------- WhatsApp ----------
  function lineaWA(p, hoy) {
    const d = dias(p, hoy);
    const extra = [p.lugar, p.lote ? 'lote ' + p.lote : ''].filter(Boolean).join(', ');
    return `• ${p.producto} x${cantidadTxt(p.cantidad)}${extra ? ' (' + extra + ')' : ''}: ${etiqueta(d).txt}, ${fecha(p.vence)}`;
  }
  function textoWhatsapp(hoy) {
    hoy = hoy || hoyISO();
    const g = agrupar(productos, hoy);
    if (!g.vencidos.length && !g.semana.length) return '';
    const partes = [`*Vencimientos${ajustes.negocio ? ' · ' + ajustes.negocio : ''}*`, `Al ${fecha(hoy)}`];
    if (g.vencidos.length) partes.push('', '*Ya vencidos*', ...g.vencidos.map(p => lineaWA(p, hoy)));
    if (g.semana.length) partes.push('', `*Vencen en los próximos ${ajustes.semana} días*`, ...g.semana.map(p => lineaWA(p, hoy)));
    partes.push('', 'Hecho con Vencimientos de pirpinto');
    return partes.join('\n');
  }

  // ---------- Pintar ----------
  function filaProducto(p, hoy) {
    const d = dias(p, hoy); const e = etiqueta(d);
    const detalle = [`Cantidad ${cantidadTxt(p.cantidad)}`, p.lugar, p.lote ? 'Lote ' + p.lote : ''].filter(Boolean).map(esc).join(' · ');
    return `<li data-id="${esc(p.id)}">
      <div class="crece"><strong>${esc(p.producto)}</strong><span class="sub">${detalle}</span><span class="sub">Vence el ${esc(fecha(p.vence))}</span></div>
      <span class="etiqueta ${e.clase}">${esc(e.txt)}</span>
      <div class="acc-item">
        <button class="btn chico" type="button" data-a="sacar">Ya lo saqué</button>
        <button class="icono-btn" type="button" data-a="editar" aria-label="Editar ${esc(p.producto)}">${ICONOS.editar}</button>
        <button class="icono-btn" type="button" data-a="borrar" aria-label="Borrar ${esc(p.producto)}">${ICONOS.borrar}</button>
      </div></li>`;
  }
  function pintarProximos() {
    const hoy = hoyISO();
    const g = agrupar(productos, hoy);
    $('#resumen').innerHTML = GRUPOS.map(x =>
      `<div class="r-${x.id}${x.id === 'vencidos' && g.vencidos.length ? ' hay' : ''}"><span>${esc(x.nombre)}</span><strong>${g[x.id].length}</strong></div>`).join('');
    const q = $('#buscar').value.trim().toLowerCase();
    const filtra = p => !q || [p.producto, p.lugar, p.lote].join(' ').toLowerCase().includes(q);
    let html = '';
    if (!productos.length) {
      html = `<div class="panel"><p class="vacio">Todavía no cargaste productos.</p><div class="acciones"><button class="btn" type="button" data-ir="cargar">${ICONOS.mas}Cargar el primero</button></div></div>`;
    } else {
      GRUPOS.forEach(x => {
        const items = g[x.id].filter(filtra);
        if (!items.length) return;
        html += `<div class="panel grupo g-${x.id}"><div class="panel-titulo"><h2>${esc(x.nombre)} <span class="cuenta">${items.length}</span></h2></div>
          <ul class="lista items">${items.map(p => filaProducto(p, hoy)).join('')}</ul></div>`;
      });
      if (!html) html = `<div class="panel"><p class="vacio">No encontré nada con "${esc(q)}".</p></div>`;
    }
    $('#grupos').innerHTML = html;
    // Aviso de arriba y título de la pestaña
    const urg = g.vencidos.length + g.semana.length;
    const al = $('#alerta');
    if (urg) {
      const partes = [];
      if (g.vencidos.length) partes.push(g.vencidos.length === 1 ? '1 producto vencido' : g.vencidos.length + ' productos vencidos');
      if (g.semana.length) partes.push(g.semana.length === 1 ? '1 que vence esta semana' : g.semana.length + ' que vencen esta semana');
      al.className = 'alerta' + (g.vencidos.length ? ' urgente' : '');
      al.innerHTML = `<strong>Ojo:</strong> tenés ${esc(partes.join(' y '))}.`;
      al.hidden = false;
    } else al.hidden = true;
    document.title = urg ? `(${urg}) ${TITULO}` : TITULO;
    $('#b-wa').disabled = !urg;
  }
  function pintarSugerencias() {
    const unicos = arr => Array.from(new Set(arr.map(s => String(s || '').trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'es'));
    const todos = productos.concat(historial);
    $('#dl-productos').innerHTML = unicos(todos.map(p => p.producto)).map(s => `<option value="${esc(s)}"></option>`).join('');
    $('#dl-lugares').innerHTML = unicos(todos.map(p => p.lugar)).map(s => `<option value="${esc(s)}"></option>`).join('');
  }
  function pintarUltimos() {
    const hoy = hoyISO();
    const lista = ultimosIds.map(id => productos.find(p => p.id === id)).filter(Boolean);
    $('#ultimos').innerHTML = lista.length ? lista.map(p => {
      const e = etiqueta(dias(p, hoy));
      return `<li><div class="crece"><strong>${esc(p.producto)}</strong><span class="sub">${esc(fecha(p.vence))} · Cantidad ${esc(cantidadTxt(p.cantidad))}${p.lugar ? ' · ' + esc(p.lugar) : ''}</span></div><span class="etiqueta ${e.clase}">${esc(e.txt)}</span></li>`;
    }).join('') : '<li><p class="vacio">Acá vas a ver los últimos productos que cargues.</p></li>';
  }
  function pintarHistorial() {
    const hoy = hoyISO();
    const filtro = $('#h-filtro').value;
    const lista = historial.filter(h => !filtro || h.motivo === filtro);
    const dv = descartadasVencidas(hoy);
    const mes = historial.filter(h => h.sacado > sumarDias(hoy, -30)).length;
    $('#h-resumen').innerHTML = `<div class="destacado"><span>Unidades descartadas vencidas en los últimos 30 días</span><strong>${esc(cantidadTxt(dv))}</strong></div>
      <div><span>Productos sacados en los últimos 30 días</span><strong>${mes}</strong></div>`;
    $('#h-lista').innerHTML = lista.length ? lista.map(h => {
      const vencido = h.vence < h.sacado;
      return `<li data-id="${esc(h.id)}"><div class="crece"><strong>${esc(h.producto)}</strong>
        <span class="sub">Cantidad ${esc(cantidadTxt(h.cantidad))}${h.lugar ? ' · ' + esc(h.lugar) : ''}${h.lote ? ' · Lote ' + esc(h.lote) : ''}</span>
        <span class="sub">Lo sacaste el ${esc(fecha(h.sacado))} · ${vencido ? 'venció' : 'vencía'} el ${esc(fecha(h.vence))}</span></div>
        <span class="etiqueta ${h.motivo === 'descartado' ? 'mal' : h.motivo === 'vendido' ? 'ok' : ''}">${esc(MOTIVOS[h.motivo] || h.motivo)}</span>
        <div class="acc-item">
          <button class="btn sec chico" type="button" data-a="devolver">Volver a la lista</button>
          <button class="icono-btn" type="button" data-a="hborrar" aria-label="Borrar ${esc(h.producto)} del historial">${ICONOS.borrar}</button>
        </div></li>`;
    }).join('') : `<li><p class="vacio">${historial.length ? 'No hay nada con ese motivo.' : 'Cuando toques "Ya lo saqué" en un producto, va a aparecer acá.'}</p></li>`;
    $('#b-hcsv').disabled = !historial.length;
  }
  function pintarTodo() { pintarProximos(); pintarSugerencias(); pintarUltimos(); pintarHistorial(); }

  // ---------- Diálogos propios ----------
  /** Abre un diálogo con formulario. Enter equivale a aceptar. Devuelve Promise<FormElement|null>. */
  function dialogoForm(html, alAbrir) {
    return new Promise(res => {
      let listo = false;
      const d = P.abrirDialogo(`<form class="dlg-cuerpo" novalidate>${html}</form>`, () => { if (!listo) res(null); });
      const f = d.querySelector('form');
      f.addEventListener('submit', e => { e.preventDefault(); listo = true; res(f); d.close('si'); });
      d.addEventListener('click', e => { if (e.target.closest('[data-cancelar]')) { e.preventDefault(); d.close('no'); } });
      if (alAbrir) alAbrir(d);
    });
  }
  function camposProducto(p) {
    return `<label class="campo"><span>Producto</span><input name="producto" list="dl-productos" value="${esc(p.producto)}" autocomplete="off"></label>
      <label class="campo"><span>Fecha de vencimiento</span><input name="vence" type="date" value="${esc(p.vence)}"></label>
      <div class="fila-2"><label class="campo"><span>Cantidad</span><input name="cantidad" inputmode="decimal" value="${esc(cantidadTxt(p.cantidad))}" autocomplete="off"></label>
      <label class="campo"><span>Lote</span><input name="lote" value="${esc(p.lote)}" autocomplete="off"></label></div>
      <label class="campo"><span>Lugar</span><input name="lugar" list="dl-lugares" value="${esc(p.lugar)}" autocomplete="off"></label>`;
  }
  function datosDe(f) {
    const v = n => (f.elements[n] ? f.elements[n].value : '');
    return { producto: v('producto'), vence: v('vence'), cantidad: num(v('cantidad')), lugar: v('lugar'), lote: v('lote') };
  }
  function validar(dat) {
    if (!dat.producto.trim()) return 'Escribí el nombre del producto';
    if (!esISO(dat.vence)) return 'Elegí la fecha de vencimiento';
    if (!isNaN(dat.cantidad) && dat.cantidad <= 0) return 'La cantidad tiene que ser mayor a cero';
    return '';
  }
  async function dlgEditar(id) {
    const p = productos.find(x => x.id === id); if (!p) return;
    const f = await dialogoForm(`<h2>Editar producto</h2>${camposProducto(p)}
      <div class="acciones"><button class="btn sec" type="button" data-cancelar>Cancelar</button><button class="btn" type="submit">Guardar cambios</button></div>`);
    if (!f) return;
    const dat = datosDe(f); const err = validar(dat);
    if (err) { P.aviso(err + '. No se guardaron los cambios.'); return; }
    editar(id, dat); pintarTodo(); P.aviso('Cambios guardados');
  }
  async function dlgSacar(id) {
    const p = productos.find(x => x.id === id); if (!p) return;
    const vencido = dias(p) < 0;
    const motivoPre = vencido ? 'descartado' : 'vendido';
    const radios = Object.keys(MOTIVOS).map(k => `<label class="check"><input type="radio" name="motivo" value="${k}" ${k === motivoPre ? 'checked' : ''}>${esc(MOTIVOS[k])}</label>`).join('');
    const f = await dialogoForm(`<h2>Ya lo saqué</h2>
      <p><strong>${esc(p.producto)}</strong>${p.lugar ? ' · ' + esc(p.lugar) : ''}<br><span class="ayuda">Vence el ${esc(fecha(p.vence))}</span></p>
      <fieldset class="motivos"><legend>¿Qué pasó?</legend>${radios}</fieldset>
      <label class="campo"><span>¿Cuántos sacaste?</span><input name="cantidad" inputmode="decimal" value="${esc(cantidadTxt(p.cantidad))}" autocomplete="off">
      <small>Hay ${esc(cantidadTxt(p.cantidad))}. Si sacás menos, el resto sigue en la lista.</small></label>
      <div class="acciones"><button class="btn sec" type="button" data-cancelar>Cancelar</button><button class="btn" type="submit">Pasar al historial</button></div>`);
    if (!f) return;
    const motivo = (f.querySelector('input[name=motivo]:checked') || {}).value || motivoPre;
    const c = num(f.elements.cantidad.value);
    if (!isNaN(c) && c <= 0) { P.aviso('La cantidad tiene que ser mayor a cero'); return; }
    const h = sacar(id, motivo, c);
    pintarTodo();
    P.aviso(`${h.producto}: pasó al historial como ${MOTIVOS[h.motivo].toLowerCase()}`);
  }

  // ---------- Eventos: Próximos ----------
  $('#buscar').addEventListener('input', pintarProximos);
  $('#grupos').addEventListener('click', async e => {
    const ir = e.target.closest('[data-ir]'); if (ir) { P.irA(ir.dataset.ir); return; }
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const id = b.closest('li').dataset.id; const p = productos.find(x => x.id === id); if (!p) return;
    if (b.dataset.a === 'editar') dlgEditar(id);
    else if (b.dataset.a === 'sacar') dlgSacar(id);
    else if (b.dataset.a === 'borrar') {
      if (!await P.confirmar(`Vas a borrar "${p.producto}" (vence el ${fecha(p.vence)}). No pasa al historial.`, { titulo: 'Borrar producto', ok: 'Borrar', peligro: true })) return;
      borrarProducto(id); pintarTodo(); P.aviso('Producto borrado');
    }
  });
  $('#b-wa').innerHTML = ICONOS.whatsapp + 'Mandar lo de esta semana por WhatsApp';
  $('#b-wa').addEventListener('click', () => {
    const t = textoWhatsapp();
    if (!t) { P.aviso('No hay nada vencido ni que venza esta semana'); return; }
    P.abrirWhatsapp(t);
  });
  $('#b-csv').innerHTML = ICONOS.bajar + 'Exportar CSV';
  $('#b-csv').addEventListener('click', () => {
    if (!productos.length) { P.aviso('Todavía no hay productos para exportar'); return; }
    P.descargar(`vencimientos-${hoyISO()}.csv`, csvProductos(), 'text/csv;charset=utf-8');
    P.aviso('CSV descargado');
  });
  $('#b-imp').innerHTML = ICONOS.subir + 'Importar CSV';
  $('#b-imp').addEventListener('click', async () => {
    const f = await P.leerArchivo('.csv,text/csv,text/plain'); if (!f) return;
    let txt; try { txt = await P.archivoATexto(f); } catch (err) { P.aviso('No pude leer el archivo'); return; }
    const prev = leerCSV(txt);
    if (!prev.nuevos.length) {
      P.aviso(prev.repetidos ? 'Todos los productos de ese archivo ya estaban cargados' : 'No encontré productos para importar. Revisá las columnas.');
      return;
    }
    const extras = [];
    if (prev.repetidos) extras.push(`${prev.repetidos} ya estaban cargados y se saltean`);
    if (prev.malas) extras.push(`${prev.malas} filas no se pudieron leer (falta el producto o la fecha)`);
    const msg = `Se van a agregar ${prev.nuevos.length} productos a tu lista.` + (extras.length ? ' ' + extras.join('; ') + '.' : '');
    if (!await P.confirmar(msg, { titulo: 'Importar CSV', ok: 'Agregar' })) return;
    const r = importar(txt); pintarTodo(); P.aviso(`Listo: ${r.nuevos.length} productos agregados`);
  });

  // ---------- Eventos: Cargar ----------
  $$('.atajos button').forEach(b => b.addEventListener('click', () => {
    $('#c-vence').value = sumarMeses(hoyISO(), Number(b.dataset.meses));
  }));
  $('#c-producto').addEventListener('change', () => {
    const nombre = $('#c-producto').value.trim().toLowerCase(); if (!nombre || $('#c-lugar').value.trim()) return;
    const previo = productos.concat(historial).filter(p => p.producto.toLowerCase() === nombre && p.lugar).pop();
    if (previo) $('#c-lugar').value = previo.lugar;
  });
  $('#f-cargar').addEventListener('submit', e => {
    e.preventDefault();
    const dat = { producto: $('#c-producto').value, vence: $('#c-vence').value, cantidad: num($('#c-cantidad').value), lugar: $('#c-lugar').value, lote: $('#c-lote').value };
    const err = validar(dat);
    if (err) {
      P.aviso(err);
      (!dat.producto.trim() ? $('#c-producto') : !esISO(dat.vence) ? $('#c-vence') : $('#c-cantidad')).focus();
      return;
    }
    const p = agregar(dat);
    pintarTodo();
    $('#c-producto').value = ''; $('#c-vence').value = ''; $('#c-lote').value = ''; $('#c-cantidad').value = '1';
    $('#c-producto').focus();
    P.aviso(`Guardado: ${p.producto}, ${etiqueta(dias(p)).txt}`);
  });

  // ---------- Eventos: Historial ----------
  $('#h-filtro').addEventListener('change', pintarHistorial);
  $('#h-lista').addEventListener('click', async e => {
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const id = b.closest('li').dataset.id; const h = historial.find(x => x.id === id); if (!h) return;
    if (b.dataset.a === 'devolver') { devolver(id); pintarTodo(); P.aviso(`${h.producto} volvió a la lista`); }
    else if (b.dataset.a === 'hborrar') {
      if (!await P.confirmar(`Vas a borrar "${h.producto}" del historial.`, { titulo: 'Borrar del historial', ok: 'Borrar', peligro: true })) return;
      borrarHistorial(id); pintarHistorial();
    }
  });
  $('#b-hcsv').innerHTML = ICONOS.bajar + 'Exportar historial en CSV';
  $('#b-hcsv').addEventListener('click', () => {
    if (!historial.length) return;
    P.descargar(`vencimientos-historial-${hoyISO()}.csv`, csvHistorial(), 'text/csv;charset=utf-8');
    P.aviso('CSV descargado');
  });

  // ---------- Eventos: Ajustes ----------
  $('#a-negocio').value = ajustes.negocio;
  $('#a-semana').value = ajustes.semana;
  $('#a-mes').value = ajustes.mes;
  $('#f-ajustes').addEventListener('submit', e => e.preventDefault());
  $('#a-negocio').addEventListener('input', e => { ajustes.negocio = e.target.value.trim(); guardarTodo(); });
  function leerUmbrales() {
    const s = Math.round(num($('#a-semana').value)), m = Math.round(num($('#a-mes').value));
    if (!(s >= 0 && s <= 365)) return;
    ajustes.semana = s;
    if (m > s && m <= 3650) ajustes.mes = m;
    else if (ajustes.mes <= s) ajustes.mes = s + 1;
    guardarTodo(); pintarProximos(); pintarUltimos();
  }
  $('#a-semana').addEventListener('input', leerUmbrales);
  $('#a-mes').addEventListener('input', leerUmbrales);
  $('#a-semana').addEventListener('blur', () => { $('#a-semana').value = ajustes.semana; $('#a-mes').value = ajustes.mes; });
  $('#a-mes').addEventListener('blur', () => { if (ajustes.mes <= ajustes.semana) ajustes.mes = ajustes.semana + 1; $('#a-mes').value = ajustes.mes; guardarTodo(); pintarProximos(); });

  document.addEventListener('p:pestana', e => {
    if (e.detail === 'proximos') pintarProximos();
    if (e.detail === 'historial') pintarHistorial();
    if (e.detail === 'cargar') pintarUltimos();
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pintarProximos(); });

  pintarTodo();

  // Para pruebas
  window.Vencimientos = {
    agrupar, etiqueta, grupoDe, sumarMeses, leerFecha, agregar, editar, sacar, devolver, descartadasVencidas,
    csvProductos, csvHistorial, partirCSV, leerCSV, importar, textoWhatsapp, pintarTodo,
    get productos() { return productos; }, get historial() { return historial; }, ajustes,
  };
})();
