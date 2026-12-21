import { cargar, escribir, ok, fin } from './harness.mjs';

function isoLocal(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
const HOY = isoLocal(new Date());
const YM = HOY.slice(0, 7);
const prev = (() => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return isoLocal(d).slice(0, 7); })();
const K = 'pirpinto:caja:';
const espera = (ms = 20) => new Promise(r => setTimeout(r, ms));
const cerca = (a, b) => Math.abs(a - b) < 0.005;

const medios = [
  { id: 'ef', nombre: 'Efectivo', tasa: 0, iva: false, activo: true, efectivo: true },
  { id: 'tr', nombre: 'Transferencia', tasa: 0, iva: false, activo: true },
  { id: 'qr', nombre: 'QR', tasa: 0.8, iva: false, activo: true },
  { id: 'de', nombre: 'Débito', tasa: 1.35, iva: true, activo: true },
  { id: 'cr', nombre: 'Crédito', tasa: 6.29, iva: false, activo: true },
];

console.log('Carga');
let { w, d, errores } = await cargar('caja', { storage: { [K + 'ajustes']: { negocio: 'Kiosco La Esquina', medios } } });
ok(!errores.length, 'sin errores de JS ' + errores.join('\n'));
ok(d.querySelector('.barra .nombre')?.textContent.startsWith('caja'), 'barra con nombre');
ok(d.querySelectorAll('.pestanas button').length === 3, '3 pestañas');
ok(d.getElementById('h-fecha').value === HOY, 'fecha por defecto hoy');
ok(d.querySelectorAll('#ventas input[data-medio]').length === 5, '5 medios en ventas');
const C = w.Caja;

console.log('Caso armado a mano');
escribir(w, d.getElementById('h-fondo'), '20.000');
const venta = (id, v) => escribir(w, d.querySelector(`#ventas input[data-medio="${id}"]`), v);
venta('ef', '50.000'); venta('tr', '15.000'); venta('qr', '10.000'); venta('de', '8.000'); venta('cr', '9.000');
d.getElementById('b-gasto').click();
let li = d.querySelector('#gastos li:last-child');
escribir(w, li.querySelector('[data-c=concepto]'), 'Proveedor de pan'); escribir(w, li.querySelector('[data-c=monto]'), '5.000');
d.getElementById('b-gasto').click();
li = d.querySelector('#gastos li:last-child');
escribir(w, li.querySelector('[data-c=concepto]'), 'Luz'); escribir(w, li.querySelector('[data-c=monto]'), '3.000');
const chk = li.querySelector('[data-c=efectivo]'); chk.checked = false; chk.dispatchEvent(new w.Event('change', { bubbles: true }));
d.getElementById('b-retiro').click();
li = d.querySelector('#gastos li:last-child');
ok(li.querySelector('[data-c=tipo]').value === 'retiro', 'botón retiro crea un retiro');
escribir(w, li.querySelector('[data-c=concepto]'), 'Retiro del dueño'); escribir(w, li.querySelector('[data-c=monto]'), '10.000');
escribir(w, d.getElementById('h-contado'), '54.500');

