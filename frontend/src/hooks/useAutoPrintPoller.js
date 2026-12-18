import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchPendingPrintJobsWithAdapter,
  updatePrintJobStatusWithAdapter
} from '../services/printJobService';
import { getBluetoothPrinterStatus, sendReceiptToRawBt } from '../utils/rawBtBridge';
import { formatDurationLabel, formatTimeNow } from '../utils/formatUtils';

const defaultPollIntervalMs = 3000;
// Harus sama dengan MAX_PRINT_ATTEMPTS di backend/src/services/print-job.service.js
const maxPrintAttempts = 3;
const sessionExpiredMessage = 'Sesi Mode Printer habis. Tekan "Login Ulang" agar auto-print jalan lagi.';
// Laporan PRINTED dicoba ulang sebanyak ini (jeda reportRetryDelayMs) sebelum menyerah
const maxPrintedReportAttempts = 3;
const reportRetryDelayMs = 1000;
// Struk yang sudah tercetak tapi laporannya gagal diingat selama ini; kalau backend
// mengembalikan job-nya ke PENDING (stuck recovery 60 dtk), job cukup dilaporkan PRINTED, tidak dicetak ulang
const printedUnreportedTtlMs = 3 * 60 * 1000;

const wait = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

/**
 * Mesin Auto-Polling Zero-Touch untuk /printer-mode:
 * - Polling berkala setiap 3 detik ke GET /api/v1/print-jobs?status=PENDING
 * - Mengunci tugas (PENDING -> PRINTING) dengan inFlightRef anti cetak ganda
 * - Mengirim ESC/POS ke printer (Bluetooth Langsung / RawBT WebSocket / Intent / Simulasi)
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
  const [isSessionExpired, setIsSessionExpired] = useState(false);

  const isRunningCycleRef = useRef(false);
  const sessionExpiredNotifiedRef = useRef(false);
  const inFlightJobIdsRef = useRef(new Set());
  const printedUnreportedRef = useRef(new Map()); // printJobId -> waktu tercetak (ms)

  const markSessionExpired = useCallback(() => {
    setIsSessionExpired(true);
    setPollerSource('unauthorized');
    setLastError(sessionExpiredMessage);
    if (!sessionExpiredNotifiedRef.current && onToast) {
      onToast(sessionExpiredMessage, 'error');
    }
    sessionExpiredNotifiedRef.current = true;
  }, [onToast]);

  // Lapor PRINTED dengan retry untuk gangguan jaringan sesaat. 401/409 tidak di-retry:
  // 401 = sesi habis, 409 = job sudah tidak PRINTING (mis. dipulihkan backend)
  const reportPrinted = useCallback(async (job) => {
    let result = { ok: false, statusCode: null };
    for (let attempt = 1; attempt <= maxPrintedReportAttempts; attempt += 1) {
      result = await updatePrintJobStatusWithAdapter(job.printJobId, {
        status: 'PRINTED',
        retryCount: job.retryCount,
        errorMessage: null,
        printedAt: new Date().toISOString()
      });
      if (result.ok || result.statusCode === 401 || result.statusCode === 409) break;
      if (attempt < maxPrintedReportAttempts) await wait(reportRetryDelayMs);
    }

    if (result.ok) {
      printedUnreportedRef.current.delete(job.printJobId);
    } else {
      if (!printedUnreportedRef.current.has(job.printJobId)) {
        printedUnreportedRef.current.set(job.printJobId, Date.now());
      }
      if (result.statusCode === 401) markSessionExpired();
    }
    return result;
  }, [markSessionExpired]);

  const isPrintedButUnreported = useCallback((printJobId) => {
    const printedAtMs = printedUnreportedRef.current.get(printJobId);
    if (printedAtMs === undefined) return false;
    if (Date.now() - printedAtMs > printedUnreportedTtlMs) {
      printedUnreportedRef.current.delete(printJobId);
      return false;
    }
    return true;
  }, []);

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
        if (claimResult.statusCode === 401) {
          markSessionExpired();
          return;
        }
        // 409 = sudah diklaim perangkat lain; gagal lain (timeout/jaringan) = jangan cetak tanpa klaim,
        // job tetap PENDING atau dipulihkan backend setelah 60 detik
        if (!claimResult.ok) {
          return;
        }

        // Struk ini sudah tercetak sebelumnya, hanya laporannya yang gagal: jangan cetak ganda
        if (isPrintedButUnreported(job.printJobId)) {
          const lateReport = await reportPrinted(job);
          if (onOrderSynced) {
            onOrderSynced({ ...job.order, printStatus: lateReport.ok ? 'PRINTED' : 'PRINTING', errorMessage: null });
          }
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

        // 4. Konfirmasi status PRINTED ke backend (dengan retry). Kalau tetap gagal, struk sudah
        // keluar: job diingat agar tidak dicetak ulang saat backend mengembalikannya ke PENDING
        const reportResult = await reportPrinted(job);

        const completedOrder = {
          ...job.order,
          printStatus: 'PRINTED',
          printDuration: printResult.durationSec,
          printedAt: printedTime,
          errorMessage: null
        };

        if (onOrderSynced) onOrderSynced(completedOrder);
        if (onJobPrinted) onJobPrinted(completedOrder);
        if (onToast && reportResult.ok) {
          onToast(
            `🖨️ Auto-Print ${completedOrder.queueNumber} sukses via ${printResult.transport} (${formatDurationLabel(printResult.durationSec)} dtk)!`,
            'success'
          );
        } else if (onToast) {
          onToast(
            `⚠️ Struk ${completedOrder.queueNumber} sudah tercetak, tapi status belum terkirim ke server. Akan dilaporkan ulang otomatis (tidak dicetak ganda).`,
            'error'
          );
        }
        setLastError(null);
      } catch (error) {
        const errMsg = error?.message || 'Gagal mengirim struk ke RawBT.';
        // Lapor PENDING agar dicoba lagi di polling berikutnya; backend mengubahnya jadi ERROR
        // setelah gagal maxPrintAttempts kali
        const nextRetryCount = job.retryCount + 1;
        const reachedLimit = nextRetryCount >= maxPrintAttempts;
        await updatePrintJobStatusWithAdapter(job.printJobId, {
          status: 'PENDING',
          retryCount: nextRetryCount,
          errorMessage: errMsg
        });

        if (onOrderSynced) {
          onOrderSynced({
            ...job.order,
            printStatus: reachedLimit ? 'ERROR' : 'PENDING',
            errorMessage: errMsg
          });
        }
        setLastError(errMsg);
        if (onToast) {
          onToast(
            reachedLimit
              ? `⚠️ Gagal cetak ${job.order.queueNumber} ${maxPrintAttempts}x: ${errMsg}. Cetak ulang dari dashboard admin.`
              : `⚠️ Gagal cetak ${job.order.queueNumber} (percobaan ${nextRetryCount}/${maxPrintAttempts}), dicoba lagi: ${errMsg}`,
            'error'
          );
        }
      } finally {
        inFlightJobIdsRef.current.delete(job.printJobId);
      }
    },
    [
      printerHardware,
      transportMode,
      wsUrl,
      onOrderSynced,
      onJobPrinted,
      onToast,
      markSessionExpired,
      reportPrinted,
      isPrintedButUnreported
    ]
  );

  const runPollCycle = useCallback(async () => {
    if (isRunningCycleRef.current) return;
    isRunningCycleRef.current = true;
    setIsPollingNow(true);

    try {
      const result = await fetchPendingPrintJobsWithAdapter();
      setPollCount((prev) => prev + 1);
      setLastPollAt(formatTimeNow());

      if (result.unauthorized) {
        markSessionExpired();
      } else if (result.source === 'api') {
        setPollerSource('api');
        setIsSessionExpired(false);
        sessionExpiredNotifiedRef.current = false;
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
  }, [printerHardware, transportMode, onOrderSynced, processSingleJob, markSessionExpired]);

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
    isSessionExpired,
    triggerManualPoll: runPollCycle
  };
}
