---
title: Palavras
toc: false
---

# As palavras, da mais útil para a menos útil

```js
import {parquet} from "../components/parquet.js";
import {destaque, GENEROS, LINGUAS, num, num1, pct, pctd, resultados, rows} from "../components/format.js";
import {frasesDosCartoes, traducao} from "../components/exportar.js";
import {apkgAnki, baixarBlob} from "../components/apkg.js";
import {naEscrita, seletorEscrita, TRADICIONAL} from "../components/escrita.js";

const palavras = rows(await parquet(FileAttachment("../data/palavras.parquet")));
const frasesBrutas = rows(await parquet(FileAttachment("../data/frases.parquet")));
const resumo = await FileAttachment("../data/resumo.json").json();
// Meanings for the .apkg's back, loaded on the first download only.
const conceitosArquivo = FileAttachment("../data/poliglota/conceitos.parquet");
```

```js
const disponiveis = LINGUAS.filter((l) => palavras.some((d) => d.lingua === l.codigo));
let lembrada;
try {
  lembrada = sessionStorage.getItem("lingua");
} catch {}
const lingua = view(
  Inputs.radio(disponiveis, {label: "Língua", format: (l) => l.nome, value: disponiveis.find((l) => l.codigo === lembrada) ?? disponiveis[0]})
);
```

```js
// The language example sentences are translated into: Portuguese, or another
// language to study one through the other (Spanish through English…).
const LINGUAS_TRADUCAO = [{codigo: "pt", nome: "Português"}, ...LINGUAS];
let lembradaTraducao;
try {
  lembradaTraducao = sessionStorage.getItem("traducao");
} catch {}
const traducaoEm = view(
  Inputs.select(LINGUAS_TRADUCAO, {label: "Tradução das frases", format: (l) => l.nome, value: LINGUAS_TRADUCAO.find((l) => l.codigo === lembradaTraducao) ?? LINGUAS_TRADUCAO[0]})
);
```

```js
const seletor = seletorEscrita();
const escrita = Generators.input(seletor);
```

```js
// Only when there is Chinese to show: the list itself, or sentences translated into it.
lingua.codigo === "zh" || traducaoEm.codigo === "zh" ? seletor : html`<span></span>`
```

```js
const frases = naEscrita(frasesBrutas, escrita, "texto", "forma", "trad_zh");
```

```js
aviso()
```

```js
try {
  sessionStorage.setItem("lingua", lingua.codigo);
  sessionStorage.setItem("traducao", traducaoEm.codigo);
} catch {}
const daLingua = palavras.filter((d) => d.lingua === lingua.codigo);
const classes = d3.rollups(daLingua, (v) => v.length, (d) => d.classe_pt).sort((a, b) => b[1] - a[1]).map(([c]) => c);
// Coverage goals from the Cobertura page; the list stops at 5.000, so a goal past it shows the whole list.
const maximo = resumo.palavras_por_lingua;
const para = resumo.linguas.find((r) => r.codigo === lingua.codigo)?.para ?? {};
const metas = ["50", "80", "90"].map((m) => {
  const n = para[m];
  const rotulo = n != null && n <= maximo ? `Meta ${m}% (1–${num(n)})` : `Meta ${m}% (1–${num(maximo)}; precisaria de ${n == null ? "mais de 10.000" : num(n)})`;
  return [rotulo, [1, Math.min(n ?? maximo, maximo)]];
});
```

```js
const faixas = new Map([["Todas (1–5.000)", [1, 5000]], ...metas, ["1–500", [1, 500]], ["501–1.000", [501, 1000]], ["1.001–2.000", [1001, 2000]], ["2.001–3.000", [2001, 3000]], ["3.001–5.000", [3001, 5000]]]);
const filtros = view(
  Inputs.form(
    {
      // "Selecione" (null) means every class, and picking it again clears the filter.
      classe: Inputs.select([null, ...classes], {label: "Classe", format: (c) => c ?? "Selecione"}),
      faixa: Inputs.select(faixas, {label: "Posição"}),
      frase: Inputs.toggle({label: "Só com frase de exemplo"})
    },
    {template: (inputs) => html`<div class="filtros">${Object.values(inputs)}</div>`}
  )
);
```

