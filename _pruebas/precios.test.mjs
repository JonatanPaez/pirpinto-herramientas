import { cargar, escribir, ok, fin } from './harness.mjs';

const espera = ms => new Promise(r => setTimeout(r, ms));
const abierto = d => d.querySelector('dialog[open]');
async function confirmarDialogo(d, si = true) {
  await espera(10);
  const dl = abierto(d); if (!dl) return false;
  dl.querySelector(si ? 'button[value=si]' : 'button[value=no]').click();
  // los botones del diálogo de confirmar son submit de un form method=dialog: cerramos a mano si jsdom no lo hace
  if (dl.hasAttribute('open')) dl.close(si ? 'si' : 'no');
  await espera(10);
  return true;
}

const { w, d, errores } = await cargar('precios');
ok(!errores.length, 'sin errores de JS ' + errores.join('\n'));
ok(d.querySelector('.barra .nombre')?.textContent.startsWith('precios'), 'barra con nombre');
ok(d.querySelectorAll('.pestanas button[role=tab]').length === 3, '3 pestañas');
ok(/Todavía no cargaste productos/.test(d.getElementById('lista').textContent), 'lista vacía guía');
const PR = w.Precios;

// ---------- Agregar con el formulario ----------
d.getElementById('b-agregar').click();
let dl = abierto(d);
ok(dl && /Agregar producto/.test(dl.textContent), 'abre formulario de producto');
dl.querySelector('#p-nombre').value = 'Pan francés';
dl.querySelector('#p-precio').value = 'abc';
dl.querySelector('button[data-b=guardar]').click();
ok(abierto(d) && !dl.querySelector('#p-error').hidden, 'precio inválido no guarda y avisa');
dl.querySelector('#p-precio').value = '2.500';
dl.querySelector('#p-cat').value = 'Panadería';
dl.querySelector('#p-desc').value = 'x kg';
dl.querySelector('button[data-b=otro]').click();
await espera(10);
ok(PR.productos.length === 1 && PR.productos[0].precio === 2500 && PR.productos[0].cat === 'Panadería', 'guardar producto (2.500 → 2500)');
dl = abierto(d);
ok(dl && dl.querySelector('#p-cat').value === 'Panadería', '"Guardar y agregar otro" abre otro con la misma categoría');
dl.querySelector('#p-nombre').value = 'Medialunas <script>';
dl.querySelector('#p-precio').value = '600';
dl.querySelector('#f-prod').dispatchEvent(new w.Event('submit', { cancelable: true }));
await espera(10);
ok(PR.productos.length === 2 && !abierto(d), 'Enter (submit) guarda y cierra');
ok(d.querySelector('#dl-cats option[value="Panadería"]'), 'datalist con categorías usadas');
ok(!d.querySelector('#lista script') && /Medialunas <script>/.test(d.getElementById('lista').textContent), 'nombre escapado en la lista');
ok(JSON.parse(w.localStorage.getItem('pirpinto:precios:productos')).length === 2, 'productos guardados');

// Cargar más por código para probar el resto
const base = [
  ['Bebidas', 'Coca-Cola 1,5 L', 2400], ['Bebidas', 'Agua 2 L', 1150], ['Almacén', 'Yerba 1 kg', 4870],
  ['Almacén', 'Azúcar 1 kg', 1290], ['', 'Bolsa de hielo', 1000], ['Bebidas', 'Jugo en polvo', 333],
  ['Almacén', 'Fideos 500 g', 1199], ['Almacén', 'Arroz 1 kg', 1765], ['Limpieza', 'Lavandina 1 L', 899],
];
const r0 = PR.productosDeCSV(base.map(([c, n, p]) => [c, n, String(p), '', 'sí']));
ok(r0.nuevos.length === 9 && r0.salteadas === 0, 'CSV sin encabezado por posición');
PR.productos.push(...r0.nuevos);
PR.pintarLista();
ok(!d.getElementById('campo-buscar').hidden, 'más de 10 productos: aparece buscar');
escribir(w, d.getElementById('buscar'), 'azucar');
ok(d.querySelectorAll('#lista .prod').length === 1, 'buscar sin importar tildes');
escribir(w, d.getElementById('buscar'), '');
const cats = [...d.querySelectorAll('#lista h3.cat')].map(h => h.textContent);
ok(cats.join('|') === 'Panadería|Bebidas|Almacén|Otros|Limpieza', 'agrupado por categoría en orden: ' + cats.join('|'));

