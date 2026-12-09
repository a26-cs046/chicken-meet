from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_and_catalog():
    res_health = client.get("/health")
    assert res_health.status_code == 200

    res_cat = client.get("/api/v1/catalog")
    assert res_cat.status_code == 200
    assert res_cat.json()["total_menu"] == 12


def test_recommend_empty_cart_fallback():
    res = client.post("/api/v1/recommend", json={"items": [], "top_k": 3})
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
    res = client.post("/api/v1/analyze", json=payload)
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
    res = client.post("/api/v1/analyze", json=payload)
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
    res = client.post("/api/v1/analyze", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["can_auto_print"] is False
    assert any(a["type"] == "INVALID_VARIANT" for a in data["validation_alerts"])

    # --- Tes Smart Search Terintegrasi ---

def test_smart_search_typo_and_integrated_recommendation():
    payload = {"query": "cekr pedes", "cart_items": [], "top_k_search": 5, "top_k_rec": 3}
    res = client.post("/api/v1/search", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["is_fallback"] is False
    assert data["search_results"][0]["menu"] == "Ceker Mercon"
    assert len(data["recommendations"]) == 3
    rec_menus = [r["menu"] for r in data["recommendations"]]
    assert "Ceker Mercon" not in rec_menus


def test_smart_search_intent_drink():
    payload = {"query": "minum seger", "cart_items": [], "top_k_search": 5, "top_k_rec": 3}
    res = client.post("/api/v1/search", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["is_fallback"] is False
    found_menus = {r["menu"] for r in data["search_results"]}
    assert found_menus & {"Sanqua", "Good Day", "Nutrisari", "Teh Pucuk"}


def test_smart_search_zero_result_fallback():
    payload = {"query": "sushi salmon", "cart_items": [], "top_k_search": 5, "top_k_rec": 3}
    res = client.post("/api/v1/search", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["is_fallback"] is True
    assert data["search_results"] == []
    assert len(data["recommendations"]) == 3