/* Carga por frase de Caja: de "vendí 5 lucas en efectivo y 3000 con QR" o
   "pagué 4500 de flete" saca los movimientos. Son reglas: no usa internet. */
(function (raiz) {
  'use strict';
  const UNIDADES = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiun: 21, veintiuno: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29 };
  const DECENAS = { treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 };
  const CENTENAS = { cien: 100, ciento: 100, doscientos: 200, trescientos: 300, cuatrocientos: 400, quinientos: 500, seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900 };

  const normal = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  function partir(texto) {
    const t = String(texto || '').slice(0, 300).replace(/(\d)\s*(mil|lucas?|k|palos?)\b/gi, '$1 $2').replace(/\$/g, ' $ ').replace(/\bmercado\s*pago\b/gi, ' mercadopago ');
    return (t.match(/\$|\d+(?:[.,]\d+)*|[\p{L}\d]+|[,;:.]/gu) || []).map(o => ({ o, n: normal(o) }));
  }
  function cifra(s) {
    if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) return Number(s.replace(/\./g, '').replace(',', '.'));
    if (/^\d+([.,]\d{1,2})?$/.test(s)) return Number(s.replace(',', '.'));
    return null;
  }
  function menorAMil(p, i) {
    if (!p[i]) return null;
    const d = cifra(p[i].n);
    if (d !== null) return { valor: d, fin: i + 1 };
    let j = i, v = 0;
    if (p[j] && CENTENAS[p[j].n]) v += CENTENAS[p[j++].n];
    if (p[j] && DECENAS[p[j].n]) {
      v += DECENAS[p[j++].n];
      if (p[j] && p[j].n === 'y' && p[j + 1] && UNIDADES[p[j + 1].n] < 10) { v += UNIDADES[p[j + 1].n]; j += 2; }
    } else if (p[j] && UNIDADES[p[j].n]) v += UNIDADES[p[j++].n];
    return j > i ? { valor: v, fin: j } : null;
  }
  /** Monto que empieza en i: "8.000", "ocho mil quinientos", "3 lucas y media", "$ 500". */
  function leerMonto(p, i) {
    let j = i, plata = false;
    if (p[j] && p[j].n === '$') { plata = true; j++; }
    if (!p[j]) return null;
    let base = 1, conBase = p[j].n === 'luca';
    if (p[j].n !== 'mil' && !conBase) {
      const c = menorAMil(p, j); if (!c) return null;
      base = c.valor; j = c.fin; conBase = true;
    }
    const s = p[j] ? p[j].n : '';
    let valor = base, factor = 1;
    if (s === 'mil') factor = 1000;
    else if (conBase && /^(lucas?|k)$/.test(s)) { factor = 1000; plata = true; }
    else if (conBase && /^(palos?|millon|millones)$/.test(s)) { factor = 1000000; plata = true; }
    if (factor > 1) {
      valor = base * factor; j++;
      if (p[j] && p[j].n === 'y' && p[j + 1] && /^medi[oa]$/.test(p[j + 1].n)) { valor += factor / 2; j += 2; }
      else if (factor === 1000) {
        const r = menorAMil(p, j);
        if (r && r.valor >= 100 && r.valor < 1000 && !(p[r.fin] && p[r.fin].n === 'mil')) { valor += r.valor; j = r.fin; }
      }
    }
    if (p[j] && /^(pesos?|mangos)$/.test(p[j].n)) { plata = true; j++; }
    // "2 gaseosas" no es plata.
    if (!plata && valor < 100) return null;
    return { valor: Math.round(valor * 100) / 100, inicio: i, fin: j };
  }

  const VENTA = /^(vendi|vendimos|venta|ventas|cobre|cobramos|entro|entraron|entrada|ingreso)$/;
  const GASTO = /^(gaste|gastamos|gasto|gastos|pague|pagamos|compre|compramos|pago)$/;
  const RETIRO = /^(retire|retiro|retiramos|saque|sacamos|lleve|llevo)$/;
  const RELLENO = /^(en|con|de|del|por|para|el|la|los|las|un|una|y|a|al|me|se|le|hoy|que|mas|tambien|otros?|otras?|caja|pesos)$/;

  /** Medio de cobro nombrado en estas palabras: compara con los nombres de Ajustes. */
  function medioDe(palabras, medios) {
    const alias = { transfirio: 'transferencia', transferencias: 'transferencia', transf: 'transferencia', cash: 'efectivo', contado: 'efectivo', mp: 'mercadopago', tarjeta: '' };
    for (let k = 0; k < palabras.length; k++) {
      const n = alias[palabras[k].n] != null ? alias[palabras[k].n] : palabras[k].n;
      if (!n || RELLENO.test(n)) continue;
      const m = medios.find(x => {
        const partes = normal(x.nombre).replace(/mercado\s*pago/g, 'mercadopago').split(/[^\p{L}\d]+/u).filter(q => q.length > 1 && !RELLENO.test(q));
        return partes.includes(n);
      });
      if (m) return { medio: m, donde: k };
    }
    return null;
  }

  /**
   * Devuelve { movimientos: [{ tipo, monto, medioId, concepto, efectivo }], avisos }.
   * tipo 'venta' sin medioId: falta preguntar cómo se cobró.
   */
  function interpretar(texto, medios) {
    const p = partir(texto);
    medios = (medios || []).filter(m => m.activo !== false);
    const montos = [];
    for (let i = 0; i < p.length; i++) { const m = leerMonto(p, i); if (m) { montos.push(m); i = m.fin - 1; } }
    const avisos = [], movimientos = [];
    if (!montos.length) return { movimientos, avisos: [p.length ? 'No encontré ningún monto en la frase.' : 'Escribí o dictá una frase primero.'] };

    // Cada monto se queda con las palabras hasta la coma, la "y" o el verbo que abre el siguiente.
    const cortes = [0];
    for (let k = 1; k < montos.length; k++) {
      const desde = montos[k - 1].fin, hasta = montos[k].inicio;
      let corte = -1;
      for (let j = hasta - 1; j >= desde && corte < 0; j--) if (VENTA.test(p[j].n) || GASTO.test(p[j].n) || RETIRO.test(p[j].n)) corte = j;
      for (let j = desde; j < hasta && corte < 0; j++) if (/^[,;.]$/.test(p[j].n)) corte = j;
      for (let j = desde; j < hasta && corte < 0; j++) if (p[j].n === 'y') corte = j;
      // "efectivo 35 mil qr 12 mil": el medio va adelante de cada monto.
      if (corte < 0 && medioDe(p.slice(cortes[k - 1], montos[k - 1].inicio), medios)) {
        const otro = medioDe(p.slice(desde, hasta), medios);
        if (otro) corte = desde + otro.donde;
      }
      cortes.push(corte < 0 ? hasta : corte);
    }
    cortes.push(p.length);

    let anterior = null;
    montos.forEach((m, k) => {
      const palabras = p.slice(cortes[k], cortes[k + 1]).filter((w, x) => { const abs = cortes[k] + x; return (abs < m.inicio || abs >= m.fin) && !/^[,;:.$]$/.test(w.n); });
      const hallado = medioDe(palabras, medios);
      const verbo = palabras.find(w => VENTA.test(w.n) || GASTO.test(w.n) || RETIRO.test(w.n));
      const resto = palabras.filter((w, x) => w !== verbo && !(hallado && hallado.donde === x));
      while (resto.length && RELLENO.test(resto[0].n)) resto.shift();
      while (resto.length && RELLENO.test(resto[resto.length - 1].n)) resto.pop();
      const concepto = resto.map(w => w.o).join(' ');
      let tipo = verbo ? (RETIRO.test(verbo.n) ? 'retiro' : GASTO.test(verbo.n) ? 'gasto' : 'venta') : anterior;
      if (!tipo) tipo = hallado && !concepto ? 'venta' : concepto ? 'gasto' : null;
      if (!tipo) { avisos.push('No sé si es una venta o un gasto: agregá "vendí" o "gasté".'); return; }
      anterior = tipo;
      if (tipo === 'venta') movimientos.push({ tipo, monto: m.valor, medioId: hallado ? hallado.medio.id : null, concepto: '', efectivo: false });
      else movimientos.push({ tipo, monto: m.valor, medioId: null, concepto: concepto ? concepto.charAt(0).toUpperCase() + concepto.slice(1) : '', efectivo: hallado ? !!hallado.medio.efectivo : true });
    });
    return { movimientos, avisos };
  }

  /** El dictado de la página falla seguido en iPhone: ahí queda el micrófono del teclado. */
  function vozDisponible(w) {
    const n = w.navigator || {};
    const ios = /iPhone|iPad|iPod/i.test(n.userAgent || '') || (/Macintosh/i.test(n.userAgent || '') && n.maxTouchPoints > 1);
    return ios ? null : (w.SpeechRecognition || w.webkitSpeechRecognition || null);
  }

  const api = { interpretar, vozDisponible };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.FraseCaja = api;
})(typeof window === 'undefined' ? globalThis : window);
