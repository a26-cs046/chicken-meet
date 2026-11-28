# Dockerfile development untuk AI Service (Python FastAPI / Flask + Gemini API + RapidFuzz)
FROM python:3.11-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

COPY requirements*.txt ./
RUN if [ -f requirements.txt ]; then pip install --no-cache-dir -r requirements.txt; fi

COPY . .

EXPOSE 8000

# Default menjalankan FastAPI (uvicorn) pada app/main.py; sesuaikan bila menggunakan Flask
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]
