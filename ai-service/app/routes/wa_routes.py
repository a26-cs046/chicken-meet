from typing import Optional
from pydantic import BaseModel
from fastapi import APIRouter
from scripts.wa_order_ready import (
    build_whatsapp_url,
    format_ready_message,
    normalize_wa_number,
    notify_order_ready,
)

router = APIRouter(prefix="/api/v1", tags=["WhatsApp Notification"])


class OrderReadyRequest(BaseModel):
    order_id: str
    customer_phone: str
    customer_name: str = "Kak"
    order_type: str = "Takeaway"
    items: list[str] = []
    pickup_note: Optional[str] = None
    auto_send: bool = False  # False: hanya return link wa.me; True: jalankan auto-type lokal


@router.post("/notify-order-ready")
def notify_order_ready_endpoint(payload: OrderReadyRequest):
    if payload.auto_send:
        result = notify_order_ready(
            customer_phone=payload.customer_phone,
            order_id=payload.order_id,
            customer_name=payload.customer_name,
            items=payload.items,
            order_type=payload.order_type,
            pickup_note=payload.pickup_note,
        )
        return {"status": "triggered", **result}

    message = format_ready_message(
        order_id=payload.order_id,
        customer_name=payload.customer_name,
        items=payload.items,
        order_type=payload.order_type,
        pickup_note=payload.pickup_note,
    )
    wa_url = build_whatsapp_url(
        raw_phone=payload.customer_phone,
        mode="wa_me",
        prefill_text=message,
    )
    return {
        "status": "link_generated",
        "phone": normalize_wa_number(payload.customer_phone),
        "url": wa_url,
        "message": message,
    }