from fastapi import APIRouter
from app.schemas.nlp_schema import ExtractRequest, ExtractResponse
from app.services.nlp_extractor import process_order_note, build_receipt_preview

router = APIRouter(
    prefix="/api/v1",
    tags=["NLP Order Extraction"],
)


@router.post("/extract-note", response_model=ExtractResponse)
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