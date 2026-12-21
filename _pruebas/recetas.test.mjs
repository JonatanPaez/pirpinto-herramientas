import { cargar, escribir, ok, fin } from './harness.mjs';

const espera = (ms = 30) => new Promise(r => setTimeout(r, ms));
const txt = el => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
const cerca = (a, b, tol = 0.006) => Math.abs(a - b) < tol;
const K = k => 'pirpinto:recetas:' + k;
// jsdom no cierra los <form method="dialog"> al enviar: cerramos con el valor del botón.
function responder(d, valor) { const dl = d.querySelector('dialog[open]'); dl.close(valor); }
function hace(dias) { const x = new Date(); x.setDate(x.getDate() - dias); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); }

// ============ 1. Primera vez: ejemplo ============
console.log('Primera vez');
{
  const { w, d, errores } = await cargar('recetas');
  ok(!errores.length, 'sin errores de JS ' + errores.join('\n'));
  ok(txt(d.querySelector('.barra .nombre')).startsWith('recetas'), 'barra con nombre');
  ok(d.querySelectorAll('.pestanas button[role=tab]').length === 3, '3 pestañas');
  ok(!d.getElementById('aviso-ejemplo').hidden, 'aviso de ejemplo visible');
  const R = w.Recetas; const { insumos, recetas } = R.datos();
  ok(insumos.length === 7 && insumos.every(i => i.ejemplo), '7 insumos de ejemplo marcados');
  ok(recetas.length === 1 && recetas[0].nombre === 'Torta de ejemplo' && recetas[0].ejemplo, 'torta de ejemplo');
  ok((txt(d.getElementById('lista-insumos')).match(/Precio de ejemplo/g) || []).length === 7, 'cada insumo rotulado como precio de ejemplo');
  const c = R.calcular(recetas[0]);
  // 300 g × $1/g + 250 g × $1,2/g + 4 u × $250 + 200 g × $12,5/g + 200 ml × $1,5/ml + 50 g × $15/g = 5150
  ok(cerca(c.ingredientes, 5150), 'ingredientes del ejemplo 5150: ' + c.ingredientes);
  ok(cerca(c.otros, 515) && cerca(c.packaging, 600) && cerca(c.total, 6265), 'otros 515, packaging 600, total 6265');
  ok(cerca(c.porPorcion, 6265 / 12), 'costo por porción 522,08');
  ok(cerca(c.precioSinRedondeo, 6265 / 12 / 0.6) && c.precioPorcion === 900 && c.precioReceta === 10800, 'margen 40% → 870,14 → redondeo a 50 → $ 900; receta $ 10.800');
  ok(/Torta de ejemplo.*\$ 6\.265.*\$ 522,08.*\$ 900/.test(txt(d.getElementById('lista-recetas'))), 'lista de recetas muestra costo y precio');
  ok(/\$ 12\.500 el kg/.test(txt(d.getElementById('lista-insumos'))) && /\$ 1\.500 el litro/.test(txt(d.getElementById('lista-insumos'))) && /\$ 250 la unidad/.test(txt(d.getElementById('lista-insumos'))), 'costo por unidad base legible (kg, litro, unidad)');
  ok(/actualizado hoy/.test(txt(d.getElementById('lista-insumos'))), 'muestra "actualizado hoy"');

  // Unidades
  console.log('Unidades');
  ok(R.convertir(1, 'kg', 'g') === 1000 && R.convertir(250, 'g', 'kg') === 0.25, 'g ↔ kg');
  ok(R.convertir(1.5, 'l', 'ml') === 1500 && R.convertir(500, 'ml', 'l') === 0.5, 'ml ↔ l');
  ok(R.convertir(2, 'doc', 'u') === 24 && R.convertir(6, 'u', 'doc') === 0.5, 'unidad ↔ docena');
  ok(isNaN(R.convertir(1, 'kg', 'l')) && isNaN(R.convertir(1, 'u', 'g')) && !R.compatibles('g', 'ml'), 'unidades incompatibles dan NaN');
  ok(R.cantidadTexto(1, 'doc') === '1 docena' && R.cantidadTexto(2, 'u') === '2 unidades' && R.cantidadTexto(1.5, 'l') === '1,5 litros', 'cantidades en texto con plural');

  // Margen vs multiplicador
  console.log('Ganancia');
  ok(R.precioDesdeCosto(600, { ganModo: 'margen', margen: 40 }) === 1000, 'margen 40% sobre costo 600 → 1000');
  ok(R.precioDesdeCosto(600, { ganModo: 'mult', mult: 2 }) === 1200, 'multiplicador ×2 sobre 600 → 1200');
  ok(isNaN(R.precioDesdeCosto(600, { ganModo: 'margen', margen: 100 })), 'margen 100% no da precio');
  ok(isNaN(R.precioDesdeCosto(600, { ganModo: 'mult', mult: 0 })), 'multiplicador 0 no da precio');

  // Redondeo con la receta del ejemplo, por la interfaz
  d.querySelector('#lista-recetas button[data-receta]').click();
  ok(!d.getElementById('vista-editor').hidden && d.getElementById('vista-lista').hidden, 'abre el editor');
  const sel = d.querySelector('#vista-editor select[data-c=redondeo]');
  escribir(w, sel, '100'); ok(/\$ 900/.test(txt(d.getElementById('e-mini-precio'))) && R.calcular(recetas[0]).precioPorcion === 900, 'redondeo a $100 → $ 900');
  escribir(w, sel, '10'); ok(R.calcular(recetas[0]).precioPorcion === 880, 'redondeo a $10 → $ 880');
  escribir(w, sel, '0'); ok(cerca(R.calcular(recetas[0]).precioPorcion, 870.14), 'sin redondeo → $ 870,14');
  ok(/870,14/.test(txt(d.getElementById('e-resultado'))), 'el resultado muestra 870,14');
  escribir(w, sel, '50');
  // cambiar a multiplicador
  const rMult = d.querySelector('#vista-editor input[name=e-gan][value=mult]'); rMult.checked = true; rMult.dispatchEvent(new w.Event('change', { bubbles: true }));
  ok(d.querySelector('#e-gan-campo input[data-c=mult]'), 'al elegir multiplicador aparece su campo');
  ok(R.calcular(recetas[0]).precioPorcion === 1050, '×2 sobre 522,08 → 1044,17 → redondeo 50 → $ 1.050');
  ok(/margen de 50%/.test(txt(d.getElementById('e-gan-equiv'))), 'explica la equivalencia del multiplicador');
  const rMarg = d.querySelector('#vista-editor input[name=e-gan][value=margen]'); rMarg.checked = true; rMarg.dispatchEvent(new w.Event('change', { bubbles: true }));
  ok(R.calcular(recetas[0]).precioPorcion === 900, 'vuelve a margen 40% → $ 900');

  // Probar precio propio
  escribir(w, d.querySelector('#vista-editor input[data-c=precioPropio]'), '1.000');
  ok(/Si lo vendés a \$ 1\.000 por porción, ganás \$ 477,92 \(47,8% del precio\)/.test(txt(d.getElementById('e-prueba'))), 'si lo vendés a $1.000 ganás $477,92 (47,8%): ' + txt(d.getElementById('e-prueba')));
  escribir(w, d.querySelector('#vista-editor input[data-c=precioPropio]'), '400');
  ok(/perdés \$ 122,08/.test(txt(d.getElementById('e-prueba'))), 'precio por debajo del costo avisa que perdés');
  escribir(w, d.querySelector('#vista-editor input[data-c=precioPropio]'), '');

  // Unidad incompatible
  console.log('Unidad incompatible');
  const harina = insumos.find(i => i.nombre === 'Harina 0000');
  const liH = [...d.querySelectorAll('#e-items li.linea')].find(li => li.querySelector('[data-nombre]').textContent === 'Harina 0000');
  escribir(w, liH.querySelector('select[data-l=unidad]'), 'ml');
  ok(liH.classList.contains('mal') && /La unidad no corresponde\. Usá g o kg/.test(txt(liH)), 'línea marcada: la unidad no corresponde, usá g o kg');
  ok(cerca(R.calcular(recetas[0]).ingredientes, 4850), 'la línea incompatible no suma (5150 − 300)');
  ok(/Harina 0000: La unidad no corresponde/.test(txt(d.getElementById('e-resultado'))), 'el resultado lista el problema');
  escribir(w, liH.querySelector('select[data-l=unidad]'), 'kg');
  escribir(w, liH.querySelector('input[data-l=cantidad]'), '0,3');
  ok(!liH.classList.contains('mal') && cerca(R.calcular(recetas[0]).ingredientes, 5150), '0,3 kg de harina = 300 g, vuelve a 5150');
  escribir(w, liH.querySelector('select[data-l=unidad]'), 'g'); escribir(w, liH.querySelector('input[data-l=cantidad]'), '300');

  // Recálculo al cambiar un insumo (por la interfaz)
  console.log('Recálculo');
  d.querySelector('[data-a=volver]').click();
  {
    const btn = [...d.querySelectorAll('#lista-insumos button[data-insumo]')].find(b => /Manteca/.test(b.textContent));
    btn.click(); await espera();
    const f = d.querySelector('dialog[open] form');
    ok(f && /Editar insumo/.test(f.textContent), 'abre el formulario del insumo');
    escribir(w, f.querySelector('input[name=precio]'), '5.000');
    ok(/\$ 25\.000 el kg/.test(txt(f.querySelector('#f-ins-calc'))), 'el formulario muestra el costo por kg mientras escribís');
    f.dispatchEvent(new w.Event('submit', { cancelable: true, bubbles: true })); await espera();
  }
  const manteca = R.datos().insumos.find(i => i.nombre === 'Manteca');
  ok(manteca.precio === 5000 && !manteca.ejemplo, 'precio guardado y deja de ser de ejemplo');
  ok(JSON.parse(w.localStorage.getItem(K('insumos'))).find(i => i.id === manteca.id).precio === 5000, 'se guarda en el dispositivo');
  ok(!JSON.parse(w.localStorage.getItem(K('recetas')))[0].items.some(l => 'precio' in l), 'la receta guarda ids, no copias del precio');
  const c2 = R.calcular(R.datos().recetas[0]);
  ok(cerca(c2.ingredientes, 7650) && cerca(c2.total, 7650 + 765 + 600), 'la receta se recalcula sola: ingredientes 7650, total 9015');
  ok(/\$ 9\.015/.test(txt(d.getElementById('lista-recetas'))), 'la lista de recetas muestra el nuevo total');

  // Subir precios
  console.log('Subir precios');
  d.getElementById('b-subir').click(); await espera();
  const dl = d.querySelector('dialog[open]');
  escribir(w, dl.querySelector('input[name=pct]'), '10');
  dl.querySelector('[data-a=ninguno]').click();
  const chkAz = [...dl.querySelectorAll('input[data-id]')].find(c => c.closest('label').textContent.includes('Azúcar'));
  chkAz.checked = true; chkAz.dispatchEvent(new w.Event('change', { bubbles: true }));
  ok(/\$ 1\.200 → \$ 1\.320/.test(txt(chkAz.closest('label'))), 'vista previa $ 1.200 → $ 1.320');
  ok(/Se va a cambiar 1 insumo/.test(txt(dl)), 'resumen: 1 insumo');
  dl.querySelector('form').dispatchEvent(new w.Event('submit', { cancelable: true, bubbles: true })); await espera();
  const az = R.datos().insumos.find(i => i.nombre === 'Azúcar');
  ok(az.precio === 1320, 'azúcar subió 10%');
  ok(R.datos().insumos.find(i => i.nombre === 'Leche').precio === 1500, 'los no elegidos no cambian');
  ok(R.subirPrecios(R.datos().insumos.map(i => i.id), 50) === 7, 'subir a todos con la función: 7');
  ok(R.datos().insumos.find(i => i.nombre === 'Leche').precio === 2250, 'leche +50% = 2250');

  // Ficha y texto copiado
  console.log('Ficha');
  let copiado = null;
  Object.defineProperty(w.navigator, 'clipboard', { value: { writeText: async t => { copiado = t; } }, configurable: true });
  w.P.irA('ficha'); await espera();
  ok(!d.getElementById('ficha').hidden, 'pestaña ficha visible');
  ok(/es para vos, no para mandarle al cliente/.test(txt(d.getElementById('ficha-nota'))), 'aclara que la ficha con costos no es para el cliente');
  ok(d.querySelector('#ficha-vista table') && /Ingrediente/.test(txt(d.getElementById('ficha-vista'))), 'ficha con tabla de ingredientes');
  ok(d.querySelector('#ficha-impresion .impresion table'), 'vista de impresión armada');
  d.getElementById('b-ficha-copiar').click(); await espera();
  ok(copiado && copiado.startsWith('Torta de ejemplo (ficha de costos, uso interno)\nRinde 12 porciones'), 'texto copiado empieza con nombre y rinde');
  ok(/• Harina 0000: 300 g · \$ 450/.test(copiado), 'texto copiado con cantidades y costos de ingredientes (harina con +50%)');
  ok(/Costo por porción: \$ /.test(copiado) && /Precio sugerido por porción: \$ .* \(margen 40%\)/.test(copiado) && /Calculado con Recetas de pirpinto/.test(copiado), 'texto con costo, precio y firma');
  const rc = d.querySelector('input[name=ficha-modo][value=cliente]'); rc.checked = true; rc.dispatchEvent(new w.Event('change'));
  ok(!d.querySelector('#ficha-vista table') && !/Costo/.test(txt(d.getElementById('ficha-vista'))), 'versión cliente sin costos');
  d.getElementById('b-ficha-copiar').click(); await espera();
  ok(/^Torta de ejemplo\nRinde 12 porciones\nPrecio: \$ [\d.]+ la porción · \$ [\d.]+ toda la receta$/.test(copiado) && !/Costo/.test(copiado), 'texto para el cliente solo con nombre, rinde y precio: ' + JSON.stringify(copiado));
  d.getElementById('b-ficha-imagen').click(); await espera(60);
  ok(/No pude armar la imagen/.test(txt(d.getElementById('p-toast'))), 'sin canvas avisa y no se rompe');
  d.getElementById('b-ficha-imprimir').click(); await espera();

  // Borrar el ejemplo
  console.log('Borrar ejemplo');
  d.getElementById('b-borrar-ejemplo').click(); await espera();
  responder(d, 'si'); await espera();
  ok(R.datos().recetas.length === 0, 'se borra la receta de ejemplo');
  // Manteca dejó de ser ejemplo (le cambiamos el precio), los demás se borran
  ok(R.datos().insumos.length === 1 && R.datos().insumos[0].nombre === 'Manteca', 'se borran los insumos de ejemplo y queda el que editaste');
  ok(d.getElementById('aviso-ejemplo').hidden, 'el aviso de ejemplo desaparece');
  ok(JSON.parse(w.localStorage.getItem(K('ui'))).ejemploBorrado === true && JSON.parse(w.localStorage.getItem(K('recetas'))).length === 0, 'queda guardado');
  ok(/Todavía no tenés recetas/.test(txt(d.getElementById('lista-recetas'))), 'lista de recetas vacía con mensaje');
  ok(!errores.length, 'sin errores de JS al final ' + errores.join('\n'));
}

