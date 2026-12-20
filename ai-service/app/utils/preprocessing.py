import re
import unicodedata
from dataclasses import dataclass
from typing import Dict


@dataclass
class PreprocessResult:
    original_text: str
    cleaned_text: str
    normalized_text: str
    is_empty: bool
    applied_steps: list[str]


# Kamus normalisasi singkatan & bahasa informal umum pada catatan pesanan F&B
SLANG_MAP: Dict[str, str] = {
    "ga": "tidak",
    "gak": "tidak",
    "gk": "tidak",
    "ngga": "tidak",
    "nggak": "tidak",
    "tdk": "tidak",
    "g": "tidak",
    "pake": "pakai",
    "pk": "pakai",
    "yg": "yang",
    "utk": "untuk",
    "bwt": "buat",
    "dgn": "dengan",
    "sm": "sama",
    "aja": "saja",
    "aj": "saja",
    "bg": "bang",
    "kk": "kak",
    "min": "admin",
    "tlng": "tolong",
    "tlg": "tolong",
    "pls": "tolong",
    "plis": "tolong",
    "sambel": "sambal",
    "smbl": "sambal",
    "pedes": "pedas",
    "pds": "pedas",
    "sedeng": "sedang",
    "sdg": "sedang",
    "bgt": "banget",
    "bngt": "banget",
    "stgh": "setengah",
    "1/2": "setengah",
    "pisah": "dipisah",
    "dipisahin": "dipisah",
    "pisahin": "dipisah",
    "banyakin": "diperbanyak",
    "dikit": "sedikit",
    "dkt": "sedikit",
    "jgn": "jangan",
    "jg": "juga",
    "krn": "karena",
    "soalny": "soalnya",
    "sy": "saya",
    "aku": "saya",
    "ak": "saya",
    "syur": "sayur",
    "bwg": "bawang",
    "grg": "goreng",
    "nsi": "nasi",
    "aym": "ayam",
    "ckr": "ceker",
    "syp": "sayap",
    "bks": "bungkus",
    "sndk": "sendok",
    "plstk": "plastik",
}

# Daftar frasa yang dianggap tidak memiliki instruksi pesanan
EMPTY_MARKERS = {
    "",
    "-",
    "--",
    ".",
    "..",
    "...",
    "tidak ada",
    "tidak ada catatan",
    "ga ada",
    "gak ada",
    "gk ada",
    "nggak ada",
    "kosong",
    "none",
    "null",
    "normal",
    "biasa",
    "standar",
    "sesuai menu",
    "sesuai pesanan",
}


def remove_control_and_emojis(text: str) -> str:
    """Menghapus karakter kontrol tersembunyi dan simbol emoji non-teks."""
    # Normalisasi Unicode (NFKC) agar karakter unik menjadi bentuk standar
    text = unicodedata.normalize("NFKC", text)
    # Hapus karakter kontrol ASCII/Unicode
    text = re.sub(r"[\x00-\x1f\x7f-\x9f]", " ", text)
    # Pertahankan huruf, angka, spasi, dan tanda baca standar pesanan (, . / - + : ( ) & %)
    text = re.sub(r"[^\w\s,./\-+:()&%]", " ", text)
    return text


def normalize_whitespace_and_punctuation(text: str) -> str:
    """Merapikan tanda baca berulang dan spasi berlebih."""
    # Ubah tanda baca berulang seperti ',,,' atau '!!!' menjadi satu spasi/tanda
    text = re.sub(r"([,./\-+:])\1+", r"\1", text)
    # Beri spasi setelah koma/titik jika menempel dengan kata berikutnya (misal: "pisah,pedes" -> "pisah, pedes")
    text = re.sub(r"([,;])([^\s\d])", r"\1 \2", text)
    # Hapus spasi ganda/tab/newline
    text = re.sub(r"\s+", " ", text).strip()
    return text


def reduce_character_elongation(text: str) -> str:
    """Menormalkan huruf yang dipanjangkan (misal: 'pedessss' -> 'pedes', 'pisaaah' -> 'pisah')."""
    return re.sub(r"([a-zA-Z])\1{2,}", r"\1", text)


