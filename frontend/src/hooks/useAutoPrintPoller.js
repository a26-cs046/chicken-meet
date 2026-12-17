import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchPendingPrintJobsWithAdapter,
  updatePrintJobStatusWithAdapter
} from '../services/printJobService';
import { getBluetoothPrinterStatus, sendReceiptToRawBt } from '../utils/rawBtBridge';
import { formatDurationLabel, formatTimeNow } from '../utils/formatUtils';

const defaultPollIntervalMs = 3000;

/**
 * Mesin Auto-Polling Zero-Touch untuk /printer-mode:
 * - Polling berkala setiap 3 detik ke GET /api/v1/print-jobs?status=PENDING
 * - Mengunci tugas (PENDING -> PRINTING) dengan inFlightRef anti cetak ganda
 * - Mengirim ESC/POS ke RawBT (WebSocket / Intent / Simulasi)
 * - Melaporkan hasil PRINTED atau ERROR ke PATCH /api/v1/print-jobs/:id/status
 */
export function useAutoPrintPoller({
  enabled = true,
  printerHardware = 'NORMAL',
  transportMode = 'websocket',
  wsUrl,
  pollIntervalMs = defaultPollIntervalMs,
  onOrderSynced,
  onJobPrinted,
  onToast
}) {
  const [isPollingNow, setIsPollingNow] = useState(false);
  const [pollCount, setPollCount] = useState(0);
  const [lastPollAt, setLastPollAt] = useState(null);
  const [pollerSource, setPollerSource] = useState('idle'); // 'idle' | 'api' | 'waiting-backend'
  const [lastError, setLastError] = useState(null);

  const isRunningCycleRef = useRef(false);
  const inFlightJobIdsRef = useRef(new Set());

  const processSingleJob = useCallback(
    async (job) => {
      if (!job || inFlightJobIdsRef.current.has(job.printJobId)) return;
      inFlightJobIdsRef.current.add(job.printJobId);

      try {
        if (onOrderSynced) {
          onOrderSynced({ ...job.order, printStatus: 'PRINTING', errorMessage: null });
        }

        // 1. Kunci status ke PRINTING di backend agar tidak tercetak ganda (handle 409 Conflict)
        const claimResult = await updatePrintJobStatusWithAdapter(job.printJobId, {
          status: 'PRINTING',
          retryCount: job.retryCount
        });
        if (claimResult.statusCode === 409) {
          return;
        }

        // 2. Tangani simulasi gangguan hardware (Offline / Kertas Habis)
        if (printerHardware === 'OFFLINE') {
          const errMsg = 'Printer Bluetooth mati / koneksi RawBT terputus';
          await updatePrintJobStatusWithAdapter(job.printJobId, {
            status: 'PENDING',
            retryCount: job.retryCount + 1,
            errorMessage: errMsg
          });
          if (onOrderSynced) {
            onOrderSynced({ ...job.order, printStatus: 'PENDING', errorMessage: errMsg });
          }
          setLastError(errMsg);
          return;
        }

        if (printerHardware === 'PAPER_OUT') {
          const errMsg = 'Tutup kertas thermal 58mm terbuka / kertas habis';
          await updatePrintJobStatusWithAdapter(job.printJobId, {
            status: 'ERROR',
            retryCount: job.retryCount + 1,
            errorMessage: errMsg
          });
          if (onOrderSynced) {
            onOrderSynced({ ...job.order, printStatus: 'ERROR', errorMessage: errMsg });
          }
          setLastError(errMsg);
          return;
        }

        // 3. Kirim perintah ESC/POS nyata ke RawBT
        const printResult = await sendReceiptToRawBt(job.order, { transportMode, wsUrl });
        const printedTime = formatTimeNow();

        // 4. Konfirmasi status PRINTED ke backend
        await updatePrintJobStatusWithAdapter(job.printJobId, {
          status: 'PRINTED',
          retryCount: job.retryCount,
          errorMessage: null,
          printedAt: new Date().toISOString()
        });

        const completedOrder = {
          ...job.order,
          printStatus: 'PRINTED',
          printDuration: printResult.durationSec,
          printedAt: printedTime,
          errorMessage: null
        };

        if (onOrderSynced) onOrderSynced(completedOrder);
        if (onJobPrinted) onJobPrinted(completedOrder);
        if (onToast) {
          onToast(
            `🖨️ Auto-Print ${completedOrder.queueNumber} sukses via ${printResult.transport} (${formatDurationLabel(printResult.durationSec)} dtk)!`,
            'success'
          );
        }
        setLastError(null);
      } catch (error) {
        const errMsg = error?.message || 'Gagal mengirim struk ke RawBT.';
        await updatePrintJobStatusWithAdapter(job.printJobId, {
          status: 'ERROR',
          retryCount: job.retryCount + 1,
          errorMessage: errMsg
        });

        if (onOrderSynced) {
          onOrderSynced({
            ...job.order,
            printStatus: 'ERROR',
            errorMessage: errMsg
          });
        }
        setLastError(errMsg);
        if (onToast) {
          onToast(`⚠️ Gagal cetak ${job.order.queueNumber}: ${errMsg}`, 'error');
        }
      } finally {
        inFlightJobIdsRef.current.delete(job.printJobId);
      }
    },
    [printerHardware, transportMode, wsUrl, onOrderSynced, onJobPrinted, onToast]
  );

  const runPollCycle = useCallback(async () => {
    if (isRunningCycleRef.current) return;
    isRunningCycleRef.current = true;
    setIsPollingNow(true);

    try {
      const result = await fetchPendingPrintJobsWithAdapter();
      setPollCount((prev) => prev + 1);
      setLastPollAt(formatTimeNow());

      if (result.source === 'api') {
        setPollerSource('api');
        if (result.jobs.length > 0 && printerHardware === 'NORMAL') {
          if (transportMode === 'bluetooth' && !getBluetoothPrinterStatus().hasPairedDevice) {
            for (const job of result.jobs) {
              if (onOrderSynced) {
                onOrderSynced({ ...job.order, printStatus: 'PENDING' });
              }
            }
            setLastError(
              'Printer Web Bluetooth belum dihubungkan. Klik "Hubungkan Printer Bluetooth" agar antrean langsung tercetak.'
            );
          } else {
            for (const job of result.jobs) {
              await processSingleJob(job);
            }
          }
        }
      } else {
        setPollerSource('waiting-backend');
      }
    } finally {
      isRunningCycleRef.current = false;
      setIsPollingNow(false);
    }
  }, [printerHardware, transportMode, onOrderSynced, processSingleJob]);

  useEffect(() => {
    if (!enabled) {
      setPollerSource('idle');
      return undefined;
    }

    runPollCycle();
    const timer = window.setInterval(runPollCycle, pollIntervalMs);
    return () => window.clearInterval(timer);
  }, [enabled, pollIntervalMs, runPollCycle]);

  return {
    isPollingNow,
    pollCount,
    lastPollAt,
    pollerSource,
    lastError,
    triggerManualPoll: runPollCycle
  };
}