// ============ 2. Caso calculado a mano ============
console.log('Caso a mano');
{
  const hoy = hace(0);
  const storage = {
    [K('insumos')]: [
      { id: 'har', nombre: 'Harina', tipo: 'ingrediente', precio: 1500, cantidad: 1, unidad: 'kg', actualizado: hoy },
      { id: 'hue', nombre: 'Huevos', tipo: 'ingrediente', precio: 2400, cantidad: 1, unidad: 'doc', actualizado: hoy },
      { id: 'ddl', nombre: 'Dulce de leche', tipo: 'ingrediente', precio: 4000, cantidad: 400, unidad: 'g', actualizado: hace(45), lugar: 'Mayorista' },
      { id: 'caja', nombre: 'Caja', tipo: 'packaging', precio: 300, cantidad: 1, unidad: 'u', actualizado: hoy },
      { id: 'mal', nombre: '<img src=x onerror="window.__xss=1">Azúcar', tipo: 'ingrediente', precio: 1000, cantidad: 1, unidad: 'kg', actualizado: hoy },
    ],
    [K('recetas')]: [{
      id: 'r1', nombre: 'Masitas <b>finas</b>', rinde: 10, rindeUnidad: 'u',
      items: [{ id: 'l1', tipo: 'insumo', ref: 'har', cantidad: 500, unidad: 'g' }, { id: 'l2', tipo: 'insumo', ref: 'hue', cantidad: 3, unidad: 'u' }, { id: 'l3', tipo: 'insumo', ref: 'ddl', cantidad: 0.25, unidad: 'kg' }],
      pack: [{ id: 'p1', tipo: 'insumo', ref: 'caja', cantidad: 1, unidad: 'u', por: 'porcion' }],
      otrosModo: 'fijo', otrosValor: 500, horas: 2, valorHora: 3000, ganModo: 'margen', margen: 35, mult: 2.5, redondeo: 50, precioPropio: null,
    }],
    [K('ui')]: { ejemploBorrado: true },
  };
  const { w, d, errores } = await cargar('recetas', { storage, hash: '#recetas' });
  ok(!errores.length, 'sin errores de JS ' + errores.join('\n'));
  ok(!d.getElementById('recetas').hidden && d.getElementById('insumos').hidden, 'abre en la pestaña del hash');
  ok(d.getElementById('aviso-ejemplo').hidden && w.Recetas.datos().insumos.length === 5, 'con datos propios no carga el ejemplo');
  const R = w.Recetas; const r = R.recetaPorId('r1');
  const c = R.calcular(r);
  // Harina 500 g × 1,5 = 750; huevos 3 × 200 = 600; dulce 0,25 kg = 250 g × 10 = 2500 → 3850
  ok(cerca(c.ingredientes, 3850), 'ingredientes 3850: ' + c.ingredientes);
  ok(cerca(c.packaging, 3000), 'caja por porción: 300 × 10 = 3000');
  ok(cerca(c.otros, 500) && cerca(c.manoObra, 6000), 'otros fijo 500; mano de obra 2 h × 3000 = 6000');
  ok(cerca(c.total, 13350) && cerca(c.porPorcion, 1335), 'total 13350; por unidad 1335');
  ok(cerca(c.precioSinRedondeo, 1335 / 0.65) && c.precioPorcion === 2100 && c.precioReceta === 21000, 'margen 35% → 2053,85 → $ 2.100; receta $ 21.000');
  ok(c.viejos.length === 1 && c.viejos[0] === 'Dulce de leche', 'detecta el insumo sin actualizar hace más de 30 días');
  ok(/Precios de hace más de 30 días/.test(txt(d.getElementById('lista-recetas'))), 'la lista avisa precios viejos');
  // Escape de datos
  ok(!d.querySelector('#lista-recetas b') && /Masitas <b>finas<\/b>/.test(txt(d.getElementById('lista-recetas'))), 'nombre de receta escapado en la lista');
  d.querySelector('#lista-recetas button[data-receta]').click();
  const ed = d.getElementById('vista-editor');
  ok(/\$ 13\.350/.test(txt(ed)) && /\$ 1\.335/.test(txt(ed)) && /\$ 2\.100/.test(txt(ed)) && /\$ 21\.000/.test(txt(ed)), 'el editor muestra 13.350, 1.335, 2.100 y 21.000');
  ok(/Costo por unidad/.test(txt(ed)) && /Precio sugerido por unidad/.test(txt(ed)), 'usa el nombre de la porción (unidad)');
  ok(/Hay precios sin actualizar hace más de 30 días: Dulce de leche/.test(txt(ed)), 'el editor avisa qué insumo está viejo');
  ok(/\$ 300 por porción · \$ 3\.000 en total/.test(txt(ed.querySelector('#e-pack'))), 'packaging muestra por porción y total');
  ok(/Tu mano de obra ya está dentro del costo/.test(txt(ed)), 'aclara que la mano de obra ya está en el costo');
  ok(!ed.querySelector('h2 b') && /Masitas <b>finas<\/b>/.test(txt(ed.querySelector('#e-titulo'))), 'nombre escapado en el editor');
  // multiplicador
  const rm = ed.querySelector('input[name=e-gan][value=mult]'); rm.checked = true; rm.dispatchEvent(new w.Event('change', { bubbles: true }));
  ok(R.calcular(r).precioPorcion === 3350, '×2,5 → 3337,5 → $ 3.350');
  const rg = ed.querySelector('input[name=e-gan][value=margen]'); rg.checked = true; rg.dispatchEvent(new w.Event('change', { bubbles: true }));
  // precio propio
  escribir(w, ed.querySelector('input[data-c=precioPropio]'), '2.000');
  const p = R.probarPrecio(R.calcular(r), 2000);
  ok(cerca(p.ganancia, 665) && cerca(p.pct, 33.25) && cerca(p.gananciaReceta, 6650), 'vendiendo a 2000: ganás 665 (33,25%) y 6650 en la receta');
  ok(/ganás \$ 665 \(33,3% del precio\)\. En toda la receta: \$ 6\.650/.test(txt(ed.querySelector('#e-prueba'))), 'texto de la prueba de precio');
  // cambiar el rinde escribiendo
  escribir(w, ed.querySelector('input[data-c=rinde]'), '20');
  ok(cerca(R.calcular(r).porPorcion, (3850 + 6000 + 500 + 6000) / 20), 'rinde 20: caja ×20 y costo por unidad 817,5');
  ok(/817,5/.test(txt(d.getElementById('e-mini-costo'))), 'la barra de resultado se actualiza');
  escribir(w, ed.querySelector('input[data-c=rinde]'), '');
  ok(/Cargá cuánto rinde/.test(txt(d.getElementById('e-resultado'))) && !/NaN|undefined/.test(txt(ed)), 'sin rinde avisa y no muestra NaN');
  escribir(w, ed.querySelector('input[data-c=rinde]'), '10');
  // otros en %
  escribir(w, ed.querySelector('select[data-c=otrosModo]'), 'pct');
  escribir(w, ed.querySelector('input[data-c=otrosValor]'), '10');
  ok(cerca(R.calcular(r).otros, 385), 'otros 10% de los ingredientes = 385');
  ok(ed.querySelector('#e-otros-campo .con-sufijo'), 'el campo cambia a porcentaje');

  // Escape en insumos y buscador
  w.P.irA('insumos'); await espera();
  ok(w.__xss === undefined && !d.querySelector('#lista-insumos img'), 'nombre de insumo con HTML no se ejecuta');
  ok(/<img src=x/.test(txt(d.getElementById('lista-insumos'))), 'y se ve como texto');
  ok(/actualizado hace 45 días · revisá el precio/.test(txt(d.getElementById('lista-insumos'))), 'muestra "actualizado hace 45 días"');
  ok(/Mayorista/.test(txt(d.getElementById('lista-insumos'))), 'muestra el lugar de compra');
  escribir(w, d.getElementById('buscar-insumo'), 'dulce');
  ok(d.querySelectorAll('#lista-insumos button[data-insumo]').length === 1, 'el buscador filtra');
  escribir(w, d.getElementById('buscar-insumo'), 'mayor');
  ok(d.querySelectorAll('#lista-insumos button[data-insumo]').length === 1, 'busca también por lugar');
  escribir(w, d.getElementById('buscar-insumo'), 'xyz');
  ok(/No encontré/.test(txt(d.getElementById('lista-insumos'))) && d.querySelector('[data-crear-buscado]'), 'sin resultados ofrece agregarlo');
  escribir(w, d.getElementById('buscar-insumo'), '');
  ok(R.haceTexto(hace(1)) === 'actualizado ayer', '"actualizado ayer"');

  // "El precio sigue igual"
  [...d.querySelectorAll('#lista-insumos button[data-insumo]')].find(b => /Dulce/.test(b.textContent)).click(); await espera();
  d.querySelector('dialog[open] [data-a=igual]').click(); await espera();
  ok(R.insumoPorId('ddl').actualizado === hoy && R.calcular(r).viejos.length === 0, '"sigue igual" lo marca al día y se va el aviso');

  // Cambiar la unidad del insumo a una incompatible: la receta avisa
  [...d.querySelectorAll('#lista-insumos button[data-insumo]')].find(b => /Harina/.test(b.textContent)).click(); await espera();
  const f = d.querySelector('dialog[open] form');
  escribir(w, f.querySelector('select[name=unidad]'), 'l');
  f.dispatchEvent(new w.Event('submit', { cancelable: true, bubbles: true })); await espera();
  ok(R.calcular(r).problemas.some(x => /Harina: La unidad no corresponde\. Usá ml o litro/.test(x)), 'si el insumo pasa a litros, la receta avisa la unidad incompatible');

  // Nuevo insumo con datos vacíos: error
  d.getElementById('b-nuevo-insumo').click(); await espera();
  const f2 = d.querySelector('dialog[open] form');
  escribir(w, f2.querySelector('input[name=nombre]'), 'Esencia');
  f2.dispatchEvent(new w.Event('submit', { cancelable: true, bubbles: true })); await espera();
  ok(/Poné el precio/.test(txt(f2.querySelector('#f-ins-error'))) && d.querySelector('dialog[open]'), 'valida que falte el precio');
  escribir(w, f2.querySelector('input[name=precio]'), '2.500,50'); escribir(w, f2.querySelector('input[name=cantidad]'), '100'); escribir(w, f2.querySelector('select[name=unidad]'), 'ml');
  ok(/\$ 25\.005 el litro/.test(txt(f2.querySelector('#f-ins-calc'))), 'formato argentino 2.500,50 → $ 25.005 el litro');
  f2.dispatchEvent(new w.Event('submit', { cancelable: true, bubbles: true })); await espera();
  ok(R.datos().insumos.some(i => i.nombre === 'Esencia' && i.precio === 2500.5 && i.unidad === 'ml'), 'insumo nuevo guardado');
  ok(!errores.length, 'sin errores de JS ' + errores.join('\n'));
}

