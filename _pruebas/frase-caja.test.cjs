// Frases de Caja. Uso: node _pruebas/frase-caja.test.cjs
const { interpretar } = require('../caja/frase.js');
const medios = [
  { id: 'ef', nombre: 'Efectivo', efectivo: true, activo: true }, { id: 'tr', nombre: 'Transferencia', activo: true },
  { id: 'qr', nombre: 'QR', activo: true }, { id: 'de', nombre: 'Débito', activo: true }, { id: 'cr', nombre: 'Crédito', activo: true },
];
const casos = [
  ['vendí 5000 en efectivo', 'venta ef 5000'],
  ['vendí 5 lucas en efectivo y 3000 con QR', 'venta ef 5000 | venta qr 3000'],
  ['pagué 4500 de flete', 'gasto 4500 Flete caja'],
  ['saqué diez mil', 'retiro 10000  caja'],
  ['12.500 transferencia', 'venta tr 12500'],
  ['gasté ocho mil quinientos en pan por transferencia', 'gasto 8500 Pan'],
  ['vendí 20000', 'venta ? 20000'],
  ['luz 3000', 'gasto 3000 Luz caja'],
  ['cobré 7000 con débito, 9000 con crédito y 2 lucas en efectivo', 'venta de 7000 | venta cr 9000 | venta ef 2000'],
  ['vendí 4000 en efectivo y gasté 1500 en bolsas', 'venta ef 4000 | gasto 1500 Bolsas caja'],
  ['efectivo 35 mil qr 12 mil', 'venta ef 35000 | venta qr 12000'],
  ['vendí 2 gaseosas a 3000 en efectivo', 'venta ef 3000'],
  ['treinta y cinco mil en efectivo', 'venta ef 35000'],
  ['le pagué al proveedor de pan 15000', 'gasto 15000 Proveedor de pan caja'],
  ['retiré luca y media para el almuerzo', 'retiro 1500 Almuerzo caja'],
  ['5000', ''],
  ['', ''],
];
let mal = 0;
for (const [t, esperado] of casos) {
  const r = interpretar(t, medios);
  const dado = r.movimientos.map(m => m.tipo === 'venta' ? `venta ${m.medioId || '?'} ${m.monto}` : `${m.tipo} ${m.monto} ${m.concepto}${m.efectivo ? ' caja' : ''}`).join(' | ');
  const ok = dado === esperado; if (!ok) mal++;
  console.log(ok ? '  ✓' : '  ✗', JSON.stringify(t), ok ? '' : `→ "${dado}" y no "${esperado}"`);
}
console.log(`${casos.length - mal} de ${casos.length}`);
if (mal) process.exitCode = 1;
