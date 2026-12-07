import { useCallback, useRef } from 'react';

/**
 * Menghasilkan notifikasi bunyi lembut memakai Web Audio API (tanpa file audio eksternal)
 * untuk memberi tahu staf kasir/dapur saat pesanan baru masuk di Dashboard Admin.
 */
export function useOrderAlertSound() {
  const audioContextRef = useRef(null);

  const playOrderChime = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      if (!audioContextRef.current) {
        audioContextRef.current = new AudioCtx();
      }
      const ctx = audioContextRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      const now = ctx.currentTime;
      const notes = [880, 1174.66]; // Nada A5 -> D6 yang jelas tapi nyaman

      notes.forEach((frequency, index) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(frequency, now + index * 0.14);

        gain.gain.setValueAtTime(0.001, now + index * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.12, now + index * 0.14 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + index * 0.14 + 0.22);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + index * 0.14);
        osc.stop(now + index * 0.14 + 0.24);
      });
    } catch {
      // Abaikan jika browser memblokir autoplay audio sebelum interaksi
    }
  }, []);

  return { playOrderChime };
}