// Reordenar dentro de la categoría
const idAgua = PR.productos.find(p => p.nombre === 'Agua 2 L').id;
d.querySelector(`.prod[data-id="${idAgua}"] [data-a=subir]`).click();
const beb = PR.agrupar(PR.productos).find(g => g.cat === 'Bebidas').items.map(p => p.nombre);
ok(beb[0] === 'Agua 2 L' && beb[1] === 'Coca-Cola 1,5 L', 'subir dentro de su categoría');
const idJugo = PR.productos.find(p => p.nombre === 'Jugo en polvo').id;
const antes = PR.productos.map(p => p.id).join();
d.querySelector(`.prod[data-id="${idJugo}"] [data-a=bajar]`).click();
ok(PR.productos.map(p => p.id).join() === antes, 'bajar el último de su categoría no hace nada');
// Disponible
const chk = d.querySelector(`.prod[data-id="${idJugo}"] [data-disp]`); chk.checked = false; chk.dispatchEvent(new w.Event('change', { bubbles: true }));
ok(PR.productos.find(p => p.id === idJugo).disp === false, 'marcar como no disponible');
// Editar
d.querySelector(`.prod[data-id="${idAgua}"] [data-a=editar]`).click();
dl = abierto(d);
ok(dl && dl.querySelector('#p-precio').value === '1150', 'editar trae los datos');
dl.querySelector('#p-precio').value = '1200';
dl.querySelector('button[data-b=guardar]').click(); await espera(10);
ok(PR.productos.find(p => p.id === idAgua).precio === 1200, 'editar guarda');
// Borrar
const idHielo = PR.productos.find(p => p.nombre === 'Bolsa de hielo').id;
d.querySelector(`.prod[data-id="${idHielo}"] [data-a=borrar]`).click();
await confirmarDialogo(d, true);
ok(!PR.productos.some(p => p.id === idHielo), 'borrar con confirmación');

// ---------- Ajuste de precios (funciones puras) ----------
const L = [{ id: 'a', nombre: 'A', precio: 1000, cat: 'X' }, { id: 'b', nombre: 'B', precio: 1234, cat: 'Y' }, { id: 'c', nombre: 'C', precio: 99, cat: '' }];
let c = PR.calcularAjuste(L, { pct: 10, cat: '', paso: 50 });
ok(c.map(x => x.despues).join() === '1100,1400,150', 'aumento 10% redondeo a 50: ' + c.map(x => x.despues).join());
c = PR.calcularAjuste(L, { pct: 7.5, cat: '', paso: 1 });
ok(c.map(x => x.despues).join() === '1075,1327,107', 'aumento 7,5% redondeo a 1: ' + c.map(x => x.despues).join());
c = PR.calcularAjuste(L, { pct: 10, cat: '', paso: 500 });
ok(c.map(x => x.despues).join() === '1500,1500,500', 'redondeo a 500');
c = PR.calcularAjuste(L, { pct: -10, cat: 'y', paso: 10 });
ok(c.length === 1 && c[0].despues === 1120, 'baja 10% solo categoría Y (sin importar mayúsculas)');
c = PR.calcularAjuste(L, { pct: 10, cat: PR.SIN_CAT, paso: 0 });
ok(c.length === 1 && c[0].despues === 108.9, 'sin categoría, sin redondear');
ok(PR.calcularAjuste(L, { pct: 10, cat: '', paso: 100 })[0].despues === 1100, 'redondeo exacto no sube de más');
const L2 = JSON.parse(JSON.stringify(L));
const aj = PR.aplicarAjuste(L2, { pct: 20, cat: '', paso: 10 }, '2026-12-21');
ok(L2.map(p => p.precio).join() === '1200,1490,120' && aj.cambios.length === 3 && aj.fecha === '2026-12-21', 'aplicar ajuste');
L2[1].precio = 1600; // cambiado a mano después
const des = PR.deshacerAjuste(L2, aj);
ok(L2.map(p => p.precio).join() === '1000,1600,99' && des.vueltos === 2 && des.salteados === 1, 'deshacer respeta cambios a mano');

