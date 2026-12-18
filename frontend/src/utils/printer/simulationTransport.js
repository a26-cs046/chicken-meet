/**
 * Jalur tanpa hardware untuk demo / uji di laptop: hanya menunggu seolah-olah mencetak.
 */
export class SimulationTransport {
  constructor({ durationMs = 1400 } = {}) {
    this.durationMs = durationMs;
  }

  async print() {
    await new Promise((resolve) => setTimeout(resolve, this.durationMs));
    return { ok: true, transport: 'simulation', durationSec: this.durationMs / 1000 };
  }
}
