"""
generate_dataset.py
===================
Membuat DATA SIMULASI (dummy) log pesanan Warung Mercon & Chicken Meet
untuk Capstone Asah 2026 — Tim A26-CS046 (bagian Data Science).

Data ini BUKAN transaksi nyata. Dipakai untuk menyiapkan dan menguji metode
analisis Order Lead Time dan Order Accuracy sebelum sistem dipakai di warung.

Alur skrip
----------
Tahap 1  Membangun struktur pesanan (jumlah pesanan, jam, item, waktu proses,
         status) untuk 2 alur:
           - "Manual (WA diteruskan)"  : 26 Okt – 8 Nov 2026 (kondisi sebelum sistem)
           - "Web Auto-Print"          : 9 – 22 Nov 2026 (simulasi sistem baru)
         Tahap ini memakai KATALOG_DASAR (katalog menu versi awal) dan seed 46
         agar hasilnya sama persis dengan dataset yang sudah dipakai tim.
Tahap 2  Menyisipkan masalah kualitas data (duplikat, format tanggal, status,
         salah catat item, dll) dan mencatat semuanya di kunci_skenario.
Tahap 3  Menerapkan MENU WARUNG ASLI (nama, harga, varian sesuai foto menu)
         dan aturan bisnis terbaru tim.
Tahap 4  Menyimpan hasil:
           datasets/raw/*.csv           (satu CSV per tabel)
           datasets/dataset_mentah.xlsx (semua tabel mentah dalam 1 workbook)

Cara pakai
----------
    python scripts/generate_dataset.py
    python scripts/generate_dataset.py --out datasets --seed 46
"""
import argparse
import math
import random
import re
from datetime import date, datetime, timedelta
from pathlib import Path

import pandas as pd
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

# =============================================================================
# KONFIGURASI
# =============================================================================
ALUR_M = "Manual (WA diteruskan)"
ALUR_A = "Web Auto-Print"
START = date(2026, 10, 26)
DAYS = 28                       # 14 hari manual + 14 hari web
JAM_SIBUK = (12, 13, 18, 19, 20)

# Katalog dasar dipakai Tahap 1 (struktur & peluang pemesanan).
# Format: (id, kategori, nama, daftar varian, harga)
BUMBU_DASAR = ["Biasa", "Mercon", "Woku"]
KATALOG_DASAR = [
    ("M01", "Olahan Bumbu", "Ceker Mercon", BUMBU_DASAR, 15000),
    ("M02", "Olahan Bumbu", "Ceker Tanpa Tulang Mercon", BUMBU_DASAR, 18000),
    ("M03", "Olahan Bumbu", "Sayap Mercon (3 pcs)", BUMBU_DASAR, 20000),
    ("M04", "Olahan Bumbu", "Bakso Mercon", BUMBU_DASAR, 15000),
    ("M05", "Ayam Goreng Krispi", "Chicken Wings Goreng (3 pcs)", ["Sambal Matah", "Tanpa Sambal"], 18000),
    ("M06", "Ayam Goreng Krispi", "Chicken Pop (M)", ["-"], 12000),
    ("M07", "Ayam Goreng Krispi", "Kulit Crispy", ["-"], 10000),
    ("M08", "Pelengkap", "Nasi Daun Jeruk", ["-"], 6000),
    ("M09", "Minuman", "Teh Pucuk", ["-"], 5000),
    ("M10", "Minuman", "Nutrisari", ["-"], 5000),
    ("M11", "Minuman", "Good Day", ["-"], 5000),
    ("M12", "Minuman", "Air Mineral", ["-"], 4000),
]
MAIN = [m for m in KATALOG_DASAR if m[1] in ("Olahan Bumbu", "Ayam Goreng Krispi")]
MAIN_W = [16, 8, 20, 10, 16, 10, 8]          # bobot popularitas menu utama
DRINKS = [m for m in KATALOG_DASAR if m[1] == "Minuman"]
NASI = KATALOG_DASAR[7]
BY_NAME = {m[2]: m for m in KATALOG_DASAR}

