# Code Coffee · Burako Tournament Manager v0.5.6

Aplicación React, TypeScript y Vite. Conserva el bolillero WebGL, Three.js, Framer Motion, sonido, temporizador y Excel de las versiones anteriores.

## Instalación
Recomendado Node.js 22.18+ o 24 LTS, desde la raíz del proyecto en Git Bash:

```bash
npm ci
npm test
npm run build
npm run dev
```

La base de Vite está configurada para `/torneoBurako/` en GitHub Pages. La compilación genera `dist`. Para un despliegue automatizado, seleccionar GitHub Actions en Settings → Pages. No se modificó el repositorio remoto.

## Reglamento y flujo vigente
- Inscribir 8, 16 o 32 parejas, manualmente o mediante Excel. Sorteo inicial aleatorio; los integrantes de cada pareja permanecen juntos.
- Registrar únicamente los dos totales finales de la planilla de cada mesa. No se cargan manos individuales. Si ninguna pareja alcanza 2.000 puntos, la mesa permanece pendiente; si hay empate, solicitar el resultado definitivo de desempate. El temporizador es informativo y no decide resultados.
- El puntaje de cada partido empieza en cero. Gana la pareja con mayor puntaje si alcanza al menos 2.000 puntos. Los puntos confirmados de todas las rondas se suman para el ranking y los nuevos emparejamientos, incluyendo la primera ronda para Segunda Chance.
- Solo los perdedores de la primera ronda pasan a Segunda Chance. Las derrotas posteriores eliminan de la copa respectiva; los puntos acumulados no permiten reincorporarse. Se generan las nuevas mesas al terminar todas las mesas de la etapa, ordenando ganadores por acumulado: 1-2, 3-4, etc. El primer pase a Segunda Chance ordena a los perdedores iniciales por puntos. En igualdad de acumulado, el identificador de pareja proporciona un orden técnico estable.
- Podios independientes por resultado de la final. El tercer puesto se asigna a la pareja semifinalista perdedora con mayor puntaje de semifinal, conservando el criterio anterior.

## Seguimiento y accesibilidad
El encabezado indica Inscripción, Sorteo, Competición y Premiación, con estado textual. Durante la competición aparecen itinerarios independientes para las dos copas, progreso de cada ronda y número de mesas cerradas. El panel de seguimiento distingue parejas vigentes, pendientes de clasificación inicial, eliminadas y ranking acumulado general. Se puede consultar la distribución inicial y el historial, y acceder directamente a las mesas. El orden por puntos no equivale al podio.

Las fuentes, cifras, estados y botones son mayores; el encabezado permanece disponible en pantallas reducidas. El modo proyección aumenta el tamaño de lectura y oculta los controles de carga. No se sincronizan distintas computadoras.

## Correcciones y seguridad de datos
Los campos de puntuación aceptan enteros positivos, negativos y cero (-100000 a 100000), sin cambios por rueda, letras, espacios ni caracteres extraños. El temporizador admite enteros de 1 a 120 minutos. Los campos de nombres son texto. Una mesa confirmada puede editarse desde su ronda, con valores anteriores precargados. La modificación reemplaza la puntuación original, recalcula los acumulados y cruces, conserva resultados compatibles y solicita autorización si cambian enfrentamientos posteriores. El historial conserva resultados sustituidos y se exporta a Excel.

Esta versión usa una clave local independiente (`code-coffee-burako-v056`): no migra torneos de versiones anteriores porque sus cruces podían basarse en otro criterio. Los datos anteriores no se eliminan. Iniciar un torneo nuevo antes de usarla en producción.

## Verificación
20 pruebas del motor superadas con Node.js 22.16.0. Comprobación TypeScript de la aplicación y configuración superada con compilador global 5.8.3 y dependencias de tipos extraídas del proyecto original. La instalación limpia offline no pudo completarse por falta de paquetes en caché y Vite no pudo compilar por ausencia del binario nativo de Rolldown para Linux. Pendiente: `npm ci`, `npm run build` y comprobación visual en el navegador/televisor con las dependencias de la versión bloqueada. No incluye node_modules ni archivos de compilación.

## v0.5.7: modo TV
Durante la competición, pulsá **Modo TV**, luego **Pantalla completa** (si el navegador lo admite). Usá Anterior/Siguiente o Rotación automática. En celular, girá a horizontal y duplicá la pantalla mediante la función de tu dispositivo. Administrar vuelve a la carga de resultados. Los datos de v0.5.6 se conservan en el mismo origen y navegador. No hay sincronización remota. Validar en el televisor real antes del torneo.


## v0.6.0: modalidad por zonas
La pantalla inicial permite elegir modalidad. La nueva opción inscribe exactamente 20 parejas, sorteadas en cinco grupos de cuatro. Cada grupo juega tres partidos de cuatro manos, todos contra todos; se registran los dos totales finales por mesa, permitiendo empates y negativos. Las dos mejores por acumulado avanzan a la final de su zona. El desempate usa el mejor puntaje individual de los partidos ya jugados y, si persiste, una mano adicional (repetible). Los puntos de desempate no se suman al acumulado. La campeona de zona se determina por la suma de los cuatro partidos, incluso si perdió el cuarto enfrentamiento. Solo las cinco campeonas compiten por los tres puestos generales, por acumulado y el mismo desempate. La jornada completa tiene 35 partidos. Las correcciones recalculan clasificación y eliminan los resultados de las finales incompatibles previa confirmación. El modo zona usa almacenamiento independiente (`code-coffee-burako-zonas-v060`) y no modifica el histórico de eliminación directa. Incluye Excel, temporizador y modo TV paginado por zona y podio. Los resultados se guardan solo en el navegador; no hay sincronización entre equipos.
