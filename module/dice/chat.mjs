import { BROKEN_TALES } from "../config.mjs";

const { renderTemplate } = foundry.applications.handlebars;

const OUTCOME_LABEL_KEYS = {
  fracaso: "BROKEN_TALES.Outcomes.Fracaso",
  triunfoCoste: "BROKEN_TALES.Outcomes.TriunfoCoste",
  triunfo: "BROKEN_TALES.Outcomes.Triunfo",
  triunfoIncremento: "BROKEN_TALES.Outcomes.TriunfoIncremento",
};

const OUTCOME_RULE_KEYS = {
  posicion: {
    fracaso: "BROKEN_TALES.Outcomes.Posicion.Fracaso",
    triunfoCoste: "BROKEN_TALES.Outcomes.Posicion.TriunfoCoste",
    triunfo: "BROKEN_TALES.Outcomes.Posicion.Triunfo",
    triunfoIncremento: "BROKEN_TALES.Outcomes.Posicion.TriunfoIncremento",
  },
  defensa: {
    fracaso: "BROKEN_TALES.Outcomes.Defensa.Fracaso",
    triunfoCoste: "BROKEN_TALES.Outcomes.Defensa.TriunfoCoste",
    triunfo: "BROKEN_TALES.Outcomes.Defensa.Triunfo",
    triunfoIncremento: "BROKEN_TALES.Outcomes.Defensa.TriunfoIncremento",
  },
};

export class BrokenTalesChat {
  static async postTestResult(actor, { roll, evaluation, meta = {} }) {
    const tipoKey = evaluation.tipoPrueba === "defensa" ? "defensa" : "posicion";
    const testTypeLabel = game.i18n.localize(BROKEN_TALES.TEST_TYPES[tipoKey].label);
    const outcomeLabel = game.i18n.localize(OUTCOME_LABEL_KEYS[evaluation.outcomeKey]);
    const outcomeRule = game.i18n.localize(OUTCOME_RULE_KEYS[tipoKey][evaluation.outcomeKey]);

    const descriptors =
      meta.descriptors?.length
        ? meta.descriptors
        : (meta.descriptorNames ?? []).map((name) => ({ name, snippet: "" }));

    const hasAuditDetails = Boolean(
      descriptors.length ||
        meta.egoActivoName ||
        meta.contadorNombre ||
        meta.nota ||
        evaluation.bonoEspecializacion > 0 ||
        evaluation.exitosAdicionales > 0 ||
        evaluation.penalizadores > 0 ||
        evaluation.somaGastado > 0
    );

    const content = await renderTemplate("systems/broken-tales/templates/chat/test-card.hbs", {
      actorName: actor?.name ?? game.user.name,
      actorImg: actor?.img ?? BROKEN_TALES.DEFAULT_ICONS.Actor.cazador,
      testTypeLabel,
      isDefensa: tipoKey === "defensa",
      evaluation,
      outcomeLabel,
      outcomeRule,
      wolfIcon: BROKEN_TALES.DICE_ASSETS.wolfIcon,
      descriptors,
      especializacionName: meta.especializacionName ?? "",
      egoActivoName: meta.egoActivoName ?? "",
      egoActivoSnippet: meta.egoActivoSnippet ?? "",
      intendedOutcomeLabel: meta.intendedOutcomeLabel ?? "",
      intendedExitos: meta.intendedExitos ?? 0,
      contadorNombre: meta.contadorNombre ?? "",
      nota: meta.nota ?? "",
      hasAuditDetails,
    });

    const messageData = {
      speaker: actor ? ChatMessage.getSpeaker({ actor }) : ChatMessage.getSpeaker(),
      content,
      rolls: roll ? [roll] : [],
      sound: roll ? CONFIG.sounds.dice : undefined,
    };

    return ChatMessage.create(messageData);
  }

  static async postItemCard(item, actor = null) {
    const owner = actor ?? item.parent;
    const typeLabel = game.i18n.localize(`TYPES.Item.${item.type}`);
    const content = await renderTemplate("systems/broken-tales/templates/chat/item-card.hbs", {
      actorName: owner?.name ?? "",
      actorImg: owner?.img ?? "",
      item,
      system: item.system,
      typeLabel,
      isDescriptor: item.type === "descriptor",
      isDon: item.type === "don",
      isEgoOscuro: item.type === "egoOscuro",
      isEquipo: item.type === "equipo",
      isHerida: item.type === "herida",
      isContador: item.type === "contador",
    });

    return ChatMessage.create({
      speaker: owner ? ChatMessage.getSpeaker({ actor: owner }) : ChatMessage.getSpeaker(),
      content,
    });
  }

  static async postInterludioCard(actor, summary) {
    const content = await renderTemplate("systems/broken-tales/templates/chat/interludio-card.hbs", {
      actorName: actor.name,
      actorImg: actor.img,
      summary,
    });

    return ChatMessage.create({
      speaker: ChatMessage.getSpeaker({ actor }),
      content,
    });
  }
}
