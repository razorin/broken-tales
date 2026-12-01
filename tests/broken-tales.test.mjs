import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  computeGuaranteedSuccesses,
  computeDiceProbabilities,
  computeWagerTargets,
  evaluateMonadEchoTest,
} from "../module/dice/roller.mjs";
import {
  VILLAGE_AGES,
  VILLAGE_FEATURES,
  VILLAGE_POSSESSIONS_TABLE,
  VILLAGE_GENERIC_GIFTS,
  VILLAGE_ROLES,
  lookupAgeByDie,
  lookupRoleByDice,
  lookupTable2d6,
} from "../module/data/village-catalog.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const FOUNDRY_CLASSIC_LEVEL =
  "C:/Program Files/Foundry Virtual Tabletop/resources/app/node_modules/classic-level/index.js";

test("Manifest system.json y traducciones ES/EN son válidos y coherentes", async () => {
  const sys = JSON.parse(await fs.readFile(path.join(ROOT, "system.json"), "utf8"));
  const es = JSON.parse(await fs.readFile(path.join(ROOT, "lang", "es.json"), "utf8"));
  const en = JSON.parse(await fs.readFile(path.join(ROOT, "lang", "en.json"), "utf8"));

  assert.equal(sys.id, "broken-tales");
  assert.equal(sys.compatibility.verified, "14");
  assert.deepEqual(Object.keys(sys.documentTypes.Actor).sort(), ["aldeano", "cazador", "pnj"]);
  assert.deepEqual(
    Object.keys(sys.documentTypes.Item).sort(),
    ["contador", "descriptor", "don", "egoOscuro", "equipo", "herida"]
  );

  const packNames = sys.packs.map((p) => p.name).sort();
  assert.deepEqual(packNames, [
    "cazadores-pregenerados",
    "cazadores-the-broken-ones",
    "dones-aldeano",
    "pnjs-escenarios",
    "presencias-oscuras",
    "tesoros-de-la-orden",
  ]);

  for (const t of Object.keys(sys.documentTypes.Actor)) {
    assert.ok(es.TYPES.Actor[t], `Falta traducción ES para Actor.${t}`);
    assert.ok(en.TYPES.Actor[t], `Falta traducción EN para Actor.${t}`);
  }
  for (const t of Object.keys(sys.documentTypes.Item)) {
    assert.ok(es.TYPES.Item[t], `Falta traducción ES para Item.${t}`);
    assert.ok(en.TYPES.Item[t], `Falta traducción EN para Item.${t}`);
  }
});

test("Motor Monad Echo: éxitos garantizados, probabilidades y umbrales NO/NO+1/NO+2", () => {
  const g1 = computeGuaranteedSuccesses({ usaDescriptor: false });
  assert.equal(g1.exitosBasicos, 1);
  assert.equal(g1.garantizados, 1);

  const g2 = computeGuaranteedSuccesses({
    usaDescriptor: true,
    bonoEspecializacion: 1,
    exitosAdicionales: 1,
    penalizadores: 1,
    somaGastado: 2,
  });
  assert.equal(g2.exitosBasicos, 3);
  assert.equal(g2.garantizados, 6);

  const p0 = computeDiceProbabilities(0, true);
  assert.equal(p0.probExito, 100);
  assert.equal(p0.probFracaso, 0);

  const p1 = computeDiceProbabilities(1, true);
  assert.equal(p1.probExito, 83.3);
  assert.equal(p1.probFracaso, 16.7);

  const p2 = computeDiceProbabilities(2, true);
  assert.equal(p2.probExito, 69.4);
  assert.equal(p2.probFracaso, 30.6);

  const p3 = computeDiceProbabilities(3, true);
  assert.equal(p3.probExito, 57.9);
  assert.equal(p3.probFracaso, 42.1);

  const wager = computeWagerTargets({
    nivelOposicion: 5,
    usaDescriptor: true,
    somaGastado: 1,
  });
  assert.equal(wager.garantizados, 4);
  assert.equal(wager.targets[0].diceNeeded, 1);
  assert.equal(wager.targets[1].diceNeeded, 2);
  assert.equal(wager.targets[2].diceNeeded, 3);
});

