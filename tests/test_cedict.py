import polars as pl

from pipeline.cedict import choose, parse, pinyin, simplificacoes


def test_pinyin_tone_marks():
    assert pinyin("dian4 hua4") == "diànhuà"
    assert pinyin("lu:4 se4") == "lǜsè"
    assert pinyin("de5") == "de"
    assert pinyin("shou3") == "shǒu"


def test_parse_and_choose_the_treebank_reading():
    text = "\n".join(
        [
            "# comment",
            "的 的 [de5] /of; ~'s (possessive particle)/",
            "的 的 [di4] /(bound form) bull's-eye; target/",
            "也 也 [Ye3] /surname Ye/",
            "也 也 [ye3] /also; too/",
        ]
    )
    df = parse(text)
    readings = {}
    for r in df.iter_rows(named=True):
        readings.setdefault(r["palavra"], []).append(r)
    assert choose(readings["的"], "de")["pinyin"] == "de"
    assert choose(readings["的"], None)["pinyin"] == "de"  # most real definitions
    # Same syllables, but the lower-case reading is the word; the capitalised one a surname.
    assert choose(readings["也"], "yě")["glosas"] == ["also", "too"] or choose(readings["也"], "yě")["glosas"] == ["also; too"]


def test_simplificacoes_only_folds_pure_traditional_spellings():
    rows = [("說", "说", "shuō"), ("嘅", "慨", "kǎi"), ("嘅", "嘅", "ge"), ("麼", "么", "me"), ("么", "幺", "yāo"), ("妳", "你", "nǐ"), ("妳", "奶", "nǎi"), ("葉", "叶", "yè"), ("葉", "葉", "Yè")]
    mapa = simplificacoes(pl.DataFrame(rows, schema=["tradicional", "palavra", "pinyin"], orient="row"), {"你": 100, "奶": 5})
    assert mapa["說"] == "说"
    assert mapa["麼"] == "么"
    assert mapa["妳"] == "你"  # the commoner of two simplified forms
    assert mapa["葉"] == "叶"  # the unchanged reading is a surname: doesn't count
    assert "嘅" not in mapa  # a word of its own
    assert "么" not in mapa  # itself the simplified 麼
    assert mapa["著"] == "着"