const c = C.armarCierre();
const t = c.totales;
// Cuentas hechas a mano:
// vendido 50.000+15.000+10.000+8.000+9.000 = 92.000
// comisiones: QR 10.000×0,8% = 80; Débito 8.000×1,35%×1,21 = 130,68; Crédito 9.000×6,29% = 566,10 → 776,78
// neto 92.000−776,78 = 91.223,22; gastos 5.000+3.000 = 8.000; retiros 10.000 (no es gasto)
// resultado 91.223,22−8.000 = 83.223,22
// esperado 20.000+50.000−5.000−10.000 = 55.000; contado 54.500 → falta 500
ok(t.vendido === 92000, 'total vendido 92.000');
ok(cerca(c.ventas.find(v => v.medioId === 'qr').comision, 80), 'comisión QR 80');
ok(cerca(c.ventas.find(v => v.medioId === 'de').comision, 130.68), 'comisión débito + IVA 130,68');
ok(cerca(c.ventas.find(v => v.medioId === 'cr').comision, 566.10), 'comisión crédito 566,10');
ok(cerca(t.comisiones, 776.78), 'comisiones 776,78: ' + t.comisiones);
ok(cerca(t.neto, 91223.22), 'neto 91.223,22');
ok(t.gastos === 8000 && t.retiros === 10000, 'gastos 8.000 y retiros 10.000 aparte');
ok(cerca(t.resultado, 83223.22), 'resultado 83.223,22 (sin contar el retiro)');
ok(t.ventasEfectivo === 50000 && t.gastosEfectivo === 5000 && t.retirosEfectivo === 10000, 'efectivo: ventas 50.000, gastos 5.000, retiros 10.000');
ok(t.esperado === 55000, 'efectivo esperado 55.000');
ok(t.diferencia === -500, 'diferencia −500');
const resumen = d.getElementById('resumen').textContent;
ok(/Resultado del día\$ 83\.223,22/.test(resumen), 'resumen muestra el resultado destacado');
ok(/Comisiones\$ 776,78/.test(resumen) && /Efectivo esperado en caja\$ 55\.000/.test(resumen), 'resumen con comisiones y esperado');
ok(/Faltan \$ 500/.test(d.getElementById('arqueo').textContent) && d.querySelector('#arqueo .etiqueta.mal'), 'arqueo: faltan $ 500 en rojo');
ok(/Comisión \$ 130,68/.test(d.getElementById('vc-de').textContent), 'comisión en vivo por medio');
ok(d.getElementById('t-vendido').textContent === '$ 92.000', 'total vendido en el panel');
ok(!/undefined|NaN/.test(d.body.innerHTML), 'sin undefined ni NaN');
// sobra
escribir(w, d.getElementById('h-contado'), '55.250,50');
ok(C.armarCierre().totales.diferencia === 250.5 && /Sobran \$ 250,50/.test(d.getElementById('arqueo').textContent), 'sobran $ 250,50');
escribir(w, d.getElementById('h-contado'), '54.500');
// formato al salir del campo
const fondo = d.getElementById('h-fondo'); fondo.value = '20000'; fondo.dispatchEvent(new w.FocusEvent('focusout', { bubbles: true }));
ok(fondo.value === '20.000', 'formatea al salir del campo: ' + fondo.value);
ok(C.fmtMonto(1234.5) === '1.234,50' && C.fmtMonto(1000) === '1.000', 'fmtMonto');

console.log('Texto de WhatsApp');
const txt = C.textoCierre(c);
const esperadoTxt = [
  '*Cierre de caja · Kiosco La Esquina*',
  null, // día de la semana y fecha
  '',
  '*Ventas*',
  'Efectivo: $ 50.000', 'Transferencia: $ 15.000', 'QR: $ 10.000', 'Débito: $ 8.000', 'Crédito: $ 9.000',
  'Total vendido: $ 92.000',
  '',
  '*Comisiones*',
  'QR (0,8%): $ 80', 'Débito (1,35% + IVA): $ 130,68', 'Crédito (6,29%): $ 566,10',
  'Total comisiones: $ 776,78',
  'Neto después de comisiones: $ 91.223,22',
  '',
  '*Gastos*', 'Proveedor de pan: $ 5.000 (de la caja)', 'Luz: $ 3.000', 'Total gastos: $ 8.000',
  '',
  '*Retiros*', 'Retiro del dueño: $ 10.000 (de la caja)', 'Total retiros: $ 10.000',
  '',
  '*Resultado del día: $ 83.223,22*',
  '',
  '*Arqueo*', 'Fondo inicial: $ 20.000', 'Efectivo esperado: $ 55.000', 'Efectivo contado: $ 54.500', 'Diferencia: faltan $ 500',
  '',
  'Hecho con Caja de pirpinto',
];
const lineas = txt.split('\n');
const malas = esperadoTxt.map((l, i) => l === null || l === lineas[i] ? null : `línea ${i}: "${lineas[i]}" ≠ "${l}"`).filter(Boolean);
ok(!malas.length && lineas.length === esperadoTxt.length, 'texto de WhatsApp línea por línea ' + malas.join('; '));
ok(/^[A-ZÁÉ][a-záéíóú]+ \d{2}\/\d{2}\/\d{4}$/.test(lineas[1]), 'fecha con día de la semana: ' + lineas[1]);

