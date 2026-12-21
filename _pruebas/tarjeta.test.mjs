import { cargar, escribir, ok, fin } from './harness.mjs';

const espera = ms => new Promise(r => setTimeout(r, ms));

// ---------- Modo edición, sin datos ----------
{
  const { w, d, errores } = await cargar('tarjeta');
  ok(!errores.length, 'sin errores de JS ' + errores.join('\n'));
  ok(d.querySelector('.barra .nombre')?.textContent.startsWith('tarjeta'), 'barra con nombre');
  ok(d.querySelectorAll('.pestanas button[role=tab]').length === 3, '3 pestañas');
  ok(!d.getElementById('datos').hidden && d.getElementById('tarjeta').hidden, 'arranca en Mis datos');
  ok(d.querySelectorAll('#colores input[type=radio]').length === 7, '7 colores para elegir');
  d.getElementById('tab-tarjeta').click();
  ok(/Completá el nombre del negocio/.test(d.getElementById('vista-tarjeta').textContent), 'sin nombre guía a completar');
  ok(d.getElementById('panel-qr').hidden, 'sin nombre no muestra QR');
  d.getElementById('tab-imagenes').click();
  ok(/Completá el nombre/.test(d.getElementById('img-vista').textContent), 'imágenes sin nombre guía');
  d.getElementById('tab-datos').click();

  // Cargar datos
  const T = w.Tarjeta;
  escribir(w, d.getElementById('c-nombre'), 'Panadería La Señora <b>');
  escribir(w, d.getElementById('c-rubro'), 'Panadería y pastelería');
  escribir(w, d.getElementById('c-wa'), '1123456789');
  ok(/549/.test(d.getElementById('aviso-wa').textContent) && !d.getElementById('aviso-wa').hidden, 'aviso de WhatsApp sin 549');
  escribir(w, d.getElementById('c-wa'), '5491123456789');
  ok(d.getElementById('aviso-wa').hidden, 'WhatsApp correcto sin aviso');
  escribir(w, d.getElementById('c-ig'), '@lasenora');
  escribir(w, d.getElementById('c-dir'), 'Belgrano 123, Pilar');
  escribir(w, d.getElementById('c-alias'), 'la.senora.mp');
  escribir(w, d.getElementById('c-web'), 'lasenora.com.ar');
  const guardado = JSON.parse(w.localStorage.getItem('pirpinto:tarjeta:datos'));
  ok(guardado.nombre === 'Panadería La Señora <b>' && guardado.wa === '5491123456789', 'se guarda al escribir');
  const sol = d.querySelector('#colores input[value=sol]'); sol.checked = true; sol.dispatchEvent(new w.Event('change', { bubbles: true }));
  ok(JSON.parse(w.localStorage.getItem('pirpinto:tarjeta:datos')).color === 'sol', 'se guarda el color');

  // Mi tarjeta
  d.getElementById('tab-tarjeta').click();
  const vt = d.getElementById('vista-tarjeta');
  ok(vt.querySelector('.tj-nombre').textContent === 'Panadería La Señora <b>' && !vt.querySelector('.tj-nombre b'), 'nombre escapado en la tarjeta');
  const hrefs = [...vt.querySelectorAll('.tj-btn')].map(a => a.getAttribute('href'));
  ok(hrefs.includes('https://wa.me/5491123456789'), 'botón WhatsApp');
  ok(hrefs.includes('https://www.instagram.com/lasenora/'), 'botón Instagram sin @');
  ok(hrefs.includes('https://www.google.com/maps/search/?api=1&query=Belgrano%20123%2C%20Pilar'), 'botón cómo llegar');
  ok(hrefs.includes('https://lasenora.com.ar'), 'botón web con https');
  ok(vt.querySelector('[data-copiar-alias]'), 'botón copiar alias');
  ok(/--tj-fondo:#F6B40E/.test(vt.querySelector('.tj').getAttribute('style')), 'color de acento aplicado');
  const qr1 = d.querySelector('#qr-1 svg.qr');
  ok(qr1 && qr1.querySelector('path').getAttribute('d').length > 100, 'QR dibujado como SVG');
  const dTarjeta = qr1.querySelector('path').getAttribute('d');
  const igRadio = d.querySelector('input[name=destino-1][value=ig]');
  igRadio.checked = true; igRadio.dispatchEvent(new w.Event('change', { bubbles: true }));
  const dIg = d.querySelector('#qr-1 svg.qr path').getAttribute('d');
  ok(dIg !== dTarjeta && /Instagram/i.test(d.getElementById('qr-1').textContent), 'cambiar destino del QR a Instagram');
  ok(w.localStorage.getItem('pirpinto:tarjeta:qr') === '"ig"', 'se guarda el destino del QR');
  // Sin teléfono no se puede elegir... teléfono no es destino; sin WhatsApp el destino WA queda deshabilitado
  escribir(w, d.getElementById('c-wa'), '');
  T.pintarTarjeta();
  ok(d.querySelector('input[name=destino-1][value=wa]').disabled, 'sin WhatsApp el destino WA se deshabilita');
  escribir(w, d.getElementById('c-wa'), '5491123456789');

  // Link
  const link = T.linkTarjeta(T.datos);
  ok(link.startsWith('http://localhost:8765/tarjeta/#t='), 'link compartible: ' + link.slice(0, 60));
  ok(/^[A-Za-z0-9_-]+$/.test(link.split('#t=')[1]), 'hash en base64url');
  let waTexto = null; w.P.abrirWhatsapp = t => { waTexto = t; };
  d.getElementById('b-link-wa').click();
  ok(waTexto && waTexto.includes(link), 'compartir por WhatsApp lleva el link');

  // Logo no viaja en el link
  T.datos.logo = 'data:image/png;base64,AAAA';
  ok(!T.decodificar(T.codificar(T.datos)).logo && !T.codificar(T.datos).includes('AAAA'), 'el logo no va en el link');
  delete T.datos.logo;

  // Imágenes: jsdom no tiene canvas
  d.getElementById('tab-imagenes').click();
  await espera(50);
  ok(/no puede armar imágenes/.test(d.getElementById('img-vista').textContent), 'sin canvas avisa y no se rompe');
  ok(d.querySelectorAll('input[name=destino-2]').length === 3, 'selector de destino en Imágenes');
  // Cartel
  w.print = () => {};
  d.getElementById('b-imprimir').click();
  const cartel = d.getElementById('cartel');
  ok(cartel.querySelector('svg.qr') && /Escaneá y seguinos/.test(cartel.textContent), 'cartel A4 con QR y título según destino');
  const wa2 = d.querySelector('input[name=destino-2][value=wa]'); wa2.checked = true; wa2.dispatchEvent(new w.Event('change', { bubbles: true }));
  d.getElementById('b-imprimir').click();
  ok(/Escaneá y escribinos/.test(cartel.textContent), 'cartel con WhatsApp dice "Escaneá y escribinos"');
  ok(T.lineasImagen(T.datos).some(l => l[0] === 'Alias para pagar'), 'líneas de la imagen incluyen alias');

  // Normalizaciones
  ok(T.normIg('https://www.instagram.com/mi_negocio/?hl=es') === 'mi_negocio', 'Instagram desde link');
  ok(T.normWeb('javascript:alert(1)') === '' && T.normWeb('http://a.com') === 'http://a.com', 'web: no acepta otros protocolos');
  ok(T.avisoWa('5411234567890') !== '' && T.avisoWa('5491123456789') === '', 'avisos de WhatsApp');
  const vcf = T.textoVCard(T.datos);
  ok(/BEGIN:VCARD/.test(vcf) && /TEL;TYPE=CELL:\+5491123456789/.test(vcf) && /FN:Panadería La Señora <b>/.test(vcf), 'vCard para agendar');

  // Codificar y decodificar con tildes, ñ y comillas
  const ej = { nombre: 'Ñandú Café "La Pequeña"', rubro: 'Cafetería — pastelería', desc: 'Medialunas, budín de limón y café. ¡Te esperamos! Acá y allá.', wa: '5491123456789', ig: 'nandu', dir: 'Güemes 1.234, San Martín', horario: 'Lun–Sáb 8 a 20', alias: 'ñandu.cafe', color: 'azul' };
  const vuelta = T.decodificar(T.codificar(ej));
  ok(Object.keys(ej).every(k => vuelta[k] === ej[k]), 'codificar/decodificar ida y vuelta con tildes y ñ');
  ok(T.decodificar('esto-no-es-valido!!') === null && T.decodificar('') === null, 'hash inválido devuelve null');
  const sinNombre = T.codificar({ rubro: 'x' });
  ok(T.decodificar(sinNombre) === null, 'tarjeta sin nombre no se muestra');
  ok(T.decodificar(T.codificar({ nombre: 'a', color: 'rojo-inventado' })).color === 'noche', 'color desconocido vuelve al de base');
  const m = T.qrMatriz('https://wa.me/5491123456789');
  ok(m && m.n >= 21, 'matriz QR');
  ok(T.qrMatriz(T.linkTarjeta(ej)), 'QR del link largo con tildes');

  d.getElementById('p-menu').click();
  ok(d.querySelector('dialog[open] .menu-lista'), 'menú abre');
  ok(!errores.length, 'sin errores de JS al final ' + errores.join('\n'));
  const html = d.body.innerHTML;
  ok(!/undefined|NaN/.test(html), 'sin undefined ni NaN en el HTML');
  globalThis.__ej = ej; globalThis.__cod = T.codificar(ej);
}

// ---------- Modo visitante ----------
{
  const storage = { 'pirpinto:tarjeta:datos': { nombre: 'Mi propio negocio' } };
  const { w, d, errores } = await cargar('tarjeta', { storage, hash: '#t=' + globalThis.__cod });
  ok(!errores.length, 'visitante: sin errores de JS ' + errores.join('\n'));
  ok(!d.querySelector('.pestanas'), 'visitante: sin pestañas de edición');
  ok(['datos', 'tarjeta', 'imagenes'].every(id => d.getElementById(id).hidden), 'visitante: secciones de edición ocultas');
  const v = d.getElementById('visitante');
  ok(!v.hidden && v.querySelector('.tj-nombre').textContent === 'Ñandú Café "La Pequeña"', 'visitante: muestra la tarjeta del link');
  ok(/Güemes 1\.234/.test(v.textContent) && /ñandu\.cafe/.test(v.textContent), 'visitante: datos con tildes');
  const hl = [...v.querySelectorAll('a')].find(a => /Hacé la tuya gratis/.test(a.textContent));
  ok(hl && hl.getAttribute('href') === './', 'visitante: botón "Hacé la tuya gratis" sin hash');
  ok(/--tj-fondo:#2F6CA6/.test(v.querySelector('.tj').getAttribute('style')), 'visitante: color del link');
  ok(d.getElementById('b-agendar'), 'visitante: botón agendar contacto');
  ok(JSON.parse(w.localStorage.getItem('pirpinto:tarjeta:datos')).nombre === 'Mi propio negocio', 'visitante: no toca los datos guardados');
  ok(w.Tarjeta.modo === 'visitante', 'visitante: modo correcto');
  ok(/Ñandú/.test(d.title), 'visitante: título de la página');
}

// ---------- Visitante con datos maliciosos ----------
{
  const T0 = (await cargar('tarjeta')).w.Tarjeta;
  const mal = T0.codificar({ nombre: '<img src=x onerror="window.__xss=1">', web: 'javascript:alert(1)', wa: '549"><script>' });
  const { w, d, errores } = await cargar('tarjeta', { hash: '#t=' + mal });
  ok(!errores.length, 'malicioso: sin errores ' + errores.join('\n'));
  ok(!d.querySelector('#visitante img[src=x]') && !w.__xss, 'malicioso: nombre escapado');
  ok(![...d.querySelectorAll('#visitante a')].some(a => /^javascript:/i.test(a.getAttribute('href'))), 'malicioso: sin links javascript:');
}

// ---------- Link roto ----------
{
  const { d, errores } = await cargar('tarjeta', { hash: '#t=zzz' });
  ok(!errores.length && /No pudimos abrir esta tarjeta/.test(d.getElementById('visitante').textContent), 'link roto: mensaje claro');
}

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
  const storage = { 'pirpinto:tarjeta:datos': { nombre: 'Verdulería El Ñandú de los Hermanos García', rubro: 'Frutas y verduras de estación', desc: 'Traemos todo del Mercado Central dos veces por semana. Pedidos por WhatsApp con envío en el barrio.', wa: '5491123456789', ig: 'elnandu', tel: '02304 123456', email: 'hola@elnandu.com', dir: 'Av. Tratado del Pilar 1234, Pilar', horario: 'Lunes a sábado de 8 a 20', web: 'elnandu.com.ar', alias: 'el.nandu.mp', color: 'sol' }, 'pirpinto:tarjeta:qr': 'wa' };
  const { w, d, errores } = await cargar('tarjeta', { storage, hash: '#imagenes' });
  const sim = simularCanvas(w);
  let compartido = null; w.P.compartirArchivo = (b, n) => { compartido = n; };
  await w.Tarjeta.pintarImagenes(); await espera(50);
  ok(!errores.length, 'imagen: sin errores ' + errores.join('\n'));
  ok(d.querySelector('#img-vista img'), 'imagen: vista previa');
  const fuera = sim.textos.filter(t => t.y < 0 || t.y > 1350 || (t.align === 'left' && t.x < 0) || t.x > 1080);
  ok(!fuera.length, 'imagen: todos los textos dentro de 1080×1350 ' + JSON.stringify(fuera));
  ok(!sim.textos.some(t => /undefined|NaN/.test(t.t)), 'imagen: sin undefined ni NaN');
  ok(sim.textos.some(t => t.t === 'Escaneá y escribinos'), 'imagen: leyenda del QR según destino');
  ok(sim.textos.some(t => t.t === 'tarjeta') && sim.textos.some(t => /pirpinto/.test(t.t)), 'imagen: pie con la marca de la app');
  ok(sim.textos.some(t => /\+5491123456789/.test(t.t)), 'imagen: WhatsApp en los datos');
  const qr = sim.rects.filter(r => r[2] === r[3] && r[2] > 2 && r[2] < 20).length;
  ok(qr > 200, 'imagen: QR dibujado (' + qr + ' módulos)');
  const textosCuerpo = sim.textos.filter(t => t.y < 1350 - 110);
  const maxY = Math.max(...textosCuerpo.map(t => t.y));
  ok(maxY <= 1240, 'imagen: nada se mete en la franja de la marca');
  d.getElementById('b-img').click(); await espera(20);
  ok(!d.querySelector('#img-vista .nota'), 'imagen: con QR a WhatsApp no hay aviso de QR apretado');
  const rt = d.querySelector('input[name=destino-2][value=tarjeta]'); rt.checked = true; rt.dispatchEvent(new w.Event('change', { bubbles: true }));
  await espera(80);
  ok(w.Tarjeta.modulosQR(w.Tarjeta.linkTarjeta(w.Tarjeta.datos)) > 57 && d.querySelector('#img-vista .nota'), 'imagen: QR al link con muchos datos sugiere usar WhatsApp');
  ok(sim.textos.some(t => t.t === 'Escaneá y guardá'), 'imagen: leyenda partida en dos líneas');
  ok(compartido === 'verduleria-el-nandu-de-los-hermanos-garcia-tarjeta.png', 'imagen: compartir con nombre de archivo ' + compartido);
}
fin();
