#!/usr/bin/env node
/**
 * Simulasi pesanan untuk uji auto-print (lihat iot/docs/testScenarios.md).
 * Tanpa dependency: butuh Node.js 18+ (fetch bawaan).
 *
 * Contoh:
 *   node iot/tools/simulateOrders.mjs --api https://<backend>.onrender.com/api/v1 --count 20 --watch
 *   node iot/tools/simulateOrders.mjs --double            # 1 pesanan dikirim 3x dengan Idempotency-Key sama
 *   node iot/tools/simulateOrders.mjs --parallel --count 5 # 5 pelanggan berbeda pesan di detik yang sama
 *   node iot/tools/simulateOrders.mjs --tricky --count 1  # nama/catatan berisi emoji, aksen & byte kontrol
 *
 * Opsi:
 *   --api <url>      Base URL API (default: env API_BASE_URL atau http://localhost:4000/api/v1)
 *   --count <n>      Jumlah pesanan (default 1, maks 50)
 *   --delay <ms>     Jeda antar pesanan (default 0 = secepatnya, berurutan). Diabaikan saat --parallel
 *   --parallel       Kirim semua pesanan sekaligus (uji pesanan bersamaan)
 *   --double         Kirim setiap pesanan 3x paralel dengan Idempotency-Key yang sama
 *   --tricky         Isi nama & catatan dengan teks "nakal" untuk uji sanitasi struk
 *   --dine-in        Pesanan DINE_IN bayar CASH di meja 5 (default TAKE_AWAY bayar QRIS)
 *   --watch          Tunggu sampai struk tercetak (status PrintJob PRINTED/ERROR) dan ukur waktunya
 *   --timeout <s>    Batas tunggu --watch dalam detik (default 120)
 *
 * Kode dipecah per tanggung jawab di folder ./simulator/:
 *   SimulatorOptions (opsi CLI), OrderApiClient (REST API), OrderFactory (payload pesanan),
 *   OrderSimulator (kirim pesanan), PrintWatcher (pantau sampai tercetak).
 */
import { OrderApiClient } from './simulator/orderApiClient.mjs';
import { OrderFactory } from './simulator/orderFactory.mjs';
import { OrderSimulator } from './simulator/orderSimulator.mjs';
import { PrintWatcher } from './simulator/printWatcher.mjs';
import { SimulatorOptions } from './simulator/simulatorOptions.mjs';

async function main() {
  const options = SimulatorOptions.fromArgv(process.argv.slice(2), process.env);
  const apiClient = new OrderApiClient(options.apiBaseUrl);
  const simulator = new OrderSimulator({
    apiClient,
    orderFactory: new OrderFactory({ isTricky: options.isTricky, isDineIn: options.isDineIn }),
    options
  });

  console.log(`API      : ${options.apiBaseUrl}`);
  console.log(`Mode     : ${options.describe()}`);

  const menus = await apiClient.fetchAvailableMenus();
  console.log(`Menu     : ${menus.length} menu tersedia\n`);

  const results = await simulator.run(menus);
  const created = results.filter((item) => item.ok);
  console.log(`\nSelesai: ${created.length}/${options.count} berhasil dibuat.`);

  for (const [queueNumber, orders] of OrderSimulator.findSharedQueueNumbers(created)) {
    console.log(`Info: nomor antrean ${queueNumber} dipakai ${orders.length} pesanan (dibedakan lewat nama pemesan)`);
  }

  let isPrintOk = true;
  if (options.isWatch && created.length > 0) {
    isPrintOk = await new PrintWatcher({ apiClient, timeoutMs: options.watchTimeoutMs }).watch(created);
  } else {
    console.log('Cek printer: semua nomor antrean di atas harus tercetak, urut, masing-masing 1x.');
  }

  if (created.length < options.count || !isPrintOk) process.exitCode = 1;
}

main().catch((error) => {
  console.error(`Error: ${error.message}`);
  process.exitCode = 1;
});
