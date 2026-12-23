# Code Coffee · Burako Tournament Manager v0.6.7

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


## v0.6.4 — Modo de emergencia
- Desde el torneo por zonas iniciado, seleccionar **Agregar Zona F** e inscribir cuatro parejas nuevas. Las cinco zonas originales, sus mesas, participantes y resultados clasificatorios se conservan. También se permite iniciar directamente con 24 parejas; las últimas cuatro forman la Zona F.
- Activación disponible antes de confirmar cualquier final de zona. Las finales pendientes normales se sustituyen, nunca se borran resultados de finales confirmadas.
- Se disputan tres partidos clasificatorios por pareja, 36 encuentros en total. Para cada zona clasifica únicamente la pareja de mayor acumulado, con desempate por mejor partido individual y mano adicional repetible.
- Los seis campeones se ordenan por esos mismos criterios (incluida la Zona F); se generan tres finales: 1° vs 2°, 3° vs 4° y 5° vs 6°.
- Cada final aporta el puntaje de ambos representantes al ranking general, incluso si se produce empate en la mesa.
- Desde v0.6.7, el ranking general incluye a los seis representantes y se ordena por el acumulado de las cuatro rondas, sin importar el resultado de su mesa. Los tres primeros reciben el podio. Si hay empate que afecte al podio, mano adicional sin sumar puntos. El acumulado clasificatorio determina representantes y cruces y se suma al cuarto partido para el podio.
- Total: 39 partidos. Dashboard, filtros, TV y Excel incorporan Zona F y las finales interzonales. La modalidad normal permanece en cinco zonas y 35 partidos.
- Se conserva la misma clave de almacenamiento local. Exportar los resultados antes de actualizar y no borrar los datos del navegador.

## v0.6.6 — Ranking de los seis representantes
En v0.6.6, el ranking general y el podio utilizaban exclusivamente los puntajes de la cuarta ronda; esta regla se corrige en v0.6.7. La modalidad normal no cambia. Se conservan partidas y almacenamiento local de versiones anteriores. Los empates que afecten al podio se resuelven mediante mano adicional; pueden existir posiciones compartidas fuera del podio.

## v0.6.7 — Conservación de finales interzonales
Una vez confirmado un resultado de la cuarta ronda, corregir el acumulado clasificatorio no modifica las mesas si siguen los mismos seis representantes. Si hay un resultado invalidado en el historial, se ofrece Recuperar finales jugadas solo cuando existe una combinación completa e inequívoca que respeta las mesas ya confirmadas. Se requiere confirmación del operador; nunca se transfiere un resultado a rivales diferentes. El ranking muestra por separado rondas 1–3, cuarta ronda y total de cuatro rondas; el podio en emergencia se define por el acumulado de las cuatro rondas entre los seis representantes. Los empates se resuelven por mejor partido individual y, si persisten, por mano adicional.

## v0.6.8 — Vista única de la final interzonal
La cuarta ronda de emergencia muestra las tres mesas simultáneamente, sin filtros por zona, ordenadas por número de mesa. Cada representante muestra su puesto clasificatorio general. Los cruces nuevos se generan 1.º vs 2.º, 3.º vs 4.º y 5.º vs 6.º por acumulado de las primeras tres rondas. Las mesas ya disputadas se conservan; no se transfieren resultados a otros rivales. Los filtros de las primeras tres rondas y las finales normales siguen disponibles.
