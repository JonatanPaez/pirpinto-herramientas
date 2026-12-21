/* Presupuestos de pirpinto: presupuestos prolijos en un minuto. */
(function () {
  'use strict';
  const { $, $$, esc, plata, numero, num, n0, leer, guardar, uid, redondear, hoyISO, fecha, sumarDias, ICONOS } = P;

  P.iniciar({
    id: 'presupuestos', nombre: 'Presupuestos', version: '1.0.0',
    bajada: 'presupuestos prolijos en un minuto',
    descripcion: 'Armá presupuestos en PDF para tu oficio. Tu lista de materiales y mano de obra, tus clientes y tus datos quedan guardados en este dispositivo.',
    pestanas: [
      { id: 'nuevo', nombre: 'Nuevo' },
      { id: 'catalogo', nombre: 'Catálogo' },
      { id: 'historial', nombre: 'Historial' },
      { id: 'datos', nombre: 'Mis datos' },
    ],
  });

  // ---------- Constantes ----------
  const TIPOS = { material: 'Material', mano: 'Mano de obra', otro: 'Otro' };
  const TIPOS_GRUPO = { material: 'Materiales', mano: 'Mano de obra', otro: 'Otros' };
  const ORDEN_TIPOS = ['material', 'mano', 'otro'];
  const ESTADOS = { enviado: 'Enviado', aceptado: 'Aceptado', rechazado: 'Rechazado', vencido: 'Vencido' };
  const CLASE_ESTADO = { enviado: '', aceptado: 'ok', rechazado: 'mal', vencido: 'aviso' };
  const CONDICIONES_DEF = 'El presupuesto incluye solo lo detallado. Cualquier trabajo o material extra se presupuesta aparte.\nSi el presupuesto vence, los precios se actualizan antes de empezar.';
  const DATOS_DEF = {
    nombre: '', oficio: '', matricula: '', cuit: '', telefono: '', email: '', direccion: '', logo: '',
    condiciones: CONDICIONES_DEF, prefijo: 'P-', proximo: 1, validez: 7, recargoEtiqueta: 'Recargo', avisoPDF: true,
  };
  const CAMPOS = ['cliente', 'trabajo', 'items', 'descTipo', 'descValor', 'recargo', 'recargoEtiqueta', 'validez', 'pago', 'plazo', 'notas'];

  // ---------- Estado ----------
  let datos = Object.assign({}, DATOS_DEF, leer('datos', {}));
  let catalogo = leer('catalogo', []);
  let catFecha = leer('catalogoFecha', null);
  let clientes = leer('clientes', []);
  let historial = leer('historial', []);

  // ---------- Utilidades ----------
  const clon = o => JSON.parse(JSON.stringify(o));
  const r2 = n => Math.round((Number(n) || 0) * 100) / 100;
  const clave = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const entero = (v, def) => { const n = Math.round(n0(v)); return n > 0 ? n : def; };
  function codigoDe(prefijo, n) { return String(prefijo == null ? '' : prefijo) + String(Math.max(1, Math.round(Number(n) || 1))).padStart(4, '0'); }
  function logoValido(s) { return typeof s === 'string' && /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(s); }
  /** Número para mostrar en un campo: "1.234,5"; vacío si es 0 y vacio=true. */
  function enCampo(n, vacio) { n = Number(n) || 0; return (!n && vacio) ? '' : numero(n, 2); }
  function fechaCorta(iso) {
    if (!iso) return '';
    const [a, m, d] = iso.split('-');
    return a === hoyISO().slice(0, 4) ? `${d}/${m}` : `${d}/${m}/${a}`;
  }

  function borradorNuevo() {
    return {
      historialId: null, sinGuardar: false, fecha: null, numero: null, codigo: '',
      cliente: { nombre: '', tel: '', dir: '' }, trabajo: '', items: [],
      descTipo: '%', descValor: 0, recargo: 0, recargoEtiqueta: datos.recargoEtiqueta || 'Recargo',
      validez: entero(datos.validez, 7), pago: '', plazo: '', notas: datos.condiciones || '',
    };
  }
  function normalizarBorrador(x) {
    const n = Object.assign(borradorNuevo(), x || {});
    n.cliente = Object.assign({ nombre: '', tel: '', dir: '' }, n.cliente || {});
    n.items = Array.isArray(n.items) ? n.items.map(it => Object.assign({ id: uid(), desc: '', tipo: 'material', cant: 1, unidad: '', precio: 0 }, it)) : [];
    return n;
  }

  let b = normalizarBorrador(leer('borrador', null));

  // ---------- Cálculos ----------
  function subItem(it) { return r2((Number(it.cant) || 0) * (Number(it.precio) || 0)); }
  function calcularTotales(p) {
    const t = { material: 0, mano: 0, otro: 0 };
    (p.items || []).forEach(it => { t[TIPOS[it.tipo] ? it.tipo : 'otro'] += subItem(it); });
    const subtotal = r2(t.material + t.mano + t.otro);
    let descuento = p.descTipo === '$' ? (Number(p.descValor) || 0) : subtotal * (Number(p.descValor) || 0) / 100;
    descuento = r2(Math.max(0, Math.min(subtotal, descuento)));
    const base = subtotal - descuento;
    const recargo = r2(Math.max(0, base * (Number(p.recargo) || 0) / 100));
    return { material: r2(t.material), mano: r2(t.mano), otro: r2(t.otro), subtotal, descuento, recargo, total: r2(base + recargo) };
  }
  function venceDe(p) { return p.fecha ? sumarDias(p.fecha, Math.max(0, Math.round(Number(p.validez) || 0))) : null; }
  /** Estado a mostrar: "vencido" se calcula si sigue enviado y pasó la validez. */
  function estadoDe(p, hoy) {
    hoy = hoy || hoyISO();
    const est = ESTADOS[p.estado] ? p.estado : 'enviado';
    if (est === 'enviado') { const v = venceDe(p); if (v && hoy > v) return 'vencido'; }
    return est;
  }

  /** Teléfono para wa.me: con 549 y sin 0 ni 15 si parece argentino. */
  function telWhatsapp(tel) {
    let d = String(tel || '').replace(/\D/g, '').replace(/^00/, '');
    if (!d) return '';
    let intl = false;
    if (d.startsWith('54') && d.length >= 12) {
      d = d.slice(2); intl = true;
      if (d.startsWith('9') && d.length === 11) return '54' + d;
    }
    d = d.replace(/^0/, '');
    if (d.length === 12) { for (const i of [2, 3, 4]) if (d.substr(i, 2) === '15') { d = d.slice(0, i) + d.slice(i + 2); break; } }
    if (d.length === 10) return '549' + d;
    return (intl ? '54' : '') + d;
  }

  function codigoActual(p) { return p.codigo || codigoDe(datos.prefijo, datos.proximo); }

  function textoWhatsapp(p) {
    const t = calcularTotales(p);
    const nombre = String(p.cliente && p.cliente.nombre || '').trim();
    const l = [`Hola${nombre ? ' ' + nombre : ''}, te paso el presupuesto ${codigoActual(p)}.`];
    if (String(p.trabajo || '').trim()) l.push('Trabajo: ' + p.trabajo.trim());
    l.push('Total: ' + plata(t.total));
    l.push('Válido hasta el ' + fecha(venceDe(Object.assign({}, p, { fecha: p.fecha || hoyISO() }))) + '.');
    if (String(p.pago || '').trim()) l.push('Forma de pago: ' + p.pago.trim());
    if (String(p.plazo || '').trim()) l.push('Plazo estimado: ' + p.plazo.trim());
    l.push('', 'Te paso el PDF por acá con el detalle.');
    const firma = [datos.nombre, datos.oficio].map(s => String(s || '').trim()).filter(Boolean).join(' · ');
    if (firma) l.push(firma);
    return l.join('\n');
  }

  // ---------- Vista de impresión (PDF) ----------
  function parrafos(s) { return esc(String(s || '').trim()).replace(/\n/g, '<br>'); }
  function htmlImpresion(p) {
    const t = calcularTotales(p);
    const f = p.fecha || hoyISO();
    const vence = venceDe(Object.assign({}, p, { fecha: f }));
    const logo = logoValido(datos.logo) ? `<img class="pdf-logo" src="${esc(datos.logo)}" alt="">` : '';
    const lineas = [
      [datos.oficio, datos.matricula && 'Matrícula ' + datos.matricula].filter(Boolean).join(' · '),
      datos.cuit && 'CUIT ' + datos.cuit,
      [datos.telefono && 'Tel. ' + datos.telefono, datos.email].filter(Boolean).join(' · '),
      datos.direccion,
    ].filter(Boolean).map(s => `<p>${esc(s)}</p>`).join('');
    const grupos = ORDEN_TIPOS.map(tipo => ({ tipo, items: (p.items || []).filter(it => (TIPOS[it.tipo] ? it.tipo : 'otro') === tipo) })).filter(g => g.items.length);
    const filas = grupos.map(g => (grupos.length > 1 ? `<tr class="pdf-grupo"><th colspan="5" scope="colgroup">${TIPOS_GRUPO[g.tipo]}</th></tr>` : '') +
      g.items.map(it => `<tr><td>${esc(it.desc) || '—'}</td><td class="d">${esc(numero(it.cant, 2))}</td><td>${esc(it.unidad)}</td><td class="d">${plata(it.precio)}</td><td class="d">${plata(subItem(it))}</td></tr>`).join('')).join('');
    const tot = [];
    if (t.material) tot.push(['Materiales', plata(t.material)]);
    if (t.mano) tot.push(['Mano de obra', plata(t.mano)]);
    if (t.otro) tot.push(['Otros', plata(t.otro)]);
    if (t.descuento || t.recargo || tot.length > 1) tot.push(['Subtotal', plata(t.subtotal)]);
    if (t.descuento) tot.push([p.descTipo === '%' ? `Descuento (${numero(p.descValor, 2)}%)` : 'Descuento', '−' + plata(t.descuento)]);
    if (t.recargo) tot.push([`${String(p.recargoEtiqueta || '').trim() || 'Recargo'} (${numero(p.recargo, 2)}%)`, plata(t.recargo)]);
    const cond = [
      ['Validez', `${Math.round(Number(p.validez) || 0)} días, hasta el ${fecha(vence)}`],
      String(p.pago || '').trim() && ['Forma de pago', p.pago.trim()],
      String(p.plazo || '').trim() && ['Plazo estimado', p.plazo.trim()],
    ].filter(Boolean);
    const c = p.cliente || {};
    return `<article class="pdf">
  <header class="pdf-cab">
    <div class="pdf-prof">${logo}<div><h1>${esc(datos.nombre) || 'Presupuesto'}</h1>${lineas}</div></div>
    <div class="pdf-num"><p class="pdf-tit">PRESUPUESTO</p><p class="pdf-cod">N.º ${esc(codigoActual(p))}</p><p>Fecha: ${fecha(f)}</p><p>Válido hasta: ${fecha(vence)}</p></div>
  </header>
  <section class="pdf-cli">
    <p class="pdf-et">Cliente</p>
    <p><strong>${esc(c.nombre) || '—'}</strong></p>
    ${c.tel ? `<p>Tel. ${esc(c.tel)}</p>` : ''}${c.dir ? `<p>${esc(c.dir)}</p>` : ''}
    ${String(p.trabajo || '').trim() ? `<p class="pdf-et pdf-trab">Trabajo</p><p><strong>${esc(p.trabajo.trim())}</strong></p>` : ''}
  </section>
  <table class="pdf-tabla">
    <thead><tr><th scope="col">Descripción</th><th scope="col" class="d">Cant.</th><th scope="col">Unidad</th><th scope="col" class="d">Precio unit.</th><th scope="col" class="d">Subtotal</th></tr></thead>
    <tbody>${filas || '<tr><td colspan="5">Sin ítems</td></tr>'}</tbody>
  </table>
  <div class="pdf-totales">
    ${tot.map(([a, v]) => `<div><span>${esc(a)}</span><span>${esc(v)}</span></div>`).join('')}
    <div class="pdf-total"><span>Total</span><span>${plata(t.total)}</span></div>
  </div>
  <section class="pdf-cond">
    <h2>Condiciones</h2>
    ${cond.map(([a, v]) => `<p><strong>${esc(a)}:</strong> ${esc(v)}</p>`).join('')}
    ${String(p.notas || '').trim() ? `<p>${parrafos(p.notas)}</p>` : ''}
  </section>
  <div class="pdf-firmas">
    <div><span class="pdf-linea"></span><p>Firma y aclaración</p><p><strong>${esc(datos.nombre)}</strong></p></div>
    <div><span class="pdf-linea"></span><p>Conformidad del cliente</p></div>
  </div>
  <footer class="pdf-pie"><img src="icons/glifo-claro.svg" alt="" width="12" height="12">Hecho con presupuestos de pirpinto</footer>
</article>`;
  }
  let timerImp;
  function pintarImpresion(p) { clearTimeout(timerImp); $('#impresion').innerHTML = htmlImpresion(p || b); }
  function pintarImpresionLuego() { clearTimeout(timerImp); timerImp = setTimeout(() => pintarImpresion(), 250); }
  function nombreArchivo(p) {
    return ('Presupuesto ' + codigoActual(p) + (p.cliente && p.cliente.nombre ? ' ' + p.cliente.nombre : '')).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function imprimir(p) {
    pintarImpresion(p);
    const titulo = document.title;
    document.title = nombreArchivo(p || b);
    window.addEventListener('afterprint', () => { document.title = titulo; if (p) pintarImpresion(); }, { once: true });
    try { window.print(); } catch (e) { aviso('No pude abrir la ventana de imprimir'); }
  }
  window.addEventListener('beforeprint', () => { if (!$('#impresion').innerHTML) pintarImpresion(); });

  // ---------- Guardado ----------
  function guardarDatos() { guardar('datos', datos); }
  function guardarCatalogo() { guardar('catalogo', catalogo); guardar('catalogoFecha', catFecha); }
  function guardarHistorial() { guardar('historial', historial); }
  function guardarClientes() { guardar('clientes', clientes); }
  function guardarB(cambio) {
    if (cambio !== false) b.sinGuardar = true;
    guardar('borrador', b);
    pintarCabecera();
    pintarImpresionLuego();
  }
  const aviso = P.aviso;

  function tieneContenido(p) { return !!(p.items.length || String(p.cliente.nombre).trim() || String(p.trabajo).trim()); }
  function hayCambiosSinGuardar() { return tieneContenido(b) && (!b.historialId || b.sinGuardar); }

  function upsertCliente(c) {
    const nombre = String(c.nombre || '').trim(); if (!nombre) return;
    const ex = clientes.find(x => clave(x.nombre) === clave(nombre));
    if (ex) { ex.nombre = nombre; if (String(c.tel || '').trim()) ex.tel = c.tel.trim(); if (String(c.dir || '').trim()) ex.dir = c.dir.trim(); }
    else clientes.push({ id: uid(), nombre, tel: String(c.tel || '').trim(), dir: String(c.dir || '').trim() });
    guardarClientes();
  }

  function validar(p) {
    if (!String(p.cliente.nombre).trim()) return 'Escribí el nombre del cliente';
    if (!p.items.length) return 'Agregá al menos un ítem';
    if (p.items.some(it => !String(it.desc).trim())) return 'Hay un ítem sin descripción';
    return '';
  }

  /** Pasa el borrador al historial (o actualiza el que ya estaba). Devuelve el registro o null. */
  function guardarEnHistorial(silencioso) {
    const err = validar(b);
    if (err) { aviso(err); return null; }
    upsertCliente(b.cliente);
    let rec = b.historialId ? historial.find(x => x.id === b.historialId) : null;
    const nuevo = !rec;
    if (nuevo) {
      const numero = Math.max(1, Math.round(Number(datos.proximo) || 1));
      rec = { id: uid(), numero, codigo: codigoDe(datos.prefijo, numero), fecha: hoyISO(), estado: 'enviado' };
      datos.proximo = numero + 1; guardarDatos();
      historial.unshift(rec);
      b.historialId = rec.id; b.numero = rec.numero; b.codigo = rec.codigo; b.fecha = rec.fecha;
    }
    CAMPOS.forEach(k => { rec[k] = clon(b[k]); });
    rec.total = calcularTotales(b).total;
    rec.actualizado = hoyISO();
    guardarHistorial();
    b.sinGuardar = false;
    guardarB(false);
    pintarClientesSel();
    if (!silencioso) aviso(nuevo ? `Guardado en el historial como ${rec.codigo}` : `${rec.codigo} actualizado en el historial`);
    return rec;
  }

  function buscarEnCatalogo(it) {
    if (it.catId) { const c = catalogo.find(x => x.id === it.catId); if (c) return c; }
    return catalogo.find(x => clave(x.desc) === clave(it.desc)) || null;
  }
  /** Copia de un presupuesto como borrador nuevo, con la fecha de hoy y el próximo número. */
  function duplicar(p, actualizar) {
    const n = borradorNuevo();
    CAMPOS.forEach(k => { if (p[k] !== undefined) n[k] = clon(p[k]); });
    n.items = (n.items || []).map(it => Object.assign({}, it, { id: uid() }));
    let cambiados = 0;
    if (actualizar) n.items.forEach(it => {
      const c = buscarEnCatalogo(it);
      if (c) { it.catId = c.id; if (r2(c.precio) !== r2(it.precio)) { it.precio = r2(c.precio); cambiados++; } }
    });
    n.sinGuardar = true;
    return { borrador: normalizarBorrador(n), cambiados };
  }

  // ---------- Catálogo: aumento de precios ----------
  function alcanceIncluye(it, alcance) {
    if (!alcance || alcance === 'todos') return true;
    const i = alcance.indexOf(':'); const k = alcance.slice(0, i), v = alcance.slice(i + 1);
    if (k === 'tipo') return it.tipo === v;
    if (k === 'cat') return String(it.categoria || '') === v;
    return true;
  }
  function calcularAumento(cat, op) {
    const pct = Number(op.pct) || 0, paso = Number(op.paso) || 0;
    return cat.filter(it => alcanceIncluye(it, op.alcance)).map(it => ({
      id: it.id, desc: it.desc, antes: r2(it.precio),
      despues: Math.max(0, redondear((Number(it.precio) || 0) * (1 + pct / 100), paso)),
    }));
  }
  function aplicarAumento(cambios) {
    const porId = new Map(cambios.map(c => [c.id, c.despues]));
    catalogo.forEach(it => { if (porId.has(it.id)) it.precio = porId.get(it.id); });
    catFecha = hoyISO();
    guardarCatalogo();
    return porId.size;
  }

  // ---------- Catálogo: CSV ----------
  function precioCSV(n) { return String(r2(n)).replace('.', ','); }
  function catalogoACSV(cat) {
    return P.aCSV([['descripción', 'tipo', 'unidad', 'precio', 'categoría']].concat(
      cat.map(it => [it.desc, (TIPOS[it.tipo] || TIPOS.otro).toLowerCase(), it.unidad || '', precioCSV(it.precio), it.categoria || ''])));
  }
  function leerCSV(txt) {
    txt = String(txt || '').replace(/^\ufeff/, '');
    const primera = txt.split(/\r?\n/)[0] || '';
    const sep = primera.includes(';') ? ';' : primera.includes('\t') ? '\t' : ',';
    const filas = []; let fila = [], celda = '', q = false;
    for (let i = 0; i < txt.length; i++) {
      const ch = txt[i];
      if (q) {
        if (ch === '"') { if (txt[i + 1] === '"') { celda += '"'; i++; } else q = false; }
        else celda += ch;
      } else if (ch === '"' && celda === '') q = true;
      else if (ch === sep) { fila.push(celda); celda = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && txt[i + 1] === '\n') i++;
        fila.push(celda); filas.push(fila); fila = []; celda = '';
      } else celda += ch;
    }
    if (celda !== '' || fila.length) { fila.push(celda); filas.push(fila); }
    return filas;
  }
  function tipoDeTexto(s) {
    s = clave(s);
    if (!s) return 'material';
    if (/mano|obra|^m\.?o\.?$|servicio/.test(s)) return 'mano';
    if (/^mat/.test(s)) return 'material';
    return 'otro';
  }
  function importarCatalogo(texto) {
    const filas = leerCSV(texto).filter(f => f.some(c => String(c).trim()));
    if (filas.length && (/^desc/i.test(clave(filas[0][0])) || /precio/i.test(clave(filas[0][3])))) filas.shift();
    let nuevos = 0, actualizados = 0;
    filas.forEach(f => {
      const desc = String(f[0] || '').trim(); if (!desc) return;
      const it = { desc, tipo: tipoDeTexto(f[1]), unidad: String(f[2] || '').trim(), precio: Math.max(0, r2(n0(f[3]))), categoria: String(f[4] || '').trim() };
      const ex = catalogo.find(x => clave(x.desc) === clave(desc));
      if (ex) { Object.assign(ex, it); actualizados++; } else { catalogo.push(Object.assign({ id: uid() }, it)); nuevos++; }
    });
    if (nuevos || actualizados) { catFecha = hoyISO(); guardarCatalogo(); }
    return { nuevos, actualizados };
  }

  // ======================================================================
  // Interfaz: Nuevo
  // ======================================================================
  function pintarCabecera() {
    $('#num-actual').textContent = codigoActual(b);
    let txt;
    if (b.historialId && !b.sinGuardar) txt = `Guardado en el historial el ${fecha(b.fecha)}.`;
    else if (b.historialId) txt = 'Tiene cambios que todavía no pasaste al historial. Se pasan al guardar o compartir.';
    else txt = 'Número provisorio: se confirma cuando lo guardás o lo compartís. Lo que escribís se guarda solo en este celular.';
    $('#estado-borrador').textContent = txt;
    $('#nota-datos').hidden = !!String(datos.nombre).trim();
    const v = sumarDias(b.fecha || hoyISO(), Math.max(0, Math.round(Number(b.validez) || 0)));
    $('#validez-hasta').textContent = 'Vale hasta el ' + fecha(v) + '.';
  }

  function pintarClientesSel() {
    const sel = $('#cli-sel');
    $('#campo-cli-sel').hidden = !clientes.length;
    const orden = clientes.slice().sort((a, c) => clave(a.nombre).localeCompare(clave(c.nombre)));
    sel.innerHTML = '<option value="">Elegí uno o escribí uno nuevo abajo</option>' +
      orden.map(c => `<option value="${esc(c.id)}">${esc(c.nombre)}</option>`).join('');
    const actual = clientes.find(c => clave(c.nombre) === clave(b.cliente.nombre));
    sel.value = actual ? actual.id : '';
  }

  function pintarCamposB() {
    $$('#nuevo [data-b]').forEach(el => {
      const k = el.dataset.b, v = b[k];
      if (el.hasAttribute('data-num')) el.value = enCampo(v, true);
      else if (el.hasAttribute('data-entero')) el.value = String(Math.round(Number(v) || 0));
      else el.value = v == null ? '' : v;
    });
    $$('#nuevo [data-cli]').forEach(el => { el.value = b.cliente[el.dataset.cli] || ''; });
    pintarDescUnidad();
  }
  function pintarDescUnidad() {
    const pesos = b.descTipo === '$';
    $('#desc-envoltura').className = pesos ? 'con-prefijo' : 'con-sufijo';
    $('#desc-unidad').textContent = pesos ? '$' : '%';
  }

  function htmlItem(it) {
    const libre = !buscarEnCatalogo(it);
    const nom = esc(it.desc || 'ítem sin descripción');
    return `<div class="item" data-id="${esc(it.id)}">
      <label class="sr" for="d-${esc(it.id)}">Descripción</label>
      <input id="d-${esc(it.id)}" data-c="desc" value="${esc(it.desc)}" placeholder="Descripción del ítem" autocomplete="off" maxlength="160">
      <div class="item-fila">
        <label class="mini"><span>Cantidad</span><input data-c="cant" inputmode="decimal" value="${esc(enCampo(it.cant))}" autocomplete="off"></label>
        <label class="mini"><span>Unidad</span><input data-c="unidad" list="unidades" value="${esc(it.unidad)}" autocomplete="off" maxlength="20"></label>
        <label class="mini precio"><span>Precio unitario</span><div class="con-prefijo"><i>$</i><input data-c="precio" inputmode="decimal" value="${esc(enCampo(it.precio, true))}" placeholder="0" autocomplete="off"></div></label>
      </div>
      <div class="item-pie">
        <select data-c="tipo" aria-label="Tipo de ${nom}">${ORDEN_TIPOS.map(t => `<option value="${t}"${it.tipo === t ? ' selected' : ''}>${TIPOS[t]}</option>`).join('')}</select>
        <span class="item-sub num" aria-label="Subtotal">${plata(subItem(it))}</span>
        <button class="icono-btn" type="button" data-quitar aria-label="Quitar ${nom}">${ICONOS.borrar}</button>
      </div>
      ${libre ? `<button class="btn sec chico al-cat" type="button" data-a-cat>${ICONOS.mas}Guardar en el catálogo</button>` : ''}
    </div>`;
  }
  function pintarItems() {
    $('#items').innerHTML = b.items.length ? b.items.map(htmlItem).join('')
      : '<p class="vacio">Todavía no agregaste ítems. Buscalos en tu catálogo o agregá uno libre.</p>';
  }

  function pintarTotales() {
    const t = calcularTotales(b);
    const f = [['Materiales', t.material], ['Mano de obra', t.mano]];
    if (t.otro) f.push(['Otros', t.otro]);
    f.push(['Subtotal', t.subtotal]);
    let html = f.map(([a, v]) => `<div class="tot-fila"><span>${a}</span><span class="num">${plata(v)}</span></div>`).join('');
    if (t.descuento) html += `<div class="tot-fila"><span>Descuento${b.descTipo === '%' ? ' (' + numero(b.descValor, 2) + '%)' : ''}</span><span class="num">−${plata(t.descuento)}</span></div>`;
    if (t.recargo) html += `<div class="tot-fila"><span>${esc(String(b.recargoEtiqueta || '').trim() || 'Recargo')} (${numero(b.recargo, 2)}%)</span><span class="num">${plata(t.recargo)}</span></div>`;
    html += `<div class="tot-fila total"><span>Total</span><strong class="num" id="total-final">${plata(t.total)}</strong></div>`;
    $('#totales').innerHTML = html;
  }

  function buscarCat(q) {
    const pals = clave(q).split(' ').filter(Boolean);
    if (!pals.length) return [];
    return catalogo.filter(it => { const t = clave(it.desc + ' ' + (it.categoria || '') + ' ' + TIPOS[it.tipo]); return pals.every(p => t.includes(p)); }).slice(0, 8);
  }
  function pintarBusqueda() {
    const q = $('#buscar-cat').value;
    const ul = $('#res-cat');
    if (!String(q).trim()) {
      ul.innerHTML = catalogo.length ? '' : '<li><p class="ayuda sin-cat">Cargá tus materiales y tu mano de obra en <a href="#catalogo">Catálogo</a> para agregarlos con un toque.</p></li>';
      return;
    }
    const r = buscarCat(q);
    ul.innerHTML = r.length ? r.map(it => `<li><button type="button" class="res" data-agregar="${esc(it.id)}">${ICONOS.mas}<span class="crece">${esc(it.desc)}<span class="sub">${TIPOS[it.tipo] || ''}${it.unidad ? ' · por ' + esc(it.unidad) : ''}</span></span><span class="num">${plata(it.precio)}</span></button></li>`).join('')
      : `<li class="sin-res"><span class="ayuda">No está en tu catálogo.</span><button type="button" class="btn sec chico" data-libre>Agregarlo como ítem libre</button></li>`;
  }

  function agregarItem(it, enfocar) {
    const nuevo = Object.assign({ id: uid(), desc: '', tipo: 'material', cant: 1, unidad: '', precio: 0 }, it);
    b.items.push(nuevo);
    pintarItems(); pintarTotales(); guardarB();
    if (enfocar) { const el = $(`#items .item[data-id="${nuevo.id}"] input[data-c=desc]`); if (el) el.focus(); }
    return nuevo;
  }
  function agregarDeCatalogo(id) {
    const c = catalogo.find(x => x.id === id); if (!c) return null;
    const it = agregarItem({ desc: c.desc, tipo: c.tipo, unidad: c.unidad, precio: r2(c.precio), catId: c.id });
    aviso('Agregado: ' + c.desc);
    return it;
  }

  function cargarBorrador(nb) {
    b = normalizarBorrador(nb);
    guardar('borrador', b);
    $('#buscar-cat').value = '';
    pintarNuevo();
  }
  function pintarNuevo() {
    pintarCamposB(); pintarClientesSel(); pintarItems(); pintarTotales(); pintarBusqueda(); pintarCabecera(); pintarImpresion();
  }

  // Eventos de Nuevo
  $('#nuevo').addEventListener('input', e => {
    const el = e.target;
    if (el.dataset.b) {
      const k = el.dataset.b;
      if (el.hasAttribute('data-num')) b[k] = Math.max(0, n0(el.value));
      else if (el.hasAttribute('data-entero')) b[k] = Math.max(0, Math.round(n0(el.value)));
      else b[k] = el.value;
      if (k === 'recargoEtiqueta') { datos.recargoEtiqueta = el.value; guardarDatos(); }
      if (k === 'descTipo') pintarDescUnidad();
      pintarTotales(); guardarB();
    } else if (el.dataset.cli) {
      b.cliente[el.dataset.cli] = el.value;
      if (el.dataset.cli === 'nombre') { const c = clientes.find(x => clave(x.nombre) === clave(el.value)); $('#cli-sel').value = c ? c.id : ''; }
      guardarB();
    } else if (el.dataset.c) {
      const fila = el.closest('.item'); const it = fila && b.items.find(x => x.id === fila.dataset.id); if (!it) return;
      const k = el.dataset.c;
      if (k === 'cant' || k === 'precio') it[k] = Math.max(0, n0(el.value));
      else it[k] = el.value;
      fila.querySelector('.item-sub').textContent = plata(subItem(it));
      pintarTotales(); guardarB();
    }
  });
  $('#nuevo').addEventListener('change', e => {
    const el = e.target;
    if (el.dataset.b === 'descTipo' || el.dataset.c === 'tipo') return; // ya lo maneja input
    if (el.dataset.cli === 'nombre') {
      const c = clientes.find(x => clave(x.nombre) === clave(el.value));
      if (c) { if (!String(b.cliente.tel).trim()) b.cliente.tel = c.tel || ''; if (!String(b.cliente.dir).trim()) b.cliente.dir = c.dir || ''; pintarCamposB(); guardarB(); }
    }
  });
  // Los <select> disparan change (no siempre input): lo unificamos.
  $$('#nuevo select[data-b]').forEach(s => s.addEventListener('change', () => s.dispatchEvent(new Event('input', { bubbles: true }))));
  $('#items').addEventListener('change', e => { if (e.target.dataset.c === 'tipo') e.target.dispatchEvent(new Event('input', { bubbles: true })); });

  $('#cli-sel').addEventListener('change', e => {
    const c = clientes.find(x => x.id === e.target.value); if (!c) return;
    b.cliente = { nombre: c.nombre, tel: c.tel || '', dir: c.dir || '' };
    pintarCamposB(); guardarB();
  });
  $('#buscar-cat').addEventListener('input', pintarBusqueda);
  $('#res-cat').addEventListener('click', e => {
    const a = e.target.closest('[data-agregar]');
    if (a) { agregarDeCatalogo(a.dataset.agregar); return; }
    if (e.target.closest('[data-libre]')) {
      agregarItem({ desc: $('#buscar-cat').value.trim() }, false);
      $('#buscar-cat').value = ''; pintarBusqueda();
      const ult = $('#items .item:last-child input[data-c=precio]'); if (ult) ult.focus();
    }
  });
  $('#items').addEventListener('click', e => {
    const fila = e.target.closest('.item'); if (!fila) return;
    const it = b.items.find(x => x.id === fila.dataset.id); if (!it) return;
    if (e.target.closest('[data-quitar]')) {
      b.items = b.items.filter(x => x !== it);
      pintarItems(); pintarTotales(); guardarB();
      aviso('Ítem quitado');
    } else if (e.target.closest('[data-a-cat]')) {
      if (!String(it.desc).trim()) { aviso('Escribí la descripción primero'); return; }
      const c = { id: uid(), desc: it.desc.trim(), tipo: it.tipo, unidad: it.unidad, precio: r2(it.precio), categoria: '' };
      catalogo.push(c); it.catId = c.id; guardarCatalogo();
      pintarItems(); guardarB(); pintarCatalogo();
      aviso('Guardado en tu catálogo');
    }
  });
  $('#b-item-libre').innerHTML = ICONOS.mas + 'Agregar ítem libre';
  $('#b-item-libre').addEventListener('click', () => agregarItem({}, true));

  $('#b-nuevo').addEventListener('click', async () => {
    if (hayCambiosSinGuardar() && !await P.confirmar('Lo que estás armando no está en el historial y se va a borrar.', { titulo: 'Empezar otro presupuesto', ok: 'Empezar otro', peligro: true })) return;
    cargarBorrador(borradorNuevo());
    window.scrollTo(0, 0);
  });

  async function verPDF() {
    if (!guardarEnHistorial(true)) return;
    if (datos.avisoPDF !== false) {
      const r = await new Promise(res => {
        const d = P.abrirDialogo(`<div class="dlg-cuerpo"><h2>Guardar como PDF</h2>
          <p>Se abre la ventana de imprimir. En <strong>Impresora</strong> o <strong>Destino</strong> elegí <strong>Guardar como PDF</strong> y tocá Guardar.</p>
          <p class="ayuda">Después mandá el mensaje por WhatsApp y adjuntá el PDF que guardaste.</p>
          <label class="check"><input type="checkbox" id="no-mas"> No volver a mostrar este aviso</label>
          <div class="acciones"><button class="btn sec" type="button" data-v="no">Cancelar</button><button class="btn" type="button" data-v="si">Abrir</button></div></div>`,
          () => res(d._v === 'si' ? { no: d.querySelector('#no-mas').checked } : null));
        d.addEventListener('click', ev => { const x = ev.target.closest('[data-v]'); if (x) { d._v = x.dataset.v; d.close(x.dataset.v); } });
      });
      if (!r) return;
      if (r.no) { datos.avisoPDF = false; guardarDatos(); }
    }
    imprimir();
  }
  $('#b-pdf').innerHTML = ICONOS.imprimir + 'Ver PDF';
  $('#b-pdf').addEventListener('click', verPDF);
  $('#b-wa').innerHTML = ICONOS.whatsapp + 'Mandar por WhatsApp';
  $('#b-wa').addEventListener('click', () => { if (guardarEnHistorial(true)) P.abrirWhatsapp(textoWhatsapp(b), telWhatsapp(b.cliente.tel)); });
  $('#b-copiar').innerHTML = ICONOS.copiar + 'Copiar texto';
  $('#b-copiar').addEventListener('click', () => { if (guardarEnHistorial(true)) P.copiar(textoWhatsapp(b)); });
  $('#b-guardar').addEventListener('click', () => guardarEnHistorial());

  // ======================================================================
  // Interfaz: Catálogo
  // ======================================================================
  function categorias() { return Array.from(new Set(catalogo.map(it => String(it.categoria || '').trim()).filter(Boolean))).sort((a, c) => clave(a).localeCompare(clave(c))); }
  function pintarCatalogo() {
    $('#cat-fecha').textContent = catFecha ? 'Precios actualizados el ' + fechaCorta(catFecha) : 'Todavía no actualizaste los precios';
    $('#cat-fecha').className = 'etiqueta' + (catFecha && P.diasEntre(catFecha, hoyISO()) > 30 ? ' aviso' : '');
    const cats = categorias();
    $('#categorias').innerHTML = cats.map(c => `<option value="${esc(c)}">`).join('');
    const sel = $('#filtro-cat'); const elegido = sel.value;
    sel.innerHTML = '<option value="">Todas</option>' + cats.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('') + (catalogo.some(it => !String(it.categoria || '').trim()) && cats.length ? '<option value="-">Sin categoría</option>' : '');
    sel.value = Array.from(sel.options).some(o => o.value === elegido) ? elegido : '';
    sel.closest('.campo').hidden = !cats.length;

    const pals = clave($('#buscar-catalogo').value).split(' ').filter(Boolean);
    const filtro = sel.value;
    const lista = catalogo.filter(it => {
      const cat = String(it.categoria || '').trim();
      if (filtro === '-' ? cat : (filtro && cat !== filtro)) return false;
      const t = clave(it.desc + ' ' + cat + ' ' + TIPOS[it.tipo]);
      return pals.every(p => t.includes(p));
    });
    const cont = $('#lista-cat');
    if (!catalogo.length) { cont.innerHTML = '<p class="vacio">Tu catálogo está vacío. Tocá "Agregar ítem" o importá una planilla.</p>'; return; }
    if (!lista.length) { cont.innerHTML = '<p class="vacio">No hay ítems que coincidan con la búsqueda.</p>'; return; }
    const grupos = new Map();
    lista.slice().sort((a, c) => clave(a.desc).localeCompare(clave(c.desc))).forEach(it => {
      const k = String(it.categoria || '').trim(); if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(it);
    });
    const claves = Array.from(grupos.keys()).sort((a, c) => (a ? 0 : 1) - (c ? 0 : 1) || clave(a).localeCompare(clave(c)));
    cont.innerHTML = claves.map(k => (cats.length ? `<h3 class="cat-grupo">${esc(k || 'Sin categoría')}</h3>` : '') +
      `<ul class="lista">${grupos.get(k).map(it => `<li data-id="${esc(it.id)}"><div class="crece"><strong>${esc(it.desc)}</strong><span class="sub">${TIPOS[it.tipo] || TIPOS.otro}${it.unidad ? ' · por ' + esc(it.unidad) : ''}</span></div>
        <span class="num precio-cat">${plata(it.precio)}</span>
        <button class="icono-btn" type="button" data-editar aria-label="Editar ${esc(it.desc)}">${ICONOS.editar}</button>
        <button class="icono-btn" type="button" data-borrar aria-label="Borrar ${esc(it.desc)}">${ICONOS.borrar}</button></li>`).join('')}</ul>`).join('');
  }

  function editarItemCat(it) {
    const nuevo = !it;
    it = it || { desc: '', tipo: 'material', unidad: 'u', precio: 0, categoria: '' };
    return new Promise(res => {
      const d = P.abrirDialogo(`<form class="dlg-cuerpo" novalidate><h2>${nuevo ? 'Agregar al catálogo' : 'Editar ítem'}</h2>
        <label class="campo"><span>Descripción</span><input name="desc" value="${esc(it.desc)}" autocomplete="off" maxlength="160" placeholder="Ej.: Cable unipolar 2,5 mm"></label>
        <div class="fila-2">
          <label class="campo"><span>Tipo</span><select name="tipo">${ORDEN_TIPOS.map(t => `<option value="${t}"${it.tipo === t ? ' selected' : ''}>${TIPOS[t]}</option>`).join('')}</select></label>
          <label class="campo"><span>Unidad</span><input name="unidad" list="unidades" value="${esc(it.unidad)}" autocomplete="off" maxlength="20"></label>
        </div>
        <div class="fila-2">
          <label class="campo"><span>Precio</span><div class="con-prefijo"><i>$</i><input name="precio" inputmode="decimal" value="${esc(enCampo(it.precio, true))}" autocomplete="off" placeholder="0"></div></label>
          <label class="campo"><span>Categoría (opcional)</span><input name="categoria" list="categorias" value="${esc(it.categoria || '')}" autocomplete="off" maxlength="40"></label>
        </div>
        <p class="ayuda error-dlg" role="alert"></p>
        <div class="acciones"><button class="btn sec" type="button" data-v="no">Cancelar</button><button class="btn" type="submit">Guardar</button></div></form>`,
        () => res(d._r || null));
      const f = d.querySelector('form');
      d.addEventListener('click', ev => { if (ev.target.closest('[data-v=no]')) d.close('no'); });
      f.addEventListener('submit', ev => {
        ev.preventDefault();
        const el = f.elements; const desc = el.desc.value.trim();
        if (!desc) { d.querySelector('.error-dlg').textContent = 'Escribí la descripción.'; el.desc.focus(); return; }
        d._r = { desc, tipo: el.tipo.value, unidad: el.unidad.value.trim(), precio: Math.max(0, r2(n0(el.precio.value))), categoria: el.categoria.value.trim() };
        d.close('si');
      });
      f.elements.desc.focus();
    });
  }

  $('#b-cat-agregar').innerHTML = ICONOS.mas + 'Agregar ítem';
  $('#b-cat-agregar').addEventListener('click', async () => {
    const r = await editarItemCat(null); if (!r) return;
    catalogo.push(Object.assign({ id: uid() }, r)); guardarCatalogo(); pintarCatalogo(); pintarBusqueda();
    aviso('Agregado al catálogo');
  });
  $('#lista-cat').addEventListener('click', async e => {
    const li = e.target.closest('li[data-id]'); if (!li) return;
    const it = catalogo.find(x => x.id === li.dataset.id); if (!it) return;
    if (e.target.closest('[data-editar]')) {
      const r = await editarItemCat(it); if (!r) return;
      Object.assign(it, r); guardarCatalogo(); pintarCatalogo(); pintarItems();
    } else if (e.target.closest('[data-borrar]')) {
      if (!await P.confirmar(`Vas a borrar "${it.desc}" de tu catálogo. Los presupuestos que ya hiciste no cambian.`, { titulo: 'Borrar del catálogo', ok: 'Borrar', peligro: true })) return;
      catalogo = catalogo.filter(x => x !== it); guardarCatalogo(); pintarCatalogo(); pintarItems(); pintarBusqueda();
    }
  });
  $('#buscar-catalogo').addEventListener('input', pintarCatalogo);
  $('#filtro-cat').addEventListener('change', pintarCatalogo);

  function htmlVistaPrevia(cambios) {
    if (!cambios.length) return '<p class="vacio">No hay ítems para actualizar.</p>';
    return `<p class="ayuda">Se actualizan ${cambios.length} ${cambios.length === 1 ? 'precio' : 'precios'}.</p><div class="scroll vista-previa"><table><thead><tr><th scope="col">Ítem</th><th scope="col" class="d">Antes</th><th scope="col" class="d">Después</th></tr></thead><tbody>` +
      cambios.map(c => `<tr><td>${esc(c.desc)}</td><td class="d">${plata(c.antes)}</td><td class="d"><strong>${plata(c.despues)}</strong></td></tr>`).join('') + '</tbody></table></div>';
  }
  $('#b-cat-aumento').addEventListener('click', () => {
    if (!catalogo.length) { aviso('Primero cargá ítems en tu catálogo'); return; }
    const cats = categorias();
    const d = P.abrirDialogo(`<form class="dlg-cuerpo" novalidate><h2>Actualizar precios</h2>
      <div class="fila-2">
        <label class="campo"><span>Aumento</span><div class="con-sufijo"><input name="pct" inputmode="decimal" autocomplete="off" placeholder="10"><i>%</i></div></label>
        <label class="campo"><span>Redondear para arriba</span><select name="paso"><option value="0">Sin redondear</option><option value="1">A $1</option><option value="10" selected>A $10</option><option value="100">A $100</option></select></label>
      </div>
      <label class="campo"><span>A qué ítems</span><select name="alcance"><option value="todos">Todos</option><option value="tipo:material">Solo materiales</option><option value="tipo:mano">Solo mano de obra</option><option value="tipo:otro">Solo otros</option>${cats.map(c => `<option value="cat:${esc(c)}">Categoría: ${esc(c)}</option>`).join('')}</select></label>
      <p class="ayuda">Para bajar precios, poné un número negativo (por ejemplo −5).</p>
      <div id="vista-aumento"></div>
      <div class="acciones"><button class="btn sec" type="button" data-v="no">Cancelar</button><button class="btn" type="submit" id="b-aplicar" disabled>Actualizar</button></div></form>`);
    const f = d.querySelector('form');
    const leerOp = () => ({ pct: num(f.elements.pct.value.replace('−', '-')), paso: Number(f.elements.paso.value), alcance: f.elements.alcance.value });
    const refrescar = () => {
      const op = leerOp();
      const valido = !isNaN(op.pct) && op.pct !== 0 && op.pct > -100;
      const cambios = valido ? calcularAumento(catalogo, op) : [];
      d.querySelector('#vista-aumento').innerHTML = valido ? htmlVistaPrevia(cambios) : '<p class="ayuda">Escribí el porcentaje para ver cómo quedan los precios.</p>';
      const btn = d.querySelector('#b-aplicar');
      btn.disabled = !cambios.length;
      btn.textContent = cambios.length ? `Actualizar ${cambios.length} ${cambios.length === 1 ? 'precio' : 'precios'}` : 'Actualizar';
      return cambios;
    };
    f.addEventListener('input', refrescar); f.addEventListener('change', refrescar);
    d.addEventListener('click', ev => { if (ev.target.closest('[data-v=no]')) d.close('no'); });
    f.addEventListener('submit', ev => {
      ev.preventDefault();
      const cambios = refrescar(); if (!cambios.length) return;
      const n = aplicarAumento(cambios); d.close('si');
      pintarCatalogo(); pintarBusqueda();
      aviso(`Listo, ${n} ${n === 1 ? 'precio actualizado' : 'precios actualizados'}`);
    });
    refrescar(); f.elements.pct.focus();
  });

  $('#b-cat-exportar').innerHTML = ICONOS.bajar + 'Exportar CSV';
  $('#b-cat-exportar').addEventListener('click', () => {
    if (!catalogo.length) { aviso('Tu catálogo está vacío'); return; }
    P.descargar(`catalogo-presupuestos-${hoyISO()}.csv`, catalogoACSV(catalogo), 'text/csv;charset=utf-8');
  });
  $('#b-cat-importar').innerHTML = ICONOS.subir + 'Importar CSV';
  $('#b-cat-importar').addEventListener('click', async () => {
    const f = await P.leerArchivo('.csv,text/csv,text/plain'); if (!f) return;
    let txt; try { txt = await P.archivoATexto(f); } catch (e) { aviso('No pude leer el archivo'); return; }
    const r = importarCatalogo(txt);
    pintarCatalogo(); pintarBusqueda();
    aviso(r.nuevos || r.actualizados ? `Listo: ${r.nuevos} nuevos y ${r.actualizados} actualizados` : 'No encontré ítems en ese archivo');
  });

  // ======================================================================
  // Interfaz: Historial
  // ======================================================================
  function resumenHistorial(hoy) {
    hoy = hoy || hoyISO();
    const mes = hoy.slice(0, 7);
    const delMes = historial.filter(p => String(p.fecha || '').slice(0, 7) === mes);
    const acept = delMes.filter(p => p.estado === 'aceptado');
    return {
      enviadosMes: delMes.length,
      aceptadosMes: acept.length,
      sumaAceptadosMes: r2(acept.reduce((s, p) => s + (Number(p.total) || 0), 0)),
      pendientes: historial.filter(p => estadoDe(p, hoy) === 'enviado').length,
    };
  }
  function pintarHistorial() {
    const r = resumenHistorial();
    $('#hist-resumen').innerHTML = `<div><span>Enviados este mes</span><strong>${r.enviadosMes}</strong></div>
      <div class="destacado"><span>Aceptados este mes</span><strong>${plata(r.sumaAceptadosMes)}</strong><span>${r.aceptadosMes} ${r.aceptadosMes === 1 ? 'presupuesto' : 'presupuestos'}</span></div>
      <div><span>Esperando respuesta</span><strong>${r.pendientes}</strong></div>`;
    const pals = clave($('#buscar-hist').value).split(' ').filter(Boolean);
    const lista = historial.filter(p => { const t = clave([p.codigo, p.cliente && p.cliente.nombre, p.trabajo].join(' ')); return pals.every(x => t.includes(x)); })
      .sort((a, c) => String(c.fecha).localeCompare(String(a.fecha)) || (c.numero || 0) - (a.numero || 0));
    const ul = $('#lista-hist');
    if (!historial.length) { ul.innerHTML = '<li><p class="vacio">Todavía no guardaste presupuestos. Cuando guardes o mandes uno, aparece acá.</p></li>'; return; }
    if (!lista.length) { ul.innerHTML = '<li><p class="vacio">No hay presupuestos que coincidan con la búsqueda.</p></li>'; return; }
    ul.innerHTML = lista.map(p => {
      const est = estadoDe(p);
      const cod = esc(p.codigo);
      return `<li data-id="${esc(p.id)}">
        <div class="crece"><strong>${cod} · ${esc(p.cliente && p.cliente.nombre)}</strong>
          ${p.trabajo ? `<span class="sub">${esc(p.trabajo)}</span>` : ''}
          <span class="sub">${fecha(p.fecha)} · vence ${fecha(venceDe(p))}</span></div>
        <div class="hist-der"><strong class="num">${plata(p.total)}</strong><span class="etiqueta ${CLASE_ESTADO[est]}">${ESTADOS[est]}</span></div>
        <div class="hist-acc">
          <select data-estado aria-label="Estado de ${cod}">${['enviado', 'aceptado', 'rechazado'].map(s => `<option value="${s}"${(p.estado || 'enviado') === s ? ' selected' : ''}>${ESTADOS[s]}</option>`).join('')}</select>
          <button class="btn sec chico" type="button" data-abrir aria-label="Abrir ${cod}">Abrir</button>
          <button class="btn sec chico" type="button" data-duplicar aria-label="Duplicar ${cod}">Duplicar</button>
          <button class="icono-btn" type="button" data-borrar aria-label="Borrar ${cod}">${ICONOS.borrar}</button>
        </div></li>`;
    }).join('');
  }
  function cambiarEstado(id, estado) {
    const p = historial.find(x => x.id === id); if (!p || !ESTADOS[estado] || estado === 'vencido') return;
    p.estado = estado; guardarHistorial(); pintarHistorial();
  }
  $('#buscar-hist').addEventListener('input', pintarHistorial);
  $('#lista-hist').addEventListener('change', e => {
    if (!e.target.matches('[data-estado]')) return;
    cambiarEstado(e.target.closest('li').dataset.id, e.target.value);
    aviso('Estado cambiado');
  });
  $('#lista-hist').addEventListener('click', async e => {
    const li = e.target.closest('li[data-id]'); if (!li) return;
    const p = historial.find(x => x.id === li.dataset.id); if (!p) return;
    if (e.target.closest('[data-abrir]')) {
      if (b.historialId !== p.id && hayCambiosSinGuardar() && !await P.confirmar('Lo que estás armando en Nuevo no está en el historial y se va a reemplazar.', { titulo: 'Abrir ' + p.codigo, ok: 'Abrir' })) return;
      abrir(p);
    } else if (e.target.closest('[data-duplicar]')) {
      const r = await preguntarDuplicar(p); if (!r) return;
      const res = duplicar(p, r.actualizar);
      cargarBorrador(res.borrador);
      P.irA('nuevo');
      aviso(r.actualizar && res.cambiados ? `Copia lista, con ${res.cambiados} ${res.cambiados === 1 ? 'precio actualizado' : 'precios actualizados'}` : 'Copia lista para editar');
    } else if (e.target.closest('[data-borrar]')) {
      if (!await P.confirmar(`Vas a borrar el presupuesto ${p.codigo} de ${p.cliente && p.cliente.nombre || 'sin cliente'}. No se puede deshacer.`, { titulo: 'Borrar presupuesto', ok: 'Borrar', peligro: true })) return;
      borrarDelHistorial(p.id);
    }
  });
  function abrir(p) {
    const nb = clon(p);
    nb.historialId = p.id; nb.sinGuardar = false;
    delete nb.id; delete nb.estado; delete nb.total; delete nb.actualizado;
    cargarBorrador(nb);
    P.irA('nuevo');
  }
  function borrarDelHistorial(id) {
    historial = historial.filter(x => x.id !== id); guardarHistorial();
    if (b.historialId === id) { b.historialId = null; b.codigo = ''; b.numero = null; b.fecha = null; guardarB(); }
    pintarHistorial();
  }
  function preguntarDuplicar(p) {
    const deCat = (p.items || []).filter(it => buscarEnCatalogo(it)).length;
    return new Promise(res => {
      const d = P.abrirDialogo(`<div class="dlg-cuerpo"><h2>Duplicar ${esc(p.codigo)}</h2>
        <p>Se arma una copia con la fecha de hoy y el próximo número (${esc(codigoDe(datos.prefijo, datos.proximo))}).</p>
        ${deCat ? `<label class="check"><input type="checkbox" id="dup-act" checked> Usar los precios de hoy de tu catálogo (${deCat} ${deCat === 1 ? 'ítem' : 'ítems'})</label>` : '<p class="ayuda">Ningún ítem está en tu catálogo, así que se copian los precios como estaban.</p>'}
        ${hayCambiosSinGuardar() ? '<p class="nota">Lo que estás armando en Nuevo no está en el historial y se va a reemplazar.</p>' : ''}
        <div class="acciones"><button class="btn sec" type="button" data-v="no">Cancelar</button><button class="btn" type="button" data-v="si">Duplicar</button></div></div>`,
        () => res(d._v === 'si' ? { actualizar: !!(d.querySelector('#dup-act') && d.querySelector('#dup-act').checked) } : null));
      d.addEventListener('click', ev => { const x = ev.target.closest('[data-v]'); if (x) { d._v = x.dataset.v; d.close(x.dataset.v); } });
    });
  }

  // ======================================================================
  // Interfaz: Mis datos
  // ======================================================================
  function pintarDatos() {
    $$('#datos [data-d]').forEach(el => {
      const v = datos[el.dataset.d];
      if (document.activeElement !== el) el.value = v == null ? '' : v;
    });
    $('#ej-numero').textContent = `El próximo presupuesto va a ser el ${codigoDe(datos.prefijo, datos.proximo)}.`;
    $('#logo-vista').innerHTML = logoValido(datos.logo) ? `<img src="${esc(datos.logo)}" alt="Tu logo">` : '<span class="ayuda">Sin logo</span>';
    $('#b-logo-quitar').hidden = !logoValido(datos.logo);
    pintarClientes();
  }
  function pintarClientes() {
    const ul = $('#lista-clientes');
    const orden = clientes.slice().sort((a, c) => clave(a.nombre).localeCompare(clave(c.nombre)));
    ul.innerHTML = orden.length ? orden.map(c => `<li data-id="${esc(c.id)}"><div class="crece"><strong>${esc(c.nombre)}</strong>${c.tel || c.dir ? `<span class="sub">${esc([c.tel, c.dir].filter(Boolean).join(' · '))}</span>` : ''}</div>
      <button class="icono-btn" type="button" data-borrar aria-label="Borrar a ${esc(c.nombre)} de tus clientes">${ICONOS.borrar}</button></li>`).join('')
      : '<li><p class="vacio">Todavía no hay clientes. Se guardan solos cuando guardás un presupuesto.</p></li>';
  }
  $('#datos').addEventListener('input', e => {
    const k = e.target.dataset.d; if (!k) return;
    if (e.target.hasAttribute('data-entero')) { const n = Math.round(n0(e.target.value)); datos[k] = n > 0 ? n : DATOS_DEF[k]; }
    else datos[k] = e.target.value;
    guardarDatos();
    $('#ej-numero').textContent = `El próximo presupuesto va a ser el ${codigoDe(datos.prefijo, datos.proximo)}.`;
    pintarCabecera(); pintarImpresionLuego();
  });
  $('#datos').addEventListener('change', e => { if (e.target.dataset.d) pintarDatos(); });
  $('#b-logo').innerHTML = ICONOS.imagen + 'Elegir logo';
  $('#b-logo').addEventListener('click', async () => {
    const f = await P.leerArchivo('image/*'); if (!f) return;
    try {
      const url = await P.achicarImagen(f, 400);
      if (!logoValido(url)) throw new Error('formato');
      datos.logo = url; guardarDatos(); pintarDatos(); pintarImpresionLuego(); aviso('Logo guardado');
    } catch (e) { aviso('No pude usar esa imagen. Probá con un PNG o JPG.'); }
  });
  $('#b-logo-quitar').addEventListener('click', () => { datos.logo = ''; guardarDatos(); pintarDatos(); pintarImpresionLuego(); });
  $('#lista-clientes').addEventListener('click', async e => {
    const btn = e.target.closest('[data-borrar]'); if (!btn) return;
    const c = clientes.find(x => x.id === btn.closest('li').dataset.id); if (!c) return;
    if (!await P.confirmar(`Vas a borrar a ${c.nombre} de tus clientes guardados. Sus presupuestos quedan en el historial.`, { titulo: 'Borrar cliente', ok: 'Borrar', peligro: true })) return;
    clientes = clientes.filter(x => x !== c); guardarClientes(); pintarClientes(); pintarClientesSel();
  });

  // ---------- Al cambiar de pestaña ----------
  document.addEventListener('p:pestana', e => {
    if (e.detail === 'catalogo') pintarCatalogo();
    else if (e.detail === 'historial') pintarHistorial();
    else if (e.detail === 'datos') pintarDatos();
    else if (e.detail === 'nuevo') { pintarCabecera(); pintarBusqueda(); }
  });

  pintarNuevo(); pintarCatalogo(); pintarHistorial(); pintarDatos();

  // Para pruebas
  window.Presupuestos = {
    calcularTotales, codigoDe, estadoDe, venceDe, telWhatsapp, textoWhatsapp, htmlImpresion, pintarImpresion,
    calcularAumento, aplicarAumento, catalogoACSV, leerCSV, importarCatalogo, duplicar, guardarEnHistorial,
    resumenHistorial, cambiarEstado, abrir, agregarDeCatalogo, agregarItem, buscarCat, cargarBorrador, borradorNuevo,
    get borrador() { return b; }, get historial() { return historial; }, get catalogo() { return catalogo; },
    set catalogo(v) { catalogo = v; guardarCatalogo(); }, get datos() { return datos; }, get clientes() { return clientes; },
    get catFecha() { return catFecha; },
    refrescar() { pintarNuevo(); pintarCatalogo(); pintarHistorial(); pintarDatos(); },
  };
})();
