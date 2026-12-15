"""Hand-written example sentences for the English 80% goal (words 1–432).

Tatoeba's sentences are short and flat; these are written to be memorable
(proverbs twisted, small jokes, everyday truths). The source is
``pipeline/frases_criativas/en-80.tsv``: rank, word, sentence, Portuguese
translation and a short explanation of the words ("word = meaning · ...").

Two downloads are built from it:

- an ``.apkg`` with its own note type whose front reads the sentence aloud
  with Anki's ``{{tts en_US:...}}`` (the phone's or computer's voice: Google's
  on Android), so the audio works right after import;
- a ``.txt`` for the Basic note type, in the same format as the word list
  export on the Palavras page (no audio: Basic has no ``{{tts}}``).
"""

from __future__ import annotations

import csv
import html
import re
from pathlib import Path

import genanki

from .anki import ROOT_DECK, _int, package

FONTE = Path(__file__).parent / "frases_criativas" / "en-80.tsv"
MODEL_ID = 1726449201  # fixed forever: Anki matches note types by ID
DECK = f"{ROOT_DECK}::Inglês::Frases criativas (meta 80%)"
APKG = "frases-criativas-en-80.apkg"
TXT = "frases-criativas-en-80.txt"
TTS = "en_US"

# Forms that the sentence uses instead of the word itself.
FORMAS = {"break": "broken"}

FIELDS = ["Frase", "Traducao", "Explicacao", "Palavra", "Posicao"]

FRONT = """<div class="frase">{{Frase}}</div>
{{tts %s:Frase}}""" % TTS

BACK = """{{FrontSide}}
<hr id="answer">
<div class="traducao">{{Traducao}}</div>
<div class="explicacao">{{Explicacao}}</div>
<div class="posicao">{{Palavra}} · {{Posicao}}</div>"""

CSS = """.card { font-family: "IBM Plex Sans", -apple-system, "Segoe UI", Roboto, sans-serif; font-size: 18px;
  text-align: center; color: #1b1b1a; background: #fbfbf9; line-height: 1.45; padding: 0 12px; }
.nightMode.card, .night_mode .card { color: #ecebe6; background: #161615; }
.frase { font-size: 26px; margin-top: 18px; }
.frase b, .explicacao b { color: #2a78d6; }
.nightMode .frase b, .nightMode .explicacao b { color: #6da7ec; }
.traducao { font-size: 20px; margin: 10px 0; }
.explicacao { text-align: left; max-width: 34em; margin: 12px auto; font-size: 16px; }
.explicacao ul { margin: 0; padding-left: 1.3em; }
.posicao { font-size: 13px; color: #7a7974; margin-top: 12px; }"""


def linhas() -> list[dict]:
    with FONTE.open(encoding="utf-8", newline="") as f:
        rows = list(csv.DictReader(f, delimiter="\t", quoting=csv.QUOTE_NONE))
    for r in rows:
        r["rank"] = int(r["rank"])
    return sorted(rows, key=lambda r: r["rank"])


def destaque(frase: str, palavra: str) -> str:
    """Escaped sentence with the word in bold: its first whole-word match, allowing -s, -ed and -ing."""
    texto = html.escape(frase, quote=False)
    forma = html.escape(FORMAS.get(palavra, palavra), quote=False)
    # "'s" and "'cause" glue to the word before them: no boundary on the left.
    antes = "" if forma.startswith("'") else r"(?<![\w'])"
    m = re.search(rf"{antes}{re.escape(forma)}(?:s|es|d|ed|ing)?(?![\w])", texto, re.IGNORECASE)
    return texto if not m else f"{texto[: m.start()]}<b>{m.group(0)}</b>{texto[m.end() :]}"


def explicacao(texto: str) -> str:
    """"a = x · b = y" -> a list, each term in bold."""
    itens = []
    for item in texto.split(" · "):
        termo, sep, resto = item.partition(" = ")
        itens.append(f"<li><b>{html.escape(termo)}</b> = {html.escape(resto)}</li>" if sep else f"<li>{html.escape(item)}</li>")
    return "<ul>" + "".join(itens) + "</ul>"


def campos(r: dict) -> list[str]:
    return [destaque(r["frase"], r["palavra"]), html.escape(r["traducao"]), explicacao(r["explicacao"]), html.escape(r["palavra"]), f"nº {r['rank']} em frequência"]


def guid(r: dict) -> str:
    return genanki.guid_for("wwl-criativas", "en", r["palavra"])


def model() -> genanki.Model:
    return genanki.Model(
        MODEL_ID,
        "Palavras que valem a pena (Frases criativas, Inglês)",
        fields=[{"name": f} for f in FIELDS],
        templates=[{"name": "Entender a frase", "qfmt": FRONT, "afmt": BACK}],
        css=CSS,
        sort_field_index=FIELDS.index("Posicao"),
    )


def apkg_bytes() -> bytes:
    mdl = model()
    deck = genanki.Deck(_int(DECK) % (1 << 31), DECK, description="Uma frase criativa para cada uma das 432 palavras que cobrem 80% do inglês falado, com tradução e explicação. A frente lê a frase em voz alta.")
    for r in linhas():
        tags = ["wwl::en", "wwl::frases-criativas"]
        deck.add_note(genanki.Note(model=mdl, fields=campos(r), guid=guid(r), tags=tags, sort_field=f"{r['rank']:05d}", due=r["rank"]))
    return package(deck)


def txt() -> str:
    """Anki text import for the Basic note type, as src/components/exportar.js builds it."""
    out = ["#separator:tab", "#html:true", "#tags column:3", "#guid column:4"]
    for r in linhas():
        f = campos(r)
        frente = f'<div style="font-size:1.5em">{f[0]}</div>'
        verso = f'<div style="font-size:1.3em">{f[1]}</div><div style="text-align:left">{f[2]}</div><div style="opacity:.6;font-size:.8em"><b>{f[3]}</b> · {f[4]}</div>'
        out.append("\t".join(re.sub(r"[\t\r\n]+", " ", c) for c in [frente, verso, "wwl::en wwl::frases-criativas", f"{guid(r)}-txt"]))
    return "\n".join(out) + "\n"
