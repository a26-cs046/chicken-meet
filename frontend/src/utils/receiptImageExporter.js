import { formatReceiptNumber, normalizeReceiptOrder } from './escPosBuilder';

const receiptCharWidth = 32;
const doubleDivider = '='.repeat(receiptCharWidth);
const singleDivider = '-'.repeat(receiptCharWidth);

function wrapTextLines(text, maxChars) {
  const raw = String(text || '').trim();
  if (!raw) return [];
  if (raw.length <= maxChars) return [raw];

  const words = raw.split(/\s+/);
  const lines = [];
  let current = '';

  words.forEach((word) => {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  });
  if (current) lines.push(current);
  return lines;
}

function buildDrawCommands(receipt) {
  const cmds = [];
  const pushSpacer = (h = 6) => cmds.push({ type: 'spacer', height: h });
  const pushDivider = (text) =>
    cmds.push({
      type: 'text',
      text,
      align: 'center',
      size: 16,
      weight: 700,
      lineHeight: 20
    });

  // 1. HEADER TOKO
  cmds.push({ type: 'text', text: 'WARUNG MERCON', align: 'center', size: 19, weight: 800, lineHeight: 24 });
  cmds.push({ type: 'text', text: '& CHICKEN MEET', align: 'center', size: 19, weight: 800, lineHeight: 24 });
  cmds.push({ type: 'text', text: 'Jl. Warakas V Gg. 2 No.120', align: 'center', size: 16, weight: 600, lineHeight: 22 });
  cmds.push({ type: 'text', text: 'IG: @chicken.meet', align: 'center', size: 16, weight: 600, lineHeight: 22 });
  pushSpacer(4);
  pushDivider(doubleDivider);

  // 2. NOMOR ANTREAN & TIPE ORDER
  pushSpacer(4);
  cmds.push({
    type: 'text',
    text: `ANTREAN #${receipt.queueNumber}`,
    align: 'center',
    size: 28,
    weight: 800,
    lineHeight: 36
  });
  cmds.push({
    type: 'text',
    text: receipt.orderTypeLabel,
    align: 'center',
    size: 17,
    weight: 800,
    scaleY: 1.25,
    lineHeight: 28
  });
  pushSpacer(4);
  pushDivider(singleDivider);

  // 3. INFO TRANSAKSI, KASIR & PELANGGAN
  cmds.push({ type: 'text', text: `Waktu : ${receipt.createdAtFormatted}`, align: 'left', size: 15, weight: 600, lineHeight: 22 });
  cmds.push({ type: 'text', text: `Kasir : ${receipt.cashierName}`, align: 'left', size: 15, weight: 600, lineHeight: 22 });
  cmds.push({ type: 'text', text: `Nama  : ${receipt.customerName}`, align: 'left', size: 15, weight: 600, lineHeight: 22 });
  if (receipt.whatsappNumber) {
    cmds.push({ type: 'text', text: `WA    : ${receipt.whatsappNumber}`, align: 'left', size: 15, weight: 600, lineHeight: 22 });
  }
  cmds.push({ type: 'text', text: `Order : #${receipt.id}`, align: 'left', size: 15, weight: 600, lineHeight: 22 });
  pushSpacer(4);
  pushDivider(doubleDivider);

  // 4. DAFTAR MENU
  cmds.push({ type: 'text', text: 'PESANAN:', align: 'left', size: 16, weight: 800, lineHeight: 24 });
  receipt.items.forEach((item) => {
    const rightPrice = formatReceiptNumber(item.subtotal);
    const leftLabel = `${item.quantity}x ${item.name}`;
    const maxLeftChars = Math.max(12, receiptCharWidth - rightPrice.length - 2);
    const wrappedName = wrapTextLines(leftLabel, maxLeftChars);

    wrappedName.forEach((lineText, idx) => {
      cmds.push({
        type: 'row',
        left: lineText,
        right: idx === 0 ? rightPrice : '',
        size: 15,
        weight: 600,
        lineHeight: 22
      });
    });

    if (item.sauce) {
      cmds.push({
        type: 'text',
        text: `   + Saus : ${item.sauce}`,
        align: 'left',
        size: 15,
        weight: 600,
        lineHeight: 21
      });
    }

    if (item.addons.length > 0) {
      item.addons.forEach((addon) => {
        cmds.push({
          type: 'text',
          text: `   + [+] ${String(addon).toUpperCase()}`,
          align: 'left',
          size: 15,
          weight: 800,
          lineHeight: 21
        });
      });
    }
    pushSpacer(4);
  });
  pushDivider(singleDivider);

  // 5. CATATAN KHUSUS (Tebal, tanpa label NLP)
  if (receipt.extractedNotes.length > 0) {
    cmds.push({ type: 'text', text: '*** CATATAN KHUSUS ***', align: 'left', size: 16, weight: 800, lineHeight: 24 });
    receipt.extractedNotes.forEach((note) => {
      wrapTextLines(`- ${note}`, receiptCharWidth).forEach((lineText) => {
        cmds.push({ type: 'text', text: lineText, align: 'left', size: 15, weight: 800, lineHeight: 22 });
      });
    });
    pushSpacer(4);
    pushDivider(singleDivider);
  } else if (receipt.rawNote) {
    cmds.push({ type: 'text', text: '*** CATATAN KHUSUS ***', align: 'left', size: 16, weight: 800, lineHeight: 24 });
    wrapTextLines(receipt.rawNote, receiptCharWidth).forEach((lineText) => {
      cmds.push({ type: 'text', text: lineText, align: 'left', size: 15, weight: 800, lineHeight: 22 });
    });
    pushSpacer(4);
    pushDivider(singleDivider);
  }

  // 6. TOTAL & PEMBAYARAN
  pushSpacer(2);
  cmds.push({
    type: 'row',
    left: 'TOTAL',
    right: `Rp ${formatReceiptNumber(receipt.totalPrice)}`,
    size: 19,
    weight: 800,
    scaleY: 1.25,
    lineHeight: 30
  });
  cmds.push({
    type: 'text',
    text: `Bayar : ${receipt.paymentLabel}`,
    align: 'left',
    size: 16,
    weight: 800,
    lineHeight: 24
  });
  pushSpacer(4);
  pushDivider(doubleDivider);

  // 7. FOOTER
  pushSpacer(4);
  cmds.push({ type: 'text', text: 'Terima kasih telah memesan!', align: 'center', size: 15, weight: 600, lineHeight: 22 });
  cmds.push({ type: 'text', text: 'Harap simpan nomor ini', align: 'center', size: 15, weight: 600, lineHeight: 22 });

  return cmds;
}

