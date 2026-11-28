/**
 * Motor de Audio Híbrido para Serpientes y Escaleras (Remaster)
 * Combina los MP3 originales del proyecto con efectos sintetizados vía Web Audio API
 * para lograr feedback instantáneo, sin latencia y con control de volumen/silencio.
 */
(function (global) {
    'use strict';

    const STORAGE_KEY = 'escalera_audio_prefs_v1';

    class AudioManager {
        constructor() {
            const tracks = (global.EscaleraConfig && global.EscaleraConfig.MUSIC_TRACKS) || [
                { id: 'stars', name: 'Clásica', src: 'music/gazing-at-the-stars-116104.mp3' }
            ];
            this.tracks = tracks;

            // Preferencias guardadas
            const saved = this._loadPrefs();
            this.musicEnabled = saved.musicEnabled;
            this.sfxEnabled = saved.sfxEnabled;
            this.volume = saved.volume;
            this.trackId = saved.trackId || tracks[0].id;

            // Música de fondo
            this.bgm = new Audio();
            this.bgm.loop = true;
            this.bgm.preload = 'auto';
            this._applyTrack(this.trackId);
            this.bgm.volume = this.volume * 0.45;
            this.isPlayingMusic = false;

            // Efectos MP3 originales del proyecto
            this.sfxFiles = {
                dice: this._createSample('music/dados.mp3', 0.8),
                ladder: this._createSample('music/subida.mp3', 0.85),
                portal: this._createSample('music/MetallicWarbleImpa PE359507.mp3', 0.55)
            };

            // Contexto Web Audio (inicializado tras primera interacción del usuario)
            this.ctx = null;
            this.listeners = [];
        }

        _loadPrefs() {
            try {
                const raw = localStorage.getItem(STORAGE_KEY);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    return {
                        musicEnabled: parsed.musicEnabled !== undefined ? Boolean(parsed.musicEnabled) : true,
                        sfxEnabled: parsed.sfxEnabled !== undefined ? Boolean(parsed.sfxEnabled) : true,
                        volume: typeof parsed.volume === 'number' ? Math.max(0, Math.min(1, parsed.volume)) : 0.7,
                        trackId: parsed.trackId || null
                    };
                }
            } catch (_) {
                // Ignorar errores de almacenamiento
            }
            return { musicEnabled: true, sfxEnabled: true, volume: 0.7, trackId: null };
        }

        _savePrefs() {
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify({
                    musicEnabled: this.musicEnabled,
                    sfxEnabled: this.sfxEnabled,
                    volume: this.volume,
                    trackId: this.trackId
                }));
            } catch (_) {
                // Ignorar errores de almacenamiento
            }
        }

        _createSample(src, gainScale) {
            const audio = new Audio(src);
            audio.preload = 'auto';
            audio._gainScale = gainScale;
            return audio;
        }

        _ensureContext() {
            if (!this.ctx) {
                const AudioCtx = global.AudioContext || global.webkitAudioContext;
                if (AudioCtx) {
                    this.ctx = new AudioCtx();
                }
            }
            if (this.ctx && this.ctx.state === 'suspended') {
                this.ctx.resume().catch(() => {});
            }
            return this.ctx;
        }

        _applyTrack(trackId) {
            const track = this.tracks.find((t) => t.id === trackId) || this.tracks[0];
            this.trackId = track.id;
            if (!this.bgm.src || !this.bgm.src.endsWith(track.src)) {
                this.bgm.src = track.src;
            }
        }

        onChange(cb) {
            this.listeners.push(cb);
        }

        _notify() {
            const state = this.getState();
            this.listeners.forEach((cb) => cb(state));
        }

        getState() {
            return {
                musicEnabled: this.musicEnabled,
                sfxEnabled: this.sfxEnabled,
                isPlayingMusic: this.isPlayingMusic,
                volume: this.volume,
                trackId: this.trackId
            };
        }

        unlock() {
            this._ensureContext();
            if (this.musicEnabled && !this.isPlayingMusic) {
                this.playMusic();
            }
        }

        playMusic() {
            if (!this.musicEnabled) return;
            this.bgm.volume = this.volume * 0.45;
            const promise = this.bgm.play();
            if (promise && typeof promise.then === 'function') {
                promise
                    .then(() => {
                        this.isPlayingMusic = true;
                        this._notify();
                    })
                    .catch(() => {
                        this.isPlayingMusic = false;
                        this._notify();
                    });
            }
        }

        pauseMusic() {
            this.bgm.pause();
            this.isPlayingMusic = false;
            this._notify();
        }

        toggleMusic() {
            this._ensureContext();
            if (this.musicEnabled && this.isPlayingMusic) {
                this.musicEnabled = false;
                this.pauseMusic();
            } else {
                this.musicEnabled = true;
                this.playMusic();
            }
            this._savePrefs();
            this._notify();
        }

        toggleSfx() {
            this._ensureContext();
            this.sfxEnabled = !this.sfxEnabled;
            this._savePrefs();
            if (this.sfxEnabled) {
                this.playClick();
            }
            this._notify();
        }

        setVolume(value) {
            this.volume = Math.max(0, Math.min(1, Number(value)));
            this.bgm.volume = this.volume * 0.45;
            this._savePrefs();
            this._notify();
        }

        setTrack(trackId) {
            const wasPlaying = this.isPlayingMusic;
            this._applyTrack(trackId);
            this._savePrefs();
            if (this.musicEnabled && (wasPlaying || true)) {
                this.playMusic();
            }
            this._notify();
        }

        _playSample(key, maxDurationMs) {
            if (!this.sfxEnabled || this.volume <= 0.01) return;
            const sample = this.sfxFiles[key];
            if (!sample) return;
            try {
                const clone = sample.cloneNode(true);
                clone.volume = Math.min(1, this.volume * (sample._gainScale || 0.8));
                clone.play().catch(() => {});
                if (maxDurationMs) {
                    setTimeout(() => {
                        clone.pause();
                    }, maxDurationMs);
                }
            } catch (_) {
                // Ignorar si falla reproducción
            }
        }

        _playTone(freqStart, freqEnd, duration, type, gainPeak, delaySec) {
            if (!this.sfxEnabled || this.volume <= 0.01) return;
            const ctx = this._ensureContext();
            if (!ctx) return;

            const now = ctx.currentTime + (delaySec || 0);
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();

            osc.type = type || 'sine';
            osc.frequency.setValueAtTime(freqStart, now);
            if (freqEnd && freqEnd !== freqStart) {
                osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
            }

            const peak = Math.max(0.001, (gainPeak || 0.2) * this.volume);
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.linearRampToValueAtTime(peak, now + Math.min(0.02, duration * 0.25));
            gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now);
            osc.stop(now + duration + 0.02);
        }

        playClick() {
            this._playTone(540, 720, 0.06, 'triangle', 0.14, 0);
        }

        playDice() {
            this._playSample('dice', 900);
            // Pequeños clics rítmicos de apoyo
            for (let i = 0; i < 4; i++) {
                this._playTone(260 + i * 45, 190, 0.045, 'square', 0.05, i * 0.09);
            }
        }

        playDiceLand(value) {
            const base = value === 6 ? 660 : 440;
            this._playTone(base, base * 1.25, 0.12, 'triangle', 0.18, 0);
            if (value === 6) {
                this._playTone(880, 1100, 0.18, 'sine', 0.16, 0.08);
            }
        }

        playStep(stepIndex, isBackward) {
            if (isBackward) {
                const freq = Math.max(220, 480 - stepIndex * 35);
                this._playTone(freq, freq * 0.85, 0.085, 'triangle', 0.16, 0);
            } else {
                const freq = 340 + (stepIndex % 8) * 38;
                this._playTone(freq, freq * 1.15, 0.075, 'sine', 0.16, 0);
            }
        }

        playBounce() {
            // Efecto elástico de rebote al golpear la casilla 100
            this._playTone(280, 740, 0.14, 'sine', 0.24, 0);
            this._playTone(740, 320, 0.18, 'triangle', 0.2, 0.12);
        }

        playLadder() {
            this._playSample('ladder', 1600);
            const notes = [523.25, 659.25, 783.99, 1046.5];
            notes.forEach((n, idx) => {
                this._playTone(n, n * 1.03, 0.16, 'triangle', 0.16, idx * 0.08);
            });
        }

        playSnake() {
            // Silbido descendente juguetón
            this._playTone(620, 175, 0.48, 'sawtooth', 0.14, 0);
            this._playTone(480, 130, 0.42, 'sine', 0.16, 0.06);
        }

        playBonus() {
            const notes = [587.33, 739.99, 880, 1174.66];
            notes.forEach((n, idx) => {
                this._playTone(n, n, 0.14, 'sine', 0.18, idx * 0.07);
            });
        }

        playPenalty() {
            this._playTone(392, 349.23, 0.18, 'triangle', 0.2, 0);
            this._playTone(349.23, 261.63, 0.28, 'sawtooth', 0.14, 0.16);
        }

        playReset() {
            this._playSample('portal', 1400);
            this._playTone(540, 110, 0.55, 'sawtooth', 0.15, 0);
            this._playTone(270, 82, 0.55, 'triangle', 0.18, 0.1);
        }

        playVictory() {
            const fanfare = [
                { f: 523.25, d: 0.14, t: 0.00 },
                { f: 659.25, d: 0.14, t: 0.13 },
                { f: 783.99, d: 0.14, t: 0.26 },
                { f: 1046.5, d: 0.36, t: 0.40 },
                { f: 783.99, d: 0.14, t: 0.78 },
                { f: 1046.5, d: 0.55, t: 0.94 }
            ];
            fanfare.forEach((n) => {
                this._playTone(n.f, n.f * 1.01, n.d, 'triangle', 0.22, n.t);
                this._playTone(n.f * 0.5, n.f * 0.5, n.d, 'sine', 0.12, n.t);
            });
        }
    }

    global.EscaleraAudio = new AudioManager();
})(window);
