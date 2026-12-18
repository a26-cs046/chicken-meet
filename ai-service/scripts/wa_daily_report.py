import argparse
import os
import re
import sys
import time
import webbrowser
from datetime import datetime
from pathlib import Path
from typing import Optional
from urllib.parse import quote
from zoneinfo import ZoneInfo

import httpx
from dotenv import load_dotenv

# Muat file ai-service/.env dari lokasi mana pun skrip dijalankan
BASE_DIR = Path(__file__).resolve().parent.parent       # ai-service/
ROOT_DIR = BASE_DIR.parent                              # chicken-meet/
load_dotenv(BASE_DIR / ".env", override=False)          # prioritas override lokal
load_dotenv(ROOT_DIR / ".env", override=False)          # fallback ke .env root (standar tim)

JAKARTA_TZ = ZoneInfo("Asia/Jakarta")


def normalize_wa_number(raw_number: str) -> str:
    """Normalisasi nomor HP ke format internasional angka saja (tanpa '+', '0' depan, spasi, atau strip)."""
    digits = re.sub(r"\D", "", raw_number or "")
    if digits.startswith("0"):
        digits = "62" + digits[1:]
    elif digits.startswith("8"):
        digits = "62" + digits

    if not digits.startswith("62") or len(digits) < 10:
        raise ValueError(
            f"Nomor WhatsApp tidak valid: '{raw_number}'. Gunakan format +628... atau 08..."
        )
    return digits


def build_whatsapp_url(
    raw_phone: str,
    mode: str = "wa_me",
    prefill_text: Optional[str] = None,
) -> str:
    """Membentuk URL WhatsApp sesuai mode yang dipilih."""
    phone = normalize_wa_number(raw_phone)
    encoded_text = quote(prefill_text, safe="") if prefill_text else ""

    if mode == "wa_me":
        # Sesuai format resmi wa.me: tanpa tanda '+', nol di depan, spasi, atau tanda hubung
        base = f"https://wa.me/{phone}"
        return f"{base}?text={encoded_text}" if encoded_text else base
    if mode == "web_direct":
        base = f"https://web.whatsapp.com/send?phone={phone}"
        return f"{base}&text={encoded_text}" if encoded_text else base
    if mode == "desktop":
        base = f"whatsapp://send?phone={phone}"
        return f"{base}&text={encoded_text}" if encoded_text else base

    raise ValueError(f"WA_SEND_MODE tidak dikenal: '{mode}'. Pilih wa_me, web_direct, atau desktop.")


def format_rupiah(amount: float | int) -> str:
    return f"Rp{int(round(amount)):,}".replace(",", ".")


def fetch_daily_sales(target_date: str) -> dict:
    """Mengambil data penjualan harian dari Backend API (atau data contoh jika diizinkan)."""
    api_url = os.getenv("BACKEND_SALES_API_URL", "").strip()
    allow_mock = os.getenv("ALLOW_MOCK_DATA", "true").strip().lower() == "true"

    if api_url:
        try:
            resp = httpx.get(api_url, params={"date": target_date}, timeout=10.0)
            resp.raise_for_status()
            data = resp.json()
            data["date"] = data.get("date", target_date)
            data["is_mock"] = False
            return data
        except Exception as exc:
            print(f"[WARN] Gagal mengambil data dari Backend ({api_url}): {exc}")
            if not allow_mock:
                raise

    if not allow_mock:
        raise RuntimeError(
            "BACKEND_SALES_API_URL belum dikonfigurasi dan ALLOW_MOCK_DATA=false."
        )

    print("[INFO] Menggunakan data contoh untuk pengujian karena Backend API belum terhubung.")
    return {
        "date": target_date,
        "total_orders": 28,
        "total_revenue": 745000,
        "dine_in_count": 16,
        "takeaway_count": 12,
        "cash_total": 315000,
        "qris_total": 430000,
        "top_items": [
            {"name": "Paket Ayam Geprek Mercon", "qty": 15},
            {"name": "Chicken Meet Original Crispy", "qty": 8},
            {"name": "Es Teh Manis Jumbo", "qty": 18},
        ],
        "is_mock": True,
    }


def format_sales_message(report: dict) -> str:
    """Menyusun teks ringkasan penjualan harian siap kirim ke WhatsApp owner."""
    lines = [
        "*LAPORAN PENJUALAN HARIAN*",
        "Warung Mercon & Chicken Meet",
        f"Tanggal: {report.get('date', '-')}",
        "------------------------------",
        f"Total Pesanan Selesai: {report.get('total_orders', 0)}",
        f"Total Omzet: {format_rupiah(report.get('total_revenue', 0))}",
        f"Dine-In: {report.get('dine_in_count', 0)} | Takeaway: {report.get('takeaway_count', 0)}",
        f"Tunai: {format_rupiah(report.get('cash_total', 0))}",
        f"QRIS: {format_rupiah(report.get('qris_total', 0))}",
    ]

    top_items = report.get("top_items") or []
    if top_items:
        lines.append("")
        lines.append("*Menu Terlaris Hari Ini:*")
        for idx, item in enumerate(top_items[:5], start=1):
            lines.append(f"{idx}. {item.get('name', '-')} ({item.get('qty', 0)}x)")

    if report.get("is_mock"):
        lines.append("")
        lines.append("[CATATAN: DATA CONTOH - Backend belum dihubungkan]")

    return "\n".join(lines)