// ---------- Ajuste desde la interfaz ----------
d.getElementById('panel-ajuste').open = true;
escribir(w, d.getElementById('aj-pct'), '10');
const sel = d.getElementById('aj-cat');
ok([...sel.options].map(o => o.textContent).join('|') === 'Todos|Panadería|Bebidas|Almacén|Limpieza', 'categorías en el ajuste: ' + [...sel.options].map(o => o.textContent).join('|'));
d.getElementById('aj-paso').value = '100'; d.getElementById('aj-paso').dispatchEvent(new w.Event('change'));
const ejemplos = d.querySelectorAll('#aj-vista .ejemplos li');
ok(ejemplos.length === 3 && /→/.test(ejemplos[0].textContent), 'vista previa con 3 ejemplos');
ok(/2\.500.*2\.800/.test(ejemplos[0].textContent), 'ejemplo: $ 2.500 → $ 2.800 (' + ejemplos[0].textContent.replace(/\s+/g, ' ') + ')');
ok(/Aplicar a 10 productos/.test(d.getElementById('b-aplicar').textContent), 'botón dice a cuántos productos');
const preciosAntes = PR.productos.map(p => p.precio);
d.getElementById('b-aplicar').click();
await confirmarDialogo(d, true);
ok(PR.productos[0].precio === 2800, 'ajuste aplicado');
ok(JSON.parse(w.localStorage.getItem('pirpinto:precios:ultimoAjuste')).cambios.length === 10, 'último ajuste guardado');
ok(/Último ajuste:.*\+10%/.test(d.getElementById('aj-ultimo').textContent), 'muestra último ajuste con fecha');
d.getElementById('b-deshacer').click();
await confirmarDialogo(d, true);
ok(PR.productos.map(p => p.precio).join() === preciosAntes.join(), 'deshacer último ajuste vuelve los precios');
ok(!w.localStorage.getItem('pirpinto:precios:ultimoAjuste') && !d.getElementById('b-deshacer'), 'después de deshacer no queda ajuste');
escribir(w, d.getElementById('aj-pct'), '-150');
ok(d.getElementById('b-aplicar').disabled, 'no deja bajar 100% o más');

