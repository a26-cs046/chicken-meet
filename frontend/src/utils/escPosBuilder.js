const esc = '\x1B';
const gs = '\x1D';

export const escPosCmd = {
  init: `${esc}@`,
  alignLeft: `${esc}a\x00`,
  alignCenter: `${esc}a\x01`,
  boldOn: `${esc}E\x01`,
  boldOff: `${esc}E\x00`,
  sizeNormal: `${gs}!\x00`,
  sizeDoubleH: `${gs}!\x01`, // Tinggi 2x (lebar normal, tetap muat 32 karakter)
  sizeDoubleHw: `${gs}!\x11`, // Besar 2x2 (lebar 2x, maks 16 karakter per baris)
  feedAndCut: `\n\n\n${gs}V\x41\x03`
};

const receiptWidth = 32;

const unicodeLookalikes = [
  [/[\u2018\u2019\u201A\u2032]/g, "'"],
  [/[\u201C\u201D\u201E\u2033]/g, '"'],
  [/[\u2010-\u2015\u2212]/g, '-'],
  [/\u2026/g, '...'],
  [/\u00A0/g, ' ']
];

/**
 * Membersihkan teks dari pelanggan/menu sebelum masuk struk ESC/POS:
 * - Byte kontrol (0x00-0x1F, 0x7F) dibuang, jadi nama/catatan tidak bisa menyisipkan
 *   perintah printer (ESC/GS: potong kertas, ubah ukuran font, buka laci kas, dll.)
 * - Huruf beraksen jadi huruf biasa (é → e), tanda kutip/strip Unicode jadi ASCII
 * - Emoji & karakter non-ASCII lain dibuang (printer 58mm hanya paham ASCII, sisanya jadi sampah)
 * - Enter/tab jadi spasi, spasi ganda dirapikan
 */
