import { BROKEN_TALES } from "../config.mjs";
import { VILLAGE_AGES } from "../data/village-catalog.mjs";
import { BrokenTalesDialogs } from "../dice/dialogs.mjs";
import { BrokenTalesChat } from "../dice/chat.mjs";

const { api, sheets } = foundry.applications;
const { TextEditor } = foundry.applications.ux;

export class BrokenTalesAldeanoSheet extends api.HandlebarsApplicationMixin(sheets.ActorSheetV2) {
  static DEFAULT_OPTIONS = {
    classes: ["broken-tales", "sheet", "actor", "aldeano"],
    position: {
      width: 860,
      height: 800,
    },
    window: {
      resizable: true,
    },
    form: {
      submitOnChange: true,
      closeOnSubmit: false,
    },
    actions: {
      onEditImage: this._onEditImage,
      openTestDialog: this._onOpenTestDialog,
      openInterludio: this._onOpenInterludio,
      openVillagerWizard: this._onOpenVillagerWizard,
      adjustSoma: this._onAdjustSoma,
      adjustPX: this._onAdjustPX,
      createItem: this._onCreateItem,
      openItem: this._onOpenItem,
      deleteItem: this._onDeleteItem,
      postItem: this._onPostItem,
      toggleDescriptorMarca: this._onToggleDescriptorMarca,
      toggleDescriptorSpecUsada: this._onToggleDescriptorSpecUsada,
      rollWithDescriptor: this._onRollWithDescriptor,
      useDonSoma: this._onUseDonSoma,
      adjustContador: this._onAdjustContador,
    },
  };

  static PARTS = {
    header: {
      template: "systems/broken-tales/templates/actor/aldeano-header.hbs",
    },
    tabs: {
      template: "systems/broken-tales/templates/actor/cazador-tabs.hbs",
    },
    hoja: {
      template: "systems/broken-tales/templates/actor/aldeano-hoja.hbs",
      scrollable: [""],
    },
    puntoLibro: {
      template: "systems/broken-tales/templates/actor/cazador-punto-libro.hbs",
      scrollable: [""],
    },
    biografia: {
      template: "systems/broken-tales/templates/actor/aldeano-biografia.hbs",
      scrollable: [""],
    },
  };

  static TABS = {
    primary: {
      initial: "hoja",
      tabs: [
        { id: "hoja", label: "BROKEN_TALES.Sheet.Tabs.HojaAldeano", icon: "fas fa-scroll" },
        { id: "puntoLibro", label: "BROKEN_TALES.Sheet.Tabs.PuntoLibro", icon: "fas fa-bookmark" },
        { id: "biografia", label: "BROKEN_TALES.Sheet.Tabs.Biografia", icon: "fas fa-feather-alt" },
      ],
    },
  };

  /** @override */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const actor = this.actor;
    const system = actor.system;

    const enrich = (html) =>
      TextEditor.implementation.enrichHTML(html ?? "", {
        relativeTo: actor,
        secrets: actor.isOwner,
      });

    const mapItem = async (item) => ({
      item,
      system: item.system,
      enrichedDescripcion: await enrich(item.system.descripcion),
    });

    const descriptoresPrincipales = await Promise.all(actor.descriptoresPrincipales.map(mapItem));
    const descriptoresAdicionales = await Promise.all(actor.descriptoresAdicionales.map(mapItem));
    const donesPrincipales = await Promise.all(actor.donesPrincipales.map(mapItem));
    const donesEscenario = await Promise.all(actor.donesEscenario.map(mapItem));
    const equipo = await Promise.all(actor.equipo.map(mapItem));
    const contadores = await Promise.all(actor.contadores.map(mapItem));

    const heridasMax = Number(system.heridasMax ?? 2);
    const heridas = actor.heridas;
    const woundSlots = Array.from({ length: heridasMax }, (_, idx) => ({
      number: idx + 1,
      item: heridas[idx] ?? null,
    }));
    const extraWounds = heridas.slice(heridasMax);

    const edadChoices = Object.fromEntries(VILLAGE_AGES.map((a) => [a.key, a.label]));
    const ignoraHorror = actor.dones.some((d) =>
      d.name.toLowerCase().includes("acostumbrado al horror")
    );