test("Motor Monad Echo: evaluación de tiradas, fallo por 1 y éxito automático 0d", () => {
  const failByOne = evaluateMonadEchoTest({
    tipoPrueba: "posicion",
    nivelOposicion: 3,
    usaDescriptor: true,
    somaGastado: 2,
    diceResults: [6, 1, 5],
  });
  assert.equal(failByOne.outcomeKey, "fracaso");
  assert.equal(failByOne.hayUno, true);
  assert.equal(failByOne.totalExitos, 0);

  const autoCost = evaluateMonadEchoTest({
    tipoPrueba: "defensa",
    nivelOposicion: 5,
    usaDescriptor: true,
    somaGastado: 2,
    diceResults: [],
  });
  assert.equal(autoCost.outcomeKey, "triunfoCoste");
  assert.equal(autoCost.isAutomatic, true);
  assert.equal(autoCost.totalExitos, 5);

  const triumph = evaluateMonadEchoTest({
    tipoPrueba: "posicion",
    nivelOposicion: 5,
    usaDescriptor: true,
    diceResults: [2, 4, 6],
  });
  assert.equal(triumph.outcomeKey, "triunfo");
  assert.equal(triumph.totalExitos, 6);

  const boost = evaluateMonadEchoTest({
    tipoPrueba: "posicion",
    nivelOposicion: 5,
    usaDescriptor: true,
    somaGastado: 1,
    diceResults: [3, 5, 2],
  });
  assert.equal(boost.outcomeKey, "triunfoIncremento");
  assert.equal(boost.totalExitos, 7);

  const shortFail = evaluateMonadEchoTest({
    tipoPrueba: "posicion",
    nivelOposicion: 3,
    usaDescriptor: false,
    diceResults: [5],
  });
  assert.equal(shortFail.outcomeKey, "fracaso");
  assert.equal(shortFail.hayUno, false);
});

test("Catálogo de El Pueblo (Aldeano): tablas completas en español y lookups", () => {
  assert.equal(VILLAGE_AGES.length, 4);
  assert.equal(VILLAGE_ROLES.length, 21);
  assert.equal(VILLAGE_FEATURES.length, 36);
  assert.equal(VILLAGE_POSSESSIONS_TABLE.length, 36);
  assert.equal(VILLAGE_GENERIC_GIFTS.length, 10);

  assert.equal(lookupAgeByDie(1).key, "nino");
  assert.equal(lookupAgeByDie(3).key, "joven");
  assert.equal(lookupAgeByDie(5).key, "adulto");
  assert.equal(lookupAgeByDie(6).key, "anciano");

  // 2d6 desordenados siempre encuentran el código menor-mayor (p. ej. 6 y 5 -> 56 Alquimista)
  assert.equal(lookupRoleByDice(6, 5).code, "56");
  assert.equal(lookupRoleByDice(1, 1).code, "11");
  assert.equal(lookupRoleByDice(6, 6).code, "66");

  // Cada rol tiene 3 contactos, 3 vínculos, posesiones y don exclusivo
  for (const role of VILLAGE_ROLES) {
    assert.equal(role.contacts.length, 3, `Rol ${role.name} debe tener 3 contactos`);
    assert.equal(role.bonds.length, 3, `Rol ${role.name} debe tener 3 vínculos`);
    assert.ok(role.possessions.length >= 4, `Rol ${role.name} debe tener posesiones`);
    assert.ok(role.gift?.name && role.gift?.descripcion, `Rol ${role.name} debe tener don exclusivo`);
  }

  assert.equal(lookupTable2d6(VILLAGE_FEATURES, 1, 1), VILLAGE_FEATURES[0]);
  assert.equal(lookupTable2d6(VILLAGE_FEATURES, 6, 6), VILLAGE_FEATURES[35]);
  assert.equal(lookupTable2d6(VILLAGE_POSSESSIONS_TABLE, 6, 6), VILLAGE_POSSESSIONS_TABLE[35]);
});