# Menu warung asli (sesuai foto menu + revisi tim)
V_SAUS = "Saus, Sambal Mercon, Sambal Matah, Bumbu Woku"
VARIAN_SAUS = ["Saus", "Sambal Mercon", "Sambal Matah", "Bumbu Woku"]
MENU_WARUNG = [
    ("M01", "Ceker", "Ceker Mercon", "-", 17000),
    ("M02", "Ceker", "Dakbal Mercon", "-", 25000),
    ("M03", "Ceker", "Ceker Mix Sayap", "-", 30000),
    ("M04", "Bakso Mercon", "Bakso Mercon", "-", 15000),
    *[(f"M{5 + i:02d}", "Sayap Mercon", f"Sayap Mercon ({n} Sayap)", "-", p)
      for i, (n, p) in enumerate([(2, 17000), (3, 24000), (4, 30000), (5, 36000), (6, 42000), (7, 48000), (8, 54000)])],
    *[(f"M{12 + i:02d}", "Spicy Chicken Wings", f"Spicy Chicken Wings ({n} pcs)", V_SAUS, p)
      for i, (n, p) in enumerate([(4, 14000), (5, 17000), (8, 27000), (10, 32000), (15, 45000)])],
    ("M17", "Chicken Pop", "Chicken Pop (Size M)", V_SAUS, 17000),
    ("M18", "Chicken Pop", "Chicken Pop (Size L)", V_SAUS, 21000),
    ("M19", "Kulit Crispy", "Kulit Crispy (Size M)", V_SAUS, 17000),
    ("M20", "Kulit Crispy", "Kulit Crispy (Size L)", V_SAUS, 21000),
    ("M21", "Paket Nasi", "Sayap Mercon 1 + Nasi", "-", 13000),
    ("M22", "Paket Nasi", "Sayap Mercon 2 + Nasi", "-", 20000),
    ("M23", "Paket Nasi", "Sayap Mercon 3 + Nasi", "-", 26000),
    ("M24", "Paket Nasi", "2pcs Chicken Wings + Nasi", V_SAUS, 11000),
    ("M25", "Paket Nasi", "4pcs Chicken Wings + Nasi", V_SAUS, 18000),
    ("M26", "Paket Nasi", "6pcs Chicken Wings + Nasi", V_SAUS, 24000),
    ("M27", "Paket Nasi", "Chicken Pop + Nasi", V_SAUS, 18000),
    ("M28", "Paket Nasi", "Kulit Crispy + Nasi", V_SAUS, 18000),
    ("M29", "Paket Nasi", "Nasi", "-", 5000),
    ("M30", "Minuman", "Nutrisari", "-", 5000),
    ("M31", "Minuman", "Tea Jus", "-", 4000),
    ("M32", "Minuman", "Good Day", "-", 7000),
    ("M33", "Minuman", "Chocolatos", "-", 7000),
    ("M34", "Minuman", "Teh Pucuk", "-", 5000),
    ("M35", "Minuman", "Floridina", "-", 5000),
    ("M36", "Minuman", "Sanqua", "-", 3000),
    ("M37", "Ceker", "Ceker Mix Bakso Mercon", "-", 20000),
    ("M38", "Indomie", "Indomie Goreng", "-", 8000),
    ("M39", "Indomie", "Indomie Goreng + Telor", "-", 13000),
]
HARGA = {m[2]: m[4] for m in MENU_WARUNG}
VARIAN = {m[2]: m[3] for m in MENU_WARUNG}

# Pemetaan katalog dasar -> menu warung
PEMETAAN_MENU = {
    "Ceker Mercon": "Ceker Mercon",
    "Ceker Tanpa Tulang Mercon": "Dakbal Mercon",
    "Sayap Mercon (3 pcs)": "Sayap Mercon (3 Sayap)",
    "Bakso Mercon": "Bakso Mercon",
    "Chicken Wings Goreng (3 pcs)": "Spicy Chicken Wings (4 pcs)",
    "Chicken Pop (M)": "Chicken Pop (Size M)",
    "Kulit Crispy": "Kulit Crispy (Size M)",
    "Nasi Daun Jeruk": "Nasi",
    "Teh Pucuk": "Teh Pucuk",
    "Nutrisari": "Nutrisari",
    "Good Day": "Good Day",
    "Air Mineral": "Sanqua",
}
# Singkatan (noise penulisan) untuk data rekaman
SINGKATAN_DASAR = {"Nasi Daun Jeruk": "Nasi DJ", "Ceker Tanpa Tulang Mercon": "Ceker Tnp Tulang Mercon",
                   "Sayap Mercon (3 pcs)": "Sayap Mercon 3pcs", "Chicken Wings Goreng (3 pcs)": "Chicken Wings Goreng 3pcs"}
SINGKATAN_WARUNG = {"Nasi": "Nasi Putih", "Sayap Mercon (3 Sayap)": "Sayap Mercon 3s",
                    "Dakbal Mercon": "Dakbal Mrcn", "Spicy Chicken Wings (4 pcs)": "Spicy Wings 4pcs"}

NOTES = ["nasinya dipisah ya", "ayamnya dipisah, tanpa daun jeruk", "pedesnya jangan kebangetan",
         "extra pedes ya kak", "sambal dipisah", "bumbunya dibanyakin", "ga pake bawang goreng",
         "bungkusnya dipisah per porsi", "minumnya ga pake es", "sendoknya 2 ya",
         "tolong cepet ya kak udah laper", "kuahnya dikit aja", "???", "ok"]
NAMES = ["Budi", "Sari", "Andi", "Dewi", "Rizky", "Nabila", "Fajar", "Putri", "Dimas", "Aulia",
         "Raka", "Salsa", "Bagas", "Tiara", "Yoga", "Intan", "Farhan", "Keisha", "Arya", "Nadia",
         "Gilang", "Citra", "Reza", "Amel", "Bima", "Zahra", "Ilham", "Vina", "Kevin", "Laras"]


