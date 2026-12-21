# Herramientas gratis de pirpinto

Siete apps web que funcionan sin servidor ni base de datos. Cada carpeta es un sitio estático completo
(se puede subir sola a un subdominio, por ejemplo comisiones.pirpinto.com). Los datos quedan en el
navegador de cada persona; el menú de cada app tiene "Exportar copia" e "Importar copia".

| Carpeta | Qué hace |
|---|---|
| comisiones/ | Cuánto cobrar con cada medio para recibir lo que querés |
| tarjeta/ | Tarjeta digital del negocio con QR, link para compartir e imagen para estados |
| precios/ | Lista de precios en imagen y texto para WhatsApp, con aumento por % |
| vencimientos/ | Qué se vence esta semana y este mes, con historial |
| caja/ | Cierre de caja del día con comisiones, gastos y arqueo |
| presupuestos/ | Presupuestos en PDF para oficios, con catálogo y clientes guardados |
| recetas/ | Costeo de recetas y precio por porción |

- `index.html` de la raíz: página con las siete herramientas (usa `comun/`).
- `_comun/`: estilos, funciones y logos compartidos (fuente). `_herramientas/`: scripts.
- Después de cambiar algo: `python3 -I _herramientas/armar.py "$PWD"` (copia `_comun` a cada app,
  genera manifest y service worker con versión nueva). Íconos: `python3 -I _herramientas/gen_marca.py "$PWD"`.
- Al publicar: ajustar `herramientas` en `_comun/pirpinto.js` (CONFIG) a la dirección del índice y volver a armar.
- Si se publica en GitHub Pages, el archivo `.nojekyll` tiene que ir en la raíz.
- Fuentes: Inter y JetBrains Mono (licencia OFL). QR: qrcode-generator (MIT).

## Derechos

© 2026 Pirpinto. Todos los derechos reservados. El código se puede ver, pero no se puede copiar ni reutilizar sin permiso. La marca, el nombre y los logos de Pirpinto y de cada herramienta no se pueden usar sin autorización.
Las fuentes Inter y JetBrains Mono tienen licencia SIL OFL 1.1 y la librería qrcode-generator, licencia MIT; cada una conserva su propia licencia.
