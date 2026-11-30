import { useState } from 'react';
import { ArrowLeft, KeyRound, Printer, Smartphone } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuthContext } from '../../context/authContext';
import { useOrderContext } from '../../context/orderContext';

export default function PrinterLoginPage() {
  const navigate = useNavigate();
  const { isPrinterAuthenticated, loginPrinter } = useAuthContext();
  const { showToast } = useOrderContext();

  const [deviceId, setDeviceId] = useState('ANDROID-KASIR-01');
  const [printerPin, setPrinterPin] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  if (isPrinterAuthenticated) {
    return <Navigate to="/printer-mode" replace />;
  }

  const handleSubmit = (event) => {
    event.preventDefault();
    const result = loginPrinter({ deviceId, printerPin });
    if (!result.ok) {
      setErrorMessage(result.message);
      return;
    }
    setErrorMessage('');
    showToast(`Perangkat ${result.session.deviceId} terhubung ke Mode Printer.`, 'success');
    navigate('/printer-mode', { replace: true });
  };

  return (
    <main className="min-h-screen bg-charcoal flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-stone-900 text-white rounded-3xl border border-stone-800 shadow-2xl p-6 sm:p-8 space-y-6 animateFade">
        {/* Header Perangkat Printer */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-ambercrispy/15 border border-ambercrispy/30 flex items-center justify-center text-ambercrispy">
            <Printer className="w-6 h-6" strokeWidth={2.2} />
          </div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 text-ambercrispy font-mono text-[10px] font-bold">
            <span>/printer-mode • Otorisasi Perangkat Toko</span>
          </div>
          <h1 className="text-xl font-extrabold text-white">Aktifkan Mode Printer RawBT</h1>
          <p className="text-xs text-stone-400">
            Autentikasi terpisah khusus HP Android kasir/dapur yang terhubung ke thermal printer
            Bluetooth 58 mm.
          </p>
        </div>

        {/* Form Login Perangkat Printer */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="printerDeviceId"
              className="block text-xs font-extrabold text-stone-200 mb-1.5"
            >
              ID Perangkat Android Toko
            </label>
            <div className="relative flex items-center">
              <Smartphone className="w-4 h-4 text-stone-500 absolute left-3.5 pointer-events-none" />
              <input
                id="printerDeviceId"
                type="text"
                value={deviceId}
                onChange={(event) => setDeviceId(event.target.value)}
                placeholder="Contoh: ANDROID-KASIR-01"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-stone-950 border border-stone-700 text-white font-mono text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-ambercrispy/40 focus:border-ambercrispy"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="printerAccessPin"
              className="block text-xs font-extrabold text-stone-200 mb-1.5"
            >
              Token / PIN Perangkat Printer
            </label>
            <div className="relative flex items-center">
              <KeyRound className="w-4 h-4 text-stone-500 absolute left-3.5 pointer-events-none" />
              <input
                id="printerAccessPin"
                type="password"
                value={printerPin}
                onChange={(event) => {
                  setPrinterPin(event.target.value);
                  if (errorMessage) setErrorMessage('');
                }}
                placeholder="Masukkan token perangkat printer..."
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-stone-950 border border-stone-700 text-white font-mono text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-ambercrispy/40 focus:border-ambercrispy"
              />
            </div>
          </div>

          {errorMessage && (
            <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-xs font-bold">
              ⚠ {errorMessage}
            </div>
          )}

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-ambercrispy text-charcoal text-xs font-extrabold hover:bg-amber-400 transition cursor-pointer"
          >
            Aktifkan Konsol Auto-Printing
          </button>
        </form>

        {/* Catatan Token Dev */}
        {import.meta.env.DEV && (
          <div className="p-3 rounded-xl bg-white/5 border border-white/10 text-[11px] text-stone-300">
            <span className="font-bold text-white">Mode Pengembangan:</span> gunakan token{' '}
            <code className="font-mono font-bold text-ambercrispy bg-black/40 px-1.5 py-0.5 rounded">
              printer-rawbt-58mm
            </code>
          </div>
        )}

        <div className="pt-2 border-t border-white/10 text-center">
          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-400 hover:text-white transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Dashboard Admin</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
