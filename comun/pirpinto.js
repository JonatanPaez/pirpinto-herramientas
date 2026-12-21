/* pirpinto_ · utilidades comunes de las herramientas gratis.
   Sin servidor: los datos quedan en el navegador (localStorage).
   Uso: P.iniciar({id:'comisiones', nombre:'Comisiones', bajada:'...', pestanas:[...]}) */
(function () {
  'use strict';

  // Direcciones públicas: se ajustan al publicar.
  const CONFIG = {
    herramientas: '../',                                   // índice con todas las herramientas
    instagram: 'https://www.instagram.com/pirpinto_ig/',
  };

  const ICONOS = {
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    bajar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11m0 0-4-4m4 4 4-4M5 19h14"/></svg>',
    subir: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4m0 0L8 8m4-4 4 4M5 19h14"/></svg>',
    instalar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="2"/><path d="M12 7v7m0 0-3-3m3 3 3-3"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>',
    apps: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><rect x="14" y="14" width="6" height="6" rx="1.5"/></svg>',
    borrar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    editar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z"/></svg>',
    mas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    compartir: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4"/></svg>',
    copiar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h10"/></svg>',
    whatsapp: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2s.2-1.1.2-1.2c-.1-.1-.3-.2-.5-.3Z"/></svg>',
    imprimir: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M7 9V3h10v6M7 17H4v-7h16v7h-3"/><rect x="7" y="14" width="10" height="7"/></svg>',
    imagen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/></svg>',
  };

  const app = { id: 'app', nombre: 'App', version: '1.0.0' };
  let pref = 'pirpinto:app:';
  let eventoInstalar = null;

  // ---------- Guardado local ----------
  function leer(clave, porDefecto) {
    try {
      const v = localStorage.getItem(pref + clave);
      return v == null ? porDefecto : JSON.parse(v);
    } catch (e) { return porDefecto; }
  }
  function guardar(clave, valor) {
    try { localStorage.setItem(pref + clave, JSON.stringify(valor)); return true; }
    catch (e) { aviso('No pude guardar. Revisá el espacio del navegador.'); return false; }
  }
  function borrar(clave) { try { localStorage.removeItem(pref + clave); } catch (e) {} }
  function claves() {
    const out = [];
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(pref)) out.push(k.slice(pref.length)); } } catch (e) {}
    return out;
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  // ---------- Números, plata y fechas (formato argentino) ----------
  const fmt0 = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 });
  const fmt2 = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  /** "$ 12.345,67". dec: 'auto' (sin decimales si es entero), 0 o 2 */
  function plata(n, dec) {
    n = Number(n) || 0;
    const neg = n < 0; n = Math.abs(n);
    let s;
    if (dec === 0) s = fmt0.format(Math.round(n));
    else if (dec === 2) s = fmt2.format(n);
    else s = Math.abs(n - Math.round(n)) < 0.005 ? fmt0.format(Math.round(n)) : fmt2.format(n);
    return (neg ? '−$ ' : '$ ') + s;
  }
  function numero(n, dec) {
    n = Number(n) || 0;
    return new Intl.NumberFormat('es-AR', { maximumFractionDigits: dec == null ? 2 : dec, minimumFractionDigits: 0 }).format(n);
  }
  function porcentaje(n, dec) { return numero(n, dec == null ? 2 : dec) + '%'; }
  /** Lee "1.234,56", "1234.56", "1,5", "$ 2.000" y devuelve número (NaN si vacío). */
  function num(txt) {
    if (typeof txt === 'number') return txt;
    let s = String(txt == null ? '' : txt).trim().replace(/[\s$%]/g, '');
    if (!s) return NaN;
    const coma = s.lastIndexOf(','), punto = s.lastIndexOf('.');
    if (coma > -1 && punto > -1) {
      if (coma > punto) s = s.replace(/\./g, '').replace(',', '.');
      else s = s.replace(/,/g, '');
    } else if (coma > -1) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else if (punto > -1) {
      const partes = s.split('.');
      // "1.234" o "1.234.567" son miles; "1.5" es decimal
      if (partes.length > 2 || (partes.length === 2 && partes[1].length === 3 && partes[0] !== '0')) s = s.replace(/\./g, '');
    }
    const v = parseFloat(s);
    return isFinite(v) ? v : NaN;
  }
  function n0(txt) { const v = num(txt); return isNaN(v) ? 0 : v; }
  function redondear(n, paso) { paso = Number(paso) || 0; if (!paso) return Math.round(n * 100) / 100; return Math.ceil(n / paso - 1e-9) * paso; }
  function hoyISO(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function fechaDeISO(iso) { if (!iso) return null; const [a, m, d] = iso.split('-').map(Number); return new Date(a, m - 1, d); }
  function fecha(iso, larga) {
    const d = typeof iso === 'string' ? fechaDeISO(iso) : iso; if (!d) return '';
    return larga ? d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
                 : d.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }
  function diasEntre(isoA, isoB) { return Math.round((fechaDeISO(isoB) - fechaDeISO(isoA)) / 86400000); }
  function sumarDias(iso, n) { const d = fechaDeISO(iso); d.setDate(d.getDate() + n); return hoyISO(d); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  const $ = (sel, el) => (el || document).querySelector(sel);
  const $$ = (sel, el) => Array.from((el || document).querySelectorAll(sel));

  // ---------- Avisos y diálogos ----------
  let toastT;
  function aviso(msg) {
    let t = $('#p-toast');
    if (!t) { t = document.createElement('div'); t.id = 'p-toast'; t.className = 'toast'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('ver');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('ver'), 2600);
  }
  function abrirDialogo(html, alCerrar) {
    const d = document.createElement('dialog');
    d.innerHTML = html;
    document.body.appendChild(d);
    d.addEventListener('close', () => { if (alCerrar) alCerrar(d.returnValue); d.remove(); });
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-no]')) d.close('no'); });
    if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', '');
    return d;
  }
  /** Pregunta sí/no con un diálogo propio. Devuelve Promise<boolean>. */
  function confirmar(msg, op) {
    op = op || {};
    return new Promise(res => {
      const d = abrirDialogo(`<form method="dialog" class="dlg-cuerpo"><h2>${esc(op.titulo || '¿Seguro?')}</h2><p>${esc(msg)}</p>
        <div class="acciones"><button class="btn sec" type="button" data-no>${esc(op.cancelar || 'Cancelar')}</button>
        <button class="btn ${op.peligro ? 'peligro' : ''}" value="si">${esc(op.ok || 'Aceptar')}</button></div></form>`,
        v => res(v === 'si'));
      const b = d.querySelector('button[value=si]'); if (b) b.focus();
    });
  }
  /** Pide un texto. Devuelve Promise<string|null>. */
  function pedir(titulo, op) {
    op = op || {};
    return new Promise(res => {
      const d = abrirDialogo(`<form method="dialog" class="dlg-cuerpo"><h2>${esc(titulo)}</h2>
        <label class="campo"><span>${esc(op.etiqueta || '')}</span><input id="p-pedir" inputmode="${op.inputmode || 'text'}" value="${esc(op.valor || '')}" autocomplete="off"></label>
        <div class="acciones"><button class="btn sec" type="button" data-no>Cancelar</button><button class="btn" value="si">${esc(op.ok || 'Aceptar')}</button></div></form>`,
        v => res(v === 'si' ? d.querySelector('#p-pedir').value : null));
      const i = d.querySelector('#p-pedir'); i.focus(); i.select();
    });
  }

  // ---------- Archivos, compartir y WhatsApp ----------
  function descargar(nombre, contenido, tipo) {
    const blob = contenido instanceof Blob ? contenido : new Blob([contenido], { type: tipo || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = nombre; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1500);
  }
  async function copiar(texto) {
    try { await navigator.clipboard.writeText(texto); aviso('Copiado'); return true; }
    catch (e) {
      const ta = document.createElement('textarea'); ta.value = texto; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (e2) {}
      ta.remove(); aviso(ok ? 'Copiado' : 'No pude copiar. Seleccioná el texto a mano.'); return ok;
    }
  }
  /** Comparte un archivo (imagen o PDF) con el menú del celular; si no se puede, lo descarga. */
  async function compartirArchivo(blob, nombre, texto) {
    const file = new File([blob], nombre, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], text: texto || '' }); return 'compartido'; }
      catch (e) { if (e && e.name === 'AbortError') return 'cancelado'; }
    }
    descargar(nombre, blob); aviso('Listo, quedó en tus descargas'); return 'descargado';
  }
  async function compartirTexto(texto, titulo) {
    if (navigator.share) {
      try { await navigator.share({ text: texto, title: titulo || '' }); return 'compartido'; }
      catch (e) { if (e && e.name === 'AbortError') return 'cancelado'; }
    }
    await copiar(texto); return 'copiado';
  }
  /** Link de WhatsApp con el texto ya escrito. tel opcional (solo números, con código de país). */
  function whatsapp(texto, tel) {
    const t = String(tel || '').replace(/\D/g, '');
    return 'https://wa.me/' + t + '?text=' + encodeURIComponent(texto);
  }
  function abrirWhatsapp(texto, tel) {
    const a = document.createElement('a'); a.href = whatsapp(texto, tel); a.target = '_blank'; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
  }
  function aCSV(filas) {
    return '\ufeff' + filas.map(f => f.map(c => {
      const s = String(c == null ? '' : c);
      return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }).join(';')).join('\r\n');
  }
  function leerArchivo(accept) {
    return new Promise(res => {
      const i = document.createElement('input'); i.type = 'file'; i.accept = accept || '';
      i.addEventListener('change', () => res(i.files && i.files[0] ? i.files[0] : null));
      i.click();
    });
  }
  function archivoATexto(f) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsText(f); }); }
  function archivoADataURL(f) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); }); }
  /** Achica una imagen (logo) a lado máximo y devuelve dataURL PNG. */
  async function achicarImagen(f, lado) {
    const url = await archivoADataURL(f);
    const img = await cargarImagen(url);
    const k = Math.min(1, (lado || 400) / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  }

  // ---------- Copia de seguridad ----------
  function exportarCopia() {
    const datos = {};
    claves().forEach(k => { datos[k] = leer(k, null); });
    const copia = { pirpinto: app.id, version: app.version, fecha: new Date().toISOString(), datos };
    descargar(`copia-${app.id}-${hoyISO()}.json`, JSON.stringify(copia, null, 1), 'application/json');
    guardar('_ultimaCopia', hoyISO());
    aviso('Copia descargada');
  }
  async function importarCopia() {
    const f = await leerArchivo('application/json,.json');
    if (!f) return;
    let copia;
    try { copia = JSON.parse(await archivoATexto(f)); } catch (e) { aviso('Ese archivo no es una copia válida'); return; }
    if (!copia || copia.pirpinto !== app.id || typeof copia.datos !== 'object') { aviso('Esa copia no es de ' + app.nombre); return; }
    const ok = await confirmar('Se van a reemplazar los datos de este celular por los de la copia del ' + fecha(String(copia.fecha).slice(0, 10)) + '.', { titulo: 'Importar copia', ok: 'Reemplazar', peligro: true });
    if (!ok) return;
    claves().forEach(borrar);
    Object.keys(copia.datos).forEach(k => guardar(k, copia.datos[k]));
    aviso('Copia importada');
    setTimeout(() => location.reload(), 600);
  }

  // ---------- Imágenes (canvas) ----------
  function cargarImagen(src) {
    return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  }
  async function fuentesListas() {
    if (!document.fonts || !document.fonts.load) return;
    try { await Promise.all(['400 20px Inter', '600 20px Inter', '700 20px Inter', '700 20px "JetBrains Mono"'].map(f => document.fonts.load(f))); } catch (e) {}
  }
  /** Ajusta texto a un ancho: devuelve líneas. */
  function partirTexto(ctx, texto, ancho) {
    const palabras = String(texto || '').split(/\s+/); const lineas = []; let l = '';
    palabras.forEach(p => { const prueba = l ? l + ' ' + p : p; if (ctx.measureText(prueba).width > ancho && l) { lineas.push(l); l = p; } else l = prueba; });
    if (l) lineas.push(l); return lineas;
  }
  /** Dibuja la franja de marca al pie de una imagen: logo de la app + "Hecho con X de pirpinto_". */
  async function pieDeImagen(ctx, x, y, ancho, alto, op) {
    op = op || {};
    ctx.save();
    ctx.fillStyle = '#0B1F3A'; ctx.fillRect(x, y, ancho, alto);
    const pad = alto * 0.28, lado = alto - pad * 2;
    try { const g = await Promise.race([cargarImagen('icons/glifo.svg'), new Promise((_, rej) => setTimeout(rej, 3000))]); const k = lado / Math.max(g.width || 1, g.height || 1); ctx.drawImage(g, x + pad, y + pad + (lado - g.height * k) / 2, g.width * k, g.height * k); }
    catch (e) {}
    ctx.fillStyle = '#FFFFFF'; ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.round(alto * 0.3)}px "JetBrains Mono", monospace`;
    const tx = x + pad * 2 + lado;
    ctx.fillText(app.id, tx, y + alto / 2);
    const w = ctx.measureText(app.id).width;
    ctx.fillStyle = '#F6B40E'; ctx.fillRect(tx + w + alto * 0.04, y + alto / 2 + alto * 0.08, alto * 0.16, alto * 0.05);
    ctx.fillStyle = '#A9CCEE'; ctx.font = `400 ${Math.round(alto * 0.24)}px Inter, sans-serif`; ctx.textAlign = 'right';
    ctx.fillText(op.derecha || 'gratis en pirpinto', x + ancho - pad, y + alto / 2);
    ctx.restore();
  }
  function canvasABlob(c, tipo) { return new Promise(res => c.toBlob(res, tipo || 'image/png', 0.92)); }

  // ---------- Armado de la interfaz ----------
  function armarBarra(op) {
    const h = document.createElement('header'); h.className = 'barra';
    h.innerHTML = `<div class="barra-in">
      <img class="glifo" src="icons/glifo.svg" alt="" width="30" height="30">
      <div class="titulo"><h1 class="nombre">${esc(app.id)}<b>_</b><span class="de">${esc(op.bajada || 'de pirpinto')}</span></h1></div>
      <button class="menu-btn" id="p-menu" aria-haspopup="dialog">${ICONOS.menu}<span>Menú</span></button></div>`;
    document.body.prepend(h);
    if (op.pestanas && op.pestanas.length) {
      const nav = document.createElement('nav'); nav.className = 'pestanas'; nav.setAttribute('aria-label', 'Secciones');
      nav.innerHTML = '<div class="pestanas-in" role="tablist">' + op.pestanas.map(p =>
        `<button role="tab" id="tab-${esc(p.id)}" aria-controls="${esc(p.id)}" aria-selected="false">${esc(p.nombre)}</button>`).join('') + '</div>';
      h.after(nav);
      nav.addEventListener('click', e => { const b = e.target.closest('button[role=tab]'); if (b) irA(b.id.slice(4)); });
      window.addEventListener('hashchange', () => irA(location.hash.slice(1), true));
      irA(location.hash.slice(1) || op.pestanas[0].id, true);
    }
    $('#p-menu').addEventListener('click', abrirMenu);
  }
  let pestanasOp = [];
  function irA(id, sinHash) {
    const lista = pestanasOp.map(p => p.id);
    if (!lista.includes(id)) id = lista[0];
    lista.forEach(p => { const s = document.getElementById(p); if (s) s.hidden = p !== id; const b = document.getElementById('tab-' + p); if (b) b.setAttribute('aria-selected', String(p === id)); });
    if (!sinHash && location.hash.slice(1) !== id) history.replaceState(null, '', '#' + id);
    window.scrollTo(0, 0);
    document.dispatchEvent(new CustomEvent('p:pestana', { detail: id }));
  }
  function armarPie() {
    const f = document.createElement('footer'); f.className = 'pie';
    f.innerHTML = `<div class="pie-in"><a href="${esc(CONFIG.herramientas)}" aria-label="pirpinto, más herramientas gratis"><img src="comun/pirpinto-logo-blanco.svg" alt="pirpinto" width="130" height="26"></a>
      <p>Gratis y sin registro. <a href="${esc(CONFIG.herramientas)}">Más herramientas</a> · <a href="${esc(CONFIG.instagram)}" target="_blank" rel="noopener">@pirpinto_ig</a></p></div>`;
    document.body.appendChild(f);
  }
  function abrirMenu() {
    const ultima = leer('_ultimaCopia', null);
    const d = abrirDialogo(`<div class="dlg-cuerpo" style="padding:8px"><ul class="menu-lista">
      <li><button data-a="exp">${ICONOS.bajar}Exportar copia de mis datos</button></li>
      <li><button data-a="imp">${ICONOS.subir}Importar una copia</button></li>
      ${eventoInstalar ? `<li><button data-a="inst">${ICONOS.instalar}Instalar en el celular</button></li>` : ''}
      <li><a href="${esc(CONFIG.herramientas)}">${ICONOS.apps}Más herramientas gratis</a></li>
      <li><button data-a="acerca">${ICONOS.info}Acerca de ${esc(app.nombre)}</button></li></ul>
      <p class="ayuda" style="padding:0 14px 8px;margin:0">${ultima ? 'Última copia: ' + fecha(ultima) : 'Todavía no hiciste una copia de tus datos.'}</p></div>`);
    d.addEventListener('click', e => {
      const b = e.target.closest('button[data-a]'); if (!b) return;
      d.close();
      ({ exp: exportarCopia, imp: importarCopia, inst: instalar, acerca: acercaDe })[b.dataset.a]();
    });
  }
  function acercaDe() {
    abrirDialogo(`<form method="dialog" class="dlg-cuerpo">
      <picture><source srcset="comun/pirpinto-logo-blanco.svg" media="(prefers-color-scheme: dark)"><img src="comun/pirpinto-logo-noche.svg" alt="pirpinto" width="160" height="32" style="margin-bottom:14px;height:32px;width:auto"></picture>
      <h2>${esc(app.nombre)}</h2><p>${esc(app.descripcion || '')}</p>
      <p class="ayuda">Tus datos se guardan solo en este dispositivo. No hay cuentas ni servidores, y nadie más los ve. Si borrás los datos del navegador se pierden, así que exportá una copia de vez en cuando.</p>
      <p class="ayuda">Versión ${esc(app.version)} · Hecho por pirpinto en Argentina.</p>
      <div class="acciones"><button class="btn" value="ok">Listo</button></div></form>`);
  }
  async function instalar() {
    if (!eventoInstalar) return;
    eventoInstalar.prompt();
    try { await eventoInstalar.userChoice; } catch (e) {}
    eventoInstalar = null;
  }

  function iniciar(op) {
    Object.assign(app, op);
    pref = 'pirpinto:' + app.id + ':';
    pestanasOp = op.pestanas || [];
    armarBarra(op);
    armarPie();
    window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); eventoInstalar = e; });
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
      window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
    }
  }

  window.P = {
    CONFIG, ICONOS, app, iniciar, irA,
    leer, guardar, borrar, claves, uid,
    plata, numero, porcentaje, num, n0, redondear, hoyISO, fechaDeISO, fecha, diasEntre, sumarDias,
    esc, $, $$, aviso, abrirDialogo, confirmar, pedir,
    descargar, copiar, compartirArchivo, compartirTexto, whatsapp, abrirWhatsapp, aCSV, leerArchivo, archivoATexto, archivoADataURL, achicarImagen,
    exportarCopia, importarCopia,
    cargarImagen, fuentesListas, partirTexto, pieDeImagen, canvasABlob,
  };
})();
