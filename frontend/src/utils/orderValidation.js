export const maxNoteLength = 100;
export const maxProofSizeBytes = 5 * 1024 * 1024; // 5 MB
export const allowedProofMimeTypes = ['image/jpeg', 'image/png', 'image/webp'];

export function validateQrisProofFile(file) {
  if (!file) {
    return { valid: false, message: 'Silakan pilih file gambar bukti pembayaran QRIS.' };
  }

  if (!allowedProofMimeTypes.includes(file.type)) {
    return {
      valid: false,
      message: 'Format file tidak didukung. Gunakan gambar JPG, PNG, atau WEBP.'
    };
  }

  if (file.size > maxProofSizeBytes) {
    return {
      valid: false,
      message: 'Ukuran file maksimal 5 MB agar proses unggah tetap cepat.'
    };
  }

  return { valid: true, message: null };
}

export function validateCheckoutForm(formState, cartItems = []) {
  const errors = {};

  if (!Array.isArray(cartItems) || cartItems.length === 0) {
    errors.cart = 'Keranjang masih kosong, silakan pilih menu terlebih dahulu.';
    return { isValid: false, errors };
  }

  if (!String(formState.name || '').trim()) {
    errors.name = 'Nama pemesan wajib diisi.';
  }

  const isTakeAway = formState.orderType === 'TAKE_AWAY';
  const hasQrisProof = Boolean(formState.qrisProofName);

  if (isTakeAway) {
    const digitsOnly = String(formState.whatsapp || '').replace(/\D/g, '');
    if (!digitsOnly || digitsOnly.length < 9) {
      errors.whatsapp = 'Nomor WhatsApp wajib diisi untuk pesanan Take Away (min. 9 digit).';
    }
    if (formState.paymentMethod !== 'QRIS') {
      errors.paymentMethod = 'Pesanan Take Away hanya menerima pembayaran melalui QRIS.';
    }
    if (!hasQrisProof) {
      errors.qris = 'Silakan unggah bukti pembayaran QRIS terlebih dahulu.';
    }
  } else {
    if (formState.paymentMethod === 'CASH' && !String(formState.tableNumber || '').trim()) {
      errors.tableNumber = 'Nomor Meja wajib diisi untuk Dine-In Bayar di Kasir.';
    }
    if (formState.paymentMethod === 'QRIS' && !hasQrisProof) {
      errors.qris = 'Silakan unggah bukti pembayaran QRIS terlebih dahulu.';
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors
  };
}

function parseClockSeconds(timeString) {
  if (!timeString) return null;
  if (/^\d{2}:\d{2}:\d{2}$/.test(timeString)) {
    const [hours, minutes, seconds] = timeString.split(':').map(Number);
    return hours * 3600 + minutes * 60 + seconds;
  }
  const timestamp = Date.parse(timeString);
  return Number.isNaN(timestamp) ? null : Math.floor(timestamp / 1000);
}

/**
 * Validasi urutan logis timestamp sesuai SRS FR-10:
 * Menandai anomali apabila completedAt < createdAt atau printedAt < queuedAt/createdAt.
 */
export function detectTimestampAnomaly(order) {
  if (!order) return false;
  if (order.isTimestampAnomaly === true) return true;

  const createdSec = parseClockSeconds(order.createdAt);
  const queuedSec = parseClockSeconds(order.queuedAt || order.createdAt);
  const printedSec = parseClockSeconds(order.printedAt);
  const completedSec = parseClockSeconds(order.completedAt);

  if (createdSec !== null && completedSec !== null && completedSec < createdSec) {
    return true;
  }
  if (queuedSec !== null && printedSec !== null && printedSec < queuedSec) {
    return true;
  }
  return false;
}