```js
const filtradas = daLingua.filter(
  (d) => d.rank >= filtros.faixa[0] && d.rank <= filtros.faixa[1] && (!filtros.classe || d.classe_pt === filtros.classe) && (!filtros.frase || d.frase)
);
// Kept apart to read what was typed (for the .apkg's file name).
const buscaInput = Inputs.search(filtradas, {placeholder: "Buscar palavra ou definição…", columns: ["lema", "palavra_trad", "formas", "definicao"], format: resultados, width: 340});
const busca = view(buscaInput);
```

```js
// After the search, so changing the script keeps what was typed there.
const vistas = naEscrita(busca, escrita, "palavra", "frase", "forma");
```

```js
const escolhida = view(
  Inputs.table(vistas, {
    columns: ["rank", "palavra", "classe_pt", "ipa", "definicao", "por_milhao", "cobertura"],
    header: {rank: "Nº", palavra: "Palavra", classe_pt: "Classe", ipa: "Pronúncia", definicao: "Definição (Wiktionary)", por_milhao: "Por milhão", cobertura: "Cobertura até aqui"},
    format: {rank: num, por_milhao: num1, cobertura: pctd, definicao: (d) => (d && d.length > 90 ? d.slice(0, 89) + "…" : d)},
    width: {rank: 56, palavra: 130, classe_pt: 110, ipa: 120, por_milhao: 90, cobertura: 90},
    sort: "rank",
    rows: 16,
    multiple: false,
    required: false,
    locale: "pt-BR"
  })
);
```

<p class="muted small">Clique numa linha para ver a palavra. "Por milhão": quantas vezes a palavra (com todas as formas) aparece a cada milhão de palavras das legendas. "Cobertura até aqui": parcela do que se fala coberta por esta palavra e todas as mais frequentes que ela.</p>

```js
const p = escolhida ?? vistas[0];
const exemplos = p ? frases.filter((f) => f.lingua === p.lingua && f.lema === p.lema) : [];
```

```js
p
  ? html`<div class="card palavra">
      <div class="cabeca">
        <h2>${p.palavra}</h2>
        <span class="muted">${p.classe_pt}${p.genero ? `, ${GENEROS[p.genero] ?? p.genero}` : ""}${p.ipa ? html` · <span class="ipa">${p.ipa}</span>` : ""}</span>
        <span class="muted small">nº ${num(p.rank)} em frequência · ${num1(p.por_milhao)} por milhão</span>
      </div>
      <ol class="definicoes">${p.definicao.split(" · ").map((g) => html`<li>${g}</li>`)}</ol>
      ${p.formas ? html`<p class="small"><strong>Formas mais comuns:</strong> ${p.formas}</p>` : ""}
      ${p.etimo ? html`<p class="small muted"><strong>Etimologia:</strong> ${p.etimo}.</p>` : ""}
      ${exemplos.length
        ? html`<h3>Frases de exemplo</h3>${exemplos.map(
            (f) => html`<p class="frase">${destaque(f.texto, f.forma)}<br><span class="muted">${traducao(f, traducaoEm.codigo) ?? html`<i>sem tradução em ${traducaoEm.nome} no Tatoeba</i>`}</span> <a class="small muted" href=${`https://tatoeba.org/pt-br/sentences/show/${f.frase_id}`}>Tatoeba</a></p>`
          )}`
        : html`<p class="muted">O Tatoeba não tem uma frase curta com tradução para esta palavra.</p>`}
    </div>`
  : html`<p class="muted">Nenhuma palavra com esses filtros.</p>`
```

## Levar para o Anki

As ${num(busca.length)} palavras filtradas acima podem ir para o Anki num baralho (.apkg) montado na hora, no seu navegador. Basta abrir o arquivo no Anki (ou **Arquivo → Importar**): cada lista vai para um baralho próprio, com o mesmo nome do arquivo (*${lingua.nome} › Meta 80% (1-432) - tradução em português*, por exemplo). Uma palavra que está em duas listas vira um cartão em cada baralho: as listas não se misturam. A frente do cartão tem uma frase de exemplo com a palavra em destaque, lida em voz alta pela voz do aparelho (no Android, a do Google); o verso, a tradução da frase (na língua escolhida em **Tradução das frases**, no alto da página), uma lista com cada palavra da frase e o que ela significa, como nas frases criativas, e a palavra com sua posição em frequência. O significado vem do português (ou da língua da tradução) quando a palavra está nos conceitos da seção Poliglota; senão, da primeira definição do Wiktionary, em inglês. Quando o Tatoeba não tem a frase traduzida nessa língua, o verso mostra *(sem tradução no Tatoeba)*, para você procurar a tradução. Palavras sem nenhuma frase de exemplo ficam com a palavra na frente, também lida em voz alta, e a pronúncia e as definições no verso. Para os baralhos prontos, com leitura em voz alta, veja [Baralhos Anki](./anki).

