/**
 * Motor principal de Serpientes y Escaleras (Remaster)
 * Gestiona turnos, modo multijugador local + CPU, animaciones paso a paso,
 * regla exacta de rebote en la casilla 100, efectos visuales y sonido.
 */
(function (global) {
    'use strict';

    const Config = global.EscaleraConfig;
    const Audio = global.EscaleraAudio;
    const BoardRenderer = global.EscaleraBoard;

    const SPEED_PROFILES = {
        normal: { diceFrames: 11, diceInterval: 62, stepDelay: 215, cpuThink: 720, effectPause: 340, glideDuration: 680 },
        fast:   { diceFrames: 7,  diceInterval: 44, stepDelay: 125, cpuThink: 400, effectPause: 210, glideDuration: 420 }
    };

    function sleep(ms) {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }

    class EscaleraGameController {
        constructor() {
            this.board = new BoardRenderer({
                gridEl: document.getElementById('board-grid'),
                overlaysEl: document.getElementById('board-overlays'),
                svgEl: document.getElementById('board-svg'),
                tokensEl: document.getElementById('board-tokens'),
                popupsEl: document.getElementById('board-popups'),
                confettiEl: document.getElementById('confetti-layer')
            });

            // Referencias UI
            this.rosterEl = document.getElementById('player-roster');
            this.turnCounterEl = document.getElementById('turn-counter');
            this.turnBannerEl = document.getElementById('turn-banner');
            this.turnPawnEl = document.getElementById('turn-pawn');
            this.turnNameEl = document.getElementById('turn-player-name');
            this.turnStatusEl = document.getElementById('turn-status');
            this.diceBoxEl = document.getElementById('dice-box');
            this.diceImgEl = document.getElementById('cara-1');
            this.diceLabelEl = document.getElementById('dice-result-label');
            this.btnRollEl = document.getElementById('btn-roll');
            this.eventLogEl = document.getElementById('event-log');

            // Modales Bootstrap
            this.setupModalEl = document.getElementById('setupModal');
            this.victoryModalEl = document.getElementById('victoryModal');
            this.setupModal = new global.bootstrap.Modal(this.setupModalEl);
            this.victoryModal = new global.bootstrap.Modal(this.victoryModalEl);

            // Estado de partida
            this.players = [];
            this.currentIndex = 0;
            this.turnCount = 1;
            this.isBusy = false;
            this.isFinished = false;
            this.speedMode = 'normal';
            this.matchToken = 0; // Cancela animaciones pendientes si se reinicia la partida
            this.lastConfig = null;
        }

        init() {
            this.board.build();
            this._setupAudioControls();
            this._setupConfigModal();
            this._setupControls();

            // Leer modo rápido desde la portada (?modo=cpu)
            const params = new URLSearchParams(global.location.search);
            const quickCpu = params.get('modo') === 'cpu';

            if (quickCpu) {
                this._applyPreset('1v1cpu');
                this.startMatch(this._readSetupForm());
            } else {
                // Iniciar una partida base visible de fondo y abrir el selector
                this._applyPreset('1v1cpu');
                this.startMatch(this._readSetupForm(), { silent: true });
                this.setupModal.show();
            }
        }

        _setupAudioControls() {
            const btnMusic = document.getElementById('btn-toggle-music');
            const btnSfx = document.getElementById('btn-toggle-sfx');
            const musicIcon = document.getElementById('music-icon');
            const sfxIcon = document.getElementById('sfx-icon');
            const trackSelect = document.getElementById('select-track');
            const volumeSlider = document.getElementById('volume-slider');

            Config.MUSIC_TRACKS.forEach((track) => {
                const opt = document.createElement('option');
                opt.value = track.id;
                opt.textContent = `🎵 ${track.name}`;
                trackSelect.appendChild(opt);
            });

            const syncUI = (state) => {
                const musicOn = state.musicEnabled && state.isPlayingMusic;
                btnMusic.classList.toggle('is-muted', !musicOn);
                musicIcon.textContent = musicOn ? '🎵' : '🔇';

                btnSfx.classList.toggle('is-muted', !state.sfxEnabled);
                sfxIcon.textContent = state.sfxEnabled ? '🔊' : '🔇';

                trackSelect.value = state.trackId;
                volumeSlider.value = String(state.volume);
            };

            Audio.onChange(syncUI);
            syncUI(Audio.getState());

            btnMusic.addEventListener('click', () => Audio.toggleMusic());
            btnSfx.addEventListener('click', () => Audio.toggleSfx());
            trackSelect.addEventListener('change', (e) => Audio.setTrack(e.target.value));
            volumeSlider.addEventListener('input', (e) => Audio.setVolume(parseFloat(e.target.value)));

            // Desbloquear audio tras primer gesto del usuario
            document.addEventListener('pointerdown', () => Audio.unlock(), { once: true });
        }

        _setupConfigModal() {
            const slotsContainer = document.getElementById('setup-slots');
            slotsContainer.innerHTML = '';

            Config.PLAYER_SLOTS.forEach((slot) => {
                const row = document.createElement('div');
                row.className = 'slot-config-row';
                row.dataset.slotId = String(slot.id);
                row.style.setProperty('--slot-color', slot.color);

                row.innerHTML = `
                    <div class="slot-pawn-preview">
                        <img src="${slot.img}" alt="${slot.defaultName}">
                    </div>
                    <input type="text" class="form-control form-control-sm bg-dark text-light border-secondary slot-name-input"
                           maxlength="16" value="${slot.defaultName}" aria-label="Nombre del espacio ${slot.id + 1}">
                    <select class="form-select form-select-sm bg-dark text-light border-secondary slot-mode-select"
                            aria-label="Tipo de participante ${slot.id + 1}">
                        <option value="human">👤 Humano</option>
                        <option value="cpu">🤖 CPU</option>
                        <option value="off">⛔ Inactivo</option>
                    </select>
                `;

                const nameInput = row.querySelector('.slot-name-input');
                const modeSelect = row.querySelector('.slot-mode-select');

                modeSelect.addEventListener('change', () => {
                    const mode = modeSelect.value;
                    row.classList.toggle('is-disabled', mode === 'off');
                    nameInput.disabled = mode === 'off';
                    if (mode === 'cpu' && nameInput.value === slot.defaultName) {
                        nameInput.value = slot.cpuName;
                    } else if (mode === 'human' && nameInput.value === slot.cpuName) {
                        nameInput.value = slot.defaultName;
                    }
                });

                slotsContainer.appendChild(row);
            });

            document.querySelectorAll('.preset-btn').forEach((btn) => {
                btn.addEventListener('click', () => {
                    Audio.playClick();
                    this._applyPreset(btn.dataset.preset);
                });
            });

            document.getElementById('btn-start-match').addEventListener('click', () => {
                Audio.unlock();
                Audio.playClick();
                const config = this._readSetupForm();
                const errorEl = document.getElementById('setup-error');
                if (config.players.length < 2) {
                    errorEl.classList.remove('d-none');
                    return;
                }
                errorEl.classList.add('d-none');
                this.setupModal.hide();
                this.startMatch(config);
            });
        }

        _applyPreset(preset) {
            const presets = {
                '1v1cpu': ['human', 'cpu', 'off', 'off'],
                '1v3cpu': ['human', 'cpu', 'cpu', 'cpu'],
                '2p':     ['human', 'human', 'off', 'off'],
                '4p':     ['human', 'human', 'human', 'human']
            };
            const modes = presets[preset] || presets['1v1cpu'];
            const rows = document.querySelectorAll('#setup-slots .slot-config-row');

            rows.forEach((row, idx) => {
                const slot = Config.PLAYER_SLOTS[idx];
                const modeSelect = row.querySelector('.slot-mode-select');
                const nameInput = row.querySelector('.slot-name-input');
                const mode = modes[idx];

                modeSelect.value = mode;
                row.classList.toggle('is-disabled', mode === 'off');
                nameInput.disabled = mode === 'off';
                nameInput.value = mode === 'cpu' ? slot.cpuName : slot.defaultName;
            });

            document.getElementById('setup-error').classList.add('d-none');
        }

        _readSetupForm() {
            const rows = document.querySelectorAll('#setup-slots .slot-config-row');
            const players = [];
            rows.forEach((row, idx) => {
                const slot = Config.PLAYER_SLOTS[idx];
                const mode = row.querySelector('.slot-mode-select').value;
                if (mode === 'off') return;
                const rawName = row.querySelector('.slot-name-input').value.trim();
                const fallback = mode === 'cpu' ? slot.cpuName : slot.defaultName;
                players.push({
                    id: slot.id,
                    name: rawName || fallback,
                    isCpu: mode === 'cpu',
                    img: slot.img,
                    color: slot.color,
                    position: 0,
                    stats: { rolls: 0, ladders: 0, snakes: 0, bounces: 0, specials: 0 }
                });
            });

            const speed = document.getElementById('cpu-speed-select').value || 'normal';
            return { players, speed };
        }

        _setupControls() {
            this.btnRollEl.addEventListener('click', () => {
                Audio.unlock();
                this.handleHumanRoll();
            });

            document.getElementById('btn-open-setup').addEventListener('click', () => {
                Audio.playClick();
                this.setupModal.show();
            });

            document.getElementById('btn-restart-match').addEventListener('click', () => {
                Audio.playClick();
                if (this.lastConfig) {
                    this.startMatch(this._cloneConfig(this.lastConfig));
                }
            });

            document.getElementById('btn-rematch').addEventListener('click', () => {
                Audio.playClick();
                this.victoryModal.hide();
                if (this.lastConfig) {
                    this.startMatch(this._cloneConfig(this.lastConfig));
                }
            });

            document.getElementById('btn-change-players').addEventListener('click', () => {
                Audio.playClick();
                this.victoryModal.hide();
                this.setupModal.show();
            });

            // Atajo de teclado: barra espaciadora o Enter para lanzar el dado
            document.addEventListener('keydown', (e) => {
                if (e.code !== 'Space' && e.code !== 'Enter') return;
                const anyModalOpen = document.querySelector('.modal.show');
                if (anyModalOpen) return;
                const tag = document.activeElement && document.activeElement.tagName;
                if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

                const current = this.getCurrentPlayer();
                if (current && !current.isCpu && !this.isBusy && !this.isFinished) {
                    e.preventDefault();
                    Audio.unlock();
                    this.handleHumanRoll();
                }
            });
        }

        _cloneConfig(cfg) {
            return {
                speed: cfg.speed,
                players: cfg.players.map((p) => ({
                    ...p,
                    position: 0,
                    stats: { rolls: 0, ladders: 0, snakes: 0, bounces: 0, specials: 0 }
                }))
            };
        }

        startMatch(config, options) {
            this.matchToken += 1;
            const opts = options || {};
            this.lastConfig = this._cloneConfig(config);
            this.players = this._cloneConfig(config).players;
            this.speedMode = config.speed || 'normal';
            this.currentIndex = 0;
            this.turnCount = 1;
            this.isBusy = false;
            this.isFinished = false;

            this.eventLogEl.innerHTML = '';
            this.diceImgEl.src = 'img/dado-1.png';
            this.diceBoxEl.classList.remove('is-rolling', 'is-landed', 'is-six');
            this.diceLabelEl.textContent = 'Pulsa TIRAR o la tecla Espacio';

            this.board.renderTokens(this.players, this.players[0].id);
            this._renderRoster();
            this._updateTurnUI('¡Listo para comenzar!');
            this._addLog('🎮 Nueva partida iniciada. ¡Suerte a todos!', 'info');

            if (!opts.silent) {
                this._maybeTriggerCpuTurn(this.matchToken);
            }
        }

        getCurrentPlayer() {
            return this.players[this.currentIndex] || null;
        }

        getSpeed() {
            return SPEED_PROFILES[this.speedMode] || SPEED_PROFILES.normal;
        }

        handleHumanRoll() {
            const player = this.getCurrentPlayer();
            if (!player || player.isCpu || this.isBusy || this.isFinished) return;
            this._executeTurn(this.matchToken);
        }

        async _maybeTriggerCpuTurn(token) {
            const player = this.getCurrentPlayer();
            if (!player || !player.isCpu || this.isFinished || token !== this.matchToken) return;

            this.btnRollEl.disabled = true;
            this._updateTurnUI('🤖 La CPU está pensando...');
            await sleep(this.getSpeed().cpuThink);

            if (token !== this.matchToken || this.isFinished) return;
            const anyModalOpen = document.querySelector('.modal.show');
            if (anyModalOpen) {
                // Esperar a que se cierre el modal antes de mover la CPU
                setTimeout(() => this._maybeTriggerCpuTurn(token), 450);
                return;
            }
            this._executeTurn(token);
        }

        async _executeTurn(token) {
            if (this.isBusy || this.isFinished || token !== this.matchToken) return;
            this.isBusy = true;
            this.btnRollEl.disabled = true;

            const player = this.getCurrentPlayer();
            const speed = this.getSpeed();
            player.stats.rolls += 1;

            // 1. Animación del dado
            this._updateTurnUI(player.isCpu ? '🤖 CPU lanzando el dado...' : '🎲 Lanzando el dado...');
            const roll = await this._animateDiceRoll(token, speed);
            if (token !== this.matchToken) return;

            this.diceLabelEl.textContent = `${player.name} sacó un ${roll}`;
            const startPos = player.position;

            // 2. Calcular ruta paso a paso con REGLA DE REBOTE en 100
            const rawTarget = startPos + roll;
            let didBounce = false;
            const forwardSteps = [];
            const bounceSteps = [];

            if (rawTarget <= Config.BOARD_SIZE) {
                for (let step = startPos + 1; step <= rawTarget; step++) {
                    forwardSteps.push(step);
                }
            } else {
                didBounce = true;
                player.stats.bounces += 1;
                for (let step = startPos + 1; step <= Config.BOARD_SIZE; step++) {
                    forwardSteps.push(step);
                }
                const excess = rawTarget - Config.BOARD_SIZE;
                for (let back = 1; back <= excess; back++) {
                    bounceSteps.push(Config.BOARD_SIZE - back);
                }
            }

            // 3. Caminar hacia adelante casilla por casilla
            for (let i = 0; i < forwardSteps.length; i++) {
                if (token !== this.matchToken) return;
                player.position = forwardSteps[i];
                this.board.updateTokenPositions(this.players, player.id, true);
                this.board.animateTokenHop(player.id);
                Audio.playStep(i, false);
                this._renderRoster();
                await sleep(speed.stepDelay);
            }

            // 4. Si se pasó de 100, ejecutar rebote con sonido y sacudida
            if (didBounce) {
                if (token !== this.matchToken) return;
                Audio.playBounce();
                this.board.pulseCell(Config.BOARD_SIZE, 'cell-pulse-bounce');
                this.board.shakeBoard();
                this.board.showFloatingPopup(Config.BOARD_SIZE, `¡Rebote -${bounceSteps.length}!`, 'bounce');
                this._updateTurnUI(`⚡ ¡Se pasó! Rebota ${bounceSteps.length} casilla${bounceSteps.length > 1 ? 's' : ''}`);
                await sleep(speed.effectPause);

                for (let j = 0; j < bounceSteps.length; j++) {
                    if (token !== this.matchToken) return;
                    player.position = bounceSteps[j];
                    this.board.updateTokenPositions(this.players, player.id, true);
                    this.board.animateTokenHop(player.id);
                    Audio.playStep(j, true);
                    this._renderRoster();
                    await sleep(speed.stepDelay);
                }

                this._addLog(
                    `⚡ ${player.name} sacó ${roll}, golpeó el 100 y rebotó hasta la casilla ${player.position}.`,
                    'bounce'
                );
            } else {
                this._addLog(
                    `🎲 ${player.name} sacó ${roll} y avanzó a la casilla ${player.position}.`,
                    'info'
                );
            }

            if (token !== this.matchToken) return;

            // 5. Verificar victoria exacta en la casilla 100
            if (player.position === Config.BOARD_SIZE) {
                this._handleVictory(player);
                return;
            }

            // 6. Evaluar escalera, serpiente o casilla especial
            const effect = Config.getCellEffect(player.position);
            if (effect) {
                await this._applyBoardEffect(player, effect, token, speed);
                if (token !== this.matchToken) return;
            } else {
                this.board.pulseCell(player.position, 'cell-pulse');
            }

            // 7. Pasar al siguiente turno
            await sleep(240);
            if (token !== this.matchToken) return;

            this.currentIndex = (this.currentIndex + 1) % this.players.length;
            if (this.currentIndex === 0) {
                this.turnCount += 1;
            }

            this.isBusy = false;
            this._renderRoster();

            const nextPlayer = this.getCurrentPlayer();
            if (nextPlayer.isCpu) {
                this._maybeTriggerCpuTurn(token);
            } else {
                this.btnRollEl.disabled = false;
                this._updateTurnUI('¡Es tu turno! Lanza el dado');
            }
        }

        async _animateDiceRoll(token, speed) {
            const finalValue = Math.floor(Math.random() * 6) + 1;
            this.diceBoxEl.classList.remove('is-landed', 'is-six');
            this.diceBoxEl.classList.add('is-rolling');
            Audio.playDice();

            for (let i = 0; i < speed.diceFrames; i++) {
                if (token !== this.matchToken) return finalValue;
                const fake = Math.floor(Math.random() * 6) + 1;
                this.diceImgEl.src = `img/dado-${fake}.png`;
                await sleep(speed.diceInterval);
            }

            this.diceImgEl.src = `img/dado-${finalValue}.png`;
            this.diceBoxEl.classList.remove('is-rolling');
            void this.diceBoxEl.offsetWidth;
            this.diceBoxEl.classList.add('is-landed');
            if (finalValue === 6) {
                this.diceBoxEl.classList.add('is-six');
            }
            Audio.playDiceLand(finalValue);
            await sleep(170);
            return finalValue;
        }

        async _applyBoardEffect(player, effect, token, speed) {
            const isPositive = effect.kind === 'ladder' || (effect.kind === 'special' && (effect.type === 'advance5' || effect.type === 'advance10'));
            const isReset = effect.kind === 'special' && effect.type === 'reset';

            // Destacar casilla origen y sprite/trayectoria
            this.board.pulseCell(effect.from, isPositive ? 'cell-pulse-good' : 'cell-pulse-bad');
            if (effect.kind === 'ladder' || effect.kind === 'snake') {
                this.board.highlightOverlay(effect.kind, effect.from);
            }

            const arcColor = isPositive ? '#4ade80' : isReset ? '#fde047' : '#f87171';
            this.board.showPathArc(effect.from, effect.to, arcColor);
            this.board.showFloatingPopup(
                effect.from,
                effect.title,
                isReset ? 'reset' : isPositive ? 'good' : 'bad'
            );

            // Reproducir efecto de sonido específico
            if (effect.kind === 'ladder') {
                player.stats.ladders += 1;
                Audio.playLadder();
            } else if (effect.kind === 'snake') {
                player.stats.snakes += 1;
                Audio.playSnake();
                this.board.shakeBoard();
            } else if (isReset) {
                player.stats.specials += 1;
                Audio.playReset();
                this.board.shakeBoard();
            } else if (isPositive) {
                player.stats.specials += 1;
                Audio.playBonus();
            } else {
                player.stats.specials += 1;
                Audio.playPenalty();
            }

            this._updateTurnUI(`${effect.title} → casilla ${effect.to}`);
            await sleep(speed.effectPause);
            if (token !== this.matchToken) return;

            // Deslizamiento suave hasta la casilla destino
            player.position = effect.to;
            this.board.animateTokenGlide(player.id, effect.to, speed.glideDuration);
            await sleep(speed.glideDuration + 40);
            if (token !== this.matchToken) return;

            // Reacomodar fichas si hay otros jugadores en el destino
            this.board.updateTokenPositions(this.players, player.id, true);
            this.board.pulseCell(effect.to, isPositive ? 'cell-pulse-good' : 'cell-pulse-bad');
            this._renderRoster();

            const emoji = effect.kind === 'ladder' ? '🪜' : effect.kind === 'snake' ? '🐍' : isReset ? '🕳️' : isPositive ? '✨' : '❄️';
            this._addLog(
                `${emoji} ${player.name} ${effect.message}.`,
                isPositive ? 'good' : 'bad'
            );
        }

        _handleVictory(winner) {
            this.isFinished = true;
            this.isBusy = false;
            this.btnRollEl.disabled = true;

            this.board.pulseCell(Config.BOARD_SIZE, 'cell-pulse-good');
            this.board.showFloatingPopup(Config.BOARD_SIZE, '🏆 ¡GANADOR!', 'bounce');
            this.board.launchConfetti();
            Audio.playVictory();

            this._updateTurnUI(`🏆 ¡${winner.name} ganó la partida!`);
            this._addLog(`🏆 ¡${winner.name} llegó exactamente a la casilla 100 y ganó la partida!`, 'win');
            this._renderRoster();

            document.getElementById('victory-pawn').src = winner.img;
            document.getElementById('victory-title').textContent = `¡${winner.name} ha ganado!`;
            document.getElementById('victory-subtitle').textContent =
                `Conquistó la casilla 100 en ${this.turnCount} turno${this.turnCount === 1 ? '' : 's'} (${winner.stats.rolls} lanzamientos).`;

            const statsEl = document.getElementById('victory-stats');
            statsEl.innerHTML = this.players
                .slice()
                .sort((a, b) => b.position - a.position)
                .map((p, idx) => `
                    <div class="col-12">
                        <div class="d-flex align-items-center justify-content-between p-2 rounded-3 bg-dark border border-secondary">
                            <div class="d-flex align-items-center gap-2">
                                <span class="badge ${idx === 0 ? 'bg-warning text-dark' : 'bg-secondary'}">#${idx + 1}</span>
                                <img src="${p.img}" alt="${p.name}" style="height: 24px;">
                                <span class="fw-bold small">${this._escapeHtml(p.name)}</span>
                            </div>
                            <div class="small text-white-50">
                                Casilla <strong class="text-warning">${p.position}</strong> · 🪜${p.stats.ladders} · 🐍${p.stats.snakes} · ⚡${p.stats.bounces}
                            </div>
                        </div>
                    </div>
                `)
                .join('');

            setTimeout(() => {
                if (this.isFinished) {
                    this.victoryModal.show();
                }
            }, 650);
        }

        _renderRoster() {
            const current = this.getCurrentPlayer();
            this.turnCounterEl.textContent = `Turno ${this.turnCount}`;

            this.rosterEl.innerHTML = this.players.map((p) => {
                const isCurrent = current && p.id === current.id && !this.isFinished;
                const posLabel = p.position === 0 ? 'Salida' : `#${p.position}`;
                return `
                    <div class="player-card ${isCurrent ? 'is-current' : ''}" style="--p-color: ${p.color};">
                        <div class="player-avatar">
                            <img src="${p.img}" alt="${this._escapeHtml(p.name)}">
                        </div>
                        <div class="player-meta">
                            <div class="player-name">
                                ${this._escapeHtml(p.name)}
                                ${p.isCpu ? '<span class="cpu-tag">CPU</span>' : ''}
                            </div>
                            <div class="turn-dot">${isCurrent ? '▶ En turno' : `🪜 ${p.stats.ladders} · 🐍 ${p.stats.snakes}`}</div>
                            <div class="player-progress">
                                <div class="player-progress-bar" style="width: ${p.position}%;"></div>
                            </div>
                        </div>
                        <div class="player-pos-badge">${posLabel}</div>
                    </div>
                `;
            }).join('');
        }

        _updateTurnUI(statusText) {
            const current = this.getCurrentPlayer();
            if (!current) return;
            this.turnBannerEl.style.setProperty('--turn-color', current.color);
            this.turnPawnEl.src = current.img;
            this.turnNameEl.textContent = current.isCpu ? `${current.name} (CPU)` : current.name;
            this.turnStatusEl.textContent = statusText;
        }

        _addLog(text, tone) {
            const item = document.createElement('div');
            item.className = `log-entry log-${tone || 'info'}`;
            item.textContent = text;
            this.eventLogEl.prepend(item);

            // Limitar el historial para mantener el DOM ligero
            while (this.eventLogEl.children.length > 30) {
                this.eventLogEl.lastElementChild.remove();
            }
        }

        _escapeHtml(str) {
            return String(str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;');
        }
    }

    document.addEventListener('DOMContentLoaded', () => {
        const controller = new EscaleraGameController();
        controller.init();
        global.escaleraGame = controller;
    });
})(window);