# =============================================================================
# TAHAP 1–2: STRUKTUR PESANAN + SKENARIO MASALAH DATA
# =============================================================================
def generate_base(seed):
    rnd = random.Random(seed)

    def pick_hour():
        # jam buka 11:00–22:00, puncak siang & malam
        return rnd.choices(list(range(11, 22)), [6, 12, 11, 5, 4, 5, 9, 13, 12, 7, 3])[0]

    def lognorm(median, sigma):
        return median * math.exp(rnd.gauss(0, sigma))

    orders, ref_items = [], []
    oid = 0
    for d in range(DAYS):
        day = START + timedelta(days=d)
        alur = ALUR_M if d < 14 else ALUR_A
        n = rnd.randint(9, 14) + (3 if day.weekday() >= 5 else 0)   # akhir pekan lebih ramai
        stamps = sorted(datetime(day.year, day.month, day.day, pick_hour(), rnd.randint(0, 59), rnd.randint(0, 59))
                        for _ in range(n))
        for i, rec in enumerate(stamps):
            oid += 1
            o_id = f"ORD-{oid:04d}"
            peak = rec.hour in JAM_SIBUK

            # ---- isi pesanan (data acuan) ----
            items = []
            for _ in range(rnd.choices([1, 2, 3], [55, 35, 10])[0]):
                m = rnd.choices(MAIN, MAIN_W)[0]
                var = rnd.choice(m[3])
                qty = rnd.choices([1, 2, 3], [75, 20, 5])[0]
                if any(it[0] == m[2] and it[1] == var for it in items):
                    continue
                items.append([m[2], var, qty, m[4], ""])
            if rnd.random() < 0.7:
                items.append([NASI[2], "-", rnd.choices([1, 2], [80, 20])[0], NASI[4], ""])
            if rnd.random() < 0.6:
                dm = rnd.choice(DRINKS)
                items.append([dm[2], "-", rnd.choices([1, 2], [85, 15])[0], dm[4], ""])
            note = rnd.choice(NOTES) if rnd.random() < 0.35 else ""
            if note:
                items[0][4] = note
            total = sum(it[2] * it[3] for it in items)
            n_food = sum(it[2] for it in items if BY_NAME[it[0]][1] != "Minuman")

            # ---- waktu ----
            if alur == ALUR_M:
                # WA diteruskan pemilik -> dibaca karyawan; lama saat jam sibuk
                notif = rec + timedelta(minutes=lognorm(24 if peak else 5, 0.35 if peak else 0.5))
            else:
                r = rnd.random()
                if r < 0.93:
                    sec = rnd.uniform(3, 14)            # struk normal
                elif r < 0.98:
                    sec = rnd.uniform(16, 40)           # cetak > target 15 detik
                else:
                    sec = rnd.uniform(60, 300)          # printer error / cetak ulang
                notif = rec + timedelta(seconds=sec)
            start = notif + timedelta(minutes=rnd.uniform(2, 8) if peak else rnd.uniform(0.3, 3))
            prep = 5 + 1.5 * n_food + rnd.uniform(-1.5, 3)
            comp = start + timedelta(minutes=max(4, prep))

            status = "Selesai"
            if alur == ALUR_M:
                wait = (notif - rec).total_seconds() / 60
                cancel_p = 0.03 + (0.12 if wait > 30 else 0)   # menunggu lama -> batal
            else:
                cancel_p = 0.015
            if rnd.random() < cancel_p:
                status = "Dibatalkan"
                start = comp = None
            elif day == START + timedelta(days=DAYS - 1) and i >= n - 2:
                status = "Diproses"
                comp = None

            # ---- jenis pesanan & pembayaran ----
            tipe = rnd.choices(["Takeaway", "Dine-In"], [65, 35])[0]
            if tipe == "Takeaway":
                pay = "QRIS"                                     # takeaway wajib QRIS
            elif alur == ALUR_A:
                pay = "Tunai di Kasir" if total <= 40000 and rnd.random() < 0.55 else "QRIS"
            else:
                pay = rnd.choice(["Tunai di Kasir", "QRIS"])
            orders.append(dict(order_id=o_id, order_date=day, alur=alur, customer_name=rnd.choice(NAMES),
                               queue_no=i + 1, order_type=tipe, payment_method=pay, received_at=rec,
                               notified_at=notif if status != "Dibatalkan" or rnd.random() < 0.6 else None,
                               started_at=start, completed_at=comp, order_status=status,
                               total_price=total, notes_raw=note, n_items=len(items)))
            for k, it in enumerate(items, 1):
                ref_items.append(dict(order_id=o_id, item_no=k, menu=it[0], varian=it[1], qty=it[2],
                                      unit_price=it[3], notes=it[4]))

    # ---------------- skenario masalah data (kunci) ----------------
    scen = {o["order_id"]: [] for o in orders}

    def flag(o_id, kind, ket):
        scen[o_id].append((kind, ket))

    done = [o for o in orders if o["order_status"] == "Selesai"]

    def sample(pool, k, exclude=()):
        return rnd.sample([o for o in pool if o["order_id"] not in exclude], k)

    used = set()
    for o in sample(done, 5):
        o["completed_at"] = None; used.add(o["order_id"])
        flag(o["order_id"], "TIMESTAMP_KOSONG", "completed_at kosong padahal status Selesai -> tidak bisa dihitung lead time, tetap bisa dinilai akurasinya")
    for o in sample(done, 4, used):
        o["completed_at"] = o["received_at"] - timedelta(minutes=rnd.randint(5, 40)); used.add(o["order_id"])
        flag(o["order_id"], "URUTAN_WAKTU_TIDAK_LOGIS", "completed_at lebih awal dari received_at")
    for o in sample(done, 3, used):
        o["started_at"] = o["received_at"] - timedelta(minutes=rnd.randint(2, 10)); used.add(o["order_id"])
        flag(o["order_id"], "URUTAN_WAKTU_TIDAK_LOGIS", "started_at lebih awal dari received_at")
    for o in sample(done, 3, used):
        o["completed_at"] = o["received_at"] + timedelta(minutes=rnd.randint(180, 420)); used.add(o["order_id"])
        flag(o["order_id"], "OUTLIER_DURASI", "completed_at terlalu jauh (lupa update status); perlu diputuskan dikeluarkan atau tidak")
    fmts = ["%d/%m/%Y %H:%M", "%Y/%m/%d %H:%M:%S", "%d-%m-%Y %H.%M", "%m/%d/%Y %I:%M %p"]
    textfmt = {}
    for o in sample(orders, 10, used):
        col = rnd.choice(["received_at", "completed_at"]) if o["completed_at"] else "received_at"
        textfmt[(o["order_id"], col)] = rnd.choice(fmts)
        flag(o["order_id"], "FORMAT_TANGGAL", f"{col} tersimpan sebagai teks dengan format berbeda; perlu diseragamkan (nilainya benar)")
    status_var = {"Selesai": ["selesai", "SELESAI", "Selesai ", "completed"], "Dibatalkan": ["batal", "Cancelled"], "Diproses": ["diproses"]}
    for o in rnd.sample(orders, 22):
        v = rnd.choice(status_var[o["order_status"]])
        flag(o["order_id"], "STATUS_TIDAK_SERAGAM", f"order_status ditulis '{v}' (seharusnya '{o['order_status']}')")
        o["status_raw"] = v
    for o in rnd.sample(orders, 4):
        raw = rnd.choice([o["order_id"].lower(), " " + o["order_id"], o["order_id"] + " "])
        o["id_raw"] = raw
        flag(o["order_id"], "FORMAT_ORDER_ID", f"order_id tertulis '{raw}' -> perlu TRIM/UPPER")
    # pembayaran: dine-in tunai bernominal besar (SESUAI aturan terbaru) & takeaway tunai (MELANGGAR)
    for o in [x for x in orders if x["alur"] == ALUR_A and x["order_type"] == "Dine-In" and x["total_price"] > 40000][:2]:
        o["payment_method"] = "Tunai di Kasir"
        flag(o["order_id"], "TUNAI_DINE_IN_SESUAI", "Dine-In bayar Tunai di Kasir: SESUAI aturan terbaru (batas tunai Rp40.000 dihapus), bukan pelanggaran")
    for o in [x for x in orders if x["alur"] == ALUR_A and x["order_type"] == "Takeaway"][5:7]:
        o["payment_method"] = "Tunai di Kasir"
        flag(o["order_id"], "ATURAN_BAYAR", "Takeaway bayar Tunai di Kasir (aturan terbaru: take away wajib QRIS berapa pun nominalnya)")
    for o in orders:
        if o["alur"] == ALUR_A and o["notified_at"] and (o["notified_at"] - o["received_at"]).total_seconds() > 15:
            flag(o["order_id"], "CETAK_LEBIH_15_DETIK", "struk tercetak > 15 detik setelah pesanan diterima (melebihi target project plan)")

    # ---------------- data rekaman sistem/struk ----------------
    rec_items, ref_by = [], {}
    for r in ref_items:
        ref_by.setdefault(r["order_id"], []).append(r)
    no_record = set(o["order_id"] for o in rnd.sample([o for o in orders if o["order_status"] != "Dibatalkan"], 4))
    for oid_ in no_record:
        flag(oid_, "TANPA_PASANGAN", "tidak ada rekaman item di order_items_recorded -> tidak bisa dinilai akurasinya")
    for o in orders:
        oid_ = o["order_id"]
        if oid_ in no_record:
            continue
        items = [dict(x) for x in ref_by[oid_]]
        err_p = 0.27 if o["alur"] == ALUR_M else 0.06        # salah catat lebih sering di alur manual
        if rnd.random() < err_p:
            kinds = ["ITEM_HILANG", "QTY_SALAH", "VARIAN_SALAH", "CATATAN_HILANG", "HARGA_SALAH", "ITEM_TAMBAHAN"]
            w = [30, 20, 18, 15, 7, 10] if o["alur"] == ALUR_M else [10, 15, 15, 45, 10, 5]
            kind = rnd.choices(kinds, w)[0]
            nasi = [x for x in items if x["menu"] == NASI[2]]
            if kind == "ITEM_HILANG" and len(items) > 1:
                victim = nasi[0] if nasi and rnd.random() < 0.6 else rnd.choice(items[1:])
                items.remove(victim)
                flag(oid_, "MISMATCH_ITEM_HILANG", f"'{victim['menu']}' tidak tercatat di struk")
            elif kind == "CATATAN_HILANG" and any(x["notes"] for x in items):
                x = [x for x in items if x["notes"]][0]
                flag(oid_, "MISMATCH_CATATAN_HILANG", f"catatan '{x['notes']}' tidak terbawa ke rekaman")
                x["notes"] = ""
            elif kind == "VARIAN_SALAH" and any(len(BY_NAME[x["menu"]][3]) > 1 for x in items):
                x = [x for x in items if len(BY_NAME[x["menu"]][3]) > 1][0]
                new = rnd.choice([v for v in BY_NAME[x["menu"]][3] if v != x["varian"]])
                flag(oid_, "MISMATCH_VARIAN", f"varian {x['menu']}: acuan '{x['varian']}' tercatat '{new}'")
                x["varian"] = new
            elif kind == "HARGA_SALAH":
                x = rnd.choice(items)
                new = x["unit_price"] + rnd.choice([-2000, -1000, 1000, 2000])
                flag(oid_, "MISMATCH_HARGA", f"harga {x['menu']}: acuan {x['unit_price']} tercatat {new}")
                x["unit_price"] = new
            elif kind == "ITEM_TAMBAHAN":
                dm = rnd.choice(DRINKS)
                if not any(x["menu"] == dm[2] for x in items):
                    items.append(dict(order_id=oid_, item_no=len(items) + 1, menu=dm[2], varian="-", qty=1, unit_price=dm[4], notes=""))
                    flag(oid_, "MISMATCH_ITEM_TAMBAHAN", f"'{dm[2]}' tercatat padahal tidak dipesan")
            else:
                x = rnd.choice(items)
                new = x["qty"] + rnd.choice([-1, 1]) if x["qty"] > 1 else 2
                flag(oid_, "MISMATCH_QTY", f"qty {x['menu']}: acuan {x['qty']} tercatat {new}")
                x["qty"] = new
        for k, x in enumerate(items, 1):
            x["item_no"] = k
            rec_items.append(x)

    # noise penulisan (BUKAN salah catat; harus dinormalisasi saat cleaning)
    for x in rnd.sample(rec_items, 25):
        t = rnd.choice(["lower", "space", "rp", "abbr"])
        x["noise"] = t
        if t == "lower":
            x["menu"] = x["menu"].lower()
        elif t == "space":
            x["menu"] = "  " + x["menu"] + " "
        elif t == "rp":
            x["unit_price"] = f"Rp{x['unit_price']:,}".replace(",", ".")
        else:
            x["menu"] = SINGKATAN_DASAR.get(x["menu"], x["menu"].upper())
        flag(x["order_id"], "NOISE_FORMAT_ITEM", f"penulisan item ({t}) berbeda tapi isinya sama -> normalisasi, BUKAN mismatch")
    # rekaman uji coba tanpa data acuan
    for j in range(2):
        ghost = f"ORD-{9001 + j}"
        rec_items.append(dict(order_id=ghost, item_no=1, menu="Sayap Mercon (3 pcs)", varian="Mercon", qty=1, unit_price=20000, notes=""))
        scen[ghost] = [("TANPA_ACUAN", "order_id ada di rekaman tapi tidak ada di data acuan / orders_raw (pesanan uji coba)")]

    # baris pesanan ganda (double submit)
    order_rows = list(orders)
    for o in rnd.sample(done, 6):
        order_rows.append(o)
        flag(o["order_id"], "DUPLIKAT_ORDER_ID", "baris pesanan tercatat 2x (double submit) -> hapus salah satu")
    order_rows.sort(key=lambda o: (o["received_at"], o["order_id"]))

    # event log (format per kejadian)
    events = []
    for o in orders:
        events.append((o["order_id"], "ORDER_DITERIMA", o["received_at"]))
        if o["notified_at"]:
            events.append((o["order_id"], "STRUK_TERCETAK" if o["alur"] == ALUR_A else "WA_DIBACA_KARYAWAN", o["notified_at"]))
        if o["order_status"] == "Dibatalkan":
            events.append((o["order_id"], "DIBATALKAN", (o["notified_at"] or o["received_at"]) + timedelta(minutes=rnd.randint(3, 25))))
            continue
        if o["started_at"]:
            events.append((o["order_id"], "MULAI_DIPROSES", o["started_at"]))
        if o["completed_at"]:
            events.append((o["order_id"], "SELESAI", o["completed_at"]))
    events.sort(key=lambda e: (e[2], e[0]))
    return orders, order_rows, ref_items, rec_items, events, scen, textfmt


