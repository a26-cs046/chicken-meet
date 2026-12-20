import re
import time
from typing import Any

from rapidfuzz import fuzz
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from app.services.ai_engine import ChickenMeetAI, ai_engine

SYNONYM_MAP: dict[str, str] = {
    "pedes": "pedas",
    "pedess": "pedas",
    "krispi": "crispy",
    "krispy": "crispy",
    "seger": "segar",
    "minum": "minuman",
    "ngemil": "cemilan",
    "nyemil": "cemilan",
    "snack": "cemilan",
    "camilan": "cemilan",
    "berkuah": "kuah",
    "kuahnya": "kuah",
    "sambel": "sambal",
    "saos": "saus",
}


class SmartSearchEngine:
    def __init__(self, engine: ChickenMeetAI = ai_engine):
        self.engine = engine
        self.menus: list[str] = list(self.engine.menu_catalog.keys())

        # Model A (Baseline): TF-IDF hanya pada nama menu & varian
        self.basic_docs: list[str] = [
            self.engine.menu_catalog[m]["basic_text"] for m in self.menus
        ]
        self.baseline_vectorizer = TfidfVectorizer(ngram_range=(1, 2))
        self.baseline_matrix = self.baseline_vectorizer.fit_transform(self.basic_docs)

        # Model B (Hybrid): TF-IDF pada nama menu + varian + tags
        self.enriched_docs: list[str] = [
            self.engine.menu_catalog[m]["search_text"] for m in self.menus
        ]
        self.hybrid_vectorizer = TfidfVectorizer(ngram_range=(1, 2))
        self.hybrid_matrix = self.hybrid_vectorizer.fit_transform(self.enriched_docs)

        # Token unik per menu untuk pencocokan fuzzy anti-typo
        self.doc_tokens: list[list[str]] = [
            re.findall(r"[a-z0-9]+", doc) for doc in self.enriched_docs
        ]
        self.name_tokens: list[list[str]] = [
            re.findall(r"[a-z0-9]+", m.lower()) for m in self.menus
        ]

    @staticmethod
    def normalize_query(query: str) -> str:
        cleaned = re.sub(r"[^a-zA-Z0-9\s]", " ", (query or "").lower())
        tokens = [SYNONYM_MAP.get(tok, tok) for tok in cleaned.split()]
        return " ".join(tokens).strip()

    def _format_item(self, menu: str, score: float, method: str) -> dict[str, Any]:
        meta = self.engine.menu_catalog[menu]
        return {
            "menu": menu,
            "price": meta["price"],
            "variants": meta["variants"],
            "tags": meta["tags"],
            "relevance_score": round(float(score), 4),
            "match_method": method,
        }

    def search_tfidf(
        self, query: str, top_k: int = 5, threshold: float = 0.05
    ) -> list[dict[str, Any]]:
        """Model A (Baseline): TF-IDF + Cosine Similarity standar."""
        q_clean = re.sub(r"[^a-zA-Z0-9\s]", " ", (query or "").lower()).strip()
        if not q_clean:
            return []

        q_vec = self.baseline_vectorizer.transform([q_clean])
        sims = cosine_similarity(q_vec, self.baseline_matrix).flatten()

        ranked_idx = sims.argsort()[::-1]
        results = []
        for idx in ranked_idx:
            if sims[idx] < threshold:
                break
            results.append(self._format_item(self.menus[idx], sims[idx], "tfidf-baseline"))
            if len(results) >= top_k:
                break
        return results

    def search_hybrid(
        self, query: str, top_k: int = 5, threshold: float = 0.25
    ) -> list[dict[str, Any]]:
        """Model B (Proposed): Hybrid TF-IDF + Fuzzy Token Matching + Synonym/Tag."""
        q_norm = self.normalize_query(query)
        if not q_norm:
            return []

        q_tokens = q_norm.split()
        q_vec = self.hybrid_vectorizer.transform([q_norm])
        tfidf_sims = cosine_similarity(q_vec, self.hybrid_matrix).flatten()

        scored: list[tuple[int, float]] = []
        for idx in range(len(self.menus)):
            doc_toks = self.doc_tokens[idx]
            name_toks = self.name_tokens[idx]

            # Rata-rata kemiripan fuzzy terbaik tiap kata query (abaikan skor < 72 agar tidak false positive)
            token_scores = []
            name_hits = 0
            for qt in q_tokens:
                best_doc = max((fuzz.ratio(qt, dt) for dt in doc_toks), default=0.0)
                token_scores.append(best_doc / 100.0 if best_doc >= 72 else 0.0)

                best_name = max((fuzz.ratio(qt, nt) for nt in name_toks), default=0.0)
                if best_name >= 78:
                    name_hits += 1

            fuzzy_score = sum(token_scores) / len(q_tokens)
            name_boost = (name_hits / len(q_tokens)) * 0.20

            # Gabungkan skor: 45% TF-IDF + 45% Fuzzy Token + bonus kecocokan nama menu
            final_score = min(1.0, (0.45 * float(tfidf_sims[idx])) + (0.45 * fuzzy_score) + name_boost)

            if final_score >= threshold:
                scored.append((idx, final_score))

        scored.sort(key=lambda x: x[1], reverse=True)
        return [
            self._format_item(self.menus[idx], score, "hybrid-tfidf-fuzzy")
            for idx, score in scored[:top_k]
        ]

    def search_and_recommend(
        self,
        query: str,
        cart_items: list[dict[str, Any]] | None = None,
        top_k_search: int = 5,
        top_k_rec: int = 3,
        model: str = "hybrid",
    ) -> dict[str, Any]:
        """Alur terintegrasi: Smart Search -> Product Recommendation + Zero-Result Fallback."""
        start = time.perf_counter()
        cart_items = cart_items or []
        q_norm = self.normalize_query(query)

        if model == "baseline":
            search_results = self.search_tfidf(query, top_k=top_k_search)
        else:
            search_results = self.search_hybrid(query, top_k=top_k_search)

        is_fallback = len(search_results) == 0

        if not is_fallback:
            # Gabungkan keranjang pelanggan + hasil pencarian teratas sebagai konteks rekomendasi
            context_items = list(cart_items) + [{"menu": search_results[0]["menu"]}]
            recommendations = self.engine.recommend_items(context_items, top_k=top_k_rec)
            message = (
                f"Ditemukan {len(search_results)} menu yang cocok dengan '{query}'. "
                f"Rekomendasi disesuaikan dengan '{search_results[0]['menu']}'."
            )
        else:
            # Zero-result fallback: tetap rekomendasikan berdasarkan keranjang / bestseller
            recommendations = self.engine.recommend_items(cart_items, top_k=top_k_rec)
            message = (
                f"Menu untuk '{query}' tidak ditemukan. "
                "Menampilkan rekomendasi menu terlaris sebagai alternatif."
            )

        latency_ms = round((time.perf_counter() - start) * 1000, 2)
        return {
            "query": query,
            "normalized_query": q_norm,
            "model_used": "tfidf-baseline" if model == "baseline" else "hybrid-tfidf-fuzzy",
            "is_fallback": is_fallback,
            "latency_ms": latency_ms,
            "message": message,
            "search_results": search_results,
            "recommendations": recommendations,
        }


# Singleton instance siap dipakai oleh route FastAPI
smart_search_engine = SmartSearchEngine()