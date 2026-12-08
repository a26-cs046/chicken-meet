from fastapi import APIRouter

from app.schemas.recommendation_schema import (
    AnalyzeResponse,
    OrderRequest,
    RecommendResponse,
)
from app.services.ai_engine import ai_engine

router = APIRouter(prefix="/api/v1", tags=["AI Recommendation & Smart Logic"])


@router.get("/catalog")
def get_menu_catalog():
    """Mengembalikan katalog 12 menu, harga, dan pilihan varian resmi."""
    return {
        "total_menu": len(ai_engine.menu_catalog),
        "bestsellers": ai_engine.bestsellers[:3],
        "catalog": ai_engine.menu_catalog,
    }


@router.post("/recommend", response_model=RecommendResponse)
def recommend_menu(payload: OrderRequest):
    """Rekomendasi Top-K menu pendamping berdasarkan isi keranjang saat ini."""
    items_dict = [item.model_dump() for item in payload.items]
    recs = ai_engine.recommend_items(items_dict, top_k=payload.top_k)
    return {"recommendations": recs}


@router.post("/analyze", response_model=AnalyzeResponse)
def analyze_order(payload: OrderRequest):
    """Validasi Smart Logic (keputusan auto-print) + rekomendasi menu sekaligus."""
    items_dict = [item.model_dump() for item in payload.items]
    result = ai_engine.analyze_order(items_dict, top_k=payload.top_k)
    return result