# =============================================================================
# TAHAP 3: MENU WARUNG ASLI
# =============================================================================
def _core(v):
    return re.sub(r"\s+", " ", str(v).strip())


def _canon_dasar(v):
    """Nama katalog dasar dari tulisan apa pun (huruf kecil, spasi, singkatan)."""
    c = _core(v).lower()
    for full, ab in SINGKATAN_DASAR.items():
        if ab.lower() == c:
            return full
    for full in PEMETAAN_MENU:
        if full.lower() == c:
            return full
    raise ValueError(f"menu tidak dikenal: {v!r}")


def _tulis_ulang(v, dasar, baru):
    """Pertahankan gaya penulisan (noise) saat nama diganti ke menu warung."""
    s, c = str(v), _core(v)
    if c == SINGKATAN_DASAR.get(dasar):
        return SINGKATAN_WARUNG[baru]
    out = baru.lower() if c == dasar.lower() and c != dasar else baru.upper() if c == dasar.upper() and c != dasar else baru
    return s.replace(c, out) if s != c else out


def _varian_wings(oid):
    pick = random.Random("wings-" + oid).sample(VARIAN_SAUS, 2)
    return {"Sambal Matah": pick[0], "Tanpa Sambal": pick[1]}


def apply_menu_warung(orders, order_rows, ref_items, rec_items, scen):
    for items in (ref_items, rec_items):
        for x in items:
            oid = x["order_id"].strip().upper()
            dasar = _canon_dasar(x["menu"])
            baru = PEMETAAN_MENU[dasar]
            x["menu"] = _tulis_ulang(x["menu"], dasar, baru)
            # harga: harga menu warung (+ selisih bila memang skenario salah harga)
            p = x["unit_price"]
            if isinstance(p, str):
                x["unit_price"] = f"Rp{HARGA[baru]:,}".replace(",", ".")
            else:
                x["unit_price"] = HARGA[baru] + (p - BY_NAME[dasar][4])
            # varian
            if dasar == "Chicken Wings Goreng (3 pcs)":
                x["varian"] = _varian_wings(oid)[x["varian"]]
            elif VARIAN[baru] == "-":
                x["varian"] = "-"
            else:
                x["varian"] = random.Random(f"var-{oid}-{baru}").choice(VARIAN_SAUS)
            x["_menu_baru"] = baru

    # menu tanpa varian yang muncul 2x dalam 1 pesanan -> digabung (qty dijumlah)
    def gabung(items):
        out, seen = [], {}
        for x in items:
            key = (x["order_id"].strip().upper(), x["_menu_baru"], x["varian"])
            if key in seen:
                y = seen[key]
                y["qty"] += x["qty"]
                if isinstance(x["unit_price"], str):
                    y["unit_price"] = x["unit_price"]
                if x["menu"] != x["_menu_baru"]:
                    y["menu"] = x["menu"]
                if x["notes"]:
                    y["notes"] = (y["notes"] + "; " if y["notes"] else "") + x["notes"]
            else:
                y = dict(x)
                seen[key] = y
                out.append(y)
        cnt = {}
        for y in out:
            o_ = y["order_id"].strip().upper()
            cnt[o_] = cnt.get(o_, 0) + 1
            y["item_no"] = cnt[o_]
        return out

    ref_items[:] = gabung(ref_items)
    rec_items[:] = gabung(rec_items)

    tot, n_it = {}, {}
    for x in ref_items:
        tot[x["order_id"]] = tot.get(x["order_id"], 0) + x["qty"] * x["unit_price"]
        n_it[x["order_id"]] = n_it.get(x["order_id"], 0) + 1
    for o in orders:
        o["total_price"] = tot[o["order_id"]]
        o["n_items"] = n_it[o["order_id"]]

    # perbarui teks kunci + hapus skenario salah-varian pada menu yang kini tanpa varian
    ganti_varian = {"Biasa": "Saus", "Mercon": "Sambal Mercon", "Woku": "Bumbu Woku"}
    urut = sorted(PEMETAAN_MENU, key=len, reverse=True)
    for oid, lst in scen.items():
        baru_lst = []
        for kind, ket in lst:
            for d in urut:
                b = PEMETAAN_MENU[d]
                if d != b:
                    ket = ket.replace(f"'{d}'", f"'{b}'").replace(f" {d}:", f" {b}:")
            if kind == "MISMATCH_VARIAN":
                if "Spicy Chicken Wings" not in ket:
                    continue          # menu tanpa varian -> salah varian tidak mungkin terjadi
                mp = _varian_wings(oid)
                ket = re.sub(r"'(Sambal Matah|Tanpa Sambal)'", lambda m: "'" + mp[m.group(1)] + "'", ket)
            baru_lst.append((kind, ket))
        scen[oid] = baru_lst


