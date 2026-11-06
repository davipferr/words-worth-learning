from pipeline.escrita import forma_em, simplificado, tradicional


def test_conversion_follows_the_phrase():
    assert tradicional("头发") == "頭髮"
    assert tradicional("发现") == "發現"
    assert tradicional("后来") == "後來"
    assert simplificado("我們說這裡") == "我们说这里"


def test_mixed_sentences_end_up_in_one_script():
    assert simplificado("我们說话") == "我们说话"
    assert tradicional(simplificado("我们說话")) == "我們說話"


def test_forma_em_reads_the_word_from_the_converted_sentence():
    # Alone, 发 would become 發; in this sentence it is 髮.
    assert forma_em("我的头发", "发", tradicional("我的头发"), tradicional) == "髮"
    assert forma_em("abc", "x", "abc", tradicional) == "x"  # not in the sentence
