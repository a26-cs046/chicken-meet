const esc = '\x1B';
const gs = '\x1D';

/**
 * Pembuat payload POST /orders. Mode "tricky" mengisi nama & catatan dengan emoji, huruf beraksen,
 * dan byte kontrol ESC/POS untuk menguji sanitasi struk.
 */
export class OrderFactory {
  constructor({ isTricky = false, isDineIn = false } = {}) {
    this.isTricky = isTricky;
    this.isDineIn = isDineIn;
  }

  build(index, menus) {
    const menu = menus[index % menus.length];

    return {
      customerName: this.#customerName(index),
      whatsappNumber: '081234567890',
      orderType: this.isDineIn ? 'DINE_IN' : 'TAKE_AWAY',
      paymentMethod: this.isDineIn ? 'CASH' : 'QRIS',
      ...(this.isDineIn ? { tableNumber: '5' } : {}),
      rawNote: this.#rawNote(index),
      items: [{ menuId: menu.id, quantity: 1 }]
    };
  }

  #customerName(index) {
    return this.isTricky
      ? `José “Uji” ${index + 1} 🍗${esc}@${gs}V\x41`
      : `UJI IOT ${String(index + 1).padStart(2, '0')}`;
  }

  #rawNote(index) {
    return this.isTricky
      ? `Sambal dipisah\n\n🔥🔥 extra pedas… ${gs}!\x11BESAR ${esc}p\x00\x19\xFA`
      : `Uji auto-print #${index + 1}`;
  }
}
