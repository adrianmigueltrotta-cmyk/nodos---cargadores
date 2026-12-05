# Nodos · app para el teléfono

Versión liviana de la plataforma Nodos, pensada para instalar en el celular. Hace dos cosas:

- **Costo de luz:** estima la factura mensual de un comercio o una industria con el cuadro tarifario vigente y la compara entre distribuidoras.
- **Cargadores:** evalúa si una estación puede sumar cargadores rápidos para vehículos eléctricos y qué opciones tiene (más potencia, batería o pagar el exceso), con el costo mensual de cada una.

Es un sitio estático: se publica tal cual con GitHub Pages. Se instala desde el navegador (Android, iPhone, iPad) y funciona sin conexión.

## Archivos

- `index.html`: pantalla y estilos.
- `app.js`: la interfaz.
- `motor.js`: el cálculo. Es el mismo archivo de la plataforma web, sin cambios.
- `data/tarifas.json`: base de tarifas reducida. Se genera con `herramientas/achicar_tarifas.py` a partir del `data/tarifas.json` de la plataforma web; no cambia ningún valor, sólo quita lo que la app no usa.
- `sw.js`: funcionamiento sin conexión. **Al cambiar cualquier archivo hay que cambiar `VERSION`** para que los teléfonos descarguen la versión nueva.
- `manifest.webmanifest`, `icons/`: instalación y marca.
- `fonts/`: tipografía Space Grotesk (licencia SIL Open Font), guardada con la app para que funcione sin conexión.
- `herramientas/marca.py`: genera el logotipo (la N de circuito seguida de "odos", en trazados) y los íconos, amarillo `#ffc81f` y negro `#121212`. El logotipo va pegado dentro de `index.html`.

## Para tener en cuenta

- La estación que trae cargada es un **ejemplo**: sus datos son inventados.
- Las tarifas son una copia con fecha (se ve en la sección Más). No se actualizan solas: hay que volver a generar `data/tarifas.json` y subirlo a las ramas `main` y `gh-pages`.
- Lo que carga cada persona se guarda sólo en su teléfono.
- El mapa, el mercado mayorista, la base con Excel, el diagrama de batería, la rentabilidad, el orden entre estaciones y el informe en PDF están sólo en la plataforma web.
