from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_health_endpoint():
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"


def test_integrated_extract_and_recommend_normal():
    payload = {
        "order_id": "ORD-301",
        "item_name": "Paket Ayam Geprek Mercon",
        "quantity": 1,
        "raw_note": "bang nasinya stgh aja,, sambel dipisahin ya!! yg 1 ga pake bwg",
        "current_items": ["Paket Ayam Geprek Mercon"],
    }
    res = client.post("/api/v1/extract-note", json=payload)
    assert res.status_code == 200
    data = res.json()

    assert data["order_id"] == "ORD-301"
    assert "cleaned_note" in data["result"]
    assert isinstance(data["result"]["extracted_tags"], list)
    assert len(data["recommended_menus"]) > 0
    assert "Paket Ayam Geprek Mercon" in data["receipt_preview"]


def test_integrated_non_spicy_recommendation():
    payload = {
        "order_id": "ORD-302",
        "item_name": "Nasi Putih",
        "quantity": 1,
        "raw_note": "buat anak kecil jd jgn pedes sama sekali, tanpa sayur",
        "current_items": ["Nasi Putih"],
    }
    res = client.post("/api/v1/extract-note", json=payload)
    assert res.status_code == 200
    data = res.json()

    rec_names = [m["menu_name"] for m in data["recommended_menus"]]
    assert "Chicken Meet Original Crispy" in rec_names


def test_skip_empty_note():
    payload = {
        "order_id": "ORD-303",
        "item_name": "Ceker Mercon",
        "quantity": 2,
        "raw_note": " - ",
        "current_items": ["Ceker Mercon"],
    }
    res = client.post("/api/v1/extract-note", json=payload)
    assert res.status_code == 200
    data = res.json()

    assert data["source_engine"] == "skip-empty"
    assert data["result"]["cleaned_note"] == "TIDAK ADA CATATAN"
    assert data["result"]["extracted_tags"] == []


def test_offline_fallback_resilience(monkeypatch):
    import app.nlp_extractor as extractor

    def _simulate_network_error(_text: str):
        raise RuntimeError("Simulated Gemini API timeout")

    monkeypatch.setattr(extractor, "_invoke_gemini", _simulate_network_error)

    payload = {
        "order_id": "ORD-304",
        "item_name": "Paket Ayam Geprek Mercon",
        "quantity": 1,
        "raw_note": "nasi stgh, tidak pedas, sambel pisah",
        "current_items": ["Paket Ayam Geprek Mercon"],
    }
    res = client.post("/api/v1/extract-note", json=payload)
    assert res.status_code == 200
    data = res.json()

    assert data["source_engine"] == "fallback-regex"
    assert data["result"]["is_fallback"] is True
    assert "PORSI:SETENGAH" in data["result"]["extracted_tags"]