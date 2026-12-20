import ClientError from '../errors/client.error.js';
import * as printJobService from '../services/print-job.service.js';
import { resSuccess } from '../utils/response.js';

export const getPendingJobs = async (req, res, next) => {
  try {
    const { status } = req.query;

    if (status && status !== 'PENDING') {
      throw new ClientError('Only pending status is allowed');
    }

    const pendingJobs = await printJobService.listPendingJobs();
    resSuccess(res, { listPrintJob: pendingJobs }, 'Get pending print jobs succeeded');
  } catch (error) {
    next(error);
  }
};

export const updatePrintJobStatus = async (req, res, next) => {
  try {
    const { printJobId } = req.params;
    const {
      status,
      retryCount,
      retry_count: retryCountSnakeCase,
      errorMessage,
      error_message: errorMessageSnakeCase,
      printedAt,
      printed_at: printedAtSnakeCase,
    } = req.validated;

    const updatedJob = await printJobService.updateStatus(printJobId, {
      status,
      retryCount: retryCount ?? retryCountSnakeCase,
      errorMessage: errorMessage ?? errorMessageSnakeCase,
      printedAt: printedAt ?? printedAtSnakeCase,
    });
    resSuccess(res, updatedJob, 'Print job status updated successfully');
  } catch (error) {
    next(error);
  }
};

export const postReprintJob = async (req, res, next) => {
  try {
    const { printJobId } = req.params;

    const updatedJob = await printJobService.reprint(printJobId);
    resSuccess(res, updatedJob, 'Print job reprinted successfully');
  } catch (error) {
    next(error);
  }
};