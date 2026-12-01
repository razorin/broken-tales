import fs from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { VILLAGE_GENERIC_GIFTS, VILLAGE_ROLES } from "../module/data/village-catalog.mjs";

const FOUNDRY_CLASSIC_LEVEL =
  "C:/Program Files/Foundry Virtual Tabletop/resources/app/node_modules/classic-level/index.js";

const { ClassicLevel } = await import(pathToFileURL(FOUNDRY_CLASSIC_LEVEL).href);

const ROOT = path.resolve(import.meta.dirname, "..");

const ICONS = {
  descriptor: "systems/broken-tales/assets/icons/descriptor.svg",
  don: "systems/broken-tales/assets/icons/don.svg",
  egoOscuro: "systems/broken-tales/assets/icons/ego-oscuro.svg",
  equipo: "systems/broken-tales/assets/icons/equipo.svg",
  contador: "systems/broken-tales/assets/icons/contador.svg",
  pnj: "systems/broken-tales/assets/icons/pnj.svg",
};

function makeId(prefix, actorIdx, itemIdx) {
  const raw = `${prefix}${String(actorIdx).padStart(2, "0")}${String(itemIdx).padStart(3, "0")}`;
  return raw.padEnd(16, "0").slice(0, 16);
}

function makeStats() {
  const now = Date.now();
  return {
    systemId: "broken-tales",
    systemVersion: "1.1.0",
    coreVersion: "14.350",
    createdTime: now,
    modifiedTime: now,
    lastModifiedBy: "btPackBuilder002",
  };
}

function buildItemDoc(id, name, type, system, sort, img = ICONS[type]) {
  return {
    _id: id,
    name,
    type,
    img,
    system,
    effects: [],
    folder: null,
    sort,
    ownership: { default: 0 },
    flags: {},
    _stats: makeStats(),
  };
}

async function openFreshPack(packName) {
  const outDir = path.join(ROOT, "packs", packName);
  await fs.mkdir(outDir, { recursive: true });
  const db = new ClassicLevel(outDir, {
    keyEncoding: "utf8",
    valueEncoding: "json",
  });
  try {
    await db.open();
  } catch (err) {
    if (
      err?.code === "EBUSY" ||
      err?.code === "EPERM" ||
      err?.code === "LEVEL_LOCKED" ||
      err?.cause?.code === "LEVEL_LOCKED"
    ) {
      console.warn(`[AVISO] El compendio "${packName}" está bloqueado por Foundry en ejecución; se omite su recompilación.`);
      return null;
    }
    throw err;
  }
  await db.clear();
  return db;
}

