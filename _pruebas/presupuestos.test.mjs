import { cargar, escribir, ok, fin } from './harness.mjs';

const hoy = (() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })();
const espera = ms => new Promise(r => setTimeout(r, ms));

// ---------- Carga vacía ----------
{
  const { w, d, errores } = await cargar('presupuestos');
  ok(!errores.length, 'sin errores de JS ' + errores.join('\n'));
  ok(d.querySelector('.barra .nombre')?.textContent.startsWith('presupuestos'), 'barra con nombre');
  ok(d.querySelectorAll('.pestanas button').length === 4, '4 pestañas');
  ok(!d.getElementById('nuevo').hidden && d.getElementById('catalogo').hidden, 'arranca en Nuevo');
  ok(d.getElementById('num-actual').textContent === 'P-0001', 'número provisorio P-0001');
  ok(!d.getElementById('nota-datos').hidden, 'avisa que faltan mis datos');
  ok(d.getElementById('campo-cli-sel').hidden, 'sin clientes guardados no muestra el selector');
  const html = d.body.innerHTML;
  ok(!/undefined|NaN/.test(html), 'sin undefined ni NaN en el HTML inicial');
}

// ---------- Totales (lógica) ----------
{
  const { w } = await cargar('presupuestos');
  const X = w.Presupuestos;
  const base = { items: [
    { tipo: 'material', cant: 2, precio: 1000 },
    { tipo: 'mano', cant: 1, precio: 5000 },
    { tipo: 'otro', cant: 0.5, precio: 300 },
  ] };
  let t = X.calcularTotales({ ...base, descTipo: '%', descValor: 10, recargo: 21 });
  ok(t.material === 2000 && t.mano === 5000 && t.otro === 150, 'subtotales por tipo');
  ok(t.subtotal === 7150, 'subtotal 7150');
  ok(t.descuento === 715, 'descuento 10% = 715');
  ok(t.recargo === 1351.35, 'recargo 21% sobre 6435 = 1351,35: ' + t.recargo);
  ok(t.total === 7786.35, 'total 7786,35: ' + t.total);
  t = X.calcularTotales({ ...base, descTipo: '$', descValor: 1150, recargo: 0 });
  ok(t.descuento === 1150 && t.total === 6000, 'descuento en pesos');
  t = X.calcularTotales({ ...base, descTipo: '$', descValor: 99999, recargo: 10 });
  ok(t.descuento === 7150 && t.total === 0, 'descuento no pasa el subtotal');
  t = X.calcularTotales({ items: [], descTipo: '%', descValor: 10, recargo: 10 });
  ok(t.total === 0, 'sin ítems total 0');
}

