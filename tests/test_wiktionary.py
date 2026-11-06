import orjson

from pipeline.wiktionary import is_mandarin, parse_en


def line(word, *senses):
    return orjson.dumps({"word": word, "pos": "verb", "senses": list(senses)})


def test_is_mandarin():
    assert is_mandarin({"tags": []})
    assert is_mandarin({})
    assert is_mandarin({"tags": ["Sichuanese"]})  # a Mandarin dialect
    assert is_mandarin({"tags": ["Mandarin", "Wu"]})
    assert is_mandarin({"tags": ["Jin", "Taiwanese-Mandarin"]})
    assert not is_mandarin({"tags": ["Cantonese", "Hong-Kong"]})
    assert not is_mandarin({"tags": ["Zhangzhou-Hokkien"]})
    assert not is_mandarin({"tags": ["Leizhou-Min"]})
    assert not is_mandarin({"tags": ["Classical"]})


def test_chinese_entries_keep_only_mandarin_senses():
    out = parse_en(
        [
            line("好戲", {"glosses": ["good play"]}, {"glosses": ["good at acting"], "tags": ["Hokkien"]}),
            line("別想", {"glosses": ["sensible and smart"], "tags": ["Taiwanese-Hokkien"]}),
        ],
        lang="zh",
    )
    assert out["palavra"].to_list() == ["好戲"]
    assert out["glosas"].to_list() == [["good play"]]


def test_other_languages_keep_every_sense():
    out = parse_en([line("hablar", {"glosses": ["to speak"], "tags": ["Cantonese"]})], lang="es")
    assert out["glosas"].to_list() == [["to speak"]]