    return {
      ...context,
      actor,
      system,
      editable: this.isEditable,
      tabs: this._prepareTabs("primary"),
      edadChoices,
      ignoraHorror,
      descriptoresPrincipales,
      descriptoresAdicionales,
      donesPrincipales,
      donesEscenario,
      equipo,
      contadores,
      woundSlots,
      extraWounds,
      heridasCount: heridas.length,
      limiteHeridas: heridasMax,
      estaFueraDeJuego: actor.estaFueraDeJuego,
      marcadosCount: actor.descriptoresMarcados.length,
      enrichedResumen: await enrich(system.resumen),
      enrichedBiografia: await enrich(system.biografia),
      enrichedNotas: await enrich(system.notas),
    };
  }

  /** @override */
  async _preparePartContext(partId, context, options) {
    context = await super._preparePartContext(partId, context, options);
    if (["hoja", "puntoLibro", "biografia"].includes(partId)) {
      context.tab = context.tabs[partId];
    }
    return context;
  }

  /** @override */
  async _onDropItem(event, itemOrData) {
    if (!this.isEditable) return false;
    const item =
      itemOrData instanceof Item
        ? itemOrData
        : await Item.implementation.fromDropData(itemOrData);
    if (!item) return false;
    if (item.parent === this.actor) return super._onDropItem(event, itemOrData);
    return this.actor.createEmbeddedDocuments("Item", [item.toObject()]);
  }

  static async _onEditImage(_event, target) {
    const field = target.dataset.field || "img";
    const current = foundry.utils.getProperty(this.document, field);
    const FilePickerImpl = foundry.applications.apps.FilePicker.implementation;
    const fp = new FilePickerImpl({
      type: "image",
      current,
      callback: (path) => this.document.update({ [field]: path }),
    });
    return fp.browse();
  }

  static async _onOpenTestDialog() {
    return BrokenTalesDialogs.openTestDialog(this.actor);
  }

  static async _onOpenInterludio() {
    return BrokenTalesDialogs.openInterludioDialog(this.actor);
  }

  static async _onOpenVillagerWizard() {
    return BrokenTalesDialogs.openVillagerWizard(this.actor);
  }

  static async _onAdjustSoma(_event, target) {
    const delta = Number(target.dataset.delta ?? 0);
    await this.actor.adjustSoma(delta);
  }

  static async _onAdjustPX(_event, target) {
    const delta = Number(target.dataset.delta ?? 0);
    await this.actor.adjustPX(delta);
  }

  static async _onCreateItem(_event, target) {
    const type = target.dataset.type;
    const categoria = target.dataset.categoria;
    const defaults = {
      descriptor: categoria === "adicional" ? "Nuevo descriptor adicional" : "Nuevo descriptor",
      don: categoria === "escenario" ? "Nuevo don de escenario" : "Nuevo don de aldeano",
      equipo: "Nueva posesión",
      herida: "Nueva Herida",
      contador: "Nuevo contador",
    };
    const system = {};
    if (type === "descriptor" && categoria) system.categoria = categoria;
    if (type === "don" && categoria) system.categoria = categoria;
    if (type === "herida") {
      const created = await this.actor.addHerida({ name: defaults.herida, tipo: "normal" });
      created?.sheet?.render(true);
      return;
    }
    const [created] = await this.actor.createEmbeddedDocuments("Item", [
      {
        name: defaults[type] || "Elemento",
        type,
        img: BROKEN_TALES.DEFAULT_ICONS.Item[type],
        system,
      },
    ]);
    created?.sheet?.render(true);
  }

  static async _onOpenItem(_event, target) {
    const itemId = target.closest("[data-item-id]")?.dataset.itemId;
    this.actor.items.get(itemId)?.sheet?.render(true);
  }

  static async _onDeleteItem(_event, target) {
    const itemId = target.closest("[data-item-id]")?.dataset.itemId;
    await this.actor.items.get(itemId)?.delete();
  }

  static async _onPostItem(_event, target) {
    const itemId = target.closest("[data-item-id]")?.dataset.itemId;
    const item = this.actor.items.get(itemId);
    if (item) await BrokenTalesChat.postItemCard(item, this.actor);
  }

  static async _onToggleDescriptorMarca(_event, target) {
    const itemId = target.closest("[data-item-id]")?.dataset.itemId;
    await this.actor.items.get(itemId)?.toggleDescriptorMarca();
  }

  static async _onToggleDescriptorSpecUsada(_event, target) {
    const itemId = target.closest("[data-item-id]")?.dataset.itemId;
    const item = this.actor.items.get(itemId);
    if (item?.type === "descriptor") {
      await item.update({ "system.especializacionUsada": !item.system.especializacionUsada });
    }
  }

  static async _onRollWithDescriptor(_event, target) {
    const itemId = target.closest("[data-item-id]")?.dataset.itemId;
    return BrokenTalesDialogs.openTestDialog(this.actor, { preselectDescriptorId: itemId });
  }

  static async _onUseDonSoma(_event, target) {
    const itemId = target.closest("[data-item-id]")?.dataset.itemId;
    const item = this.actor.items.get(itemId);
    if (!item) return;
    const cost = Number(item.system.costeSoma ?? 0);
    if (cost > 0) {
      const ok = await this.actor.spendSoma(cost);
      if (!ok) return;
    }
    await BrokenTalesChat.postItemCard(item, this.actor);
  }

  static async _onAdjustContador(_event, target) {
    const itemId = target.closest("[data-item-id]")?.dataset.itemId;
    const delta = Number(target.dataset.delta ?? 0);
    await this.actor.items.get(itemId)?.adjustContador(delta);
  }
}