console.log('Cerrar el día');
let pr = C.cerrarDia();
await espera();
let dlg = d.querySelector('dialog[open]');
ok(dlg && /54\.500/.test(dlg.textContent), 'diálogo de cierre con lo contado');
dlg.querySelector('input[name=retiro]').value = '30.000';
dlg.querySelector('input[name=retiro]').dispatchEvent(new w.Event('input'));
ok(/24\.500/.test(dlg.querySelector('.queda').textContent), 'muestra fondo que queda 24.500');
dlg.querySelector('form').dispatchEvent(new w.Event('submit', { cancelable: true }));
let cierre = await pr;
ok(C.cierres.length === 1 && cierre.fecha === HOY, 'cierre guardado');
ok(cierre.retiroAlCerrar === 30000 && cierre.fondoSiguiente === 24500, 'retiro al cerrar 30.000, fondo siguiente 24.500');
ok(cerca(cierre.totales.resultado, 83223.22) && cierre.negocio === 'Kiosco La Esquina', 'cierre con totales y negocio');
const b = C.borrador;
const manana = (() => { const x = new Date(); x.setDate(x.getDate() + 1); return isoLocal(x); })();
ok(b.fecha === manana && b.fondo === '24.500' && C.borradorVacio(b), 'formulario listo para mañana con fondo 24.500');
ok(d.getElementById('h-fondo').value === '24.500' && d.getElementById('h-contado').value === '' && d.getElementById('dia-nombre').textContent === 'Mañana', 'campos limpios en pantalla');
ok(/Al cerrar se sacaron \$ 30\.000 y quedaron \$ 24\.500 de fondo/.test(C.textoCierre(cierre)), 'texto con lo sacado al cerrar');
ok(JSON.parse(w.localStorage.getItem(K + 'cierres')).length === 1, 'cierre en localStorage');

console.log('Reemplazar cierre de la misma fecha');
escribir(w, d.getElementById('h-fecha'), HOY);
ok(d.getElementById('b-cerrar').textContent === 'Cerrar el día de nuevo', 'avisa que ese día ya está cerrado');
venta('ef', '1.000');
pr = C.cerrarDia(); await espera();
dlg = d.querySelector('dialog[open]');
ok(dlg && /Ya hay un cierre guardado/.test(dlg.textContent), 'pregunta si reemplaza');
dlg.close('no'); ok(await pr === null && C.cierres[0].totales.vendido === 92000, 'si cancela no cambia nada');
pr = C.cerrarDia(); await espera();
d.querySelector('dialog[open]').close('si'); await espera();
dlg = d.querySelector('dialog[open]');
ok(dlg && /No cargaste el arqueo/.test(dlg.textContent), 'sin arqueo usa el esperado');
dlg.querySelector('form').dispatchEvent(new w.Event('submit', { cancelable: true }));
cierre = await pr;
ok(C.cierres.length === 1 && C.cierres[0].totales.vendido === 1000 && C.cierres[0].id === cierre.id, 'reemplazado: un solo cierre de esa fecha');
ok(cierre.fondoSiguiente === 25500 && cierre.totales.diferencia === null, 'fondo siguiente = esperado (24.500 + 1.000) sin arqueo');

