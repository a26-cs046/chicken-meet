from fastapi import APIRouter
from app.schemas.nlp_schema import (
    BatchExtractRequest,
    BatchExtractResponse,
    ExtractRequest,
    ExtractResponse,
    OrderItemExtractResponse,
)
from app.services.nlp_extractor import build_receipt_preview, process_order_note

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


@router.post("/extract-note/batch", response_model=BatchExtractResponse)
def extract_note_batch_api(req: BatchExtractRequest):
    results = []
    for item in req.items:
        extraction, engine, latency_ms, norm_text = process_order_note(item.raw_note)
        receipt = build_receipt_preview(item.item_name, item.quantity, extraction)
        results.append(
            OrderItemExtractResponse(
                item_name=item.item_name,
                quantity=item.quantity,
                source_engine=engine,
                latency_ms=latency_ms,
                normalized_input=norm_text,
                result=extraction,
                receipt_preview=receipt,
            )
        )

    return BatchExtractResponse(
        order_id=req.order_id,
        total_menu=len(results),
        total_quantity=sum(r.quantity for r in results),
        items=results,
    )