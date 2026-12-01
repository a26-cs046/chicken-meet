from typing import Literal, Optional
from pydantic import BaseModel, Field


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