// ---------- Flujo completo por la interfaz ----------
{
  const catalogo = [
    { id: 'c1', desc: 'Cable unipolar 2,5 mm', tipo: 'material', unidad: 'm', precio: 1000, categoria: 'Cables' },
    { id: 'c2', desc: 'Mano de obra boca', tipo: 'mano', unidad: 'boca', precio: 2345, categoria: '' },
    { id: 'c3', desc: 'Caja de luz', tipo: 'material', unidad: 'u', precio: 999, categoria: 'Cajas' },
  ];
  const { w, d, errores } = await cargar('presupuestos', { storage: {
    'pirpinto:presupuestos:catalogo': catalogo,
    'pirpinto:presupuestos:datos': { nombre: 'Juan Pérez', oficio: 'Electricista', telefono: '11 5555 0000', prefijo: 'EL-', proximo: 41 },
  } });
  const X = w.Presupuestos;
  ok(!errores.length, 'sin errores con datos ' + errores.join('\n'));
  ok(d.getElementById('num-actual').textContent === 'EL-0041', 'prefijo y próximo número propios');
  ok(d.getElementById('nota-datos').hidden, 'con mis datos no muestra el aviso');

  escribir(w, d.getElementById('trabajo'), 'Instalación eléctrica cocina');
  escribir(w, d.getElementById('cli-nombre'), 'Marta Gómez');
  escribir(w, d.getElementById('cli-tel'), '011 15 2345-6789');
  escribir(w, d.getElementById('cli-dir'), 'Belgrano 123, Pilar');

  escribir(w, d.getElementById('buscar-cat'), 'cable');
  const res = d.querySelectorAll('#res-cat [data-agregar]');
  ok(res.length === 1, 'buscador del catálogo encuentra 1: ' + res.length);
  res[0].click();
  escribir(w, d.getElementById('buscar-cat'), 'BOCA');
  d.querySelector('#res-cat [data-agregar]').click();
  ok(X.borrador.items.length === 2, 'dos ítems agregados desde el catálogo');
  const cant = d.querySelector('#items .item:first-child input[data-c=cant]');
  escribir(w, cant, '25,5');
  ok(d.querySelector('#items .item:first-child .item-sub').textContent === '$ 25.500', 'subtotal del ítem 25,5 × 1000');
  escribir(w, d.getElementById('buscar-cat'), 'termica 32a');
  ok(d.querySelector('#res-cat [data-libre]'), 'si no está, ofrece ítem libre');
  d.querySelector('#res-cat [data-libre]').click();
  const libre = d.querySelector('#items .item:last-child');
  ok(libre.querySelector('input[data-c=desc]').value === 'termica 32a', 'ítem libre con el texto buscado');
  escribir(w, libre.querySelector('input[data-c=precio]'), '12.000');
  const selTipo = libre.querySelector('select[data-c=tipo]'); selTipo.value = 'otro'; selTipo.dispatchEvent(new w.Event('change', { bubbles: true }));
  ok(X.borrador.items[2].tipo === 'otro' && X.borrador.items[2].precio === 12000, 'ítem libre: precio y tipo');
  ok(libre.querySelector('[data-a-cat]'), 'ítem libre ofrece guardarlo en el catálogo');

  // descuento % y recargo
  escribir(w, d.getElementById('desc-valor'), '10');
  escribir(w, d.getElementById('recargo-etiqueta'), 'IVA');
  escribir(w, d.getElementById('recargo'), '21');
  // subtotal = 25500 + 2345 + 12000 = 39845; desc 3984,5; base 35860,5; recargo 7530,705 -> 7530,71; total 43391,21
  ok(d.getElementById('total-final').textContent === '$ 43.391,21', 'total en pantalla con desc % y recargo: ' + d.getElementById('total-final').textContent);
  ok(/IVA \(21%\)/.test(d.getElementById('totales').textContent), 'recargo con etiqueta editable');
  const sd = d.getElementById('desc-tipo'); sd.value = '$'; sd.dispatchEvent(new w.Event('change', { bubbles: true }));
  escribir(w, d.getElementById('desc-valor'), '845');
  ok(d.getElementById('desc-unidad').textContent === '$', 'descuento en pesos muestra $');
  // 39845 - 845 = 39000 * 1.21 = 47190
  ok(d.getElementById('total-final').textContent === '$ 47.190', 'total con desc en pesos: ' + d.getElementById('total-final').textContent);

  ok(d.getElementById('validez').value === '7', 'validez por defecto 7');
  escribir(w, d.getElementById('pago'), '50% de anticipo y 50% al terminar');
  escribir(w, d.getElementById('plazo'), '3 días hábiles');
  ok(/El presupuesto incluye solo lo detallado/.test(d.getElementById('notas').value), 'notas con texto por defecto');

  // borrador guardado solo
  const guardado = JSON.parse(w.localStorage.getItem('pirpinto:presupuestos:borrador'));
  ok(guardado.items.length === 3 && guardado.cliente.nombre === 'Marta Gómez', 'borrador guardado automáticamente');

  // WhatsApp
  let wa = null; w.P.abrirWhatsapp = (t, tel) => { wa = { t, tel }; };
  d.getElementById('b-wa').click();
  ok(wa && wa.tel === '5491123456789', 'WhatsApp al teléfono normalizado: ' + (wa && wa.tel));
  ok(wa && /presupuesto EL-0041/.test(wa.t) && /Trabajo: Instalación eléctrica cocina/.test(wa.t) && /Total: \$ 47\.190/.test(wa.t), 'texto de WhatsApp con número, trabajo y total');
  const v = X.venceDe({ fecha: hoy, validez: 7 });
  const dd = v.split('-').reverse().join('/');
  ok(wa && wa.t.includes('Válido hasta el ' + dd), 'texto de WhatsApp con validez ' + dd);
  ok(wa && /Te paso el PDF/.test(wa.t) && /Forma de pago: 50%/.test(wa.t) && /Juan Pérez · Electricista/.test(wa.t), 'texto con "te paso el PDF", pago y firma');
  ok(X.historial.length === 1 && X.historial[0].codigo === 'EL-0041', 'al compartir pasa al historial con su número');
  ok(X.datos.proximo === 42, 'próximo número sube a 42');
  ok(X.clientes.length === 1 && X.clientes[0].tel === '011 15 2345-6789', 'cliente guardado solo');
  ok(X.historial[0].total === 47190 && X.historial[0].estado === 'enviado', 'registro con total y estado enviado');

  // volver a compartir no cambia el número
  escribir(w, d.getElementById('plazo'), '4 días hábiles');
  ok(/cambios que todavía no pasaste/.test(d.getElementById('estado-borrador').textContent), 'indica cambios sin pasar al historial');
  d.getElementById('b-guardar').click();
  ok(X.historial.length === 1 && X.historial[0].plazo === '4 días hábiles' && X.datos.proximo === 42, 'guardar de nuevo actualiza sin nuevo número');

  // vista de impresión
  X.pintarImpresion();
  const imp = d.getElementById('impresion');
  ok(/EL-0041/.test(imp.textContent) && /Marta Gómez/.test(imp.textContent) && /\$ 47\.190/.test(imp.textContent), 'vista de impresión con número, cliente y total');
  ok(imp.querySelector('.pdf-pie img')?.getAttribute('src') === 'icons/glifo-claro.svg' && /Hecho con presupuestos de pirpinto/.test(imp.textContent), 'pie con ícono y "Hecho con presupuestos de pirpinto"');
  ok(imp.querySelectorAll('.pdf-grupo').length === 3, 'tabla agrupada por tipo');
  ok(imp.textContent.includes('Válido hasta: ' + dd), 'impresión con válido hasta');
  let impreso = false; w.print = () => { impreso = true; };
  d.getElementById('b-pdf').click(); await espera(10);
  const dlg = d.querySelector('dialog[open]');
  ok(dlg && /Guardar como PDF/.test(dlg.textContent), 'aviso de "Guardar como PDF" antes de imprimir');
  dlg.querySelector('#no-mas').checked = true;
  dlg.querySelector('[data-v=si]').click(); await espera(10);
  ok(impreso, 'llama a window.print');
  ok(d.title.startsWith('Presupuesto EL-0041 Marta Gómez'), 'título del PDF con número y cliente');
  ok(X.datos.avisoPDF === false, 'no volver a mostrar el aviso');

  // nuevo presupuesto: segundo número
  w.P.confirmar = async () => true;
  d.getElementById('b-nuevo').click(); await espera(10);
  ok(X.borrador.items.length === 0 && d.getElementById('num-actual').textContent === 'EL-0042', 'empezar otro: vacío con EL-0042');
  ok(!d.getElementById('campo-cli-sel').hidden && d.querySelectorAll('#cli-sel option').length === 2, 'selector de clientes guardados');
  const cs = d.getElementById('cli-sel'); cs.value = X.clientes[0].id; cs.dispatchEvent(new w.Event('change', { bubbles: true }));
  ok(d.getElementById('cli-nombre').value === 'Marta Gómez' && d.getElementById('cli-dir').value === 'Belgrano 123, Pilar', 'elegir cliente guardado completa los datos');
  d.getElementById('b-guardar').click();
  ok(X.historial.length === 1, 'sin ítems no se guarda');
  X.agregarDeCatalogo('c3');
  d.getElementById('b-guardar').click();
  ok(X.historial.length === 2 && X.historial[0].codigo === 'EL-0042' && X.datos.proximo === 43, 'numeración correlativa EL-0042');

  // historial: resumen, estado, duplicar con precios actualizados
  P_hist: {
    w.location.hash = '#historial'; await espera(20);
    ok(!d.getElementById('historial').hidden, 'pestaña historial');
    ok(d.querySelectorAll('#lista-hist li[data-id]').length === 2, 'dos presupuestos en el historial');
    const li41 = [...d.querySelectorAll('#lista-hist li[data-id]')].find(li => /EL-0041/.test(li.textContent));
    const sel = li41.querySelector('[data-estado]'); sel.value = 'aceptado'; sel.dispatchEvent(new w.Event('change', { bubbles: true }));
    ok(X.historial.find(p => p.codigo === 'EL-0041').estado === 'aceptado', 'cambiar estado a aceptado');
    const r = X.resumenHistorial();
    ok(r.enviadosMes === 2 && r.aceptadosMes === 1 && r.sumaAceptadosMes === 47190, 'resumen del mes: 2 enviados, aceptados $ 47.190');
    ok(/\$ 47\.190/.test(d.getElementById('hist-resumen').textContent), 'resumen en pantalla');
    // subo el precio del cable en el catálogo y duplico
    X.catalogo = X.catalogo.map(c => c.id === 'c1' ? { ...c, precio: 1200 } : c);
    const li = [...d.querySelectorAll('#lista-hist li[data-id]')].find(li => /EL-0041/.test(li.textContent));
    li.querySelector('[data-duplicar]').click(); await espera(10);
    const dd2 = d.querySelector('dialog[open]');
    ok(dd2 && dd2.querySelector('#dup-act')?.checked, 'duplicar ofrece actualizar precios');
    dd2.querySelector('[data-v=si]').click(); await espera(10);
    ok(!d.getElementById('nuevo').hidden, 'duplicar lleva a Nuevo');
    const nb = X.borrador;
    ok(!nb.historialId && !nb.fecha && d.getElementById('num-actual').textContent === 'EL-0043', 'copia con número nuevo EL-0043 y sin fecha vieja');
    ok(nb.items.find(i => i.catId === 'c1').precio === 1200, 'copia con precio del catálogo actualizado');
    ok(nb.items.find(i => i.desc === 'termica 32a').precio === 12000, 'ítem libre conserva su precio');
    ok(nb.cliente.nombre === 'Marta Gómez' && nb.trabajo === 'Instalación eléctrica cocina', 'copia con cliente y trabajo');
    const sinAct = X.duplicar(X.historial.find(p => p.codigo === 'EL-0041'), false);
    ok(sinAct.borrador.items.find(i => i.catId === 'c1').precio === 1000 && sinAct.cambiados === 0, 'duplicar sin actualizar conserva precios');
    d.getElementById('b-guardar').click();
    ok(X.historial[0].codigo === 'EL-0043' && X.historial[0].fecha === hoy, 'copia guardada con fecha de hoy');
    // borrar
    w.location.hash = '#historial'; await espera(20);
    const li43 = [...d.querySelectorAll('#lista-hist li[data-id]')].find(li => /EL-0043/.test(li.textContent));
    li43.querySelector('[data-borrar]').click(); await espera(10);
    ok(X.historial.length === 2 && !X.historial.some(p => p.codigo === 'EL-0043'), 'borrar del historial');
    ok(!X.borrador.historialId, 'el borrador abierto queda como nuevo al borrarlo del historial');
    // abrir
    const li42 = [...d.querySelectorAll('#lista-hist li[data-id]')].find(li => /EL-0042/.test(li.textContent));
    li42.querySelector('[data-abrir]').click(); await espera(10);
    ok(X.borrador.codigo === 'EL-0042' && d.getElementById('num-actual').textContent === 'EL-0042', 'abrir carga el presupuesto');
  }
  ok(!errores.length, 'sin errores de JS en el flujo ' + errores.join('\n'));
  ok(!/undefined|NaN/.test(d.body.innerHTML.replace(/data:image[^"]*/g, '')), 'sin undefined ni NaN después del flujo');
}

// ---------- Estado vencido ----------
{
  const { w } = await cargar('presupuestos');
  const X = w.Presupuestos;
  ok(X.estadoDe({ estado: 'enviado', fecha: '2026-12-01', validez: 7 }, '2026-12-08') === 'enviado', 'el último día de validez sigue enviado');
  ok(X.estadoDe({ estado: 'enviado', fecha: '2026-12-01', validez: 7 }, '2026-12-09') === 'vencido', 'al día siguiente queda vencido');
  ok(X.estadoDe({ estado: 'aceptado', fecha: '2026-01-01', validez: 7 }, '2026-12-09') === 'aceptado', 'aceptado no vence');
  ok(X.estadoDe({ estado: 'rechazado', fecha: '2026-01-01', validez: 7 }, '2026-12-09') === 'rechazado', 'rechazado no vence');
  ok(X.venceDe({ fecha: '2026-12-28', validez: 7 }) === '2027-01-04', 'validez cruza el año');
}
{
  const viejo = { id: 'h1', numero: 3, codigo: 'P-0003', fecha: '2025-01-10', validez: 7, estado: 'enviado', total: 1000, cliente: { nombre: 'Ana' }, trabajo: 'Pintura', items: [] };
  const { d } = await cargar('presupuestos', { hash: '#historial', storage: { 'pirpinto:presupuestos:historial': [viejo] } });
  const et = d.querySelector('#lista-hist li .etiqueta');
  ok(et && et.textContent === 'Vencido' && et.classList.contains('aviso'), 'historial muestra Vencido');
}

// ---------- Teléfonos ----------
{
  const { w } = await cargar('presupuestos');
  const T = w.Presupuestos.telWhatsapp;
  ok(T('11 2345 6789') === '5491123456789', 'tel 10 dígitos');
  ok(T('+54 9 11 2345-6789') === '5491123456789', 'tel internacional con 9');
  ok(T('+54 11 2345 6789') === '5491123456789', 'tel internacional sin 9');
  ok(T('0221 15 555-1234') === '5492215551234', 'tel con 0 y 15 (área de 3)');
  ok(T('02322 15 45-6789') === '5492322456789', 'tel con 0 y 15 (área de 4)');
  ok(T('') === '', 'tel vacío');
}

// ---------- Actualizar precios ----------
{
  const catalogo = [
    { id: 'a', desc: 'Cable', tipo: 'material', unidad: 'm', precio: 1000, categoria: 'Cables' },
    { id: 'b', desc: 'Boca', tipo: 'mano', unidad: 'boca', precio: 2345, categoria: '' },
    { id: 'c', desc: 'Caja', tipo: 'material', unidad: 'u', precio: 999, categoria: 'Cajas' },
  ];
  const { w, d, errores } = await cargar('presupuestos', { hash: '#catalogo', storage: { 'pirpinto:presupuestos:catalogo': catalogo } });
  const X = w.Presupuestos;
  ok(d.querySelectorAll('#lista-cat li[data-id]').length === 3, 'catálogo lista 3 ítems');
  ok(d.querySelectorAll('#lista-cat .cat-grupo').length === 3, 'catálogo agrupado por categoría');
  ok(/Todavía no actualizaste/.test(d.getElementById('cat-fecha').textContent), 'sin fecha de actualización');
  let c = X.calcularAumento(catalogo, { pct: 10, paso: 10, alcance: 'todos' });
  ok(c.map(x => x.despues).join() === '1100,2580,1100', '10% redondeando a $10: ' + c.map(x => x.despues).join());
  c = X.calcularAumento(catalogo, { pct: 10, paso: 1, alcance: 'todos' });
  ok(c.map(x => x.despues).join() === '1100,2580,1099', '10% redondeando a $1: ' + c.map(x => x.despues).join());
  c = X.calcularAumento(catalogo, { pct: 7, paso: 100, alcance: 'tipo:mano' });
  ok(c.length === 1 && c[0].despues === 2600, 'solo mano de obra a $100');
  c = X.calcularAumento(catalogo, { pct: 5, paso: 0, alcance: 'cat:Cajas' });
  ok(c.length === 1 && c[0].despues === 1048.95, 'por categoría sin redondeo');
  ok(X.catalogo[0].precio === 1000, 'calcular no cambia nada (vista previa)');
  // por la interfaz
  d.getElementById('b-cat-aumento').click(); await espera(10);
  const dlg = d.querySelector('dialog[open]');
  ok(dlg && dlg.querySelector('#b-aplicar').disabled, 'sin porcentaje no se puede aplicar');
  escribir(w, dlg.querySelector('[name=pct]'), '10');
  const sel = dlg.querySelector('[name=alcance]'); sel.value = 'tipo:material'; sel.dispatchEvent(new w.Event('change', { bubbles: true }));
  const filas = dlg.querySelectorAll('#vista-aumento tbody tr');
  ok(filas.length === 2 && /\$ 1\.100/.test(filas[0].textContent), 'vista previa con 2 materiales');
  ok(dlg.querySelector('#b-aplicar').textContent === 'Actualizar 2 precios', 'botón dice cuántos precios');
  ok(X.catalogo[0].precio === 1000, 'la vista previa no cambia precios');
  dlg.querySelector('#b-aplicar').click(); await espera(10);
  ok(X.catalogo.map(x => x.precio).join() === '1100,2345,1100', 'aplicar cambia solo materiales: ' + X.catalogo.map(x => x.precio).join());
  ok(X.catFecha && /Precios actualizados el \d\d\/\d\d/.test(d.getElementById('cat-fecha').textContent), 'muestra "precios actualizados el dd/mm"');
  ok(!errores.length, 'sin errores en catálogo ' + errores.join('\n'));
}

// ---------- CSV ida y vuelta ----------
{
  const catalogo = [
    { id: 'a', desc: 'Caño 1/2" termofusión', tipo: 'material', unidad: 'tira', precio: 4567.5, categoria: 'Agua; fría' },
    { id: 'b', desc: 'Visita técnica', tipo: 'mano', unidad: 'global', precio: 15000, categoria: '' },
    { id: 'c', desc: 'Flete', tipo: 'otro', unidad: '', precio: 0.25, categoria: 'Varios' },
  ];
  const { w } = await cargar('presupuestos', { storage: { 'pirpinto:presupuestos:catalogo': catalogo } });
  const X = w.Presupuestos;
  const csv = X.catalogoACSV(catalogo);
  ok(csv.startsWith('\ufeffdescripción;tipo;unidad;precio;categoría'), 'CSV con encabezado');
  ok(csv.includes('"Caño 1/2"" termofusión"') && csv.includes('4567,5') && csv.includes('mano de obra'), 'CSV con comillas escapadas, coma decimal y tipo legible');
  X.catalogo = [];
  const r = X.importarCatalogo(csv);
  ok(r.nuevos === 3 && r.actualizados === 0, 'importa 3 nuevos');
  const back = X.catalogo.map(({ id, ...x }) => x);
  const orig = catalogo.map(({ id, ...x }) => x);
  ok(JSON.stringify(back) === JSON.stringify(orig), 'CSV ida y vuelta igual\n' + JSON.stringify(back) + '\n' + JSON.stringify(orig));
  const r2 = X.importarCatalogo('descripcion;tipo;unidad;precio;categoria\r\nvisita TÉCNICA;M.O.;global;"18.000";\r\nTornillo;material;u;12,5;Fijaciones\r\n');
  ok(r2.nuevos === 1 && r2.actualizados === 1, 'reimportar actualiza por descripción');
  ok(X.catalogo.find(x => x.desc === 'visita TÉCNICA').precio === 18000 && X.catalogo.find(x => x.desc === 'Tornillo').precio === 12.5, 'precios en formato argentino');
  ok(X.importarCatalogo('desc,tipo,unidad,precio\nArandela,material,u,3').nuevos === 1, 'acepta CSV con comas');
}

// ---------- Escape en la vista de impresión ----------
{
  const malo = '<b>Juan "el" O\'Neil</b>';
  const { w, d } = await cargar('presupuestos', { storage: {
    'pirpinto:presupuestos:datos': { nombre: malo, oficio: '<img src=x onerror=alert(1)>', direccion: 'a & b' },
    'pirpinto:presupuestos:borrador': {
      cliente: { nombre: '<b>Marta</b> "La" \'Jefa\'', tel: '<i>11</i>', dir: '"Calle" <script>' },
      trabajo: '<u>Trabajo</u>', notas: 'línea 1\n<b>línea 2</b>', pago: '<em>x</em>', plazo: '"3"',
      recargoEtiqueta: '<s>IVA</s>', recargo: 21,
      items: [{ id: 'i1', desc: '<b>Cable</b> "2,5"', tipo: 'material', cant: 1, unidad: '<m>', precio: 100 }],
    },
  } });
  const X = w.Presupuestos;
  X.pintarImpresion();
  const imp = d.getElementById('impresion');
  ok(!imp.querySelector('b,i,u,em,s,script,m') && !imp.querySelector('img[onerror]'), 'sin etiquetas inyectadas en la impresión');
  ok(imp.textContent.includes(malo) && imp.textContent.includes('<b>Marta</b> "La" \'Jefa\''), 'nombres con < y comillas se ven literales');
  ok(imp.querySelector('h1').textContent === malo, 'encabezado escapado');
  ok(imp.innerHTML.includes('línea 1<br>&lt;b&gt;línea 2&lt;/b&gt;'), 'notas con saltos de línea y escapadas');
  ok(/<s>IVA<\/s> \(21%\)/.test(imp.textContent), 'etiqueta de recargo escapada');
  ok(!d.querySelector('#items b') && !d.querySelector('#totales s'), 'pantalla de Nuevo también escapada');
  const html = X.htmlImpresion(X.borrador);
  ok(!/<b>|<script>/.test(html), 'htmlImpresion no deja HTML crudo');
  // WhatsApp con datos raros: es texto plano
  ok(X.textoWhatsapp(X.borrador).includes('Hola <b>Marta</b>'), 'WhatsApp usa el texto tal cual (es texto plano)');
}

// ---------- Catálogo por la interfaz, Mis datos y clientes ----------
{
  const { w, d, errores } = await cargar('presupuestos', { hash: '#catalogo' });
  const X = w.Presupuestos;
  ok(/catálogo está vacío/.test(d.getElementById('lista-cat').textContent), 'catálogo vacío con ayuda');
  d.getElementById('b-cat-agregar').click(); await espera(10);
  let dlg = d.querySelector('dialog[open]');
  dlg.querySelector('button[type=submit]').click(); await espera(10);
  ok(d.querySelector('dialog[open]') && /Escribí la descripción/.test(dlg.textContent), 'no guarda ítem sin descripción');
  escribir(w, dlg.querySelector('[name=desc]'), 'Látex interior 20 l');
  dlg.querySelector('[name=tipo]').value = 'material';
  escribir(w, dlg.querySelector('[name=precio]'), '85.400,50');
  escribir(w, dlg.querySelector('[name=categoria]'), 'Pinturas');
  dlg.querySelector('button[type=submit]').click(); await espera(10);
  ok(X.catalogo.length === 1 && X.catalogo[0].precio === 85400.5 && X.catalogo[0].categoria === 'Pinturas', 'agregar ítem al catálogo desde el diálogo');
  ok(/\$ 85\.400,50/.test(d.getElementById('lista-cat').textContent), 'precio en formato argentino en la lista');
  d.querySelector('#lista-cat [data-editar]').click(); await espera(10);
  dlg = d.querySelector('dialog[open]');
  ok(dlg.querySelector('[name=precio]').value === '85.400,5', 'editar trae el precio');
  escribir(w, dlg.querySelector('[name=precio]'), '90000');
  dlg.querySelector('button[type=submit]').click(); await espera(10);
  ok(X.catalogo[0].precio === 90000, 'editar precio');
  w.P.confirmar = async () => true;
  d.querySelector('#lista-cat [data-borrar]').click(); await espera(10);
  ok(X.catalogo.length === 0, 'borrar del catálogo');
  // guardar ítem libre en el catálogo
  w.location.hash = '#nuevo'; await espera(20);
  d.getElementById('b-item-libre').click();
  const it = d.querySelector('#items .item');
  escribir(w, it.querySelector('[data-c=desc]'), 'Mano de obra pintura');
  const st = it.querySelector('[data-c=tipo]'); st.value = 'mano'; st.dispatchEvent(new w.Event('change', { bubbles: true }));
  escribir(w, it.querySelector('[data-c=precio]'), '3.500');
  it.querySelector('[data-a-cat]').click();
  ok(X.catalogo.length === 1 && X.catalogo[0].tipo === 'mano' && X.catalogo[0].precio === 3500 && X.borrador.items[0].catId === X.catalogo[0].id, 'guardar ítem libre en el catálogo');
  ok(!d.querySelector('#items [data-a-cat]'), 'ya no ofrece guardarlo de nuevo');
  // Mis datos
  w.location.hash = '#datos'; await espera(20);
  escribir(w, d.querySelector('[data-d=nombre]'), 'Pinturas Sol');
  escribir(w, d.querySelector('[data-d=prefijo]'), 'PS ');
  escribir(w, d.querySelector('[data-d=proximo]'), '120');
  escribir(w, d.querySelector('[data-d=validez]'), '5');
  escribir(w, d.querySelector('[data-d=condiciones]'), 'Mis condiciones');
  ok(X.datos.nombre === 'Pinturas Sol' && X.datos.proximo === 120 && X.datos.validez === 5, 'mis datos se guardan');
  ok(d.getElementById('ej-numero').textContent.includes('PS 0120'), 'muestra cómo queda el número');
  ok(JSON.parse(w.localStorage.getItem('pirpinto:presupuestos:datos')).prefijo === 'PS ', 'datos en localStorage');
  const nb = X.borradorNuevo();
  ok(nb.validez === 5 && nb.notas === 'Mis condiciones', 'presupuesto nuevo usa validez y condiciones por defecto');
  ok(d.getElementById('b-logo-quitar').hidden && /Sin logo/.test(d.getElementById('logo-vista').textContent), 'sin logo');
  // cliente guardado se puede borrar
  w.location.hash = '#nuevo'; await espera(20);
  escribir(w, d.getElementById('cli-nombre'), 'Pedro');
  d.getElementById('b-guardar').click();
  ok(X.historial[0].codigo === 'PS 0120', 'usa prefijo y número de Mis datos');
  w.location.hash = '#datos'; await espera(20);
  ok(d.querySelectorAll('#lista-clientes li[data-id]').length === 1, 'cliente en Mis datos');
  d.querySelector('#lista-clientes [data-borrar]').click(); await espera(10);
  ok(X.clientes.length === 0, 'borrar cliente guardado');
  ok(!errores.length, 'sin errores ' + errores.join('\n'));
}

fin();
