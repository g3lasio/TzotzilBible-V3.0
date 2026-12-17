"""Mapa canónico de versiones: id -> columna en la tabla verses y metadatos."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
REPO_ROOT = ROOT
MASTERS_DIR = ROOT / "data" / "masters"

# id -> (columna_db, nombre visible, idioma)
VERSIONS = {
    "tzotzil": ("text_tzotzil", "Tzotzil", "tzotzil"),
    "rv1960": ("text_spanish_rv1960", "Reina-Valera 1960", "es"),
    "nvi": ("text_spanish_nvi", "Nueva Versión Internacional", "es"),
    "dhh": ("text_spanish_dhh", "Dios Habla Hoy", "es"),
    "tla": ("text_spanish_tla", "Traducción en Lenguaje Actual", "es"),
    "lbla": ("text_spanish_lbla", "La Biblia de las Américas", "es"),
    "nbla": ("text_spanish_nbla", "Nueva Biblia de las Américas", "es"),
    "ntv": ("text_spanish_ntv", "Nueva Traducción Viviente", "es"),
    "rva2015": ("text_spanish_rva2015", "Reina Valera Actualizada 2015", "es"),
    "rvc": ("text_spanish_rvc", "Reina Valera Contemporánea", "es"),
    "tlai": ("text_spanish_tlai", "Traducción de Lenguaje Actual (TLAI)", "es"),
    "vbl": ("text_spanish_vbl", "Versión Biblia Libre", "es"),
    "bes": ("text_spanish_bes", "Biblia en Español Sencillo", "es"),
    "pddpt": ("text_spanish_pddpt", "Palabra de Dios Para Todos", "es"),
    "nkjv": ("text_english_nkjv", "New King James Version", "en"),
}

# Versiones del catálogo: TODAS viven dentro de bible.db (todo incluido).
BUNDLED_VERSIONS = list(VERSIONS.keys())


def load_books() -> list[dict]:
    import json

    return json.loads(
        (MASTERS_DIR / "books.json").read_text(encoding="utf-8")
    )


def load_master(version_id: str) -> list[dict]:
    """Carga un maestro y normaliza sus filas a
    {book_id, book_name, chapter, verse, text}. nkjv.json no trae book_id:
    se deriva del nombre del libro."""
    import json

    rows = json.loads((MASTERS_DIR / f"{version_id}.json").read_text(encoding="utf-8"))
    name_to_id = {b["name"]: b["id"] for b in load_books()}
    out = []
    for r in rows:
        book_id = r.get("book_id") or name_to_id[r["book_name"]]
        out.append(
            {
                "book_id": book_id,
                "book_name": r["book_name"],
                "chapter": r["chapter"],
                "verse": r["verse"],
                "text": r.get("text") or "",
            }
        )
    return out