async function buildHuntersPack(packName, srcFilename, prefix = "bt") {
  const db = await openFreshPack(packName);
  if (!db) return;

  try {
    const raw = await fs.readFile(path.join(ROOT, "src", "packs", srcFilename), "utf8");
    const hunters = JSON.parse(raw);
    const batch = db.batch();
    let totalItems = 0;

    hunters.forEach((h, aIdx) => {
      const actorId = h._id;
      const embeddedItems = [];
      let itemCounter = 1;

      for (const d of h.descriptores) {
        const id = makeId(`${prefix}Desc`, aIdx + 1, itemCounter++);
        embeddedItems.push(
          buildItemDoc(
            id,
            d.name,
            "descriptor",
            {
              categoria: "principal",
              marcado: false,
              especializacion: false,
              especializacionUsada: false,
              descripcion: d.descripcion,
            },
            embeddedItems.length * 100000
          )
        );
      }

      for (const g of h.dones) {
        const id = makeId(`${prefix}DonI`, aIdx + 1, itemCounter++);
        embeddedItems.push(
          buildItemDoc(
            id,
            g.name,
            "don",
            {
              categoria: "don",
              costeSoma: g.costeSoma ?? 0,
              costeSomaNota: g.costeSomaNota ?? "",
              incrementoEspecial: g.incrementoEspecial ?? "",
              descripcion: g.descripcion,
            },
            embeddedItems.length * 100000
          )
        );
      }

      if (h.egoOscuro) {
        const id = makeId(`${prefix}EgoI`, aIdx + 1, itemCounter++);
        embeddedItems.push(
          buildItemDoc(
            id,
            h.egoOscuro.name,
            "egoOscuro",
            {
              activador: h.egoOscuro.activador ?? "",
              activo: false,
              costeSoma: h.egoOscuro.costeSoma ?? 0,
              descripcion: h.egoOscuro.descripcion,
            },
            embeddedItems.length * 100000
          )
        );
      }

      for (const c of h.contadores ?? []) {
        const id = makeId(`${prefix}CntI`, aIdx + 1, itemCounter++);
        embeddedItems.push(
          buildItemDoc(
            id,
            c.name,
            "contador",
            {
              valor: c.valor ?? 0,
              max: c.max ?? 0,
              inicial: c.inicial ?? c.valor ?? 0,
              descripcion: c.descripcion ?? "",
            },
            embeddedItems.length * 100000
          )
        );
      }

      for (const eq of h.equipo ?? []) {
        const id = makeId(`${prefix}EqpI`, aIdx + 1, itemCounter++);
        const name = typeof eq === "string" ? eq : eq.name;
        embeddedItems.push(
          buildItemDoc(
            id,
            name,
            "equipo",
            {
              categoria: "equipo",
              cantidad: 1,
              descripcion: "",
            },
            embeddedItems.length * 100000
          )
        );
      }

      const actorDoc = {
        _id: actorId,
        name: h.name,
        type: "cazador",
        img: h.img,
        system: {
          jugador: "",
          soma: { value: h.soma, max: h.soma },
          px: 0,
          heridaAdicionalDisponible: false,
          resumen: h.resumen,
          biografia: "",
          notas: "",
        },
        prototypeToken: {
          name: h.name,
          actorLink: true,
          disposition: 1,
          texture: { src: h.img },
          sight: { enabled: true },
          bar1: { attribute: "soma" },
        },
        items: embeddedItems.map((i) => i._id),
        effects: [],
        folder: null,
        sort: (aIdx + 1) * 100000,
        ownership: { default: 0 },
        flags: {},
        _stats: makeStats(),
      };

      batch.put(`!actors!${actorId}`, actorDoc);
      for (const item of embeddedItems) {
        batch.put(`!actors.items!${actorId}.${item._id}`, item);
        totalItems++;
      }
    });

    await batch.write();
    console.log(`Compilado "${packName}": ${hunters.length} Cazadores y ${totalItems} ítems embebidos.`);
  } finally {
    await db.close();
  }
}

async function buildTreasuresPack() {
  const db = await openFreshPack("tesoros-de-la-orden");
  if (!db) return;

  try {
    const raw = await fs.readFile(path.join(ROOT, "src", "packs", "tesoros-de-la-orden.json"), "utf8");
    const treasures = JSON.parse(raw);
    const batch = db.batch();

    treasures.forEach((t, idx) => {
      const doc = buildItemDoc(
        t._id,
        t.name,
        t.type ?? "equipo",
        {
          categoria: t.system?.categoria ?? "reliquia",
          cantidad: t.system?.cantidad ?? 1,
          descripcion: t.system?.descripcion ?? "",
        },
        (idx + 1) * 100000,
        t.img ?? ICONS.equipo
      );
      batch.put(`!items!${doc._id}`, doc);
    });

    await batch.write();
    console.log(`Compilado "tesoros-de-la-orden": ${treasures.length} Tesoros de la Orden.`);
  } finally {
    await db.close();
  }
}

async function buildVillagerGiftsPack() {
  const db = await openFreshPack("dones-aldeano");
  if (!db) return;

  try {
    const batch = db.batch();
    let count = 0;

    VILLAGE_GENERIC_GIFTS.forEach((g, idx) => {
      const id = makeId("btVGen", 1, idx + 1);
      const doc = buildItemDoc(
        id,
        `${g.name} (Genérico)`,
        "don",
        {
          categoria: "don",
          costeSoma: g.costeSoma ?? 0,
          costeSomaNota: g.costeSomaNota ?? "",
          incrementoEspecial: "",
          descripcion: `<p><em>Don genérico de Aldeano (El Pueblo).</em></p>${g.descripcion}`,
        },
        (count + 1) * 100000,
        ICONS.don
      );
      batch.put(`!items!${doc._id}`, doc);
      count++;
    });

    VILLAGE_ROLES.forEach((role, idx) => {
      const g = role.gift;
      const id = makeId("btVRol", 2, idx + 1);
      const doc = buildItemDoc(
        id,
        `${g.name} (${role.name})`,
        "don",
        {
          categoria: "don",
          costeSoma: g.costeSoma ?? 0,
          costeSomaNota: g.costeSomaNota ?? "",
          incrementoEspecial: "",
          descripcion: `<p><em>Don exclusivo del rol <strong>${role.name}</strong> (${role.code} — El Pueblo).</em></p>${g.descripcion}`,
        },
        (count + 1) * 100000,
        ICONS.don
      );
      batch.put(`!items!${doc._id}`, doc);
      count++;
    });

    await batch.write();
    console.log(
      `Compilado "dones-aldeano": ${count} Dones de Aldeano (${VILLAGE_GENERIC_GIFTS.length} genéricos + ${VILLAGE_ROLES.length} de rol).`
    );
  } finally {
    await db.close();
  }
}

