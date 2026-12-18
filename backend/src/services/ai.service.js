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
      const details = await response.text();
      throw new ExternalServiceError("AI service failed to respond", response.status, (details ? `: ${JSON.stringify(details)}` : ''));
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

export const fetchRecommendations = async (cartItems, top = 3) => {
  try {
    if (!cartItems?.length) {
      return { data: [], fallback: false };
    }

    const payload = {
      items: cartItems.map((m) => ({
        menu: m.name,
        varian: m.sauce ?? '-',
        qty: m.qty,
        notes: m.notes || m.rawNote || (m.addRice ? 'rice' : 'no rice'),
      })),
      top_k: top,
    };

    const controller = new AbortController();
    const timeout = setTimeout(() => {
      controller.abort();
    }, AI_TIMEOUT_MS);

    const response = await fetch(`${AI_SERVICE_URL}/recommend`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!response.ok) {
      const details = await response.json();
      throw new ExternalServiceError("AI service failed to respond", response.status, (details ? `${JSON.stringify(details)}` : ''));
    }

    const data = await response.json();
    return { data, fallback: false };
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

export const extractNote = async ({ orderId, itemName, quantity, rawNote }) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

  try {
    const response = await fetch(`${AI_SERVICE_URL}/extract-note`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        order_id: orderId,
        item_name: itemName,
        quantity,
        raw_note: rawNote,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const details = await response.text();
      throw new ExternalServiceError(
        'AI service failed to respond',
        response.status,
        details ? `: ${JSON.stringify(details)}` : ''
      );
    }

    return await response.json();
  } catch (error) {
    if (error instanceof ExternalServiceError) {
      throw error;
    }
    if (error.name === 'AbortError') {
      throw new ExternalServiceError('AI service request timed out', 408);
    }
    throw new ExternalServiceError(`AI service error: ${error.message}`, 500);
  } finally {
    clearTimeout(timeout);
  }
};