export function sanitizeReceiptText(value, maxLength = Infinity) {
  if (value === null || value === undefined) return '';
  let text = String(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  for (const [pattern, replacement] of unicodeLookalikes) {
    text = text.replace(pattern, replacement);
  }
  return text
    .replace(/[\t\n\r\v\f]+/g, ' ')
    .replace(/[^\x20-\x7E]/g, '')
    .replace(/ {2,}/g, ' ')
    .trim()
    .slice(0, maxLength);
}
const buildLine = (char = '-') => `${char.repeat(receiptWidth)}\n`;

function formatRow(leftText, rightText) {
  const left = String(leftText || '');
  const right = String(rightText || '');
  const maxLeft = receiptWidth - right.length - 1;
  const trimmedLeft = left.length > maxLeft ? left.slice(0, Math.max(0, maxLeft)) : left;
  const spaces = receiptWidth - trimmedLeft.length - right.length;
  return `${trimmedLeft}${' '.repeat(Math.max(1, spaces))}${right}\n`;
}

export function formatReceiptNumber(amount) {
  return Number(amount || 0).toLocaleString('id-ID');
}

function formatCreatedAtLabel(order) {
  const explicit = order.createdAtFormatted || order.created_at_formatted;
  if (explicit) return explicit;

  const rawTime = order.createdAt || order.created_at || '';
  if (!rawTime) return '-';
  if (/^\d{2}:\d{2}:\d{2}$/.test(rawTime)) {
    const today = new Date();
    const dd = String(today.getDate()).padStart(2, '0');
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const yyyy = today.getFullYear();
    return `${dd}/${mm}/${yyyy} ${rawTime}`;
  }
  return String(rawTime);
}

/**
 * Menormalkan objek pesanan (mendukung camelCase frontend maupun snake_case backend/printer)
 * agar tampilan preview thermalReceipt.jsx dan output ESC/POS selalu 100% konsisten.
 */
export function normalizeReceiptOrder(order) {
  if (!order) return null;

  const rawQueue = sanitizeReceiptText(order.queueNumber || order.queue_number || order.id || '')
    .replace(/^#/, '');

  const rawId = sanitizeReceiptText(order.id || rawQueue || '')
    .replace(/^#/, '');

  const orderType = order.orderType || order.order_type || 'TAKE_AWAY';
  const rawTableNumber = order.tableNumber ?? order.table_number ?? null;
  const tableNumber = rawTableNumber === null ? null : sanitizeReceiptText(rawTableNumber) || null;
  const paymentMethod = order.paymentMethod || order.payment_method || 'QRIS';

  const normalizedItems = (order.items || order.orderItems || []).map((item) => {
    const explicitAddons = Array.isArray(item.addons)
      ? item.addons.map((addon) => sanitizeReceiptText(addon)).filter(Boolean)
      : [];
    const riceType = sanitizeReceiptText(
      item.riceType || item.rice_type || item.selectedVariantJson?.riceType || ''
    );
    const derivedAddons = [];
    if (item.addRice) {
      derivedAddons.push(
        riceType && riceType.toLowerCase() !== 'nasi putih' ? riceType : 'Nasi'
      );
    } else if (riceType && riceType.toLowerCase() !== 'nasi putih') {
      derivedAddons.push(riceType);
    }
    const addons = explicitAddons.length > 0 ? explicitAddons : derivedAddons;

    return {
      name: sanitizeReceiptText(item.name || item.menuNameSnapshot) || 'Menu',
      quantity: Number(item.quantity ?? item.qty ?? 1),
      sauce: sanitizeReceiptText(item.sauce) || null,
      addons,
      subtotal: Number(item.subtotal || 0)
    };
  });

  const extractedItems = (
    Array.isArray(order.extracted_note_json?.items)
      ? order.extracted_note_json.items
      : Array.isArray(order.extractedNoteJson?.items)
        ? order.extractedNoteJson.items
        : Array.isArray(order.nlpTags) && order.nlpTags.length > 0
          ? order.nlpTags.map((tag) =>
              typeof tag === 'string' ? tag : `${tag.label}: ${tag.value}`
            )
          : []
  )
    .map((note) => sanitizeReceiptText(note))
    .filter(Boolean);

  const rawNote = sanitizeReceiptText(order.rawNote ?? order.raw_note ?? '', 100);

  const hasValidRawNote = Boolean(rawNote) && !/^[?\W]+$/.test(rawNote);

  const orderTypeLabel =
    orderType === 'TAKE_AWAY'
      ? '** TAKE AWAY **'
      : `** DINE-IN | MEJA ${tableNumber || '-'} **`;

  const paymentLabel =
    paymentMethod === 'QRIS' ? 'QRIS - CEK BUKTI' : 'TUNAI DI KASIR';

  return {
    id: rawId,
    queueNumber: rawQueue,
    orderType,
    orderTypeLabel,
    tableNumber,
    createdAtFormatted: sanitizeReceiptText(formatCreatedAtLabel(order)),
    cashierName: sanitizeReceiptText(order.cashierName || order.cashier_name) || 'Kiki',
    customerName: sanitizeReceiptText(order.customerName || order.customer_name) || '-',
    whatsappNumber: sanitizeReceiptText(
      order.whatsapp || order.whatsappNumber || order.whatsapp_number
    ),
    items: normalizedItems,
    extractedNotes: extractedItems,
    rawNote: hasValidRawNote ? rawNote : '',
    totalPrice: Number(order.totalPrice ?? order.total_price ?? 0),
    paymentMethod,
    paymentLabel
  };
}

export function buildEscPosReceipt(order) {
  const receipt = normalizeReceiptOrder(order);
  if (!receipt) return '';

  let out = '';

  out += escPosCmd.init;

  // 1. HEADER TOKO (Normal Tebal + Normal Biasa)
  out += escPosCmd.alignCenter + escPosCmd.boldOn;
  out += 'WARUNG MERCON\n& CHICKEN MEET\n';
  out += escPosCmd.boldOff;
  out += 'Jl. Warakas V Gg. 2 No.120\n';
  out += 'IG: @chicken.meet\n';
  out += buildLine('=');

  // 2. NOMOR ANTREAN (Besar 2x2) & TIPE ORDER (Tinggi 2x)
  out += escPosCmd.boldOn + escPosCmd.sizeDoubleHw;
  out += `ANTREAN #${receipt.queueNumber}\n`;
  out += escPosCmd.sizeDoubleH;
  out += `${receipt.orderTypeLabel}\n`;
  out += escPosCmd.sizeNormal + escPosCmd.boldOff;
  out += buildLine('-');

  // 3. INFO TRANSAKSI, KASIR & PELANGGAN (Normal)
  out += escPosCmd.alignLeft;
  out += `Waktu : ${receipt.createdAtFormatted}\n`;
  out += `Kasir : ${receipt.cashierName}\n`;
  out += `Nama  : ${receipt.customerName}\n`;
  if (receipt.whatsappNumber) {
    out += `WA    : ${receipt.whatsappNumber}\n`;
  }
  out += `Order : #${receipt.id}\n`;
  out += buildLine('=');

  // 4. DAFTAR MENU (Normal, Add-on Nasi Tebal)
  out += `${escPosCmd.boldOn}PESANAN:\n${escPosCmd.boldOff}`;
  receipt.items.forEach((item) => {
    out += formatRow(`${item.quantity}x ${item.name}`, formatReceiptNumber(item.subtotal));
    if (item.sauce) {
      out += `   + Saus : ${item.sauce}\n`;
    }
    if (item.addons.length > 0) {
      out += escPosCmd.boldOn;
      item.addons.forEach((addon) => {
        out += `   + [+] ${String(addon).toUpperCase()}\n`;
      });
      out += escPosCmd.boldOff;
    }
  });
  out += buildLine('-');

  // 5. CATATAN KHUSUS (Normal Tebal, tanpa label NLP)
  if (receipt.extractedNotes.length > 0) {
    out += `${escPosCmd.boldOn}*** CATATAN KHUSUS ***\n`;
    receipt.extractedNotes.forEach((note) => {
      out += `- ${note}\n`;
    });
    out += escPosCmd.boldOff + buildLine('-');
  } else if (receipt.rawNote) {
    out += `${escPosCmd.boldOn}*** CATATAN KHUSUS ***\n`;
    out += `${receipt.rawNote}\n`;
    out += escPosCmd.boldOff + buildLine('-');
  }

  // 6. TOTAL (Tinggi 2x Tebal) & PEMBAYARAN (Normal Tebal)
  out += escPosCmd.boldOn + escPosCmd.sizeDoubleH;
  out += formatRow('TOTAL', `Rp ${formatReceiptNumber(receipt.totalPrice)}`);
  out += escPosCmd.sizeNormal;
  out += `Bayar : ${receipt.paymentLabel}\n`;
  out += escPosCmd.boldOff + buildLine('=');

  // 7. FOOTER (Normal)
  out += escPosCmd.alignCenter;
  out += 'Terima kasih telah memesan!\n';
  out += 'Harap simpan nomor ini\n';
  out += escPosCmd.feedAndCut;

  return out;
}

export function buildEscPosReceiptText(order) {
  return buildEscPosReceipt(order);
}

export function buildRawBtIntentUrl(receiptPayload) {
  const encoded = btoa(unescape(encodeURIComponent(receiptPayload)));
  return `rawbt:base64,${encoded}`;
}
