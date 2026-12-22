import { fetchPendingPrintJobs, updatePrintJobStatus } from './apiClient';
import { mapOrderFromApi } from './apiMapper';

const useBackendApi = import.meta.env.VITE_USE_BACKEND_API !== 'false';

function extractPrintJobList(response) {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.data?.printJobs)) return response.data.printJobs;
  if (Array.isArray(response?.data?.jobs)) return response.data.jobs;
  if (Array.isArray(response?.data?.listPrintJob)) return response.data.listPrintJob;
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.printJobs)) return response.printJobs;
  return null;
}

export function mapPrintJobFromApi(rawJob) {
  if (!rawJob) return null;

  const rawOrder = rawJob.order || rawJob;
  const mappedOrder = mapOrderFromApi(rawOrder);
  if (!mappedOrder) return null;

  return {
    printJobId: rawJob.id || rawJob.printJobId || rawJob.print_job_id || mappedOrder.id,
    orderId: rawJob.orderId || rawJob.order_id || mappedOrder.id,
    status: rawJob.status || 'PENDING',
    retryCount: Number(rawJob.retryCount ?? rawJob.retry_count ?? 0),
    errorMessage: rawJob.errorMessage ?? rawJob.error_message ?? null,
    queuedAt: rawJob.queuedAt || rawJob.queued_at || null,
    order: mappedOrder
  };
}

export async function fetchPendingPrintJobsWithAdapter() {
  if (!useBackendApi) {
    return { jobs: [], source: 'disabled', endpointMissing: false };
  }

  try {
    const response = await fetchPendingPrintJobs();
    const rawList = extractPrintJobList(response);
    if (Array.isArray(rawList)) {
      return {
        jobs: rawList.map(mapPrintJobFromApi).filter(Boolean),
        source: 'api',
        endpointMissing: false
      };
    }
    return { jobs: [], source: 'api', endpointMissing: false };
  } catch (error) {
    const status = error?.response?.status;
    return {
      jobs: [],
      source: 'fallback',
      unauthorized: status === 401,
      endpointMissing: status === 404 || status === 501 || !status,
      errorMessage: error?.response?.data?.message || error?.message || null
    };
  }
}

export async function updatePrintJobStatusWithAdapter(
  printJobId,
  { status, retryCount, errorMessage = null, printedAt = null }
) {
  if (!useBackendApi || !printJobId) {
    return { ok: false, statusCode: null, source: 'fallback' };
  }

  try {
    const payload = { status };
    if (retryCount !== undefined) payload.retryCount = retryCount;
    if (errorMessage !== undefined) payload.errorMessage = errorMessage;
    if (printedAt !== undefined && printedAt !== null) payload.printedAt = printedAt;

    await updatePrintJobStatus(printJobId, payload);
    return { ok: true, statusCode: 200, source: 'api' };
  } catch (error) {
    return {
      ok: false,
      statusCode: error?.response?.status || null,
      source: 'fallback'
    };
  }
}
