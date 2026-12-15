// Build an Anki package (.apkg) in the browser, for the word list export.
//
// An .apkg is a zip with a SQLite database ("collection.anki2", the legacy
// schema 11 that genanki writes and every Anki version imports) and a "media"
// map. Same layout as pipeline/anki.py's decks, written here with sql.js and
// JSZip so a filtered list keeps the ready-made decks' advantages: the note
// type reads the sentence aloud with Anki's {{tts}} (the device's voices:
// Google's on Android), and opening the file is the whole import.

import initSqlJs from "npm:sql.js";
import JSZip from "npm:jszip";
import {traducao, frasesDosCartoes} from "./exportar.js";

// The exact file, so Framework self-hosts it (a bare "dist/" folder it cannot).
const SQL = initSqlJs({locateFile: () => import.meta.resolve("npm:sql.js/dist/sql-wasm.wasm")});

const ROOT_DECK = "Palavras que valem a pena";
// Fixed forever: Anki matches note types by ID. One per language for its voice.
const MODEL_ID = 1726449300;
const VOZES = {en: "en_US", es: "es_ES", fr: "fr_FR", it: "it_IT", de: "de_DE", ja: "ja_JP", zh: "zh_CN"};
const ORDEM = ["en", "es", "fr", "it", "de", "ja", "zh"];

const FIELDS = ["Frase", "Traducao", "Palavra", "Classe", "IPA", "Definicao", "Posicao"];

const front = (v) => `{{#Frase}}<div class="frase">{{Frase}}</div>
{{tts ${v}:Frase}}{{/Frase}}{{^Frase}}<div class="palavra">{{Palavra}}</div>
<div class="classe">{{Classe}}</div>
{{tts ${v}:Palavra}}{{/Frase}}`;

const BACK = `{{FrontSide}}
<hr id="answer">
{{#Frase}}<div class="traducao">{{Traducao}}</div>{{/Frase}}
{{^Frase}}{{#IPA}}<div class="ipa">{{IPA}}</div>{{/IPA}}<div class="definicao">{{Definicao}}</div>{{/Frase}}
<div class="posicao"><b>{{Palavra}}</b> · {{Classe}} · {{Posicao}}</div>`;

const CSS = `.card { font-family: "IBM Plex Sans", -apple-system, "Segoe UI", Roboto, sans-serif; font-size: 18px;
  text-align: center; color: #1b1b1a; background: #fbfbf9; line-height: 1.45; padding: 0 12px; }
.nightMode.card, .night_mode .card { color: #ecebe6; background: #161615; }
.palavra { font-size: 40px; font-weight: 600; margin-top: 18px; }
.classe { font-size: 14px; color: #7a7974; margin-top: 2px; }
.frase { font-size: 26px; margin-top: 18px; }
.frase b { color: #2a78d6; }
.nightMode .frase b { color: #6da7ec; }
.traducao { font-size: 20px; margin: 10px 0; }
.ipa { font-size: 18px; color: #2a78d6; margin: 6px 0; }
.nightMode .ipa { color: #6da7ec; }
.definicao { text-align: left; max-width: 34em; margin: 10px auto; }
.definicao ol { margin: 0; padding-left: 1.3em; }
.posicao { font-size: 13px; color: #7a7974; margin-top: 12px; }`;