// ---------- Paginación (función pura) ----------
const mk = (n, cat, conDesc) => Array.from({ length: n }, (_, i) => ({ id: cat + i, nombre: cat + i, precio: 1, cat, desc: conDesc ? 'd' : '' }));
const op = { alto: 1000, cab: 80, fila: 60, desc: 40 };
let pags = PR.paginar(PR.agrupar(mk(5, 'A')), op);
ok(pags.length === 1 && pags[0].length === 6, 'pocos productos: una página');
pags = PR.paginar(PR.agrupar(mk(40, 'A')), op);
ok(pags.length === 3, '40 productos de 60 px en 1000 px: 3 páginas (' + pags.length + ')');
ok(pags.every(p => p[0].tipo === 'cat') && pags[1][0].sigue && !pags[0][0].sigue, 'la categoría se repite con "(sigue)"');
ok(pags.flat().filter(f => f.tipo === 'prod').length === 40, 'no se pierde ningún producto');
const alto = pg => pg.reduce((s, f) => s + (f.tipo === 'cat' ? op.cab : op.fila + (f.prod.desc ? op.desc : 0)), 0);
ok(pags.every(p => alto(p) <= op.alto), 'ninguna página se pasa del alto');
pags = PR.paginar(PR.agrupar([...mk(14, 'A'), ...mk(3, 'B')]), op);
ok(pags[0].at(-1).tipo === 'prod' && pags[1][0].tipo === 'cat' && pags[1][0].cat === 'B' && !pags[1][0].sigue, 'un título no queda solo al pie de la página');
pags = PR.paginar(PR.agrupar(mk(12, '', true)), op);
ok(pags.length === 2 && pags.flat().every(f => f.tipo === 'prod'), 'sin categorías no hay títulos; con descripción ocupan más');
ok(PR.paginar([], op).length === 0, 'lista vacía: sin páginas');
const pagsApp = PR.paginasPara(PR.productos, PR.negocio, null);
ok(pagsApp.length === 1 && pagsApp[0].filter(f => f.tipo === 'prod').length === 9, 'lista de la app: solo disponibles (9) en 1 imagen');

// ---------- Mi negocio ----------
d.getElementById('tab-negocio').click();
escribir(w, d.getElementById('n-nombre'), 'Almacén Doña Ñata');
escribir(w, d.getElementById('n-pie'), 'Precios en efectivo. Envíos a todo el barrio.');
const igIn = d.getElementById('n-ig'); escribir(w, igIn, '@donanata');
ok(igIn.value === 'donanata', 'Instagram sin @ al salir del campo');
const neg = JSON.parse(w.localStorage.getItem('pirpinto:precios:negocio'));
ok(neg.nombre === 'Almacén Doña Ñata' && neg.ig === 'donanata', 'negocio guardado');
const azul = d.querySelector('#colores input[value=azul]'); azul.checked = true; azul.dispatchEvent(new w.Event('change', { bubbles: true }));
ok(JSON.parse(w.localStorage.getItem('pirpinto:precios:negocio')).color === 'azul', 'color guardado');

// ---------- Texto para WhatsApp ----------
const txt = PR.textoWhatsApp(PR.productos, PR.negocio, '2026-12-21');
ok(txt.startsWith('*Almacén Doña Ñata*\nPrecios al 21/12/2026'), 'texto: encabezado con fecha');
ok(/\n\*Bebidas\*\n• Agua 2 L: \$ 1\.200\n• Coca-Cola 1,5 L: \$ 2\.400\n/.test(txt), 'texto: categoría en negrita y precios');
ok(/• Pan francés \(x kg\): \$ 2\.500/.test(txt), 'texto: descripción entre paréntesis');
ok(!/Jugo en polvo/.test(txt), 'texto: no incluye los no disponibles');
ok(/Envíos a todo el barrio\.\n\nInstagram: @donanata/.test(txt), 'texto: pie e Instagram');
escribir(w, d.getElementById('n-wa'), '5491122334455');
ok(/\nPedidos por WhatsApp: \+5491122334455\nInstagram: @donanata/.test(PR.textoWhatsApp(PR.productos, PR.negocio)), 'texto: WhatsApp del negocio');

// ---------- Compartir ----------
d.getElementById('tab-compartir').click();
await espera(30);
ok(/no puede armar imágenes/.test(d.getElementById('imagenes').textContent), 'sin canvas avisa y no se rompe');
ok(/\*Almacén Doña Ñata\*/.test(d.getElementById('texto-wa').textContent), 'vista del texto');
let waTxt = null; w.P.abrirWhatsapp = t => { waTxt = t; };
d.getElementById('b-wa').click();
ok(waTxt && /\*Bebidas\*/.test(waTxt), 'mandar por WhatsApp');

