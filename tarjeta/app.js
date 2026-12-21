/* Tarjeta de pirpinto: tarjeta digital del negocio con QR, link para compartir e imagen. */
(function () {
  'use strict';
  const { $, $$, esc, leer, guardar, ICONOS } = P;

  // ---------- Iconos propios ----------
  const IC = {
    instagram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6" fill="currentColor"/></svg>',
    tel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"/></svg>',
    email: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
    mapa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    web: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3Z"/></svg>',
    reloj: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    plata: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/></svg>',
    contacto: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="8" r="4"/><path d="M2 21a8 8 0 0 1 16 0M19 8v6M16 11h6"/></svg>',
  };

  // Colores de acento: marca y neutros. tinta = color de texto que contrasta encima.
  const COLORES = [
    { id: 'noche', nombre: 'Azul noche', fondo: '#0B1F3A', tinta: '#FFFFFF' },
    { id: 'azul', nombre: 'Azul', fondo: '#2F6CA6', tinta: '#FFFFFF' },
    { id: 'celeste', nombre: 'Celeste', fondo: '#74ACDF', tinta: '#0B1F3A' },
    { id: 'hielo', nombre: 'Celeste claro', fondo: '#D6E7F7', tinta: '#0B1F3A' },
    { id: 'sol', nombre: 'Amarillo sol', fondo: '#F6B40E', tinta: '#0B1F3A' },
    { id: 'grafito', nombre: 'Grafito', fondo: '#2B2F36', tinta: '#FFFFFF' },
    { id: 'piedra', nombre: 'Gris piedra', fondo: '#5B6470', tinta: '#FFFFFF' },
  ];
  const colorDe = id => COLORES.find(c => c.id === id) || COLORES[0];

  // Campos: c = clave guardada, k = clave corta en el link.
  const CAMPOS = [
    { c: 'nombre', k: 'n', g: 'negocio', et: 'Nombre del negocio', ph: 'Ej.: Panadería La Espiga', max: 60 },
    { c: 'rubro', k: 'r', g: 'negocio', et: 'Rubro', ph: 'Ej.: Panadería y pastelería', max: 60 },
    { c: 'desc', k: 'd', g: 'negocio', et: 'Descripción corta', ph: 'Ej.: Pan casero todos los días. Pedidos por WhatsApp.', max: 160, area: true, ayuda: 'Una o dos líneas, hasta 160 letras.' },
    { c: 'wa', k: 'w', g: 'contacto', et: 'WhatsApp', ph: '5491123456789', max: 20, tipo: 'tel', ayuda: 'Solo números: 54 (Argentina), después 9, el código de área sin el 0 y el número sin el 15. Ej.: 5491123456789' },
    { c: 'ig', k: 'i', g: 'contacto', et: 'Instagram', ph: 'tunegocio', max: 40, pre: '@', ayuda: 'Tu usuario, sin la @.' },
    { c: 'tel', k: 't', g: 'contacto', et: 'Teléfono para llamar', ph: 'Ej.: 011 4567-8901', max: 25, tipo: 'tel' },
    { c: 'email', k: 'e', g: 'contacto', et: 'Email', ph: 'Ej.: hola@tunegocio.com', max: 80, tipo: 'email' },
    { c: 'web', k: 'u', g: 'contacto', et: 'Web', ph: 'Ej.: tunegocio.com.ar', max: 100, tipo: 'url' },
    { c: 'dir', k: 'a', g: 'donde', et: 'Dirección', ph: 'Ej.: Belgrano 123, Pilar', max: 100, ayuda: 'Con la localidad, así el botón "Cómo llegar" te encuentra en el mapa.' },
    { c: 'horario', k: 'h', g: 'donde', et: 'Horario', ph: 'Ej.: Lunes a sábado de 9 a 19', max: 80 },
    { c: 'alias', k: 'c', g: 'cobro', et: 'Alias o CVU para cobrar', ph: 'Ej.: mi.negocio.mp', max: 40, ayuda: 'Aparece con un botón para copiarlo.' },
  ];

  // ---------- Normalización y links ----------
  const soloDigitos = s => String(s || '').replace(/\D/g, '');
  function normIg(s) {
    let u = String(s || '').trim();
    u = u.replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^instagram\.com\//i, '');
    u = u.split(/[/?#]/)[0].replace(/^@+/, '').replace(/\s+/g, '');
    return u;
  }
  function normWeb(s) {
    const u = String(s || '').trim().replace(/\s+/g, '');
    if (!u) return '';
    if (/^https?:\/\//i.test(u)) return u;
    if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return ''; // otro protocolo (javascript:, etc.): no
    return 'https://' + u;
  }
  const webVisible = s => normWeb(s).replace(/^https?:\/\//i, '').replace(/\/$/, '');
  function avisoWa(s) {
    const d = soloDigitos(s);
    if (!d) return '';
    if (d.length < 10) return 'Parece corto. Fijate que tenga código de país y de área.';
    if (!d.startsWith('54')) return 'Si es de Argentina, empezá con 549. Ej.: 5491123456789';
    if (!d.startsWith('549')) return 'Para celulares de Argentina va un 9 después del 54.';
    if (/^549\d{2,4}15/.test(d) && d.length > 13) return 'Sacale el 15 al número.';
    return '';
  }

  /** Lista de botones de contacto de una tarjeta. */
  function enlaces(t) {
    const out = [];
    const wa = soloDigitos(t.wa), ig = normIg(t.ig), tel = String(t.tel || '').replace(/[^\d+]/g, ''), web = normWeb(t.web);
    if (wa) out.push({ id: 'wa', icono: ICONOS.whatsapp, texto: 'WhatsApp', href: 'https://wa.me/' + wa });
    if (ig) out.push({ id: 'ig', icono: IC.instagram, texto: 'Instagram', href: 'https://www.instagram.com/' + encodeURIComponent(ig) + '/' });
    if (tel) out.push({ id: 'tel', icono: IC.tel, texto: 'Llamar', href: 'tel:' + tel });
    if (t.email && String(t.email).includes('@')) out.push({ id: 'email', icono: IC.email, texto: 'Email', href: 'mailto:' + String(t.email).trim() });
    if (t.dir && String(t.dir).trim()) out.push({ id: 'mapa', icono: IC.mapa, texto: 'Cómo llegar', href: 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(String(t.dir).trim()) });
    if (web) out.push({ id: 'web', icono: IC.web, texto: 'Web', href: web });
    return out;
  }

  // ---------- Link compartible (datos en el hash) ----------
  function utf8ABin(s) { return encodeURIComponent(s).replace(/%([0-9A-F]{2})/gi, (m, h) => String.fromCharCode(parseInt(h, 16))); }
  function binAUtf8(b) { return decodeURIComponent(Array.from(b, c => '%' + c.charCodeAt(0).toString(16).padStart(2, '0')).join('')); }
  /** Datos de la tarjeta (sin logo) → texto base64url. */
  function codificar(t) {
    const o = {};
    CAMPOS.forEach(f => { const v = String(t[f.c] == null ? '' : t[f.c]).trim(); if (v) o[f.k] = v; });
    if (t.color && t.color !== COLORES[0].id) o.k = t.color;
    return btoa(utf8ABin(JSON.stringify(o))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  /** Texto base64url → datos de la tarjeta, o null si no se puede leer. */
  function decodificar(s) {
    try {
      let b = String(s || '').replace(/-/g, '+').replace(/_/g, '/').replace(/[^A-Za-z0-9+/]/g, '');
      while (b.length % 4) b += '=';
      const o = JSON.parse(binAUtf8(atob(b)));
      if (!o || typeof o !== 'object') return null;
      const t = {};
      CAMPOS.forEach(f => { if (typeof o[f.k] === 'string') t[f.c] = o[f.k].slice(0, f.max); });
      t.color = COLORES.some(c => c.id === o.k) ? o.k : COLORES[0].id;
      return t.nombre ? t : null;
    } catch (e) { return null; }
  }
  const baseApp = () => location.origin + location.pathname;
  const linkTarjeta = t => baseApp() + '#t=' + codificar(t);

  /** A dónde lleva el QR. */
  const DESTINOS = [
    { id: 'tarjeta', nombre: 'A mi tarjeta' },
    { id: 'wa', nombre: 'A mi WhatsApp' },
    { id: 'ig', nombre: 'A mi Instagram' },
  ];
  function urlDestino(t, destino) {
    if (destino === 'wa') { const w = soloDigitos(t.wa); return w ? 'https://wa.me/' + w : ''; }
    if (destino === 'ig') { const i = normIg(t.ig); return i ? 'https://www.instagram.com/' + encodeURIComponent(i) + '/' : ''; }
    return t.nombre ? linkTarjeta(t) : '';
  }

  // ---------- QR ----------
  /** Matriz del QR: {n, oscuro(r, c)} o null. */
  function qrMatriz(texto) {
    if (!texto || typeof qrcode !== 'function') return null;
    try {
      if (qrcode.stringToBytesFuncs && qrcode.stringToBytesFuncs['UTF-8']) qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
      const q = qrcode(0, texto.length > 300 ? 'L' : 'M');
      q.addData(texto); q.make();
      const n = q.getModuleCount();
      return { n, oscuro: (r, c) => q.isDark(r, c) };
    } catch (e) { return null; }
  }
  /** QR como SVG nítido (un solo path, con margen de 4 módulos). */
  function qrSVG(texto, etiqueta) {
    const m = qrMatriz(texto); if (!m) return '';
    const borde = 4, lado = m.n + borde * 2;
    let d = '';
    for (let r = 0; r < m.n; r++) for (let c = 0; c < m.n; c++) if (m.oscuro(r, c)) d += `M${c + borde} ${r + borde}h1v1h-1z`;
    return `<svg class="qr" viewBox="0 0 ${lado} ${lado}" role="img" aria-label="${esc(etiqueta || 'Código QR')}" shape-rendering="crispEdges"><rect width="${lado}" height="${lado}" fill="#FFFFFF"/><path d="${d}" fill="#0B1F3A"/></svg>`;
  }
  /** Dibuja el QR en un canvas ocupando todo el lado (bordes de módulo redondeados a píxel, sin rayas). */
  function dibujarQR(ctx, texto, x, y, lado) {
    const m = qrMatriz(texto); if (!m) return false;
    const total = m.n + 8, k = lado / total;
    const px = i => Math.round(i * k);
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(Math.round(x), Math.round(y), Math.round(lado), Math.round(lado));
    ctx.fillStyle = '#0B1F3A';
    for (let r = 0; r < m.n; r++) for (let c = 0; c < m.n; c++) if (m.oscuro(r, c)) {
      const x0 = px(c + 4), y0 = px(r + 4);
      ctx.fillRect(Math.round(x) + x0, Math.round(y) + y0, px(c + 5) - x0, px(r + 5) - y0);
    }
    return true;
  }
  /** Cantidad de módulos por lado del QR (para saber si queda apretado). */
  function modulosQR(texto) { const m = qrMatriz(texto); return m ? m.n : 0; }

  // ---------- Contacto para agendar (vCard) ----------
  function textoVCard(t) {
    const e = s => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
    const l = ['BEGIN:VCARD', 'VERSION:3.0', 'FN:' + e(t.nombre), 'ORG:' + e(t.nombre)];
    if (t.rubro) l.push('TITLE:' + e(t.rubro));
    const wa = soloDigitos(t.wa); if (wa) l.push('TEL;TYPE=CELL:+' + wa);
    const tel = String(t.tel || '').replace(/[^\d+]/g, ''); if (tel) l.push('TEL;TYPE=WORK:' + tel);
    if (t.email) l.push('EMAIL:' + e(String(t.email).trim()));
    if (t.web) l.push('URL:' + normWeb(t.web));
    if (t.ig) l.push('URL:https://www.instagram.com/' + normIg(t.ig) + '/');
    if (t.dir) l.push('ADR;TYPE=WORK:;;' + e(t.dir) + ';;;;');
    const nota = [t.desc, t.horario ? 'Horario: ' + t.horario : '', t.alias ? 'Alias: ' + t.alias : ''].filter(Boolean).join('\n');
    if (nota) l.push('NOTE:' + e(nota));
    l.push('END:VCARD');
    return l.join('\r\n') + '\r\n';
  }
  const nombreArchivo = s => (String(s || 'tarjeta').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'tarjeta');

  // ---------- Tarjeta en HTML ----------
  function iniciales(n) { return String(n || '').trim().split(/\s+/).slice(0, 2).map(p => p[0] || '').join('').toUpperCase(); }
  function tarjetaHTML(t, op) {
    op = op || {};
    const col = colorDe(t.color);
    const logo = t.logo && !op.visitante
      ? `<img class="tj-logo" src="${esc(t.logo)}" alt="Logo de ${esc(t.nombre)}">`
      : `<div class="tj-logo tj-ini" aria-hidden="true">${esc(iniciales(t.nombre))}</div>`;
    const botones = enlaces(t).map(b => `<a class="tj-btn" href="${esc(b.href)}" ${b.href.startsWith('http') ? 'target="_blank" rel="noopener"' : ''}>${b.icono}<span>${esc(b.texto)}</span></a>`).join('');
    const datos = [];
    if (t.dir) datos.push(`<li>${IC.mapa}<span>${esc(t.dir)}</span></li>`);
    if (t.horario) datos.push(`<li>${IC.reloj}<span>${esc(t.horario)}</span></li>`);
    if (t.wa) datos.push(`<li>${ICONOS.whatsapp}<span>+${esc(soloDigitos(t.wa))}</span></li>`);
    if (t.ig) datos.push(`<li>${IC.instagram}<span>@${esc(normIg(t.ig))}</span></li>`);
    if (t.tel) datos.push(`<li>${IC.tel}<span>${esc(t.tel)}</span></li>`);
    if (t.email) datos.push(`<li>${IC.email}<span>${esc(t.email)}</span></li>`);
    if (t.web && normWeb(t.web)) datos.push(`<li>${IC.web}<span>${esc(webVisible(t.web))}</span></li>`);
    const alias = t.alias ? `<div class="tj-alias"><div>${IC.plata}<span><small>Alias para pagar</small><strong>${esc(t.alias)}</strong></span></div>
      <button class="btn sec chico" type="button" data-copiar-alias>${ICONOS.copiar}Copiar alias</button></div>` : '';
    return `<article class="tj" style="--tj-fondo:${col.fondo};--tj-tinta:${col.tinta}">
      <header class="tj-cab">${logo}<div><h2 class="tj-nombre">${esc(t.nombre)}</h2>${t.rubro ? `<p class="tj-rubro">${esc(t.rubro)}</p>` : ''}</div></header>
      <div class="tj-cuerpo">
        ${t.desc ? `<p class="tj-desc">${esc(t.desc)}</p>` : ''}
        ${botones ? `<div class="tj-botones">${botones}</div>` : ''}
        ${alias}
        ${datos.length ? `<ul class="tj-datos">${datos.join('')}</ul>` : ''}
      </div></article>`;
  }

  // ---------- Imagen 1080 × 1350 ----------
  const destinoTexto = { tarjeta: 'Escaneá y guardá nuestros datos', wa: 'Escaneá y escribinos', ig: 'Escaneá y seguinos' };
  /** Datos para la imagen, en orden de importancia (si no entran, se caen los últimos). */
  function lineasImagen(t) {
    const l = [];
    if (t.wa) l.push(['WhatsApp', '+' + soloDigitos(t.wa)]);
    if (t.ig) l.push(['Instagram', '@' + normIg(t.ig)]);
    if (t.alias) l.push(['Alias para pagar', t.alias]);
    if (t.dir) l.push(['Dirección', t.dir]);
    if (t.horario) l.push(['Horario', t.horario]);
    if (t.tel) l.push(['Teléfono', t.tel]);
    if (t.email) l.push(['Email', t.email]);
    if (t.web && normWeb(t.web)) l.push(['Web', webVisible(t.web)]);
    return l;
  }
  function cortar(ctx, txt, ancho) {
    let s = String(txt);
    if (ctx.measureText(s).width <= ancho) return s;
    while (s.length > 1 && ctx.measureText(s + '…').width > ancho) s = s.slice(0, -1);
    return s.trim() + '…';
  }
  /** Parte en líneas y, si sobran, corta la última con "…". */
  function lineasMax(ctx, txt, ancho, max) {
    const l = P.partirTexto(ctx, txt, ancho);
    if (l.length <= max) return l.map(x => cortar(ctx, x, ancho));
    return l.slice(0, max - 1).map(x => cortar(ctx, x, ancho)).concat(cortar(ctx, l.slice(max - 1).join(' '), ancho));
  }
  async function dibujarImagen(t, destino) {
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
    const ctx = c.getContext && c.getContext('2d'); if (!ctx) return null;
    await P.fuentesListas();
    const col = colorDe(t.color), W = 1080, H = 1350, M = 72, PIE = 110, FONDO = H - PIE;
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
    // Cabecera: logo + nombre + rubro
    const L = 170, tx = M + L + 40, anchoTx = W - tx - M;
    ctx.font = '700 64px Inter, sans-serif';
    const nombreL = lineasMax(ctx, t.nombre, anchoTx, 2);
    ctx.font = '400 38px Inter, sans-serif';
    const rubroL = t.rubro ? lineasMax(ctx, t.rubro, anchoTx, 1) : [];
    const bloque = nombreL.length * 74 + rubroL.length * 54;
    const CAB = Math.max(300, bloque + 120);
    ctx.fillStyle = col.fondo; ctx.fillRect(0, 0, W, CAB);
    const ly = CAB / 2 - L / 2;
    ctx.save(); ctx.beginPath(); ctx.arc(M + L / 2, ly + L / 2, L / 2, 0, Math.PI * 2); ctx.closePath();
    ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.clip();
    let conLogo = false;
    if (t.logo) { try { const im = await P.cargarImagen(t.logo); const k = Math.max(L / im.width, L / im.height); ctx.drawImage(im, M + (L - im.width * k) / 2, ly + (L - im.height * k) / 2, im.width * k, im.height * k); conLogo = true; } catch (e) {} }
    if (!conLogo) { ctx.font = '700 64px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#0B1F3A'; ctx.fillText(iniciales(t.nombre), M + L / 2, ly + L / 2 + 4); }
    ctx.restore();
    ctx.fillStyle = col.tinta; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    let y = CAB / 2 - bloque / 2 + 56;
    ctx.font = '700 64px Inter, sans-serif';
    nombreL.forEach(s => { ctx.fillText(s, tx, y); y += 74; });
    ctx.font = '400 38px Inter, sans-serif'; ctx.globalAlpha = .88;
    rubroL.forEach(s => { ctx.fillText(s, tx, y - 6); y += 54; });
    ctx.globalAlpha = 1;
    // Descripción (hasta 2 líneas)
    y = CAB + 70;
    ctx.fillStyle = '#0B1F3A';
    if (t.desc) { ctx.font = '400 34px Inter, sans-serif'; lineasMax(ctx, t.desc, W - M * 2, 2).forEach(s => { ctx.fillText(s, M, y); y += 46; }); y += 10; }
    const arriba = y - 20;
    // Zona de abajo: datos a la izquierda, QR a la derecha
    const urlQR = urlDestino(t, destino);
    const QR = urlQR ? 380 : 0, qrX = W - M - QR;
    const anchoDatos = (urlQR ? qrX - 44 : W - M) - M;
    ctx.font = '400 30px Inter, sans-serif';
    const leyenda = urlQR ? lineasMax(ctx, destinoTexto[destino] || destinoTexto.tarjeta, QR + 20, 2) : [];
    const altoQR = urlQR ? QR + 28 + 22 + leyenda.length * 38 : 0;
    const items = [];
    let altoDatos = 0;
    ctx.font = '600 32px Inter, sans-serif';
    for (const [et, val] of lineasImagen(t)) {
      const ls = lineasMax(ctx, val, anchoDatos, et === 'Dirección' || et === 'Horario' ? 2 : 1);
      const h = 32 + ls.length * 40 + 22;
      if (arriba + Math.max(altoDatos + h, altoQR) > FONDO - 30) break;
      items.push({ et, ls }); altoDatos += h;
    }
    const zona = Math.max(altoDatos, altoQR);
    let zy = arriba + Math.max(0, (FONDO - 30 - arriba - zona) / 2);
    if (urlQR) {
      ctx.fillStyle = col.fondo; ctx.fillRect(qrX - 14, zy - 14 + 14, QR + 28, QR + 28);
      dibujarQR(ctx, urlQR, qrX, zy + 14, QR);
      ctx.font = '400 30px Inter, sans-serif'; ctx.fillStyle = '#0B1F3A'; ctx.textAlign = 'center';
      let cy = zy + 14 + QR + 14 + 46;
      leyenda.forEach(s => { ctx.fillText(s, qrX + QR / 2, cy); cy += 38; });
      ctx.textAlign = 'left';
    }
    let dy = zy;
    items.forEach(it => {
      ctx.font = '600 26px Inter, sans-serif'; ctx.fillStyle = '#3D5070'; ctx.fillText(it.et, M, dy + 26);
      ctx.font = '600 32px Inter, sans-serif'; ctx.fillStyle = '#0B1F3A';
      it.ls.forEach((s, i) => ctx.fillText(s, M, dy + 66 + i * 40));
      dy += 32 + it.ls.length * 40 + 22;
    });
    await P.pieDeImagen(ctx, 0, FONDO, W, PIE);
    return c;
  }

  // ---------- Cartel A4 ----------
  function cartelHTML(t, destino) {
    const url = urlDestino(t, destino);
    const extra = [];
    if (t.wa) extra.push('WhatsApp +' + soloDigitos(t.wa));
    if (t.ig) extra.push('Instagram @' + normIg(t.ig));
    if (t.alias) extra.push('Alias ' + t.alias);
    return `<div class="cartel-in">
      ${t.logo ? `<img class="cartel-logo" src="${esc(t.logo)}" alt="">` : ''}
      <p class="cartel-nombre">${esc(t.nombre)}</p>
      <h2 class="cartel-titulo">${esc(destinoTexto[destino] || destinoTexto.tarjeta)}</h2>
      <div class="cartel-qr">${qrSVG(url, 'Código QR')}</div>
      ${extra.length ? `<p class="cartel-extra">${extra.map(esc).join(' · ')}</p>` : ''}
      <p class="cartel-pie"><img src="icons/glifo-claro.svg" alt="" width="20" height="20">Hecho con tarjeta de pirpinto</p></div>`;
  }

  // ======================================================
  // Modo visitante: la app se abrió con #t=...
  // ======================================================
  const hashT = location.hash.match(/^#t=(.+)$/);
  if (hashT) {
    P.iniciar({ id: 'tarjeta', nombre: 'Tarjeta', version: '1.0.0', bajada: 'tarjeta digital con QR', descripcion: 'Tarjeta digital armada con Tarjeta de pirpinto.' });
    const t = decodificar(hashT[1]);
    const sec = $('#visitante');
    ['datos', 'tarjeta', 'imagenes'].forEach(id => { $('#' + id).hidden = true; });
    sec.hidden = false;
    if (!t) {
      sec.innerHTML = `<div class="panel"><h2>No pudimos abrir esta tarjeta</h2><p>El link está incompleto o se cortó al copiarlo. Pedile a quien te lo mandó que lo vuelva a enviar.</p>
        <div class="acciones"><a class="btn" href="./">Hacé la tuya gratis</a></div></div>`;
    } else {
      document.title = t.nombre + ' · tarjeta digital';
      sec.innerHTML = tarjetaHTML(t, { visitante: true }) + `
        <div class="acciones visita-acc">
          <button class="btn sec" type="button" id="b-agendar">${IC.contacto}Agendar contacto</button>
          <button class="btn sec" type="button" id="b-compartir-visita">${ICONOS.compartir}Compartir</button>
        </div>
        <p class="hace-la-tuya"><a class="btn chico sec" href="./">Hacé la tuya gratis</a></p>`;
      sec.addEventListener('click', e => { if (e.target.closest('[data-copiar-alias]')) P.copiar(t.alias); });
      $('#b-agendar').addEventListener('click', () => P.descargar(nombreArchivo(t.nombre) + '.vcf', textoVCard(t), 'text/vcard;charset=utf-8'));
      $('#b-compartir-visita').addEventListener('click', () => P.compartirTexto(t.nombre + ': ' + location.href, t.nombre));
    }
    window.addEventListener('hashchange', () => location.reload());
    window.Tarjeta = { modo: 'visitante', codificar, decodificar, linkTarjeta, enlaces, urlDestino, qrMatriz, qrSVG, textoVCard, normIg, normWeb, avisoWa, tarjetaHTML };
    return;
  }

  // ======================================================
  // Modo edición
  // ======================================================
  P.iniciar({
    id: 'tarjeta', nombre: 'Tarjeta', version: '1.0.0',
    bajada: 'tu tarjeta digital con QR',
    descripcion: 'Armá la tarjeta digital de tu negocio: un link y un QR con tu WhatsApp, Instagram, dirección y alias, más una imagen para estados y un cartel para imprimir.',
    pestanas: [{ id: 'datos', nombre: 'Mis datos' }, { id: 'tarjeta', nombre: 'Mi tarjeta' }, { id: 'imagenes', nombre: 'Imágenes' }],
  });
  // Si pegan un link de tarjeta en esta misma pestaña, mostrarla.
  window.addEventListener('hashchange', () => { if (/^#t=/.test(location.hash)) location.reload(); });

  const datos = Object.assign({ color: COLORES[0].id }, leer('datos', {}));
  let destinoQR = leer('qr', 'tarjeta');
  const guardarDatos = () => guardar('datos', datos);

  // Formulario
  function campoHTML(f) {
    const id = 'c-' + f.c, ay = f.ayuda ? ` aria-describedby="a-${f.c}"` : '';
    const attrs = `id="${id}" data-c="${f.c}" maxlength="${f.max}" placeholder="${esc(f.ph)}" autocomplete="off"${ay}`;
    const tipo = f.tipo === 'tel' ? 'type="tel" inputmode="tel"' : f.tipo === 'email' ? 'type="email" inputmode="email"' : f.tipo === 'url' ? 'type="url" inputmode="url"' : 'type="text"';
    let input = f.area ? `<textarea ${attrs} rows="2"></textarea>` : `<input ${tipo} ${attrs}>`;
    if (f.pre) input = `<div class="con-prefijo"><i>${esc(f.pre)}</i>${input}</div>`;
    return `<div class="campo"><label for="${id}">${esc(f.et)}</label>${input}
      ${f.ayuda ? `<small id="a-${f.c}">${esc(f.ayuda)}</small>` : ''}
      ${f.c === 'wa' ? '<small class="aviso-campo" id="aviso-wa" role="status"></small>' : ''}</div>`;
  }
  ['negocio', 'contacto', 'donde', 'cobro'].forEach(g => { $('#f-' + g).innerHTML = CAMPOS.filter(f => f.g === g).map(campoHTML).join(''); });
  CAMPOS.forEach(f => { const el = $('#c-' + f.c); el.value = datos[f.c] || ''; });
  function pintarAvisoWa() { const a = avisoWa(datos.wa); const el = $('#aviso-wa'); el.textContent = a; el.hidden = !a; }
  $('main').addEventListener('input', e => {
    const c = e.target.dataset && e.target.dataset.c; if (!c) return;
    datos[c] = e.target.value; guardarDatos();
    if (c === 'wa') pintarAvisoWa();
  });
  $('#datos').addEventListener('change', e => {
    // Al salir del campo, dejar Instagram sin @ ni link.
    if (e.target.dataset.c === 'ig') { const v = normIg(e.target.value); if (v !== e.target.value) { e.target.value = v; datos.ig = v; guardarDatos(); } }
  });

  // Colores
  $('#colores').innerHTML = COLORES.map(c => `<label class="color" title="${esc(c.nombre)}">
    <input type="radio" name="color" value="${c.id}" ${datos.color === c.id ? 'checked' : ''}>
    <span style="background:${c.fondo}" aria-hidden="true"></span><b class="sr">${esc(c.nombre)}</b></label>`).join('');
  $('#colores').addEventListener('change', e => { if (e.target.name === 'color') { datos.color = e.target.value; guardarDatos(); } });

  // Logo
  function pintarLogo() {
    $('#logo-vista').innerHTML = datos.logo ? `<img src="${esc(datos.logo)}" alt="">` : '<span>Sin logo</span>';
    $('#b-sin-logo').hidden = !datos.logo;
    $('#b-logo').textContent = datos.logo ? 'Cambiar logo' : 'Subir logo';
  }
  $('#b-logo').addEventListener('click', async () => {
    const f = await P.leerArchivo('image/*'); if (!f) return;
    try { datos.logo = await P.achicarImagen(f, 300); guardarDatos(); pintarLogo(); P.aviso('Logo cargado'); }
    catch (e) { P.aviso('No pude leer esa imagen. Probá con otra (JPG o PNG).'); }
  });
  $('#b-sin-logo').addEventListener('click', async () => {
    if (!await P.confirmar('Se quita el logo de tu tarjeta.', { titulo: 'Quitar logo', ok: 'Quitar', peligro: true })) return;
    delete datos.logo; guardarDatos(); pintarLogo();
  });

  // Selector de destino del QR (aparece en dos pestañas)
  function destinoHTML(n) {
    return `<fieldset class="campo destino"><legend>El QR lleva</legend><div class="destino-in">${DESTINOS.map(d => {
      const falta = d.id === 'wa' ? !soloDigitos(datos.wa) : d.id === 'ig' ? !normIg(datos.ig) : false;
      return `<label class="${falta ? 'falta' : ''}"><input type="radio" name="destino-${n}" value="${d.id}" ${destinoQR === d.id ? 'checked' : ''} ${falta ? 'disabled' : ''}><span>${esc(d.nombre)}</span></label>`;
    }).join('')}</div></fieldset>`;
  }
  function destinoValido() {
    if (destinoQR === 'wa' && !soloDigitos(datos.wa)) return 'tarjeta';
    if (destinoQR === 'ig' && !normIg(datos.ig)) return 'tarjeta';
    return destinoQR;
  }
  $('main').addEventListener('change', e => {
    if (!/^destino-/.test(e.target.name || '')) return;
    destinoQR = e.target.value; guardar('qr', destinoQR);
    pintarTarjeta(); if (!$('#imagenes').hidden) pintarImagenes();
  });

  const faltaNombre = '<div class="panel"><p class="vacio">Completá el nombre del negocio en <strong>Mis datos</strong> para ver tu tarjeta.</p><div class="acciones"><button class="btn" type="button" data-ir="datos">Completar mis datos</button></div></div>';

  function pintarTarjeta() {
    const hay = !!String(datos.nombre || '').trim();
    $('#panel-qr').hidden = $('#panel-link').hidden = !hay;
    if (!hay) { $('#vista-tarjeta').innerHTML = faltaNombre; return; }
    const pocos = !enlaces(datos).length ? '<p class="nota">Agregá tu WhatsApp, Instagram o teléfono en Mis datos para que te puedan contactar desde la tarjeta.</p>' : '';
    $('#vista-tarjeta').innerHTML = pocos + tarjetaHTML(datos);
    $('#qr-destino-1').innerHTML = destinoHTML(1);
    const d = destinoValido();
    const nombreD = { tarjeta: 'a tu tarjeta', wa: 'a tu WhatsApp', ig: 'a tu Instagram' }[d];
    $('#qr-1').innerHTML = qrSVG(urlDestino(datos, d), 'Código QR que lleva ' + nombreD) + `<p class="ayuda">Este QR lleva ${esc(nombreD)}. Probalo con la cámara de otro celular.</p>`;
  }

  let ultimaImagen = null, generando = 0;
  async function pintarImagenes() {
    const hay = !!String(datos.nombre || '').trim();
    $('#b-img').disabled = $('#b-imprimir').disabled = !hay;
    $('#qr-destino-2').innerHTML = hay ? destinoHTML(2) : '';
    if (!hay) { $('#img-vista').innerHTML = '<p class="vacio">Completá el nombre del negocio en Mis datos para armar la imagen.</p>'; return; }
    const n = ++generando;
    $('#img-vista').innerHTML = '<p class="vacio">Preparando la imagen…</p>';
    let c = null;
    try { c = await dibujarImagen(datos, destinoValido()); } catch (e) { c = null; }
    if (n !== generando) return;
    if (!c) { ultimaImagen = null; $('#img-vista').innerHTML = '<p class="vacio">Este navegador no puede armar imágenes. Probá con Chrome o Safari actualizados.</p>'; $('#b-img').disabled = true; return; }
    ultimaImagen = c;
    const apretado = destinoValido() === 'tarjeta' && modulosQR(urlDestino(datos, 'tarjeta')) > 57;
    $('#img-vista').innerHTML = (apretado ? '<p class="nota">Tu tarjeta tiene muchos datos y el QR queda chico en la imagen. Para estados conviene que el QR lleve a tu WhatsApp o a tu Instagram: es más simple y se escanea mejor.</p>' : '') + `<img src="${c.toDataURL('image/png')}" alt="Vista previa de la imagen de ${esc(datos.nombre)}" width="1080" height="1350">`;
  }

  // Botones
  $('#b-link-wa').innerHTML = ICONOS.whatsapp + 'Compartir por WhatsApp';
  $('#b-link-wa').addEventListener('click', () => P.abrirWhatsapp(`${datos.nombre}: mirá nuestra tarjeta digital con todos los datos de contacto.\n${linkTarjeta(datos)}`));
  $('#b-link-copiar').innerHTML = ICONOS.copiar + 'Copiar link de mi tarjeta';
  $('#b-link-copiar').addEventListener('click', () => P.copiar(linkTarjeta(datos)));
  $('#b-img').innerHTML = ICONOS.compartir + 'Compartir imagen';
  $('#b-img').addEventListener('click', async () => {
    if (!ultimaImagen) return;
    const blob = await P.canvasABlob(ultimaImagen);
    if (blob) P.compartirArchivo(blob, nombreArchivo(datos.nombre) + '-tarjeta.png', datos.nombre);
  });
  $('#b-imprimir').innerHTML = ICONOS.imprimir + 'Imprimir cartel';
  $('#b-imprimir').addEventListener('click', () => {
    $('#cartel').innerHTML = cartelHTML(datos, destinoValido());
    window.print();
  });
  $('main').addEventListener('click', e => {
    const ir = e.target.closest('[data-ir]'); if (ir) { P.irA(ir.dataset.ir); return; }
    if (e.target.closest('[data-copiar-alias]')) P.copiar(datos.alias);
  });
  window.addEventListener('beforeprint', () => { if (datos.nombre) $('#cartel').innerHTML = cartelHTML(datos, destinoValido()); });

  document.addEventListener('p:pestana', e => {
    if (e.detail === 'tarjeta') pintarTarjeta();
    if (e.detail === 'imagenes') pintarImagenes();
  });

  pintarLogo(); pintarAvisoWa();
  if (!$('#tarjeta').hidden) pintarTarjeta();
  if (!$('#imagenes').hidden) pintarImagenes();

  // Para pruebas
  window.Tarjeta = { modo: 'edicion', datos, modulosQR, codificar, decodificar, linkTarjeta, enlaces, urlDestino, qrMatriz, qrSVG, textoVCard, normIg, normWeb, avisoWa, tarjetaHTML, cartelHTML, lineasImagen, pintarTarjeta, pintarImagenes };
})();
