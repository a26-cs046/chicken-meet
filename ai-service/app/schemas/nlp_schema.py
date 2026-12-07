from typing import List, Optional
from pydantic import BaseModel, Field


class OrderNoteExtraction(BaseModel):
    cleaned_note: str = Field(
        description="Catatan pesanan yang sudah dirapikan dan distandarkan dengan pemisah ' | '. Isi 'TIDAK ADA CATATAN' jika kosong."
    )
    extracted_tags: List[str] = Field(
        default_factory=list,
        description="Daftar tag terstruktur format 'KATEGORI:NILAI' dalam huruf kapital tanpa spasi (gunakan underscore), misal ['PORSI:NASI_SETENGAH', 'SAMBAL:DIPISAH']."
    )
    is_fallback: bool = Field(
        default=False,
        description="False jika diproses oleh Gemini API, True jika diproses oleh aturan cadangan Regex."
    )


class ExtractRequest(BaseModel):
    order_id: str = Field(..., example="ORD-0176")
    item_name: str = Field(..., example="Paket Ceker Mercon + Nasi")
    quantity: int = Field(default=1, ge=1, example=2)
    raw_note: str = Field(
        default="",
        example="bang nasinya setengah aja, sambel dipisah ya, yg satu ga pake bawang"
    )


class ExtractResponse(BaseModel):
    order_id: str
    item_name: str
    quantity: int
    source_engine: str
    latency_ms: float
    normalized_input: Optional[str] = None
    result: OrderNoteExtraction
    receipt_preview: str