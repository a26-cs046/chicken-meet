import ExternalServiceError from "../errors/external-service.error.js";

const { AI_SERVICE_URL, AI_TIMEOUT_MS } = process.env;

export const searchWithAI = async (q, top = 20) => {
  try {
    if (!q || !q.trim()) {
      return [];
    }

    const payload = {
      query: q,
      top_k_search: top,
      model: 'hybrid',
    };

    const controller = new AbortController();
    const timeout = setTimeout(() => {
      controller.abort();
    }, AI_TIMEOUT_MS);

    const response = await fetch(`${AI_SERVICE_URL}/search`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!response.ok) {
      throw new ExternalServiceError(`AI service failed to respond`, response.status);
    }

    const data = await response.json();
    return { status: response.status, data };
  } catch (error) {
    if (error instanceof ExternalServiceError) {
      throw error;
    }
    if (error.name === 'AbortError') {
      throw new ExternalServiceError(`AI service request timed out`, 408);
    }
    throw new ExternalServiceError(`AI service error: ${error.message}`, 500);
  }
}
