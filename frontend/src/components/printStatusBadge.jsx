import { formatDurationLabel } from '../utils/formatUtils';

export default function PrintStatusBadge({ order }) {
  if (!order) return null;

  if (order.printStatus === 'PRINTED') {
    return (
      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200">
        ● PRINTED{order.printDuration ? ` (${formatDurationLabel(order.printDuration)}d)` : ''}
      </span>
    );
  }

  if (order.printStatus === 'PRINTING') {
    return (
      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-sky-100 text-sky-800 border border-sky-200 animate-pulse">
        ◌ PRINTING...
      </span>
    );
  }

  if (order.printStatus === 'PENDING') {
    return (
      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300">
        ● PENDING
      </span>
    );
  }

  return (
    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-red-100 text-mercon border border-red-300">
      ● ERROR
    </span>
  );
}
