import { buildEscPosReceipt, buildRawBtIntentUrl } from './escPosBuilder.js';

export const defaultRawBtWsUrl =
  import.meta.env?.VITE_RAWBT_WS_URL || 'ws://127.0.0.1:40213/';

/**
 * Mengonversi string perintah ESC/POS (termasuk byte kontrol 0x1B / 0x1D / 0x00)
 * menjadi Uint8Array biner murni untuk dikirim ke RawBT WebSocket Server.
 */
export function escPosStringToBytes(escPosPayload) {
  const source = String(escPosPayload || '');
  const bytes = new Uint8Array(source.length);
  for (let i = 0; i < source.length; i += 1) {
    bytes[i] = source.charCodeAt(i) & 0xff;
  }
  return bytes;
}

/**
 * Mengecek apakah RawBT Local WebSocket Server aktif pada alamat yang dikonfigurasi.
 */
export function testRawBtWebSocket(wsUrl = defaultRawBtWsUrl, timeoutMs = 2500) {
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
      window.clearTimeout(timer);
      if (socket && socket.readyState === WebSocket.OPEN) {
        try {
          socket.close(1000, 'Ping selesai');
        } catch {
          // Abaikan error penutupan
        }
      }
      resolve(result);
    };

    const timer = window.setTimeout(() => {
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

/**
 * Mengirim perintah biner ESC/POS langsung ke RawBT WebSocket Server (ws://127.0.0.1:40213/)
 * tanpa membuka popup atau keluar dari tab Chrome (Zero-Touch Auto-Print).
 */
export function sendEscPosViaWebSocket(
  escPosPayload,
  wsUrl = defaultRawBtWsUrl,
  timeoutMs = 5000
) {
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
      window.clearTimeout(timer);
      const durationSec = Number(((performance.now() - startedAt) / 1000).toFixed(1));
      resolve({ ok: true, transport: 'websocket', durationSec: Math.max(0.2, durationSec) });
    };

    const finishError = (message) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (socket) {
        try {
          socket.close();
        } catch {
          // Abaikan error penutupan
        }
      }
      reject(new Error(message));
    };

    const timer = window.setTimeout(() => {
      finishError(`Koneksi ke RawBT WebSocket (${wsUrl}) timeout.`);
    }, timeoutMs);

    try {
      socket = new WebSocket(wsUrl);
      socket.binaryType = 'arraybuffer';

      socket.onopen = () => {
        try {
          const binaryBytes = escPosStringToBytes(escPosPayload);
          socket.send(binaryBytes);
          window.setTimeout(() => {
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

/**
 * Mengirim perintah ESC/POS melalui URL Intent rawbt:base64,... (standar RawBT Android).
 */
export function sendEscPosViaIntent(escPosPayload) {
  const intentUrl = buildRawBtIntentUrl(escPosPayload);
  window.location.href = intentUrl;
  return { ok: true, transport: 'intent', durationSec: 1.2 };
}

/**
 * Dispatcher terpadu pengiriman struk ke RawBT:
 * - 'websocket' : Zero-touch via ws://127.0.0.1:40213/
 * - 'intent'    : URL scheme rawbt:base64,...
 * - 'simulation': Simulasi UI lokal (tanpa hardware fisik)
 */
export async function sendReceiptToRawBt(
  order,
  { transportMode = 'websocket', wsUrl = defaultRawBtWsUrl } = {}
) {
  const escPosPayload = buildEscPosReceipt(order);
  if (!escPosPayload) {
    throw new Error('Payload struk ESC/POS kosong.');
  }

  if (transportMode === 'simulation') {
    await new Promise((resolve) => window.setTimeout(resolve, 1400));
    return { ok: true, transport: 'simulation', durationSec: 1.4 };
  }

  if (transportMode === 'intent') {
    return sendEscPosViaIntent(escPosPayload);
  }

  return sendEscPosViaWebSocket(escPosPayload, wsUrl);
}