// ---------- CSV ida y vuelta ----------
PR.productos[1].desc = 'Con "dulce"; recién hechas';
const csv = PR.aCSVProductos(PR.productos);
ok(csv.startsWith('\ufeffcategoría;producto;precio;descripción;disponible'), 'CSV con encabezado');
const filas = PR.leerCSV(csv);
ok(filas.length === PR.productos.length + 1, 'CSV: cantidad de filas');
const vuelta = PR.productosDeCSV(filas).nuevos;
const igual = vuelta.length === PR.productos.length && vuelta.every((p, i) => {
  const o = PR.productos[i];
  return p.nombre === o.nombre && p.precio === o.precio && p.cat === (o.cat || '') && p.desc === (o.desc || '') && p.disp === (o.disp !== false);
});
ok(igual, 'CSV ida y vuelta (comillas, punto y coma, tildes, no disponible)');
const excel = 'Producto,Precio,Categoría\r\nQueso cremoso,"8.950,50",Fiambrería\r\nSin precio,,X\r\n,100,X\r\n';
const rx = PR.productosDeCSV(PR.leerCSV(excel));
ok(rx.nuevos.length === 1 && rx.nuevos[0].precio === 8950.5 && rx.nuevos[0].cat === 'Fiambrería' && rx.salteadas === 2, 'CSV con comas, encabezado en otro orden y filas salteadas');
const n0 = PR.productos.length;
const imp = PR.importarTexto('categoría;producto;precio\nVerdulería;Papa x kg;900\nVerdulería;Cebolla x kg;750\n');
await confirmarDialogo(d, true);
ok(await imp === 2 && PR.productos.length === n0 + 2, 'importar CSV confirma y agrega');

d.getElementById('p-menu').click();
ok(abierto(d)?.querySelector('.menu-lista'), 'menú abre');
ok(!errores.length, 'sin errores de JS al final ' + errores.join('\n'));
ok(!/undefined|NaN/.test(d.body.innerHTML), 'sin undefined ni NaN en el HTML');

// ---------- Recarga con datos guardados ----------
const storage = {};
for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); storage[k] = JSON.parse(w.localStorage.getItem(k)); }
const r2 = await cargar('precios', { storage, hash: '#compartir' });
ok(!r2.errores.length && r2.w.Precios.productos.length === n0 + 2, 'recarga: datos persistidos');
ok(!r2.d.getElementById('compartir').hidden && /Doña Ñata/.test(r2.d.getElementById('texto-wa').textContent), 'recarga: abre en Compartir con el texto');

// ---------- Dibujo con un canvas simulado (jsdom no tiene canvas) ----------
function simularCanvas(w) {
  const textos = [], rects = [];
  const ctx = {
    font: '400 20px Inter', fillStyle: '#000', textAlign: 'left', textBaseline: 'alphabetic', globalAlpha: 1,
    measureText(t) { const px = Number((/(\d+)px/.exec(this.font) || [0, 20])[1]); return { width: String(t).length * px * 0.55 }; },
    fillText(t, x, y) { textos.push({ t: String(t), x, y, align: this.textAlign, font: this.font }); },
    fillRect(x, y, a, b) { rects.push([x, y, a, b]); },
    save() {}, restore() {}, beginPath() {}, closePath() {}, arc() {}, fill() {}, clip() {}, drawImage() {}, stroke() {}, moveTo() {}, lineTo() {}, setLineDash() {},
  };
  w.HTMLCanvasElement.prototype.getContext = () => ctx;
  w.HTMLCanvasElement.prototype.toDataURL = () => 'data:image/png;base64,AAAA';
  w.HTMLCanvasElement.prototype.toBlob = function (cb) { cb(new w.Blob(['x'], { type: 'image/png' })); };
  w.Image = class { set src(v) { setTimeout(() => this.onerror && this.onerror(new Error('sin imágenes en jsdom'))); } };
  return { textos, rects, limpiar() { textos.length = 0; rects.length = 0; } };
}