# =============================================================================
# TAHAP 4: SIMPAN
# =============================================================================
DT = "%Y-%m-%d %H:%M:%S"
ORDER_COLS = ["order_id", "order_date", "alur_pemesanan", "customer_name", "queue_no", "order_type", "payment_method",
              "received_at", "notified_at", "started_at", "completed_at", "order_status", "jumlah_item", "total_price", "notes_raw"]
ITEM_COLS = ["order_id", "item_no", "menu", "varian", "qty", "unit_price", "subtotal", "notes"]


def build_tables(orders, order_rows, ref_items, rec_items, events, scen, textfmt):
    ord_by = {o["order_id"]: o for o in orders}

    def tval(o, col):
        v = o[col]
        if v is None:
            return None
        f = textfmt.get((o["order_id"], col))
        return v.strftime(f) if f else v.replace(microsecond=0)

    o_rows = [[o.get("id_raw", o["order_id"]), o["order_date"], o["alur"], o["customer_name"], o["queue_no"],
               o["order_type"], o["payment_method"], tval(o, "received_at"), tval(o, "notified_at"),
               tval(o, "started_at"), tval(o, "completed_at"), o.get("status_raw", o["order_status"]),
               o["n_items"], o["total_price"], o["notes_raw"]] for o in order_rows]

    def irows(lst):
        return [[x["order_id"], x["item_no"], x["menu"], x["varian"], x["qty"], x["unit_price"],
                 x["qty"] * x["unit_price"] if isinstance(x["unit_price"], int) else None, x["notes"]] for x in lst]

    rec_sorted = sorted(rec_items, key=lambda x: (x["order_id"], x["item_no"]))
    e_rows = [[e[0], e[1], e[2].replace(microsecond=0)] for e in events]
    k_rows = [[oid, ord_by[oid]["alur"] if oid in ord_by else "-", kind, ket]
              for oid in sorted(scen) for kind, ket in scen[oid]]
    m_rows = [list(m) for m in MENU_WARUNG]
    return {
        "master_menu": (["menu_id", "kategori", "nama_menu", "varian_tersedia", "harga_satuan"], m_rows),
        "orders_raw": (ORDER_COLS, o_rows),
        "order_items_reference": (ITEM_COLS, irows(ref_items)),
        "order_items_recorded": (ITEM_COLS, irows(rec_sorted)),
        "event_log": (["order_id", "event", "timestamp"], e_rows),
        "kunci_skenario": (["order_id", "alur_pemesanan", "jenis_skenario", "keterangan"], k_rows),
    }


