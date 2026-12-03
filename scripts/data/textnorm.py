"""Normalizaciones de texto compartidas por la huella de edición y el
relleno (corrección de fidelidad).

- norm(): iguala comillas y espacios para comparar textos.
- ortho(): ortografía moderna (RAE 2010) de «solo» y demostrativos.
  Varias impresiones de la MISMA edición difieren solo en esas tildes;
  los rellenos se alinean a la convención dominante de cada maestro y la
  huella de edición se mide también tras esta normalización. No cambia
  ni una palabra del texto: solo tildes de esas dos familias.
"""
import re


def norm(t: str) -> str:
    t = t.replace("«", '"').replace("»", '"')
    t = t.replace("“", '"').replace("”", '"').replace("’", "'")
    t = re.sub(r"\s+", " ", t)
    # Artefactos de extracción (en maestros y en fuentes): espacio antes
    # de puntuación o de comilla de cierre no es texto, es maquetación.
    t = re.sub(r"\s+([.,;:!?])", r"\1", t)
    t = re.sub(r"\s+»", "»", t)
    t = re.sub(r"\s+\"", '"', t)
    # Espacios dentro de comillas por artefacto de extracción: «“ día ”»
    t = re.sub(r"([\"“«])\s+", r"\1", t)
    t = re.sub(r"\s+([\"”»])", r"\1", t)
    return t.strip().strip('"').strip()


ORTHO = [
    (r"\bsólo\b", "solo"), (r"\bSólo\b", "Solo"),
    (r"\béste\b", "este"), (r"\bésta\b", "esta"),
    (r"\béstos\b", "estos"), (r"\béstas\b", "estas"),
    (r"\bÉste\b", "Este"), (r"\bÉsta\b", "Esta"),
    (r"\bÉstos\b", "Estos"), (r"\bÉstas\b", "Estas"),
    (r"\bése\b", "ese"), (r"\bésa\b", "esa"),
    (r"\bésos\b", "esos"), (r"\bésas\b", "esas"),
    (r"\bÉse\b", "Ese"), (r"\bÉsa\b", "Esa"),
    (r"\baquél\b", "aquel"), (r"\baquélla\b", "aquella"),
    (r"\baquéllos\b", "aquellos"), (r"\baquéllas\b", "aquellas"),
    (r"\bAquél\b", "Aquel"), (r"\bAquélla\b", "Aquella"),
]


def ortho(t: str) -> str:
    for pat, rep in ORTHO:
        t = re.sub(pat, rep, t)
    return t
