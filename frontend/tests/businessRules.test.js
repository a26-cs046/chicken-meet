import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectTimestampAnomaly,
  validateCheckoutForm,
  validateQrisProofFile
} from '../src/utils/orderValidation.js';
import { filterMenuItems } from '../src/utils/fuzzySearch.js';
import { extractNlpNote } from '../src/utils/nlpExtractor.js';
import { menuItems } from '../src/utils/menuCatalog.js';
import {
  extractMenuListFromResponse,
  mapMenuFromApi,
  mapOrderFromApi,
  mapOrderToCreatePayload
} from '../src/services/apiMapper.js';
import { buildEscPosReceipt, escPosCmd } from '../src/utils/escPosBuilder.js';
import { escPosStringToBytes } from '../src/utils/rawBtBridge.js';

const sampleCart = [
  {
    uid: 'M06||rice',
    menuId: 'M06',
    name: 'Sayap Mercon (3 Sayap)',
    category: 'Sayap Mercon',
    basePrice: 24000,
    sauce: null,
    addRice: true,
    qty: 1
  }
];

test('AC-04: menolak checkout saat keranjang kosong', () => {
  const result = validateCheckoutForm(
    {
      name: 'Raka',
      orderType: 'TAKE_AWAY',
      whatsapp: '081234567890',
      paymentMethod: 'QRIS',
      qrisProofName: 'bukti.jpg'
    },
    []
  );
  assert.equal(result.isValid, false);
  assert.match(result.errors.cart, /Keranjang masih kosong/i);
});

test('AC-02 & AC-03: Take Away wajib WhatsApp, terkunci QRIS, dan wajib bukti bayar', () => {
  const missingWa = validateCheckoutForm(
    {
      name: 'Raka',
      orderType: 'TAKE_AWAY',
      whatsapp: '',
      paymentMethod: 'QRIS',
      qrisProofName: 'bukti.jpg'
    },
    sampleCart
  );
  assert.equal(missingWa.isValid, false);
  assert.ok(missingWa.errors.whatsapp);

  const cashAttempt = validateCheckoutForm(
    {
      name: 'Raka',
      orderType: 'TAKE_AWAY',
      whatsapp: '081234567890',
      paymentMethod: 'CASH',
      qrisProofName: ''
    },
    sampleCart
  );
  assert.equal(cashAttempt.isValid, false);
  assert.ok(cashAttempt.errors.paymentMethod);
  assert.ok(cashAttempt.errors.qris);

  const validTakeAway = validateCheckoutForm(
    {
      name: 'Raka',
      orderType: 'TAKE_AWAY',
      whatsapp: '081234567890',
      paymentMethod: 'QRIS',
      qrisProofName: 'bukti_qris.png'
    },
    sampleCart
  );
  assert.equal(validTakeAway.isValid, true);
});

test('FR-05: Dine-In Bayar di Kasir wajib Nomor Meja', () => {
  const missingTable = validateCheckoutForm(
    {
      name: 'Sari',
      orderType: 'DINE_IN',
      paymentMethod: 'CASH',
      tableNumber: ''
    },
    sampleCart
  );
  assert.equal(missingTable.isValid, false);
  assert.ok(missingTable.errors.tableNumber);

  const validDineInCash = validateCheckoutForm(
    {
      name: 'Sari',
      orderType: 'DINE_IN',
      paymentMethod: 'CASH',
      tableNumber: 'Meja 04'
    },
    sampleCart
  );
  assert.equal(validDineInCash.isValid, true);
});

test('Validasi file bukti bayar QRIS (format gambar dan batas 5 MB)', () => {
  const invalidType = validateQrisProofFile({ type: 'application/pdf', size: 100000 });
  assert.equal(invalidType.valid, false);

  const oversized = validateQrisProofFile({ type: 'image/jpeg', size: 6 * 1024 * 1024 });
  assert.equal(oversized.valid, false);

  const validFile = validateQrisProofFile({ type: 'image/png', size: 350 * 1024 });
  assert.equal(validFile.valid, true);
});