// ============ 3. Receta dentro de receta y ciclos ============
console.log('Receta dentro de receta');
{
  const hoy = hace(0);
  const storage = {
    [K('insumos')]: [
      { id: 'lec', nombre: 'Leche', tipo: 'ingrediente', precio: 1000, cantidad: 1, unidad: 'l', actualizado: hoy },
      { id: 'azu', nombre: 'Azúcar', tipo: 'ingrediente', precio: 1200, cantidad: 1, unidad: 'kg', actualizado: hace(40) },
      { id: 'tap', nombre: 'Tapas de alfajor', tipo: 'ingrediente', precio: 2400, cantidad: 2, unidad: 'doc', actualizado: hoy },
      { id: 'bol', nombre: 'Bolsita', tipo: 'packaging', precio: 50, cantidad: 1, unidad: 'u', actualizado: hoy },
    ],
    [K('recetas')]: [],
    [K('ui')]: { ejemploBorrado: true },
  };
  const { w, d, errores } = await cargar('recetas', { storage, hash: '#recetas' });
  const R = w.Recetas;
  // Dulce de leche casero, por la interfaz
  d.getElementById('b-nueva-receta').click(); await espera();
  const ed = d.getElementById('vista-editor');
  escribir(w, ed.querySelector('input[data-c=nombre]'), 'Dulce de leche casero');
  escribir(w, ed.querySelector('input[data-c=rinde]'), '1');
  escribir(w, ed.querySelector('select[data-c=rindeUnidad]'), 'kg');
  ed.querySelector('[data-a=agregar]').click(); await espera();
  let dl = d.querySelector('dialog[open]');
  escribir(w, dl.querySelector('#elegir-q'), 'lech');
  ok(dl.querySelectorAll('button[data-ref]').length === 1, 'el buscador de ingredientes filtra');
  dl.querySelector('button[data-ref="lec"]').click(); await espera();
  let li = ed.querySelector('#e-items li.linea:last-child');
  ok(li && li.querySelector('select[data-l=unidad]').value === 'ml', 'leche (comprada en litros) se agrega en ml');
  escribir(w, li.querySelector('input[data-l=cantidad]'), '2.000');
  ed.querySelector('[data-a=agregar]').click(); await espera();
  d.querySelector('dialog[open] button[data-ref="azu"]').click(); await espera();
  li = ed.querySelector('#e-items li.linea:last-child');
  escribir(w, li.querySelector('input[data-l=cantidad]'), '400');
  const ddl = R.datos().recetas.find(x => x.nombre === 'Dulce de leche casero');
  const cd = R.calcular(ddl);
  ok(cerca(cd.ingredientes, 2000 + 480) && cerca(cd.porPorcion, 2480), 'dulce de leche: 2 l × 1000 + 400 g × 1,2 = 2480 por kg');
  ed.querySelector('[data-a=volver]').click();

  // Alfajores que usan el dulce
  d.getElementById('b-nueva-receta').click(); await espera();
  escribir(w, ed.querySelector('input[data-c=nombre]'), 'Alfajores');
  escribir(w, ed.querySelector('input[data-c=rinde]'), '2');
  escribir(w, ed.querySelector('select[data-c=rindeUnidad]'), 'doc');
  ed.querySelector('[data-a=agregar]').click(); await espera();
  dl = d.querySelector('dialog[open]');
  ok(/Tus recetas/.test(txt(dl)) && dl.querySelector(`button[data-ref="${ddl.id}"]`), 'el buscador ofrece tus recetas');
  dl.querySelector(`button[data-ref="${ddl.id}"]`).click(); await espera();
  li = ed.querySelector('#e-items li.linea:last-child');
  ok(li.querySelector('select[data-l=unidad]').value === 'kg' && /Receta/.test(txt(li)), 'la receta se agrega con su unidad de rinde (kg)');
  escribir(w, li.querySelector('select[data-l=unidad]'), 'g');
  escribir(w, li.querySelector('input[data-l=cantidad]'), '500');
  ed.querySelector('[data-a=agregar]').click(); await espera();
  d.querySelector('dialog[open] button[data-ref="tap"]').click(); await espera();
  li = ed.querySelector('#e-items li.linea:last-child');
  ok(li.querySelector('select[data-l=unidad]').value === 'u', 'tapas (compradas por docena) se agregan en unidades');
  escribir(w, li.querySelector('input[data-l=cantidad]'), '48');
  ed.querySelector('[data-a=agregar-pack]').click(); await espera();
  dl = d.querySelector('dialog[open]');
  ok(!/Tus recetas/.test(txt(dl)) && /Packaging.*Bolsita/.test(txt(dl)), 'packaging: ofrece primero packaging y no recetas');
  dl.querySelector('button[data-ref="bol"]').click(); await espera();
  li = ed.querySelector('#e-pack li.linea:last-child');
  escribir(w, li.querySelector('input[data-l=cantidad]'), '1');
  const alf = R.datos().recetas.find(x => x.nombre === 'Alfajores');
  let ca = R.calcular(alf);
  // dulce: 500 g × 2,48 = 1240; tapas $2400 las 2 docenas = $100 c/u × 48 = 4800 → 6040; bolsita 50 por docena × 2 = 100
  ok(cerca(ca.ingredientes, 6040) && cerca(ca.packaging, 100) && cerca(ca.porPorcion, 3070), 'alfajores: 1240 + 4800 + 100 = 6140 → 3070 la docena');
  ok(ca.viejos.includes('Azúcar'), 'el aviso de precio viejo pasa de la receta interna a la que la usa');
  // Cambia la leche → cambian las dos
  w.P.irA('insumos'); await espera();
  R.insumoPorId('lec').precio = 2000; R.refrescar();
  ok(cerca(R.calcular(ddl).porPorcion, 4480) && cerca(R.calcular(alf).ingredientes, 2240 + 4800), 'subir la leche recalcula el dulce y los alfajores');
  // Ciclo
  ok(R.puedeUsar(alf.id, ddl.id) && !R.puedeUsar(ddl.id, alf.id) && !R.puedeUsar(ddl.id, ddl.id), 'no deja usar una receta que ya usa a esta, ni a sí misma');
  w.P.irA('recetas'); await espera();
  R.abrirReceta(ddl.id);
  ed.querySelector('[data-a=agregar]').click(); await espera();
  dl = d.querySelector('dialog[open]');
  const bAlf = dl.querySelector(`button[data-ref="${alf.id}"]`);
  ok(bAlf && bAlf.disabled && /No se puede: esa receta ya usa a esta/.test(txt(bAlf)), 'en el buscador la receta que formaría un círculo aparece deshabilitada');
  ok(!dl.querySelector(`button[data-ref="${ddl.id}"]`), 'la receta no se ofrece a sí misma');
  responder(d, '');
  // Ciclo forzado en los datos (por ejemplo una copia importada): no se cuelga
  ddl.items.push({ id: 'x', tipo: 'receta', ref: alf.id, cantidad: 1, unidad: 'doc' });
  const cc = R.calcular(alf);
  ok(cc.problemas.some(p => /se usa a sí misma|tiene algo para revisar/.test(p)), 'un ciclo en los datos se avisa y no se cuelga');
  ddl.items.pop();
  // Borrar la receta interna: la otra avisa
  R.abrirReceta(ddl.id);
  ed.querySelector('[data-a=borrar-receta]').click(); await espera();
  ok(/Se usa dentro de: Alfajores/.test(txt(d.querySelector('dialog[open]'))), 'al borrar avisa dónde se usa');
  responder(d, 'si'); await espera();
  ok(!R.recetaPorId(ddl.id) && R.calcular(R.recetaPorId(alf.id)).problemas.some(p => /Receta borrada/.test(p)), 'la receta que la usaba muestra "Receta borrada"');
  // Duplicar
  R.abrirReceta(alf.id);
  ed.querySelector('[data-a=duplicar]').click(); await espera();
  ok(R.datos().recetas.some(x => x.nombre === 'Alfajores (copia)'), 'duplicar receta');
  // Quitar línea
  const antes = R.recetaPorId(alf.id).items.length;
  R.abrirReceta(alf.id);
  ed.querySelector('#e-items li.linea [data-a=quitar]').click();
  ok(R.recetaPorId(alf.id).items.length === antes - 1, 'quitar una línea');
  ok(!/undefined|NaN/.test(d.body.innerHTML.replace(/<script[\s\S]*?<\/script>/g, '')), 'sin "undefined" ni "NaN" en la página');
  d.getElementById('p-menu').click();
  ok(d.querySelector('dialog[open] .menu-lista'), 'menú abre');
  ok(!errores.length, 'sin errores de JS ' + errores.join('\n'));
}

fin();
