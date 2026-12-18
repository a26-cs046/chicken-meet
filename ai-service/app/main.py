from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routes.nlp_routes import router as nlp_router
from app.routes.recommendation_route import router as recommendation_router
from app.routes.wa_routes import router as wa_router

app = FastAPI(
    title="Chicken Meet AI Service",
    version="1.1.0",
    description=(
        "Layanan AI (Tim A26-CS046) untuk NLP Order Extraction, "
        "Recommendation Engine & Smart Logic Web Auto-Printing Chicken Meet."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Daftarkan semua router AI
app.include_router(nlp_router)
app.include_router(recommendation_router)
app.include_router(wa_router)


@app.get("/health", tags=["System"])
def health_check():
    return {
        "status": "ok",
        "service": "chicken-meet-ai-service",
        "modules": [
            "nlp-extractor",
            "recommendation-smart-logic",
            "whatsapp-notification",
        ],
    }