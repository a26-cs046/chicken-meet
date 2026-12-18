import { escPosStringToBytes } from './escPosBytes.js';

export const defaultRawBtWsUrl =
  import.meta.env?.VITE_RAWBT_WS_URL || 'ws://127.0.0.1:40213/';

/**
 * Jalur cadangan: kirim byte ESC/POS ke server WebSocket lokal aplikasi RawBT di HP Android
 * (ws://127.0.0.1:40213/). Zero-touch, tapi butuh RawBT terpasang & server lokalnya aktif.
 */
export class RawBtWebSocketTransport {
  /**
   * @param {{ wsUrl?: string, timeoutMs?: number }} [options]
   */
  constructor({ wsUrl = defaultRawBtWsUrl, timeoutMs = 5000 } = {}) {
    this.wsUrl = wsUrl;
    this.timeoutMs = timeoutMs;
  }

  /** Cek apakah server WebSocket RawBT bisa dihubungi. Tidak pernah reject. */
  testConnection(timeoutMs = 2500) {
    const { wsUrl } = this;

    return new Promise((resolve) => {
      if (typeof WebSocket === 'undefined') {
        resolve({ connected: false, error: 'Browser tidak mendukung WebSocket.' });
        return;
      }

      let settled = false;
      let socket = null;

      const finish = (result) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (socket && socket.readyState === WebSocket.OPEN) {
          try {
            socket.close(1000, 'Ping selesai');
          } catch {
            // Abaikan error penutupan
          }
        }
        resolve(result);
      };

      const timer = setTimeout(() => {
        finish({
          connected: false,
          error: `Timeout koneksi ke ${wsUrl}. Pastikan RawBT WebSocket Server aktif.`
        });
      }, timeoutMs);

      try {
        socket = new WebSocket(wsUrl);
        socket.binaryType = 'arraybuffer';
        socket.onopen = () => {
          finish({ connected: true, error: null });
        };
        socket.onerror = () => {
          finish({
            connected: false,
            error: `Tidak dapat terhubung ke ${wsUrl}. Pastikan RawBT WebSocket aktif di HP Android.`
          });
        };
      } catch (error) {
        finish({
          connected: false,
          error: error?.message || 'Gagal membuka koneksi WebSocket RawBT.'
        });
      }
    });
  }

  /** Kirim struk tanpa popup dan tanpa keluar dari tab Chrome. */
  print(escPosPayload) {
    const { wsUrl, timeoutMs } = this;

    return new Promise((resolve, reject) => {
      if (typeof WebSocket === 'undefined') {
        reject(new Error('Browser tidak mendukung WebSocket.'));
        return;
      }

      let settled = false;
      let socket = null;
      const startedAt = performance.now();

      const finishSuccess = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        const durationSec = Number(((performance.now() - startedAt) / 1000).toFixed(1));
        resolve({ ok: true, transport: 'websocket', durationSec: Math.max(0.2, durationSec) });
      };

      const finishError = (message) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (socket) {
          try {
            socket.close();
          } catch {
            // Abaikan error penutupan
          }
        }
        reject(new Error(message));
      };

      const timer = setTimeout(() => {
        finishError(`Koneksi ke RawBT WebSocket (${wsUrl}) timeout.`);
      }, timeoutMs);

      try {
        socket = new WebSocket(wsUrl);
        socket.binaryType = 'arraybuffer';

        socket.onopen = () => {
          try {
            socket.send(escPosStringToBytes(escPosPayload));
            setTimeout(() => {
              try {
                socket.close(1000, 'Work complete');
              } catch {
                // Abaikan error penutupan
              }
              finishSuccess();
            }, 180);
          } catch (sendError) {
            finishError(sendError?.message || 'Gagal mengirim byte ESC/POS ke RawBT.');
          }
        };

        socket.onerror = () => {
          finishError(
            `Gagal terhubung ke RawBT WebSocket (${wsUrl}). Pastikan server lokal RawBT aktif.`
          );
        };
      } catch (initError) {
        finishError(initError?.message || 'Gagal menginisialisasi WebSocket RawBT.');
      }
    });
  }
}
