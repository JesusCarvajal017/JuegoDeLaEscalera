/**
 * Configuración central de Serpientes y Escaleras (Remaster)
 * Define el tablero 10x10, escaleras, serpientes, casillas especiales y fichas.
 */
(function (global) {
    'use strict';

    const BOARD_SIZE = 100;

    // 4 escaleras originales (origen -> destino) con sus sprites
    const LADDERS = [
        { from: 6,  to: 50, img: 'img/esacaleras-1.png', widthPct: 5.6, label: 'Escalera larga' },
        { from: 20, to: 40, img: 'img/esacaleras-2.png', widthPct: 5.4, label: 'Escalera vertical' },
        { from: 46, to: 64, img: 'img/esacaleras-2.png', widthPct: 5.4, label: 'Escalera central' },
        { from: 71, to: 93, img: 'img/esacaleras-2.png', widthPct: 5.4, label: 'Escalera final' }
    ];

    // 4 serpientes originales (cabeza -> cola) con puntos de anclaje normalizados [0..1]
    // para alinear exactamente la cabeza en `from` y la cola en `to` a cualquier tamaño
    const SNAKES = [
        {
            from: 31,
            to: 7,
            img: 'img/culebrita-4.png',
            natW: 158,
            natH: 383,
            head: { x: 0.82, y: 0.07 },
            tail: { x: 0.04, y: 0.97 },
            label: 'Serpiente rosada'
        },
        {
            from: 43,
            to: 18,
            img: 'img/culebrita-2.png',
            natW: 212,
            natH: 343,
            head: { x: 0.14, y: 0.08 },
            tail: { x: 0.94, y: 0.96 },
            label: 'Serpiente morada'
        },
        {
            from: 66,
            to: 36,
            img: 'img/culebrita-3.png',
            natW: 177,
            natH: 168,
            head: { x: 0.36, y: 0.15 },
            tail: { x: 0.05, y: 0.95 },
            label: 'Serpiente amarilla'
        },
        {
            from: 84,
            to: 41,
            img: 'img/culebrita-4.png',
            natW: 158,
            natH: 383,
            head: { x: 0.82, y: 0.07 },
            tail: { x: 0.04, y: 0.97 },
            label: 'Serpiente guardiana'
        }
    ];

    // Casillas especiales de colores (100% alineadas con juego.html y ayuda.html)
    const SPECIAL_CELLS = {
        3:  { type: 'advance10', delta: 10,  target: 13, cssClass: 'avanza10',    badge: '+10', title: '¡Turbo +10!',       message: 'avanza 10 casillas hasta la 13' },
        22: { type: 'advance5',  delta: 5,   target: 27, cssClass: 'avanza5',     badge: '+5',  title: '¡Impulso +5!',      message: 'avanza 5 casillas hasta la 27' },
        62: { type: 'advance5',  delta: 5,   target: 67, cssClass: 'avanza5',     badge: '+5',  title: '¡Impulso +5!',      message: 'avanza 5 casillas hasta la 67' },
        77: { type: 'advance5',  delta: 5,   target: 82, cssClass: 'avanza5',     badge: '+5',  title: '¡Impulso +5!',      message: 'avanza 5 casillas hasta la 82' },
        70: { type: 'retreat5',  delta: -5,  target: 65, cssClass: 'retrocede5',  badge: '-5',  title: '¡Trampa -5!',       message: 'retrocede 5 casillas hasta la 65' },
        97: { type: 'retreat5',  delta: -5,  target: 92, cssClass: 'retrocede5',  badge: '-5',  title: '¡Trampa -5!',       message: 'retrocede 5 casillas hasta la 92' },
        30: { type: 'retreat10', delta: -10, target: 20, cssClass: 'retrocede10', badge: '-10', title: '¡Retroceso -10!',   message: 'retrocede 10 casillas hasta la 20' },
        68: { type: 'retreat10', delta: -10, target: 58, cssClass: 'retrocede10', badge: '-10', title: '¡Retroceso -10!',   message: 'retrocede 10 casillas hasta la 58' },
        92: { type: 'retreat10', delta: -10, target: 82, cssClass: 'retrocede10', badge: '-10', title: '¡Retroceso -10!',   message: 'retrocede 10 casillas hasta la 82' },
        48: { type: 'reset',     delta: 0,   target: 1,  cssClass: 'principio',   badge: '↺1',  title: '¡Portal al inicio!', message: 'vuelve a la casilla 1' },
        80: { type: 'reset',     delta: 0,   target: 1,  cssClass: 'principio',   badge: '↺1',  title: '¡Portal al inicio!', message: 'vuelve a la casilla 1' },
        99: { type: 'reset',     delta: 0,   target: 1,  cssClass: 'principio',   badge: '↺1',  title: '¡Casi llegas!',      message: 'cae en la casilla 99 y vuelve a la 1' }
    };

    // Perfiles de las 4 fichas originales
    const PLAYER_SLOTS = [
        { id: 0, defaultName: 'Jugador 1', cpuName: 'CPU Rojo',     img: 'img/ficha1.png', color: '#dc2626', colorSoft: 'rgba(220, 38, 38, 0.16)' },
        { id: 1, defaultName: 'Jugador 2', cpuName: 'CPU Amarillo', img: 'img/ficha2.png', color: '#ca8a04', colorSoft: 'rgba(202, 138, 4, 0.18)' },
        { id: 2, defaultName: 'Jugador 3', cpuName: 'CPU Verde',    img: 'img/ficha3.png', color: '#15803d', colorSoft: 'rgba(21, 128, 61, 0.16)' },
        { id: 3, defaultName: 'Jugador 4', cpuName: 'CPU Azul',     img: 'img/ficha4.png', color: '#0284c7', colorSoft: 'rgba(2, 132, 199, 0.16)' }
    ];

    // Pistas de música disponibles en la carpeta music/
    const MUSIC_TRACKS = [
        { id: 'stars',     name: 'Gazing at the Stars (Clásica)', src: 'music/gazing-at-the-stars-116104.mp3' },
        { id: 'action',    name: 'Action Mode',                   src: 'music/action-110116.mp3' },
        { id: 'electrode', name: 'Electrode Arcade',              src: 'music/electrode-115161.mp3' },
        { id: 'xtreme',    name: 'Gaming Mode Xtreme',            src: 'music/Polarsounds_-_Gaming_Mode_Xtreme.mp3' }
    ];

    /**
     * Convierte un número de casilla (1..100) a fila, columna y centro porcentual (0..100).
     */
    function getCellCoords(cellNumber) {
        const clamped = Math.max(1, Math.min(BOARD_SIZE, cellNumber));
        const rowFromBottom = Math.floor((clamped - 1) / 10);
        const row = 9 - rowFromBottom;
        const posInRow = (clamped - 1) % 10;
        const col = rowFromBottom % 2 === 0 ? posInRow : 9 - posInRow;
        return {
            row,
            col,
            xPct: col * 10 + 5,
            yPct: row * 10 + 5
        };
    }

    /**
     * Busca si una casilla tiene escalera, serpiente o efecto especial.
     */
    function getCellEffect(cellNumber) {
        const ladder = LADDERS.find((l) => l.from === cellNumber);
        if (ladder) {
            return {
                kind: 'ladder',
                from: ladder.from,
                to: ladder.to,
                title: '¡Escalera!',
                badge: `▲ ${ladder.to}`,
                message: `sube por la escalera hasta la casilla ${ladder.to}`
            };
        }

        const snake = SNAKES.find((s) => s.from === cellNumber);
        if (snake) {
            return {
                kind: 'snake',
                from: snake.from,
                to: snake.to,
                title: '¡Serpiente!',
                badge: `▼ ${snake.to}`,
                message: `resbala por la serpiente hasta la casilla ${snake.to}`
            };
        }

        const special = SPECIAL_CELLS[cellNumber];
        if (special) {
            return {
                kind: 'special',
                type: special.type,
                from: cellNumber,
                to: special.target,
                title: special.title,
                badge: special.badge,
                message: special.message
            };
        }

        return null;
    }

    global.EscaleraConfig = {
        BOARD_SIZE,
        LADDERS,
        SNAKES,
        SPECIAL_CELLS,
        PLAYER_SLOTS,
        MUSIC_TRACKS,
        getCellCoords,
        getCellEffect
    };
})(window);
