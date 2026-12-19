# v0.5.1 — Clasificación dinámica
- Tablas independientes, puestos numerados y orden estrictamente descendente por puntos, sin prioridad de ganadores.
- Vista automática: ronda anterior mientras la nueva no tiene manos; luego ronda actual. Selector de rondas e historial general (último partido por pareja y competición, no acumulado ni podio).
- Estados de avance, transferencia a Segunda Chance, eliminación, próximo rival y mesa. Resultados parciales identificados.
- Excel incluye dos hojas nuevas de ranking. Se mantiene la clave de persistencia v0.5.0.
- No se modifica el algoritmo de cruces ni el podio. Empates de ranking conservan el desempate por ID del motor.
- Pruebas automatizadas: 8/8.

