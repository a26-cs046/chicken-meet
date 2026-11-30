export function formatRupiah(amount) {
  return `Rp${Number(amount || 0).toLocaleString('id-ID')}`;
}

export function formatTimeNow() {
  const now = new Date();
  return now.toTimeString().slice(0, 8);
}

export function formatDurationLabel(duration) {
  return String(duration ?? 2.3).replace('.', ',');
}

export function generateIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `idemp-${crypto.randomUUID()}`;
  }
  return `idemp-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
