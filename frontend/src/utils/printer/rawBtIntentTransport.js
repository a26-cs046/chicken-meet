import { buildRawBtIntentUrl } from '../escPosBuilder.js';

/**
 * Jalur cadangan: buka URL rawbt:base64,... agar aplikasi RawBT yang mencetak.
 * Biasanya butuh tap per struk, jadi tidak zero-touch. "PRINTED" di sini hanya berarti
 * struk sudah diserahkan ke RawBT.
 */
export class RawBtIntentTransport {
  print(escPosPayload) {
    globalThis.location.href = buildRawBtIntentUrl(escPosPayload);
    return { ok: true, transport: 'intent', durationSec: 1.2 };
  }
}