test("Todas las plantillas Handlebars existen y tienen bloques equilibrados", async () => {
  const templates = [
    "templates/actor/cazador-header.hbs",
    "templates/actor/cazador-tabs.hbs",
    "templates/actor/cazador-hoja.hbs",
    "templates/actor/cazador-punto-libro.hbs",
    "templates/actor/cazador-biografia.hbs",
    "templates/actor/aldeano-header.hbs",
    "templates/actor/aldeano-hoja.hbs",
    "templates/actor/aldeano-biografia.hbs",
    "templates/actor/pnj-sheet.hbs",
    "templates/item/item-header.hbs",
    "templates/item/item-body.hbs",
    "templates/dialogs/test-roll.hbs",
    "templates/dialogs/interludio.hbs",
    "templates/dialogs/villager-wizard.hbs",
    "templates/chat/test-card.hbs",
    "templates/chat/item-card.hbs",
    "templates/chat/interludio-card.hbs",
  ];

  for (const rel of templates) {
    const html = await fs.readFile(path.join(ROOT, rel), "utf8");
    const openIf = (html.match(/\{\{#if\b/g) || []).length;
    const closeIf = (html.match(/\{\{\/if\}\}/g) || []).length;
    assert.equal(openIf, closeIf, `Bloques #if desbalanceados en ${rel}`);

    const openEach = (html.match(/\{\{#each\b/g) || []).length;
    const closeEach = (html.match(/\{\{\/each\}\}/g) || []).length;
    assert.equal(openEach, closeEach, `Bloques #each desbalanceados en ${rel}`);

    const openUnless = (html.match(/\{\{#unless\b/g) || []).length;
    const closeUnless = (html.match(/\{\{\/unless\}\}/g) || []).length;
    assert.equal(openUnless, closeUnless, `Bloques #unless desbalanceados en ${rel}`);
  }
});

async function assertImgExists(foundryPath, contextLabel) {
  assert.ok(foundryPath, `Falta ruta img en ${contextLabel}`);
  const rel = foundryPath.replace(/^systems\/broken-tales\//, "");
  await fs.access(path.join(ROOT, rel));
}

async function readPackOrNull(packName) {
  let ClassicLevel;
  try {
    await fs.access(FOUNDRY_CLASSIC_LEVEL);
    ({ ClassicLevel } = await import(pathToFileURL(FOUNDRY_CLASSIC_LEVEL).href));
  } catch {
    // En CI (Ubuntu Linux) sin instalación local de Foundry, validamos los JSON fuente + archivos de pack en disco.
    const packFiles = await fs.readdir(path.join(ROOT, "packs", packName));
    assert.ok(packFiles.includes("CURRENT"), `Falta CURRENT en packs/${packName}`);
    assert.ok(
      packFiles.some((f) => f.endsWith(".ldb") || f.endsWith(".log")),
      `Faltan archivos de datos LevelDB (.ldb/.log) en packs/${packName}`
    );
    return null;
  }

  const db = new ClassicLevel(path.join(ROOT, "packs", packName), {
    keyEncoding: "utf8",
    valueEncoding: "json",
  });
  let opened = false;
  try {
    await db.open();
    opened = true;
    const entries = [];
    for await (const [k, v] of db.iterator()) entries.push([k, v]);
    return entries;
  } catch (err) {
    if (err?.code === "LEVEL_LOCKED" || err?.cause?.code === "LEVEL_LOCKED") return null;
    throw err;
  } finally {
    if (opened) await db.close();
  }
}

test("Compendios nuevos LevelDB: Tesoros (17), Dones de Aldeano (31), Presencias Oscuras (23) y PNJs (56)", async () => {
  // 1. Tesoros de la Orden
  {
    const entries = await readPackOrNull("tesoros-de-la-orden");
    const items = entries
      ? entries.map(([k, v]) => {
          assert.ok(k.startsWith("!items!"), `Clave inesperada en tesoros: ${k}`);
          return v;
        })
      : JSON.parse(await fs.readFile(path.join(ROOT, "src", "packs", "tesoros-de-la-orden.json"), "utf8"));
    assert.equal(items.length, 17, "Deben existir exactamente 17 Tesoros de la Orden");
    for (const item of items) {
      assert.equal(item._id.length, 16);
      assert.equal(item.type, "equipo");
      assert.equal(item.system.categoria, "reliquia");
      await assertImgExists(item.img, `Tesoro ${item.name}`);
    }
  }

  // 2. Dones de Aldeano
  {
    const entries = await readPackOrNull("dones-aldeano");
    if (entries) {
      const items = entries.map(([k, v]) => {
        assert.ok(k.startsWith("!items!"), `Clave inesperada en dones-aldeano: ${k}`);
        return v;
      });
      assert.equal(items.length, 31, "Deben existir 31 Dones de Aldeano (10 genéricos + 21 de rol)");
      for (const item of items) {
        assert.equal(item._id.length, 16);
        assert.equal(item.type, "don");
        assert.equal(item.system.categoria, "don");
        await assertImgExists(item.img, `Don Aldeano ${item.name}`);
      }
    } else {
      assert.equal(VILLAGE_GENERIC_GIFTS.length + VILLAGE_ROLES.length, 31);
    }
  }

  // 3. Presencias Oscuras y 4. PNJs de Escenarios
  for (const [packName, srcFile, expectedCount] of [
    ["presencias-oscuras", "presencias-oscuras.json", 23],
    ["pnjs-escenarios", "pnjs-escenarios.json", 56],
  ]) {
    const entries = await readPackOrNull(packName);
    if (!entries) {
      const src = JSON.parse(await fs.readFile(path.join(ROOT, "src", "packs", srcFile), "utf8"));
      assert.equal(src.length, expectedCount);
      for (const npc of src) {
        assert.equal(npc._id.length, 16);
        await assertImgExists(npc.img, `${packName} -> ${npc.name}`);
      }
      continue;
    }

    const actors = new Map();
    const embedded = new Map();
    for (const [k, v] of entries) {
      if (k.startsWith("!actors!")) actors.set(v._id, v);
      else if (k.startsWith("!actors.items!")) embedded.set(k, v);
    }

    assert.equal(actors.size, expectedCount, `Pack ${packName} debe tener ${expectedCount} PNJs`);
    for (const [actorId, actor] of actors) {
      assert.equal(actorId.length, 16, `ID inválido en ${packName}: ${actorId}`);
      assert.equal(actor.type, "pnj");
      assert.ok(actor.system.nivelOposicion >= 1 && actor.system.nivelOposicion <= 12);
      assert.ok(actor.system.heridasMax >= 1 && actor.system.heridasMax <= 12);
      await assertImgExists(actor.img, `${packName} -> ${actor.name}`);

      for (const itemId of actor.items) {
        assert.equal(itemId.length, 16);
        const itemDoc = embedded.get(`!actors.items!${actorId}.${itemId}`);
        assert.ok(itemDoc, `Falta registro !actors.items!${actorId}.${itemId} en ${packName}`);
        await assertImgExists(itemDoc.img, `${actor.name} -> ${itemDoc.name}`);
      }
    }
  }
});

test("Compendio cazadores-the-broken-ones contiene los 13 Cazadores completos y sus retratos", async () => {
  const entries = await readPackOrNull("cazadores-the-broken-ones");
  if (!entries) {
    const src = JSON.parse(await fs.readFile(path.join(ROOT, "src", "packs", "cazadores-the-broken-ones.json"), "utf8"));
    assert.equal(src.length, 13, "Deben existir exactamente 13 Cazadores de The Broken Ones");
    for (const h of src) {
      assert.equal(h._id.length, 16);
      assert.equal(h.descriptores.length, 3);
      assert.equal(h.dones.length, 2);
      assert.ok(h.egoOscuro?.name);
      await assertImgExists(h.img, `Cazador BO ${h.name}`);
    }
    return;
  }

  const actors = new Map();
  const embedded = new Map();
  for (const [k, v] of entries) {
    if (k.startsWith("!actors!")) actors.set(v._id, v);
    else if (k.startsWith("!actors.items!")) embedded.set(k, v);
  }

  assert.equal(actors.size, 13, "Deben existir exactamente 13 Cazadores de The Broken Ones");
  for (const [actorId, actor] of actors) {
    assert.equal(actorId.length, 16, `ID de actor inválido: ${actorId}`);
    assert.equal(actor.type, "cazador");
    assert.ok(actor.system.soma.max >= 5 && actor.system.soma.max <= 7, `Soma inválido en ${actor.name}`);
    assert.ok(actor.system.resumen.length > 50, `Falta resumen en ${actor.name}`);
    await assertImgExists(actor.img, `Cazador BO ${actor.name}`);

    const typesCount = { descriptor: 0, don: 0, egoOscuro: 0, equipo: 0, contador: 0 };
    for (const itemId of actor.items) {
      assert.equal(itemId.length, 16, `ID de item inválido: ${itemId}`);
      const itemDoc = embedded.get(`!actors.items!${actorId}.${itemId}`);
      assert.ok(itemDoc, `Falta registro !actors.items!${actorId}.${itemId}`);
      typesCount[itemDoc.type] = (typesCount[itemDoc.type] || 0) + 1;
      await assertImgExists(itemDoc.img, `${actor.name} -> ${itemDoc.name}`);
    }
    assert.equal(typesCount.descriptor, 3, `${actor.name} debe tener 3 descriptores`);
    assert.equal(typesCount.don, 2, `${actor.name} debe tener 2 dones`);
    assert.equal(typesCount.egoOscuro, 1, `${actor.name} debe tener 1 Ego Oscuro`);
    assert.ok(typesCount.equipo >= 5, `${actor.name} debe tener su equipo`);
  }

  const blanca = [...actors.values()].find((a) => a.name.includes("Blancasangre"));
  const sherazade = [...actors.values()].find((a) => a.name.includes("Sherazade"));
  assert.ok(blanca && sherazade);
  const getCounters = (actor) =>
    actor.items
      .map((id) => embedded.get(`!actors.items!${actor._id}.${id}`))
      .filter((i) => i.type === "contador");
  assert.equal(getCounters(blanca)[0].system.valor, 3);
  assert.equal(getCounters(sherazade)[0].system.valor, 3);
});

test("Compendio cazadores-pregenerados (14 Cazadores completos y retratos)", async () => {
  const entries = await readPackOrNull("cazadores-pregenerados");
  if (!entries) {
    const src = JSON.parse(await fs.readFile(path.join(ROOT, "src", "packs", "cazadores-pregenerados.json"), "utf8"));
    assert.equal(src.length, 14);
    for (const h of src) {
      assert.equal(h._id.length, 16);
      assert.equal(h.descriptores.length, 3);
      assert.equal(h.dones.length, 2);
      assert.ok(h.egoOscuro?.name);
      await assertImgExists(h.img, `Cazador ${h.name}`);
    }
    return;
  }

  const actors = new Map();
  const embedded = new Map();
  for (const [k, v] of entries) {
    if (k.startsWith("!actors!")) actors.set(v._id, v);
    else if (k.startsWith("!actors.items!")) embedded.set(k, v);
  }

  assert.equal(actors.size, 14);
  for (const [actorId, actor] of actors) {
    assert.equal(actorId.length, 16);
    assert.equal(actor.type, "cazador");
    await assertImgExists(actor.img, `Cazador ${actor.name}`);
    const typesCount = { descriptor: 0, don: 0, egoOscuro: 0, equipo: 0, contador: 0 };
    for (const itemId of actor.items) {
      const itemDoc = embedded.get(`!actors.items!${actorId}.${itemId}`);
      assert.ok(itemDoc);
      typesCount[itemDoc.type] = (typesCount[itemDoc.type] || 0) + 1;
    }
    assert.equal(typesCount.descriptor, 3);
    assert.equal(typesCount.don, 2);
    assert.equal(typesCount.egoOscuro, 1);
  }
});