async function buildNpcActorPack(packName, srcFilename, idPrefix) {
  const db = await openFreshPack(packName);
  if (!db) return;

  try {
    const raw = await fs.readFile(path.join(ROOT, "src", "packs", srcFilename), "utf8");
    const npcs = JSON.parse(raw);
    const batch = db.batch();
    let totalItems = 0;

    npcs.forEach((npc, aIdx) => {
      const actorId = npc._id;
      const embeddedItems = [];
      let itemCounter = 1;

      for (const d of npc.descriptores ?? []) {
        const id = makeId(`${idPrefix}D`, aIdx + 1, itemCounter++);
        embeddedItems.push(
          buildItemDoc(
            id,
            d.name,
            "descriptor",
            {
              categoria: "principal",
              marcado: false,
              especializacion: false,
              especializacionUsada: false,
              descripcion: d.descripcion,
            },
            embeddedItems.length * 100000
          )
        );
      }

      for (const g of npc.dones ?? []) {
        const id = makeId(`${idPrefix}G`, aIdx + 1, itemCounter++);
        embeddedItems.push(
          buildItemDoc(
            id,
            g.name,
            "don",
            {
              categoria: "pnj",
              costeSoma: g.costeSoma ?? 0,
              costeSomaNota: g.costeSomaNota ?? "",
              incrementoEspecial: g.incrementoEspecial ?? "",
              descripcion: g.descripcion,
            },
            embeddedItems.length * 100000
          )
        );
      }

      for (const c of npc.contadores ?? []) {
        const id = makeId(`${idPrefix}C`, aIdx + 1, itemCounter++);
        embeddedItems.push(
          buildItemDoc(
            id,
            c.name,
            "contador",
            {
              valor: c.valor ?? 0,
              max: c.max ?? 0,
              inicial: c.inicial ?? c.valor ?? 0,
              descripcion: c.descripcion ?? "",
            },
            embeddedItems.length * 100000
          )
        );
      }

      const img = npc.img || ICONS.pnj;
      const disposition = npc.cuentoOrigen?.includes("(Aliad") ? 1 : npc.cuentoOrigen?.includes("(Oponente") ? -1 : 0;

      const actorDoc = {
        _id: actorId,
        name: npc.name,
        type: "pnj",
        img,
        system: {
          categoria: npc.categoria ?? "principal",
          nivelOposicion: npc.nivelOposicion ?? 5,
          heridasMax: npc.heridasMax ?? 3,
          objetivo: npc.objetivo ?? "",
          cuentoOrigen: npc.cuentoOrigen ?? "",
          palabrasClave: npc.palabrasClave ?? "",
          efectoEntorno: npc.efectoEntorno ?? "",
          biografia: npc.biografia ?? "",
          notas: npc.notas ?? "",
        },
        prototypeToken: {
          name: npc.name,
          actorLink: false,
          disposition,
          texture: { src: img },
          sight: { enabled: false },
        },
        items: embeddedItems.map((i) => i._id),
        effects: [],
        folder: null,
        sort: (aIdx + 1) * 100000,
        ownership: { default: 0 },
        flags: {},
        _stats: makeStats(),
      };

      batch.put(`!actors!${actorId}`, actorDoc);
      for (const item of embeddedItems) {
        batch.put(`!actors.items!${actorId}.${item._id}`, item);
        totalItems++;
      }
    });

    await batch.write();
    console.log(`Compilado "${packName}": ${npcs.length} PNJs y ${totalItems} ítems embebidos.`);
  } finally {
    await db.close();
  }
}

await buildHuntersPack("cazadores-pregenerados", "cazadores-pregenerados.json", "bt");
await buildHuntersPack("cazadores-the-broken-ones", "cazadores-the-broken-ones.json", "bo");
await buildTreasuresPack();
await buildVillagerGiftsPack();
await buildNpcActorPack("presencias-oscuras", "presencias-oscuras.json", "btPr");
await buildNpcActorPack("pnjs-escenarios", "pnjs-escenarios.json", "btPn");
