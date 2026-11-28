# Serpientes y Escaleras — Remaster

Versión remasterizada del juego clásico **Serpientes y Escaleras** (proyecto original de 2022) construida con **HTML5, CSS3, Bootstrap 5 y JavaScript Vanilla**.

## Novedades del Remaster
- **Tablero 10×10 100% responsive** generado dinámicamente con CSS Grid y sprites de escaleras y serpientes alineados matemáticamente con cada casilla.
- **Multijugador local y modo CPU (1 a 4 participantes)**: elige modos rápidos (`1 vs CPU`, `1 vs 3 CPU`, `2 Jugadores`, `4 Jugadores`) o personaliza cada espacio con nombres y rol Humano/CPU.
- **Regla de rebote exacto en la casilla 100**: si sacas más puntos de los necesarios para llegar a 100, avanzas hasta la meta y rebotas las casillas sobrantes.
- **Animaciones y efectos mejorados**: desplazamiento paso a paso con salto, deslizamiento suave por escaleras/serpientes, popups flotantes, bitácora en vivo y confeti de victoria.
- **Motor de audio híbrido**: combina los archivos MP3 originales (`music/`) con efectos sintetizados vía Web Audio API, selector de pista musical, volumen y botones de silencio independientes.
- **Todas las casillas especiales corregidas**: `+10` (3), `+5` (22, 62, 77), `-5` (70, 97), `-10` (30, 68, 92) y volver al inicio (48, 80, 99).

## Cómo jugar
Abre [index.html](index.html) en tu navegador favorito (no requiere servidor ni instalación).

## Créditos originales
Jesús Carvajal & Óscar Muñoz — Institución Educativa María Auxiliadora (Íquira, Huila) · 2022.
