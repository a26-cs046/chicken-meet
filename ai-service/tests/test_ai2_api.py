from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_and_catalog():
    res_health = client.get("/health")
    assert res_health.status_code == 200

    res_cat = client.get("/api/ai2/catalog")
    assert res_cat.status_code == 200
    assert res_cat.json()["total_menu"] == 12


def test_recommend_empty_cart_fallback():
    res = client.post("/api/ai2/recommend", json={"items": [], "top_k": 3})
    assert res.status_code == 200
    recs = res.json()["recommendations"]
    assert len(recs) == 3
    assert recs[0]["menu"] == "Nasi"


def test_analyze_valid_with_missing_rice_warning():
    payload = {
        "items": [
            {
                "menu": "Ceker Mercon",
                "varian": "-",
                "qty": 2,
                "notes": "nasinya dipisah ya",
            }
        ],
        "top_k": 3,
    }
    res = client.post("/api/ai2/analyze", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["can_auto_print"] is True
    assert any(a["type"] == "MISSING_REFERENCED_RICE" for a in data["validation_alerts"])
    assert len(data["recommendations"]) == 3


def test_analyze_ambiguous_note_blocks_autoprint():
    payload = {
        "items": [
            {
                "menu": "Kulit Crispy (Size M)",
                "varian": "Saus",
                "qty": 1,
                "notes": "???",
            }
        ],
        "top_k": 3,
    }
    res = client.post("/api/ai2/analyze", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["can_auto_print"] is False
    assert any(a["type"] == "AMBIGUOUS_NOTE" for a in data["validation_alerts"])


def test_analyze_invalid_variant_blocks_autoprint():
    payload = {
        "items": [
            {
                "menu": "Ceker Mercon",
                "varian": "Sambal Matah",
                "qty": 1,
                "notes": None,
            }
        ]
    }
    res = client.post("/api/ai2/analyze", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["can_auto_print"] is False
    assert any(a["type"] == "INVALID_VARIANT" for a in data["validation_alerts"])