```js
const doCartao = frasesDosCartoes(frases, lingua, traducaoEm.codigo);
// Words whose card sentence has no translation in the chosen language.
const semTraducao = busca.filter((d) => doCartao.has(d.lema) && !traducao(doCartao.get(d.lema), traducaoEm.codigo)).length;
// Shown here and under the "Tradução das frases" select; a function because a
// DOM node can only be in one place. Always an element (an empty one when all is
// well): a block that displays nothing keeps showing its previous output.
const aviso = () =>
  traducaoEm.codigo === lingua.codigo
    ? html`<div class="warning">As frases de exemplo já estão em ${lingua.nome}, e o Tatoeba não traduz uma frase para a própria língua: nenhuma frase terá tradução. No Anki, o verso dos cartões com frase mostra "(sem tradução no Tatoeba)".</div>`
    : semTraducao
      ? html`<div class="warning">${num(semTraducao)} das ${num(busca.length)} palavras filtradas têm frase de exemplo sem tradução em ${traducaoEm.nome} no Tatoeba. No Anki, o verso delas mostra "(sem tradução no Tatoeba)".</div>`
      : html`<span></span>`;
```

```js
aviso()
```

```js
// Loaded once, on the first download.
let conceitosPromessa;
const carregarConceitos = () => (conceitosPromessa ??= parquet(conceitosArquivo).then(rows));
```

```js
/** What the list holds, for the file and its Anki deck: "meta 80% (1-432) - só verbo - tradução em português". */
function descricaoDaLista() {
  const rotulo = [...faixas].find(([, v]) => v === filtros.faixa)?.[0] ?? `${filtros.faixa[0]}–${filtros.faixa[1]}`;
  const faixa = rotulo.replace(/;[^)]*\)/, ")").replace(/^(Meta|Todas)/, (m) => m.toLowerCase());
  const q = buscaInput.querySelector("input")?.value.trim();
  const partes = [
    faixa,
    filtros.classe && `só ${filtros.classe}`,
    filtros.frase && "só com frase",
    q && `busca ${q}`,
    traducaoEm.codigo === lingua.codigo ? "sem tradução" : `tradução em ${traducaoEm.nome.toLowerCase()}`,
    lingua.codigo === "zh" && escrita === TRADICIONAL && "tradicional"
  ];
  // Characters Windows refuses in file names; the en dash reads oddly in some file managers.
  return partes.filter(Boolean).join(" - ").replace(/[\\/:*?"<>|]/g, "").replace(/–/g, "-");
}

// A plain button, not Inputs.button: it shows the progress and stays disabled
// until the file has been handed to the browser.
const botaoApkg = (() => {
  const rotulo = `Baixar ${num(busca.length)} palavras (.apkg para o Anki)`;
  const botao = html`<button class="baixar-apkg" disabled=${busca.length === 0}>${rotulo}</button>`;
  const estado = html`<span class="muted small" role="status"></span>`;
  const mostrar = (texto) => botao.replaceChildren(html`<span class="girando" aria-hidden="true"></span>`, texto);
  botao.onclick = async () => {
    botao.disabled = true;
    botao.setAttribute("aria-busy", "true");
    estado.textContent = "";
    mostrar("Preparando…");
    try {
      const todas = naEscrita(daLingua, escrita, "palavra", "frase", "forma");
      const conceitos = await carregarConceitos();
      const lista = descricaoDaLista();
      const blob = await apkgAnki(vistas, frases, lingua, traducaoEm.codigo, {
        lista: lista[0].toUpperCase() + lista.slice(1),
        todas,
        conceitos,
        tradicional: escrita === TRADICIONAL,
        progresso: (x) => mostrar(`Gerando… ${Math.round(x * 100)}%`)
      });
      baixarBlob(`${lingua.nome.replace(/ \(.*\)/, "")} - ${lista}.apkg`, blob);
    } catch (erro) {
      console.error(erro);
      estado.textContent = "Não deu para gerar o arquivo. Tente de novo.";
    } finally {
      botao.textContent = rotulo;
      botao.removeAttribute("aria-busy");
      botao.disabled = busca.length === 0;
    }
  };
  return html`<div class="exportar">${botao}${estado}</div>`;
})();
```

