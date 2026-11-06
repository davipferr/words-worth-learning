import * as Inputs from "npm:@observablehq/inputs";

export const SIMPLIFICADO = "Simplificado";
export const TRADICIONAL = "Tradicional";

/** The choice of Chinese script. Simplified unless the reader chose otherwise on another page of this visit. */
export function seletorEscrita() {
  let lembrada;
  try {
    lembrada = sessionStorage.getItem("escrita");
  } catch {}
  const input = Inputs.radio([SIMPLIFICADO, TRADICIONAL], {label: "Escrita do chinês", value: lembrada === TRADICIONAL ? TRADICIONAL : SIMPLIFICADO});
  input.addEventListener("input", () => {
    try {
      sessionStorage.setItem("escrita", input.value);
    } catch {}
  });
  return input;
}

/**
 * Rows with their Chinese in the chosen script: each field in `campos` takes
 * the value of its `<campo>_trad` twin, which only Chinese text has. Keys
 * (`lema`) stay as they are, so lookups work in either script.
 */
export function naEscrita(rows, escrita, ...campos) {
  if (escrita !== TRADICIONAL) return rows;
  return rows.map((d) => {
    const trocas = campos.filter((c) => d[`${c}_trad`] != null);
    return trocas.length ? {...d, ...Object.fromEntries(trocas.map((c) => [c, d[`${c}_trad`]]))} : d;
  });
}
