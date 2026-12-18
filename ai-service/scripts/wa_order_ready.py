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

from dotenv import load_dotenv

# Muat ai-service/.env dulu (override lokal), lalu fallback ke .env di root chicken-meet/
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

    if not digits.startswith("62") or not (10 <= len(digits) <= 15):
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
        # Format resmi wa.me: hanya angka internasional, tanpa '+', '0' depan, spasi, kurung, atau strip
        base = f"https://wa.me/{phone}"
        return f"{base}?text={encoded_text}" if encoded_text else base
    if mode == "web_direct":
        base = f"https://web.whatsapp.com/send?phone={phone}"
        return f"{base}&text={encoded_text}" if encoded_text else base
    if mode == "desktop":
        base = f"whatsapp://send?phone={phone}"
        return f"{base}&text={encoded_text}" if encoded_text else base

    raise ValueError(f"WA_SEND_MODE tidak dikenal: '{mode}'. Pilih wa_me, web_direct, atau desktop.")


def format_ready_message(
    order_id: str,
    customer_name: str = "Kak",
    items: Optional[list[str]] = None,
    order_type: str = "Takeaway",
    pickup_note: Optional[str] = None,
) -> str:
    """Menyusun teks pemberitahuan bahwa pesanan pembeli sudah siap diambil."""
    now_str = datetime.now(JAKARTA_TZ).strftime("%d/%m/%Y %H:%M WIB")
    greeting_name = customer_name.strip() or "Kak"

    lines = [
        f"Halo {greeting_name}, pesanan kamu di *Warung Mercon & Chicken Meet* sudah *SIAP DIAMBIL*.",
        "------------------------------",
        f"ID Pesanan : {order_id}",
        f"Tipe       : {order_type}",
        f"Waktu Siap : {now_str}",
    ]

    clean_items = [item.strip() for item in (items or []) if item.strip()]
    if clean_items:
        lines.append("")
        lines.append("*Detail Pesanan:*")
        for item in clean_items:
            lines.append(f"- {item}")

    lines.append("")
    if pickup_note and pickup_note.strip():
        lines.append(pickup_note.strip())
    elif order_type.strip().lower() in ("dine-in", "dine in"):
        lines.append("Silakan ambil pesanan di konter pengambilan atau tunjukkan ID Pesanan ke kasir.")
    else:
        lines.append("Silakan langsung mengambil pesanan di kasir dengan menyebutkan nama atau ID Pesanan.")

    lines.append("")
    lines.append("Terima kasih sudah memesan!")
    return "\n".join(lines)


def send_whatsapp_autotype(
    raw_phone: str,
    message: str,
    mode: str = "wa_me",
    wait_open_sec: int = 15,
    typing_mode: str = "paste",
    use_prefill: bool = False,
    press_enter: bool = True,
    dry_run: bool = False,
) -> str:
    """Membuka link WhatsApp, lalu mengetik/tempel pesan (atau prefill URL) dan menekan Enter."""
    # Jika use_prefill=False, sengaja tanpa ?text= agar teks tidak ganda saat auto-input
    url = build_whatsapp_url(
        raw_phone=raw_phone,
        mode=mode,
        prefill_text=message if use_prefill else None,
    )

    print("\n=== TARGET PENGIRIMAN PEMBELI ===")
    print(f"URL   : {url}")
    print(
        f"Mode  : {mode} | Input: {'prefill-url' if use_prefill else typing_mode} "
        f"| Auto-Enter: {press_enter}"
    )
    print("=== ISI PESAN ===")
    print(message)
    print("=================================\n")

    if dry_run:
        print("[DRY-RUN] Tidak membuka browser dan tidak mengirim pesan.")
        return url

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
        print(f"  Lanjut otomatis dalam {remaining:2d} detik...", end="\r", flush=True)
        time.sleep(1)

    if not use_prefill:
        print("\n[INFO] Memasukkan pesan ke kolom chat...")
        modifier = "command" if sys.platform == "darwin" else "ctrl"

        if typing_mode == "paste":
            pyperclip.copy(message)
            pyautogui.hotkey(modifier, "v")
        elif typing_mode == "type":
            safe_message = message.encode("ascii", "ignore").decode("ascii")
            lines = safe_message.splitlines()
            for i, line in enumerate(lines):
                pyautogui.write(line, interval=0.02)
                if i < len(lines) - 1:
                    pyautogui.hotkey("shift", "enter")
        else:
            raise ValueError(
                f"WA_TYPING_MODE tidak dikenal: '{typing_mode}'. Gunakan 'paste' atau 'type'."
            )
    else:
        print("\n[INFO] Pesan diisi melalui parameter ?text= pada URL.")

    if press_enter:
        time.sleep(1.0)
        pyautogui.press("enter")
        print("[OK] Tombol Enter telah ditekan. Cek jendela WhatsApp untuk memastikan terkirim.")
    else:
        print("[INFO] Mode --no-enter aktif. Silakan cek pesan lalu tekan Enter secara manual.")

    return url


