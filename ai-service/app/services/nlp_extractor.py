import os
import time
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FuturesTimeoutError
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
from google import genai
from google.genai import types

from app.schemas.nlp_schema import OrderNoteExtraction
from app.utils.preprocessing import preprocess_order_note
from app.utils.fallback_regex import run_regex_fallback
from app.prompts.nlp_prompts import SYSTEM_INSTRUCTION

_base_dir = Path(__file__).resolve().parents[2]  # ai-service/
_root_dir = _base_dir.parent                      # chicken-meet/
load_dotenv(_base_dir / ".env", override=False)
load_dotenv(_root_dir / ".env", override=False)

_env_model = os.getenv("GEMINI_MODEL", "").strip()
CANDIDATE_MODELS = [
    *( [_env_model] if _env_model else [] ),
    "gemini-2.5-flash-lite",
    "gemini-2.5-flash",
    "gemini-2.0-flash",
    "gemini-flash-latest",
]
TIMEOUT_SEC = 4.0

_api_key = os.getenv("GEMINI_API_KEY", "").strip()
_client = genai.Client(api_key=_api_key) if _api_key else None


def _invoke_gemini(normalized_text: str) -> tuple[OrderNoteExtraction, str]:
    if not _client:
        raise RuntimeError("GEMINI_API_KEY belum dikonfigurasi di environment.")

    last_error = None
    for model_id in CANDIDATE_MODELS:
        try:
            resp = _client.models.generate_content(
                model=model_id,
                contents=f'Catatan pesanan pelanggan: "{normalized_text}"',
                config=types.GenerateContentConfig(
                    system_instruction=SYSTEM_INSTRUCTION,
                    response_mime_type="application/json",
                    response_schema=OrderNoteExtraction,
                    temperature=0.1,
                ),
            )
            parsed = OrderNoteExtraction.model_validate_json(resp.text)
            parsed.is_fallback = False
            return parsed, model_id
        except Exception as e:
            last_error = e
            continue
    raise RuntimeError(f"Semua model Gemini gagal/sibuk: {last_error}")


def process_order_note(raw_note: Optional[str]) -> tuple[OrderNoteExtraction, str, float, str]:
    """Mengembalikan 4 nilai: (extraction, engine, latency_ms, normalized_text)."""
    start = time.perf_counter()
    prep = preprocess_order_note(raw_note)

    if prep.is_empty:
        elapsed = round((time.perf_counter() - start) * 1000, 2)
        return (
            OrderNoteExtraction(
                cleaned_note="TIDAK ADA CATATAN",
                extracted_tags=[],
                is_fallback=False,
            ),
            "skip-empty",
            elapsed,
            "",
        )

    try:
        with ThreadPoolExecutor(max_workers=1) as pool:
            future = pool.submit(_invoke_gemini, prep.normalized_text)
            extraction, used_model = future.result(timeout=TIMEOUT_SEC)
        engine = used_model
    except (FuturesTimeoutError, Exception):
        extraction = run_regex_fallback(prep.normalized_text)
        engine = "fallback-regex"

    elapsed = round((time.perf_counter() - start) * 1000, 2)
    return extraction, engine, elapsed, prep.normalized_text


def build_receipt_preview(item_name: str, quantity: int, extraction: OrderNoteExtraction) -> str:
    """Memformat teks struk siap cetak untuk thermal printer dapur."""
    header = f"{quantity}x {item_name}"
    if extraction.cleaned_note == "TIDAK ADA CATATAN":
        return f"{header}\n   Catatan: -"
    lines = [f"   * {part.strip()}" for part in extraction.cleaned_note.split("|")]
    return f"{header}\n" + "\n".join(lines)