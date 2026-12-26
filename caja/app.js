/* Caja de pirpinto: cierre de caja del día. */
(function () {
  'use strict';
  const { $, esc, plata, porcentaje, num, n0, leer, guardar, uid, hoyISO, fecha, fechaDeISO, diasEntre, sumarDias, ICONOS } = P;

  P.iniciar({
    id: 'caja', nombre: 'Caja', version: '1.0.0',
    bajada: 'cuánto te quedó hoy de verdad',
    descripcion: 'Cerrá la caja del día: ventas por medio de cobro, comisiones, gastos, retiros y arqueo. Te dice cuánto te quedó de verdad y si falta o sobra plata.',
    pestanas: [
      { id: 'hoy', nombre: 'Hoy' },
      { id: 'historial', nombre: 'Historial' },
      { id: 'ajustes', nombre: 'Ajustes' },
    ],
  });

  const ARRIBA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 15 6-6 6 6"/></svg>';
  const ABAJO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

  // Comisiones de ejemplo: iProUP, enero 2026 (no aclara si incluyen IVA).
  const EJEMPLO = [
    { nombre: 'Efectivo', tasa: 0, iva: false, activo: true, efectivo: true },
    { nombre: 'Transferencia', tasa: 0, iva: false, activo: true },
    { nombre: 'QR', tasa: 0.8, iva: false, activo: true },
    { nombre: 'Débito', tasa: 1.35, iva: false, activo: true },
    { nombre: 'Crédito', tasa: 6.29, iva: false, activo: true },
  ];
  const ejemplo = () => EJEMPLO.map(m => Object.assign({ id: uid() }, m));

  const ajustes = Object.assign({ negocio: '', medios: null }, leer('ajustes', {}));
  if (!Array.isArray(ajustes.medios) || !ajustes.medios.length) ajustes.medios = ejemplo();
  ajustes.medios.forEach(m => { if (!m.id) m.id = uid(); });
  if (!ajustes.medios.some(m => m.efectivo)) ajustes.medios.unshift({ id: uid(), nombre: 'Efectivo', tasa: 0, iva: false, activo: true, efectivo: true });
  let cierres = leer('cierres', []);
  let borrador = Object.assign(nuevoBorrador(), leer('borrador', {}));
  let mesElegido = null;

  function nuevoBorrador(f, fondo) { return { fecha: f || hoyISO(), fondo: fondo || '', ventas: {}, gastos: [], contado: '' }; }
  function borradorVacio(b) {
    return !Object.values(b.ventas || {}).some(v => n0(v)) && !(b.gastos || []).some(g => n0(g.monto) || String(g.concepto || '').trim()) && !String(b.contado || '').trim();
  }
  // Un formulario sin datos de un día que ya pasó arranca en el día de hoy.
  if (borradorVacio(borrador) && (!borrador.fecha || borrador.fecha < hoyISO())) borrador.fecha = hoyISO();

  function guardarTodo() { guardar('ajustes', ajustes); guardar('borrador', borrador); guardar('cierres', cierres); }

  // ---------- Formato ----------
  const r2 = n => Math.round(n * 100) / 100;
  /** "1.234" si es entero, "1.234,50" si tiene centavos (para los campos). */
  function fmtMonto(n) {
    if (!isFinite(n)) return '';
    const v = r2(n);
    return new Intl.NumberFormat('es-AR', Number.isInteger(v) ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);
  }
  function tasaEfectiva(m) { return (Number(m.tasa) || 0) / 100 * (m.iva ? 1.21 : 1); }
  function tasaTxt(m) { return Number(m.tasa) ? porcentaje(m.tasa) + (m.iva ? ' + IVA' : '') : 'sin comisión'; }
  function diaSemana(iso) { const s = fechaDeISO(iso).toLocaleDateString('es-AR', { weekday: 'long' }); return s.charAt(0).toUpperCase() + s.slice(1); }
  function fechaLinda(iso) { return diaSemana(iso) + ' ' + fecha(iso); }
  function diferenciaTxt(dif) {
    if (dif == null) return 'sin contar';
    if (Math.abs(dif) < 0.005) return 'justo, no sobra ni falta';
    return (dif > 0 ? 'sobran ' : 'faltan ') + plata(Math.abs(dif));
  }
  function diferenciaClase(dif) { return dif == null ? '' : Math.abs(dif) < 0.005 ? 'ok' : dif > 0 ? 'aviso' : 'mal'; }
  function mesTxt(ym) { const [a, m] = ym.split('-').map(Number); return new Date(a, m - 1, 1).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' }); }

  // ---------- Cálculos ----------
  /** Arma el cierre a partir del formulario: ventas y gastos con sus montos, y todos los totales. */
  function armarCierre(b, medios) {
    b = b || borrador; medios = medios || ajustes.medios;
    const ventas = medios.filter(m => m.activo || n0(b.ventas[m.id])).map(m => {
      const monto = r2(n0(b.ventas[m.id]));
      return { medioId: m.id, nombre: m.nombre, tasa: Number(m.tasa) || 0, iva: !!m.iva, efectivo: !!m.efectivo, monto, comision: r2(monto * tasaEfectiva(m)) };
    }).filter(v => v.monto);
    const gastos = (b.gastos || []).map(g => ({
      concepto: String(g.concepto || '').trim(), tipo: g.tipo === 'retiro' ? 'retiro' : 'gasto', efectivo: g.efectivo !== false, monto: r2(n0(g.monto)),
    })).filter(g => g.monto);
    const suma = (arr, f) => r2(arr.reduce((s, x) => s + (f ? (f(x) ? x.monto : 0) : x.monto), 0));
    const fondo = r2(n0(b.fondo));
    const vendido = suma(ventas);
    const ventasEfectivo = suma(ventas, v => v.efectivo);
    const comisiones = r2(ventas.reduce((s, v) => s + v.comision, 0));
    const neto = r2(vendido - comisiones);
    const soloGastos = gastos.filter(g => g.tipo === 'gasto'), retiros = gastos.filter(g => g.tipo === 'retiro');
    const totalGastos = suma(soloGastos), gastosEfectivo = suma(soloGastos, g => g.efectivo);
    const totalRetiros = suma(retiros), retirosEfectivo = suma(retiros, g => g.efectivo);
    const esperado = r2(fondo + ventasEfectivo - gastosEfectivo - retirosEfectivo);
    const contadoTxt = String(b.contado == null ? '' : b.contado).trim();
    const contado = contadoTxt && !isNaN(num(contadoTxt)) ? r2(num(contadoTxt)) : null;
    const diferencia = contado == null ? null : r2(contado - esperado);
    const resultado = r2(neto - totalGastos);
    return {
      fecha: b.fecha || hoyISO(), fondo, ventas, gastos, contado,
      totales: { vendido, ventasEfectivo, comisiones, neto, gastos: totalGastos, gastosEfectivo, retiros: totalRetiros, retirosEfectivo, esperado, diferencia, resultado },
    };
  }

  /** Guarda un cierre en el historial (reemplaza si ya hay uno de esa fecha) y prepara el día siguiente. */
  function guardarCierre(c, retiroAlCerrar) {
    const base = c.contado != null ? c.contado : c.totales.esperado;
    const retiro = Math.min(Math.max(0, r2(Number(retiroAlCerrar) || 0)), Math.max(0, base));
    const cierre = Object.assign({ id: uid(), guardado: Date.now(), negocio: ajustes.negocio }, c, {
      retiroAlCerrar: retiro, fondoSiguiente: r2(Math.max(0, base - retiro)),
    });
    const previo = cierres.find(x => x.fecha === c.fecha);
    if (previo) cierre.id = previo.id;
    cierres = cierres.filter(x => x.fecha !== c.fecha).concat(cierre).sort((a, b) => a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0);
    borrador = nuevoBorrador(sumarDias(c.fecha, 1), cierre.fondoSiguiente ? fmtMonto(cierre.fondoSiguiente) : '');
    mesElegido = c.fecha.slice(0, 7);
    guardarTodo();
    return cierre;
  }
  function borrarCierre(id) { cierres = cierres.filter(c => c.id !== id); guardarTodo(); }

  function totalesDe(lista) {
    const t = { dias: lista.length, vendido: 0, comisiones: 0, neto: 0, gastos: 0, retiros: 0, resultado: 0, diferencias: 0, contados: 0 };
    lista.forEach(c => {
      ['vendido', 'comisiones', 'neto', 'gastos', 'retiros', 'resultado'].forEach(k => { t[k] += c.totales[k] || 0; });
      if (c.totales.diferencia != null) { t.diferencias += c.totales.diferencia; t.contados++; }
    });
    Object.keys(t).forEach(k => { t[k] = r2(t[k]); });
    return t;
  }
  function cierresDelMes(ym) { return ym ? cierres.filter(c => c.fecha.slice(0, 7) === ym) : cierres.slice(); }

  // ---------- Textos ----------
  function textoCierre(c, negocio) {
    negocio = negocio == null ? (c.negocio || ajustes.negocio) : negocio;
    const t = c.totales;
    const L = [`*Cierre de caja${negocio ? ' · ' + negocio : ''}*`, fechaLinda(c.fecha), '', '*Ventas*'];
    if (c.ventas.length) c.ventas.forEach(v => L.push(`${v.nombre}: ${plata(v.monto)}`));
    else L.push('Sin ventas cargadas');
    L.push(`Total vendido: ${plata(t.vendido)}`);
    const conCom = c.ventas.filter(v => v.comision);
    if (conCom.length) {
      L.push('', '*Comisiones*');
      conCom.forEach(v => L.push(`${v.nombre} (${tasaTxt(v)}): ${plata(v.comision)}`));
      L.push(`Total comisiones: ${plata(t.comisiones)}`);
    }
    L.push(`Neto después de comisiones: ${plata(t.neto)}`);
    const linea = g => `${g.concepto || (g.tipo === 'retiro' ? 'Retiro' : 'Gasto')}: ${plata(g.monto)}${g.efectivo ? ' (de la caja)' : ''}`;
    const gs = c.gastos.filter(g => g.tipo === 'gasto'), rs = c.gastos.filter(g => g.tipo === 'retiro');
    if (gs.length) { L.push('', '*Gastos*'); gs.forEach(g => L.push(linea(g))); L.push(`Total gastos: ${plata(t.gastos)}`); }
    if (rs.length) { L.push('', '*Retiros*'); rs.forEach(g => L.push(linea(g))); L.push(`Total retiros: ${plata(t.retiros)}`); }
    L.push('', `*Resultado del día: ${plata(t.resultado)}*`);
    L.push('', '*Arqueo*', `Fondo inicial: ${plata(c.fondo)}`, `Efectivo esperado: ${plata(t.esperado)}`);
    if (c.contado != null) L.push(`Efectivo contado: ${plata(c.contado)}`);
    L.push(`Diferencia: ${diferenciaTxt(t.diferencia)}`);
    if (c.retiroAlCerrar) L.push(`Al cerrar se sacaron ${plata(c.retiroAlCerrar)} y quedaron ${plata(c.fondoSiguiente)} de fondo`);
    else if (c.fondoSiguiente != null) L.push(`Quedaron ${plata(c.fondoSiguiente)} de fondo`);
    L.push('', 'Hecho con Caja de pirpinto');
    return L.join('\n');
  }

  function csvHistorial(lista) {
    lista = (lista || cierres).slice().sort((a, b) => a.fecha < b.fecha ? -1 : 1);
    const nombres = [];
    lista.forEach(c => c.ventas.forEach(v => { if (!nombres.includes(v.nombre)) nombres.push(v.nombre); }));
    const n = x => x == null ? '' : r2(x).toFixed(2).replace('.', ',');
    const filas = [['Fecha', ...nombres.map(x => 'Ventas ' + x), 'Total vendido', 'Comisiones', 'Neto', 'Gastos', 'Retiros', 'Resultado', 'Fondo inicial', 'Efectivo esperado', 'Efectivo contado', 'Diferencia', 'Sacado al cerrar', 'Fondo siguiente']];
    lista.forEach(c => {
      const t = c.totales;
      filas.push([fecha(c.fecha), ...nombres.map(x => n(c.ventas.filter(v => v.nombre === x).reduce((s, v) => s + v.monto, 0))),
        n(t.vendido), n(t.comisiones), n(t.neto), n(t.gastos), n(t.retiros), n(t.resultado), n(c.fondo), n(t.esperado), n(c.contado), n(t.diferencia), n(c.retiroAlCerrar || 0), n(c.fondoSiguiente)]);
    });
    return P.aCSV(filas);
  }

  // ---------- Pintar: Hoy ----------
  function pintarFormulario() {
    $('#h-fecha').value = borrador.fecha;
    $('#h-fondo').value = borrador.fondo;
    $('#h-contado').value = borrador.contado;
    pintarVentas(); pintarGastos(); actualizar();
  }
  function pintarVentas() {
    const medios = ajustes.medios.filter(m => m.activo || n0(borrador.ventas[m.id]));
    $('#ventas').innerHTML = medios.length ? medios.map(m => `
      <div class="venta">
        <label for="v-${esc(m.id)}"><strong>${esc(m.nombre)}</strong><small>${m.efectivo ? 'Entra a la caja' : Number(m.tasa) ? 'Comisión ' + esc(tasaTxt(m)) : 'Sin comisión'}</small></label>
        <div class="con-prefijo"><i>$</i><input id="v-${esc(m.id)}" class="monto" data-medio="${esc(m.id)}" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(borrador.ventas[m.id] || '')}"></div>
        <small class="v-com" id="vc-${esc(m.id)}"></small>
      </div>`).join('') : '<p class="vacio">No tenés medios de cobro activos. Activalos en Ajustes.</p>';
  }
  function pintarGastos() {
    $('#gastos').innerHTML = borrador.gastos.length ? borrador.gastos.map(g => `
      <li class="gasto" data-id="${esc(g.id)}">
        <label class="g-tipo"><span class="sr">Tipo</span><select data-c="tipo"><option value="gasto" ${g.tipo !== 'retiro' ? 'selected' : ''}>Gasto</option><option value="retiro" ${g.tipo === 'retiro' ? 'selected' : ''}>Retiro</option></select></label>
        <label class="g-concepto"><span class="sr">Concepto</span><input data-c="concepto" value="${esc(g.concepto)}" placeholder="${g.tipo === 'retiro' ? 'Ej.: retiro del dueño' : 'Ej.: proveedor de pan'}" autocomplete="off"></label>
        <label class="g-monto"><span class="sr">Monto</span><div class="con-prefijo"><i>$</i><input data-c="monto" class="monto" inputmode="decimal" value="${esc(g.monto)}" placeholder="0" autocomplete="off"></div></label>
        <label class="check g-caja"><input type="checkbox" data-c="efectivo" ${g.efectivo !== false ? 'checked' : ''}>Salió de la caja</label>
        <button class="icono-btn g-borrar" type="button" data-borrar aria-label="Borrar ${g.tipo === 'retiro' ? 'retiro' : 'gasto'} ${esc(g.concepto)}">${ICONOS.borrar}</button>
      </li>`).join('') : '<li><p class="vacio">Sin gastos ni retiros por ahora.</p></li>';
  }
  /** Actualiza totales, arqueo y resumen sin volver a dibujar los campos. */
  function actualizar() {
    const c = armarCierre();
    const t = c.totales;
    ajustes.medios.forEach(m => {
      const el = document.getElementById('vc-' + m.id); if (!el) return;
      const v = c.ventas.find(x => x.medioId === m.id);
      el.textContent = v && v.comision ? `Comisión ${plata(v.comision)} · te queda ${plata(v.monto - v.comision)}` : '';
    });
    $('#t-vendido').textContent = plata(t.vendido);
    const hoy = hoyISO(); const dd = diasEntre(hoy, borrador.fecha || hoy);
    $('#dia-nombre').textContent = dd === 0 ? 'Hoy' : dd === 1 ? 'Mañana' : dd === -1 ? 'Ayer' : borrador.fecha ? diaSemana(borrador.fecha) : '';
    const dif = t.diferencia;
    $('#arqueo').innerHTML = `
      <table><tbody>
        <tr><td>Fondo inicial</td><td class="d">${plata(c.fondo)}</td></tr>
        <tr><td>+ Ventas en efectivo</td><td class="d">${plata(t.ventasEfectivo)}</td></tr>
        ${t.gastosEfectivo ? `<tr><td>− Gastos pagados con la caja</td><td class="d">${plata(t.gastosEfectivo)}</td></tr>` : ''}
        ${t.retirosEfectivo ? `<tr><td>− Retiros de la caja</td><td class="d">${plata(t.retirosEfectivo)}</td></tr>` : ''}
        <tr class="tot"><td>Tendría que haber</td><td class="d">${plata(t.esperado)}</td></tr>
      </tbody></table>
      <p class="dif">${dif == null ? '<span class="ayuda">Contá el efectivo y escribilo arriba para ver si sobra o falta.</span>'
        : `<span class="etiqueta ${diferenciaClase(dif)}">${esc(diferenciaTxt(dif).replace(/^./, s => s.toUpperCase()))}</span>`}</p>`;
    $('#resumen').innerHTML = `
      <div class="destacado principal"><span>Resultado del día</span><strong class="cifra">${plata(t.resultado)}</strong><span>Lo que vendiste menos comisiones y gastos. Los retiros no cuentan como gasto.</span></div>
      <div><span>Total vendido</span><strong>${plata(t.vendido)}</strong></div>
      <div><span>Comisiones</span><strong>${plata(t.comisiones)}</strong></div>
      <div><span>Neto después de comisiones</span><strong>${plata(t.neto)}</strong></div>
      <div><span>Gastos</span><strong>${plata(t.gastos)}</strong></div>
      <div><span>Retiros</span><strong>${plata(t.retiros)}</strong></div>
      <div><span>Efectivo esperado en caja</span><strong>${plata(t.esperado)}</strong></div>
      <div><span>Diferencia de caja</span><strong class="${dif == null ? '' : dif < -0.004 ? 'neg' : 'pos'}">${dif == null ? 'Sin contar' : (dif > 0 ? '+' : '') + plata(dif)}</strong></div>`;
    const yaCerrado = cierres.some(x => x.fecha === borrador.fecha);
    $('#b-cerrar').textContent = yaCerrado ? 'Cerrar el día de nuevo' : 'Cerrar el día';
  }

  // ---------- Pintar: Historial ----------
  function pintarHistorial() {
    const meses = Array.from(new Set(cierres.map(c => c.fecha.slice(0, 7)))).sort().reverse();
    if (mesElegido == null || (mesElegido && !meses.includes(mesElegido))) {
      const actual = hoyISO().slice(0, 7);
      mesElegido = meses.includes(actual) ? actual : (meses[0] || '');
    }
    $('#h-mes').innerHTML = meses.map(m => `<option value="${m}">${esc(mesTxt(m).replace(/^./, s => s.toUpperCase()))}</option>`).join('') + '<option value="">Todos los meses</option>';
    $('#h-mes').value = mesElegido;
    $('#h-mes').closest('.campo').hidden = !cierres.length;
    const lista = cierresDelMes(mesElegido);
    const t = totalesDe(lista);
    $('#h-totales').innerHTML = cierres.length ? `
      <div class="destacado principal"><span>Resultado ${mesElegido ? 'del mes' : 'total'}</span><strong class="cifra">${plata(t.resultado)}</strong><span>${t.dias === 1 ? '1 día cerrado' : t.dias + ' días cerrados'}</span></div>
      <div><span>Vendido</span><strong>${plata(t.vendido)}</strong></div>
      <div><span>Comisiones</span><strong>${plata(t.comisiones)}</strong></div>
      <div><span>Gastos</span><strong>${plata(t.gastos)}</strong></div>
      <div><span>Retiros</span><strong>${plata(t.retiros)}</strong></div>
      <div><span>Diferencias de caja acumuladas</span><strong class="${t.diferencias < -0.004 ? 'neg' : 'pos'}">${t.contados ? (t.diferencias > 0 ? '+' : '') + plata(t.diferencias) : 'Sin arqueos'}</strong></div>` : '';
    $('#h-lista').innerHTML = lista.length ? lista.map(c => {
      const dif = c.totales.diferencia;
      return `<li data-id="${esc(c.id)}">
        <div class="crece"><strong>${esc(fechaLinda(c.fecha))}</strong><span class="sub">Vendido ${plata(c.totales.vendido)} · Gastos ${plata(c.totales.gastos)}</span>
          <span class="sub">Caja: <span class="etiqueta ${diferenciaClase(dif)}">${esc(diferenciaTxt(dif))}</span></span></div>
        <div class="h-res"><span class="sub">Resultado</span><strong class="num">${plata(c.totales.resultado)}</strong></div>
        <div class="acc-item">
          <button class="btn sec chico" type="button" data-a="ver">Ver detalle</button>
          <button class="icono-btn" type="button" data-a="wa" aria-label="Mandar el cierre del ${esc(fecha(c.fecha))} por WhatsApp">${ICONOS.whatsapp}</button>
          <button class="icono-btn" type="button" data-a="borrar" aria-label="Borrar el cierre del ${esc(fecha(c.fecha))}">${ICONOS.borrar}</button>
        </div></li>`;
    }).join('') : `<li><p class="vacio">${cierres.length ? 'No hay cierres en ese mes.' : 'Cuando toques "Cerrar el día" en Hoy, el cierre se guarda acá.'}</p></li>`;
    $('#b-csv').disabled = !lista.length;
    $('#b-csv').innerHTML = ICONOS.bajar + (mesElegido ? 'Exportar CSV del mes' : 'Exportar CSV de todo');
  }

  function detalleHTML(c) {
    const t = c.totales;
    const fila = (a, b, cls) => `<tr${cls ? ` class="${cls}"` : ''}><td>${a}</td><td class="d">${b}</td></tr>`;
    let h = '<div class="scroll"><table><tbody>';
    h += `<tr><th colspan="2">Ventas</th></tr>` + (c.ventas.length ? c.ventas.map(v => fila(esc(v.nombre), plata(v.monto))).join('') : fila('Sin ventas', plata(0)));
    h += fila('Total vendido', plata(t.vendido), 'tot');
    c.ventas.filter(v => v.comision).forEach(v => { h += fila(`Comisión ${esc(v.nombre)} (${esc(tasaTxt(v))})`, '−' + plata(v.comision)); });
    h += fila('Neto después de comisiones', plata(t.neto), 'tot');
    if (c.gastos.length) {
      h += `<tr><th colspan="2">Gastos y retiros</th></tr>`;
      c.gastos.forEach(g => { h += fila(`${g.tipo === 'retiro' ? 'Retiro' : 'Gasto'}: ${esc(g.concepto || '(sin concepto)')}${g.efectivo ? ' <small>(de la caja)</small>' : ''}`, plata(g.monto)); });
    }
    h += fila('<strong>Resultado del día</strong>', `<strong>${plata(t.resultado)}</strong>`, 'tot');
    h += `<tr><th colspan="2">Arqueo</th></tr>` + fila('Fondo inicial', plata(c.fondo)) + fila('Efectivo esperado', plata(t.esperado))
      + fila('Efectivo contado', c.contado == null ? 'Sin contar' : plata(c.contado))
      + fila('Diferencia', `<span class="etiqueta ${diferenciaClase(t.diferencia)}">${esc(diferenciaTxt(t.diferencia))}</span>`);
    if (c.retiroAlCerrar) h += fila('Sacado al cerrar', plata(c.retiroAlCerrar));
    if (c.fondoSiguiente != null) h += fila('Fondo para el día siguiente', plata(c.fondoSiguiente));
    return h + '</tbody></table></div>';
  }
  function verCierre(id) {
    const c = cierres.find(x => x.id === id); if (!c) return;
    const d = P.abrirDialogo(`<div class="dlg-cuerpo detalle"><h2>${esc(fechaLinda(c.fecha))}</h2>${detalleHTML(c)}
      <div class="acciones"><button class="btn" type="button" data-a="wa">${ICONOS.whatsapp}WhatsApp</button><button class="btn sec" type="button" data-a="copiar">${ICONOS.copiar}Copiar</button></div>
      <div class="acciones"><button class="btn sec" type="button" data-a="corregir">${ICONOS.editar}Corregir</button><button class="btn sec" type="button" data-a="cerrar">Listo</button></div></div>`);
    d.addEventListener('click', e => {
      const b = e.target.closest('button[data-a]'); if (!b) return;
      if (b.dataset.a === 'wa') P.abrirWhatsapp(textoCierre(c));
      else if (b.dataset.a === 'copiar') P.copiar(textoCierre(c));
      else if (b.dataset.a === 'corregir') { d.close(''); corregir(c.id); }
      else d.close('');
    });
  }
  /** Vuelve a cargar un cierre en Hoy para corregirlo. */
  async function corregir(id, sinPreguntar) {
    const c = cierres.find(x => x.id === id); if (!c) return false;
    if (!sinPreguntar && !borradorVacio(borrador)) {
      if (!await P.confirmar('Se reemplaza lo que tenés cargado en Hoy por este cierre.', { titulo: 'Corregir cierre', ok: 'Reemplazar' })) return false;
    }
    const b = nuevoBorrador(c.fecha, c.fondo ? fmtMonto(c.fondo) : '');
    const faltan = [];
    c.ventas.forEach(v => {
      const m = ajustes.medios.find(x => x.id === v.medioId) || ajustes.medios.find(x => x.nombre === v.nombre);
      if (m) b.ventas[m.id] = fmtMonto(n0(b.ventas[m.id]) + v.monto); else faltan.push(v.nombre);
    });
    b.gastos = c.gastos.map(g => ({ id: uid(), tipo: g.tipo, concepto: g.concepto, monto: fmtMonto(g.monto), efectivo: g.efectivo }));
    b.contado = c.contado == null ? '' : fmtMonto(c.contado);
    borrador = b; guardarTodo(); pintarFormulario(); P.irA('hoy');
    P.aviso(faltan.length ? 'Ojo: ya no existe el medio ' + faltan.join(', ') + '. Agregalo en Ajustes.' : 'Cierre cargado en Hoy. Corregí y volvé a cerrar.');
    return true;
  }

  // ---------- Pintar: Ajustes ----------
  function pintarMedios() {
    const n = ajustes.medios.length;
    $('#medios').innerHTML = ajustes.medios.map((m, i) => `
      <div class="medio-ed" data-id="${esc(m.id)}">
        <label class="m-activo"><input type="checkbox" data-c="activo" ${m.activo ? 'checked' : ''} aria-label="Usar ${esc(m.nombre)}"></label>
        <input class="m-nombre" data-c="nombre" value="${esc(m.nombre)}" aria-label="Nombre del medio" autocomplete="off">
        <div class="con-sufijo m-tasa"><input data-c="tasa" inputmode="decimal" value="${esc(String(m.tasa).replace('.', ','))}" aria-label="Comisión de ${esc(m.nombre)} en porcentaje" autocomplete="off"><i>%</i></div>
        <div class="m-extra">
          <label class="m-iva"><input type="checkbox" data-c="iva" ${m.iva ? 'checked' : ''}>+ IVA</label>
          <button class="icono-btn" type="button" data-mover="-1" aria-label="Subir ${esc(m.nombre)}" ${i === 0 ? 'disabled' : ''}>${ARRIBA}</button>
          <button class="icono-btn" type="button" data-mover="1" aria-label="Bajar ${esc(m.nombre)}" ${i === n - 1 ? 'disabled' : ''}>${ABAJO}</button>
          ${m.efectivo ? '<span class="m-caja">Entra a la caja</span>' : `<button class="icono-btn" type="button" data-borrar aria-label="Borrar ${esc(m.nombre)}">${ICONOS.borrar}</button>`}
        </div>
      </div>`).join('');
  }

  // ---------- Eventos: Hoy ----------
  function leerMontoCampo(el) {
    const v = num(el.value);
    if (!isNaN(v)) el.value = fmtMonto(v);
  }
  $('#h-fecha').addEventListener('change', e => { if (e.target.value) { borrador.fecha = e.target.value; guardarTodo(); actualizar(); } });
  $('#h-fondo').addEventListener('input', e => { borrador.fondo = e.target.value; guardarTodo(); actualizar(); });
  $('#h-contado').addEventListener('input', e => { borrador.contado = e.target.value; guardarTodo(); actualizar(); });
  $('#f-hoy').addEventListener('focusout', e => {
    if (!e.target.classList || !e.target.classList.contains('monto')) return;
    leerMontoCampo(e.target);
    e.target.dispatchEvent(new Event('input', { bubbles: true }));
  });
  $('#ventas').addEventListener('input', e => {
    const id = e.target.dataset.medio; if (!id) return;
    borrador.ventas[id] = e.target.value; guardarTodo(); actualizar();
  });
  $('#gastos').addEventListener('input', e => {
    const li = e.target.closest('li[data-id]'); const c = e.target.dataset.c; if (!li || !c) return;
    const g = borrador.gastos.find(x => x.id === li.dataset.id); if (!g) return;
    g[c] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    guardarTodo(); actualizar();
  });
  $('#gastos').addEventListener('change', e => {
    if (e.target.dataset.c === 'efectivo' || e.target.dataset.c === 'tipo') e.target.dispatchEvent(new Event('input', { bubbles: true }));
  });
  $('#gastos').addEventListener('click', e => {
    const b = e.target.closest('[data-borrar]'); if (!b) return;
    const id = b.closest('li').dataset.id;
    borrador.gastos = borrador.gastos.filter(x => x.id !== id); guardarTodo(); pintarGastos(); actualizar();
  });
  function agregarGasto(tipo) {
    borrador.gastos.push({ id: uid(), tipo, concepto: '', monto: '', efectivo: true });
    guardarTodo(); pintarGastos(); actualizar();
    const ult = document.querySelector('#gastos li:last-child input[data-c=concepto]'); if (ult) ult.focus();
  }

  // ---------- Contalo en una frase ----------
  const MIC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  const PARAR = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>';
  let antesDeFrase = null;
  function estadoFrase(texto, botones) {
    $('#fr-estado').textContent = texto;
    const o = $('#fr-opciones'); o.innerHTML = ''; o.hidden = !(botones && botones.length);
    (botones || []).forEach(([nombre, accion]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sec chico'; b.textContent = nombre;
      b.addEventListener('click', accion); o.appendChild(b);
    });
  }
  function sumarVenta(medioId, monto) { borrador.ventas[medioId] = fmtMonto(n0(borrador.ventas[medioId]) + monto); }
  const nombreMedio = id => (ajustes.medios.find(m => m.id === id) || {}).nombre || '';
  /** Aplica los movimientos; a las ventas sin medio les pregunta cómo se cobraron. */
  function aplicarFrase(movimientos, avisos) {
    antesDeFrase = JSON.stringify(borrador);
    const hechos = [], sinMedio = [];
    movimientos.forEach(m => {
      if (m.tipo === 'venta' && !m.medioId) { sinMedio.push(m); return; }
      if (m.tipo === 'venta') { sumarVenta(m.medioId, m.monto); hechos.push(`${plata(m.monto)} a ${nombreMedio(m.medioId)}`); return; }
      borrador.gastos.push({ id: uid(), tipo: m.tipo, concepto: m.concepto, monto: fmtMonto(m.monto), efectivo: m.efectivo });
      hechos.push(`${m.tipo} de ${plata(m.monto)}${m.concepto ? ' (' + m.concepto + ')' : ''}`);
    });
    const terminar = () => {
      guardarTodo(); pintarVentas(); pintarGastos(); actualizar();
      if (sinMedio.length) {
        const v = sinMedio[0];
        estadoFrase(`¿Cómo te pagaron los ${plata(v.monto)}?`, ajustes.medios.filter(m => m.activo).map(m => [m.nombre, () => {
          sinMedio.shift(); sumarVenta(m.id, v.monto); hechos.push(`${plata(v.monto)} a ${m.nombre}`); terminar();
        }]));
        return;
      }
      const texto = (hechos.length ? 'Sumé ' + hechos.join(', ') + '.' : '') + (avisos.length ? ' ' + avisos.join(' ') : '');
      estadoFrase(texto.trim(), hechos.length ? [['Deshacer', () => {
        borrador = JSON.parse(antesDeFrase); guardarTodo(); pintarFormulario(); estadoFrase('Listo, quedó como antes.');
      }]] : []);
      if (hechos.length) $('#fr-texto').value = '';
    };
    terminar();
  }
  function sumarFrase() {
    const r = FraseCaja.interpretar($('#fr-texto').value, ajustes.medios);
    aplicarFrase(r.movimientos, r.avisos);
  }
  $('#fr-sumar').addEventListener('click', sumarFrase);
  $('#fr-texto').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sumarFrase(); } });
  const Voz = FraseCaja.vozDisponible(window);
  if (Voz) {
    const mic = $('#fr-mic'); let voz = null;
    const pintarMic = () => { mic.innerHTML = voz ? PARAR : MIC; mic.setAttribute('aria-pressed', String(!!voz)); mic.setAttribute('aria-label', voz ? 'Terminar de dictar' : 'Dictar la frase'); };
    mic.hidden = false; $('#fr-audio').hidden = false; pintarMic();
    mic.addEventListener('click', () => {
      if (voz) { voz.stop(); return; }
      const v = new Voz(); let dicho = '', error = '';
      v.lang = 'es-AR'; v.interimResults = true; v.continuous = false;
      v.onresult = e => { dicho = e.results[e.results.length - 1][0].transcript.trim(); $('#fr-texto').value = dicho; };
      v.onerror = e => { error = e.error; };
      v.onend = () => {
        voz = null; pintarMic();
        if (dicho) sumarFrase();
        else if (error !== 'aborted') estadoFrase(error === 'not-allowed' ? 'El micrófono está bloqueado para esta página. Habilitalo o usá el del teclado.' : error === 'network' ? 'El dictado necesita internet. Escribí la frase.' : 'No escuché nada. Probá de nuevo o escribí la frase.');
      };
      try { v.start(); voz = v; estadoFrase('Te escucho. Cuando termines, esperá un segundo.'); } catch (err) { estadoFrase('No pude abrir el micrófono. Escribí la frase.'); }
      pintarMic();
    });
  }

  $('#b-gasto').innerHTML = ICONOS.mas + 'Agregar gasto';
  $('#b-gasto').addEventListener('click', () => agregarGasto('gasto'));
  $('#b-retiro').innerHTML = ICONOS.mas + 'Agregar retiro';
  $('#b-retiro').addEventListener('click', () => agregarGasto('retiro'));
  $('#b-wa-hoy').innerHTML = ICONOS.whatsapp + 'Mandar por WhatsApp';
  $('#b-wa-hoy').addEventListener('click', () => P.abrirWhatsapp(textoCierre(armarCierre())));
  $('#b-limpiar').addEventListener('click', async () => {
    if (!await P.confirmar('Se borra lo que cargaste en Hoy (ventas, gastos y arqueo). Los cierres guardados no se tocan.', { titulo: 'Empezar de cero', ok: 'Borrar', peligro: true })) return;
    borrador = nuevoBorrador(borrador.fecha, borrador.fondo); guardarTodo(); pintarFormulario();
  });

  /** Flujo de "Cerrar el día": pregunta si reemplaza y cuánto se saca de la caja. */
  async function cerrarDia() {
    const c = armarCierre();
    if (!c.ventas.length && !c.gastos.length) { P.aviso('Cargá al menos una venta o un gasto antes de cerrar'); return null; }
    if (cierres.some(x => x.fecha === c.fecha)) {
      if (!await P.confirmar(`Ya hay un cierre guardado del ${fecha(c.fecha)}. ¿Lo reemplazás por este?`, { titulo: 'Ese día ya está cerrado', ok: 'Reemplazar', peligro: true })) return null;
    }
    const base = c.contado != null ? c.contado : c.totales.esperado;
    const retiro = await new Promise(res => {
      let listo = false;
      const d = P.abrirDialogo(`<form class="dlg-cuerpo" novalidate><h2>Cerrar el ${esc(fecha(c.fecha))}</h2>
        <p>Resultado del día: <strong>${plata(c.totales.resultado)}</strong>. ${c.contado == null ? 'No cargaste el arqueo, así que se toma el efectivo esperado: ' : 'En la caja contaste '}<strong>${plata(base)}</strong>.</p>
        <label class="campo"><span>¿Cuánto efectivo sacás ahora de la caja?</span>
          <div class="con-prefijo"><i>$</i><input name="retiro" inputmode="decimal" autocomplete="off" placeholder="0"></div>
          <small>Por ejemplo, lo que llevás al banco o te guardás. Dejalo vacío si no sacás nada.</small></label>
        <p class="queda" aria-live="polite"></p>
        <div class="acciones"><button class="btn sec" type="button" data-cancelar>Cancelar</button><button class="btn" type="submit">Cerrar el día</button></div></form>`,
        () => { if (!listo) res(null); });
      const f = d.querySelector('form'); const i = f.elements.retiro; const q = d.querySelector('.queda');
      const mostrar = () => { const r = Math.min(Math.max(0, n0(i.value)), Math.max(0, base)); q.innerHTML = `Queda de fondo para el día siguiente: <strong>${plata(Math.max(0, base - r))}</strong>`; };
      i.addEventListener('input', mostrar); mostrar();
      f.addEventListener('submit', e => { e.preventDefault(); listo = true; res(n0(i.value)); d.close('si'); });
      d.addEventListener('click', e => { if (e.target.closest('[data-cancelar]')) d.close('no'); });
      i.focus();
    });
    if (retiro == null) return null;
    if (retiro > base) P.aviso('No podés sacar más de lo que hay. Se toma todo el efectivo.');
    const cierre = guardarCierre(c, retiro);
    pintarFormulario(); pintarHistorial();
    P.aviso(`Día cerrado. Fondo para el ${fecha(borrador.fecha)}: ${plata(cierre.fondoSiguiente)}`);
    return cierre;
  }
  $('#f-hoy').addEventListener('submit', e => { e.preventDefault(); cerrarDia(); });

  // ---------- Eventos: Historial ----------
  $('#h-mes').addEventListener('change', e => { mesElegido = e.target.value; pintarHistorial(); });
  $('#h-lista').addEventListener('click', async e => {
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const id = b.closest('li').dataset.id; const c = cierres.find(x => x.id === id); if (!c) return;
    if (b.dataset.a === 'ver') verCierre(id);
    else if (b.dataset.a === 'wa') P.abrirWhatsapp(textoCierre(c));
    else if (b.dataset.a === 'borrar') {
      if (!await P.confirmar(`Vas a borrar el cierre del ${fecha(c.fecha)}.`, { titulo: 'Borrar cierre', ok: 'Borrar', peligro: true })) return;
      borrarCierre(id); pintarHistorial(); actualizar(); P.aviso('Cierre borrado');
    }
  });
  $('#b-csv').addEventListener('click', () => {
    const lista = cierresDelMes(mesElegido); if (!lista.length) return;
    P.descargar(`caja-${mesElegido || 'todo'}.csv`, csvHistorial(lista), 'text/csv;charset=utf-8');
    P.aviso('CSV descargado');
  });

  // ---------- Eventos: Ajustes ----------
  $('#a-negocio').value = ajustes.negocio;
  $('#a-negocio').addEventListener('input', e => { ajustes.negocio = e.target.value.trim(); guardarTodo(); });
  $('#medios').addEventListener('input', e => {
    const fila = e.target.closest('.medio-ed'); const c = e.target.dataset.c; if (!fila || !c) return;
    const m = ajustes.medios.find(x => x.id === fila.dataset.id); if (!m) return;
    if (c === 'tasa') { const v = num(e.target.value); m.tasa = isNaN(v) ? 0 : Math.max(0, Math.min(99, v)); }
    else if (c === 'nombre') m.nombre = e.target.value;
    else m[c] = e.target.checked;
    guardarTodo();
  });
  $('#medios').addEventListener('change', e => { if (e.target.type === 'checkbox') e.target.dispatchEvent(new Event('input', { bubbles: true })); });
  $('#medios').addEventListener('click', async e => {
    const mv = e.target.closest('[data-mover]'); const bo = e.target.closest('[data-borrar]');
    if (!mv && !bo) return;
    const id = e.target.closest('.medio-ed').dataset.id; const i = ajustes.medios.findIndex(x => x.id === id); const m = ajustes.medios[i];
    if (mv) {
      const j = i + Number(mv.dataset.mover); if (j < 0 || j >= ajustes.medios.length) return;
      ajustes.medios.splice(j, 0, ajustes.medios.splice(i, 1)[0]); guardarTodo(); pintarMedios();
      const b = document.querySelector(`.medio-ed[data-id="${id}"] [data-mover="${mv.dataset.mover}"]`); if (b && !b.disabled) b.focus();
      return;
    }
    if (m.efectivo) return;
    const conVentas = n0(borrador.ventas[id]) ? ' Se borra también lo que cargaste hoy con ese medio.' : '';
    if (!await P.confirmar(`Vas a borrar "${m.nombre}". Los cierres guardados no cambian.${conVentas}`, { titulo: 'Borrar medio', ok: 'Borrar', peligro: true })) return;
    ajustes.medios = ajustes.medios.filter(x => x.id !== id); delete borrador.ventas[id]; guardarTodo(); pintarMedios();
  });
  $('#b-medio').innerHTML = ICONOS.mas + 'Agregar medio';
  $('#b-medio').addEventListener('click', () => {
    ajustes.medios.push({ id: uid(), nombre: 'Nuevo medio', tasa: 0, iva: false, activo: true });
    guardarTodo(); pintarMedios();
    const ult = document.querySelector('.medio-ed:last-child input[data-c=nombre]'); if (ult) { ult.focus(); ult.select(); }
  });
  $('#b-ejemplo').addEventListener('click', async () => {
    if (!await P.confirmar('Se reemplazan tus medios de cobro por los de ejemplo. Lo que cargaste hoy en ventas se borra; los cierres guardados no cambian.', { titulo: 'Valores de ejemplo', ok: 'Reemplazar' })) return;
    ajustes.medios = ejemplo(); borrador.ventas = {}; guardarTodo(); pintarMedios();
  });

  document.addEventListener('p:pestana', e => {
    if (e.detail === 'hoy') { pintarVentas(); actualizar(); }
    if (e.detail === 'historial') pintarHistorial();
  });

  pintarFormulario(); pintarHistorial(); pintarMedios();

  // Para pruebas
  window.Caja = {
    armarCierre, guardarCierre, cerrarDia, totalesDe, cierresDelMes, textoCierre, csvHistorial, corregir, fmtMonto, tasaEfectiva, borradorVacio,
    get borrador() { return borrador; }, get cierres() { return cierres; }, ajustes,
    pintarFormulario, pintarHistorial,
  };
})();
