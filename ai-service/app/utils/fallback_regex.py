import re
from typing import List
from app.schemas import OrderNoteExtraction


def run_regex_fallback(normalized_input: str) -> OrderNoteExtraction:
    lower = normalized_input.lower()
    notes: List[str] = []
    tags: List[str] = []

    # 1. Modifikasi Porsi
    if re.search(r"\b(setengah|1/2|stgh)\b", lower):
        notes.append("PORSI: Porsi 1/2")
        tags.append("PORSI:SETENGAH")

    # 2. Tingkat Kepedasan
    if re.search(r"\b(tidak|gak|ga|nggak|tdk)\s*ped[ae]s\b", lower):
        notes.append("PEDAS: Tidak Pedas")
        tags.append("PEDAS:TIDAK_PEDAS")
    elif re.search(r"\b(super\s*ped[ae]s|ped[ae]s\s*banget|maksimal)\b", lower):
        notes.append("PEDAS: Super Pedas")
        tags.append("PEDAS:SUPER_PEDAS")
    elif re.search(r"\b(sedang|sedeng)\b", lower):
        notes.append("PEDAS: Sedang")
        tags.append("PEDAS:SEDANG")

    # 3. Aturan Sambal
    if re.search(r"(samb[ae]l.*pisah|pisah.*samb[ae]l)", lower):
        notes.append("SAMBAL: Dipisah")
        tags.append("SAMBAL:DIPISAH")
    elif re.search(r"\b(tanpa|tidak|gak|ga|nggak)\s*(pakai\s*|pake\s*)?samb[ae]l\b", lower):
        notes.append("SAMBAL: Tanpa Sambal")
        tags.append("SAMBAL:TANPA_SAMBAL")
    elif re.search(r"samb[ae]l.*(dikit|sedikit)", lower):
        notes.append("SAMBAL: Sedikit")
        tags.append("SAMBAL:SEDIKIT")

    # 4. Kustom Bahan & Kemasan
    if re.search(r"\b(tanpa|tidak|gak|ga|nggak)\s*(pakai\s*|pake\s*)?bawang\b", lower):
        notes.append("KUSTOM: Tanpa Bawang")
        tags.append("KUSTOM:TANPA_BAWANG")
    if re.search(r"\b(tanpa|tidak|gak|ga|nggak)\s*(pakai\s*|pake\s*)?sayur\b", lower):
        notes.append("KUSTOM: Tanpa Sayur")
        tags.append("KUSTOM:TANPA_SAYUR")
    if re.search(r"(nasi.*pisah|pisah.*nasi)", lower):
        notes.append("KEMASAN: Nasi Dipisah")
        tags.append("KEMASAN:NASI_DIPISAH")

    if not notes:
        return OrderNoteExtraction(
            cleaned_note=f"CATATAN MENTAH: {normalized_input.upper()}",
            extracted_tags=["RAW:PERLU_CEK_MANUAL"],
            is_fallback=True,
        )

    return OrderNoteExtraction(
        cleaned_note=" | ".join(notes),
        extracted_tags=tags,
        is_fallback=True,
    )