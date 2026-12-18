const defaultApiBaseUrl = 'http://localhost:4000/api/v1';

/**
 * Opsi baris perintah simulateOrders.mjs (lihat bantuan di file itu).
 */
export class SimulatorOptions {
  constructor({
    apiBaseUrl = defaultApiBaseUrl,
    count = 1,
    delayMs = 0,
    watchTimeoutMs = 120_000,
    isDouble = false,
    isParallel = false,
    isTricky = false,
    isDineIn = false,
    isWatch = false
  } = {}) {
    this.apiBaseUrl = apiBaseUrl.replace(/\/$/, '');
    this.count = count;
    this.delayMs = delayMs;
    this.watchTimeoutMs = watchTimeoutMs;
    this.isDouble = isDouble;
    this.isParallel = isParallel;
    this.isTricky = isTricky;
    this.isDineIn = isDineIn;
    this.isWatch = isWatch;
  }

  static fromArgv(argv, env = {}) {
    const readFlag = (name) => argv.includes(`--${name}`);
    const readOption = (name, fallback) => {
      const index = argv.indexOf(`--${name}`);
      const value = index >= 0 ? argv[index + 1] : undefined;
      // "--count --double" tanpa angka: jangan sampai "--double" terbaca sebagai nilai
      return value && !value.startsWith('--') ? value : fallback;
    };

    return new SimulatorOptions({
      apiBaseUrl: readOption('api', env.API_BASE_URL || defaultApiBaseUrl),
      count: Math.min(50, Math.max(1, Number(readOption('count', 1)) || 1)),
      delayMs: Math.max(0, Number(readOption('delay', 0)) || 0),
      watchTimeoutMs: Math.max(10, Number(readOption('timeout', 120)) || 120) * 1000,
      isDouble: readFlag('double'),
      isParallel: readFlag('parallel'),
      isTricky: readFlag('tricky'),
      isDineIn: readFlag('dine-in'),
      isWatch: readFlag('watch')
    });
  }

  describe() {
    return [
      `${this.count} pesanan`,
      this.isParallel ? 'dikirim bersamaan' : 'berurutan',
      this.isDouble ? 'masing-masing 3x (uji double submit)' : null,
      this.isTricky ? 'teks nakal' : null,
      this.isWatch ? 'tunggu sampai tercetak' : null
    ].filter(Boolean).join(', ');
  }
}