// genanki's apkg_schema.py.
const SCHEMA = `
CREATE TABLE col (id integer primary key, crt integer not null, mod integer not null, scm integer not null, ver integer not null, dty integer not null, usn integer not null, ls integer not null, conf text not null, models text not null, decks text not null, dconf text not null, tags text not null);
CREATE TABLE notes (id integer primary key, guid text not null, mid integer not null, mod integer not null, usn integer not null, tags text not null, flds text not null, sfld integer not null, csum integer not null, flags integer not null, data text not null);
CREATE TABLE cards (id integer primary key, nid integer not null, did integer not null, ord integer not null, mod integer not null, usn integer not null, type integer not null, queue integer not null, due integer not null, ivl integer not null, factor integer not null, reps integer not null, lapses integer not null, left integer not null, odue integer not null, odid integer not null, flags integer not null, data text not null);
CREATE TABLE revlog (id integer primary key, cid integer not null, usn integer not null, ease integer not null, ivl integer not null, lastIvl integer not null, factor integer not null, time integer not null, type integer not null);
CREATE TABLE graves (usn integer not null, oid integer not null, type integer not null);
CREATE INDEX ix_notes_usn on notes (usn);
CREATE INDEX ix_cards_usn on cards (usn);
CREATE INDEX ix_revlog_usn on revlog (usn);
CREATE INDEX ix_cards_nid on cards (nid);
CREATE INDEX ix_cards_sched on cards (did, queue, due);
CREATE INDEX ix_revlog_cid on revlog (cid);
CREATE INDEX ix_notes_csum on notes (csum);`;

// genanki's apkg_col.py: collection config and the Default deck and options.
const CONF = {activeDecks: [1], addToCur: true, collapseTime: 1200, curDeck: 1, curModel: "1425279151691", dueCounts: true, estTimes: true, newBury: true, newSpread: 0, nextPos: 1, sortBackwards: false, sortType: "noteFld", timeLim: 0};
const DEFAULT_DECK = {collapsed: false, conf: 1, desc: "", dyn: 0, extendNew: 10, extendRev: 50, id: 1, lrnToday: [0, 0], mod: 1425279151, name: "Default", newToday: [0, 0], revToday: [0, 0], timeToday: [0, 0], usn: 0};
const DCONF = {
  1: {
    autoplay: true, id: 1, maxTaken: 60, mod: 0, name: "Default", replayq: true, timer: 0, usn: 0,
    lapse: {delays: [10], leechAction: 0, leechFails: 8, minInt: 1, mult: 0},
    new: {bury: true, delays: [1, 10], initialFactor: 2500, ints: [1, 4, 7], order: 1, perDay: 20, separate: true},
    rev: {bury: true, ease4: 1.3, fuzz: 0.05, ivlFct: 1, maxIvl: 36500, minSpace: 1, perDay: 100}
  }
}; // prettier-ignore

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Stable 31-bit ID from a name (FNV-1a), so re-importing reuses the deck. */
function idDe(texto) {
  let h = 0x811c9dc5;
  for (const c of new TextEncoder().encode(texto)) h = Math.imul(h ^ c, 0x01000193);
  return ((h >>> 0) & 0x7fffffff) || 2;
}

