"""Chinese in its two scripts.

The site's Chinese is shown in simplified or traditional characters, at the
reader's choice. Tatoeba's Mandarin sentences mix both, so every sentence is
converted both ways with OpenCC (phrase-aware: 头发 -> 頭髮, not 頭發). The
traditional side uses Taiwan's standard forms (裡, 著), like CC-CEDICT.
"""

from __future__ import annotations

from functools import cache

import opencc


@cache
def _conversor(config: str) -> opencc.OpenCC:
    return opencc.OpenCC(config)


def tradicional(texto: str) -> str:
    return _conversor("s2tw").convert(texto)


def simplificado(texto: str) -> str:
    return _conversor("t2s").convert(texto)


def forma_em(original: str, forma: str, convertido: str, converter) -> str:
    """How ``forma``, a word of ``original``, is written in ``convertido``. Taken
    from the sentence where possible, since the conversion depends on context."""
    i = original.find(forma)
    if i >= 0 and len(original) == len(convertido):
        return convertido[i : i + len(forma)]
    return converter(forma)
