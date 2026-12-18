/**
 * Mengonversi string perintah ESC/POS (termasuk byte kontrol 0x1B / 0x1D / 0x00)
 * menjadi Uint8Array biner murni untuk dikirim ke printer (Bluetooth / RawBT WebSocket).
 */
export function escPosStringToBytes(escPosPayload) {
  const source = String(escPosPayload || '');
  const bytes = new Uint8Array(source.length);
  for (let i = 0; i < source.length; i += 1) {
    bytes[i] = source.charCodeAt(i) & 0xff;
  }
  return bytes;
}