console.log('Historial y totales del mes');
const mk = (fecha, ef, cr, gasto, contado) => {
  const bb = { fecha, fondo: '10.000', ventas: { ef: String(ef), cr: String(cr) }, gastos: gasto ? [{ id: 'g', tipo: 'gasto', concepto: 'Flete', monto: String(gasto), efectivo: true }] : [], contado: contado == null ? '' : String(contado) };
  return C.guardarCierre(C.armarCierre(bb), 0);
};
mk(`${YM}-01`, 10000, 0, 1000, 18900); // esperado 19.000 → falta 100; resultado 9.000
mk(`${YM}-02`, 5000, 10000, 0, 15050);   // comisión 629 → resultado 14.371; esperado 15.000 → sobran 50
mk(`${prev}-28`, 7000, 0, 0, null);
const delMes = C.cierresDelMes(YM);
const tm = C.totalesDe(delMes);
const hoyEnMes = 1; // el cierre de hoy (1.000 vendido, resultado 1.000)
ok(delMes.length === 2 + hoyEnMes, 'cierres del mes: ' + delMes.length);
ok(tm.vendido === 10000 + 15000 + 1000, 'vendido del mes 26.000');
ok(cerca(tm.comisiones, 629), 'comisiones del mes 629');
ok(tm.gastos === 1000, 'gastos del mes 1.000');
ok(cerca(tm.resultado, 9000 + 14371 + 1000), 'resultado del mes 24.371: ' + tm.resultado);
ok(cerca(tm.diferencias, -50) && tm.contados === 2, 'diferencias acumuladas −50 (−100 + 50)');
ok(C.cierresDelMes(prev).length === 1 && C.cierresDelMes('').length === 4, 'filtro por mes y todos');
ok(C.cierres.map(x => x.fecha).join() === [...C.cierres.map(x => x.fecha)].sort().reverse().join(), 'más nuevo arriba');
d.getElementById('tab-historial').click();
C.pintarHistorial();
ok(d.getElementById('h-mes').value === prev, 'muestra el mes del último cierre guardado');
escribir(w, d.getElementById('h-mes'), YM);
ok(d.querySelectorAll('#h-lista li[data-id]').length === 3, '3 cierres en la lista del mes');
ok(/Resultado del mes\$ 24\.371/.test(d.getElementById('h-totales').textContent), 'totales del mes en pantalla: ' + d.getElementById('h-totales').textContent.replace(/\s+/g, ' '));
ok(/Diferencias de caja acumuladas−\$ 50/.test(d.getElementById('h-totales').textContent), 'diferencias acumuladas en pantalla');
escribir(w, d.getElementById('h-mes'), prev);
ok(d.querySelectorAll('#h-lista li[data-id]').length === 1, 'filtro mes anterior');
escribir(w, d.getElementById('h-mes'), YM);
// ver detalle
d.querySelector('#h-lista li[data-id] button[data-a=ver]').click();
dlg = d.querySelector('dialog[open]');
ok(dlg && /Resultado del día/.test(dlg.textContent), 'ver detalle');
dlg.close('');
// CSV
const csv = C.csvHistorial(C.cierresDelMes(YM));
const filasCsv = csv.replace(/^\ufeff/, '').split('\r\n');
ok(filasCsv[0].startsWith('Fecha;Ventas Efectivo;Ventas Crédito;Total vendido;Comisiones'), 'cabecera CSV: ' + filasCsv[0]);
ok(filasCsv.length === 4 && filasCsv[1].includes(';10000,00;0,00;10000,00;0,00;10000,00;1000,00;0,00;9000,00;10000,00;19000,00;18900,00;-100,00;'), 'fila CSV con montos: ' + filasCsv[1]);
// borrar
const idBorrar = C.cierresDelMes(prev)[0].id;
escribir(w, d.getElementById('h-mes'), prev);
d.querySelector(`#h-lista li[data-id="${idBorrar}"] button[data-a=borrar]`).click();
d.querySelector('dialog[open]').close('si'); await espera();
ok(!C.cierres.some(x => x.id === idBorrar), 'borrar cierre');

