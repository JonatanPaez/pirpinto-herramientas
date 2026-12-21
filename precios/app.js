/* Precios de pirpinto: lista de precios en imagen y texto para WhatsApp. */
(function () {
  'use strict';
  const { $, esc, plata, num, leer, guardar, uid, redondear, ICONOS } = P;

  P.iniciar({
    id: 'precios', nombre: 'Precios', version: '1.0.0',
    bajada: 'tu lista de precios lista para mandar',
    descripcion: 'Cargá tus productos, subí los precios con un porcentaje y mandá la lista por WhatsApp como imagen o como texto.',
    pestanas: [{ id: 'productos', nombre: 'Productos' }, { id: 'negocio', nombre: 'Mi negocio' }, { id: 'compartir', nombre: 'Compartir' }],
  });

  const COLORES = [
    { id: 'noche', nombre: 'Azul noche', fondo: '#0B1F3A', tinta: '#FFFFFF' },
    { id: 'azul', nombre: 'Azul', fondo: '#2F6CA6', tinta: '#FFFFFF' },
    { id: 'celeste', nombre: 'Celeste', fondo: '#74ACDF', tinta: '#0B1F3A' },
    { id: 'hielo', nombre: 'Celeste claro', fondo: '#D6E7F7', tinta: '#0B1F3A' },
    { id: 'sol', nombre: 'Amarillo sol', fondo: '#F6B40E', tinta: '#0B1F3A' },
    { id: 'grafito', nombre: 'Grafito', fondo: '#2B2F36', tinta: '#FFFFFF' },
    { id: 'piedra', nombre: 'Gris piedra', fondo: '#5B6470', tinta: '#FFFFFF' },
  ];
  const colorDe = id => COLORES.find(c => c.id === id) || COLORES[0];
  const SIN_CAT = '\u0000sin';
  const FLECHA = {
    arriba: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 15 6-6 6 6"/></svg>',
    abajo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
  };

  let productos = leer('productos', []);
  const negocio = Object.assign({ color: 'noche' }, leer('negocio', {}));
  let ultimoAjuste = leer('ultimoAjuste', null);
  const guardarProductos = () => guardar('productos', productos);
  const guardarNegocio = () => guardar('negocio', negocio);

  // ======================================================
  // Lógica pura (se prueba aparte)
  // ======================================================
  const sinTildes = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const catDe = p => String(p.cat || '').trim();

  /** Agrupa por categoría, en el orden en que aparecen. Sin categoría va a "Otros" si hay otras categorías. */
  function agrupar(lista) {
    const hayCats = lista.some(p => catDe(p));
    const grupos = [], porCat = {};
    lista.forEach(p => {
      const c = catDe(p) || (hayCats ? 'Otros' : '');
      const k = sinTildes(c);
      if (!porCat[k]) { porCat[k] = { cat: c, items: [] }; grupos.push(porCat[k]); }
      porCat[k].items.push(p);
    });
    return grupos;
  }
  const disponibles = lista => lista.filter(p => p.disp !== false);
  function categorias(lista) {
    const vistas = {}, out = [];
    lista.forEach(p => { const c = catDe(p); if (c && !vistas[sinTildes(c)]) { vistas[sinTildes(c)] = 1; out.push(c); } });
    return out;
  }
  const coincideCat = (p, cat) => !cat || (cat === SIN_CAT ? !catDe(p) : sinTildes(catDe(p)) === sinTildes(cat));

  /** Mueve un producto un lugar arriba (-1) o abajo (+1) dentro de su categoría. Devuelve lista nueva. */
  function mover(lista, id, dir) {
    const out = lista.slice();
    const i = out.findIndex(p => p.id === id); if (i < 0) return out;
    const k = sinTildes(catDe(out[i]));
    for (let j = i + dir; j >= 0 && j < out.length; j += dir) {
      if (sinTildes(catDe(out[j])) === k) { const t = out[i]; out[i] = out[j]; out[j] = t; break; }
    }
    return out;
  }

  /** Cambios que produce un ajuste de precios: [{id, nombre, antes, despues}]. */
  function calcularAjuste(lista, op) {
    const pct = Number(op.pct) || 0, paso = Number(op.paso) || 0;
    return lista.filter(p => coincideCat(p, op.cat)).map(p => {
      const antes = Number(p.precio) || 0;
      let despues = redondear(antes * (1 + pct / 100), paso);
      if (despues < 0) despues = 0;
      return { id: p.id, nombre: p.nombre, antes, despues };
    });
  }
  /** Aplica los cambios a la lista. Devuelve el registro del ajuste para poder deshacerlo. */
  function aplicarAjuste(lista, op, fechaISO) {
    const cambios = calcularAjuste(lista, op);
    const porId = {}; cambios.forEach(c => { porId[c.id] = c; });
    lista.forEach(p => { if (porId[p.id]) p.precio = porId[p.id].despues; });
    return { fecha: fechaISO || P.hoyISO(), pct: Number(op.pct) || 0, cat: op.cat || '', paso: Number(op.paso) || 0, cambios: cambios.map(c => ({ id: c.id, antes: c.antes, despues: c.despues })) };
  }
  /** Vuelve atrás un ajuste. Solo toca los productos que no se cambiaron a mano después. */
  function deshacerAjuste(lista, ajuste) {
    let vueltos = 0, salteados = 0;
    (ajuste && ajuste.cambios || []).forEach(c => {
      const p = lista.find(x => x.id === c.id);
      if (!p) return;
      if (Number(p.precio) === c.despues) { p.precio = c.antes; vueltos++; } else salteados++;
    });
    return { vueltos, salteados };
  }

  /**
   * Parte la lista en páginas. grupos: salida de agrupar(). op: {alto, cab, fila, desc} en píxeles.
   * Cada página es una lista de filas {tipo:'cat', cat, sigue} o {tipo:'prod', prod}.
   * Un título de categoría nunca queda solo al pie: si no entra con su primer producto pasa a la otra página.
   */
  function paginar(grupos, op) {
    const paginas = []; let pag = [], usado = 0;
    grupos.forEach(g => {
      g.items.forEach((p, i) => {
        const h = op.fila + (p.desc ? op.desc : 0);
        let cab = g.cat && (i === 0 || !pag.length) ? op.cab : 0;
        if (pag.length && usado + cab + h > op.alto) {
          paginas.push(pag); pag = []; usado = 0;
          cab = g.cat ? op.cab : 0;
        }
        if (cab) { pag.push({ tipo: 'cat', cat: g.cat, sigue: i > 0 }); usado += cab; }
        pag.push({ tipo: 'prod', prod: p }); usado += h;
      });
    });
    if (pag.length) paginas.push(pag);
    return paginas;
  }

  /** Lista en texto para WhatsApp, con *negritas* en las categorías. */
  function textoWhatsApp(lista, neg, fechaISO) {
    const l = [];
    if (neg.nombre) l.push('*' + neg.nombre.trim() + '*');
    l.push('Precios al ' + P.fecha(fechaISO || P.hoyISO()));
    agrupar(disponibles(lista)).forEach(g => {
      l.push('');
      if (g.cat) l.push('*' + g.cat + '*');
      g.items.forEach(p => l.push('• ' + p.nombre.trim() + (p.desc ? ' (' + p.desc.trim() + ')' : '') + ': ' + plata(p.precio)));
    });
    if (neg.pie && neg.pie.trim()) { l.push(''); l.push(neg.pie.trim()); }
    const wa = String(neg.wa || '').replace(/\D/g, ''), ig = normIg(neg.ig);
    if (wa || ig) l.push('');
    if (wa) l.push('Pedidos por WhatsApp: +' + wa);
    if (ig) l.push('Instagram: @' + ig);
    l.push(''); l.push('_Lista armada con Precios de pirpinto_');
    return l.join('\n');
  }

  // ---------- CSV ----------
  const COLS = ['categoría', 'producto', 'precio', 'descripción', 'disponible'];
  function aCSVProductos(lista) {
    return P.aCSV([COLS].concat(lista.map(p => [p.cat || '', p.nombre, String(Number(p.precio) || 0).replace('.', ','), p.desc || '', p.disp === false ? 'no' : 'sí'])));
  }
  /** Lee texto CSV (separado por ; , o tabulación, con comillas) y devuelve filas. */
  function leerCSV(texto) {
    const t = String(texto || '').replace(/^\ufeff/, '');
    const primera = t.split(/\r?\n/)[0] || '';
    const cuenta = ch => primera.split(ch).length - 1;
    const sep = cuenta('\t') > cuenta(';') && cuenta('\t') > cuenta(',') ? '\t' : cuenta(';') >= cuenta(',') ? ';' : ',';
    const filas = []; let fila = [], campo = '', comillas = false;
    for (let i = 0; i < t.length; i++) {
      const ch = t[i];
      if (comillas) {
        if (ch === '"') { if (t[i + 1] === '"') { campo += '"'; i++; } else comillas = false; }
        else campo += ch;
      } else if (ch === '"' && campo === '') comillas = true;
      else if (ch === sep) { fila.push(campo); campo = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && t[i + 1] === '\n') i++;
        fila.push(campo); filas.push(fila); fila = []; campo = '';
      } else campo += ch;
    }
    if (campo !== '' || fila.length) { fila.push(campo); filas.push(fila); }
    return filas.filter(f => f.some(c => String(c).trim() !== ''));
  }
  /** Filas de CSV → productos nuevos. Acepta encabezado o columnas en el orden de la planilla. */
  function productosDeCSV(filas) {
    let idx = { cat: 0, nombre: 1, precio: 2, desc: 3, disp: 4 }, desde = 0;
    const cab = (filas[0] || []).map(sinTildes).map(s => s.trim());
    if (cab.some(c => /^(producto|nombre|precio)$/.test(c))) {
      desde = 1;
      const busca = re => cab.findIndex(c => re.test(c));
      idx = { cat: busca(/^categoria/), nombre: busca(/^(producto|nombre)/), precio: busca(/^precio/), desc: busca(/^descripcion/), disp: busca(/^disponible/) };
    }
    const nuevos = []; let salteadas = 0;
    filas.slice(desde).forEach(f => {
      const val = k => (idx[k] >= 0 && f[idx[k]] != null ? String(f[idx[k]]).trim() : '');
      const nombre = val('nombre'), precio = num(val('precio'));
      if (!nombre || isNaN(precio) || precio < 0) { salteadas++; return; }
      const d = sinTildes(val('disp'));
      nuevos.push({ id: uid(), nombre: nombre.slice(0, 80), precio, cat: val('cat').slice(0, 40), desc: val('desc').slice(0, 100), disp: !/^(no|n|0|false|falso|agotado)$/.test(d) });
    });
    return { nuevos, salteadas };
  }

  function normIg(s) {
    return String(s || '').trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').split(/[/?#]/)[0].replace(/^@+/, '').replace(/\s+/g, '');
  }

  // ======================================================
  // Productos
  // ======================================================
  let filtro = '';
  function pintarCuenta() {
    const d = disponibles(productos).length;
    $('#cuenta').textContent = productos.length ? `${productos.length} ${productos.length === 1 ? 'producto' : 'productos'} · ${d} ${d === 1 ? 'disponible' : 'disponibles'}` : '';
    $('#cuenta').hidden = !productos.length;
  }
  function pintarLista() {
    pintarCuenta();
    $('#campo-buscar').hidden = productos.length <= 10;
    if (productos.length <= 10) filtro = '';
    $('#dl-cats').innerHTML = categorias(productos).map(c => `<option value="${esc(c)}">`).join('');
    if (!productos.length) {
      $('#lista').innerHTML = '<p class="vacio">Todavía no cargaste productos. Tocá <strong>Agregar producto</strong> o importá una planilla desde Compartir.</p>';
      pintarAjuste(); return;
    }
    const f = sinTildes(filtro).trim();
    const vis = f ? productos.filter(p => sinTildes(p.nombre).includes(f)) : productos;
    if (!vis.length) { $('#lista').innerHTML = `<p class="vacio">No hay productos que se llamen "${esc(filtro)}".</p>`; pintarAjuste(); return; }
    $('#lista').innerHTML = agrupar(vis).map(g => `
      ${g.cat ? `<h3 class="cat">${esc(g.cat)}</h3>` : ''}
      <ul class="lista prods">${g.items.map(p => `
        <li class="prod${p.disp === false ? ' no-disp' : ''}" data-id="${esc(p.id)}">
          <div class="prod-linea">
            <div class="crece"><strong>${esc(p.nombre)}</strong>${p.desc ? `<span class="sub">${esc(p.desc)}</span>` : ''}</div>
            <span class="precio num">${esc(plata(p.precio))}</span>
          </div>
          <div class="prod-acc">
            <label class="check"><input type="checkbox" data-disp ${p.disp === false ? '' : 'checked'}><span>Disponible</span></label>
            <span class="crece"></span>
            <button class="icono-btn" type="button" data-a="subir" aria-label="Subir ${esc(p.nombre)} en la lista">${FLECHA.arriba}</button>
            <button class="icono-btn" type="button" data-a="bajar" aria-label="Bajar ${esc(p.nombre)} en la lista">${FLECHA.abajo}</button>
            <button class="icono-btn" type="button" data-a="editar" aria-label="Editar ${esc(p.nombre)}">${ICONOS.editar}</button>
            <button class="icono-btn" type="button" data-a="borrar" aria-label="Borrar ${esc(p.nombre)}">${ICONOS.borrar}</button>
          </div>
        </li>`).join('')}</ul>`).join('');
    pintarAjuste();
  }

  let ultimaCat = leer('ultimaCat', '');
  function abrirProducto(p) {
    const nuevo = !p;
    p = p || { nombre: '', precio: '', cat: ultimaCat, desc: '', disp: true };
    const d = P.abrirDialogo(`<form class="dlg-cuerpo" id="f-prod" novalidate>
      <h2>${nuevo ? 'Agregar producto' : 'Editar producto'}</h2>
      <label class="campo"><span>Nombre</span><input id="p-nombre" maxlength="80" value="${esc(p.nombre)}" placeholder="Ej.: Pan francés x kg" autocomplete="off"></label>
      <label class="campo"><span>Precio</span><div class="con-prefijo"><i>$</i><input id="p-precio" inputmode="decimal" value="${esc(p.precio === '' ? '' : String(p.precio).replace('.', ','))}" placeholder="2.500" autocomplete="off"></div></label>
      <label class="campo"><span>Categoría</span><input id="p-cat" list="dl-cats" maxlength="40" value="${esc(p.cat || '')}" placeholder="Ej.: Panadería" autocomplete="off"><small>Opcional. Escribí una nueva o elegí una que ya usaste.</small></label>
      <label class="campo"><span>Descripción corta</span><input id="p-desc" maxlength="100" value="${esc(p.desc || '')}" placeholder="Ej.: Sale a las 18 h" autocomplete="off"><small>Opcional.</small></label>
      <label class="check"><input type="checkbox" id="p-disp" ${p.disp === false ? '' : 'checked'}><span>Disponible (aparece en la lista que compartís)</span></label>
      <p class="error" id="p-error" role="alert" hidden></p>
      <div class="acciones">
        <button class="btn sec" type="button" data-b="cancelar">Cancelar</button>
        ${nuevo ? '<button class="btn sec" type="button" data-b="otro">Guardar y agregar otro</button>' : ''}
        <button class="btn" type="submit" data-b="guardar">Guardar</button>
      </div></form>`);
    const leerForm = () => {
      const nombre = d.querySelector('#p-nombre').value.trim();
      const precio = num(d.querySelector('#p-precio').value);
      const err = d.querySelector('#p-error');
      if (!nombre) { err.textContent = 'Escribí el nombre del producto.'; err.hidden = false; d.querySelector('#p-nombre').focus(); return null; }
      if (isNaN(precio) || precio < 0) { err.textContent = 'Escribí un precio válido, por ejemplo 2.500.'; err.hidden = false; d.querySelector('#p-precio').focus(); return null; }
      return { nombre, precio: Math.round(precio * 100) / 100, cat: d.querySelector('#p-cat').value.trim(), desc: d.querySelector('#p-desc').value.trim(), disp: d.querySelector('#p-disp').checked };
    };
    const guardarForm = otro => {
      const v = leerForm(); if (!v) return;
      if (nuevo) productos.push(Object.assign({ id: uid() }, v));
      else Object.assign(productos.find(x => x.id === p.id) || {}, v);
      ultimaCat = v.cat; guardar('ultimaCat', ultimaCat);
      guardarProductos(); pintarLista();
      d.close('ok');
      if (otro) { P.aviso('Guardado'); abrirProducto(); }
    };
    d.querySelector('#f-prod').addEventListener('submit', e => { e.preventDefault(); guardarForm(false); });
    d.addEventListener('click', e => {
      const b = e.target.closest('button[data-b]'); if (!b) return;
      if (b.dataset.b === 'cancelar') d.close('');
      else if (b.dataset.b === 'otro') guardarForm(true);
      else if (b.dataset.b === 'guardar') { e.preventDefault(); guardarForm(false); }
    });
    const i = d.querySelector(nuevo ? '#p-nombre' : '#p-precio'); if (i) i.focus();
    return d;
  }

  $('#b-agregar').innerHTML = ICONOS.mas + 'Agregar producto';
  $('#b-agregar').addEventListener('click', () => abrirProducto());
  $('#buscar').addEventListener('input', e => { filtro = e.target.value; pintarLista(); });
  $('#lista').addEventListener('change', e => {
    if (!e.target.matches('[data-disp]')) return;
    const p = productos.find(x => x.id === e.target.closest('.prod').dataset.id); if (!p) return;
    p.disp = e.target.checked; guardarProductos();
    e.target.closest('.prod').classList.toggle('no-disp', !p.disp); pintarCuenta();
  });
  $('#lista').addEventListener('click', async e => {
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const id = b.closest('.prod').dataset.id, p = productos.find(x => x.id === id); if (!p) return;
    const a = b.dataset.a;
    if (a === 'subir' || a === 'bajar') {
      productos = mover(productos, id, a === 'subir' ? -1 : 1); guardarProductos(); pintarLista();
      const li = P.$$('#lista .prod').find(x => x.dataset.id === id); const nb = li && li.querySelector(`[data-a="${a}"]`); if (nb) nb.focus();
    } else if (a === 'editar') abrirProducto(p);
    else if (a === 'borrar') {
      if (!await P.confirmar(`Vas a borrar "${p.nombre}".`, { titulo: 'Borrar producto', ok: 'Borrar', peligro: true })) return;
      productos = productos.filter(x => x.id !== id); guardarProductos(); pintarLista();
    }
  });

  // ---------- Ajuste de precios ----------
  const textoPaso = paso => paso ? `redondeando para arriba a ${plata(paso)}` : 'sin redondear';
  function textoAlcance(cat) { return !cat ? 'a todos los productos' : cat === SIN_CAT ? 'a los productos sin categoría' : `a "${cat}"`; }
  function opAjuste() { return { pct: num($('#aj-pct').value), cat: $('#aj-cat').value, paso: Number($('#aj-paso').value) || 0 }; }
  function pintarAjuste() {
    const sel = $('#aj-cat'), antes = sel.value;
    const cats = categorias(productos), haySin = productos.some(p => !catDe(p)) && cats.length;
    sel.innerHTML = '<option value="">Todos</option>' + cats.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('') + (haySin ? `<option value="${SIN_CAT}">Sin categoría</option>` : '');
    sel.value = [...sel.options].some(o => o.value === antes) ? antes : '';
    const op = opAjuste();
    const vista = $('#aj-vista');
    if (!productos.length) { vista.innerHTML = '<p class="vacio">Cargá productos para poder ajustar los precios.</p>'; $('#b-aplicar').disabled = true; }
    else if (isNaN(op.pct) || op.pct === 0) { vista.innerHTML = ''; $('#b-aplicar').disabled = true; }
    else if (op.pct <= -100) { vista.innerHTML = '<p class="etiqueta mal">El porcentaje para bajar tiene que ser menor a 100.</p>'; $('#b-aplicar').disabled = true; }
    else {
      const cambios = calcularAjuste(productos, op);
      vista.innerHTML = cambios.length ? `<p class="ayuda">Así quedarían (${cambios.length} ${cambios.length === 1 ? 'producto' : 'productos'}):</p>
        <ul class="lista ejemplos">${cambios.slice(0, 3).map(c => `<li><span class="crece">${esc(c.nombre)}</span><span class="num">${esc(plata(c.antes))} → <strong>${esc(plata(c.despues))}</strong></span></li>`).join('')}</ul>`
        : '<p class="vacio">No hay productos en esa categoría.</p>';
      $('#b-aplicar').disabled = !cambios.length;
      $('#b-aplicar').textContent = cambios.length ? `Aplicar a ${cambios.length} ${cambios.length === 1 ? 'producto' : 'productos'}` : 'Aplicar';
    }
    if (ultimoAjuste) {
      const signo = ultimoAjuste.pct > 0 ? '+' : '';
      $('#aj-ultimo').innerHTML = `<div class="ultimo"><p><strong>Último ajuste:</strong> ${esc(signo + P.porcentaje(ultimoAjuste.pct))} ${esc(textoAlcance(ultimoAjuste.cat))}, el ${esc(P.fecha(ultimoAjuste.fecha))} (${ultimoAjuste.cambios.length} ${ultimoAjuste.cambios.length === 1 ? 'producto' : 'productos'}).</p>
        <button class="btn sec chico" type="button" id="b-deshacer">Deshacer último ajuste</button></div>`;
    } else $('#aj-ultimo').innerHTML = '';
  }
  ['#aj-pct', '#aj-cat', '#aj-paso'].forEach(s => $(s).addEventListener(s === '#aj-pct' ? 'input' : 'change', pintarAjuste));
  $('#b-aplicar').addEventListener('click', async () => {
    const op = opAjuste();
    const cambios = calcularAjuste(productos, op);
    if (!cambios.length || isNaN(op.pct) || !op.pct || op.pct <= -100) return;
    const verbo = op.pct > 0 ? 'subir' : 'bajar';
    const ok = await P.confirmar(`Vas a ${verbo} un ${P.porcentaje(Math.abs(op.pct))} ${textoAlcance(op.cat)} (${cambios.length} ${cambios.length === 1 ? 'producto' : 'productos'}), ${textoPaso(op.paso)}. Después podés deshacerlo.`, { titulo: verbo === 'subir' ? 'Subir precios' : 'Bajar precios', ok: 'Aplicar' });
    if (!ok) return;
    ultimoAjuste = aplicarAjuste(productos, op);
    guardarProductos(); guardar('ultimoAjuste', ultimoAjuste);
    $('#aj-pct').value = '';
    pintarLista();
    P.aviso(`Listo, cambiaron ${cambios.length} precios`);
  });
  $('#aj-ultimo').addEventListener('click', async e => {
    if (!e.target.closest('#b-deshacer') || !ultimoAjuste) return;
    if (!await P.confirmar('Los precios vuelven a como estaban antes del último ajuste. Los que cambiaste a mano después no se tocan.', { titulo: 'Deshacer ajuste', ok: 'Deshacer' })) return;
    const r = deshacerAjuste(productos, ultimoAjuste);
    ultimoAjuste = null; P.borrar('ultimoAjuste');
    guardarProductos(); pintarLista();
    P.aviso(r.salteados ? `Volvieron ${r.vueltos} precios. ${r.salteados} los habías cambiado a mano y quedaron igual.` : `Volvieron ${r.vueltos} precios`);
  });

  // ======================================================
  // Mi negocio
  // ======================================================
  document.querySelectorAll('[data-n]').forEach(el => { el.value = negocio[el.dataset.n] || ''; });
  $('#negocio').addEventListener('input', e => { const k = e.target.dataset.n; if (!k) return; negocio[k] = e.target.value; guardarNegocio(); });
  $('#n-ig').addEventListener('change', e => { const v = normIg(e.target.value); e.target.value = v; negocio.ig = v; guardarNegocio(); });
  $('#colores').innerHTML = COLORES.map(c => `<label class="color" title="${esc(c.nombre)}">
    <input type="radio" name="color" value="${c.id}" ${negocio.color === c.id ? 'checked' : ''}>
    <span style="background:${c.fondo}" aria-hidden="true"></span><b class="sr">${esc(c.nombre)}</b></label>`).join('');
  $('#colores').addEventListener('change', e => { if (e.target.name === 'color') { negocio.color = e.target.value; guardarNegocio(); } });
  function pintarLogo() {
    $('#logo-vista').innerHTML = negocio.logo ? `<img src="${esc(negocio.logo)}" alt="">` : '<span>Sin logo</span>';
    $('#b-sin-logo').hidden = !negocio.logo;
    $('#b-logo').textContent = negocio.logo ? 'Cambiar logo' : 'Subir logo';
  }
  $('#b-logo').addEventListener('click', async () => {
    const f = await P.leerArchivo('image/*'); if (!f) return;
    try { negocio.logo = await P.achicarImagen(f, 300); guardarNegocio(); pintarLogo(); P.aviso('Logo cargado'); }
    catch (e) { P.aviso('No pude leer esa imagen. Probá con otra (JPG o PNG).'); }
  });
  $('#b-sin-logo').addEventListener('click', async () => {
    if (!await P.confirmar('Se quita el logo de tu lista.', { titulo: 'Quitar logo', ok: 'Quitar', peligro: true })) return;
    delete negocio.logo; guardarNegocio(); pintarLogo();
  });

  // ======================================================
  // Compartir: imágenes 1080 × 1350
  // ======================================================
  const IMG = { W: 1080, H: 1350, M: 64, CAB: 240, PIE: 110, cab: 72, fila: 58, desc: 32 };
  function contactoImagen(neg) {
    const wa = String(neg.wa || '').replace(/\D/g, ''), ig = normIg(neg.ig);
    return [wa ? 'WhatsApp +' + wa : '', ig ? 'Instagram @' + ig : ''].filter(Boolean).join('  ·  ');
  }
  function altoPieTexto(ctx, neg) {
    const lineas = (contactoImagen(neg) ? 1 : 0) + (!neg.pie || !neg.pie.trim() ? 0 : !ctx ? 2 : (ctx.font = '400 28px Inter, sans-serif', Math.min(2, P.partirTexto(ctx, neg.pie.trim(), IMG.W - IMG.M * 2).length)));
    return lineas ? 30 + lineas * 38 + 20 : 30;
  }
  function altoDisponible(ctx, neg) { return IMG.H - IMG.PIE - altoPieTexto(ctx, neg) - (IMG.CAB + 36); }
  function paginasPara(lista, neg, ctx) {
    return paginar(agrupar(disponibles(lista)), { alto: altoDisponible(ctx, neg), cab: IMG.cab, fila: IMG.fila, desc: IMG.desc });
  }
  function cortar(ctx, txt, ancho) {
    let s = String(txt);
    if (ctx.measureText(s).width <= ancho) return s;
    while (s.length > 1 && ctx.measureText(s + '…').width > ancho) s = s.slice(0, -1);
    return s + '…';
  }
  const iniciales = n => String(n || '').trim().split(/\s+/).slice(0, 2).map(p => p[0] || '').join('').toUpperCase();
  async function dibujarPagina(pag, i, total, neg, fechaISO) {
    const c = document.createElement('canvas'); c.width = IMG.W; c.height = IMG.H;
    const ctx = c.getContext && c.getContext('2d'); if (!ctx) return null;
    const { W, H, M, CAB, PIE } = IMG, col = colorDe(neg.color);
    const tituloCol = col.tinta === '#FFFFFF' ? col.fondo : '#0B1F3A';
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
    // Encabezado
    ctx.fillStyle = col.fondo; ctx.fillRect(0, 0, W, CAB);
    const L = 150, ly = (CAB - L) / 2;
    let tx = M;
    if (neg.logo || neg.nombre) {
      ctx.save(); ctx.beginPath(); ctx.arc(M + L / 2, ly + L / 2, L / 2, 0, Math.PI * 2); ctx.closePath(); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.clip();
      let ok = false;
      if (neg.logo) { try { const im = await P.cargarImagen(neg.logo); const k = Math.max(L / im.width, L / im.height); ctx.drawImage(im, M + (L - im.width * k) / 2, ly + (L - im.height * k) / 2, im.width * k, im.height * k); ok = true; } catch (e) {} }
      if (!ok) { ctx.fillStyle = '#0B1F3A'; ctx.font = '700 56px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(iniciales(neg.nombre), M + L / 2, ly + L / 2 + 3); }
      ctx.restore();
      tx = M + L + 36;
    }
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = col.tinta;
    const anchoTx = W - tx - M - (total > 1 ? 110 : 0);
    ctx.font = '700 58px Inter, sans-serif';
    ctx.fillText(cortar(ctx, (neg.nombre || 'Lista de precios').trim(), anchoTx), tx, CAB / 2 - 6);
    ctx.font = '400 34px Inter, sans-serif'; ctx.globalAlpha = .9;
    ctx.fillText('Precios al ' + P.fecha(fechaISO || P.hoyISO()), tx, CAB / 2 + 46);
    ctx.globalAlpha = 1;
    if (total > 1) { ctx.font = '600 28px Inter, sans-serif'; ctx.textAlign = 'right'; ctx.fillText(`${i + 1} de ${total}`, W - M, 64); ctx.textAlign = 'left'; }
    // Filas
    let y = CAB + 36;
    pag.forEach(f => {
      if (f.tipo === 'cat') {
        ctx.font = '700 34px Inter, sans-serif'; ctx.fillStyle = tituloCol;
        const t = cortar(ctx, f.cat + (f.sigue ? ' (sigue)' : ''), W - M * 2);
        ctx.fillText(t, M, y + 46);
        ctx.fillStyle = col.fondo; ctx.fillRect(M, y + 56, Math.min(W - M * 2, ctx.measureText(t).width), 5);
        y += IMG.cab; return;
      }
      const p = f.prod;
      ctx.font = '700 36px Inter, sans-serif'; ctx.fillStyle = '#0B1F3A';
      const precio = plata(p.precio); const pw = ctx.measureText(precio).width;
      ctx.textAlign = 'right'; ctx.fillText(precio, W - M, y + 42); ctx.textAlign = 'left';
      ctx.font = '600 34px Inter, sans-serif';
      const nombre = cortar(ctx, p.nombre.trim(), W - M * 2 - pw - 60);
      ctx.fillText(nombre, M, y + 42);
      const x0 = M + ctx.measureText(nombre).width + 14, x1 = W - M - pw - 14;
      if (x1 > x0) {
        ctx.fillStyle = '#A9B8CC';
        for (let x = x0; x < x1; x += 12) ctx.fillRect(x, y + 38, 4, 4);
      }
      y += IMG.fila;
      if (p.desc) {
        ctx.font = '400 26px Inter, sans-serif'; ctx.fillStyle = '#3D5070';
        ctx.fillText(cortar(ctx, p.desc.trim(), W - M * 2 - pw - 60), M, y + 14);
        y += IMG.desc;
      }
    });
    // Texto al pie del negocio y contacto
    const contacto = contactoImagen(neg);
    ctx.font = '400 28px Inter, sans-serif';
    const ls = neg.pie && neg.pie.trim() ? P.partirTexto(ctx, neg.pie.trim(), W - M * 2).slice(0, 2).map(l => cortar(ctx, l, W - M * 2)) : [];
    const todas = ls.map(t => ({ t, f: '400 28px Inter, sans-serif' })).concat(contacto ? [{ t: contacto, f: '600 28px Inter, sans-serif' }] : []);
    if (todas.length) {
      let py = H - PIE - 20 - (todas.length - 1) * 38;
      ctx.fillStyle = '#D3E1F0'; ctx.fillRect(M, py - 52, W - M * 2, 2);
      ctx.fillStyle = '#0B1F3A'; ctx.textAlign = 'center';
      todas.forEach(l => { ctx.font = l.f; ctx.fillText(cortar(ctx, l.t, W - M * 2), W / 2, py); py += 38; });
      ctx.textAlign = 'left';
    }
    await P.pieDeImagen(ctx, 0, H - PIE, W, PIE);
    return c;
  }

  let lienzos = [], generando = 0;
  async function pintarCompartir() {
    $('#texto-wa').textContent = disponibles(productos).length ? textoWhatsApp(productos, negocio) : 'Cuando cargues productos disponibles, acá aparece la lista en texto.';
    $('#b-wa').disabled = $('#b-copiar').disabled = !disponibles(productos).length;
    $('#b-csv-exp').disabled = !productos.length;
    const cont = $('#imagenes');
    if (!disponibles(productos).length) {
      lienzos = []; $('#acc-imgs').hidden = true;
      cont.innerHTML = `<p class="vacio">${productos.length ? 'No tenés productos marcados como disponibles.' : 'Cargá productos en la pestaña Productos para armar tu lista.'}</p>`;
      return;
    }
    const n = ++generando;
    cont.innerHTML = '<p class="vacio">Preparando las imágenes…</p>';
    const prueba = document.createElement('canvas').getContext && document.createElement('canvas').getContext('2d');
    if (!prueba) { lienzos = []; $('#acc-imgs').hidden = true; cont.innerHTML = '<p class="vacio">Este navegador no puede armar imágenes. Probá con Chrome o Safari actualizados, o mandá la lista en texto.</p>'; return; }
    await P.fuentesListas();
    const pags = paginasPara(productos, negocio, prueba);
    const out = [];
    for (let i = 0; i < pags.length; i++) out.push(await dibujarPagina(pags[i], i, pags.length, negocio));
    if (n !== generando) return;
    lienzos = out.filter(Boolean);
    const total = lienzos.length;
    cont.innerHTML = `<p class="ayuda">${total === 1 ? 'Tu lista entra en una imagen.' : `Tu lista va en ${total} imágenes.`}</p><div class="imgs">${lienzos.map((c, i) => `
      <figure><img src="${c.toDataURL('image/png')}" alt="Lista de precios${total > 1 ? `, imagen ${i + 1} de ${total}` : ''}" width="1080" height="1350">
      <figcaption><button class="btn sec chico" type="button" data-img="${i}">${ICONOS.compartir}Compartir${total > 1 ? ` ${i + 1} de ${total}` : ''}</button></figcaption></figure>`).join('')}</div>`;
    $('#acc-imgs').hidden = total < 2;
  }
  const nombreArchivo = (i, total) => {
    const base = (sinTildes(negocio.nombre).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'lista') + '-precios';
    return base + (total > 1 ? `-${i + 1}-de-${total}` : '') + '.png';
  };
  $('#imagenes').addEventListener('click', async e => {
    const b = e.target.closest('[data-img]'); if (!b) return;
    const i = Number(b.dataset.img), c = lienzos[i]; if (!c) return;
    const blob = await P.canvasABlob(c);
    if (blob) P.compartirArchivo(blob, nombreArchivo(i, lienzos.length), negocio.nombre || '');
  });
  $('#b-todas').innerHTML = ICONOS.compartir + 'Compartir todas';
  $('#b-todas').addEventListener('click', async () => {
    const blobs = await Promise.all(lienzos.map(c => P.canvasABlob(c)));
    const files = blobs.filter(Boolean).map((b, i) => new File([b], nombreArchivo(i, blobs.length), { type: 'image/png' }));
    if (!files.length) return;
    if (navigator.canShare && navigator.canShare({ files })) {
      try { await navigator.share({ files, text: negocio.nombre || '' }); return; }
      catch (err) { if (err && err.name === 'AbortError') return; }
    }
    files.forEach((f, i) => setTimeout(() => P.descargar(f.name, f), i * 400));
    P.aviso('Listo, quedaron en tus descargas');
  });
  $('#b-wa').innerHTML = ICONOS.whatsapp + 'Mandar por WhatsApp';
  $('#b-wa').addEventListener('click', () => P.abrirWhatsapp(textoWhatsApp(productos, negocio)));
  $('#b-copiar').innerHTML = ICONOS.copiar + 'Copiar como texto';
  $('#b-copiar').addEventListener('click', () => P.copiar(textoWhatsApp(productos, negocio)));

  // CSV
  $('#b-csv-exp').innerHTML = ICONOS.bajar + 'Exportar CSV';
  $('#b-csv-exp').addEventListener('click', () => {
    P.descargar(`precios-${P.hoyISO()}.csv`, aCSVProductos(productos), 'text/csv;charset=utf-8');
    P.aviso('Planilla descargada');
  });
  $('#b-csv-imp').innerHTML = ICONOS.subir + 'Importar CSV';
  async function importarTexto(texto) {
    const r = productosDeCSV(leerCSV(texto));
    if (!r.nuevos.length) { P.aviso('No encontré productos en ese archivo. Revisá que tenga nombre y precio.'); return 0; }
    const msg = `Se agregan ${r.nuevos.length} ${r.nuevos.length === 1 ? 'producto' : 'productos'} a tu lista.` + (r.salteadas ? ` ${r.salteadas} ${r.salteadas === 1 ? 'fila no tiene' : 'filas no tienen'} nombre o precio y ${r.salteadas === 1 ? 'se saltea' : 'se saltean'}.` : '');
    if (!await P.confirmar(msg, { titulo: 'Importar planilla', ok: 'Agregar' })) return 0;
    productos = productos.concat(r.nuevos); guardarProductos(); pintarLista(); pintarCompartir();
    P.aviso(`Se agregaron ${r.nuevos.length} productos`);
    return r.nuevos.length;
  }
  $('#b-csv-imp').addEventListener('click', async () => {
    const f = await P.leerArchivo('.csv,text/csv,text/plain'); if (!f) return;
    try { await importarTexto(await P.archivoATexto(f)); } catch (e) { P.aviso('No pude leer ese archivo'); }
  });

  document.addEventListener('p:pestana', e => {
    if (e.detail === 'productos') pintarLista();
    if (e.detail === 'compartir') pintarCompartir();
  });

  pintarLista(); pintarLogo();
  if (!$('#compartir').hidden) pintarCompartir();

  // Para pruebas
  window.Precios = {
    SIN_CAT, get productos() { return productos; }, negocio,
    agrupar, categorias, mover, calcularAjuste, aplicarAjuste, deshacerAjuste, paginar, paginasPara, altoDisponible, IMG,
    textoWhatsApp, aCSVProductos, leerCSV, productosDeCSV, importarTexto, abrirProducto, pintarLista, pintarCompartir,
  };
})();
