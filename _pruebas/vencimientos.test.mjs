import { cargar, escribir, ok, fin } from './harness.mjs';

function isoLocal(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function enDias(n) { const d = new Date(); d.setDate(d.getDate() + n); return isoLocal(d); }
function ddmm(iso) { const [a, m, d] = iso.split('-'); return `${d}/${m}/${a}`; }
const HOY = enDias(0);
const K = 'pirpinto:vencimientos:';
const sem = s => s;

const productos = [
  { id: 'a', producto: 'Yogur bebible', vence: enDias(-2), cantidad: 6, lugar: 'heladera', lote: 'L1' },
  { id: 'b', producto: 'Leche entera', vence: enDias(0), cantidad: 12, lugar: 'heladera', lote: '' },
  { id: 'c', producto: 'Galletitas <b>x</b>', vence: enDias(5), cantidad: 3, lugar: 'góndola 2', lote: '' },
  { id: 'd', producto: 'Arroz', vence: enDias(7), cantidad: 10, lugar: 'depósito', lote: '' },
  { id: 'e', producto: 'Fideos', vence: enDias(8), cantidad: 4, lugar: 'góndola 1', lote: '' },
  { id: 'f', producto: 'Harina', vence: enDias(30), cantidad: 2, lugar: 'depósito', lote: '' },
  { id: 'g', producto: 'Aceite', vence: enDias(31), cantidad: 1.5, lugar: 'góndola 3', lote: 'A;B' },
  { id: 'h', producto: 'Té', vence: enDias(200), cantidad: 20, lugar: 'góndola 3', lote: '' },
];

console.log('Carga y agrupado');
let { w, d, errores } = await cargar('vencimientos', { storage: { [K + 'productos']: productos, [K + 'ajustes']: { semana: 7, mes: 30, negocio: 'Almacén Don Pepe' } } });
ok(!errores.length, 'sin errores de JS ' + errores.join('\n'));
ok(d.querySelector('.barra .nombre')?.textContent.startsWith('vencimientos'), 'barra con nombre');
ok(d.querySelectorAll('.pestanas button').length === 4, '4 pestañas');
ok(!d.getElementById('proximos').hidden && d.getElementById('cargar').hidden, 'arranca en Próximos');
const V = w.Vencimientos;
const g = V.agrupar(undefined, HOY);
ok(g.vencidos.map(p => p.id).join() === 'a', 'vencidos: a');
ok(g.semana.map(p => p.id).join() === 'b,c,d', 'esta semana (0 a 7): b,c,d → ' + g.semana.map(p => p.id).join());
ok(g.mes.map(p => p.id).join() === 'e,f', 'este mes (8 a 30): e,f');
ok(g.despues.map(p => p.id).join() === 'g,h', 'más adelante: g,h');
ok(V.etiqueta(-2).txt === 'venció hace 2 días' && V.etiqueta(-2).clase === 'mal', 'etiqueta venció hace 2 días (mal)');
ok(V.etiqueta(-1).txt === 'venció ayer', 'venció ayer');
ok(V.etiqueta(0).txt === 'vence hoy' && V.etiqueta(0).clase === 'mal', 'vence hoy (mal)');
ok(V.etiqueta(3).txt === 'vence en 3 días' && V.etiqueta(3).clase === 'aviso', 'vence en 3 días (aviso)');
ok(V.etiqueta(100).clase === 'ok', 'lejano: ok');
const res = d.getElementById('resumen').textContent;
ok(/Vencidos1/.test(res) && /Esta semana3/.test(res) && /Este mes2/.test(res) && /Más adelante2/.test(res), 'resumen con cantidades: ' + res);
ok(d.querySelectorAll('#grupos .grupo').length === 4, '4 grupos pintados');
ok(d.querySelector('.g-vencidos .etiqueta.mal')?.textContent === 'venció hace 2 días', 'fila vencida con etiqueta roja');
ok(d.querySelector('#grupos').innerHTML.includes('Galletitas &lt;b&gt;x&lt;/b&gt;'), 'nombre escapado');
ok(!d.getElementById('alerta').hidden && /1 producto vencido y 3 que vencen esta semana/.test(d.getElementById('alerta').textContent), 'aviso arriba: ' + d.getElementById('alerta').textContent);
ok(d.title.startsWith('(4) '), 'título con urgentes: ' + d.title);
const html = d.body.innerHTML;
ok(!/undefined|NaN/.test(html), 'sin undefined ni NaN en el HTML');

console.log('Umbrales');
escribir(w, d.getElementById('a-semana'), '3');
ok(V.ajustes.semana === 3, 'semana = 3');
ok(V.agrupar(undefined, HOY).semana.map(p => p.id).join() === 'b', 'con semana 3 solo b esta semana');
ok(V.agrupar(undefined, HOY).mes.length === 4, 'c,d,e,f pasan a este mes');
escribir(w, d.getElementById('a-mes'), '60');
ok(V.agrupar(undefined, HOY).despues.map(p => p.id).join() === 'h', 'con mes 60 solo h más adelante');
ok(JSON.parse(w.localStorage.getItem(K + 'ajustes')).mes === 60, 'ajustes guardados');
escribir(w, d.getElementById('a-semana'), '7'); escribir(w, d.getElementById('a-mes'), '30');

console.log('WhatsApp');
const t = V.textoWhatsapp(HOY);
ok(t.startsWith('*Vencimientos · Almacén Don Pepe*'), 'encabezado con negocio');
ok(t.includes('*Ya vencidos*\n• Yogur bebible x6 (heladera, lote L1): venció hace 2 días, ' + ddmm(enDias(-2))), 'línea vencido:\n' + t);
ok(t.includes('• Leche entera x12 (heladera): vence hoy'), 'línea vence hoy');
ok(t.includes('*Vencen en los próximos 7 días*'), 'sección esta semana');
ok(!t.includes('Fideos') && !t.includes('Té'), 'no incluye lo de más adelante');
ok(t.endsWith('Hecho con Vencimientos de pirpinto'), 'pie del mensaje');

console.log('Sacar → historial');
// Desde la interfaz: tocar "Ya lo saqué" en el yogur vencido
d.querySelector('li[data-id=a] button[data-a=sacar]').click();
let dlg = d.querySelector('dialog[open]');
ok(dlg && dlg.querySelector('input[name=motivo][value=descartado]').checked, 'diálogo con "descartado" preseleccionado para vencido');
dlg.querySelector('form').dispatchEvent(new w.Event('submit', { cancelable: true }));
await new Promise(r => setTimeout(r, 20));
ok(!V.productos.some(p => p.id === 'a'), 'yogur salió de la lista');
ok(V.historial[0].producto === 'Yogur bebible' && V.historial[0].motivo === 'descartado' && V.historial[0].sacado === HOY, 'yogur en historial como descartado hoy');
ok(V.descartadasVencidas(HOY) === 6, 'descartadas vencidas últimos 30 días = 6');
// parcial: vender 5 de 12 leches
const h2 = V.sacar('b', 'vendido', 5, HOY);
ok(h2.cantidad === 5 && V.productos.find(p => p.id === 'b').cantidad === 7, 'sacar parcial deja 7 en la lista');
// descartado pero no vencido: no suma
V.sacar('h', 'descartado', 0, HOY);
ok(V.descartadasVencidas(HOY) === 6, 'descartado sin vencer no cuenta');
// uno viejo (hace 40 días) no cuenta
V.historial.push({ id: 'viejo', producto: 'X', vence: enDias(-50), cantidad: 9, lugar: '', lote: '', sacado: enDias(-40), motivo: 'descartado' });
ok(V.descartadasVencidas(HOY) === 6, 'descartado hace 40 días no cuenta');
V.pintarTodo();
ok(/Unidades descartadas vencidas en los últimos 30 días6/.test(d.getElementById('h-resumen').textContent), 'número en historial');
escribir(w, d.getElementById('h-filtro'), 'vendido');
ok(d.querySelectorAll('#h-lista li[data-id]').length === 1, 'filtro por motivo vendido: 1');
escribir(w, d.getElementById('h-filtro'), '');
ok(d.querySelectorAll('#h-lista li[data-id]').length === 4, 'sin filtro: 4');
// devolver a la lista
const idTe = V.historial.find(h => h.producto === 'Té').id;
d.querySelector(`#h-lista li[data-id="${idTe}"] button[data-a=devolver]`).click();
ok(V.productos.some(p => p.producto === 'Té') && !V.historial.some(h => h.producto === 'Té'), 'volver a la lista');
ok(JSON.parse(w.localStorage.getItem(K + 'historial')).length === 3, 'historial guardado');

console.log('Borrar con confirmación');
d.querySelector('li[data-id=e] button[data-a=borrar]').click();
dlg = d.querySelector('dialog[open]');
ok(dlg && /Fideos/.test(dlg.textContent), 'pide confirmación');
dlg.close('si'); await new Promise(r => setTimeout(r, 20));
ok(!V.productos.some(p => p.id === 'e'), 'borrado');

console.log('Editar');
d.querySelector('li[data-id=f] button[data-a=editar]').click();
dlg = d.querySelector('dialog[open]');
dlg.querySelector('input[name=cantidad]').value = '1.234,5';
dlg.querySelector('input[name=vence]').value = enDias(2);
dlg.querySelector('form').dispatchEvent(new w.Event('submit', { cancelable: true }));
await new Promise(r => setTimeout(r, 20));
const f = V.productos.find(p => p.id === 'f');
ok(f.cantidad === 1234.5 && f.vence === enDias(2), 'editar cantidad y fecha');
ok(d.querySelector('.g-semana li[data-id=f]'), 'pasó a esta semana');

console.log('Cargar');
d.getElementById('tab-cargar').click();
ok(!d.getElementById('cargar').hidden, 'pestaña Cargar');
ok([...d.querySelectorAll('#dl-productos option')].some(o => o.value === 'Arroz'), 'sugerencias de productos');
ok([...d.querySelectorAll('#dl-lugares option')].some(o => o.value === 'depósito'), 'sugerencias de lugares');
d.querySelector('.atajos button[data-meses="3"]').click();
const esperado3 = (() => { const x = new Date(); const dia = x.getDate(); x.setDate(1); x.setMonth(x.getMonth() + 3); const ult = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate(); x.setDate(Math.min(dia, ult)); return isoLocal(x); })();
ok(d.getElementById('c-vence').value === esperado3, 'atajo 3 meses: ' + d.getElementById('c-vence').value);
ok(V.sumarMeses('2026-01-31', 1) === '2026-02-28', '31/1 + 1 mes = 28/2');
ok(V.sumarMeses('2026-08-31', 6) === '2027-02-28', '31/8 + 6 meses = 28/2/2027');
d.getElementById('c-producto').value = 'Mermelada';
d.getElementById('c-cantidad').value = '8';
d.getElementById('c-lugar').value = 'góndola 4';
d.getElementById('f-cargar').dispatchEvent(new w.Event('submit', { cancelable: true }));
const mer = V.productos.find(p => p.producto === 'Mermelada');
ok(mer && mer.vence === esperado3 && mer.cantidad === 8 && mer.lugar === 'góndola 4', 'producto cargado');
ok(d.activeElement === d.getElementById('c-producto') && d.getElementById('c-producto').value === '', 'foco en producto y vacío');
ok(d.getElementById('c-lugar').value === 'góndola 4', 'lugar queda para el siguiente');
ok(/Mermelada/.test(d.getElementById('ultimos').textContent), 'aparece en últimos cargados');
ok(/Guardado: Mermelada/.test(d.getElementById('p-toast')?.textContent || ''), 'aviso de guardado');
// sin fecha → no guarda
const n = V.productos.length;
d.getElementById('c-producto').value = 'Sin fecha';
d.getElementById('f-cargar').dispatchEvent(new w.Event('submit', { cancelable: true }));
ok(V.productos.length === n && /fecha/.test(d.getElementById('p-toast').textContent), 'sin fecha no guarda y avisa');

console.log('CSV ida y vuelta');
const csv = V.csvProductos();
ok(csv.startsWith('\ufeffproducto;vencimiento;cantidad;lugar;lote'), 'cabecera CSV');
ok(csv.includes('Aceite;' + ddmm(enDias(31)) + ';1,5;góndola 3;"A;B"'), 'fila con decimal y lote con ; entre comillas');
const antes = V.productos.map(p => [p.producto, p.vence, p.cantidad, p.lugar, p.lote].join('|')).sort();
// otra carga vacía, importar
({ w, d, errores } = await cargar('vencimientos'));
const V2 = w.Vencimientos;
ok(!errores.length, 'sin errores (app vacía) ' + errores.join('\n'));
ok(/Todavía no cargaste productos/.test(d.getElementById('grupos').textContent), 'estado vacío');
ok(d.getElementById('alerta').hidden && !/^\(/.test(d.title), 'sin aviso ni número en el título');
const r = V2.importar(csv);
ok(r.nuevos.length === antes.length && r.malas === 0, `importó ${r.nuevos.length} de ${antes.length}`);
const despues = V2.productos.map(p => [p.producto, p.vence, p.cantidad, p.lugar, p.lote].join('|')).sort();
ok(JSON.stringify(antes) === JSON.stringify(despues), 'CSV ida y vuelta idéntico');
const r2 = V2.importar(csv);
ok(r2.nuevos.length === 0 && r2.repetidos === antes.length, 'reimportar no duplica');
const r3 = V2.leerCSV('Producto;Vencimiento;Cantidad;Lugar;Lote\nCafé;5/3/27;2;barra;\nMalo;31/02/2027;1;;\nSin fecha;;1;;\n"Queso ""cremoso""";2027-01-10;1,5;heladera;Q9');
ok(r3.nuevos.length === 2 && r3.malas === 2, 'lee fechas cortas y descarta inválidas');
ok(r3.nuevos[0].vence === '2027-03-05' && r3.nuevos[1].producto === 'Queso "cremoso"' && r3.nuevos[1].cantidad === 1.5, 'comillas y decimales');
ok(V2.leerCSV('Producto Nuevo;10/10/2027;1;;').nuevos.length === 1, 'primera fila con datos no se toma como cabecera');
V2.pintarTodo();
ok(!/undefined|NaN/.test(d.body.innerHTML), 'sin undefined ni NaN después de importar');

console.log('Menú');
d.getElementById('p-menu').click();
ok(d.querySelector('dialog[open] .menu-lista'), 'menú abre');
void sem;
fin();
