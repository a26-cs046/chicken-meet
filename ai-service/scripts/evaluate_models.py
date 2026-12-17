import random
import sys
import time
from pathlib import Path

# Pastikan folder ai-service masuk sys.path saat dijalankan langsung
ROOT_DIR = Path(__file__).resolve().parents[1]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from app.services.ai_engine import ChickenMeetAI, ai_engine
from app.services.smart_search import smart_search_engine


def _compute_ranking_metrics(
    predictions: list[str], relevant: set[str], k: int = 3
) -> tuple[float, float, float, float]:
    """Mengembalikan (hit_rate@k, precision@k, recall@k, mrr@k)."""
    top_preds = predictions[:k]
    if not relevant:
        return 0.0, 0.0, 0.0, 0.0

    hits = [1 if p in relevant else 0 for p in top_preds]
    hit_rate = 1.0 if any(hits) else 0.0
    precision = sum(hits) / k
    recall = sum(hits) / len(relevant)

    mrr = 0.0
    for rank, is_hit in enumerate(hits, start=1):
        if is_hit:
            mrr = 1.0 / rank
            break
    return hit_rate, precision, recall, mrr


def build_search_eval_cases() -> list[tuple[str, set[str]]]:
    """20 skenario uji nyata: exact, typo, bahasa informal/sinonim, varian, dan intent rasa."""
    cat = ai_engine.menu_catalog
    all_menus = list(cat.keys())

    def by_kw(*keywords: str) -> set[str]:
        return {m for m in all_menus if any(kw in m.lower() for kw in keywords)}

    drinks = {m for m, meta in cat.items() if meta["is_drink"]}
    soupy = {m for m, meta in cat.items() if meta["is_soupy"]}
    spicy = {m for m, meta in cat.items() if meta["is_spicy_menu"]}
    dry_crispy = {
        m for m, meta in cat.items()
        if not meta["is_drink"] and not meta["is_rice"] and not meta["is_soupy"]
    }
    rice = {m for m, meta in cat.items() if meta["is_rice"]}
    with_matah = {m for m, meta in cat.items() if "Sambal Matah" in meta["variants"]}
    with_woku = {m for m, meta in cat.items() if "Bumbu Woku" in meta["variants"]}

    raw_cases = [
        # Exact & partial
        ("ceker mercon", by_kw("ceker")),
        ("dakbal mercon", by_kw("dakbal")),
        ("bakso mercon", by_kw("bakso")),
        ("kulit crispy", by_kw("kulit")),
        ("teh pucuk", by_kw("teh pucuk")),
        # Typo pelanggan
        ("cekr pedes", by_kw("ceker")),
        ("dakbl mercon", by_kw("dakbal")),
        ("kulit krispi", by_kw("kulit")),
        ("sayap mrcon", by_kw("sayap")),
        ("baksso mercon", by_kw("bakso")),
        ("nutrisri", by_kw("nutrisari")),
        ("spicy chiken wing", by_kw("wings")),
        # Intent rasa & bahasa sehari-hari
        ("minum seger", drinks),
        ("haus dingin", drinks),
        ("menu pedes berkuah", soupy & spicy),
        ("makanan berkuah hangat", soupy),
        ("ngemil goreng kering", dry_crispy),
        ("lauk pedas", spicy),
        ("nasi buat kenyang", rice),
        # Pencarian berdasarkan varian / kata kunci terkait
        ("sambel matah", with_matah),
        ("bumbu woku", with_woku),
        ("air mineral putih", by_kw("sanqua")),
        ("kopi dingin", by_kw("good day")),
    ]
    return [(q, rel) for q, rel in raw_cases if rel]


def evaluate_smart_search(k: int = 3) -> list[dict]:
    cases = build_search_eval_cases()
    models = [
        ("Model A: TF-IDF Baseline", smart_search_engine.search_tfidf),
        ("Model B: Hybrid (TF-IDF + Fuzzy + Tag)", smart_search_engine.search_hybrid),
    ]

    summary = []
    for name, fn in models:
        hrs, precs, recs, mrrs, latencies = [], [], [], [], []
        for query, relevant in cases:
            t0 = time.perf_counter()
            results = fn(query, top_k=k)
            latencies.append((time.perf_counter() - t0) * 1000)

            preds = [r["menu"] for r in results]
            hr, pr, rc, mrr = _compute_ranking_metrics(preds, relevant, k=k)
            hrs.append(hr)
            precs.append(pr)
            recs.append(rc)
            mrrs.append(mrr)

        n = len(cases)
        summary.append(
            {
                "model": name,
                "n_cases": n,
                "hit_rate": sum(hrs) / n * 100,
                "precision": sum(precs) / n,
                "recall": sum(recs) / n,
                "mrr": sum(mrrs) / n,
                "latency_ms": sum(latencies) / n,
            }
        )
    return summary