/** Escaped sentence with the word's occurrence in bold, like pipeline/anki.py's highlight. */
export function destacar(frase, forma) {
  const texto = esc(frase);
  if (!forma) return texto;
  const f = esc(forma);
  if (/[぀-ヿ㐀-鿿]/.test(forma)) return texto.replace(f, `<b>${f}</b>`);
  // "'m", "'s"... glue to the word before them: no boundary on the left.
  const antes = /^['’]/.test(forma) ? "" : "(?<![\\p{L}\\p{N}])";
  const re = new RegExp(`${antes}${f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "iu");
  return texto.replace(re, (m) => `<b>${m}</b>`);
}

function modelo(lingua, deckId, agora) {
  const v = VOZES[lingua.codigo] ?? "en_US";
  return {
    css: CSS,
    did: deckId,
    flds: FIELDS.map((name, ord) => ({name, ord, font: "Liberation Sans", media: [], rtl: false, size: 20, sticky: false})),
    id: String(MODEL_ID + ORDEM.indexOf(lingua.codigo) + 1),
    latexPost: "\\end{document}",
    latexPre: "\\documentclass[12pt]{article}\n\\special{papersize=3in,5in}\n\\usepackage[utf8]{inputenc}\n\\usepackage{amssymb,amsmath}\n\\pagestyle{empty}\n\\setlength{\\parindent}{0in}\n\\begin{document}\n",
    latexsvg: false,
    mod: agora,
    name: `${ROOT_DECK} (Lista, ${lingua.nome})`,
    // The card exists when it has a sentence or a word to show.
    req: [[0, "any", [FIELDS.indexOf("Frase"), FIELDS.indexOf("Palavra")]]],
    sortf: FIELDS.indexOf("Posicao"),
    tags: [],
    tmpls: [{name: "Reconhecer", ord: 0, qfmt: front(v), afmt: BACK, bafmt: "", bqfmt: "", bfont: "", bsize: 0, did: null}],
    type: 0,
    usn: -1,
    vers: []
  };
}

/** One note per word: its card sentence (from frasesDosCartoes) on the front,
 * the translation into `codigo` behind; the word and its definitions when it
 * has no sentence. Returns the .apkg as a Blob. */
export async function apkgAnki(palavras, frases, lingua, codigo = "pt") {
  const doCartao = frasesDosCartoes(frases, lingua, codigo);
  const agora = Math.floor(Date.now() / 1000);
  let proximoId = Date.now();
  const deckNome = `${ROOT_DECK}::${lingua.nome}::Listas exportadas`;
  const deckId = idDe(deckNome);
  const mdl = modelo(lingua, deckId, agora);
  const deck = {...DEFAULT_DECK, id: deckId, name: deckNome, desc: "Palavras exportadas da página Palavras, com frase de exemplo e leitura em voz alta.", extendNew: 0, usn: -1};

  const db = new (await SQL).Database();
  try {
    db.exec(SCHEMA);
    db.run("INSERT INTO col VALUES (null, 1411124400, ?, ?, 11, 0, 0, 0, ?, ?, ?, ?, '{}')", [
      agora * 1000, agora * 1000, JSON.stringify(CONF), JSON.stringify({[mdl.id]: mdl}), JSON.stringify({1: DEFAULT_DECK, [deckId]: deck}), JSON.stringify(DCONF)
    ]);
    const nota = db.prepare("INSERT INTO notes VALUES (?, ?, ?, ?, -1, ?, ?, ?, 0, 0, '')");
    const cartao = db.prepare("INSERT INTO cards VALUES (?, ?, ?, 0, ?, -1, 0, 0, ?, 0, 0, 0, 0, 0, 0, 0, 0, '')");
    for (const p of [...palavras].sort((a, b) => a.rank - b.rank)) {
      const f = doCartao.get(p.lema);
      const t = f && traducao(f, codigo);
      const defs = (p.definicao || "").split(" · ").filter(Boolean);
      const campos = [
        f ? destacar(f.texto, f.forma) : "",
        f ? (t ? esc(t) : `<i style="opacity:.6">(sem tradução no Tatoeba)</i>`) : "",
        esc(p.palavra),
        esc(p.classe_pt),
        esc(p.ipa),
        defs.length > 1 ? `<ol>${defs.map((g) => `<li>${esc(g)}</li>`).join("")}</ol>` : esc(defs[0]),
        `nº ${p.rank} em frequência`
      ].map((c) => c.replace(/[\x1f]/g, " "));
      const tags = ` wwl::${lingua.codigo} classe::${p.classe_pt.replace(/ /g, "_")} `;
      // Own GUIDs (not the .txt export's, a Basic note): one note per word and
      // translation language, never colliding with the ready-made decks.
      const guid = codigo === "pt" ? `${p.guid}-apkg` : `${p.guid}-apkg-${codigo}`;
      const nid = proximoId++;
      nota.run([nid, guid, Number(mdl.id), agora, tags, campos.join("\x1f"), String(p.rank).padStart(5, "0")]);
      // due = rank: Anki introduces new cards in ascending "due" order.
      cartao.run([proximoId++, nid, deckId, agora, p.rank]);
    }
    nota.free();
    cartao.free();
    const zip = new JSZip();
    zip.file("collection.anki2", db.export());
    zip.file("media", "{}");
    return await zip.generateAsync({type: "blob", compression: "DEFLATE", mimeType: "application/octet-stream"});
  } finally {
    db.close();
  }
}

/** Download a Blob built in the browser. */
export function baixarBlob(nome, blob) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), {href: url, download: nome});
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return nome;
}
