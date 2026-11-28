/**
 * Controlador ligero para la portada (index.html) y la página de ayuda (ayuda.html).
 */
(function (global) {
    'use strict';

    document.addEventListener('DOMContentLoaded', () => {
        const audio = global.EscaleraAudio;
        if (!audio) return;

        const musicBtn = document.getElementById('home-music-btn');
        const updateBtn = (state) => {
            if (!musicBtn) return;
            const active = state.musicEnabled && state.isPlayingMusic;
            musicBtn.classList.toggle('is-muted', !active);
            const icon = musicBtn.querySelector('.audio-icon');
            const label = musicBtn.querySelector('.audio-label');
            if (icon) icon.textContent = active ? '🎵' : '🔇';
            if (label) label.textContent = active ? 'Música ON' : 'Música OFF';
        };

        audio.onChange(updateBtn);
        updateBtn(audio.getState());

        if (musicBtn) {
            musicBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                audio.toggleMusic();
            });
        }

        // Desbloquear audio respetando políticas del navegador tras el primer clic
        const unlockOnce = () => {
            audio.unlock();
            document.removeEventListener('pointerdown', unlockOnce);
        };
        document.addEventListener('pointerdown', unlockOnce, { once: true });

        document.querySelectorAll('.boton-jugar, .boton-secundario').forEach((btn) => {
            btn.addEventListener('click', () => audio.playClick());
        });
    });
})(window);