def evaluate_recommendation(k: int = 3, test_ratio: float = 0.2, seed: int = 42) -> list[dict]:
    """Evaluasi 80/20 split transaksi nyata (leave-one-out pada order >= 2 menu)."""
    df = ai_engine.valid_df.copy()
    order_ids = sorted(df["order_id"].unique().tolist())
    rng = random.Random(seed)
    rng.shuffle(order_ids)

    split_idx = int(len(order_ids) * (1 - test_ratio))
    train_ids = set(order_ids[:split_idx])
    test_ids = set(order_ids[split_idx:])

    train_df = df[df["order_id"].isin(train_ids)]
    test_df = df[df["order_id"].isin(test_ids)]

    # Latih hanya pada data train (tanpa data leakage)
    train_bestsellers = (
        train_df.groupby("menu")["order_id"]
        .nunique()
        .sort_values(ascending=False)
        .index.tolist()
    )
    train_rules = ChickenMeetAI._build_association_rules(train_df)

    def predict_popularity(existing: set[str]) -> list[str]:
        return [m for m in train_bestsellers if m not in existing][:k]

    def predict_assoc_hybrid(existing: set[str]) -> list[str]:
        sub = train_rules[
            (train_rules["antecedent"].isin(existing))
            & (~train_rules["consequent"].isin(existing))
            & (train_rules["pair_count"] >= 5)
        ]
        preds = []
        if not sub.empty:
            agg = (
                sub.groupby("consequent")
                .agg(avg_conf=("confidence", "mean"), avg_lift=("lift", "mean"))
                .reset_index()
            )
            agg["score"] = (
                agg["avg_conf"] * 0.7 + (agg["avg_lift"] / agg["avg_lift"].max()) * 0.3
            )
            preds = agg.sort_values("score", ascending=False)["consequent"].head(k).tolist()

        for m in train_bestsellers:
            if len(preds) >= k:
                break
            if m not in existing and m not in preds:
                preds.append(m)
        return preds

    test_baskets = test_df.groupby("order_id")["menu"].apply(set)
    multi_baskets = [b for b in test_baskets if len(b) >= 2]

    models = [
        ("Model A: Popularity Baseline", predict_popularity),
        ("Model B: Association Rules Hybrid", predict_assoc_hybrid),
    ]

    summary = []
    for name, fn in models:
        hrs, precs, recs, mrrs, latencies = [], [], [], [], []
        for basket in multi_baskets:
            for hidden_item in basket:
                given = basket - {hidden_item}
                t0 = time.perf_counter()
                preds = fn(given)
                latencies.append((time.perf_counter() - t0) * 1000)

                hr, pr, rc, mrr = _compute_ranking_metrics(preds, {hidden_item}, k=k)
                hrs.append(hr)
                precs.append(pr)
                recs.append(rc)
                mrrs.append(mrr)

        n = len(hrs)
        summary.append(
            {
                "model": name,
                "n_cases": n,
                "hit_rate": sum(hrs) / n * 100 if n else 0.0,
                "precision": sum(precs) / n if n else 0.0,
                "recall": sum(recs) / n if n else 0.0,
                "mrr": sum(mrrs) / n if n else 0.0,
                "latency_ms": sum(latencies) / n if n else 0.0,
            }
        )
    return summary


def print_markdown_table(title: str, rows: list[dict], k: int = 3) -> None:
    print(f"\n### {title} (n = {rows[0]['n_cases']} skenario uji)\n")
    print(f"| Model | Hit Rate@{k} | Precision@{k} | Recall@{k} | MRR@{k} | Avg Latency |")
    print("| :--- | :---: | :---: | :---: | :---: | :---: |")
    for r in rows:
        print(
            f"| **{r['model']}** | {r['hit_rate']:.1f}% | {r['precision']:.3f} | "
            f"{r['recall']:.3f} | {r['mrr']:.3f} | {r['latency_ms']:.2f} ms |"
        )


if __name__ == "__main__":
    search_results = evaluate_smart_search(k=3)
    rec_results = evaluate_recommendation(k=3)

    print_markdown_table("1. Evaluasi Smart Search", search_results, k=3)
    print_markdown_table("2. Evaluasi Product Recommendation (80/20 Split)", rec_results, k=3)