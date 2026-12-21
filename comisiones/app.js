/* Comisiones de pirpinto: cuánto cobrar para recibir lo que querés. */
(function () {
  'use strict';
  const { $, esc, plata, porcentaje, num, n0, leer, guardar, uid, redondear, ICONOS } = P;

  P.iniciar({
    id: 'comisiones', nombre: 'Comisiones', version: '1.0.0',
    bajada: 'cuánto cobrar para recibir lo que querés',
    descripcion: 'Calculá cuánto cobrar con cada medio de pago para que te quede lo que querés, o cuánto te queda de lo que cobrás.',
  });

  // Tasas de ejemplo: iProUP, 16/01/2026 (no aclara si incluyen IVA).
  const EJEMPLO = [
    { nombre: 'Efectivo', tasa: 0, iva: false, activo: true },
    { nombre: 'Transferencia', tasa: 0, iva: false, activo: true },
    { nombre: 'QR con saldo (Mercado Pago)', tasa: 0.8, iva: false, activo: true },
    { nombre: 'Débito con QR (Mercado Pago)', tasa: 1.35, iva: false, activo: true },
    { nombre: 'Débito con Point (Mercado Pago)', tasa: 3.25, iva: false, activo: true },
    { nombre: 'Crédito (Mercado Pago)', tasa: 6.29, iva: false, activo: true },
  ];

  let medios = leer('medios', null) || EJEMPLO.map(m => ({ id: uid(), ...m }));
  medios.forEach(m => { if (!m.id) m.id = uid(); });
  const estado = Object.assign({ modo: 'recibir', monto: '', redondeo: '0' }, leer('estado', {}));

  /** Tasa efectiva (fracción) de un medio, con IVA sobre la comisión si corresponde. */
  function tasaEfectiva(m) { return (Number(m.tasa) || 0) / 100 * (m.iva ? 1.21 : 1); }
  /** Para recibir `neto`, cuánto hay que cobrar. */
  function cobrarPara(neto, m, paso) {
    const t = tasaEfectiva(m);
    if (t >= 1) return NaN;
    return redondear(neto / (1 - t), paso);
  }
  /** Si cobro `bruto`, cuánto me queda. */
  function quedaDe(bruto, m) { return bruto * (1 - tasaEfectiva(m)); }

  function calcular() {
    const monto = num(estado.monto);
    const paso = Number(estado.redondeo) || 0;
    const activos = medios.filter(m => m.activo);
    if (!(monto > 0) || !activos.length) return { monto, filas: [] };
    const filas = activos.map(m => {
      if (estado.modo === 'recibir') {
        const cobrar = cobrarPara(monto, m, paso);
        return { m, cobrar, recibe: quedaDe(cobrar, m), comision: cobrar - quedaDe(cobrar, m) };
      }
      const recibe = quedaDe(monto, m);
      return { m, cobrar: monto, recibe, comision: monto - recibe };
    });
    return { monto, filas };
  }

  function textoParaCompartir(r) {
    const cab = estado.modo === 'recibir'
      ? `Precio según cómo pagues (para recibir ${plata(r.monto)}):`
      : `Si cobro ${plata(r.monto)}, me queda:`;
    const lineas = r.filas.map(f => `• ${f.m.nombre}: ${plata(estado.modo === 'recibir' ? f.cobrar : f.recibe)}`);
    return cab + '\n' + lineas.join('\n') + '\n\nCalculado con Comisiones de pirpinto';
  }

  function pintarResultados() {
    const r = calcular();
    const ul = $('#resultados');
    $('#acc-compartir').hidden = !r.filas.length;
    if (!r.filas.length) {
      ul.innerHTML = `<li><p class="vacio">${medios.some(m => m.activo) ? 'Ingresá un monto para ver cuánto cobrar con cada medio.' : 'Activá al menos un medio de cobro abajo.'}</p></li>`;
      return;
    }
    ul.innerHTML = r.filas.map(f => {
      const t = tasaEfectiva(f.m) * 100;
      const principal = estado.modo === 'recibir' ? f.cobrar : f.recibe;
      const detalle = estado.modo === 'recibir'
        ? `Te queda ${plata(f.recibe)} · comisión ${plata(f.comision)}`
        : `Te descuentan ${plata(f.comision)}`;
      return `<li><div class="medio"><strong>${esc(f.m.nombre)}</strong><span class="sub">${t ? 'Comisión ' + porcentaje(t) : 'Sin comisión'}</span></div>
        <div class="valor"><span class="sr">${estado.modo === 'recibir' ? 'Cobrá' : 'Te queda'}</span><span class="cifra num">${isNaN(principal) ? '—' : plata(principal)}</span><small>${isNaN(principal) ? 'La comisión no puede ser 100% o más' : esc(detalle)}</small></div></li>`;
    }).join('');
  }

  function pintarMedios() {
    $('#medios').innerHTML = medios.map(m => `
      <div class="medio-ed" data-id="${esc(m.id)}">
        <label class="activo" title="Mostrar en el resultado"><input type="checkbox" data-c="activo" ${m.activo ? 'checked' : ''} aria-label="Mostrar ${esc(m.nombre)} en el resultado"></label>
        <input data-c="nombre" value="${esc(m.nombre)}" aria-label="Nombre del medio" autocomplete="off">
        <div class="con-sufijo"><input data-c="tasa" inputmode="decimal" value="${esc(String(m.tasa).replace('.', ','))}" aria-label="Comisión de ${esc(m.nombre)} en porcentaje" autocomplete="off"><i>%</i></div>
        <label class="iva"><input type="checkbox" data-c="iva" ${m.iva ? 'checked' : ''}>+ IVA</label>
        <button class="icono-btn" type="button" data-borrar aria-label="Borrar ${esc(m.nombre)}">${ICONOS.borrar}</button>
      </div>`).join('') || '<p class="vacio">No tenés medios cargados.</p>';
  }

  function guardarTodo() { guardar('medios', medios); guardar('estado', estado); }

  // ---------- Eventos ----------
  document.querySelectorAll('input[name=modo]').forEach(r => {
    r.checked = r.value === estado.modo;
    r.addEventListener('change', () => { estado.modo = r.value; ponerEtiqueta(); guardarTodo(); pintarResultados(); });
  });
  function ponerEtiqueta() {
    $('#l-monto').textContent = estado.modo === 'recibir' ? '¿Cuánto querés que te quede?' : '¿Cuánto vas a cobrar?';
    $('#redondeo').closest('.campo').hidden = estado.modo !== 'recibir';
  }
  $('#monto').value = estado.monto;
  $('#monto').addEventListener('input', e => { estado.monto = e.target.value; guardarTodo(); pintarResultados(); });
  $('#redondeo').value = estado.redondeo;
  $('#redondeo').addEventListener('change', e => { estado.redondeo = e.target.value; guardarTodo(); pintarResultados(); });

  $('#medios').addEventListener('input', e => {
    const fila = e.target.closest('.medio-ed'); if (!fila) return;
    const m = medios.find(x => x.id === fila.dataset.id); const c = e.target.dataset.c;
    if (!m || !c) return;
    if (c === 'tasa') { const v = num(e.target.value); m.tasa = isNaN(v) ? 0 : Math.max(0, Math.min(99, v)); }
    else if (c === 'nombre') m.nombre = e.target.value;
    else m[c] = e.target.checked;
    guardarTodo(); pintarResultados();
  });
  $('#medios').addEventListener('click', async e => {
    const b = e.target.closest('[data-borrar]'); if (!b) return;
    const id = b.closest('.medio-ed').dataset.id; const m = medios.find(x => x.id === id);
    if (!await P.confirmar(`Vas a borrar "${m.nombre}".`, { titulo: 'Borrar medio', ok: 'Borrar', peligro: true })) return;
    medios = medios.filter(x => x.id !== id); guardarTodo(); pintarMedios(); pintarResultados();
  });
  $('#b-agregar').innerHTML = ICONOS.mas + 'Agregar medio';
  $('#b-agregar').addEventListener('click', () => {
    medios.push({ id: uid(), nombre: 'Nuevo medio', tasa: 0, iva: false, activo: true });
    guardarTodo(); pintarMedios(); pintarResultados();
    const ult = document.querySelector('.medio-ed:last-child input[data-c=nombre]'); if (ult) { ult.focus(); ult.select(); }
  });
  $('#b-ejemplo').addEventListener('click', async () => {
    if (!await P.confirmar('Se reemplazan tus medios por los de ejemplo.', { titulo: 'Valores de ejemplo', ok: 'Reemplazar' })) return;
    medios = EJEMPLO.map(m => ({ id: uid(), ...m })); guardarTodo(); pintarMedios(); pintarResultados();
  });
  $('#b-wa').innerHTML = ICONOS.whatsapp + 'Mandar por WhatsApp';
  $('#b-wa').addEventListener('click', () => P.abrirWhatsapp(textoParaCompartir(calcular())));
  $('#b-copiar').innerHTML = ICONOS.copiar + 'Copiar';
  $('#b-copiar').addEventListener('click', () => P.copiar(textoParaCompartir(calcular())));

  ponerEtiqueta(); pintarMedios(); pintarResultados();

  // Para pruebas
  window.Comisiones = { cobrarPara, quedaDe, tasaEfectiva, calcular, textoParaCompartir };
})();
