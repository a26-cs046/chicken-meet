from app.schemas.nlp_schema import OrderNoteExtraction
from app.preprocessing import preprocess_order_note

def process_order_note(raw_note: str):
    prep = preprocess_order_note(raw_note)

    # Langsung kembalikan tanpa memanggil Gemini API jika catatan kosong
    if prep.is_empty:
        return OrderNoteExtraction(
            cleaned_note="TIDAK ADA CATATAN",
            extracted_tags=[],
            is_fallback=False,
        ), 0.5

    # Kirim prep.normalized_text ke Gemini API (atau ke run_regex_fallback jika timeout)
    ...