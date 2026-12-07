from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routes.recommendation_route import router as recommendation_router

app = FastAPI(
    title="Chicken Meet AI Service",
    version="1.0.0",
    description="API Recommendation Engine & Smart Logic untuk Web Auto-Printing Chicken Meet",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(recommendation_router)


@app.get("/health")
def health_check():
    return {"status": "ok", "service": "chicken-meet-ai2"}