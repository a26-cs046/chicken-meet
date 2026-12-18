from typing import List, Optional
from pydantic import BaseModel, Field


class OrderItemRequest(BaseModel):
    item_name: str = Field(..., example="Paket Ceker Mercon + Nasi")
    quantity: int = Field(
        default=3,
        ge=1,
        description="Jumlah porsi per menu (default 3 pcs; ubah ke 1 untuk pemakaian umum).",
        example=3,
    )
    raw_note: str = Field(
        default="",
        description="Catatan mentah pembeli untuk menu ini.",
        example="bang nasinya setengah aja, sambel dipisah ya",
    )


class BatchExtractRequest(BaseModel):
    order_id: str = Field(..., example="ORD-0201")
    items: List[OrderItemRequest] = Field(
        ...,
        min_length=1,
        max_length=10,  # hapus batas ini jika nanti pesanan boleh lebih dari 10 macam menu
        description="Daftar item menu dalam satu pesanan (1 sampai 10 macam menu).",
    )


class OrderItemExtractResponse(BaseModel):
    item_name: str
    quantity: int
    source_engine: str
    latency_ms: float
    normalized_input: Optional[str] = None
    result: OrderNoteExtraction
    receipt_preview: str


class BatchExtractResponse(BaseModel):
    order_id: str
    total_menu: int = Field(..., description="Jumlah macam menu berbeda dalam pesanan.")
    total_quantity: int = Field(..., description="Akumulasi seluruh pcs dari semua menu.")
    items: List[OrderItemExtractResponse]