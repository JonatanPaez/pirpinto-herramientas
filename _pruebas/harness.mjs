// Carga una app de pirpinto en jsdom y devuelve la ventana lista.
import { JSDOM, VirtualConsole } from 'jsdom';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
export const RAIZ = '/home/user/work/pirpinto-apps';
export async function cargar(app, { storage = {}, hash = '' } = {}) {
  const errores = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => { if (!/Not implemented|Could not load link|getContext/.test(String(e.message))) errores.push(String(e.stack || e.message)); });
  vc.on('error', e => errores.push(String(e)));
  const url = 'http://localhost:8765/' + app + '/' + hash;
  const dom = await JSDOM.fromURL(url, {
    runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) {
      w.localStorage.clear();
      for (const [k, v] of Object.entries(storage)) w.localStorage.setItem(k, JSON.stringify(v));
      w.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
      w.HTMLDialogElement.prototype.close = function (v) { this.returnValue = v || ''; this.removeAttribute('open'); this.dispatchEvent(new w.Event('close')); };
      w.HTMLCanvasElement.prototype.getContext = () => null;
      w.scrollTo = () => {};
      w.__abiertos = []; w.open = u => w.__abiertos.push(u);
    },
  });
  await new Promise(r => dom.window.addEventListener('load', r));
  await new Promise(r => setTimeout(r, 50));
  return { w: dom.window, d: dom.window.document, errores };
}
export function escribir(w, el, valor) { el.value = valor; el.dispatchEvent(new w.Event('input', { bubbles: true })); el.dispatchEvent(new w.Event('change', { bubbles: true })); }
let fallas = 0;
export function ok(cond, msg) { if (cond) console.log('  ✓', msg); else { fallas++; console.log('  ✗', msg); } }
export function fin() { if (fallas) { console.log(fallas + ' fallas'); process.exitCode = 1; } else console.log('todo bien'); }
