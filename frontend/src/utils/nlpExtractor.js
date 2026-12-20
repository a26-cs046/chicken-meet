export function extractNlpNote(rawText) {
  const cleaned = String(rawText || '').trim().slice(0, 100);
  if (!cleaned || /^[^a-zA-Z0-9]+$/.test(cleaned)) {
    return [];
  }

  const lower = cleaned.toLowerCase();
  const tags = [];

  if (/ayam\w*\s*(nya\s*)?(di)?pisah/.test(lower) || /pisah\s*ayam/.test(lower)) {
    tags.push({ label: 'Ayam', value: 'Dipisah' });
  }
  if (
    /(saus|saos|sambal|sambel)\w*\s*(nya\s*)?(di)?pisah/.test(lower) ||
    /pisah\s*(saus|sambal)/.test(lower)
  ) {
    tags.push({ label: 'Saus', value: 'Dipisah' });
  }
  if (/nasi\w*\s*(nya\s*)?(di)?pisah/.test(lower)) {
    tags.push({ label: 'Nasi', value: 'Dipisah' });
  }
  if (/(tanpa|ga\s*pake|gak\s*pake|tidak\s*pakai|no)\s*daun\s*jeruk/.test(lower)) {
    tags.push({ label: 'Tanpa', value: 'Daun Jeruk' });
  }
  if (/(tanpa|ga\s*pake|gak\s*pake|no)\s*(sambal|sambel|saus)/.test(lower)) {
    tags.push({ label: 'Tanpa', value: 'Sambal' });
  }
  if (
    /(jangan|jgn|tidak|gak|ga)\s*(terlalu\s*)?(pedas|pedes)/.test(lower) ||
    /pedas\s*sedang/.test(lower)
  ) {
    tags.push({ label: 'Level', value: 'Tidak Terlalu Pedas' });
  } else if (
    /(ekstra|extra|super|banget)\s*(pedas|pedes)/.test(lower) ||
    /(pedas|pedes)\s*(banget|ekstra|extra)/.test(lower)
  ) {
    tags.push({ label: 'Level', value: 'Ekstra Pedas' });
  }
  if (/es\s*(nya\s*)?(sedikit|dikit)/.test(lower) || /less\s*ice/.test(lower)) {
    tags.push({ label: 'Es', value: 'Sedikit' });
  }
  if (/nasi\s*(setengah|1\/2)/.test(lower)) {
    tags.push({ label: 'Nasi', value: 'Setengah Porsi' });
  }

  if (tags.length === 0) {
    const parts = cleaned
      .split(/[,;.]+/)
      .map((segment) => segment.trim())
      .filter(Boolean)
      .slice(0, 3);
    parts.forEach((part) => {
      const capitalized = part.charAt(0).toUpperCase() + part.slice(1);
      tags.push({ label: 'Request', value: capitalized.slice(0, 26) });
    });
  }

  return tags;
}