```js
botaoApkg
```

<p class="muted small">Cada palavra tem um identificador fixo: importar de novo uma lista que já foi importada atualiza os cartões existentes (e mantém o histórico de revisões) em vez de duplicá-los. Os cartões das listas usam um tipo de nota próprio e não se misturam com os dos baralhos prontos.</p>

```js
// Hand-written sentences (pipeline/frases_criativas/en-80.tsv), English only.
const criativasApkg = FileAttachment("../data/frases-criativas-en-80.apkg");
const criativasTxt = FileAttachment("../data/frases-criativas-en-80.txt");
```

```js
lingua.codigo === "en"
  ? html`<div class="card criativas">
      <h3>Frases criativas: meta 80% do inglês</h3>
      <p>Uma frase escrita à mão para cada uma das ${num(para["80"])} palavras que cobrem 80% do inglês falado, no lugar das frases curtas do Tatoeba. A frente tem a frase em inglês, com a palavra em destaque; o verso, a tradução e uma explicação das palavras e expressões da frase.</p>
      <p class="botoes">
        <a class="botao" href=${criativasApkg.href} download="Inglês - frases criativas - meta 80% (1-432).apkg">Baixar baralho com áudio (.apkg)</a>
        <a class="botao secundario" href=${criativasTxt.href} download="Inglês - frases criativas - meta 80% (1-432).txt">Baixar como texto (.txt)</a>
      </p>
      <p class="muted small"><strong>.apkg:</strong> abra o arquivo no Anki (ou <strong>Arquivo → Importar</strong>). A frase é lida em voz alta assim que o cartão aparece, com a voz do aparelho: no Android (AnkiDroid), a voz do Google. <strong>.txt:</strong> importa no tipo de nota <strong>Básico</strong> (<strong>Arquivo → Importar</strong>), sem áudio, porque o Básico não tem leitura em voz alta.</p>
    </div>`
  : html`<span></span>`
```

<style>
.filtros { display: flex; flex-wrap: wrap; gap: 0.5rem 1.5rem; align-items: flex-start; }
.filtros form { margin: 0; }
.palavra .cabeca { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.25rem 1rem; }
.palavra h2 { font: 600 32px/1.1 var(--serif); margin: 0; }
.ipa { color: var(--theme-foreground-focus); }
.definicoes { max-width: 48rem; padding-left: 1.3rem; }
.frase { margin: 0.4rem 0 0.8rem; max-width: 48rem; }
.frase b { color: var(--theme-foreground-focus); }
.exportar { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 1rem; }
.baixar-apkg { display: inline-flex; align-items: center; gap: 0.5rem; min-width: 18rem; justify-content: center; padding: 0.45rem 0.9rem; border-radius: 6px; border: 1px solid var(--theme-foreground-focus); background: var(--theme-foreground-focus); color: #fff; font: inherit; font-weight: 600; cursor: pointer; }
.baixar-apkg:disabled { opacity: 0.6; cursor: progress; }
.baixar-apkg:disabled:not([aria-busy]) { cursor: not-allowed; }
.girando { width: 1em; height: 1em; border: 2px solid currentColor; border-right-color: transparent; border-radius: 50%; animation: girar 0.7s linear infinite; }
@keyframes girar { to { transform: rotate(360deg); } }
.criativas { max-width: 48rem; }
.criativas h3 { margin-top: 0; }
.botoes { display: flex; flex-wrap: wrap; gap: 0.5rem 1rem; }
.criativas a.botao { display: inline-block; padding: 0.45rem 0.9rem; border-radius: 6px; background: var(--theme-foreground-focus); color: #fff; font-weight: 600; text-decoration: none; }
.criativas a.botao.secundario { background: none; color: var(--theme-foreground-focus); border: 1px solid var(--theme-foreground-focus); }
</style>