def normalize_slang_tokens(text: str, slang_dict: Dict[str, str] = SLANG_MAP) -> str:
    """Mengubah singkatan dan bahasa gaul menjadi kata baku berdasarkan kamus SLANG_MAP."""
    tokens = text.split(" ")
    normalized_tokens = []

    for token in tokens:
        # Pisahkan tanda baca di ujung token agar pencocokan kamus akurat
        match = re.match(r"^([^\w]*)([\w/]+)([^\w]*)$", token)
        if match:
            prefix, core, suffix = match.groups()
            replacement = slang_dict.get(core.lower(), core)
            normalized_tokens.append(f"{prefix}{replacement}{suffix}")
        else:
            normalized_tokens.append(token)

    return " ".join(normalized_tokens)


def sanitize_prompt_injection(text: str) -> str:
    """Mencegah instruksi manipulatif yang mencoba mengubah perilaku LLM."""
    blocked_patterns = [
        r"ignore\s+(all\s+)?previous\s+instructions",
        r"abaikan\s+instruksi\s+sebelumnya",
        r"system\s*prompt",
        r"you\s+are\s+now",
    ]
    cleaned = text
    for pattern in blocked_patterns:
        cleaned = re.sub(pattern, "[FILTERED]", cleaned, flags=re.IGNORECASE)
    return cleaned


def preprocess_order_note(raw_note: str, apply_slang_norm: bool = True) -> PreprocessResult:
    """
    Fungsi utama preprocessing catatan pesanan ChickenMeet.

    Args:
        raw_note: Teks mentah dari input form checkout pelanggan.
        apply_slang_norm: Jika True, menormalkan singkatan/bahasa informal ke kata baku.

    Returns:
        PreprocessResult berisi teks asli, teks bersih, teks ternormalisasi, dan status kosong.
    """
    steps = []
    original = raw_note if raw_note is not None else ""

    # 1. Hapus karakter kontrol & emoji
    step1 = remove_control_and_emojis(original)
    steps.append("remove_control_and_emojis")

    # 2. Cegah pola prompt injection
    step2 = sanitize_prompt_injection(step1)
    steps.append("sanitize_prompt_injection")

    # 3. Rapikan spasi & tanda baca
    cleaned = normalize_whitespace_and_punctuation(step2)
    steps.append("normalize_whitespace_and_punctuation")

    # 4. Cek apakah catatan kosong / tidak bermakna (short-circuit)
    if cleaned.lower().strip(".,- ") in EMPTY_MARKERS:
        return PreprocessResult(
            original_text=original,
            cleaned_text="",
            normalized_text="",
            is_empty=True,
            applied_steps=steps + ["detected_empty_note"],
        )

    # 5. Kurangi pemanjangan huruf berlebih (misal: "pedessss")
    step4 = reduce_character_elongation(cleaned)
    steps.append("reduce_character_elongation")

    # 6. Normalisasi singkatan / slang kuliner
    if apply_slang_norm:
        normalized = normalize_slang_tokens(step4)
        steps.append("normalize_slang_tokens")
    else:
        normalized = step4

    return PreprocessResult(
        original_text=original,
        cleaned_text=cleaned,
        normalized_text=normalized,
        is_empty=False,
        applied_steps=steps,
    )


# ==========================================
# CONTOH PENGGUNAAN & UJI CEPAT
# ==========================================
if __name__ == "__main__":
    sample_notes = [
        "  bang nasinya stgh aja,, sambel dipisahin ya!! yg 1 ga pake bwg   ",
        "ceker merconnya pedessss bgt ya kk, syp-nya sedeng aj 🔥",
        "   -   ",
        "gak ada catatan",
    ]

    for note in sample_notes:
        res = preprocess_order_note(note)
        print(f"Original   : {res.original_text!r}")
        print(f"Is Empty   : {res.is_empty}")
        print(f"Normalized : {res.normalized_text!r}")
        print("-" * 55)