def send_whatsapp_autotype(
    raw_phone: str,
    message: str,
    mode: str = "wa_me",
    wait_open_sec: int = 15,
    typing_mode: str = "paste",
    dry_run: bool = False,
) -> None:
    """Membuka link WhatsApp tanpa prefill teks, lalu mengetik/tempel dan tekan Enter."""
    # Sengaja tanpa ?text= agar teks tidak ganda saat diketik/ditempel otomatis
    url = build_whatsapp_url(raw_phone=raw_phone, mode=mode, prefill_text=None)

    print("\n=== TARGET PENGIRIMAN ===")
    print(f"URL   : {url}")
    print(f"Mode  : {mode} | Auto-Input: {typing_mode}")
    print("=== ISI PESAN ===")
    print(message)
    print("=========================\n")

    if dry_run:
        print("[DRY-RUN] Tidak membuka browser dan tidak mengirim pesan.")
        return

    import pyautogui
    import pyperclip

    # Tetap aktifkan fail-safe: geser mouse ke pojok layar untuk membatalkan paksa
    pyautogui.FAILSAFE = True

    print(f"[INFO] Membuka {url} ...")
    webbrowser.open(url)

    print(
        f"[INFO] Menunggu {wait_open_sec} detik sampai kolom chat aktif "
        "(jangan klik jendela lain)..."
    )
    for remaining in range(wait_open_sec, 0, -1):
        print(f"  Mulai auto-input dalam {remaining:2d} detik...", end="\r", flush=True)
        time.sleep(1)
    print("\n[INFO] Memasukkan pesan ke kolom chat...")

    modifier = "command" if sys.platform == "darwin" else "ctrl"

    if typing_mode == "paste":
        pyperclip.copy(message)
        pyautogui.hotkey(modifier, "v")
    elif typing_mode == "type":
        # pyautogui.write() hanya aman untuk karakter ASCII satu-satu;
        # gunakan Shift+Enter antar baris agar tidak terkirim setengah jalan
        safe_message = message.encode("ascii", "ignore").decode("ascii")
        lines = safe_message.splitlines()
        for i, line in enumerate(lines):
            pyautogui.write(line, interval=0.02)
            if i < len(lines) - 1:
                pyautogui.hotkey("shift", "enter")
    else:
        raise ValueError(f"WA_TYPING_MODE tidak dikenal: '{typing_mode}'. Gunakan 'paste' atau 'type'.")

    time.sleep(1.0)
    pyautogui.press("enter")
    print("[OK] Tombol Enter telah ditekan. Cek jendela WhatsApp untuk memastikan terkirim.")


def execute_daily_job(
    mode_override: Optional[str] = None,
    dry_run: bool = False,
) -> None:
    raw_phone = os.getenv("OWNER_WA_NUMBER", "").strip()
    if not raw_phone:
        raise RuntimeError("OWNER_WA_NUMBER belum diisi di file ai-service/.env.")

    mode = (mode_override or os.getenv("WA_SEND_MODE", "wa_me")).strip()
    wait_open_sec = int(os.getenv("WA_WAIT_OPEN_SEC", "15"))
    typing_mode = os.getenv("WA_TYPING_MODE", "paste").strip().lower()

    today_str = datetime.now(JAKARTA_TZ).strftime("%Y-%m-%d")
    report = fetch_daily_sales(today_str)
    message = format_sales_message(report)
    send_whatsapp_autotype(
        raw_phone=raw_phone,
        message=message,
        mode=mode,
        wait_open_sec=wait_open_sec,
        typing_mode=typing_mode,
        dry_run=dry_run,
    )


def run_scheduler(mode_override: Optional[str] = None, dry_run: bool = False) -> None:
    target_hour = int(os.getenv("WA_REPORT_HOUR", "20"))
    target_minute = int(os.getenv("WA_REPORT_MINUTE", "0"))
    last_sent_date: Optional[str] = None

    print(
        f"[SCHEDULER AKTIF] Menunggu jadwal harian pukul "
        f"{target_hour:02d}:{target_minute:02d} WIB (Asia/Jakarta). Tekan Ctrl+C untuk berhenti."
    )

    try:
        while True:
            now = datetime.now(JAKARTA_TZ)
            today_str = now.strftime("%Y-%m-%d")

            if (
                now.hour == target_hour
                and now.minute == target_minute
                and last_sent_date != today_str
            ):
                print(f"\n[TRIGGER] {now.strftime('%Y-%m-%d %H:%M:%S WIB')} - Menjalankan laporan harian...")
                try:
                    execute_daily_job(mode_override=mode_override, dry_run=dry_run)
                    last_sent_date = today_str
                except Exception as exc:
                    print(f"[ERROR] Gagal menjalankan laporan harian: {exc}")
                    # Hindari spam retry di menit yang sama
                    last_sent_date = today_str

            time.sleep(15)
    except KeyboardInterrupt:
        print("\n[INFO] Scheduler dihentikan.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Pengirim otomatis laporan penjualan harian ChickenMeet ke WhatsApp owner."
    )
    parser.add_argument(
        "--test-now",
        action="store_true",
        help="Kirim/jalankan sekarang juga tanpa menunggu jam 20:00 WIB.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Tampilkan URL dan pesan saja tanpa membuka browser atau menekan Enter.",
    )
    parser.add_argument(
        "--mode",
        choices=["wa_me", "web_direct", "desktop"],
        default=None,
        help="Override WA_SEND_MODE dari .env.",
    )
    args = parser.parse_args()

    if args.test_now:
        execute_daily_job(mode_override=args.mode, dry_run=args.dry_run)
    else:
        run_scheduler(mode_override=args.mode, dry_run=args.dry_run)