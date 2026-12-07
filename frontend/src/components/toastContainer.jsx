import { useOrderContext } from '../context/orderContext';

const toastStyleMap = {
  success: 'bg-emerald-600 text-white border-emerald-500',
  error: 'bg-mercon text-white border-red-500',
  warning: 'bg-amber-500 text-charcoal border-amber-400',
  info: 'bg-charcoal text-white border-stone-700'
};

export default function ToastContainer() {
  const { toasts, dismissToast } = useOrderContext();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto px-4 py-3 rounded-xl border shadow-lg text-xs font-bold flex items-center justify-between gap-3 animateFade ${
            toastStyleMap[toast.type] || toastStyleMap.info
          }`}
        >
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Tutup notifikasi"
            className="opacity-75 hover:opacity-100 font-mono text-sm leading-none shrink-0 cursor-pointer"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
