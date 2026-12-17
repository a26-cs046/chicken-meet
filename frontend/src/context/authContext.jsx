import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  loginAuth,
  logoutAuth,
  refreshAuthToken,
  registerTokenRefreshHandler,
  setAuthToken
} from '../services/apiClient';

const adminStorageKey = 'chickenMeetAdminSession';
const printerStorageKey = 'chickenMeetPrinterSession';

const fallbackAdminPassword =
  import.meta.env.VITE_ADMIN_ACCESS_TOKEN || 'admin#123';
const fallbackPrinterPassword =
  import.meta.env.VITE_PRINTER_ACCESS_TOKEN || 'printer-rawbt-58mm';

function readStoredSession(storageKey) {
  try {
    const raw = sessionStorage.getItem(storageKey);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveStoredSession(storageKey, data) {
  try {
    if (data) {
      sessionStorage.setItem(storageKey, JSON.stringify(data));
    } else {
      sessionStorage.removeItem(storageKey);
    }
  } catch {
    // Abaikan jika sessionStorage tidak tersedia
  }
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [adminSession, setAdminSession] = useState(() => readStoredSession(adminStorageKey));
  const [printerSession, setPrinterSession] = useState(() =>
    readStoredSession(printerStorageKey)
  );

  const adminSessionRef = useRef(adminSession);
  const printerSessionRef = useRef(printerSession);
  adminSessionRef.current = adminSession;
  printerSessionRef.current = printerSession;

  // Pastikan Authorization header terpasang kembali setelah reload halaman
  useEffect(() => {
    const isPrinterRoute = window.location.pathname.startsWith('/printer-mode');
    const activeToken = isPrinterRoute
      ? printerSession?.accessToken || adminSession?.accessToken || null
      : adminSession?.accessToken || printerSession?.accessToken || null;
    setAuthToken(activeToken);
  }, [adminSession, printerSession]);

  // Registrasi handler refresh token otomatis jika accessToken expired (401)
  useEffect(() => {
    registerTokenRefreshHandler(async () => {
      const isPrinterRoute = window.location.pathname.startsWith('/printer-mode');
      const currentSession = isPrinterRoute
        ? printerSessionRef.current
        : adminSessionRef.current;

      if (!currentSession?.refreshToken) return null;

      try {
        const res = await refreshAuthToken(currentSession.refreshToken);
        const refreshed = res?.data || res;
        if (!refreshed?.accessToken) return null;

        const nextSession = {
          ...currentSession,
          accessToken: refreshed.accessToken,
          refreshToken: refreshed.refreshToken || currentSession.refreshToken
        };

        if (isPrinterRoute) {
          saveStoredSession(printerStorageKey, nextSession);
          setPrinterSession(nextSession);
        } else {
          saveStoredSession(adminStorageKey, nextSession);
          setAdminSession(nextSession);
        }

        setAuthToken(nextSession.accessToken);
        return nextSession.accessToken;
      } catch {
        if (isPrinterRoute) {
          saveStoredSession(printerStorageKey, null);
          setPrinterSession(null);
        } else {
          saveStoredSession(adminStorageKey, null);
          setAdminSession(null);
        }
        setAuthToken(null);
        return null;
      }
    });
  }, []);

  const loginAdmin = useCallback(async ({ username, accessToken }) => {
    const cleanName = String(username || '').trim();
    const cleanPassword = String(accessToken || '').trim();

    if (!cleanName) {
      return { ok: false, message: 'Nama pengguna admin wajib diisi.' };
    }
    if (!cleanPassword) {
      return { ok: false, message: 'Password / token akses admin wajib diisi.' };
    }

    try {
      const res = await loginAuth({ name: cleanName, password: cleanPassword });
      const data = res?.data || res;
      const role = String(data?.user?.role || '').toLowerCase();

      if (role !== 'admin') {
        return { ok: false, message: 'Akun ini tidak memiliki hak akses Dashboard Admin.' };
      }

      const sessionData = {
        role: 'ADMIN',
        userId: data.user.id,
        username: data.user.name,
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        source: 'api',
        loggedInAt: new Date().toISOString()
      };

      saveStoredSession(adminStorageKey, sessionData);
      setAdminSession(sessionData);
      setAuthToken(sessionData.accessToken);
      return { ok: true, session: sessionData };
    } catch (error) {
      const status = error?.response?.status;
      if (status === 401 || status === 403 || status === 400) {
        return {
          ok: false,
          message:
            error?.response?.data?.message || 'Nama admin atau password tidak valid.'
        };
      }

      // Fallback offline hanya jika server backend benar-benar tidak terjangkau
      if (
        cleanPassword === fallbackAdminPassword ||
        cleanPassword === 'chicken-meet-dev-token'
      ) {
        const offlineSession = {
          role: 'ADMIN',
          username: cleanName,
          accessToken: null,
          refreshToken: null,
          source: 'offline-dev',
          loggedInAt: new Date().toISOString()
        };
        saveStoredSession(adminStorageKey, offlineSession);
        setAdminSession(offlineSession);
        return { ok: true, session: offlineSession };
      }

      return {
        ok: false,
        message: 'Gagal terhubung ke server autentikasi backend. Pastikan backend berjalan.'
      };
    }
  }, []);

  const logoutAdmin = useCallback(async () => {
    const current = adminSessionRef.current;
    if (current?.refreshToken) {
      try {
        await logoutAuth(current.refreshToken);
      } catch {
        // Tetap lanjutkan pembersihan sesi lokal
      }
    }
    saveStoredSession(adminStorageKey, null);
    setAdminSession(null);
    setAuthToken(printerSessionRef.current?.accessToken || null);
  }, []);

  const loginPrinter = useCallback(async ({ deviceId, printerPin }) => {
    const cleanDeviceId = String(deviceId || '').trim();
    const cleanPassword = String(printerPin || '').trim();

    if (!cleanDeviceId) {
      return { ok: false, message: 'ID perangkat Android toko wajib diisi.' };
    }
    if (!cleanPassword) {
      return { ok: false, message: 'Password / token perangkat printer wajib diisi.' };
    }

    try {
      const res = await loginAuth({ name: cleanDeviceId, password: cleanPassword });
      const data = res?.data || res;
      const role = String(data?.user?.role || '').toLowerCase();

      if (role !== 'printer' && role !== 'admin') {
        return { ok: false, message: 'Akun ini tidak memiliki hak akses Mode Printer.' };
      }

      const sessionData = {
        role: 'PRINTER',
        userId: data.user.id,
        deviceId: data.user.name,
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        source: 'api',
        loggedInAt: new Date().toISOString()
      };

      saveStoredSession(printerStorageKey, sessionData);
      setPrinterSession(sessionData);
      setAuthToken(sessionData.accessToken);
      return { ok: true, session: sessionData };
    } catch (error) {
      const status = error?.response?.status;
      // Catatan: saat seed backend memasukkan printer ke tabel `printers` bukan `users`,
      // atau saat offline dev, izinkan fallback dengan password dev agar tes hardware tetap jalan
      if (cleanPassword === fallbackPrinterPassword) {
        const fallbackSession = {
          role: 'PRINTER',
          deviceId: cleanDeviceId,
          accessToken: adminSessionRef.current?.accessToken || null,
          refreshToken: null,
          source: 'offline-dev',
          loggedInAt: new Date().toISOString()
        };
        saveStoredSession(printerStorageKey, fallbackSession);
        setPrinterSession(fallbackSession);
        if (fallbackSession.accessToken) {
          setAuthToken(fallbackSession.accessToken);
        }
        return { ok: true, session: fallbackSession };
      }

      if (status === 401 || status === 403 || status === 400) {
        return {
          ok: false,
          message:
            error?.response?.data?.message || 'Nama perangkat atau password printer tidak valid.'
        };
      }

      return {
        ok: false,
        message: 'Gagal terhubung ke server autentikasi backend. Pastikan backend berjalan.'
      };
    }
  }, []);

  const logoutPrinter = useCallback(async () => {
    const current = printerSessionRef.current;
    if (current?.refreshToken) {
      try {
        await logoutAuth(current.refreshToken);
      } catch {
        // Tetap bersihkan sesi lokal
      }
    }
    saveStoredSession(printerStorageKey, null);
    setPrinterSession(null);
    setAuthToken(adminSessionRef.current?.accessToken || null);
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
