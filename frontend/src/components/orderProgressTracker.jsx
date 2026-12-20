import { CheckCircle2, ChefHat, Clock, PackageCheck } from 'lucide-react';
import { formatDurationLabel } from '../utils/formatUtils';

export default function OrderProgressTracker({ order }) {
  if (!order) return null;

  const isCompleted = order.orderStatus === 'COMPLETED';
  const isPrinted = order.printStatus === 'PRINTED';
  const isPrinting = order.printStatus === 'PRINTING';

  const steps = [
    {
      id: 'received',
      title: 'Pesanan Diterima',
      desc: `Masuk antrean pukul ${order.createdAt}`,
      icon: Clock,
      state: 'done'
    },
    {
      id: 'preparing',
      title: 'Disiapkan Dapur',
      desc: isCompleted
        ? 'Pesanan selesai dimasak & dikemas'
        : isPrinted
          ? `Struk tercetak otomatis (${formatDurationLabel(order.printDuration)} dtk), sedang dimasak`
          : isPrinting
            ? 'Mengirim rincian ke printer dapur...'
            : 'Menunggu antrean printer dapur',
      icon: ChefHat,
      state: isCompleted ? 'done' : 'active'
    },
    {
      id: 'completed',
      title: order.orderType === 'TAKE_AWAY' ? 'Siap Diambil' : 'Siap Disajikan',
      desc: isCompleted
        ? order.completedAt
          ? `Selesai pukul ${order.completedAt}`
          : 'Pesanan sudah jadi!'
        : 'Menunggu konfirmasi selesai dari dapur',
      icon: PackageCheck,
      state: isCompleted ? 'done' : 'pending'
    }
  ];

  return (
    <div className="space-y-3.5">
      {/* Banner Status Utama */}
      {isCompleted ? (
        <div className="p-4 rounded-2xl bg-emerald-600 text-white shadow-md shadow-emerald-600/20 flex items-center gap-3.5 animateFade">
          <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6 text-white" />
          </div>
          <div className="text-left">
            <div className="text-sm font-extrabold">
              {order.orderType === 'TAKE_AWAY'
                ? 'Pesanan Sudah Jadi! Silakan Ambil di Kasir'
                : 'Pesanan Sudah Jadi! Siap Diantar ke Mejaku'}
            </div>
            <div className="text-xs text-emerald-50 mt-0.5">
              Tunjukkan nomor antrean <strong className="font-mono">{order.queueNumber}</strong>{' '}
              saat mengambil pesanan.
            </div>
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-full bg-amber-200/80 text-amber-900 flex items-center justify-center shrink-0">
            <ChefHat className="w-5 h-5" />
          </div>
          <div className="text-left">
            <div className="text-sm font-extrabold">Pesanan Sedang Disiapkan Dapur</div>
            <div className="text-xs text-amber-900/80 mt-0.5">
              {isPrinted
                ? `Rincian sudah diterima dapur (${formatDurationLabel(order.printDuration)} dtk). Status akan berubah otomatis saat pesanan selesai.`
                : isPrinting
                  ? 'Sedang meneruskan pesanan ke printer dapur...'
                  : 'Pesanan aman tersimpan & sedang menunggu antrean cetak dapur.'}
            </div>
          </div>
        </div>
      )}

      {/* Stepper 3 Tahap */}
      <div className="bg-white rounded-2xl border border-stone-200/80 p-4 sm:p-5 shadow-card">
        <div className="text-xs font-extrabold text-charcoal mb-4">Progress Pesanan</div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 relative">
          {steps.map((step, index) => {
            const StepIcon = step.icon;
            const isDone = step.state === 'done';
            const isActive = step.state === 'active';

            return (
              <div key={step.id} className="flex sm:flex-col items-start sm:items-center gap-3 sm:text-center relative">
                {/* Garis Penghubung Desktop */}
                {index < steps.length - 1 && (
                  <div
                    className={`hidden sm:block absolute top-5 left-[calc(50%+1.5rem)] right-[calc(-50%+1.5rem)] h-0.5 ${
                      isDone ? 'bg-emerald-500' : 'bg-stone-200'
                    }`}
                  />
                )}

                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 relative z-10 border-2 transition ${
                    isDone
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : isActive
                        ? 'bg-amber-100 border-ambercrispy text-amber-900 animate-pulse'
                        : 'bg-stone-100 border-stone-200 text-stone-400'
                  }`}
                >
                  <StepIcon className="w-5 h-5" />
                </div>

                <div className="min-w-0">
                  <div
                    className={`text-xs font-extrabold ${
                      isDone
                        ? 'text-emerald-700'
                        : isActive
                          ? 'text-charcoal'
                          : 'text-stone-400'
                    }`}
                  >
                    {step.title}
                  </div>
                  <p className="text-[11px] text-stone-500 mt-0.5 leading-snug">{step.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
