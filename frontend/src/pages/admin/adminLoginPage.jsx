import { useState } from 'react';
import { ArrowLeft, Flame, KeyRound, ShieldCheck } from 'lucide-react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuthContext } from '../../context/authContext';
import { useOrderContext } from '../../context/orderContext';

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const { isAdminAuthenticated, loginAdmin } = useAuthContext();
  const { showToast } = useOrderContext();

  const [username, setUsername] = useState('Admin Warung');
  const [accessToken, setAccessToken] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAdminAuthenticated) {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);

    try {
      const result = await loginAdmin({ username, accessToken });
      if (!result.ok) {
        setErrorMessage(result.message);
        return;
      }
      setErrorMessage('');
      showToast(`Selamat datang di Dashboard Admin, ${result.session.username}.`, 'success');
      navigate('/admin', { replace: true });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-cream flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl border border-stone-200/90 shadow-card p-6 sm:p-8 space-y-6 animateFade">
        {/* Header Brand */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-br from-mercon via-flame to-ambercrispy flex items-center justify-center text-white shadow-md shadow-mercon/25">
            <Flame className="w-6 h-6" strokeWidth={2.4} />
          </div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-charcoal text-white font-mono text-[10px] font-bold">
            <ShieldCheck className="w-3.5 h-3.5 text-ambercrispy" />
            <span>/admin • Akses Terbatas</span>
          </div>
          <h1 className="text-xl font-extrabold text-charcoal">Masuk Dashboard Admin</h1>
          <p className="text-xs text-stone-500">
            Khusus pemilik dan kasir Warung Mercon &amp; Chicken Meet untuk memantau pesanan dan
            cetak ulang struk.
          </p>
        </div>

        {/* Form Login Admin */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="adminUsername"
              className="block text-xs font-extrabold text-charcoal mb-1.5"
            >
              Nama Pengguna Admin
            </label>
            <input
              id="adminUsername"
              type="text"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="Contoh: Admin Warung"
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-mercon/30 focus:border-mercon"
            />
          </div>

          <div>
            <label
              htmlFor="adminAccessToken"
              className="block text-xs font-extrabold text-charcoal mb-1.5"
            >
              Password Admin
            </label>
            <div className="relative flex items-center">
              <KeyRound className="w-4 h-4 text-stone-400 absolute left-3.5 pointer-events-none" />
              <input
                id="adminAccessToken"
                type="password"
                value={accessToken}
                onChange={(event) => {
                  setAccessToken(event.target.value);
                  if (errorMessage) setErrorMessage('');
                }}
                placeholder="Masukkan password admin..."
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-stone-200 font-mono text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-mercon/30 focus:border-mercon"
              />
            </div>
          </div>

          {errorMessage && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-mercon text-xs font-bold">
              ⚠ {errorMessage}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 rounded-xl bg-mercon text-white text-xs font-extrabold shadow-md shadow-mercon/25 hover:bg-red-700 transition cursor-pointer disabled:opacity-60"
          >
            {isSubmitting ? 'Memverifikasi...' : 'Masuk ke Dashboard Admin'}
          </button>
        </form>

        {/* Catatan Kredensial Dev */}
        {import.meta.env.DEV && (
          <div className="p-3 rounded-xl bg-stone-50 border border-stone-200 text-[11px] text-stone-600 space-y-1">
            <div>
              <span className="font-bold text-charcoal">Seed Backend (Dev):</span>
            </div>
            <div>
              Nama:{' '}
              <code className="font-mono font-bold text-charcoal bg-stone-200/70 px-1.5 py-0.5 rounded">
                Admin Warung
              </code>{' '}
              • Password:{' '}
              <code className="font-mono font-bold text-mercon bg-red-50 px-1.5 py-0.5 rounded">
                admin#123
              </code>
            </div>
          </div>
        )}

        <div className="pt-2 border-t border-stone-100 text-center">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-500 hover:text-charcoal transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Halaman Pelanggan</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
