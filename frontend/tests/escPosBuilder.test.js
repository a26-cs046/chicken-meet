import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEscPosReceipt,
  escPosCmd,
  normalizeReceiptOrder,
  sanitizeReceiptText
} from '../src/utils/escPosBuilder.js';

const esc = '\x1B';
const gs = '\x1D';

const baseOrder = {
  id: 'ord-1',
  queueNumber: 'A001',
  orderType: 'TAKE_AWAY',
  paymentMethod: 'QRIS',
  customerName: 'Budi',
  totalPrice: 15000,
  items: [{ name: 'Ayam Geprek', quantity: 1, subtotal: 15000 }]
};

// Perintah ESC/POS yang sah dari builder (init, align, bold, size, cut) dibuang dulu,
// sisanya tidak boleh mengandung byte kontrol selain newline.
function stripBuilderCommands(payload) {
  let rest = payload;
  for (const command of Object.values(escPosCmd)) {
    rest = rest.split(command).join('');
  }
  return rest;
}

test('sanitizeReceiptText strips ESC/GS and other control bytes', () => {
  assert.equal(sanitizeReceiptText(`Budi${esc}@${gs}V\x41\x00\x07`), 'Budi@VA');
});

test('sanitizeReceiptText converts accents and Unicode punctuation to ASCII and drops emoji', () => {
  assert.equal(
    sanitizeReceiptText('José “Ganteng” — lapar… 🍗'),
    'Jose "Ganteng" - lapar...'
  );
});

test('sanitizeReceiptText flattens newlines/tabs, trims, and applies max length', () => {
  assert.equal(sanitizeReceiptText('  pedas\n\nbanget\tya  '), 'pedas banget ya');
  assert.equal(sanitizeReceiptText('x'.repeat(150), 100).length, 100);
  assert.equal(sanitizeReceiptText(null), '');
  assert.equal(sanitizeReceiptText(undefined), '');
});

test('customer text cannot inject printer commands into the receipt', () => {
  const payload = buildEscPosReceipt({
    ...baseOrder,
    customerName: `Budi${gs}V\x41\x03`, // perintah potong kertas
    whatsappNumber: `0812${esc}p\x00\x19\xFA`, // perintah buka laci kas
    rawNote: `tanpa sambal${gs}!\x11BESAR`, // perintah font 2x2
    tableNumber: `5${esc}@`,
    items: [
      {
        name: `Ayam${esc}E\x01`,
        quantity: 1,
        subtotal: 15000,
        sauce: `Mercon${esc}d\x05`,
        addons: [`Nasi${gs}V\x00`]
      }
    ],
    nlpTags: [`level 5${esc}a\x01`]
  });

  const leftover = stripBuilderCommands(payload);
  // eslint-disable-next-line no-control-regex -- memang mencari byte kontrol yang tersisa
  assert.doesNotMatch(leftover, /[\x00-\x09\x0B-\x1F\x7F]/);
  assert.match(payload, /Nama {2}: BudiVA/);
});

test('emoji in the note does not break the 32-column layout', () => {
  const receipt = normalizeReceiptOrder({ ...baseOrder, rawNote: '🔥🔥 extra pedas 🔥' });
  assert.equal(receipt.rawNote, 'extra pedas');
});

test('a note that becomes empty after sanitizing is not printed', () => {
  const receipt = normalizeReceiptOrder({ ...baseOrder, rawNote: '🍗🍗🍗' });
  assert.equal(receipt.rawNote, '');
  assert.doesNotMatch(buildEscPosReceipt({ ...baseOrder, rawNote: '🍗🍗🍗' }), /CATATAN KHUSUS/);
});

test('normal receipts are unchanged', () => {
  const receipt = normalizeReceiptOrder({
    ...baseOrder,
    orderType: 'DINE_IN',
    tableNumber: 7,
    rawNote: 'Sambal dipisah ya'
  });
  assert.equal(receipt.customerName, 'Budi');
  assert.equal(receipt.orderTypeLabel, '** DINE-IN | MEJA 7 **');
  assert.equal(receipt.rawNote, 'Sambal dipisah ya');
  assert.equal(receipt.items[0].name, 'Ayam Geprek');
});
