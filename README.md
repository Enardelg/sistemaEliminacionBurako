# Code Coffee · Burako Tournament Manager v0.6.3

Aplicación React, TypeScript y Vite para administrar y proyectar torneos de Burako. Conserva el modo de eliminación directa y el modo por zonas.

## Instalación y publicación
Node.js 22.18+ o 24 LTS. Desde la raíz del proyecto:

```bash
npm ci
npm test
npm run build
npm run dev
```

La base de Vite es `/sistemaEliminacionBurako/`. La compilación genera `dist`. Para publicar con GitHub Actions, seleccionar GitHub Actions en Settings → Pages. Consultar ACTUALIZACION.md.

## Modalidad por zonas (20 parejas)
- Cinco zonas de cuatro parejas, con sorteo inicial.
- Tres partidos de cuatro manos, todos contra todos dentro de cada zona. Se ingresan solamente los totales de cada pareja, incluyendo negativos y empates.
- Las dos mejores por acumulado de los tres primeros partidos juegan la final. La campeona es quien obtiene el mayor puntaje en el cuarto partido, sin considerar el acumulado previo. Una final empatada se resuelve directamente por mano adicional, repetible; los puntos del desempate no se suman.
- En clasificación y podio general, ante empate de acumulado se compara el mejor puntaje individual de los partidos jugados. Si persiste, se registra una mano adicional; sus puntos no se incorporan al acumulado. Se repite si continúa el empate.
- Entre las cinco ganadoras de las finales se determina el podio general por acumulado de los cuatro partidos; si hay empate se aplica mejor partido individual y luego mano adicional.
- 35 partidos en total, más las manos adicionales que sean necesarias.

## Interfaz v0.6.1
- Paneles separados de Mesas, Clasificación, Premiación e Historial.
- En cada mesa: puntaje del partido, acumulado previo, total proyectado y mejor partido. Al confirmar, el total proyectado pasa a ser acumulado al cierre.
- La tarjeta indica un empate. Para clasificación explica acumulado y mejor partido; una final empatada requiere mano adicional sin comparar los partidos previos. Antes de confirmar la final muestra la pareja campeona proyectada según los puntos de ese encuentro.
- Puntajes en naranja, alto contraste, fuentes escalables y controles adaptables.
- Celebraciones de campeones por zona y podio general, con opción de repetir y soporte de movimiento reducido.
- Modo TV con pantallas por zona y premiación, navegación manual, rotación automática y pantalla completa si el navegador lo permite.

## Datos y correcciones
Se conserva la clave de almacenamiento `code-coffee-burako-zonas-v060`, de modo que la actualización mantiene los torneos por zonas guardados en el mismo navegador y origen. Al abrir una competición guardada se recalculan sus campeones y podio con la nueva regla. Si ya se había premiado un torneo con el criterio anterior, exportar sus resultados antes de actualizar. Los datos son locales, no se sincronizan entre computadoras. Se puede exportar Excel. Las correcciones recalculan los resultados y requieren confirmación antes de invalidar finales incompatibles.

El modo de eliminación directa conserva sus reglas y almacenamiento preexistentes; las mejoras de interfaz se concentran en la modalidad por zonas.

## Verificación
35 pruebas del motor y compilación TypeScript/Vite superadas. La vista TV requiere comprobación final en el dispositivo físico antes del evento.

## v0.6.2: pantalla completa
El botón de pantalla completa está disponible en la administración y modo TV de ambas modalidades; cambia de texto e icono al entrar o salir, incluso mediante Escape o controles nativos. Depende del soporte de la Fullscreen API del navegador.
