from collections import Counter
from itertools import combinations
from pathlib import Path
from typing import Any

import pandas as pd

# Mengarah otomatis ke root-proyek/data/items_reference_clean_new.csv
DEFAULT_CSV_PATH = (
    Path(__file__).resolve().parents[2] / "data" / "items_reference_clean_new.csv"
)


class ChickenMeetAI:
    def __init__(self, trx_csv_path: str | Path = DEFAULT_CSV_PATH):
        self.csv_path = Path(trx_csv_path)
        if not self.csv_path.exists():
            raise FileNotFoundError(f"Dataset tidak ditemukan di: {self.csv_path}")

        self.df = pd.read_csv(self.csv_path)
        self.df["unit_price_num"] = (
            self.df["unit_price"]
            .astype(str)
            .str.replace("Rp", "", regex=False)
            .str.replace(".", "", regex=False)
            .astype(int)
        )

        # Latih pola rekomendasi hanya dari transaksi yang tercatat valid
        self.valid_df = self.df[self.df["menu_tercatat"] == "Ya"].copy()

        # 1. Katalog menu otomatis dari dataset
        self.menu_catalog = self._build_menu_catalog()

        # 2. Daftar menu terlaris (fallback untuk keranjang kosong / kombinasi jarang)
        self.bestsellers = (
            self.valid_df.groupby("menu")["order_id"]
            .nunique()
            .sort_values(ascending=False)
            .index.tolist()
        )

        # 3. Association Rules (Support, Confidence, Lift)
        self.assoc_rules = self._build_association_rules(self.valid_df)

    def _build_menu_catalog(self) -> dict[str, dict[str, Any]]:
        catalog = {}
        for menu, grp in self.df.groupby("menu"):
            variants = sorted(grp["varian"].dropna().unique().tolist())
            price = int(grp["unit_price_num"].mode()[0])
            menu_lower = menu.lower()

            is_drink = menu in {"Sanqua", "Good Day", "Nutrisari", "Teh Pucuk"}
            is_rice = menu == "Nasi"
            is_soupy = menu in {
                "Ceker Mercon",
                "Dakbal Mercon",
                "Bakso Mercon",
                "Sayap Mercon (3 Sayap)",
            }
            is_spicy_menu = menu in {
                "Ceker Mercon",
                "Dakbal Mercon",
                "Bakso Mercon",
                "Sayap Mercon (3 Sayap)",
                "Spicy Chicken Wings (4 pcs)",
            }

            tags: list[str] = []
            if is_drink:
                tags.extend(["minuman", "segar", "dingin", "haus"])
            if is_rice:
                tags.extend(["nasi", "karbo", "kenyang", "makan berat"])
            if is_soupy:
                tags.extend(["kuah", "berkuah", "hangat", "mercon"])
            if is_spicy_menu:
                tags.extend(["pedas", "spicy", "hot", "mercon"])
            if not is_drink and not is_rice and not is_soupy:
                tags.extend(["goreng", "kering", "crispy", "cemilan", "lauk"])
            if price <= 15000:
                tags.extend(["murah", "hemat"])

            # Tambahan kata kunci spesifik dari nama menu
            if "sayap" in menu_lower or "wings" in menu_lower:
                tags.extend(["ayam", "sayap", "wings"])
            if "ceker" in menu_lower or "dakbal" in menu_lower:
                tags.extend(["ayam", "ceker", "dakbal"])
            if "kulit" in menu_lower:
                tags.extend(["ayam", "kulit", "crispy", "cemilan"])
            if "bakso" in menu_lower:
                tags.extend(["bakso", "pentol"])
            if "teh" in menu_lower:
                tags.extend(["teh", "tea"])
            if "nutrisari" in menu_lower:
                tags.extend(["jeruk", "buah"])
            if "good day" in menu_lower:
                tags.extend(["kopi", "coffee"])
            if "sanqua" in menu_lower:
                tags.extend(["air", "mineral", "putih"])

            unique_tags = sorted(set(tags))
            variant_text = " ".join(v for v in variants if v != "-")
            basic_text = f"{menu} {variant_text}".strip().lower()
            search_text = f"{basic_text} {' '.join(unique_tags)}".strip().lower()

            catalog[menu] = {
                "price": price,
                "variants": variants,
                "has_variant": variants != ["-"],
                "is_drink": is_drink,
                "is_rice": is_rice,
                "is_soupy": is_soupy,
                "is_spicy_menu": is_spicy_menu,
                "tags": unique_tags,
                "basic_text": basic_text,
                "search_text": search_text,
            }
        return catalog

    @staticmethod
    def _build_association_rules(data: pd.DataFrame) -> pd.DataFrame:
        baskets = data.groupby("order_id")["menu"].apply(set)
        n_orders = len(baskets)
        item_counts: Counter = Counter()
        pair_counts: Counter = Counter()

        for basket in baskets:
            for item in basket:
                item_counts[item] += 1
            for a, b in combinations(sorted(basket), 2):
                pair_counts[(a, b)] += 1

        rows = []
        for (a, b), cnt in pair_counts.items():
            sup = cnt / n_orders
            for ant, cons in [(a, b), (b, a)]:
                conf = cnt / item_counts[ant]
                lift = conf / (item_counts[cons] / n_orders)
                rows.append(
                    {
                        "antecedent": ant,
                        "consequent": cons,
                        "pair_count": cnt,
                        "support": round(sup, 4),
                        "confidence": round(conf, 4),
                        "lift": round(lift, 4),
                    }
                )
        return pd.DataFrame(rows)

    def validate_order(self, order_items: list[dict[str, Any]]) -> list[dict[str, Any]]:
        """Smart Logic validasi pesanan sebelum masuk ke auto-print."""
        alerts: list[dict[str, Any]] = []
        order_menus = {item.get("menu") for item in order_items}
        has_rice = any(
            self.menu_catalog.get(m, {}).get("is_rice", False) for m in order_menus
        )
        has_drink = any(
            self.menu_catalog.get(m, {}).get("is_drink", False) for m in order_menus
        )

        for item in order_items:
            menu = item.get("menu")
            varian = item.get("varian") or "-"
            qty = item.get("qty", 1)
            notes = str(item.get("notes") or "").strip().lower()

            meta = self.menu_catalog.get(menu)
            if not meta:
                alerts.append(
                    {
                        "type": "UNKNOWN_MENU",
                        "severity": "critical",
                        "menu": menu,
                        "message": f"Menu '{menu}' tidak ditemukan di katalog.",
                    }
                )
                continue

            if varian not in meta["variants"]:
                alerts.append(
                    {
                        "type": "INVALID_VARIANT",
                        "severity": "critical",
                        "menu": menu,
                        "message": f"Varian '{varian}' tidak valid untuk {menu}. Pilihan: {meta['variants']}.",
                    }
                )

            if qty <= 0:
                alerts.append(
                    {
                        "type": "INVALID_QTY",
                        "severity": "critical",
                        "menu": menu,
                        "message": f"Quantity untuk {menu} harus lebih dari 0.",
                    }
                )

            if "?" in notes:
                alerts.append(
                    {
                        "type": "AMBIGUOUS_NOTE",
                        "severity": "critical",
                        "menu": menu,
                        "message": f"Catatan '{notes}' pada {menu} tidak jelas. Konfirmasi ulang ke pelanggan.",
                    }
                )

            is_spicy_variant = varian in {"Sambal Mercon", "Sambal Matah", "Bumbu Woku"}
            if varian == "Saus" and "sambal" in notes:
                alerts.append(
                    {
                        "type": "VARIANT_NOTE_CONFLICT",
                        "severity": "critical",
                        "menu": menu,
                        "message": f"Kontradiksi pada {menu}: varian 'Saus', tetapi catatan menyebut '{notes}'.",
                    }
                )

            if not meta["is_spicy_menu"] and not is_spicy_variant and "extra pedes" in notes:
                alerts.append(
                    {
                        "type": "SPICE_NOTE_ON_NON_SPICY",
                        "severity": "warning",
                        "menu": menu,
                        "message": f"{menu} ({varian}) bukan menu/varian pedas, namun ada catatan '{notes}'.",
                    }
                )

            if not meta["is_soupy"] and "kuah" in notes:
                alerts.append(
                    {
                        "type": "SOUP_NOTE_ON_DRY_MENU",
                        "severity": "warning",
                        "menu": menu,
                        "message": f"{menu} adalah menu goreng/kering, namun ada catatan '{notes}'.",
                    }
                )

            if "nasi" in notes and not has_rice:
                alerts.append(
                    {
                        "type": "MISSING_REFERENCED_RICE",
                        "severity": "warning",
                        "menu": menu,
                        "message": f"Catatan menyebut '{notes}', tetapi belum ada Nasi di pesanan.",
                    }
                )

            if ("minum" in notes or "pake es" in notes) and not has_drink:
                alerts.append(
                    {
                        "type": "MISSING_REFERENCED_DRINK",
                        "severity": "warning",
                        "menu": menu,
                        "message": f"Catatan menyebut '{notes}', tetapi belum ada minuman di pesanan.",
                    }
                )

        return alerts

    def recommend_items(
        self, order_items: list[dict[str, Any]], top_k: int = 3
    ) -> list[dict[str, Any]]:
        """Rekomendasi Top-K berbasis Association Rules + Fallback Bestseller."""
        existing = {item.get("menu") for item in order_items}

        if not existing:
            return [
                {
                    "menu": m,
                    "price": self.menu_catalog[m]["price"],
                    "confidence": None,
                    "lift": None,
                    "reason": "Menu paling populer (rekomendasi awal).",
                }
                for m in self.bestsellers[:top_k]
            ]

        sub = self.assoc_rules[
            (self.assoc_rules["antecedent"].isin(existing))
            & (~self.assoc_rules["consequent"].isin(existing))
            & (self.assoc_rules["pair_count"] >= 5)
        ]

        recs: list[dict[str, Any]] = []
        if not sub.empty:
            agg = (
                sub.groupby("consequent")
                .agg(
                    avg_conf=("confidence", "mean"),
                    avg_lift=("lift", "mean"),
                    total_pairs=("pair_count", "sum"),
                )
                .reset_index()
            )
            agg["score"] = (
                agg["avg_conf"] * 0.7 + (agg["avg_lift"] / agg["avg_lift"].max()) * 0.3
            )
            agg = agg.sort_values("score", ascending=False).head(top_k)

            for _, row in agg.iterrows():
                m = row["consequent"]
                recs.append(
                    {
                        "menu": m,
                        "price": self.menu_catalog[m]["price"],
                        "confidence": round(float(row["avg_conf"]), 2),
                        "lift": round(float(row["avg_lift"]), 2),
                        "reason": (
                            f"Sering dibeli bersamaan "
                            f"(confidence {row['avg_conf']*100:.0f}%, lift {row['avg_lift']:.2f})."
                        ),
                    }
                )

        already = existing | {r["menu"] for r in recs}
        for m in self.bestsellers:
            if len(recs) >= top_k:
                break
            if m not in already:
                recs.append(
                    {
                        "menu": m,
                        "price": self.menu_catalog[m]["price"],
                        "confidence": None,
                        "lift": None,
                        "reason": "Menu terlaris sebagai pelengkap pesanan.",
                    }
                )
                already.add(m)

        return recs

    def analyze_order(
        self, order_items: list[dict[str, Any]], top_k: int = 3
    ) -> dict[str, Any]:
        """Pintu masuk utama AI 2 untuk validasi + rekomendasi sekaligus."""
        alerts = self.validate_order(order_items)
        recs = self.recommend_items(order_items, top_k=top_k)
        has_critical = any(a["severity"] == "critical" for a in alerts)
        return {
            "can_auto_print": not has_critical,
            "validation_alerts": alerts,
            "recommendations": recs,
        }


# Singleton instance agar dataset hanya dibaca sekali saat server FastAPI menyala
ai_engine = ChickenMeetAI()