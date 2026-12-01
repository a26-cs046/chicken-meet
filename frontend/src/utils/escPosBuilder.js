import { formatDurationLabel, formatRupiah } from './formatUtils.js';

const lineWidth = 32;

function padRow(leftText, rightText) {
  const left = String(leftText || '');
  const right = String(rightText || '');
  const spaceCount = Math.max(1, lineWidth - left.length - right.length);
  return `${left}${' '.repeat(spaceCount)}${right}`;
}

function centerText(text) {
  const clean = String(text || '');
  if (clean.length >= lineWidth) return clean.slice(0, lineWidth);
  const leftPad = Math.floor((lineWidth - clean.length) / 2);
  return `${' '.repeat(leftPad)}${clean}`;
}

export function buildEscPosReceiptText(order) {
  if (!order) return '';

  const divider = '-'.repeat(lineWidth);
  const lines = [
    centerText('WARUNG MERCON &'),
    centerText('CHICKEN MEET'),
    centerText('Jl. Warakas V Gg.2 No.120, Jakut'),
    centerText('IG: @chicken.meet'),
    divider,
    centerText('NOMOR ANTREAN'),
    centerText(order.queueNumber),
    centerText(
      order.orderType === 'TAKE_AWAY'
        ? '[ TAKE AWAY ]'
        : `[ DINE-IN${order.tableNumber ? ` - MEJA ${order.tableNumber.toUpperCase()}` : ''} ]`
    ),
    divider,
    padRow('PEMESAN:', order.customerName),
    ...(order.whatsapp ? [padRow('WA     :', order.whatsapp)] : []),
    padRow('WAKTU  :', `${order.createdAt} WIB`),
    divider
  ];

  order.items.forEach((item) => {
    lines.push(padRow(`${item.qty}x ${item.name}`, Number(item.subtotal).toLocaleString('id-ID')));
    if (item.sauce) {
      lines.push(`   - Saus: ${item.sauce}`);
    }
    if (item.addRice) {
      lines.push('   - + NASI');
    }
  });

  lines.push(divider);

  if (order.nlpTags && order.nlpTags.length > 0) {
    lines.push(centerText('*** CATATAN KHUSUS (NLP) ***'));
    order.nlpTags.forEach((tag) => {
      lines.push(`> ${tag.label.toUpperCase()}: ${tag.value.toUpperCase()}`);
    });
    if (order.rawNote) {
      lines.push(`Note: "${order.rawNote}"`);
    }
    lines.push(divider);
  }

  lines.push(padRow('TOTAL', formatRupiah(order.totalPrice)));
  lines.push(
    padRow('BAYAR:', order.paymentMethod === 'QRIS' ? 'QRIS (LUNAS)' : 'BAYAR DI KASIR')
  );
  lines.push(divider);
  lines.push(
    centerText(
      order.printStatus === 'PRINTED'
        ? `TERCETAK OTOMATIS (${formatDurationLabel(order.printDuration)} dtk)`
        : `STATUS: ${order.printStatus}`
    )
  );
  lines.push(centerText('Zero-Touch Auto-Print 58mm'));
  lines.push(centerText('-- TERIMA KASIH --'));

  return `${lines.join('\n')}\n\n\n`;
}

export function buildRawBtIntentUrl(receiptText) {
  const encoded = btoa(unescape(encodeURIComponent(receiptText)));
  return `rawbt:base64,${encoded}`;
}
