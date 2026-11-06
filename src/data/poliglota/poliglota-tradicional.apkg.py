"""The multilingual Anki deck with its Chinese in traditional characters."""

import sys

from pipeline import anki, frames

sys.stdout.buffer.write(anki.poliglota_deck_bytes(frames.com_tradicional(frames.conceitos_lado_a_lado(), "palavra_zh").to_dicts(), tradicional=True))
sys.stdout.buffer.flush()
