import { BROKEN_TALES } from "./config.mjs";
import * as dataModels from "./data/_module.mjs";
import { BrokenTalesActor } from "./documents/actor.mjs";
import { BrokenTalesItem } from "./documents/item.mjs";
import { BrokenTalesCazadorSheet } from "./sheets/actor-cazador-sheet.mjs";
import { BrokenTalesAldeanoSheet } from "./sheets/actor-aldeano-sheet.mjs";
import { BrokenTalesPnjSheet } from "./sheets/actor-pnj-sheet.mjs";
import { BrokenTalesItemSheet } from "./sheets/item-sheet.mjs";
import { BrokenTalesDie } from "./dice/die.mjs";
import { BrokenTalesRoller } from "./dice/roller.mjs";
import { BrokenTalesDialogs } from "./dice/dialogs.mjs";
import { BrokenTalesChat } from "./dice/chat.mjs";
import { registerHandlebarsHelpers } from "./helpers/handlebars.mjs";

Hooks.once("init", async () => {
  console.log("Broken Tales | Inicializando sistema nativo para Foundry VTT v14");

  CONFIG.BROKEN_TALES = BROKEN_TALES;

  game.brokenTales = {
    BrokenTalesActor,
    BrokenTalesItem,
    BrokenTalesDie,
    BrokenTalesRoller,
    BrokenTalesDialogs,
    BrokenTalesChat,
  };

  // Dado personalizado de Broken Tales (db -> 6 caras, 1 = Lobo/Fracaso, 2-6 = Éxito en blanco)
  CONFIG.Dice.terms["b"] = BrokenTalesDie;

  // Document classes
  CONFIG.Actor.documentClass = BrokenTalesActor;
  CONFIG.Item.documentClass = BrokenTalesItem;

  // TypeDataModels (Foundry v14 native)
  CONFIG.Actor.dataModels = {
    cazador: dataModels.CazadorData,
    aldeano: dataModels.AldeanoData,
    pnj: dataModels.PnjData,
  };

  CONFIG.Item.dataModels = {
    descriptor: dataModels.DescriptorData,
    don: dataModels.DonData,
    egoOscuro: dataModels.EgoOscuroData,
    equipo: dataModels.EquipoData,
    herida: dataModels.HeridaData,
    contador: dataModels.ContadorData,
  };

  // Register ApplicationV2 sheets
  const { DocumentSheetConfig } = foundry.applications.apps;

  if (foundry.appv1?.sheets?.ActorSheet) {
    DocumentSheetConfig.unregisterSheet(Actor, "core", foundry.appv1.sheets.ActorSheet);
  }
  if (foundry.appv1?.sheets?.ItemSheet) {
    DocumentSheetConfig.unregisterSheet(Item, "core", foundry.appv1.sheets.ItemSheet);
  }

  DocumentSheetConfig.registerSheet(Actor, "broken-tales", BrokenTalesCazadorSheet, {
    types: ["cazador"],
    makeDefault: true,
    label: "BROKEN_TALES.Sheet.Cazador",
  });

  DocumentSheetConfig.registerSheet(Actor, "broken-tales", BrokenTalesAldeanoSheet, {
    types: ["aldeano"],
    makeDefault: true,
    label: "BROKEN_TALES.Sheet.Aldeano",
  });

  DocumentSheetConfig.registerSheet(Actor, "broken-tales", BrokenTalesPnjSheet, {
    types: ["pnj"],
    makeDefault: true,
    label: "BROKEN_TALES.Sheet.Pnj",
  });

  DocumentSheetConfig.registerSheet(Item, "broken-tales", BrokenTalesItemSheet, {
    types: ["descriptor", "don", "egoOscuro", "equipo", "herida", "contador"],
    makeDefault: true,
    label: "BROKEN_TALES.Sheet.Item",
  });

  registerHandlebarsHelpers();

  await foundry.applications.handlebars.loadTemplates([
    "systems/broken-tales/templates/actor/cazador-header.hbs",
    "systems/broken-tales/templates/actor/cazador-tabs.hbs",
    "systems/broken-tales/templates/actor/cazador-hoja.hbs",
    "systems/broken-tales/templates/actor/cazador-punto-libro.hbs",
    "systems/broken-tales/templates/actor/cazador-biografia.hbs",
    "systems/broken-tales/templates/actor/aldeano-header.hbs",
    "systems/broken-tales/templates/actor/aldeano-hoja.hbs",
    "systems/broken-tales/templates/actor/aldeano-biografia.hbs",
    "systems/broken-tales/templates/actor/pnj-sheet.hbs",
    "systems/broken-tales/templates/item/item-header.hbs",
    "systems/broken-tales/templates/item/item-body.hbs",
    "systems/broken-tales/templates/dialogs/test-roll.hbs",
    "systems/broken-tales/templates/dialogs/interludio.hbs",
    "systems/broken-tales/templates/dialogs/villager-wizard.hbs",
    "systems/broken-tales/templates/chat/test-card.hbs",
    "systems/broken-tales/templates/chat/item-card.hbs",
    "systems/broken-tales/templates/chat/interludio-card.hbs",
  ]);
});

