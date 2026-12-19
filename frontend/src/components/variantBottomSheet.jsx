import { useEffect, useState } from 'react';
import { riceAddonPrice, riceOptions, sauceOptions } from '../utils/menuCatalog';
import { formatRupiah } from '../utils/formatUtils';

export default function VariantBottomSheet({ item, onClose, onConfirmAdd, onOrderNow }) {
  const availableVariants = item?.variants?.length ? item.variants : sauceOptions;
  const availableRiceOptions = item?.riceOptions?.length ? item.riceOptions : riceOptions;
  const [selectedSauce, setSelectedSauce] = useState(availableVariants[0]);
  const [addRice, setAddRice] = useState(false);
  const [selectedRiceType, setSelectedRiceType] = useState(availableRiceOptions[0]);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    if (item) {
      const variants = item.variants?.length ? item.variants : sauceOptions;
      const riceOpts = item.riceOptions?.length ? item.riceOptions : riceOptions;
      setSelectedSauce(item.hasSauce ? variants[0] : null);
      setAddRice(false);
      setSelectedRiceType(riceOpts[0]);
      setQty(1);
    }
  }, [item]);

  if (!item) return null;

  const unitPrice = item.price + (addRice ? riceAddonPrice : 0);
  const subtotal = unitPrice * qty;
  const activeImageUrl = (selectedSauce && item.variantImages?.[selectedSauce]) || item.imageUrl;

  const handleBackdropClick = (event) => {
    if (event.target === event.currentTarget) {
      onClose();
    }
  };

  return (
    <div
      onClick={handleBackdropClick}
      className="fixed inset-0 z-40 bg-charcoal/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4"
    >
      <div className="w-full max-w-md sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl animateSheet max-h-[88vh] overflow-y-auto phoneScroll">
        <div className="w-10 h-1 bg-stone-300 rounded-full mx-auto mb-4 sm:hidden" />

        {/* Header Item */}
        <div className="flex items-start gap-3 pb-4 border-b border-stone-100">
          {activeImageUrl ? (
            <div className="w-16 h-16 rounded-2xl bg-white border border-stone-200 overflow-hidden shrink-0 shadow-xs">
              <img
                src={activeImageUrl}
                alt={item.name}
                className={`w-full h-full ${
                  item.category === 'Minuman' ? 'object-contain p-1' : 'object-cover'
                }`}
              />
            </div>
          ) : (
            <div
              className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${item.gradient} flex items-center justify-center text-2xl shrink-0`}
            >
              {item.emoji}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <h3 className="text-base font-extrabold text-charcoal">{item.name}</h3>
            <p className="text-xs text-stone-500 mt-0.5">{item.desc}</p>
            <div className="font-mono text-sm font-extrabold text-mercon mt-1">
              {formatRupiah(item.price)}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pilihan varian"
            className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-500 hover:text-charcoal font-bold cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>

        {/* Pilihan Saus / Sambal */}
        {item.hasSauce && (
          <div className="py-4 border-b border-stone-100">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-extrabold text-charcoal">Pilih Varian Saus / Bumbu</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-red-50 text-mercon">
                Wajib Pilih 1
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2">
              {availableVariants.map((sauce) => {
                const isSelected = selectedSauce === sauce;
                return (
                  <button
                    key={sauce}
                    type="button"
                    onClick={() => setSelectedSauce(sauce)}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                      isSelected
                        ? 'bg-red-50 border-mercon text-mercon'
                        : 'bg-white border-stone-200 text-charcoal hover:border-stone-300'
                    }`}
                  >
                    <span>{sauce}</span>
                    <span
                      className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                        isSelected ? 'border-mercon' : 'border-stone-300'
                      }`}
                    >
                      {isSelected && <span className="w-2 h-2 rounded-full bg-mercon" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Pilihan Jenis Nasi (Untuk Paket Nasi & Nasi Satuan) */}
        {item.hasRiceVariant && (
          <div className="py-4 border-b border-stone-100">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-extrabold text-charcoal">Pilih Jenis Nasi</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700">
                Wajib Pilih 1
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {availableRiceOptions.map((riceOption) => {
                const isSelected = selectedRiceType === riceOption;
                return (
                  <button
                    key={riceOption}
                    type="button"
                    onClick={() => setSelectedRiceType(riceOption)}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                        : 'bg-white border-stone-200 text-charcoal hover:border-stone-300'
                    }`}
                  >
                    <span>{riceOption}</span>
                    <span
                      className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                        isSelected ? 'border-emerald-600' : 'border-stone-300'
                      }`}
                    >
                      {isSelected && <span className="w-2 h-2 rounded-full bg-emerald-600" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Tambahan Nasi (Bisa pilih Nasi Putih atau Nasi Daun Jeruk) */}
        {item.canAddRice && (
          <div className="py-4 border-b border-stone-100 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-charcoal">Tambahan Pelengkap</span>
              <span className="text-[10px] font-semibold text-stone-400">Opsional</span>
            </div>
            <button
              type="button"
              onClick={() => setAddRice((prev) => !prev)}
              className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl border text-left transition cursor-pointer ${
                addRice
                  ? 'bg-amber-50 border-ambercrispy text-charcoal'
                  : 'bg-white border-stone-200 text-charcoal hover:border-stone-300'
              }`}
            >
              <div>
                <div className="text-xs font-extrabold">+ Tambah Nasi</div>
                <div className="text-[11px] font-mono text-flame font-bold mt-0.5">
                  +{formatRupiah(riceAddonPrice)}
                </div>
              </div>
              <div
                className={`w-10 h-6 rounded-full p-0.5 transition flex items-center ${
                  addRice ? 'bg-mercon' : 'bg-stone-300'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow transform transition ${
                    addRice ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </div>
            </button>

            {addRice && (
              <div className="grid grid-cols-2 gap-2 pt-0.5">
                {availableRiceOptions.map((riceOption) => {
                  const isSelected = selectedRiceType === riceOption;
                  return (
                    <button
                      key={riceOption}
                      type="button"
                      onClick={() => setSelectedRiceType(riceOption)}
                      className={`px-3 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                        isSelected
                          ? 'bg-emerald-50 border-emerald-600 text-emerald-900'
                          : 'bg-white border-stone-200 text-stone-600 hover:border-stone-300'
                      }`}
                    >
                      {riceOption}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Stepper Kuantitas, Subtotal & 2 Aksi (Keranjang / Pesan Langsung) */}
        <div className="pt-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center bg-stone-100 rounded-xl p-1 border border-stone-200">
              <button
                type="button"
                onClick={() => setQty((prev) => Math.max(1, prev - 1))}
                className="w-8 h-8 rounded-lg bg-white text-charcoal font-extrabold shadow-sm hover:text-mercon cursor-pointer"
              >
                −
              </button>
              <span className="w-9 text-center font-mono text-sm font-extrabold text-charcoal">
                {qty}
              </span>
              <button
                type="button"
                onClick={() => setQty((prev) => prev + 1)}
                className="w-8 h-8 rounded-lg bg-white text-charcoal font-extrabold shadow-sm hover:text-mercon cursor-pointer"
              >
                +
              </button>
            </div>

            <div className="text-right">
              <div className="text-[10px] font-bold text-stone-400 uppercase tracking-wide">
                Subtotal
              </div>
              <div className="font-mono text-base font-extrabold text-mercon">
                {formatRupiah(subtotal)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() =>
                onConfirmAdd(item, {
                  sauce: item.hasSauce ? selectedSauce : null,
                  addRice: item.canAddRice ? addRice : false,
                  riceType: item.hasRiceVariant || (item.canAddRice && addRice) ? selectedRiceType : null,
                  qty
                })
              }
              className="py-3 px-3 rounded-xl bg-stone-100 text-charcoal border border-stone-300 text-xs font-extrabold hover:bg-stone-200 transition cursor-pointer"
            >
              + Keranjang
            </button>

            <button
              type="button"
              onClick={() => {
                const payload = {
                  sauce: item.hasSauce ? selectedSauce : null,
                  addRice: item.canAddRice ? addRice : false,
                  riceType: item.hasRiceVariant || (item.canAddRice && addRice) ? selectedRiceType : null,
                  qty
                };
                if (onOrderNow) {
                  onOrderNow(item, payload);
                } else {
                  onConfirmAdd(item, payload);
                }
              }}
              className="py-3 px-3 rounded-xl bg-mercon text-white text-xs font-extrabold shadow-md shadow-mercon/30 hover:bg-red-700 transition cursor-pointer"
            >
              Pesan Langsung →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
