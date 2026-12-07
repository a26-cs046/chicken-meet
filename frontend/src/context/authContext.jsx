import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { setAuthToken } from '../services/apiClient';

const adminStorageKey = 'chickenMeetAdminSession';
const printerStorageKey = 'chickenMeetPrinterSession';

const expectedAdminToken =
  import.meta.env.VITE_ADMIN_ACCESS_TOKEN || 'chicken-meet-dev-token';
const expectedPrinterToken =
  import.meta.env.VITE_PRINTER_ACCESS_TOKEN || 'printer-rawbt-58mm';

function readStoredSession(storageKey) {
  try {
    const raw = sessionStorage.getItem(storageKey);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [adminSession, setAdminSession] = useState(() => readStoredSession(adminStorageKey));
  const [printerSession, setPrinterSession] = useState(() =>
    readStoredSession(printerStorageKey)
  );

  const loginAdmin = useCallback(({ username, accessToken }) => {
    const cleanName = String(username || '').trim();
    const cleanToken = String(accessToken || '').trim();

    if (!cleanName) {
      return { ok: false, message: 'Nama pengguna admin wajib diisi.' };
    }
    if (!cleanToken) {
      return { ok: false, message: 'Token akses admin wajib diisi.' };
    }
    if (cleanToken !== expectedAdminToken) {
      return { ok: false, message: 'Token akses admin tidak valid.' };
    }

    const sessionData = {
      role: 'ADMIN',
      username: cleanName,
      token: cleanToken,
      loggedInAt: new Date().toISOString()
    };

    sessionStorage.setItem(adminStorageKey, JSON.stringify(sessionData));
    setAdminSession(sessionData);
    setAuthToken(cleanToken);
    return { ok: true, session: sessionData };
  }, []);

  const logoutAdmin = useCallback(() => {
    sessionStorage.removeItem(adminStorageKey);
    setAdminSession(null);
    setAuthToken(null);
  }, []);

  const loginPrinter = useCallback(({ deviceId, printerPin }) => {
    const cleanDeviceId = String(deviceId || '').trim();
    const cleanPin = String(printerPin || '').trim();

    if (!cleanDeviceId) {
      return { ok: false, message: 'ID perangkat Android toko wajib diisi.' };
    }
    if (!cleanPin) {
      return { ok: false, message: 'Token / PIN perangkat printer wajib diisi.' };
    }
    if (cleanPin !== expectedPrinterToken) {
      return { ok: false, message: 'Token / PIN perangkat printer tidak valid.' };
    }

    const sessionData = {
      role: 'PRINTER',
      deviceId: cleanDeviceId,
      token: cleanPin,
      loggedInAt: new Date().toISOString()
    };

    sessionStorage.setItem(printerStorageKey, JSON.stringify(sessionData));
    setPrinterSession(sessionData);
    setAuthToken(cleanPin);
    return { ok: true, session: sessionData };
  }, []);

  const logoutPrinter = useCallback(() => {
    sessionStorage.removeItem(printerStorageKey);
    setPrinterSession(null);
    setAuthToken(null);
  }, []);

  const contextValue = useMemo(
    () => ({
      adminSession,
      printerSession,
      isAdminAuthenticated: Boolean(adminSession),
      isPrinterAuthenticated: Boolean(printerSession),
      loginAdmin,
      logoutAdmin,
      loginPrinter,
      logoutPrinter
    }),
    [adminSession, printerSession, loginAdmin, logoutAdmin, loginPrinter, logoutPrinter]
  );

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
}

export function useAuthContext() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuthContext harus digunakan di dalam AuthProvider.');
  }
  return ctx;
}
