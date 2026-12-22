# Dockerfile produksi & container untuk AI Service (Python FastAPI + Gemini API + RapidFuzz)
FROM python:3.11-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8000

COPY requirements*.txt ./
RUN if [ -f requirements.txt ]; then pip install --no-cache-dir -r requirements.txt; fi

COPY . .

EXPOSE 8000

# Menggunakan ${PORT:-8000} tanpa --reload agar aman di cloud PaaS (Railway/Render/Azure/Cloud Run)
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
