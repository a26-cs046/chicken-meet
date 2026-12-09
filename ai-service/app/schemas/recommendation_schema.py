from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, Field


class OrderItem(BaseModel):
    menu: str = Field(..., examples=["Ceker Mercon"])
    varian: str = Field(default="-", examples=["-"])
    qty: int = Field(default=1, examples=[2])
    notes: Optional[str] = Field(default=None, examples=["nasinya dipisah ya"])


class OrderRequest(BaseModel):
    items: list[OrderItem] = Field(default_factory=list)
    top_k: int = Field(default=3, ge=1, le=5)


class ValidationAlert(BaseModel):
    type: str
    severity: Literal["critical", "warning"]
    menu: str
    message: str


class RecommendationItem(BaseModel):
    menu: str
    price: int
    confidence: Optional[float] = None
    lift: Optional[float] = None
    reason: str


class RecommendResponse(BaseModel):
    recommendations: list[RecommendationItem]


class AnalyzeResponse(BaseModel):
    can_auto_print: bool
    validation_alerts: list[ValidationAlert]
    recommendations: list[RecommendationItem]

    # --- Schema Smart Search Terintegrasi ---

class SearchCartItem(BaseModel):
    model_config = ConfigDict(extra="allow")

    menu: str = Field(..., description="Nama menu yang sudah ada di keranjang")
    varian: Optional[str] = "-"
    qty: int = Field(default=1, ge=1)


class SmartSearchRequest(BaseModel):
    query: str = Field(..., min_length=1, description="Kata kunci pencarian pelanggan")
    cart_items: list[SearchCartItem] = Field(
        default_factory=list,
        description="Isi keranjang saat ini (opsional) untuk konteks rekomendasi",
    )
    top_k_search: int = Field(default=5, ge=1, le=20)
    top_k_rec: int = Field(default=3, ge=1, le=10)
    model: Literal["hybrid", "baseline"] = Field(
        default="hybrid",
        description="Pilih 'hybrid' (produksi) atau 'baseline' (TF-IDF standar)",
    )


class SearchResultItem(BaseModel):
    menu: str
    price: int
    variants: list[str]
    tags: list[str]
    relevance_score: float
    match_method: str


class SmartSearchResponse(BaseModel):
    query: str
    normalized_query: str
    model_used: str
    is_fallback: bool
    latency_ms: float
    message: str
    search_results: list[SearchResultItem]
    recommendations: list[RecommendationItem]