import { prisma } from '../config/prisma.js';

const defaultStoreId = 'default';
const defaultClosedMessage =
  'Maaf, Warung Mercon & Chicken Meet sedang tutup. Pemesanan sementara dinonaktifkan.';

// Fallback in-memory agar fitur tetap berfungsi bahkan jika tabel store_settings belum di-push ke DB
let fallbackStoreState = {
  isOpen: true,
  closedMessage: null,
  updatedAt: new Date().toISOString()
};

function isStoreTableAvailable () {
  return Boolean(prisma?.storeSetting && typeof prisma.storeSetting.findUnique === 'function');
}

export async function getStoreStatus () {
  if (!isStoreTableAvailable()) {
    return { ...fallbackStoreState };
  }

  try {
    const setting = await prisma.storeSetting.findUnique({
      where: { id: defaultStoreId }
    });

    if (!setting) {
      return { ...fallbackStoreState };
    }

    fallbackStoreState = {
      isOpen: Boolean(setting.isOpen),
      closedMessage: setting.closedMessage || null,
      updatedAt: setting.updatedAt?.toISOString?.() || new Date().toISOString()
    };

    return { ...fallbackStoreState };
  } catch {
    return { ...fallbackStoreState };
  }
}

export async function setStoreStatus ({ isOpen, closedMessage = null }) {
  const nextIsOpen = Boolean(isOpen);
  const nextMessage = nextIsOpen
    ? null
    : String(closedMessage || defaultClosedMessage).trim();

  fallbackStoreState = {
    isOpen: nextIsOpen,
    closedMessage: nextMessage,
    updatedAt: new Date().toISOString()
  };

  if (!isStoreTableAvailable()) {
    return { ...fallbackStoreState };
  }

  try {
    const saved = await prisma.storeSetting.upsert({
      where: { id: defaultStoreId },
      create: {
        id: defaultStoreId,
        isOpen: nextIsOpen,
        closedMessage: nextMessage
      },
      update: {
        isOpen: nextIsOpen,
        closedMessage: nextMessage
      }
    });

    fallbackStoreState = {
      isOpen: Boolean(saved.isOpen),
      closedMessage: saved.closedMessage || null,
      updatedAt: saved.updatedAt?.toISOString?.() || new Date().toISOString()
    };
  } catch {
    // Tetap kembalikan state in-memory jika migrasi tabel belum dijalankan
  }

  return { ...fallbackStoreState };
}
