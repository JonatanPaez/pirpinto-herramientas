/* Recetas de pirpinto: cuánto te cuesta y a cuánto venderlo.
   Insumos con precio de compra, recetas que apuntan a esos insumos (por id, nunca copian el precio)
   y ficha para compartir. Todo queda en el dispositivo. */
(function () {
  'use strict';
  const { $, $$, esc, plata, numero, porcentaje, num, leer, guardar, uid, redondear, ICONOS } = P;

  P.iniciar({
    id: 'recetas', nombre: 'Recetas', version: '1.0.0',
    bajada: 'cuánto te cuesta y a cuánto venderlo',
    descripcion: 'Cargá tus insumos y tus recetas, y mirá cuánto te cuesta cada porción y a cuánto venderla. Si cambia el precio de un insumo, todas las recetas se recalculan solas.',
    pestanas: [{ id: 'insumos', nombre: 'Insumos' }, { id: 'recetas', nombre: 'Recetas' }, { id: 'ficha', nombre: 'Ficha' }],
  });

  // ---------- Unidades ----------
  // f: cuántas unidades base (g, ml, unidad, porción) tiene cada una.
  const UNIDADES = {
    g: { dim: 'masa', f: 1, corto: 'g', uno: 'g', varios: 'g' },
    kg: { dim: 'masa', f: 1000, corto: 'kg', uno: 'kg', varios: 'kg' },
    ml: { dim: 'vol', f: 1, corto: 'ml', uno: 'ml', varios: 'ml' },
    l: { dim: 'vol', f: 1000, corto: 'litro', uno: 'litro', varios: 'litros' },
    u: { dim: 'cant', f: 1, corto: 'unidad', uno: 'unidad', varios: 'unidades' },
    doc: { dim: 'cant', f: 12, corto: 'docena', uno: 'docena', varios: 'docenas' },
    porc: { dim: 'porc', f: 1, corto: 'porción', uno: 'porción', varios: 'porciones' },
  };
  const UNIDADES_INSUMO = ['g', 'kg', 'ml', 'l', 'u', 'doc'];
  const UNIDADES_RINDE = ['porc', 'u', 'doc', 'kg', 'l'];
  // Cómo se nombra el precio de cada unidad base o de rinde.
  const POR = {
    masa: { mult: 1000, art: 'el kg' }, vol: { mult: 1000, art: 'el litro' }, cant: { mult: 1, art: 'la unidad' }, porc: { mult: 1, art: 'la porción' },
  };
  const RINDE = {
    porc: { por: 'por porción', art: 'la porción' }, u: { por: 'por unidad', art: 'la unidad' }, doc: { por: 'por docena', art: 'la docena' },
    kg: { por: 'por kg', art: 'el kg' }, l: { por: 'por litro', art: 'el litro' },
  };
  const DIAS_VIEJO = 30;

  /** Pasa una cantidad de una unidad a otra. NaN si no son compatibles (por ejemplo g y litros). */
  function convertir(cant, de, a) {
    const u1 = UNIDADES[de], u2 = UNIDADES[a];
    if (!u1 || !u2 || u1.dim !== u2.dim) return NaN;
    return cant * u1.f / u2.f;
  }
  function compatibles(a, b) { return !!(UNIDADES[a] && UNIDADES[b] && UNIDADES[a].dim === UNIDADES[b].dim); }
  function cantidadTexto(n, u) {
    const un = UNIDADES[u]; if (!un) return numero(n, 3);
    return numero(n, 3) + ' ' + (Math.abs(n - 1) < 1e-9 ? un.uno : un.varios);
  }
  function unidadesDe(dim) { return Object.keys(UNIDADES).filter(k => UNIDADES[k].dim === dim && k !== 'porc').map(k => UNIDADES[k].corto).join(' o '); }
  function esNum(n) { return typeof n === 'number' && isFinite(n); }
  function numONulo(txt) { const v = num(txt); return isNaN(v) ? null : v; }
  function enCampo(n, dec) { return esNum(n) ? numero(n, dec == null ? 3 : dec) : ''; }
  function normalizar(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim(); }
  const porNombre = (a, b) => String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es', { sensitivity: 'base' });
  function campo(form, nombre) { return form.querySelector('[name="' + nombre + '"]'); }
  function conAttr(raiz, sel, attr, val) { return $$(sel, raiz).find(el => el.getAttribute(attr) === val) || null; }
  function nombreReceta(r) { return (r && String(r.nombre || '').trim()) || 'Receta sin nombre'; }

  // ---------- Datos ----------
  let insumos = leer('insumos', null);
  let recetas = leer('recetas', null);
  const ui = Object.assign({ fichaId: null, fichaModo: 'vos', ejemploBorrado: false, valorHora: null }, leer('ui', {}));
  if (insumos === null && recetas === null) cargarEjemplo();
  insumos = Array.isArray(insumos) ? insumos : [];
  recetas = Array.isArray(recetas) ? recetas : [];
  recetas.forEach(completarReceta);

  function guardarInsumos() { guardar('insumos', insumos); }
  function guardarRecetas() { guardar('recetas', recetas); }
  function guardarUI() { guardar('ui', ui); }

  function recetaVacia() {
    return {
      id: uid(), nombre: '', rinde: null, rindeUnidad: 'porc', items: [], pack: [],
      otrosModo: 'pct', otrosValor: null, horas: null, valorHora: esNum(ui.valorHora) ? ui.valorHora : null,
      ganModo: 'margen', margen: 40, mult: 2, redondeo: 10, precioPropio: null,
    };
  }
  function completarReceta(r) {
    const base = recetaVacia(); delete base.id;
    Object.keys(base).forEach(k => { if (r[k] === undefined) r[k] = base[k]; });
    if (!r.id) r.id = uid();
    r.items = Array.isArray(r.items) ? r.items : []; r.pack = Array.isArray(r.pack) ? r.pack : [];
    r.items.concat(r.pack).forEach(l => { if (!l.id) l.id = uid(); if (!l.tipo) l.tipo = 'insumo'; });
    r.pack.forEach(l => { if (l.por !== 'total') l.por = 'porcion'; });
    if (!RINDE[r.rindeUnidad]) r.rindeUnidad = 'porc';
    return r;
  }

  /** Ejemplo de la primera vez: precios inventados y marcados como ejemplo. */
  function cargarEjemplo() {
    const hoy = P.hoyISO();
    const ins = (nombre, precio, cantidad, unidad, tipo) => ({ id: uid(), nombre, tipo: tipo || 'ingrediente', precio, cantidad, unidad, lugar: '', actualizado: hoy, ejemplo: true });
    const harina = ins('Harina 0000', 1000, 1, 'kg'), azucar = ins('Azúcar', 1200, 1, 'kg'), huevos = ins('Huevos', 3000, 1, 'doc'),
      manteca = ins('Manteca', 2500, 200, 'g'), leche = ins('Leche', 1500, 1, 'l'), cacao = ins('Cacao amargo', 3000, 200, 'g'),
      caja = ins('Caja para torta', 6000, 10, 'u', 'packaging');
    insumos = [harina, azucar, huevos, manteca, leche, cacao, caja];
    const linea = (i, cantidad, unidad) => ({ id: uid(), tipo: 'insumo', ref: i.id, cantidad, unidad });
    const r = recetaVacia();
    Object.assign(r, {
      nombre: 'Torta de ejemplo', rinde: 12, rindeUnidad: 'porc', ejemplo: true,
      items: [linea(harina, 300, 'g'), linea(azucar, 250, 'g'), linea(huevos, 4, 'u'), linea(manteca, 200, 'g'), linea(leche, 200, 'ml'), linea(cacao, 50, 'g')],
      pack: [Object.assign(linea(caja, 1, 'u'), { por: 'total' })],
      otrosModo: 'pct', otrosValor: 10, margen: 40, redondeo: 50,
    });
    recetas = [r];
    guardar('insumos', insumos); guardar('recetas', recetas);
  }

  function hayEjemplo() { return !ui.ejemploBorrado && (recetas.some(r => r.ejemplo) || insumos.some(i => i.ejemplo)); }
  /** Borra la receta de ejemplo y los insumos de ejemplo que no use ninguna receta tuya. */
  function borrarEjemplo() {
    recetas = recetas.filter(r => !r.ejemplo);
    const usados = new Set();
    recetas.forEach(r => r.items.concat(r.pack).forEach(l => { if (l.tipo === 'insumo') usados.add(l.ref); }));
    insumos = insumos.filter(i => !i.ejemplo || usados.has(i.id));
    ui.ejemploBorrado = true;
    guardarInsumos(); guardarRecetas(); guardarUI();
    if (editandoId && !recetaPorId(editandoId)) editandoId = null;
  }

  function insumoPorId(id) { return insumos.find(i => i.id === id) || null; }
  function recetaPorId(id) { return recetas.find(r => r.id === id) || null; }

  // ---------- Cálculos ----------
  /** Costo por unidad base (g, ml o unidad) de un insumo. NaN si falta el precio o la cantidad. */
  function costoBase(ins) {
    if (!ins) return NaN;
    const p = ins.precio, c = ins.cantidad, u = UNIDADES[ins.unidad];
    if (!esNum(p) || p < 0 || !esNum(c) || c <= 0 || !u) return NaN;
    return p / (c * u.f);
  }
  /** "$ 1.250 el kg" */
  function costoUnidadTexto(ins) {
    const cb = costoBase(ins); if (isNaN(cb)) return 'Falta el precio';
    const por = POR[UNIDADES[ins.unidad].dim];
    return plata(cb * por.mult) + ' ' + por.art;
  }
  function diasDesde(iso) { return iso ? P.diasEntre(iso, P.hoyISO()) : Infinity; }
  function haceTexto(iso) {
    if (!iso) return 'sin fecha de actualización';
    const d = diasDesde(iso);
    if (d <= 0) return 'actualizado hoy';
    if (d === 1) return 'actualizado ayer';
    return 'actualizado hace ' + d + ' días';
  }
  function esViejo(ins) { return diasDesde(ins.actualizado) > DIAS_VIEJO; }

  /** ¿La receta `id` usa (directa o indirectamente) la receta `buscada`? */
  function contiene(id, buscada, visto) {
    visto = visto || new Set();
    if (visto.has(id)) return false; visto.add(id);
    const r = recetaPorId(id); if (!r) return false;
    return r.items.some(l => l.tipo === 'receta' && (l.ref === buscada || contiene(l.ref, buscada, visto)));
  }
  /** ¿Se puede usar la receta `subId` como ingrediente de `recId` sin armar un círculo? */
  function puedeUsar(recId, subId) { return recId !== subId && !contiene(subId, recId); }

  function precioDesdeCosto(costo, rec) {
    if (rec.ganModo === 'mult') {
      const k = rec.mult; if (!esNum(k) || k <= 0) return NaN;
      return costo * k;
    }
    const m = esNum(rec.margen) ? rec.margen : 0;
    if (m >= 100) return NaN;
    return costo / (1 - m / 100);
  }

  /** Costo de una línea (ingrediente o packaging). Devuelve {costo, problema, nombre, viejos}. */
  function costoLinea(l, pila) {
    const out = { costo: 0, problema: null, nombre: '', viejos: [] };
    if (l.tipo === 'receta') {
      const sub = recetaPorId(l.ref);
      if (!sub) { out.problema = 'borrada'; out.nombre = 'Receta borrada'; return out; }
      out.nombre = nombreReceta(sub);
      if (pila.has(sub.id)) { out.problema = 'ciclo'; return out; }
      const c = calcular(sub, pila);
      out.viejos = c.viejos;
      const ru = UNIDADES[sub.rindeUnidad];
      if (!(sub.rinde > 0) || !ru) { out.problema = 'sin-rinde'; return out; }
      if (!compatibles(l.unidad, sub.rindeUnidad)) { out.problema = 'unidad'; out.esperado = ru.dim === 'porc' ? 'porciones' : unidadesDe(ru.dim); return out; }
      if (!esNum(l.cantidad) || l.cantidad <= 0) { out.problema = 'sin-cantidad'; return out; }
      if (c.problemas.length) out.subProblemas = true;
      out.costo = c.produccion / (sub.rinde * ru.f) * l.cantidad * UNIDADES[l.unidad].f;
      return out;
    }
    const ins = insumoPorId(l.ref);
    if (!ins) { out.problema = 'borrado'; out.nombre = 'Insumo borrado'; return out; }
    out.nombre = ins.nombre;
    if (esViejo(ins)) out.viejos = [ins.nombre];
    if (!compatibles(l.unidad, ins.unidad)) { out.problema = 'unidad'; out.esperado = unidadesDe(UNIDADES[ins.unidad].dim); return out; }
    const cb = costoBase(ins);
    if (isNaN(cb)) { out.problema = 'sin-precio'; return out; }
    if (!esNum(l.cantidad) || l.cantidad <= 0) { out.problema = 'sin-cantidad'; return out; }
    out.costo = cb * l.cantidad * UNIDADES[l.unidad].f;
    return out;
  }
  function problemaTexto(c) {
    return {
      borrado: 'Este insumo se borró. Quitalo o elegí otro.',
      borrada: 'Esta receta se borró. Quitala o elegí otra.',
      ciclo: 'Esta receta termina usándose a sí misma. Quitala.',
      'sin-rinde': 'A esa receta le falta cuánto rinde.',
      unidad: 'La unidad no corresponde. Usá ' + (c.esperado || 'otra unidad') + '.',
      'sin-precio': 'A este insumo le falta el precio.',
      'sin-cantidad': 'Falta la cantidad.',
    }[c.problema] || '';
  }

  /** Calcula todo para una receta. Las recetas guardan ids de insumos, así que un cambio de precio se ve acá solo. */
  function calcular(rec, pila) {
    pila = new Set(pila || []); pila.add(rec.id);
    const r = { lineas: [], lineasPack: [], ingredientes: 0, packaging: 0, otros: 0, manoObra: 0, problemas: [], viejos: [] };
    const rinde = esNum(rec.rinde) && rec.rinde > 0 ? rec.rinde : NaN;
    rec.items.forEach(l => {
      const c = costoLinea(l, pila); c.linea = l; r.lineas.push(c);
      r.ingredientes += c.costo; r.viejos.push(...c.viejos);
      if (c.problema && c.problema !== 'sin-cantidad') r.problemas.push(c.nombre + ': ' + problemaTexto(c));
      if (c.subProblemas) r.problemas.push(c.nombre + ': esa receta tiene algo para revisar.');
    });
    rec.pack.forEach(l => {
      const c = costoLinea(l, pila); c.linea = l;
      c.unitario = c.costo;
      c.costo = l.por === 'total' ? c.costo : (isNaN(rinde) ? 0 : c.costo * rinde);
      r.lineasPack.push(c);
      r.packaging += c.costo; r.viejos.push(...c.viejos);
      if (c.problema && c.problema !== 'sin-cantidad') r.problemas.push(c.nombre + ': ' + problemaTexto(c));
    });
    const sinCant = r.lineas.concat(r.lineasPack).filter(c => c.problema === 'sin-cantidad').length;
    if (sinCant) r.problemas.push(sinCant === 1 ? 'Hay una línea sin cantidad.' : 'Hay ' + sinCant + ' líneas sin cantidad.');
    const ov = esNum(rec.otrosValor) ? rec.otrosValor : 0;
    r.otros = rec.otrosModo === 'fijo' ? ov : r.ingredientes * ov / 100;
    r.manoObra = (esNum(rec.horas) ? rec.horas : 0) * (esNum(rec.valorHora) ? rec.valorHora : 0);
    r.produccion = r.ingredientes + r.otros + r.manoObra;   // lo que se usa si esta receta va dentro de otra
    r.total = r.produccion + r.packaging;
    r.viejos = Array.from(new Set(r.viejos));
    r.rinde = rinde;
    r.porPorcion = r.total / rinde;
    r.precioSinRedondeo = precioDesdeCosto(r.porPorcion, rec);
    r.precioPorcion = isNaN(r.precioSinRedondeo) ? NaN : redondear(r.precioSinRedondeo, Number(rec.redondeo) || 0);
    r.precioReceta = r.precioPorcion * rinde;
    if (isNaN(rinde)) r.problemas.unshift('Cargá cuánto rinde la receta para ver el costo por porción.');
    if (rec.ganModo !== 'mult' && esNum(rec.margen) && rec.margen >= 100) r.problemas.push('El margen tiene que ser menor a 100%.');
    if (rec.ganModo === 'mult' && !(rec.mult > 0)) r.problemas.push('El multiplicador tiene que ser mayor a 0.');
    return r;
  }
  /** Si vendés a `precio` por porción: cuánto ganás por porción, en la receta entera y qué % del precio es ganancia. */
  function probarPrecio(c, precio) {
    const gan = precio - c.porPorcion;
    return { ganancia: gan, pct: precio > 0 ? gan / precio * 100 : NaN, gananciaReceta: gan * c.rinde };
  }
  function precioParaCliente(rec, c) { return esNum(rec.precioPropio) && rec.precioPropio > 0 ? rec.precioPropio : c.precioPorcion; }
  function rindeTexto(rec) { return esNum(rec.rinde) && rec.rinde > 0 ? 'Rinde ' + cantidadTexto(rec.rinde, rec.rindeUnidad) : 'Sin rinde cargado'; }
  function plataO(n) { return isFinite(n) ? plata(n) : '—'; }

  /** Sube (o baja, con negativo) los precios de los insumos elegidos un `pct` %. */
  function subirPrecios(ids, pct) {
    const set = new Set(ids); let n = 0;
    insumos.forEach(i => {
      if (!set.has(i.id) || !esNum(i.precio)) return;
      i.precio = Math.round(i.precio * (1 + pct / 100) * 100) / 100;
      i.actualizado = P.hoyISO(); n++;
    });
    guardarInsumos();
    return n;
  }

  // ---------- Pestaña Insumos ----------
  function etiquetaEjemplo(x) { return x.ejemplo ? ' <span class="etiqueta aviso">Precio de ejemplo</span>' : ''; }
  function filaInsumo(i) {
    const viejo = esViejo(i);
    const compra = esNum(i.precio) && esNum(i.cantidad) ? 'Compraste ' + cantidadTexto(i.cantidad, i.unidad) + ' a ' + plata(i.precio) : 'Falta el precio';
    return `<li><button class="item-btn" type="button" data-insumo="${esc(i.id)}">
      <span class="crece"><strong>${esc(i.nombre)}</strong>${etiquetaEjemplo(i)}
        <span class="sub">${esc(compra)}${i.lugar ? ' · ' + esc(i.lugar) : ''}</span>
        <span class="sub ${viejo ? 'viejo' : ''}">${esc(haceTexto(i.actualizado))}${viejo ? ' · revisá el precio' : ''}</span></span>
      <span class="precio-base num">${esc(costoUnidadTexto(i))}</span></button></li>`;
  }
  function pintarInsumos() {
    const q = normalizar($('#buscar-insumo').value);
    const lista = insumos.filter(i => !q || normalizar(i.nombre + ' ' + (i.lugar || '')).includes(q)).sort(porNombre);
    const cont = $('#lista-insumos');
    if (!insumos.length) {
      cont.innerHTML = '<p class="vacio">Todavía no cargaste insumos. Tocá «Agregar insumo» y poné lo que pagaste y cuánto trae.</p>';
    } else if (!lista.length) {
      cont.innerHTML = `<p class="vacio">No encontré «${esc($('#buscar-insumo').value)}».</p>
        <div class="acciones"><button class="btn sec" type="button" data-crear-buscado>${ICONOS.mas}Agregar «${esc($('#buscar-insumo').value.trim())}»</button></div>`;
    } else {
      const grupo = (titulo, arr) => arr.length ? `<h3 class="grupo">${titulo} <span class="sub">(${arr.length})</span></h3><ul class="lista">${arr.map(filaInsumo).join('')}</ul>` : '';
      cont.innerHTML = grupo('Ingredientes', lista.filter(i => i.tipo !== 'packaging')) + grupo('Packaging', lista.filter(i => i.tipo === 'packaging'));
    }
    $('#b-subir').disabled = !insumos.length;
  }
  function usosDeInsumo(id) { return recetas.filter(r => r.items.concat(r.pack).some(l => l.tipo === 'insumo' && l.ref === id)); }
  function usosDeReceta(id) { return recetas.filter(r => r.id !== id && r.items.some(l => l.tipo === 'receta' && l.ref === id)); }

  function opcionesUnidad(lista, sel) { return lista.map(u => `<option value="${u}" ${u === sel ? 'selected' : ''}>${esc(UNIDADES[u].varios === UNIDADES[u].uno ? UNIDADES[u].uno : UNIDADES[u].varios)}</option>`).join(''); }

  /** Formulario de insumo (nuevo o existente). Devuelve Promise<insumo|null>. */
  function formInsumo(ins, op) {
    op = op || {};
    const nuevo = !ins;
    const i = ins || { nombre: op.nombre || '', tipo: op.tipo || 'ingrediente', precio: null, cantidad: null, unidad: 'kg', lugar: '' };
    return new Promise(res => {
      let resultado = null;
      const usos = nuevo ? [] : usosDeInsumo(i.id);
      const d = P.abrirDialogo(`<form class="dlg-cuerpo" id="f-insumo" novalidate>
        <h2>${nuevo ? 'Nuevo insumo' : 'Editar insumo'}</h2>
        ${i.ejemplo ? '<p class="nota">Este precio es de ejemplo. Poné el que pagaste vos.</p>' : ''}
        <label class="campo"><span>Nombre</span><input name="nombre" value="${esc(i.nombre)}" autocomplete="off" maxlength="80" placeholder="Ej.: harina 0000"></label>
        <div class="modo" role="radiogroup" aria-label="Tipo de insumo">
          <label><input type="radio" name="tipo" value="ingrediente" ${i.tipo !== 'packaging' ? 'checked' : ''}><span>Ingrediente</span></label>
          <label><input type="radio" name="tipo" value="packaging" ${i.tipo === 'packaging' ? 'checked' : ''}><span>Packaging</span></label>
        </div>
        <label class="campo"><span>Precio que pagaste</span><div class="con-prefijo"><i>$</i><input name="precio" inputmode="decimal" value="${esc(enCampo(i.precio, 2))}" autocomplete="off" placeholder="0"></div></label>
        <div class="fila-2">
          <label class="campo"><span>Cantidad que trae</span><input name="cantidad" inputmode="decimal" value="${esc(enCampo(i.cantidad))}" autocomplete="off" placeholder="1"></label>
          <label class="campo"><span>Unidad</span><select name="unidad">${opcionesUnidad(UNIDADES_INSUMO, i.unidad)}</select></label>
        </div>
        <p class="ayuda calc-insumo" id="f-ins-calc" aria-live="polite"></p>
        <label class="campo"><span>Dónde lo comprás <small>(opcional)</small></span><input name="lugar" value="${esc(i.lugar || '')}" autocomplete="off" maxlength="80"></label>
        ${nuevo ? '' : `<p class="ayuda">Precio ${esc(haceTexto(i.actualizado))}.${usos.length ? ' Se usa en ' + usos.length + (usos.length === 1 ? ' receta.' : ' recetas.') : ''}</p>
          <button class="btn sec chico" type="button" data-a="igual">El precio sigue igual: marcarlo al día</button>`}
        <p class="error" id="f-ins-error" role="alert"></p>
        <div class="acciones">
          ${nuevo ? '' : '<button class="btn peligro" type="button" data-a="borrar">Borrar</button>'}
          <button class="btn sec" type="button" data-a="cancelar">Cancelar</button>
          <button class="btn" type="submit">Guardar</button>
        </div></form>`, () => res(resultado));
      const f = d.querySelector('form');
      const calc = () => {
        const prueba = { precio: numONulo(campo(f, 'precio').value), cantidad: numONulo(campo(f, 'cantidad').value), unidad: campo(f, 'unidad').value };
        const ok = !isNaN(costoBase(prueba));
        $('#f-ins-calc', d).textContent = ok ? 'Te sale ' + costoUnidadTexto(prueba) + '.' : '';
      };
      f.addEventListener('input', calc); calc();
      f.addEventListener('click', async e => {
        const b = e.target.closest('button[data-a]'); if (!b) return;
        if (b.dataset.a === 'cancelar') d.close('');
        if (b.dataset.a === 'igual') { i.actualizado = P.hoyISO(); guardarInsumos(); resultado = i; d.close('ok'); P.aviso('Precio marcado al día'); }
        if (b.dataset.a === 'borrar') {
          const msg = usos.length
            ? `Vas a borrar "${i.nombre}". Se usa en: ${usos.map(nombreReceta).join(', ')}. Esas recetas van a mostrar la línea como insumo borrado.`
            : `Vas a borrar "${i.nombre}".`;
          d.close('');
          if (await P.confirmar(msg, { titulo: 'Borrar insumo', ok: 'Borrar', peligro: true })) {
            insumos = insumos.filter(x => x.id !== i.id); guardarInsumos(); refrescar(); P.aviso('Insumo borrado');
          }
        }
      });
      f.addEventListener('submit', e => {
        e.preventDefault();
        const nombre = campo(f, 'nombre').value.trim(), precio = num(campo(f, 'precio').value), cantidad = num(campo(f, 'cantidad').value);
        const err = !nombre ? 'Poné un nombre.' : !(precio >= 0) ? 'Poné el precio que pagaste.' : !(cantidad > 0) ? 'Poné cuánto trae (por ejemplo 1 kg o 500 g).' : '';
        if (err) { $('#f-ins-error', d).textContent = err; return; }
        const cambioPrecio = nuevo || precio !== i.precio || cantidad !== i.cantidad || campo(f, 'unidad').value !== i.unidad;
        Object.assign(i, { nombre, tipo: (f.querySelector('input[name=tipo]:checked') || {}).value === 'packaging' ? 'packaging' : 'ingrediente', precio, cantidad, unidad: campo(f, 'unidad').value, lugar: campo(f, 'lugar').value.trim() });
        if (cambioPrecio) { i.actualizado = P.hoyISO(); delete i.ejemplo; }
        if (nuevo) { i.id = uid(); insumos.push(i); }
        guardarInsumos(); resultado = i; d.close('ok');
        P.aviso(nuevo ? 'Insumo agregado' : 'Insumo guardado');
      });
      const primero = nuevo && op.nombre ? campo(f, 'precio') : campo(f, 'nombre');
      if (primero) primero.focus();
    });
  }

  function dialogoSubir() {
    if (!insumos.length) return;
    const lista = insumos.slice().sort(porNombre);
    const d = P.abrirDialogo(`<form class="dlg-cuerpo" novalidate>
      <h2>Subir precios</h2>
      <p class="ayuda">Aumentá todos tus precios de una vez, o solo los que elijas. Esos insumos quedan con fecha de hoy. Para bajar, poné un número negativo.</p>
      <label class="campo"><span>¿Cuánto subieron?</span><div class="con-sufijo"><input name="pct" inputmode="decimal" autocomplete="off" placeholder="10"><i>%</i></div></label>
      <div class="acciones elegir"><button class="btn sec chico" type="button" data-a="todos">Elegir todos</button><button class="btn sec chico" type="button" data-a="ninguno">Ninguno</button></div>
      <ul class="lista subir-lista">${lista.map(i => `<li><label class="check"><input type="checkbox" data-id="${esc(i.id)}" checked>
        <span class="crece">${esc(i.nombre)}</span><span class="num prev" data-prev="${esc(i.id)}"></span></label></li>`).join('')}</ul>
      <p class="ayuda" id="subir-resumen" aria-live="polite"></p>
      <p class="error" id="subir-error" role="alert"></p>
      <div class="acciones"><button class="btn sec" type="button" data-a="cancelar">Cancelar</button><button class="btn" type="submit">Aplicar</button></div></form>`);
    const f = d.querySelector('form');
    const elegidos = () => $$('input[data-id]', d).filter(c => c.checked).map(c => c.dataset.id);
    const vista = () => {
      const pct = num(campo(f, 'pct').value); const sel = new Set(elegidos());
      lista.forEach(i => {
        const el = conAttr(d, '[data-prev]', 'data-prev', i.id);
        const nuevo = esNum(i.precio) && !isNaN(pct) ? Math.round(i.precio * (1 + pct / 100) * 100) / 100 : NaN;
        el.textContent = !esNum(i.precio) ? 'sin precio' : (sel.has(i.id) && !isNaN(nuevo) ? plata(i.precio) + ' → ' + plata(nuevo) : plata(i.precio));
      });
      $('#subir-resumen', d).textContent = sel.size ? (sel.size === 1 ? 'Se va a cambiar 1 insumo.' : 'Se van a cambiar ' + sel.size + ' insumos.') : 'No elegiste ningún insumo.';
    };
    f.addEventListener('input', vista); f.addEventListener('change', vista); vista();
    f.addEventListener('click', e => {
      const b = e.target.closest('button[data-a]'); if (!b) return;
      if (b.dataset.a === 'cancelar') return d.close('');
      $$('input[data-id]', d).forEach(c => { c.checked = b.dataset.a === 'todos'; }); vista();
    });
    f.addEventListener('submit', e => {
      e.preventDefault();
      const pct = num(campo(f, 'pct').value), ids = elegidos();
      const err = isNaN(pct) || pct === 0 ? 'Poné un porcentaje, por ejemplo 10.' : pct <= -100 ? 'No se puede bajar 100% o más.' : !ids.length ? 'Elegí al menos un insumo.' : '';
      if (err) { $('#subir-error', d).textContent = err; return; }
      const n = subirPrecios(ids, pct);
      d.close('ok'); refrescar();
      P.aviso(n === 1 ? 'Listo, cambió 1 precio' : 'Listo, cambiaron ' + n + ' precios');
    });
    campo(f, 'pct').focus();
  }

  // ---------- Pestaña Recetas: lista ----------
  let editandoId = null;
  function pintarRecetas() {
    const ul = $('#lista-recetas');
    if (!recetas.length) { ul.innerHTML = '<li><p class="vacio">Todavía no tenés recetas. Tocá «Nueva receta» para armar la primera.</p></li>'; return; }
    ul.innerHTML = recetas.slice().sort(porNombre).map(r => {
      const c = calcular(r);
      const avisos = (c.viejos.length ? '<span class="etiqueta aviso">Precios de hace más de 30 días</span>' : '') + (c.problemas.length ? '<span class="etiqueta mal">Para revisar</span>' : '');
      return `<li><button class="item-btn" type="button" data-receta="${esc(r.id)}">
        <span class="crece"><strong>${esc(nombreReceta(r))}</strong>${r.ejemplo ? ' <span class="etiqueta aviso">Ejemplo</span>' : ''}
          <span class="sub">${esc(rindeTexto(r))} · costo total ${esc(plataO(c.total))}</span>
          <span class="sub">Costo ${esc(RINDE[r.rindeUnidad].por)}: ${esc(plataO(c.porPorcion))}</span>
          ${avisos ? '<span class="avisos">' + avisos + '</span>' : ''}</span>
        <span class="precio-base"><span class="cifra num">${esc(plataO(c.precioPorcion))}</span><small>precio sugerido ${esc(RINDE[r.rindeUnidad].por)}</small></span></button></li>`;
    }).join('');
  }
  function mostrarLista() {
    editandoId = null;
    $('#vista-editor').hidden = true; $('#vista-editor').innerHTML = '';
    $('#vista-lista').hidden = false;
    pintarRecetas();
  }

  // ---------- Pestaña Recetas: editor ----------
  function opcionesLinea(l) {
    const lista = l.tipo === 'receta' ? UNIDADES_INSUMO.concat('porc') : UNIDADES_INSUMO;
    return opcionesUnidad(lista, l.unidad);
  }
  function filaLinea(l, pack) {
    return `<li class="linea${pack ? ' con-por' : ''}" data-linea="${esc(l.id)}">
      <div class="linea-nombre"><strong data-nombre></strong>${l.tipo === 'receta' ? ' <span class="etiqueta">Receta</span>' : ''}<span class="sub num" data-costo></span><span class="problema" data-problema></span></div>
      <input data-l="cantidad" inputmode="decimal" autocomplete="off" value="${esc(enCampo(l.cantidad))}" placeholder="Cantidad" aria-label="Cantidad">
      <select data-l="unidad" aria-label="Unidad">${opcionesLinea(l)}</select>
      ${pack ? `<select data-l="por" aria-label="Cómo se cuenta"><option value="porcion" ${l.por !== 'total' ? 'selected' : ''}>por porción</option><option value="total" ${l.por === 'total' ? 'selected' : ''}>en total</option></select>` : ''}
      <button class="icono-btn" type="button" data-a="quitar" aria-label="Quitar">${ICONOS.borrar}</button></li>`;
  }
  function bloqueOtros(r) {
    const pct = r.otrosModo !== 'fijo';
    return `<div class="${pct ? 'con-sufijo' : 'con-prefijo'}">${pct ? '' : '<i>$</i>'}<input data-c="otrosValor" inputmode="decimal" autocomplete="off" value="${esc(enCampo(r.otrosValor, 2))}" placeholder="0" aria-label="${pct ? 'Porcentaje sobre los ingredientes' : 'Monto fijo por receta'}">${pct ? '<i>%</i>' : ''}</div>`;
  }
  function bloqueGanancia(r) {
    return r.ganModo === 'mult'
      ? `<label class="campo"><span>Multiplicador</span><div class="con-prefijo"><i>×</i><input data-c="mult" inputmode="decimal" autocomplete="off" value="${esc(enCampo(r.mult, 2))}" placeholder="2"></div></label>`
      : `<label class="campo"><span>Margen de ganancia</span><div class="con-sufijo"><input data-c="margen" inputmode="decimal" autocomplete="off" value="${esc(enCampo(r.margen, 2))}" placeholder="40"><i>%</i></div></label>`;
  }

  function abrirReceta(id) {
    const r = recetaPorId(id); if (!r) return mostrarLista();
    editandoId = id;
    const ed = $('#vista-editor');
    $('#vista-lista').hidden = true; ed.hidden = false;
    ed.innerHTML = `
      <div class="acciones volver"><button class="btn sec chico" type="button" data-a="volver">← Tus recetas</button></div>
      ${r.ejemplo ? '<p class="nota">Torta de ejemplo: cambiá los precios por los tuyos en la pestaña Insumos. Los precios de ejemplo son inventados.</p>' : ''}
      <div class="panel">
        <h2 id="e-titulo" tabindex="-1">${esc(nombreReceta(r))}</h2>
        <label class="campo"><span>Nombre de la receta</span><input data-c="nombre" value="${esc(r.nombre)}" autocomplete="off" maxlength="80" placeholder="Ej.: alfajores de maicena"></label>
        <div class="fila-2">
          <label class="campo"><span>¿Cuánto rinde?</span><input data-c="rinde" inputmode="decimal" autocomplete="off" value="${esc(enCampo(r.rinde))}" placeholder="12"></label>
          <label class="campo"><span>Contado en</span><select data-c="rindeUnidad">${UNIDADES_RINDE.map(u => `<option value="${u}" ${u === r.rindeUnidad ? 'selected' : ''}>${esc(UNIDADES[u].varios)}</option>`).join('')}</select></label>
        </div>
      </div>
      <div class="panel">
        <div class="panel-titulo"><h2>Ingredientes</h2><strong class="num" id="e-sub-ing"></strong></div>
        <ul class="lista lineas" id="e-items">${r.items.map(l => filaLinea(l, false)).join('')}</ul>
        <p class="vacio" id="e-items-vacio">Agregá los ingredientes con la cantidad que usás en esta receta.</p>
        <div class="acciones"><button class="btn sec" type="button" data-a="agregar">${ICONOS.mas}Agregar ingrediente</button></div>
      </div>
      <div class="panel">
        <div class="panel-titulo"><h2>Packaging</h2><strong class="num" id="e-sub-pack"></strong></div>
        <p class="ayuda">Cajas, bandejas, stickers. Elegí si va uno por cada porción o una cantidad en total.</p>
        <ul class="lista lineas" id="e-pack">${r.pack.map(l => filaLinea(l, true)).join('')}</ul>
        <div class="acciones"><button class="btn sec" type="button" data-a="agregar-pack">${ICONOS.mas}Agregar packaging</button></div>
      </div>
      <div class="panel">
        <div class="panel-titulo"><h2>Otros costos</h2><strong class="num" id="e-sub-otros"></strong></div>
        <p class="ayuda">Gas, luz, agua, limpieza. Podés poner un porcentaje de lo que gastás en ingredientes o un monto fijo.</p>
        <div class="fila-2">
          <label class="campo"><span>Cómo lo cargás</span><select data-c="otrosModo"><option value="pct" ${r.otrosModo !== 'fijo' ? 'selected' : ''}>% de los ingredientes</option><option value="fijo" ${r.otrosModo === 'fijo' ? 'selected' : ''}>Monto fijo</option></select></label>
          <div class="campo"><span>Valor</span><div id="e-otros-campo">${bloqueOtros(r)}</div></div>
        </div>
      </div>
      <div class="panel">
        <div class="panel-titulo"><h2>Mano de obra <small class="opcional">(opcional)</small></h2><strong class="num" id="e-sub-mano"></strong></div>
        <p class="ayuda">Si querés que tu trabajo entre en el costo, poné cuántas horas te lleva la receta y cuánto vale tu hora.</p>
        <div class="fila-2">
          <label class="campo"><span>Horas</span><input data-c="horas" inputmode="decimal" autocomplete="off" value="${esc(enCampo(r.horas, 2))}" placeholder="0"></label>
          <label class="campo"><span>Valor de la hora</span><div class="con-prefijo"><i>$</i><input data-c="valorHora" inputmode="decimal" autocomplete="off" value="${esc(enCampo(r.valorHora, 2))}" placeholder="0"></div></label>
        </div>
      </div>
      <div class="panel">
        <h2>Ganancia</h2>
        <div class="modo" role="radiogroup" aria-label="Cómo calcular la ganancia">
          <label><input type="radio" name="e-gan" value="margen" ${r.ganModo !== 'mult' ? 'checked' : ''}><span>Margen</span></label>
          <label><input type="radio" name="e-gan" value="mult" ${r.ganModo === 'mult' ? 'checked' : ''}><span>Multiplicador</span></label>
        </div>
        <p class="ayuda">Margen: qué parte del precio de venta es ganancia. Multiplicador: el costo por un número (×2 es cobrar el doble de lo que te cuesta).</p>
        <div id="e-gan-campo">${bloqueGanancia(r)}</div>
        <p class="ayuda" id="e-gan-equiv"></p>
        <label class="campo"><span>Redondear el precio para arriba</span><select data-c="redondeo">
          ${[0, 10, 50, 100].map(v => `<option value="${v}" ${Number(r.redondeo) === v ? 'selected' : ''}>${v ? 'A $' + v : 'Sin redondear'}</option>`).join('')}</select></label>
      </div>
      <div class="panel" aria-labelledby="e-t-res">
        <h2 id="e-t-res">Resultado</h2>
        <div id="e-resultado" aria-live="polite"></div>
        <label class="campo probar"><span>Probá tu precio <span id="e-probar-por"></span> <small>(opcional)</small></span>
          <div class="con-prefijo"><i>$</i><input data-c="precioPropio" inputmode="decimal" autocomplete="off" value="${esc(enCampo(r.precioPropio, 2))}"></div></label>
        <p class="prueba" id="e-prueba" aria-live="polite"></p>
        <p class="ayuda" id="e-ayuda-mano"></p>
      </div>
      <div class="panel">
        <div class="acciones">
          <button class="btn" type="button" data-a="ficha">${ICONOS.imagen}Ver ficha</button>
          <button class="btn sec" type="button" data-a="duplicar">${ICONOS.copiar}Duplicar</button>
          <button class="btn peligro" type="button" data-a="borrar-receta">${ICONOS.borrar}Borrar receta</button>
        </div>
      </div>
      <div class="barra-resultado" aria-hidden="true"><span>Costo <b id="e-mini-por1"></b> <strong class="num" id="e-mini-costo"></strong></span><span>Precio sugerido <strong class="num" id="e-mini-precio"></strong></span></div>`;
    actualizarEditor();
    window.scrollTo(0, 0);
  }

  /** Refresca nombres, costos de cada línea y el resultado, sin tocar los campos que se están escribiendo. */
  function actualizarEditor() {
    const r = recetaPorId(editandoId); if (!r) return;
    const ed = $('#vista-editor');
    const c = calcular(r);
    const por = RINDE[r.rindeUnidad] || RINDE.porc;
    const pintarLineas = (arr, pack) => arr.forEach(x => {
      const li = conAttr(ed, 'li[data-linea]', 'data-linea', x.linea.id); if (!li) return;
      li.querySelector('[data-nombre]').textContent = x.nombre;
      li.querySelector('input[data-l=cantidad]').setAttribute('aria-label', 'Cantidad de ' + x.nombre);
      li.querySelector('select[data-l=unidad]').setAttribute('aria-label', 'Unidad de ' + x.nombre);
      li.querySelector('[data-a=quitar]').setAttribute('aria-label', 'Quitar ' + x.nombre);
      const malo = x.problema && x.problema !== 'sin-cantidad';
      li.classList.toggle('mal', !!malo);
      let txt = x.problema ? '' : plata(x.costo);
      if (pack && !x.problema && x.linea.por !== 'total') txt = plata(x.unitario) + ' por porción · ' + (isFinite(c.rinde) ? plata(x.costo) + ' en total' : 'falta el rinde');
      li.querySelector('[data-costo]').textContent = txt;
      li.querySelector('[data-problema]').textContent = x.problema ? problemaTexto(x) : '';
    });
    pintarLineas(c.lineas, false); pintarLineas(c.lineasPack, true);
    $('#e-items-vacio', ed).hidden = r.items.length > 0;
    $('#e-titulo', ed).textContent = nombreReceta(r);
    $('#e-sub-ing', ed).textContent = plata(c.ingredientes);
    $('#e-sub-pack', ed).textContent = r.pack.length ? plata(c.packaging) : '';
    $('#e-sub-otros', ed).textContent = c.otros ? plata(c.otros) : '';
    $('#e-sub-mano', ed).textContent = c.manoObra ? plata(c.manoObra) : '';
    // Equivalencia entre margen y multiplicador
    let equiv = '';
    if (r.ganModo === 'mult' && r.mult > 0) equiv = 'Con ×' + numero(r.mult, 2) + ', de cada $ 100 que cobrás ' + plata(100 * (1 - 1 / r.mult), 0) + ' son ganancia (margen de ' + porcentaje(100 * (1 - 1 / r.mult), 1) + ').' + (r.mult < 1 ? ' Ojo: con menos de ×1 vendés por debajo del costo.' : '');
    else if (r.ganModo !== 'mult' && esNum(r.margen) && r.margen < 100) equiv = 'Con ' + porcentaje(r.margen, 1) + ' de margen, de cada $ 100 que cobrás $ ' + numero(r.margen, 1) + ' son ganancia. Es como cobrar el costo ×' + numero(1 / (1 - r.margen / 100), 2) + '.';
    $('#e-gan-equiv', ed).textContent = equiv;
    const filas = [
      ['Ingredientes', c.ingredientes],
      r.pack.length ? ['Packaging', c.packaging] : null,
      c.otros ? ['Otros costos', c.otros] : null,
      c.manoObra ? ['Mano de obra', c.manoObra] : null,
    ].filter(Boolean);
    const viejos = c.viejos.length ? `<p class="nota">Hay precios sin actualizar hace más de ${DIAS_VIEJO} días: ${esc(c.viejos.join(', '))}. Revisalos en Insumos.</p>` : '';
    const problemas = c.problemas.length ? `<ul class="problemas">${c.problemas.map(p => '<li>' + esc(p) + '</li>').join('')}</ul>` : '';
    $('#e-resultado', ed).innerHTML = `${problemas}${viejos}
      <div class="resumen">
        ${filas.map(f => `<div><span>${f[0]}</span><strong>${esc(plata(f[1]))}</strong></div>`).join('')}
        <div><span>Costo total</span><strong>${esc(plataO(c.total))}</strong></div>
        <div><span>Costo ${esc(por.por)}</span><strong>${esc(plataO(c.porPorcion))}</strong></div>
        <div class="destacado"><span>Precio sugerido ${esc(por.por)}</span><strong>${esc(plataO(c.precioPorcion))}</strong></div>
        <div><span>Precio de toda la receta</span><strong>${esc(plataO(c.precioReceta))}</strong></div>
      </div>
      ${isFinite(c.precioSinRedondeo) && Number(r.redondeo) ? `<p class="ayuda">Antes de redondear: ${esc(plata(c.precioSinRedondeo))} ${esc(por.por)}.</p>` : ''}`;
    $('#e-probar-por', ed).textContent = por.por;
    const inProbar = ed.querySelector('input[data-c=precioPropio]');
    if (isFinite(c.precioPorcion)) inProbar.placeholder = numero(c.precioPorcion, 2);
    const precio = esNum(r.precioPropio) && r.precioPropio > 0 ? r.precioPropio : c.precioPorcion;
    let prueba = '';
    if (isFinite(precio) && isFinite(c.porPorcion)) {
      const p = probarPrecio(c, precio);
      prueba = p.ganancia >= 0
        ? `Si lo vendés a <strong>${esc(plata(precio))}</strong> ${esc(por.por)}, ganás <strong class="pos">${esc(plata(p.ganancia))}</strong> (${esc(porcentaje(p.pct, 1))} del precio). En toda la receta: ${esc(plata(p.gananciaReceta))}.`
        : `Si lo vendés a <strong>${esc(plata(precio))}</strong> ${esc(por.por)}, perdés <strong class="neg">${esc(plata(-p.ganancia))}</strong> por cada una. Te cuesta más de lo que cobrás.`;
    }
    $('#e-prueba', ed).innerHTML = prueba;
    $('#e-ayuda-mano', ed).textContent = c.manoObra ? 'Tu mano de obra ya está dentro del costo: la ganancia es aparte.' : '';
    $('#e-mini-por1', ed).textContent = por.por;
    $('#e-mini-costo', ed).textContent = plataO(c.porPorcion);
    $('#e-mini-precio', ed).textContent = plataO(c.precioPorcion);
  }

  function lineaNueva(sel) {
    if (sel.tipo === 'receta') {
      const sub = recetaPorId(sel.ref);
      return { id: uid(), tipo: 'receta', ref: sel.ref, cantidad: null, unidad: sub.rindeUnidad };
    }
    const ins = insumoPorId(sel.ref);
    const u = { kg: 'g', l: 'ml', doc: 'u' }[ins.unidad] || ins.unidad;
    return { id: uid(), tipo: 'insumo', ref: sel.ref, cantidad: null, unidad: u };
  }

  /** Buscador para elegir un insumo (o una receta) y sumarlo a la receta. Promise<{tipo, ref}|null>. */
  function elegir(rec, pack) {
    return new Promise(res => {
      let resultado = null, creando = false;
      const d = P.abrirDialogo(`<div class="dlg-cuerpo elegir-dlg">
        <h2>${pack ? 'Agregar packaging' : 'Agregar ingrediente'}</h2>
        <label class="campo"><span class="sr">Buscar</span><input type="search" id="elegir-q" placeholder="Buscar insumo${pack ? '' : ' o receta'}" autocomplete="off" aria-label="Buscar insumo${pack ? '' : ' o receta'}"></label>
        <div id="elegir-lista" class="elegir-lista"></div>
        <div class="acciones"><button class="btn sec" type="button" data-a="cancelar">Cancelar</button><button class="btn" type="button" data-a="crear">${ICONOS.mas}Crear insumo nuevo</button></div></div>`,
        () => { if (!creando) res(resultado); });
      const q = $('#elegir-q', d);
      const pintar = () => {
        const t = normalizar(q.value);
        const ok = x => !t || normalizar(x.nombre).includes(t);
        const ing = insumos.filter(i => i.tipo !== 'packaging' && ok(i)).sort(porNombre);
        const pk = insumos.filter(i => i.tipo === 'packaging' && ok(i)).sort(porNombre);
        const rs = pack ? [] : recetas.filter(x => x.id !== rec.id && ok({ nombre: nombreReceta(x) })).sort(porNombre);
        const btnI = i => `<li><button type="button" class="item-btn" data-tipo="insumo" data-ref="${esc(i.id)}"><span class="crece"><strong>${esc(i.nombre)}</strong></span><span class="sub num">${esc(costoUnidadTexto(i))}</span></button></li>`;
        const btnR = x => {
          const puede = puedeUsar(rec.id, x.id);
          return `<li><button type="button" class="item-btn" data-tipo="receta" data-ref="${esc(x.id)}" ${puede ? '' : 'disabled'}><span class="crece"><strong>${esc(nombreReceta(x))}</strong>${puede ? '' : '<span class="sub">No se puede: esa receta ya usa a esta.</span>'}</span><span class="sub">${esc(rindeTexto(x))}</span></button></li>`;
        };
        const grupo = (tit, arr, f) => arr.length ? `<h3 class="grupo">${tit}</h3><ul class="lista">${arr.map(f).join('')}</ul>` : '';
        const grupos = pack
          ? grupo('Packaging', pk, btnI) + grupo('Ingredientes', ing, btnI)
          : grupo('Ingredientes', ing, btnI) + grupo('Packaging', pk, btnI) + grupo('Tus recetas', rs, btnR);
        $('#elegir-lista', d).innerHTML = grupos || `<p class="vacio">${t ? 'No encontré «' + esc(q.value) + '». Podés crearlo como insumo nuevo.' : 'Todavía no cargaste insumos. Creá el primero.'}</p>`;
        $('[data-a=crear]', d).innerHTML = ICONOS.mas + (q.value.trim() ? 'Crear «' + esc(q.value.trim()) + '»' : 'Crear insumo nuevo');
      };
      q.addEventListener('input', pintar); pintar();
      d.addEventListener('click', async e => {
        const b = e.target.closest('button'); if (!b || b.disabled) return;
        if (b.dataset.ref) { resultado = { tipo: b.dataset.tipo, ref: b.dataset.ref }; d.close('ok'); return; }
        if (b.dataset.a === 'cancelar') d.close('');
        if (b.dataset.a === 'crear') {
          const nombre = q.value.trim(); creando = true; d.close('');
          const ins = await formInsumo(null, { nombre, tipo: pack ? 'packaging' : 'ingrediente' });
          res(ins && insumoPorId(ins.id) ? { tipo: 'insumo', ref: ins.id } : null);
        }
      });
      q.focus();
    });
  }

  async function agregarLinea(pack) {
    const r = recetaPorId(editandoId); if (!r) return;
    const sel = await elegir(r, pack);
    if (!sel || !recetaPorId(editandoId)) return;
    if (sel.tipo === 'receta' && !puedeUsar(r.id, sel.ref)) { P.aviso('Esa receta ya usa a esta: no se puede'); return; }
    const l = lineaNueva(sel);
    if (pack) l.por = 'porcion';
    (pack ? r.pack : r.items).push(l);
    guardarRecetas();
    const ul = $(pack ? '#e-pack' : '#e-items');
    ul.insertAdjacentHTML('beforeend', filaLinea(l, pack));
    actualizarEditor();
    const li = conAttr(ul, 'li[data-linea]', 'data-linea', l.id); const inp = li && li.querySelector('input[data-l=cantidad]'); if (inp) inp.focus();
  }

  const CAMPOS_NUM = ['rinde', 'otrosValor', 'horas', 'valorHora', 'margen', 'mult', 'precioPropio'];
  function alEditar(e) {
    const r = recetaPorId(editandoId); if (!r) return;
    const t = e.target;
    if (t.name === 'e-gan') {
      r.ganModo = t.value === 'mult' ? 'mult' : 'margen';
      $('#e-gan-campo').innerHTML = bloqueGanancia(r);
    } else if (t.dataset.c) {
      const c = t.dataset.c;
      if (CAMPOS_NUM.includes(c)) r[c] = numONulo(t.value);
      else if (c === 'redondeo') r.redondeo = Number(t.value) || 0;
      else if (c === 'nombre') { r.nombre = t.value; if (r.ejemplo && t.value.trim() !== 'Torta de ejemplo') delete r.ejemplo; }
      else if (c === 'rindeUnidad') r.rindeUnidad = RINDE[t.value] ? t.value : 'porc';
      else if (c === 'otrosModo') { r.otrosModo = t.value === 'fijo' ? 'fijo' : 'pct'; $('#e-otros-campo').innerHTML = bloqueOtros(r); }
      if (c === 'valorHora' && esNum(r.valorHora)) { ui.valorHora = r.valorHora; guardarUI(); }
    } else if (t.dataset.l) {
      const li = t.closest('li[data-linea]'); if (!li) return;
      const l = r.items.concat(r.pack).find(x => x.id === li.dataset.linea); if (!l) return;
      if (t.dataset.l === 'cantidad') l.cantidad = numONulo(t.value);
      else if (t.dataset.l === 'unidad') l.unidad = UNIDADES[t.value] ? t.value : l.unidad;
      else if (t.dataset.l === 'por') l.por = t.value === 'total' ? 'total' : 'porcion';
    } else return;
    guardarRecetas();
    actualizarEditor();
  }

  async function accionEditor(e) {
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const r = recetaPorId(editandoId); if (!r) return;
    const a = b.dataset.a;
    if (a === 'volver') { mostrarLista(); return; }
    if (a === 'agregar') return agregarLinea(false);
    if (a === 'agregar-pack') return agregarLinea(true);
    if (a === 'quitar') {
      const li = b.closest('li[data-linea]'); const id = li.dataset.linea;
      r.items = r.items.filter(x => x.id !== id); r.pack = r.pack.filter(x => x.id !== id);
      li.remove(); guardarRecetas(); actualizarEditor(); return;
    }
    if (a === 'ficha') { ui.fichaId = r.id; guardarUI(); P.irA('ficha'); return; }
    if (a === 'duplicar') {
      const copia = JSON.parse(JSON.stringify(r));
      copia.id = uid(); copia.nombre = nombreReceta(r) + ' (copia)'; delete copia.ejemplo;
      copia.items.concat(copia.pack).forEach(l => { l.id = uid(); });
      recetas.push(copia); guardarRecetas(); abrirReceta(copia.id); P.aviso('Receta duplicada'); return;
    }
    if (a === 'borrar-receta') {
      const usos = usosDeReceta(r.id);
      const msg = `Vas a borrar "${nombreReceta(r)}".` + (usos.length ? ` Se usa dentro de: ${usos.map(nombreReceta).join(', ')}. Ahí va a quedar como receta borrada.` : '');
      if (!await P.confirmar(msg, { titulo: 'Borrar receta', ok: 'Borrar', peligro: true })) return;
      recetas = recetas.filter(x => x.id !== r.id); guardarRecetas();
      if (ui.fichaId === r.id) { ui.fichaId = null; guardarUI(); }
      mostrarLista(); pintarAvisoEjemplo(); P.aviso('Receta borrada');
    }
  }

  function nuevaReceta() {
    const r = recetaVacia(); recetas.push(r); guardarRecetas();
    abrirReceta(r.id);
    const i = $('#vista-editor input[data-c=nombre]'); if (i) i.focus();
  }

  // ---------- Pestaña Ficha ----------
  function datosFicha(rec) {
    const c = calcular(rec);
    const lin = (x, pack) => ({
      nombre: x.nombre,
      cantidad: esNum(x.linea.cantidad) ? cantidadTexto(x.linea.cantidad, x.linea.unidad) + (pack && x.linea.por !== 'total' ? ' por porción' : '') : '',
      costo: x.problema ? null : x.costo,
    });
    return { c, items: c.lineas.map(x => lin(x, false)), pack: c.lineasPack.map(x => lin(x, true)), por: RINDE[rec.rindeUnidad] || RINDE.porc };
  }
  function otrosTexto(rec) { return rec.otrosModo === 'fijo' ? 'Otros costos' : 'Otros costos (' + porcentaje(rec.otrosValor || 0, 2) + ' de ingredientes)'; }
  function manoTexto(rec) { return 'Mano de obra (' + numero(rec.horas || 0, 2) + ' h × ' + plata(rec.valorHora || 0) + ')'; }
  function gananciaTexto(rec) { return rec.ganModo === 'mult' ? 'costo ×' + numero(rec.mult || 0, 2) : 'margen ' + porcentaje(rec.margen || 0, 2); }

  /** Texto de la ficha para copiar. modo: 'vos' (con costos) o 'cliente' (solo precio). */
  function textoFicha(rec, modo) {
    const { c, items, pack, por } = datosFicha(rec);
    const nombre = nombreReceta(rec);
    if (modo === 'cliente') {
      const precio = precioParaCliente(rec, c);
      return [nombre, rindeTexto(rec), 'Precio: ' + plataO(precio) + ' ' + por.art + (isFinite(c.rinde) && isFinite(precio) ? ' · ' + plata(precio * c.rinde) + ' toda la receta' : '')].join('\n');
    }
    const l = [nombre + ' (ficha de costos, uso interno)', rindeTexto(rec), '', 'Ingredientes:'];
    items.forEach(x => l.push('• ' + x.nombre + (x.cantidad ? ': ' + x.cantidad : '') + ' · ' + (x.costo == null ? 'revisar' : plata(x.costo))));
    if (!items.length) l.push('• (sin ingredientes)');
    if (pack.length) { l.push('', 'Packaging:'); pack.forEach(x => l.push('• ' + x.nombre + (x.cantidad ? ': ' + x.cantidad : '') + ' · ' + (x.costo == null ? 'revisar' : plata(x.costo)))); }
    l.push('');
    l.push('Ingredientes: ' + plata(c.ingredientes));
    if (pack.length) l.push('Packaging: ' + plata(c.packaging));
    if (c.otros) l.push(otrosTexto(rec) + ': ' + plata(c.otros));
    if (c.manoObra) l.push(manoTexto(rec) + ': ' + plata(c.manoObra));
    l.push('Costo total: ' + plataO(c.total));
    l.push('Costo ' + por.por + ': ' + plataO(c.porPorcion));
    l.push('Precio sugerido ' + por.por + ': ' + plataO(c.precioPorcion) + ' (' + gananciaTexto(rec) + ')');
    l.push('Precio de toda la receta: ' + plataO(c.precioReceta));
    l.push('', 'Calculado con Recetas de pirpinto');
    return l.join('\n');
  }

  function recetaFicha() {
    let r = recetaPorId(ui.fichaId);
    if (!r && recetas.length) { r = recetas.slice().sort(porNombre)[0]; ui.fichaId = r.id; }
    return r;
  }
  function pintarFicha() {
    const r = recetaFicha();
    $('#ficha-vacia').hidden = !!r;
    $('#ficha-controles').hidden = !r;
    $('#ficha-vista-panel').hidden = !r;
    if (!r) { $('#ficha-vista').innerHTML = ''; return; }
    $('#ficha-receta').innerHTML = recetas.slice().sort(porNombre).map(x => `<option value="${esc(x.id)}" ${x.id === r.id ? 'selected' : ''}>${esc(nombreReceta(x))}</option>`).join('');
    $$('input[name=ficha-modo]').forEach(i => { i.checked = i.value === ui.fichaModo; });
    const cliente = ui.fichaModo === 'cliente';
    $('#ficha-nota').textContent = cliente
      ? 'Muestra solo el nombre, cuánto rinde y el precio. El precio es el que probaste en la receta; si no pusiste ninguno, el sugerido.'
      : 'Esta ficha muestra tus costos: es para vos, no para mandarle al cliente. Para el cliente elegí «Para el cliente».';
    const { c, items, pack, por } = datosFicha(r);
    const filaT = x => `<tr><td>${esc(x.nombre)}</td><td>${esc(x.cantidad)}</td><td class="d">${x.costo == null ? 'revisar' : esc(plata(x.costo))}</td></tr>`;
    if (cliente) {
      const precio = precioParaCliente(r, c);
      $('#ficha-vista').innerHTML = `<div class="ficha-card cliente"><h3>${esc(nombreReceta(r))}</h3><p class="sub">${esc(rindeTexto(r))}</p>
        <p class="cifra num">${esc(plataO(precio))} <small>${esc(por.art)}</small></p>
        ${isFinite(precio) && isFinite(c.rinde) ? `<p>Toda la receta: <strong>${esc(plata(precio * c.rinde))}</strong></p>` : ''}</div>`;
    } else {
      $('#ficha-vista').innerHTML = `<div class="ficha-card"><p class="ficha-tag">Ficha de costos · uso interno</p><h3>${esc(nombreReceta(r))}</h3><p class="sub">${esc(rindeTexto(r))}</p>
        <div class="resumen"><div><span>Costo ${esc(por.por)}</span><strong>${esc(plataO(c.porPorcion))}</strong></div><div class="destacado"><span>Precio sugerido ${esc(por.por)}</span><strong>${esc(plataO(c.precioPorcion))}</strong></div></div>
        <div class="scroll"><table><thead><tr><th>Ingrediente</th><th>Cantidad</th><th class="d">Costo</th></tr></thead><tbody>
        ${items.map(filaT).join('') || '<tr><td colspan="3">Sin ingredientes</td></tr>'}
        ${pack.length ? '<tr class="sep"><th colspan="3">Packaging</th></tr>' + pack.map(filaT).join('') : ''}
        </tbody><tfoot>
        ${c.otros ? `<tr><td colspan="2">${esc(otrosTexto(r))}</td><td class="d">${esc(plata(c.otros))}</td></tr>` : ''}
        ${c.manoObra ? `<tr><td colspan="2">${esc(manoTexto(r))}</td><td class="d">${esc(plata(c.manoObra))}</td></tr>` : ''}
        <tr class="total"><td colspan="2">Costo total</td><td class="d">${esc(plataO(c.total))}</td></tr>
        <tr><td colspan="2">Precio de toda la receta (${esc(gananciaTexto(r))})</td><td class="d">${esc(plataO(c.precioReceta))}</td></tr></tfoot></table></div></div>`;
    }
    $('#ficha-impresion').innerHTML = `<div class="impresion">${$('#ficha-vista').innerHTML}<p class="pie-impresion">Hecho con Recetas de pirpinto · ${esc(P.fecha(P.hoyISO()))}</p></div>`;
  }

  /** Dibuja la ficha en un canvas de 1080x1350. Devuelve null si el navegador no puede dibujar. */
  async function dibujarFicha(rec, modo) {
    const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1350;
    const ctx = cv.getContext && cv.getContext('2d'); if (!ctx) return null;
    await P.fuentesListas();
    const W = 1080, H = 1350, M = 72, PIE = 120;
    const { c, items, pack, por } = datosFicha(rec);
    const nombre = nombreReceta(rec);
    ctx.fillStyle = '#F4F8FC'; ctx.fillRect(0, 0, W, H);
    // Encabezado
    // Nombre: hasta 2 líneas grandes o 3 más chicas; si no entra, se corta con "…".
    let tam = 64, lineasNombre;
    ctx.font = `700 ${tam}px Inter, sans-serif`;
    lineasNombre = P.partirTexto(ctx, nombre, W - M * 2);
    if (lineasNombre.length > 2) { tam = 50; ctx.font = `700 ${tam}px Inter, sans-serif`; lineasNombre = P.partirTexto(ctx, nombre, W - M * 2); }
    if (lineasNombre.length > 3) {
      lineasNombre = lineasNombre.slice(0, 3);
      let ult = lineasNombre[2];
      while (ult.length > 1 && ctx.measureText(ult + '…').width > W - M * 2) ult = ult.slice(0, -1);
      lineasNombre[2] = ult.trim() + '…';
    }
    const ih = Math.round(tam * 1.16);
    const altoCab = 136 + lineasNombre.length * ih + 74;
    ctx.fillStyle = '#0B1F3A'; ctx.fillRect(0, 0, W, altoCab);
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#F6B40E'; ctx.font = '700 26px "JetBrains Mono", monospace';
    ctx.fillText(modo === 'cliente' ? 'PRECIO' : 'FICHA DE COSTOS · USO INTERNO', M, 84);
    ctx.fillStyle = '#FFFFFF'; ctx.font = `700 ${tam}px Inter, sans-serif`;
    lineasNombre.forEach((t, k) => ctx.fillText(t, M, 136 + tam * 0.75 + k * ih));
    ctx.fillStyle = '#A9CCEE'; ctx.font = '400 34px Inter, sans-serif';
    ctx.fillText(rindeTexto(rec), M, altoCab - 40);
    let y = altoCab + 60;
    if (modo === 'cliente') {
      const precio = precioParaCliente(rec, c);
      ctx.fillStyle = '#3D5070'; ctx.font = '600 40px Inter, sans-serif'; ctx.fillText('Precio ' + por.por, M, y + 80);
      ctx.fillStyle = '#0B1F3A'; ctx.font = '700 150px Inter, sans-serif'; ctx.fillText(plataO(precio), M, y + 250);
      if (isFinite(precio) && isFinite(c.rinde)) {
        ctx.fillStyle = '#3D5070'; ctx.font = '600 40px Inter, sans-serif'; ctx.fillText('Toda la receta', M, y + 380);
        ctx.fillStyle = '#0B1F3A'; ctx.font = '700 80px Inter, sans-serif'; ctx.fillText(plata(precio * c.rinde), M, y + 480);
      }
    } else {
      // Dos cifras
      const bw = (W - M * 2 - 24) / 2, bh = 200;
      [['Costo', plataO(c.porPorcion), false], ['Precio sugerido', plataO(c.precioPorcion), true]].forEach((b, k) => {
        const x = M + k * (bw + 24);
        ctx.fillStyle = b[2] ? '#0B1F3A' : '#FFFFFF'; ctx.fillRect(x, y, bw, bh);
        if (!b[2]) { ctx.strokeStyle = '#D3E1F0'; ctx.lineWidth = 3; ctx.strokeRect(x, y, bw, bh); }
        ctx.fillStyle = b[2] ? '#FFFFFF' : '#0B1F3A'; ctx.font = '700 30px Inter, sans-serif'; ctx.fillText(b[0], x + 24, y + 48);
        ctx.fillStyle = b[2] ? '#A9CCEE' : '#3D5070'; ctx.font = '400 26px Inter, sans-serif'; ctx.fillText(por.por, x + 24, y + 84);
        ctx.fillStyle = b[2] ? '#FFFFFF' : '#0B1F3A'; ctx.font = '700 60px Inter, sans-serif'; ctx.fillText(b[1], x + 24, y + 164);
      });
      y += bh + 56;
      // Tabla
      const filas = [];
      items.forEach(x => filas.push([x.nombre, x.cantidad, x.costo == null ? 'revisar' : plata(x.costo)]));
      pack.forEach(x => filas.push([x.nombre, x.cantidad, x.costo == null ? 'revisar' : plata(x.costo)]));
      const totales = [];
      if (c.otros) totales.push([otrosTexto(rec), plata(c.otros)]);
      if (c.manoObra) totales.push([manoTexto(rec), plata(c.manoObra)]);
      totales.push(['Costo total', plataO(c.total)]);
      const disponible = H - PIE - 40 - y - totales.length * 50 - 20;
      let lh = 46, fs = 30;
      if (filas.length * lh > disponible) { lh = 38; fs = 26; }
      const entran = Math.max(1, Math.floor(disponible / lh));
      let mostrar = filas;
      if (filas.length > entran) { mostrar = filas.slice(0, entran - 1); const resto = filas.length - entran + 1; mostrar.push(['y ' + resto + (resto === 1 ? ' línea más' : ' líneas más'), '', '']); }
      const colCant = M + 520, colCosto = W - M;
      ctx.font = `600 ${fs}px Inter, sans-serif`;
      const corta = (t, ancho) => { t = String(t); if (ctx.measureText(t).width <= ancho) return t; while (t.length > 1 && ctx.measureText(t + '…').width > ancho) t = t.slice(0, -1); return t + '…'; };
      mostrar.forEach(f => {
        ctx.fillStyle = '#0B1F3A'; ctx.font = `600 ${fs}px Inter, sans-serif`; ctx.textAlign = 'left';
        ctx.fillText(corta(f[0], colCant - M - 20), M, y);
        ctx.fillStyle = '#3D5070'; ctx.font = `400 ${fs}px Inter, sans-serif`;
        ctx.fillText(corta(f[1], colCosto - colCant - 190), colCant, y);
        ctx.fillStyle = '#0B1F3A'; ctx.textAlign = 'right'; ctx.fillText(f[2], colCosto, y);
        ctx.textAlign = 'left';
        y += lh;
      });
      ctx.strokeStyle = '#A9CCEE'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(M, y - lh + 16); ctx.lineTo(W - M, y - lh + 16); ctx.stroke();
      y += 24;
      totales.forEach((t, k) => {
        const ultimo = k === totales.length - 1;
        ctx.fillStyle = '#0B1F3A'; ctx.font = `${ultimo ? 700 : 400} ${ultimo ? 36 : 30}px Inter, sans-serif`; ctx.textAlign = 'left';
        ctx.fillText(corta(t[0], W - M * 2 - 260), M, y);
        ctx.textAlign = 'right'; ctx.fillText(t[1], W - M, y); ctx.textAlign = 'left';
        y += 50;
      });
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = '#3D5070'; ctx.font = '400 24px Inter, sans-serif';
    ctx.fillText(P.fecha(P.hoyISO()), M, H - PIE - 30);
    await P.pieDeImagen(ctx, 0, H - PIE, W, PIE);
    return cv;
  }
  function nombreArchivo(rec, modo) {
    const s = normalizar(nombreReceta(rec)).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'receta';
    return (modo === 'cliente' ? 'precio-' : 'ficha-') + s + '.png';
  }
  async function compartirImagen() {
    const r = recetaFicha(); if (!r) return;
    const cv = await dibujarFicha(r, ui.fichaModo);
    if (!cv) { P.aviso('No pude armar la imagen en este navegador'); return; }
    const blob = await P.canvasABlob(cv);
    if (!blob) { P.aviso('No pude armar la imagen'); return; }
    await P.compartirArchivo(blob, nombreArchivo(r, ui.fichaModo), '');
  }

  // ---------- Aviso del ejemplo y refresco general ----------
  function pintarAvisoEjemplo() { $('#aviso-ejemplo').hidden = !hayEjemplo(); }
  function refrescar() {
    pintarAvisoEjemplo();
    pintarInsumos();
    if (editandoId && recetaPorId(editandoId) && !$('#vista-editor').hidden) actualizarEditor(); else mostrarLista();
    pintarFicha();
  }

  // ---------- Eventos ----------
  $('#b-nuevo-insumo').innerHTML = ICONOS.mas + 'Agregar insumo';
  $('#b-subir').innerHTML = ICONOS.subir + 'Subir precios';
  $('#b-nueva-receta').innerHTML = ICONOS.mas + 'Nueva receta';
  $('#b-ficha-imagen').innerHTML = ICONOS.compartir + 'Compartir imagen';
  $('#b-ficha-imprimir').innerHTML = ICONOS.imprimir + 'Imprimir';
  $('#b-ficha-copiar').innerHTML = ICONOS.copiar + 'Copiar como texto';

  $('#buscar-insumo').addEventListener('input', pintarInsumos);
  $('#b-nuevo-insumo').addEventListener('click', async () => { if (await formInsumo(null)) refrescar(); });
  $('#b-subir').addEventListener('click', dialogoSubir);
  $('#lista-insumos').addEventListener('click', async e => {
    if (e.target.closest('[data-crear-buscado]')) {
      const ins = await formInsumo(null, { nombre: $('#buscar-insumo').value.trim() });
      if (ins) { $('#buscar-insumo').value = ''; refrescar(); }
      return;
    }
    const b = e.target.closest('button[data-insumo]'); if (!b) return;
    const ins = insumoPorId(b.dataset.insumo);
    if (ins && await formInsumo(ins)) refrescar();
  });
  $('#b-borrar-ejemplo').addEventListener('click', async () => {
    const ok = await P.confirmar('Se borran la torta de ejemplo y los insumos de ejemplo que no uses en tus recetas.', { titulo: 'Borrar el ejemplo', ok: 'Borrar', peligro: true });
    if (!ok) return;
    borrarEjemplo(); refrescar(); P.aviso('Ejemplo borrado');
  });

  $('#b-nueva-receta').addEventListener('click', nuevaReceta);
  $('#lista-recetas').addEventListener('click', e => { const b = e.target.closest('button[data-receta]'); if (b) abrirReceta(b.dataset.receta); });
  $('#vista-editor').addEventListener('input', e => { if (e.target.tagName !== 'SELECT' && e.target.type !== 'radio') alEditar(e); });
  $('#vista-editor').addEventListener('change', e => { if (e.target.tagName === 'SELECT' || e.target.type === 'radio') alEditar(e); });
  $('#vista-editor').addEventListener('click', accionEditor);

  $('#ficha-receta').addEventListener('change', e => { ui.fichaId = e.target.value; guardarUI(); pintarFicha(); });
  $$('input[name=ficha-modo]').forEach(i => i.addEventListener('change', () => { ui.fichaModo = i.value === 'cliente' ? 'cliente' : 'vos'; guardarUI(); pintarFicha(); }));
  $('#b-ficha-imagen').addEventListener('click', compartirImagen);
  $('#b-ficha-imprimir').addEventListener('click', () => { pintarFicha(); try { window.print(); } catch (e) { /* sin impresión */ } });
  $('#b-ficha-copiar').addEventListener('click', () => { const r = recetaFicha(); if (r) P.copiar(textoFicha(r, ui.fichaModo)); });

  document.addEventListener('p:pestana', e => {
    if (e.detail === 'insumos') pintarInsumos();
    if (e.detail === 'recetas') { if (editandoId && recetaPorId(editandoId)) actualizarEditor(); else mostrarLista(); }
    if (e.detail === 'ficha') pintarFicha();
  });

  pintarAvisoEjemplo(); pintarInsumos(); mostrarLista(); pintarFicha();

  // Para pruebas
  window.Recetas = {
    UNIDADES, convertir, compatibles, cantidadTexto, costoBase, costoUnidadTexto, calcular, precioDesdeCosto, probarPrecio,
    puedeUsar, subirPrecios, borrarEjemplo, textoFicha, dibujarFicha, haceTexto, abrirReceta, mostrarLista, refrescar,
    datos: () => ({ insumos, recetas, ui }), insumoPorId, recetaPorId,
  };
})();
