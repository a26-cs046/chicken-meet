from fastapi import FastAPI
from app.schemas import ExtractRequest, ExtractResponse
from app.nlp_extractor import process_order_note, build_receipt_preview

app = FastAPI(
    title="ChickenMeet NLP Order Extraction Service",
    description="Layanan AI Engineer A (Tim A26-CS046) untuk ekstraksi catatan pesanan informal ke JSON terstruktur siap cetak.",
    version="1.1.0",
)


@app.get("/health")
def health_check():
    return {"status": "ok", "service": "ChickenMeet NLP Extractor"}

@app.post("/api/v1/extract-note", response_model=ExtractResponse)
def extract_note_api(req: ExtractRequest):
    extraction, engine, latency_ms, norm_text = process_order_note(req.raw_note)
    receipt = build_receipt_preview(req.item_name, req.quantity, extraction)
    return ExtractResponse(
        order_id=req.order_id,
        item_name=req.item_name,
        quantity=req.quantity,
        source_engine=engine,
        latency_ms=latency_ms,
        normalized_input=norm_text,
        result=extraction,
        receipt_preview=receipt,
    )