README_ROWS = [
    ["DATA SIMULASI (DUMMY) LOG PESANAN — Warung Mercon & Chicken Meet (Tim A26-CS046)"],
    ["Bukan data transaksi nyata. Dibuat untuk latihan data cleaning, wrangling, Order Lead Time & Order Accuracy (Google Sheets / Looker Studio)."],
    [""],
    ["Sheet", "Isi", "Unit / kunci"],
    ["master_menu", "Daftar menu, kategori, varian, harga satuan sesuai foto menu warung", "menu_id"],
    ["orders_raw", "Data MENTAH 1 baris per pesanan + timestamp. Sengaja berisi masalah kualitas data", "order_id (ada duplikat!)"],
    ["order_items_reference", "Data ACUAN: rincian yang benar-benar dipesan pelanggan", "order_id + item_no"],
    ["order_items_recorded", "Data REKAMAN sistem/struk yang diterima karyawan; dibandingkan dengan acuan", "order_id + item_no"],
    ["event_log", "Format per kejadian (long format) dari orders_raw — opsional untuk analisis proses", "order_id + event"],
    ["kunci_skenario", "KUNCI JAWABAN: anomali & mismatch yang sengaja disisipkan per order_id. Pakai untuk validasi hasil cleaning, jangan dipakai sebagai input analisis", "order_id"],
    [""],
    ["Kamus data orders_raw", "", ""],
    ["order_id", "ID unik pesanan (format ORD-0001)", "teks"],
    ["order_date", "Tanggal pesanan", "tanggal"],
    ["alur_pemesanan", f"'{ALUR_M}' = baseline 26 Okt–8 Nov 2026; '{ALUR_A}' = simulasi sistem baru 9–22 Nov 2026", "kategori"],
    ["received_at", "Waktu pesanan diterima (WA masuk ke pemilik / form web terkirim) — titik awal lead time", "datetime"],
    ["notified_at", "Waktu karyawan mengetahui pesanan (WA terusan dibaca / struk tercetak otomatis)", "datetime"],
    ["started_at", "Waktu mulai diproses (disiapkan karyawan)", "datetime"],
    ["completed_at", "Waktu pesanan selesai disiapkan — titik akhir lead time", "datetime"],
    ["order_status", "Selesai / Dibatalkan / Diproses (ada variasi penulisan)", "kategori"],
    ["order_type", "Dine-In / Takeaway (tanpa kurir, sesuai scope)", "kategori"],
    ["payment_method", "Tidak ada transfer. Takeaway = QRIS saja; Dine-In (bayar di tempat) = Tunai di Kasir atau QRIS, berapa pun nominalnya (batas Rp40.000 dihapus)", "kategori"],
    ["total_price", "Total harga dari data acuan", "Rupiah"],
    ["notes_raw", "Catatan bebas pelanggan (input NLP)", "teks"],
    [""],
    ["Rumus & asumsi yang disarankan", "", ""],
    ["Order Lead Time (menit)", "(completed_at − received_at) × 1440, hanya pesanan Selesai dengan timestamp valid", ""],
    ["Waktu tunggu notifikasi (menit)", "(notified_at − received_at) × 1440", ""],
    ["Ambang keterlambatan (usulan)", "Lead time > 20 menit = terlambat. ASUMSI, tetapkan bersama tim sebelum dihitung", "20 menit"],
    ["Target cetak struk", "≤ 15 detik setelah received_at (dari Project Plan)", "15 detik"],
    ["Order Accuracy (%)", "Pesanan yang SEMUA atribut wajib (menu, varian, qty, harga, catatan) cocok ÷ pesanan yang punya pasangan acuan-rekaman", ""],
    ["Bumbu", "Ceker, Bakso Mercon, Sayap Mercon, Indomie: tanpa varian. Spicy Chicken Wings, Chicken Pop, Kulit Crispy (dan paketnya): Saus / Sambal Mercon / Sambal Matah / Bumbu Woku. Menu & harga sesuai foto menu warung", ""],
    ["Skenario waktu", "Manual: jam sibuk (12–13, 18–20) WA terbaca ±15–45 menit, jam sepi ±2–10 menit. Web: struk 3–14 detik, sebagian kecil >15 detik / error printer", ""],
]


