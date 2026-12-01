/**
 * Motor matemático y de evaluación de pruebas para el sistema Monad Echo (Broken Tales).
 * Diseñado como lógica pura + ejecución opcional con Roll de Foundry para facilitar tests unitarios.
 */

export function computeGuaranteedSuccesses({
  usaDescriptor = false,
  bonoEspecializacion = 0,
  exitosAdicionales = 0,
  penalizadores = 0,
  somaGastado = 0,
} = {}) {
  const exitosBasicos = usaDescriptor ? 3 : 1;
  const raw =
    exitosBasicos +
    Number(bonoEspecializacion || 0) +
    Number(exitosAdicionales || 0) -
    Number(penalizadores || 0) +
    Number(somaGastado || 0);
  return {
    exitosBasicos,
    raw,
    garantizados: Math.max(0, raw),
  };
}

export function computeDiceProbabilities(numDice, canSucceed = true) {
  const n = Math.max(0, Math.floor(Number(numDice || 0)));
  if (!canSucceed) {
    return {
      dice: n,
      probExito: 0,
      probFracaso: 100,
    };
  }
  if (n === 0) {
    return {
      dice: 0,
      probExito: 100,
      probFracaso: 0,
    };
  }
  const pSuccess = Math.pow(5 / 6, n);
  const probExito = Math.round(pSuccess * 1000) / 10;
  const probFracaso = Math.round((1 - pSuccess) * 1000) / 10;
  return {
    dice: n,
    probExito,
    probFracaso,
  };
}

/**
 * Calcula los 3 objetivos posibles de Monad Echo (NO, NO+1, NO+2):
 * cuántos dados hacen falta exactamente y cuál es el % de éxito vs % de fracaso.
 */
export function computeWagerTargets({
  nivelOposicion = 5,
  usaDescriptor = false,
  bonoEspecializacion = 0,
  exitosAdicionales = 0,
  penalizadores = 0,
  somaGastado = 0,
} = {}) {
  const no = Math.max(1, Number(nivelOposicion || 5));
  const { exitosBasicos, raw, garantizados } = computeGuaranteedSuccesses({
    usaDescriptor,
    bonoEspecializacion,
    exitosAdicionales,
    penalizadores,
    somaGastado,
  });

  const defs = [
    { key: "triunfoCoste", labelKey: "BROKEN_TALES.Outcomes.TriunfoCoste", target: no },
    { key: "triunfo", labelKey: "BROKEN_TALES.Outcomes.Triunfo", target: no + 1 },
    { key: "triunfoIncremento", labelKey: "BROKEN_TALES.Outcomes.TriunfoIncremento", target: no + 2 },
  ];

  const targets = defs.map((def) => {
    const diceNeeded = Math.max(0, def.target - raw);
    const probs = computeDiceProbabilities(diceNeeded, true);
    const alreadyExceeded = raw > def.target;
    return {
      ...def,
      diceNeeded,
      automatic: diceNeeded === 0,
      alreadyExceeded,
      ...probs,
    };
  });

  return {
    nivelOposicion: no,
    exitosBasicos,
    rawGarantizados: raw,
    garantizados,
    targets,
  };
}

/**
 * Evalúa el resultado final de una prueba de Monad Echo dada la lista de caras de d6.
 */
export function evaluateMonadEchoTest({
  tipoPrueba = "posicion",
  nivelOposicion = 5,
  usaDescriptor = false,
  bonoEspecializacion = 0,
  exitosAdicionales = 0,
  penalizadores = 0,
  somaGastado = 0,
  diceResults = [],
} = {}) {
  const no = Math.max(1, Number(nivelOposicion || 5));
  const { exitosBasicos, raw, garantizados } = computeGuaranteedSuccesses({
    usaDescriptor,
    bonoEspecializacion,
    exitosAdicionales,
    penalizadores,
    somaGastado,
  });

  const cleanDice = diceResults.map((v) => Number(v));
  const diceCount = cleanDice.length;
  const onesCount = cleanDice.filter((v) => v === 1).length;
  const hayUno = onesCount > 0;
  const totalExitos = hayUno ? 0 : Math.max(0, raw + diceCount);

  let outcomeKey = "fracaso";
  if (!hayUno) {
    if (totalExitos >= no + 2) outcomeKey = "triunfoIncremento";
    else if (totalExitos === no + 1) outcomeKey = "triunfo";
    else if (totalExitos === no) outcomeKey = "triunfoCoste";
    else outcomeKey = "fracaso";
  }

  return {
    tipoPrueba: tipoPrueba === "defensa" ? "defensa" : "posicion",
    nivelOposicion: no,
    usaDescriptor: Boolean(usaDescriptor),
    exitosBasicos,
    bonoEspecializacion: Number(bonoEspecializacion || 0),
    exitosAdicionales: Number(exitosAdicionales || 0),
    penalizadores: Number(penalizadores || 0),
    somaGastado: Number(somaGastado || 0),
    garantizados,
    diceCount,
    dice: cleanDice.map((value) => ({
      value,
      isFailure: value === 1,
      isSuccess: value !== 1,
    })),
    onesCount,
    hayUno,
    totalExitos,
    outcomeKey,
    isFailure: outcomeKey === "fracaso",
    isAutomatic: diceCount === 0 && !hayUno && outcomeKey !== "fracaso",
  };
}

export class BrokenTalesRoller {
  static async executeTest(actor, options = {}) {
    const diceCount = Math.max(0, Math.floor(Number(options.diceCount ?? 0)));
    const somaGastado = Math.max(0, Math.floor(Number(options.somaGastado ?? 0)));

    if (actor && somaGastado > 0) {
      const ok = await actor.spendSoma(somaGastado);
      if (!ok) return null;
    }

    // Si se usó especialización en un descriptor, marcarla usada si procede
    if (actor && options.especializacionItemId && options.bonoEspecializacion > 0) {
      const descItem = actor.items.get(options.especializacionItemId);
      if (descItem && descItem.type === "descriptor" && descItem.system.especializacion) {
        await descItem.update({ "system.especializacionUsada": true });
      }
    }

    // Si se gastó un contador opcional, descontar 1
    let contadorNombre = "";
    if (actor && options.contadorId) {
      const counter = actor.items.get(options.contadorId);
      if (counter && counter.type === "contador" && counter.system.valor > 0) {
        await counter.adjustContador(-1);
        contadorNombre = counter.name;
      }
    }

    let roll = null;
    let diceResults = [];
    if (diceCount > 0) {
      roll = new Roll(`${diceCount}db`);
      await roll.evaluate();
      diceResults = roll.dice.flatMap((d) => d.results.map((r) => Number(r.result)));
    }

    const evaluation = evaluateMonadEchoTest({
      tipoPrueba: options.tipoPrueba,
      nivelOposicion: options.nivelOposicion,
      usaDescriptor: options.usaDescriptor,
      bonoEspecializacion: options.bonoEspecializacion,
      exitosAdicionales: options.exitosAdicionales,
      penalizadores: options.penalizadores,
      somaGastado,
      diceResults,
    });

    return {
      roll,
      evaluation,
      meta: {
        descriptors: options.descriptors ?? [],
        descriptorNames: options.descriptorNames ?? [],
        especializacionName: options.especializacionName ?? "",
        egoActivoName: options.egoActivoName ?? "",
        egoActivoSnippet: options.egoActivoSnippet ?? "",
        intendedOutcomeLabel: options.intendedOutcomeLabel ?? "",
        intendedExitos: options.intendedExitos ?? 0,
        contadorNombre,
        nota: options.nota ?? "",
      },
    };
  }
}