/**
 * Integración nativa con Dice So Nice! (v14)
 * - Registra la textura roja de Broken Tales y el colorset carmesí/tinta como preferidos.
 * - Registra el dado personalizado "db" (y también "d6") con el Lobo en la cara 1 y caras limpias (blank_dice.png) en 2–6.
 * - Añade también variante alternativa "Broken Tales (Cuervo)" con CaraCuervo.png.
 */
Hooks.once("diceSoNiceReady", async (dice3d) => {
  try {
    const A = BROKEN_TALES.DICE_ASSETS;

    await dice3d.addTexture("broken-tales-red", {
      name: "Broken Tales — Textura Roja",
      composite: "multiply",
      source: A.redTexture,
      bump: "",
    });

    dice3d.addSystem({ id: "broken-tales", name: "Broken Tales (Lobo)" }, "preferred");
    dice3d.addSystem({ id: "broken-tales-crow", name: "Broken Tales (Cuervo)" }, "default");

    await dice3d.addColorset(
      {
        name: "broken-tales-crimson",
        description: "Broken Tales — Carmesí y Tinta",
        category: "Broken Tales",
        foreground: "#111111",
        background: "#e01c24",
        outline: "none",
        edge: "#7d0e14",
        texture: "broken-tales-red",
        material: "plastic",
      },
      "preferred"
    );

    const wolfLabels = [A.wolfIcon3d, A.blankDice, A.blankDice, A.blankDice, A.blankDice, A.blankDice];
    const wolfBumps = [A.wolfBump, "", "", "", "", ""];

    // Dado nativo de Broken Tales (db) -> siempre se muestra con el preset de Lobo y caras limpias
    dice3d.addDicePreset(
      {
        type: "db",
        labels: wolfLabels,
        bumpMaps: wolfBumps,
        system: "broken-tales",
        colorset: "broken-tales-crimson",
      },
      "d6"
    );

    // También disponible para d6 estándar
    dice3d.addDicePreset({
      type: "d6",
      labels: wolfLabels,
      bumpMaps: wolfBumps,
      system: "broken-tales",
      colorset: "broken-tales-crimson",
    });

    // Variante alternativa con Cuervo
    const crowLabels = [A.crowIcon, A.blankDice, A.blankDice, A.blankDice, A.blankDice, A.blankDice];
    const crowBumps = [A.crowBump, "", "", "", "", ""];

    dice3d.addDicePreset(
      {
        type: "db",
        labels: crowLabels,
        bumpMaps: crowBumps,
        system: "broken-tales-crow",
        colorset: "broken-tales-crimson",
      },
      "d6"
    );

    dice3d.addDicePreset({
      type: "d6",
      labels: crowLabels,
      bumpMaps: crowBumps,
      system: "broken-tales-crow",
      colorset: "broken-tales-crimson",
    });

    console.log("Broken Tales | Dados 3D registrados en Dice So Nice! (db y d6: Lobo y Cuervo)");
  } catch (err) {
    console.warn("Broken Tales | Error registrando dados en Dice So Nice!:", err);
  }
});