def notify_order_ready(
    customer_phone: str,
    order_id: str,
    customer_name: str = "Kak",
    items: Optional[list[str]] = None,
    order_type: str = "Takeaway",
    pickup_note: Optional[str] = None,
    mode_override: Optional[str] = None,
    use_prefill: bool = False,
    press_enter: bool = True,
    dry_run: bool = False,
) -> dict:
    """Fungsi siap panggil (CLI atau modul lain) untuk memberi tahu pembeli."""
    mode = (mode_override or os.getenv("WA_SEND_MODE", "wa_me")).strip()
    wait_open_sec = int(os.getenv("WA_WAIT_OPEN_SEC", "15"))
    typing_mode = os.getenv("WA_TYPING_MODE", "paste").strip().lower()

    message = format_ready_message(
        order_id=order_id,
        customer_name=customer_name,
        items=items,
        order_type=order_type,
        pickup_note=pickup_note,
    )
    url = send_whatsapp_autotype(
        raw_phone=customer_phone,
        message=message,
        mode=mode,
        wait_open_sec=wait_open_sec,
        typing_mode=typing_mode,
        use_prefill=use_prefill,
        press_enter=press_enter,
        dry_run=dry_run,
    )
    return {"url": url, "message": message, "phone": normalize_wa_number(customer_phone)}


def parse_items(raw_items: Optional[str]) -> list[str]:
    if not raw_items:
        return []
    return [part.strip() for part in re.split(r"[,;]", raw_items) if part.strip()]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Pengirim notifikasi pesanan siap diambil ke WhatsApp pembeli."
    )
    parser.add_argument(
        "--phone",
        required=True,
        help="Nomor WhatsApp pembeli (boleh format +628..., 628..., atau 08...).",
    )
    parser.add_argument(
        "--order-id",
        required=True,
        help="ID pesanan, contoh: ORD-301",
    )
    parser.add_argument(
        "--name",
        default="Kak",
        help="Nama pembeli (default: Kak).",
    )
    parser.add_argument(
        "--order-type",
        default="Takeaway",
        help="Tipe pesanan: Takeaway atau Dine-In (default: Takeaway).",
    )
    parser.add_argument(
        "--items",
        default=None,
        help='Daftar menu dipisahkan koma/titik koma, contoh: "1x Paket Ayam Geprek Mercon, 1x Es Teh Manis"',
    )
    parser.add_argument(
        "--note",
        default=None,
        help="Catatan pengambilan tambahan (opsional).",
    )
    parser.add_argument(
        "--mode",
        choices=["wa_me", "web_direct", "desktop"],
        default=None,
        help="Override WA_SEND_MODE dari .env.",
    )
    parser.add_argument(
        "--prefill",
        action="store_true",
        help="Masukkan teks lewat parameter ?text= pada URL (tanpa ketik/paste ulang).",
    )
    parser.add_argument(
        "--no-enter",
        action="store_true",
        help="Jangan tekan Enter otomatis (hanya siapkan pesan di kolom chat).",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Tampilkan URL dan pesan saja tanpa membuka browser atau mengirim.",
    )
    args = parser.parse_args()

    notify_order_ready(
        customer_phone=args.phone,
        order_id=args.order_id,
        customer_name=args.name,
        items=parse_items(args.items),
        order_type=args.order_type,
        pickup_note=args.note,
        mode_override=args.mode,
        use_prefill=args.prefill,
        press_enter=not args.no_enter,
        dry_run=args.dry_run,
    )