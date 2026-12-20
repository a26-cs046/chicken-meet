from typing import List


def recommend_menus_from_tags(
    extracted_tags: List[str],
    current_items: List[str] | None = None,
    top_k: int = 3,
) -> List[dict]:
    """
    Menghubungkan tag hasil ekstraksi NLP ke rekomendasi menu pelengkap.
    """
    ordered = {item.strip().lower() for item in (current_items or []) if item}
    tag_blob = " ".join(extracted_tags).upper()
    candidates: List[dict] = []

    if "TIDAK_PEDAS" in tag_blob or "TANPA_SAMBAL" in tag_blob:
        candidates.extend([
            {
                "menu_name": "Chicken Meet Original Crispy",
                "reason": "Cocok untuk preferensi tidak pedas",
                "matched_tag": "PEDAS:TIDAK_PEDAS",
            },
            {
                "menu_name": "Chicken Steak Saus Barbeque",
                "reason": "Varian gurih-manis tanpa cabai",
                "matched_tag": "PEDAS:TIDAK_PEDAS",
            },
        ])
    elif "SUPER_PEDAS" in tag_blob:
        candidates.extend([
            {
                "menu_name": "Es Teh Manis Jumbo",
                "reason": "Penawar rasa pedas berlebih",
                "matched_tag": "PEDAS:SUPER_PEDAS",
            },
            {
                "menu_name": "Ceker Mercon Extra Pedas",
                "reason": "Rekomendasi untuk pecinta pedas",
                "matched_tag": "PEDAS:SUPER_PEDAS",
            },
        ])
    else:
        candidates.extend([
            {
                "menu_name": "Paket Ayam Geprek Mercon",
                "reason": "Menu terlaris Warung Mercon & Chicken Meet",
                "matched_tag": "DEFAULT",
            },
            {
                "menu_name": "Kulit Ayam Crispy",
                "reason": "Menu pendamping favorit pelanggan",
                "matched_tag": "DEFAULT",
            },
        ])

    if "SETENGAH" in tag_blob or "PORSI_1/2" in tag_blob:
        candidates.append({
            "menu_name": "Tahu / Tempe Goreng",
            "reason": "Pelengkap ringan untuk pesanan porsi setengah",
            "matched_tag": "PORSI:SETENGAH",
        })

    # Hindari merekomendasikan menu yang sudah ada di keranjang pesanan
    filtered = [
        item for item in candidates
        if item["menu_name"].lower() not in ordered
    ]
    return filtered[:top_k]