/**
 * Renderizador del Tablero, Sprites Alineados, Fichas Animadas y Efectos Visuales
 */
(function (global) {
    'use strict';

    const Config = global.EscaleraConfig;

    // Desplazamientos porcentuales internos cuando comparten casilla (1 a 4 fichas)
    const STACK_OFFSETS = {
        1: [{ dx: 0, dy: 0 }],
        2: [{ dx: -2.1, dy: 0.4 }, { dx: 2.1, dy: -0.4 }],
        3: [{ dx: -2.2, dy: 1.4 }, { dx: 2.2, dy: 1.4 }, { dx: 0, dy: -2.0 }],
        4: [{ dx: -2.2, dy: -1.6 }, { dx: 2.2, dy: -1.6 }, { dx: -2.2, dy: 1.8 }, { dx: 2.2, dy: 1.8 }]
    };

    class BoardRenderer {
        constructor(elements) {
            this.gridEl = elements.gridEl;
            this.overlaysEl = elements.overlaysEl;
            this.svgEl = elements.svgEl;
            this.tokensEl = elements.tokensEl;
            this.popupsEl = elements.popupsEl;
            this.confettiEl = elements.confettiEl;

            this.cellMap = new Map();
            this.tokenEls = new Map();
            this.overlayMap = new Map();
        }

        build() {
            this._buildGrid();
            this._buildOverlays();
        }

        _buildGrid() {
            this.gridEl.innerHTML = '';
            this.cellMap.clear();

            for (let row = 0; row < 10; row++) {
                const rowFromBottom = 9 - row;
                for (let col = 0; col < 10; col++) {
                    const posInRow = rowFromBottom % 2 === 0 ? col : 9 - col;
                    const num = rowFromBottom * 10 + posInRow + 1;

                    const cell = document.createElement('div');
                    cell.id = `casilla-${num}`;
                    cell.dataset.cell = String(num);

                    // Patrón alternado original de 3 tonos de verde
                    const variant = row % 2 === 0 ? (col % 3) + 1 : ((col + 2) % 3) + 1;
                    const classes = ['board-cell', `caja-${variant}`];
                    if (variant === 2) {
                        classes.push('cell-light-tone');
                    }

                    const special = Config.SPECIAL_CELLS[num];
                    const ladder = Config.LADDERS.find((l) => l.from === num);
                    const snake = Config.SNAKES.find((s) => s.from === num);

                    let badgeText = '';
                    let tooltip = `Casilla ${num}`;

                    if (num === Config.BOARD_SIZE) {
                        classes.push('ganador');
                        badgeText = '★ META';
                        tooltip = 'Casilla 100 — ¡Meta! Cae exactamente aquí para ganar';
                    } else if (special) {
                        classes.push(special.cssClass, 'cell-special');
                        badgeText = special.badge;
                        tooltip = `Casilla ${num}: ${special.title} (${special.message})`;
                    } else if (ladder) {
                        classes.push('cell-ladder-start');
                        badgeText = `▲${ladder.to}`;
                        tooltip = `Casilla ${num}: Escalera hacia la casilla ${ladder.to}`;
                    } else if (snake) {
                        classes.push('cell-snake-start');
                        badgeText = `▼${snake.to}`;
                        tooltip = `Casilla ${num}: Serpiente hacia la casilla ${snake.to}`;
                    } else if (num === 1) {
                        classes.push('cell-start');
                        badgeText = 'INICIO';
                        tooltip = 'Casilla 1 — Inicio del recorrido';
                    }

                    cell.className = classes.join(' ');
                    cell.title = tooltip;

                    const numSpan = document.createElement('span');
                    numSpan.className = 'cell-number';
                    numSpan.textContent = String(num);
                    cell.appendChild(numSpan);

                    if (badgeText) {
                        const badge = document.createElement('span');
                        badge.className = 'cell-badge';
                        badge.textContent = badgeText;
                        cell.appendChild(badge);
                    }

                    this.gridEl.appendChild(cell);
                    this.cellMap.set(num, cell);
                }
            }
        }

        _buildOverlays() {
            this.overlaysEl.innerHTML = '';
            this.overlayMap.clear();

            // 1. Escaleras posicionadas con trigonometría exacta entre centros de casillas
            Config.LADDERS.forEach((ladder) => {
                const start = Config.getCellCoords(ladder.from);
                const end = Config.getCellCoords(ladder.to);
                const dx = end.xPct - start.xPct;
                const dy = end.yPct - start.yPct;
                const dist = Math.hypot(dx, dy);
                const midX = (start.xPct + end.xPct) / 2;
                const midY = (start.yPct + end.yPct) / 2;
                const angleDeg = (Math.atan2(dx, -dy) * 180) / Math.PI;

                const img = document.createElement('img');
                img.src = ladder.img;
                img.alt = `${ladder.label} (${ladder.from} a ${ladder.to})`;
                img.className = 'board-sprite board-ladder';
                img.style.left = `${midX}%`;
                img.style.top = `${midY}%`;
                img.style.width = `${ladder.widthPct}%`;
                img.style.height = `${dist + 3.8}%`;
                img.style.transform = `translate(-50%, -50%) rotate(${angleDeg}deg)`;

                this.overlaysEl.appendChild(img);
                this.overlayMap.set(`ladder-${ladder.from}`, img);
            });

            // 2. Serpientes alineadas con anclaje exacto de cabeza (from) y cola (to)
            Config.SNAKES.forEach((snake) => {
                const start = Config.getCellCoords(snake.from);
                const end = Config.getCellCoords(snake.to);

                const hx = snake.head.x * snake.natW;
                const hy = snake.head.y * snake.natH;
                const tx = snake.tail.x * snake.natW;
                const ty = snake.tail.y * snake.natH;

                const ivx = tx - hx;
                const ivy = ty - hy;
                const ilen = Math.hypot(ivx, ivy);
                const iang = Math.atan2(ivy, ivx);

                const tvx = end.xPct - start.xPct;
                const tvy = end.yPct - start.yPct;
                const tlen = Math.hypot(tvx, tvy);
                const tang = Math.atan2(tvy, tvx);

                const scale = tlen / ilen;
                const wPct = snake.natW * scale;
                const hPct = snake.natH * scale;
                const leftPct = start.xPct - snake.head.x * wPct;
                const topPct = start.yPct - snake.head.y * hPct;
                const rotDeg = ((tang - iang) * 180) / Math.PI;

                const img = document.createElement('img');
                img.src = snake.img;
                img.alt = `${snake.label} (${snake.from} a ${snake.to})`;
                img.className = 'board-sprite board-snake';
                img.style.left = `${leftPct}%`;
                img.style.top = `${topPct}%`;
                img.style.width = `${wPct}%`;
                img.style.height = `${hPct}%`;
                img.style.transformOrigin = `${snake.head.x * 100}% ${snake.head.y * 100}%`;
                img.style.transform = `rotate(${rotDeg}deg)`;

                this.overlaysEl.appendChild(img);
                this.overlayMap.set(`snake-${snake.from}`, img);
            });
        }

        renderTokens(players, activePlayerId) {
            this.tokensEl.innerHTML = '';
            this.tokenEls.clear();

            players.forEach((player) => {
                const wrapper = document.createElement('div');
                wrapper.className = 'board-token';
                wrapper.dataset.playerId = String(player.id);
                wrapper.style.setProperty('--token-color', player.color);
                if (player.id === activePlayerId) {
                    wrapper.classList.add('is-active');
                }
                if (player.position === 0) {
                    wrapper.classList.add('is-waiting');
                }

                const img = document.createElement('img');
                img.src = player.img;
                img.alt = player.name;
                wrapper.appendChild(img);

                const tag = document.createElement('span');
                tag.className = 'token-tag';
                tag.textContent = player.isCpu ? `CPU${player.id + 1}` : `J${player.id + 1}`;
                wrapper.appendChild(tag);

                this.tokensEl.appendChild(wrapper);
                this.tokenEls.set(player.id, wrapper);
            });

            this.updateTokenPositions(players, activePlayerId, false);
        }

        updateTokenPositions(players, activePlayerId, smooth) {
            // Agrupar jugadores por casilla para evitar que se tapen entre sí
            const groups = new Map();
            players.forEach((p) => {
                if (p.position <= 0) return;
                if (!groups.has(p.position)) {
                    groups.set(p.position, []);
                }
                groups.get(p.position).push(p);
            });

            players.forEach((player) => {
                const el = this.tokenEls.get(player.id);
                if (!el) return;

                el.classList.toggle('is-active', player.id === activePlayerId);

                if (player.position <= 0) {
                    el.classList.add('is-waiting');
                    el.style.left = '5%';
                    el.style.top = '104%';
                    return;
                }

                el.classList.remove('is-waiting');
                el.style.transitionDuration = smooth ? '220ms' : '0ms';

                const coords = Config.getCellCoords(player.position);
                const occupants = groups.get(player.position) || [player];
                const idx = occupants.findIndex((p) => p.id === player.id);
                const offsets = STACK_OFFSETS[Math.min(4, occupants.length)] || STACK_OFFSETS[1];
                const offset = offsets[idx] || { dx: 0, dy: 0 };

                el.style.left = `${coords.xPct + offset.dx}%`;
                el.style.top = `${coords.yPct + offset.dy}%`;
                el.style.zIndex = player.id === activePlayerId ? '35' : String(20 + idx);
            });
        }

        animateTokenHop(playerId) {
            const el = this.tokenEls.get(playerId);
            if (!el) return;
            el.classList.remove('is-hopping');
            void el.offsetWidth;
            el.classList.add('is-hopping');
        }

        animateTokenGlide(playerId, targetPos, durationMs) {
            const el = this.tokenEls.get(playerId);
            if (!el) return;
            const coords = Config.getCellCoords(targetPos);
            el.style.transitionDuration = `${durationMs}ms`;
            el.style.left = `${coords.xPct}%`;
            el.style.top = `${coords.yPct}%`;
        }

        pulseCell(cellNumber, toneClass) {
            const cell = this.cellMap.get(cellNumber);
            if (!cell) return;
            const cls = toneClass || 'cell-pulse';
            cell.classList.remove('cell-pulse', 'cell-pulse-good', 'cell-pulse-bad', 'cell-pulse-bounce');
            void cell.offsetWidth;
            cell.classList.add(cls);
            setTimeout(() => cell.classList.remove(cls), 900);
        }

        highlightOverlay(kind, fromCell) {
            const key = `${kind}-${fromCell}`;
            const el = this.overlayMap.get(key);
            if (!el) return;
            el.classList.remove('sprite-active');
            void el.offsetWidth;
            el.classList.add('sprite-active');
            setTimeout(() => el.classList.remove('sprite-active'), 1100);
        }

        showPathArc(fromCell, toCell, color) {
            if (!this.svgEl) return;
            const start = Config.getCellCoords(fromCell);
            const end = Config.getCellCoords(toCell);

            const ns = 'http://www.w3.org/2000/svg';
            const line = document.createElementNS(ns, 'line');
            line.setAttribute('x1', String(start.xPct));
            line.setAttribute('y1', String(start.yPct));
            line.setAttribute('x2', String(end.xPct));
            line.setAttribute('y2', String(end.yPct));
            line.setAttribute('stroke', color || '#fde047');
            line.setAttribute('stroke-width', '1.6');
            line.setAttribute('stroke-linecap', 'round');
            line.setAttribute('stroke-dasharray', '2.5 2');
            line.classList.add('svg-jump-path');

            this.svgEl.appendChild(line);
            setTimeout(() => {
                line.remove();
            }, 1150);
        }

        showFloatingPopup(cellNumber, text, tone) {
            if (!this.popupsEl) return;
            const coords = Config.getCellCoords(cellNumber);
            const popup = document.createElement('div');
            popup.className = `board-popup popup-${tone || 'info'}`;
            popup.textContent = text;
            popup.style.left = `${Math.max(12, Math.min(88, coords.xPct))}%`;
            popup.style.top = `${Math.max(8, coords.yPct)}%`;

            this.popupsEl.appendChild(popup);
            setTimeout(() => popup.remove(), 1400);
        }

        shakeBoard() {
            const frame = this.gridEl.closest('.board-frame');
            if (!frame) return;
            frame.classList.remove('board-shake');
            void frame.offsetWidth;
            frame.classList.add('board-shake');
            setTimeout(() => frame.classList.remove('board-shake'), 500);
        }

        launchConfetti() {
            if (!this.confettiEl) return;
            this.confettiEl.innerHTML = '';
            const colors = ['#fde047', '#ef4444', '#22c55e', '#38bdf8', '#f97316', '#ec4899', '#ffffff'];
            for (let i = 0; i < 70; i++) {
                const piece = document.createElement('span');
                piece.className = 'confetti-piece';
                piece.style.left = `${Math.random() * 100}%`;
                piece.style.backgroundColor = colors[i % colors.length];
                piece.style.animationDelay = `${Math.random() * 0.9}s`;
                piece.style.animationDuration = `${2.2 + Math.random() * 1.6}s`;
                piece.style.transform = `rotate(${Math.random() * 360}deg)`;
                this.confettiEl.appendChild(piece);
            }
            setTimeout(() => {
                this.confettiEl.innerHTML = '';
            }, 4600);
        }
    }

    global.EscaleraBoard = BoardRenderer;
})(window);
