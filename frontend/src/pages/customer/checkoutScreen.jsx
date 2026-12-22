import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Maximize2, Trash2, Upload } from 'lucide-react';
import { riceAddonPrice } from '../../utils/menuCatalog';
import { formatRupiah, generateIdempotencyKey } from '../../utils/formatUtils';
import { uploadPaymentProofWithAdapter } from '../../services/orderService';
import {
  maxNoteLength,
  validateCheckoutForm,
  validateQrisProofFile
} from '../../utils/orderValidation';

const initialFormState = {
  name: '',
  orderType: 'TAKE_AWAY',
  whatsapp: '',
  paymentMethod: 'QRIS',
  tableNumber: '',
  note: '',
  qrisProofName: '',
  qrisProofSizeKb: 0
};

export default function CheckoutScreen({
  cart,
  catalogMenus = [],
  isStoreOpen = true,
  totalPrice,
  hasSpicyOrChicken = false,
  onQuickAddRecommendation,
  onBackToCart,
  onBackToCatalog,
  onSubmitSuccess,
  onShowToast
}) {
  const [formState, setFormState] = useState(initialFormState);
  const [proofFile, setProofFile] = useState(null);
  const [uploadedProofKey, setUploadedProofKey] = useState('');
  const [proofPreviewUrl, setProofPreviewUrl] = useState('');
  const [isQrisZoomOpen, setIsQrisZoomOpen] = useState(false);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStepLabel, setSubmitStepLabel] = useState('');
  const submittingLockRef = useRef(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    return () => {
      if (proofPreviewUrl) {
        URL.revokeObjectURL(proofPreviewUrl);
      }
    };
  }, [proofPreviewUrl]);

  const hasDrinkInCart = cart.some((item) => item.category === 'Minuman');
  const quickDrinkRecommendations = useMemo(() => {
    if (!hasSpicyOrChicken || hasDrinkInCart) return [];
    return ['M34', 'M30', 'M35']
      .map((id) => catalogMenus.find((item) => item.id === id && item.isAvailable !== false))
      .filter(Boolean);
  }, [hasSpicyOrChicken, hasDrinkInCart, catalogMenus]);

  if (cart.length === 0) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex flex-col animateFade">
        <div className="bg-white border-b border-stone-200">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3.5 flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToCatalog}
              className="w-9 h-9 rounded-xl bg-stone-100 flex items-center justify-center font-bold cursor-pointer"
            >
              ←
            </button>
            <h2 className="text-base sm:text-lg font-extrabold text-charcoal">Checkout Pesanan</h2>
          </div>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-mercon text-xs sm:text-sm font-bold">
            ⚠ Keranjang masih kosong, silakan pilih menu terlebih dahulu
          </div>
          <button
            type="button"
            onClick={onBackToCatalog}
            className="mt-4 px-5 py-2.5 rounded-xl bg-charcoal text-white text-xs font-extrabold hover:bg-stone-800 transition cursor-pointer"
          >
            ← Kembali ke Daftar Menu
          </button>
        </div>
      </div>
    );
  }

  const isTakeAway = formState.orderType === 'TAKE_AWAY';
  const showQrisBox = isTakeAway || formState.paymentMethod === 'QRIS';
  const showTableInput = !isTakeAway && formState.paymentMethod === 'CASH';
  const hasQrisProof = Boolean(formState.qrisProofName);

  const handleOrderTypeChange = (nextType) => {
    setFormState((prev) => ({
      ...prev,
      orderType: nextType,
      paymentMethod: nextType === 'TAKE_AWAY' ? 'QRIS' : prev.paymentMethod
    }));
    setErrors({});
  };

  const handlePaymentMethodChange = (nextMethod) => {
    if (formState.orderType === 'TAKE_AWAY' && nextMethod !== 'QRIS') return;
    setFormState((prev) => ({ ...prev, paymentMethod: nextMethod }));
    setErrors({});
  };

  const handleFieldChange = (field, value) => {
    setFormState((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleNoteChange = (rawValue) => {
    let nextValue = rawValue;
    if (nextValue.length > maxNoteLength) {
      nextValue = nextValue.slice(0, maxNoteLength);
      onShowToast(
        `Catatan dipotong otomatis maks. ${maxNoteLength} karakter agar struk ringkas.`,
        'warning'
      );
    }
    setFormState((prev) => ({ ...prev, note: nextValue }));
  };

  const handleProofFileChange = (event) => {
    const selectedFile = event.target.files?.[0];
    if (!selectedFile) return;

    const validation = validateQrisProofFile(selectedFile);
    if (!validation.valid) {
      setErrors((prev) => ({ ...prev, qris: validation.message }));
      onShowToast(validation.message, 'error');
      event.target.value = '';
      return;
    }

    if (proofPreviewUrl) {
      URL.revokeObjectURL(proofPreviewUrl);
    }
    const nextPreviewUrl = URL.createObjectURL(selectedFile);
    setProofPreviewUrl(nextPreviewUrl);
    setProofFile(selectedFile);
    setUploadedProofKey('');

    setFormState((prev) => ({
      ...prev,
      qrisProofName: selectedFile.name,
      qrisProofSizeKb: Math.max(1, Math.round(selectedFile.size / 1024))
    }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next.qris;
      return next;
    });
    onShowToast(`Bukti pembayaran "${selectedFile.name}" berhasil dipilih.`, 'success');
  };

  const handleClearProof = () => {
    if (proofPreviewUrl) {
      URL.revokeObjectURL(proofPreviewUrl);
      setProofPreviewUrl('');
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    setProofFile(null);
    setUploadedProofKey('');
    setFormState((prev) => ({ ...prev, qrisProofName: '', qrisProofSizeKb: 0 }));
  };

  const handleSubmitOrder = async () => {
    if (!isStoreOpen) {
      if (onShowToast) {
        onShowToast('Maaf, warung sedang tutup. Pemesanan sementara dinonaktifkan.', 'warning');
      }
      return;
    }
    if (submittingLockRef.current || isSubmitting) {
      onShowToast(
        'Pesanan sedang diproses, mohon tunggu sebentar agar tidak terjadi duplikasi.',
        'warning'
      );
      return;
    }

    const { isValid, errors: validationErrors } = validateCheckoutForm(formState, cart);
    if (!isValid) {
      setErrors(validationErrors);
      onShowToast('Mohon lengkapi data wajib yang ditandai merah.', 'error');
      return;
    }

    submittingLockRef.current = true;
    setIsSubmitting(true);
    const idempotencyKey = generateIdempotencyKey();

    try {
      let resolvedProofObjectKey = uploadedProofKey || '';

      if (showQrisBox && !resolvedProofObjectKey && proofFile) {
        setSubmitStepLabel('Mengunggah bukti bayar...');
        const uploadResult = await uploadPaymentProofWithAdapter(proofFile);
        if (!uploadResult.ok || !uploadResult.objectKey) {
          const uploadError =
            uploadResult.errorMessage || 'Gagal mengunggah bukti pembayaran. Silakan coba lagi.';
          setErrors((prev) => ({ ...prev, qris: uploadError }));
          onShowToast(uploadError, 'error');
          return;
        }
        resolvedProofObjectKey = uploadResult.objectKey;
        setUploadedProofKey(resolvedProofObjectKey);
      }

      setSubmitStepLabel('Memproses pesanan...');
      await onSubmitSuccess({
        ...formState,
        qrisProofObjectKey: resolvedProofObjectKey || null,
        idempotencyKey
      });
      handleClearProof();
      setFormState(initialFormState);
      setErrors({});
    } finally {
      submittingLockRef.current = false;
      setIsSubmitting(false);
      setSubmitStepLabel('');
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] pb-10 animateFade">
      {/* Top Bar */}
      <div className="bg-white border-b border-stone-200/80 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToCatalog}
              className="w-9 h-9 rounded-xl bg-stone-100 flex items-center justify-center text-charcoal font-bold hover:bg-stone-200 cursor-pointer"
              aria-label="Kembali ke Katalog"
            >
              ←
            </button>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-charcoal leading-tight">
                Checkout Pesanan
              </h2>
              <p className="text-xs text-stone-500">Tanpa login • Struk langsung cetak ke dapur</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onBackToCatalog}
            className="text-xs sm:text-sm font-extrabold text-mercon hover:underline cursor-pointer shrink-0"
          >
            + Tambah Menu
          </button>
        </div>
      </div>

      {/* Layout 1 Kolom Mobile -> 2 Kolom Desktop */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Kiri: Ringkasan Pesanan, Tipe Pesanan, Identitas Pemesan, dan Catatan Khusus */}
        <div className="lg:col-span-7 space-y-4">
          {/* 0. Ringkasan Pesanan Cepat (agar pesanan langsung tetap terlihat jelas) */}
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-stone-200/80 shadow-card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs sm:text-sm font-extrabold text-charcoal">
                Ringkasan Pesanan ({cart.reduce((sum, item) => sum + item.qty, 0)} item)
              </span>
              <button
                type="button"
                onClick={onBackToCart}
                className="text-xs font-bold text-stone-500 hover:text-charcoal underline cursor-pointer"
              >
                Kelola di Keranjang
              </button>
            </div>

            <div className="divide-y divide-stone-100">
              {cart.map((item) => {
                const unitPrice = item.basePrice + (item.addRice ? riceAddonPrice : 0);
                const subtotal = unitPrice * item.qty;
                return (
                  <div
                    key={item.uid}
                    className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-extrabold text-charcoal truncate">
                        <span className="font-mono text-mercon mr-1.5">{item.qty}x</span>
                        {item.name}
                      </div>
                      <div className="flex flex-wrap gap-1 mt-0.5">
                        {item.sauce && (
                          <span className="px-1.5 py-0.5 rounded bg-red-50 text-mercon text-[10px] font-bold">
                            Saus: {item.sauce}
                          </span>
                        )}
                        {item.addRice && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-900 text-[10px] font-bold">
                            + {item.riceType || 'Nasi'}
                          </span>
                        )}
                        {!item.addRice && item.riceType && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[10px] font-bold">
                            {item.riceType}
                          </span>
                        )}
                      </div>
                    </div>

                    <span className="font-mono text-xs sm:text-sm font-extrabold text-charcoal shrink-0 text-right">
                      {formatRupiah(subtotal)}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Tambah Minuman Pendamping 1-Klik saat langsung checkout */}
            {quickDrinkRecommendations.length > 0 && onQuickAddRecommendation && (
              <div className="pt-3 border-t border-stone-100 space-y-2">
                <div className="text-[11px] font-extrabold text-amber-900">
                  ✨ Sekalian tambah minuman dingin?
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {quickDrinkRecommendations.map((drink) => (
                    <button
                      key={drink.id}
                      type="button"
                      onClick={() => onQuickAddRecommendation(drink.id)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-charcoal text-[11px] font-bold transition cursor-pointer"
                    >
                      <span>{drink.emoji}</span>
                      <span>{drink.name}</span>
                      <span className="font-mono text-mercon">+{formatRupiah(drink.price)}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 1. Tipe Pesanan */}
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-stone-200/80 shadow-card">
            <label className="block text-xs sm:text-sm font-extrabold text-charcoal mb-2.5">
              Tipe Pesanan
            </label>
            <div className="grid grid-cols-2 gap-2 p-1 bg-stone-100 rounded-xl">
              <button
                type="button"
                onClick={() => handleOrderTypeChange('TAKE_AWAY')}
                className={`py-2.5 sm:py-3 rounded-lg text-xs sm:text-sm font-extrabold transition cursor-pointer ${
                  isTakeAway
                    ? 'bg-mercon text-white shadow-sm'
                    : 'text-stone-600 hover:text-charcoal'
                }`}
              >
                🛍️ Take Away
              </button>
              <button
                type="button"
                onClick={() => handleOrderTypeChange('DINE_IN')}
                className={`py-2.5 sm:py-3 rounded-lg text-xs sm:text-sm font-extrabold transition cursor-pointer ${
                  !isTakeAway
                    ? 'bg-charcoal text-white shadow-sm'
                    : 'text-stone-600 hover:text-charcoal'
                }`}
              >
                🍽️ Dine-In
              </button>
            </div>
          </div>

          {/* 2. Identitas Pemesan */}
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-stone-200/80 shadow-card space-y-3.5">
            <div>
              <label className="block text-xs sm:text-sm font-extrabold text-charcoal mb-1.5">
                Nama Pemesan <span className="text-mercon">*</span>
              </label>
              <input
                type="text"
                value={formState.name}
                onChange={(event) => handleFieldChange('name', event.target.value)}
                placeholder="Contoh: Raka Pratama"
                className={`w-full px-3.5 py-2.5 sm:py-3 rounded-xl border text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-mercon/30 focus:border-mercon ${
                  errors.name ? 'border-mercon bg-red-50/40' : 'border-stone-200'
                }`}
              />
              {errors.name && (
                <div className="text-xs font-bold text-mercon mt-1">{errors.name}</div>
              )}
            </div>

            {isTakeAway && (
              <div>
                <label className="block text-xs sm:text-sm font-extrabold text-charcoal mb-1.5">
                  Nomor WhatsApp <span className="text-mercon">* (Wajib untuk Take Away)</span>
                </label>
                <input
                  type="tel"
                  value={formState.whatsapp}
                  onChange={(event) => handleFieldChange('whatsapp', event.target.value)}
                  placeholder="08xxxxxxxxxx"
                  className={`w-full px-3.5 py-2.5 sm:py-3 rounded-xl border font-mono text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-mercon/30 focus:border-mercon ${
                    errors.whatsapp ? 'border-mercon bg-red-50/40' : 'border-stone-200'
                  }`}
                />
                {errors.whatsapp && (
                  <div className="text-xs font-bold text-mercon mt-1">{errors.whatsapp}</div>
                )}
              </div>
            )}
          </div>

          {/* 3. Catatan Pesanan (Maks 100 Karakter) */}
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-stone-200/80 shadow-card space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs sm:text-sm font-extrabold text-charcoal">
                Catatan Pesanan (Opsional)
              </label>
              <span
                className={`font-mono text-xs font-bold ${
                  formState.note.length >= 90 ? 'text-mercon' : 'text-stone-400'
                }`}
              >
                {formState.note.length}/100
              </span>
            </div>

            <textarea
              rows={2}
              value={formState.note}
              onChange={(event) => handleNoteChange(event.target.value)}
              placeholder="Contoh: ayamnya dipisah, tanpa daun jeruk..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-mercon/30 focus:border-mercon resize-none"
            />

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-stone-400">Saran catatan cepat:</div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => handleNoteChange('ayamnya dipisah, tanpa daun jeruk')}
                  className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-red-50 hover:text-mercon text-[11px] font-bold text-stone-700 border border-stone-200 transition cursor-pointer"
                >
                  &ldquo;ayamnya dipisah, tanpa daun jeruk&rdquo;
                </button>
                <button
                  type="button"
                  onClick={() => handleNoteChange('saus dipisah ya, jangan terlalu pedas')}
                  className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-red-50 hover:text-mercon text-[11px] font-bold text-stone-700 border border-stone-200 transition cursor-pointer"
                >
                  &ldquo;saus dipisah ya, jangan terlalu pedas&rdquo;
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Kanan: Pembayaran, QRIS, & Tombol Kirim Pesanan (Sticky di Desktop) */}
        <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-4">
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-stone-200/80 shadow-card space-y-3.5">
            <div className="flex items-center justify-between">
              <label className="text-xs sm:text-sm font-extrabold text-charcoal">
                Metode Pembayaran
              </label>
              <span className="font-mono text-sm font-extrabold text-mercon">
                {formatRupiah(totalPrice)}
              </span>
            </div>

            {isTakeAway ? (
              <>
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-semibold leading-snug">
                  🔒 <strong>Aturan Take Away:</strong> Pembayaran hanya dapat dilakukan melalui{' '}
                  <strong>QRIS</strong> berapapun nominalnya. Opsi <em>Tunai di Kasir</em> tidak
                  tersedia.
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-3 rounded-xl border-2 border-mercon bg-red-50/70 text-mercon flex flex-col items-center justify-center text-center">
                    <span className="text-xs font-extrabold">QRIS (Wajib)</span>
                    <span className="text-[10px] font-semibold opacity-80">
                      Aktif • Semua Nominal
                    </span>
                  </div>
                  <div className="p-3 rounded-xl border border-stone-200 bg-stone-100 text-stone-400 flex flex-col items-center justify-center text-center opacity-70 cursor-not-allowed">
                    <span className="text-xs font-bold line-through">Tunai di Kasir</span>
                    <span className="text-[10px]">Tidak Tersedia</span>
                  </div>
                </div>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handlePaymentMethodChange('QRIS')}
                  className={`p-3 rounded-xl border-2 text-center transition cursor-pointer ${
                    formState.paymentMethod === 'QRIS'
                      ? 'border-mercon bg-red-50/70 text-mercon'
                      : 'border-stone-200 bg-white text-charcoal hover:border-stone-300'
                  }`}
                >
                  <div className="text-xs font-extrabold">QRIS</div>
                  <div className="text-[10px] opacity-75">Scan &amp; Upload Bukti</div>
                </button>
                <button
                  type="button"
                  onClick={() => handlePaymentMethodChange('CASH')}
                  className={`p-3 rounded-xl border-2 text-center transition cursor-pointer ${
                    formState.paymentMethod === 'CASH'
                      ? 'border-charcoal bg-stone-100 text-charcoal'
                      : 'border-stone-200 bg-white text-charcoal hover:border-stone-300'
                  }`}
                >
                  <div className="text-xs font-extrabold">Bayar di Kasir</div>
                  <div className="text-[10px] opacity-75">Wajib Nomor Meja</div>
                </button>
              </div>
            )}

            {/* Nomor Meja */}
            {showTableInput && (
              <div className="pt-1">
                <label className="block text-xs font-extrabold text-charcoal mb-1.5">
                  Nomor Meja <span className="text-mercon">* (Wajib untuk Bayar di Kasir)</span>
                </label>
                <input
                  type="text"
                  value={formState.tableNumber}
                  onChange={(event) => handleFieldChange('tableNumber', event.target.value)}
                  placeholder="Contoh: Meja 04"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-charcoal/20 ${
                    errors.tableNumber ? 'border-mercon bg-red-50/40' : 'border-stone-200'
                  }`}
                />
                {errors.tableNumber && (
                  <div className="text-xs font-bold text-mercon mt-1">{errors.tableNumber}</div>
                )}
              </div>
            )}

            {/* Box QRIS Statis & Unggah Bukti Bayar */}
            {showQrisBox && (
              <div className="rounded-xl border border-stone-200 bg-cream p-4 text-center space-y-3">
                <div className="flex items-center justify-between text-[10px] font-extrabold">
                  <span className="px-2 py-0.5 rounded bg-charcoal text-white font-mono">
                    QRIS RESMI
                  </span>
                  <span className="text-stone-600">Warung Mercon Chicken Meet</span>
                </div>

                <div className="w-full max-w-[240px] mx-auto bg-white p-2 rounded-2xl border border-stone-200 shadow-sm">
                  <button
                    type="button"
                    onClick={() => setIsQrisZoomOpen(true)}
                    className="group relative block w-full overflow-hidden rounded-xl cursor-pointer"
                    title="Klik untuk perbesar QRIS"
                  >
                    <img
                      src="/images/qrisChickenMeet.jpg"
                      alt="QRIS Warung Mercon Chicken Meet"
                      className="w-full h-auto object-contain rounded-xl"
                    />
                    <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-charcoal/80 text-white text-[10px] font-bold opacity-90 group-hover:opacity-100 transition">
                      <Maximize2 className="w-3 h-3" />
                      <span>Perbesar</span>
                    </span>
                  </button>
                </div>

                <div className="flex items-center justify-center gap-2">
                  <a
                    href="/images/qrisChickenMeet.jpg"
                    download="QRIS-Warung-Mercon-Chicken-Meet.jpg"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-stone-300 text-charcoal text-[11px] font-bold hover:border-mercon hover:text-mercon transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Simpan QRIS ke Galeri</span>
                  </a>
                </div>

                <div className="font-mono text-xs sm:text-sm font-extrabold text-charcoal">
                  Nominal Bayar: {formatRupiah(totalPrice)}
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleProofFileChange}
                  className="hidden"
                />

                {hasQrisProof ? (
                  <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-2.5 text-left space-y-2">
                    <div className="flex items-center gap-2.5">
                      {proofPreviewUrl && (
                        <img
                          src={proofPreviewUrl}
                          alt="Preview bukti bayar QRIS"
                          className="w-12 h-12 rounded-lg object-cover border border-emerald-200 shrink-0 bg-white"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-extrabold text-emerald-900 truncate">
                          ✓ {formState.qrisProofName}
                        </div>
                        <div className="text-[10px] font-mono text-emerald-700">
                          {formState.qrisProofSizeKb} KB • Siap dikirim
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleClearProof}
                        aria-label="Hapus bukti bayar"
                        className="p-1.5 rounded-lg text-emerald-800 hover:bg-red-100 hover:text-mercon transition cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-800 text-[11px] font-bold hover:bg-emerald-100 transition cursor-pointer"
                    >
                      Ganti Gambar Bukti Bayar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full py-2.5 px-3 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-2 cursor-pointer bg-white text-charcoal border border-dashed border-stone-400 hover:border-mercon hover:text-mercon"
                  >
                    <Upload className="w-4 h-4 shrink-0" />
                    <span>Upload Bukti Bayar QRIS (JPG/PNG, maks 5 MB)</span>
                  </button>
                )}
                {errors.qris && <div className="text-xs font-bold text-mercon">{errors.qris}</div>}
              </div>
            )}

            {/* Tombol Kirim Pesanan */}
            <button
              type="button"
              disabled={!isStoreOpen || isSubmitting}
              onClick={handleSubmitOrder}
              className={`w-full py-3.5 px-4 rounded-xl text-xs sm:text-sm font-extrabold transition flex items-center justify-center gap-2 ${
                !isStoreOpen
                  ? 'bg-stone-200 text-stone-500 cursor-not-allowed'
                  : 'bg-mercon text-white shadow-lg shadow-mercon/30 hover:bg-red-700 cursor-pointer disabled:opacity-60'
              }`}
            >
              {!isStoreOpen ? (
                <span>🔴 Warung Sedang Tutup</span>
              ) : isSubmitting ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  <span>{submitStepLabel || 'Memproses Pesanan...'}</span>
                </>
              ) : (
                <span>Kirim Pesanan • {formatRupiah(totalPrice)}</span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Modal Perbesar QRIS agar mudah di-scan atau di-screenshot */}
      {isQrisZoomOpen && (
        <div
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setIsQrisZoomOpen(false);
            }
          }}
          className="fixed inset-0 z-50 bg-charcoal/75 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm bg-white rounded-3xl p-4 space-y-3 shadow-2xl animateFade">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-charcoal">
                QRIS Warung Mercon Chicken Meet
              </span>
              <button
                type="button"
                onClick={() => setIsQrisZoomOpen(false)}
                className="w-8 h-8 rounded-full bg-stone-100 text-stone-600 hover:text-charcoal font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <img
              src="/images/qrisChickenMeet.jpg"
              alt="QRIS Warung Mercon Chicken Meet"
              className="w-full h-auto rounded-2xl border border-stone-200"
            />
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="font-mono text-sm font-extrabold text-mercon">
                {formatRupiah(totalPrice)}
              </span>
              <a
                href="/images/qrisChickenMeet.jpg"
                download="QRIS-Warung-Mercon-Chicken-Meet.jpg"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-charcoal text-white text-xs font-extrabold hover:bg-stone-800 transition"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Simpan QRIS</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