{
  const muchos = Array.from({ length: 34 }, (_, i) => ({ id: 'p' + i, nombre: 'Producto número ' + (i + 1) + (i === 3 ? ' con un nombre larguísimo que no entra en una sola línea de la imagen' : ''), precio: 1000 + i * 137.5, cat: i < 25 ? 'Almacén' : (i < 30 ? 'Bebidas' : 'Lácteos'), desc: i % 5 === 0 ? 'Descripción corta' : '', disp: i !== 7 }));
  const storage = { 'pirpinto:precios:productos': muchos, 'pirpinto:precios:negocio': { nombre: 'Almacén Doña Ñata', wa: '5491122334455', ig: 'donanata', pie: 'Precios en efectivo. Envíos a todo el barrio. Pedidos hasta las 18 h. Aceptamos transferencia y Mercado Pago.', color: 'hielo' } };
  const { w, d, errores } = await cargar('precios', { storage });
  const sim = simularCanvas(w);
  const nombres = [];
  w.P.compartirArchivo = (b, n) => { nombres.push(n); };
  d.getElementById('tab-compartir').click();
  await espera(200);
  ok(!errores.length, 'imágenes: sin errores ' + errores.join('\n'));
  const figs = d.querySelectorAll('#imagenes figure');
  ok(figs.length >= 2, 'imágenes: 33 disponibles se parten en ' + figs.length + ' imágenes');
  ok(!d.getElementById('acc-imgs').hidden, 'imágenes: aparece "Compartir todas"');
  ok(sim.textos.some(t => t.t === '1 de ' + figs.length) && sim.textos.some(t => t.t === figs.length + ' de ' + figs.length), 'imágenes: numeradas "1 de N"');
  ok(sim.textos.filter(t => /^Precios al \d\d\/\d\d\/\d{4}$/.test(t.t)).length === figs.length, 'imágenes: "Precios al dd/mm/aaaa" en cada una');
  ok(!sim.textos.some(t => /undefined|NaN/.test(t.t)), 'imágenes: sin undefined ni NaN');
  const fuera = sim.textos.filter(t => t.y < 0 || t.y > 1350);
  ok(!fuera.length, 'imágenes: textos dentro del alto');
  const productosY = sim.textos.filter(t => /^Producto número/.test(t.t));
  ok(productosY.length === 33 && productosY.every(t => t.y < 1350 - 110 - 30), 'imágenes: los 33 productos disponibles, ninguno pisa el pie');
  ok(!sim.textos.some(t => t.t === 'Producto número 8'), 'imágenes: el no disponible no aparece');
  ok(sim.textos.some(t => /…$/.test(t.t) && /^Producto número 4/.test(t.t)), 'imágenes: nombre largo cortado con "…"');
  ok(sim.textos.some(t => t.t === 'Bebidas (sigue)' || t.t === 'Almacén (sigue)' || t.t === 'Lácteos (sigue)'), 'imágenes: categoría que sigue en otra imagen');
  ok(sim.textos.some(t => t.t === '$ 1.137,50'), 'imágenes: precio con decimales');
  ok(sim.textos.filter(t => t.t === 'precios').length === figs.length, 'imágenes: franja de la marca en cada imagen');
  ok(sim.textos.filter(t => t.t === 'WhatsApp +5491122334455  ·  Instagram @donanata').length === figs.length, 'imágenes: contacto del negocio al pie');
  d.querySelector('#imagenes [data-img="1"]').click(); await espera(20);
  ok(nombres[0] === `almacen-dona-nata-precios-2-de-${figs.length}.png`, 'imágenes: compartir una (' + nombres[0] + ')');
  let descargas = 0; w.P.descargar = () => { descargas++; };
  d.getElementById('b-todas').click(); await espera(400 * figs.length + 100);
  ok(descargas === figs.length, 'imágenes: "Compartir todas" sin menú de compartir las descarga (' + descargas + ')');
}
fin();