def save_csv(tables, raw_dir):
    raw_dir.mkdir(parents=True, exist_ok=True)
    for name, (cols, rows) in tables.items():
        def fmt(v):
            if v is None:
                return None
            if isinstance(v, datetime):
                return v.strftime(DT)
            if isinstance(v, date):
                return v.strftime("%Y-%m-%d")
            return v
        df = pd.DataFrame([[fmt(v) for v in r] for r in rows], columns=cols, dtype=object)
        df.to_csv(raw_dir / f"{name}.csv", index=False)


def save_xlsx(tables, path):
    wb = Workbook()
    F = "Arial"
    hfill, hfont, bfont = PatternFill("solid", fgColor="B91C1C"), Font(name=F, bold=True, color="FFFFFF"), Font(name=F)
    ws = wb.active
    ws.title = "README"
    for r in README_ROWS:
        ws.append(r)
    ws["A1"].font = Font(name=F, bold=True, size=14, color="B91C1C")
    for row in ws.iter_rows(min_row=2):
        for c in row:
            c.font = bfont
            c.alignment = Alignment(wrap_text=True, vertical="top")
    for r in (4, 12, 26):
        for c in ws[r]:
            c.font, c.fill = hfont, hfill
    ws.column_dimensions["A"].width, ws.column_dimensions["B"].width, ws.column_dimensions["C"].width = 32, 95, 24

    fmts = {"master_menu": {5: '"Rp"#,##0'},
            "orders_raw": {2: "yyyy-mm-dd", 8: "yyyy-mm-dd hh:mm:ss", 9: "yyyy-mm-dd hh:mm:ss", 10: "yyyy-mm-dd hh:mm:ss",
                           11: "yyyy-mm-dd hh:mm:ss", 14: '"Rp"#,##0'},
            "order_items_reference": {6: '"Rp"#,##0', 7: '"Rp"#,##0'},
            "order_items_recorded": {6: '"Rp"#,##0', 7: '"Rp"#,##0'},
            "event_log": {3: "yyyy-mm-dd hh:mm:ss"}}
    for name, (cols, rows) in tables.items():
        ws = wb.create_sheet(name)
        ws.append(cols)
        for c in ws[1]:
            c.font, c.fill = hfont, hfill
            c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        for r in rows:
            ws.append(r)
        for row in ws.iter_rows(min_row=2):
            for c in row:
                c.font = bfont
                f = fmts.get(name, {}).get(c.column)
                if f and not isinstance(c.value, str):
                    c.number_format = f
        ws.freeze_panes = "A2"
        ws.auto_filter.ref = ws.dimensions
        for i, h in enumerate(cols, 1):
            ws.column_dimensions[get_column_letter(i)].width = max(12, len(h) + 3)
    wb.save(path)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", default=str(Path(__file__).resolve().parents[1] / "datasets"), help="folder output (default: data-science/datasets)")
    ap.add_argument("--timpa", action="store_true", help="izinkan menimpa file output yang sudah ada")
    ap.add_argument("--seed", type=int, default=46, help="seed acak (46 = dataset resmi tim)")
    a = ap.parse_args()
    out = Path(a.out)
    target = [out / "dataset_mentah.xlsx"] + [out / "raw" / f"{n}.csv" for n in
              ("master_menu", "orders_raw", "order_items_reference", "order_items_recorded", "event_log", "kunci_skenario")]
    ada = [str(t) for t in target if t.exists()]
    if ada and not a.timpa:
        raise SystemExit("BERHENTI: file berikut sudah ada dan tidak ditimpa:\n  " + "\n  ".join(ada)
                         + "\nPakai --out folder_lain (atau --timpa bila memang ingin menimpa).")

    orders, order_rows, ref_items, rec_items, events, scen, textfmt = generate_base(a.seed)
    apply_menu_warung(orders, order_rows, ref_items, rec_items, scen)
    tables = build_tables(orders, order_rows, ref_items, rec_items, events, scen, textfmt)
    save_csv(tables, out / "raw")
    out.mkdir(parents=True, exist_ok=True)
    save_xlsx(tables, out / "dataset_mentah.xlsx")

    print(f"Selesai. {len(orders)} pesanan unik ({len(order_rows)} baris mentah), "
          f"{len(ref_items)} item acuan, {len(rec_items)} item rekaman, "
          f"{sum(len(v) for v in scen.values())} baris kunci skenario.")
    print(f"Output: {out / 'raw'}  dan  {out / 'dataset_mentah.xlsx'}")


if __name__ == "__main__":
    main()