/**
 * Menghasilkan PNG thermal 58mm murni (lebar standar 384px @ 203 DPI, latar putih polos #FFFFFF,
 * teks hitam pekat #000000 tanpa border/shadow/efek kertas sobek) siap langsung dicetak ke printer.
 */
export async function saveReceiptAsImage(order) {
  const receipt = normalizeReceiptOrder(order);
  if (!receipt) {
    throw new Error('Data struk tidak tersedia.');
  }

  if (document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Lanjutkan dengan fallback monospace
    }
  }

  const commands = buildDrawCommands(receipt);
  const thermalWidth = 384; // Lebar standar dot thermal printer 58mm (203 DPI)
  const padX = 14;
  const padTop = 16;
  const padBottom = 24;

  const contentHeight = commands.reduce(
    (sum, cmd) => sum + (cmd.type === 'spacer' ? cmd.height : cmd.lineHeight),
    0
  );
  const totalHeight = padTop + contentHeight + padBottom;

  const canvas = document.createElement('canvas');
  canvas.width = thermalWidth;
  canvas.height = totalHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser tidak mendukung pembuatan gambar canvas.');
  }

  // Full background putih polos tanpa border atau shadow
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, thermalWidth, totalHeight);

  const fontFamily = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  const leftX = padX;
  const rightX = thermalWidth - padX;
  const centerX = thermalWidth / 2;

  let cursorY = padTop;

  commands.forEach((cmd) => {
    if (cmd.type === 'spacer') {
      cursorY += cmd.height;
      return;
    }

    const scaleY = cmd.scaleY || 1;
    ctx.save();
    ctx.fillStyle = '#000000';
    ctx.font = `${cmd.weight || 600} ${cmd.size || 15}px ${fontFamily}`;
    ctx.textBaseline = 'top';

    if (scaleY !== 1) {
      ctx.translate(0, cursorY);
      ctx.scale(1, scaleY);
    }
    const drawY = scaleY !== 1 ? 0 : cursorY;

    if (cmd.type === 'row') {
      ctx.textAlign = 'left';
      ctx.fillText(cmd.left, leftX, drawY);
      if (cmd.right) {
        ctx.textAlign = 'right';
        ctx.fillText(cmd.right, rightX, drawY);
      }
    } else if (cmd.align === 'center') {
      ctx.textAlign = 'center';
      ctx.fillText(cmd.text, centerX, drawY);
    } else {
      ctx.textAlign = 'left';
      ctx.fillText(cmd.text, leftX, drawY);
    }

    ctx.restore();
    cursorY += cmd.lineHeight;
  });

  const fileName = `struk-${receipt.queueNumber || receipt.id}.png`;
  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  return fileName;
}