test('FR-02: Smart Search toleran typo untuk syp, cekr, dan wngs', () => {
  const sayapMatches = filterMenuItems(menuItems, 'syp', 'Semua');
  assert.ok(sayapMatches.some((item) => item.name.includes('Sayap Mercon')));

  const cekerMatches = filterMenuItems(menuItems, 'cekr', 'Semua');
  assert.ok(cekerMatches.some((item) => item.name.includes('Ceker Mercon')));

  const wingsMatches = filterMenuItems(menuItems, 'wngs', 'Semua');
  assert.ok(wingsMatches.some((item) => item.name.includes('Chicken Wings')));
});

test('AC-07: Ekstraksi NLP catatan informal, simbol acak, dan batas 100 karakter', () => {
  const extracted = extractNlpNote('ayamnya dipisah, tanpa daun jeruk');
  assert.deepEqual(extracted, [
    { label: 'Ayam', value: 'Dipisah' },
    { label: 'Tanpa', value: 'Daun Jeruk' }
  ]);

  assert.deepEqual(extractNlpNote('???!!!'), []);
  assert.deepEqual(extractNlpNote('   '), []);

  const longNote = 'minta sambal ekstra pedas '.repeat(30);
  const longTags = extractNlpNote(longNote);
  assert.ok(Array.isArray(longTags) && longTags.length > 0);
});

test('AC-10: Deteksi anomali urutan timestamp', () => {
  const normalOrder = {
    createdAt: '19:15:40',
    printedAt: '19:15:42',
    completedAt: '19:25:00'
  };
  assert.equal(detectTimestampAnomaly(normalOrder), false);

  const anomalyCompleted = {
    createdAt: '19:30:00',
    printedAt: '19:30:03',
    completedAt: '19:20:00'
  };
  assert.equal(detectTimestampAnomaly(anomalyCompleted), true);

  const anomalyPrinted = {
    createdAt: '19:30:00',
    queuedAt: '19:30:02',
    printedAt: '19:29:50'
  };
  assert.equal(detectTimestampAnomaly(anomalyPrinted), true);
});

test('API Mapper mendukung envelope respons backend aktual (data.listMenu & Prisma camelCase)', () => {
  const backendResponse = {
    status: 'success',
    success: true,
    message: 'Get menu successed',
    data: {
      listMenu: [
        {
          id: 'M13',
          name: 'Spicy Chicken Wings (5 pcs)',
          category: 'Spicy Chicken Wings',
          price: 17000,
          variantsJson: {
            sauces: ['Saus', 'Sambal Mercon', 'Sambal Matah', 'Bumbu Woku'],
            can_add_rice: true
          },
          isAvailable: true
        }
      ]
    }
  };

  const extracted = extractMenuListFromResponse(backendResponse);
  assert.equal(extracted.length, 1);

  const mapped = mapMenuFromApi(extracted[0]);
  assert.equal(mapped.id, 'M13');
  assert.equal(mapped.hasSauce, true);
  assert.equal(mapped.variants.length, 4);
  assert.equal(mapped.canAddRice, true);
  assert.equal(mapped.isAvailable, true);
  assert.ok(mapped.emoji);
});

