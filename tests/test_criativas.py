from pipeline import criativas


def test_one_sentence_per_word_of_the_80_percent_goal():
    rows = criativas.linhas()
    assert [r["rank"] for r in rows] == list(range(1, 433))
    assert all(r["frase"] and r["traducao"] and r["explicacao"] for r in rows)


def test_every_sentence_highlights_its_word():
    for r in criativas.linhas():
        assert "<b>" in criativas.destaque(r["frase"], r["palavra"]), r["palavra"]


def test_destaque_handles_contractions_and_word_boundaries():
    assert criativas.destaque("She's late.", "'s") == "She<b>'s</b> late."
    assert criativas.destaque("Ask as you go.", "as") == "Ask <b>as</b> you go."


def test_txt_has_anki_headers_and_four_columns():
    linhas = criativas.txt().splitlines()
    assert linhas[0] == "#separator:tab"
    notas = [l for l in linhas if not l.startswith("#")]
    assert len(notas) == 432 and all(len(l.split("\t")) == 4 for l in notas)


def test_apkg_front_reads_the_sentence_aloud():
    assert "{{tts en_US:Frase}}" in criativas.FRONT
    assert criativas.apkg_bytes()[:2] == b"PK"