console.log('Corregir');
const aCorregir = C.cierresDelMes(YM).find(x => x.fecha === `${YM}-02`);
await C.corregir(aCorregir.id, true);
ok(C.borrador.fecha === `${YM}-02` && C.borrador.ventas.cr === '10.000' && C.borrador.contado === '15.050', 'cierre cargado en Hoy para corregir');
ok(!d.getElementById('hoy').hidden, 'vuelve a la pestaña Hoy');

console.log('Ajustes');
d.getElementById('tab-ajustes').click();
ok(/Comisiones de ejemplo según iProUP \(enero 2026\), sin aclarar si incluyen IVA\. Revisá las de tu cuenta\./.test(d.getElementById('ajustes').textContent), 'nota de comisiones de ejemplo');
ok(d.querySelectorAll('.medio-ed').length === 5, '5 medios en ajustes');
ok(!d.querySelector('.medio-ed[data-id=ef] [data-borrar]'), 'el efectivo no se puede borrar');
d.querySelector('.medio-ed[data-id=cr] [data-mover="-1"]').click();
ok(C.ajustes.medios.map(m => m.id).join() === 'ef,tr,qr,cr,de', 'reordenar: crédito sube');
d.getElementById('b-medio').click();
ok(C.ajustes.medios.length === 6, 'agregar medio');
const nuevo = d.querySelector('.medio-ed:last-child');
escribir(w, nuevo.querySelector('[data-c=nombre]'), 'Cuenta DNI'); escribir(w, nuevo.querySelector('[data-c=tasa]'), '2,5');
ok(C.ajustes.medios[5].nombre === 'Cuenta DNI' && C.ajustes.medios[5].tasa === 2.5, 'editar medio nuevo');
const act = d.querySelector('.medio-ed[data-id=tr] [data-c=activo]'); act.checked = false; act.dispatchEvent(new w.Event('change', { bubbles: true }));
d.getElementById('tab-hoy').click();
ok(!d.querySelector('#ventas input[data-medio=tr]') && d.querySelectorAll('#ventas input[data-medio]').length === 5, 'medio inactivo no aparece en Hoy, el nuevo sí');
nuevo.querySelector('[data-borrar]').click(); d.querySelector('dialog[open]').close('si'); await espera();
ok(C.ajustes.medios.length === 5, 'borrar medio');
ok(JSON.parse(w.localStorage.getItem(K + 'ajustes')).medios.length === 5, 'ajustes guardados');

console.log('Primera vez, sin datos');
({ w, d, errores } = await cargar('caja'));
ok(!errores.length, 'sin errores (vacío) ' + errores.join('\n'));
const ej = w.Caja.ajustes.medios.map(m => `${m.nombre} ${m.tasa}`).join(', ');
ok(ej === 'Efectivo 0, Transferencia 0, QR 0.8, Débito 1.35, Crédito 6.29', 'comisiones de ejemplo: ' + ej);
ok(/Cuando toques "Cerrar el día"/.test(d.getElementById('h-lista').textContent), 'historial vacío');
const prVacio = w.Caja.cerrarDia(); ok(await prVacio === null && /al menos una venta/.test(d.getElementById('p-toast').textContent), 'no cierra un día vacío');
ok(!/undefined|NaN/.test(d.body.innerHTML), 'sin undefined ni NaN (vacío)');
// borrador viejo vacío pasa a hoy
({ w, d } = await cargar('caja', { storage: { [K + 'borrador']: { fecha: '2026-01-05', fondo: '5.000', ventas: {}, gastos: [], contado: '' } } }));
ok(w.Caja.borrador.fecha === HOY && w.Caja.borrador.fondo === '5.000', 'formulario vacío de un día pasado arranca hoy y conserva el fondo');
({ w, d } = await cargar('caja', { storage: { [K + 'borrador']: { fecha: '2026-01-05', fondo: '', ventas: { x: '100' }, gastos: [], contado: '' } } }));
ok(w.Caja.borrador.fecha === '2026-01-05', 'formulario con datos conserva su fecha');
d.getElementById('p-menu').click();
ok(d.querySelector('dialog[open] .menu-lista'), 'menú abre');
fin();