test('API Mapper mengonversi kontrak payload POST /orders dan respons Prisma ke frontend dengan benar', () => {
  const mappedMenu = mapMenuFromApi({
    id: 'M12',
    name: 'Spicy Chicken Wings (4 pcs)',
    category: 'Spicy Chicken Wings',
    price: 14000,
    is_available: false,
    variants_json: { sauces: ['Saus', 'Bumbu Woku'], can_add_rice: true }
  });
  assert.equal(mappedMenu.isAvailable, false);
  assert.equal(mappedMenu.hasSauce, true);
  assert.equal(mappedMenu.canAddRice, true);

  const takeAwayPayload = mapOrderToCreatePayload(
    {
      name: 'Dewi',
      orderType: 'TAKE_AWAY',
      whatsapp: '081299884411',
      paymentMethod: 'QRIS',
      qrisProofName: 'qris.jpg',
      note: 'saus dipisah'
    },
    sampleCart
  );
  assert.equal(takeAwayPayload.customerName, 'Dewi');
  assert.equal(takeAwayPayload.orderType, 'TAKE_AWAY');
  assert.equal(takeAwayPayload.paymentMethod, 'QRIS');
  assert.equal('tableNumber' in takeAwayPayload, false);
  assert.equal(takeAwayPayload.items[0].menuId, 'M06');
  assert.equal(takeAwayPayload.items[0].selectedVariant.addRice, true);

  const dineInCashPayload = mapOrderToCreatePayload(
    {
      name: 'Sari',
      orderType: 'DINE_IN',
      whatsapp: '',
      paymentMethod: 'CASH',
      tableNumber: 'Meja 03',
      note: ''
    },
    sampleCart
  );
  assert.equal(dineInCashPayload.tableNumber, 'Meja 03');
  assert.equal(dineInCashPayload.whatsappNumber, '');

  const mappedOrder = mapOrderFromApi({
    id: 'ord-uuid-10',
    queueNumber: 'A010',
    customerName: 'Dewi',
    orderType: 'TAKE_AWAY',
    paymentMethod: 'QRIS',
    totalPrice: 29000,
    status: 'COMPLETED',
    createdAt: '19:50:00',
    completedAt: '19:40:00',
    printJob: { id: 'pj-uuid-10', status: 'PRINTED', printedAt: '19:50:02' },
    orderItems: [{ menuNameSnapshot: 'Sayap Mercon (3 Sayap)', quantity: 1, subtotal: 24000 }]
  });
  assert.equal(mappedOrder.queueNumber, '#A010');
  assert.equal(mappedOrder.printJobId, 'pj-uuid-10');
  assert.equal(mappedOrder.isTimestampAnomaly, true);
});

test('ESC/POS 58mm menghasilkan perintah biner dan layout struk sesuai standar 32 karakter', () => {
  const payload = buildEscPosReceipt({
    id: 'A005',
    queueNumber: '#A005',
    orderType: 'TAKE_AWAY',
    customerName: 'Raka',
    whatsapp: '081234567890',
    createdAtFormatted: '07/12/2026 19:55:00',
    cashierName: 'Kiki',
    items: [
      {
        name: 'Sayap Mercon (3 Sayap)',
        qty: 1,
        sauce: 'Sambal Mercon',
        addRice: true,
        subtotal: 29000
      }
    ],
    nlpTags: [{ label: 'Ayam', value: 'Dipisah' }],
    rawNote: 'ayamnya dipisah',
    totalPrice: 29000,
    paymentMethod: 'QRIS'
  });

  assert.ok(payload.startsWith(escPosCmd.init));
  assert.ok(payload.endsWith(escPosCmd.feedAndCut));
  assert.match(payload, /WARUNG MERCON\n& CHICKEN MEET/);
  assert.match(payload, /ANTREAN #A005/);
  assert.match(payload, /\*\* TAKE AWAY \*\*/);
  assert.match(payload, /Kasir : Kiki/);
  assert.match(payload, /PESANAN:/);
  assert.match(payload, /\+ Sambal Mercon/);
  assert.doesNotMatch(payload, /Saus :/);
  assert.match(payload, /\+ NASI/);
  assert.doesNotMatch(payload, /\[\+\]/);
  assert.match(payload, /\*\*\* CATATAN KHUSUS \*\*\*/);
  assert.doesNotMatch(payload, /\(NLP\)/);
  assert.match(payload, /- Ayam: Dipisah/);
  assert.match(payload, /Rp 29\.000/);
  assert.match(payload, /Bayar : QRIS - CEK BUKTI/);
  assert.match(payload, /Terima kasih telah memesan!/);

  const bytes = escPosStringToBytes(payload);
  assert.ok(bytes instanceof Uint8Array);
  assert.equal(bytes[0], 0x1b); // ESC
  assert.equal(bytes[1], 0x40); // '@' (INIT)
  assert.equal(bytes[bytes.length - 4], 0x1d); // GS
  assert.equal(bytes[bytes.length - 3], 0x56); // 'V' (CUT)
});
