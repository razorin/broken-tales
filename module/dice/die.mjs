/**
 * Dado personalizado de Broken Tales (denominación "b" -> 1db, 2db, 3db...).
 * Dado de 6 caras donde el 1 es el Lobo (Fracaso total) y 2–6 son caras limpias (+1 Éxito).
 */
export class BrokenTalesDie extends foundry.dice.terms.Die {
  constructor(termData) {
    termData.faces = 6;
    super(termData);
  }

  /** @override */
  static DENOMINATION = "b";

  /** @override */
  getResultLabel(result) {
    return Number(result.result) === 1 ? "Lobo (Fracaso)" : "Éxito";
  }
}
