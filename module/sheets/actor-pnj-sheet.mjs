import { BROKEN_TALES } from "../config.mjs";
import { BrokenTalesChat } from "../dice/chat.mjs";

const { api, sheets } = foundry.applications;
const { TextEditor } = foundry.applications.ux;

export class BrokenTalesPnjSheet extends api.HandlebarsApplicationMixin(sheets.ActorSheetV2) {
  static DEFAULT_OPTIONS = {
    classes: ["broken-tales", "sheet", "actor", "pnj"],
    position: {
      width: 720,
      height: 700,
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
      setNoPreset: this._onSetNoPreset,
      createItem: this._onCreateItem,
      openItem: this._onOpenItem,
      deleteItem: this._onDeleteItem,
      postItem: this._onPostItem,
      adjustContador: this._onAdjustContador,
    },
  };

  static PARTS = {
    main: {
      template: "systems/broken-tales/templates/actor/pnj-sheet.hbs",
      scrollable: [""],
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

    const heridasMax = Number(system.heridasMax ?? 3);
    const heridas = actor.heridas;
    const woundSlots = Array.from({ length: heridasMax }, (_, idx) => ({
      number: idx + 1,
      item: heridas[idx] ?? null,
    }));

    return {
      ...context,
      actor,
      system,
      editable: this.isEditable,
      categoriaChoices: Object.fromEntries(
        Object.entries(BROKEN_TALES.PNJ_CATEGORIES).map(([k, v]) => [k, game.i18n.localize(v)])
      ),
      oppositionPresets: BROKEN_TALES.OPPOSITION_LEVELS.map((p) => ({
        ...p,
        label: game.i18n.localize(p.label),
        active: Number(system.nivelOposicion) === p.value,
      })),
      descriptores: await Promise.all(actor.descriptores.map(mapItem)),
      dones: await Promise.all(actor.dones.map(mapItem)),
      equipo: await Promise.all(actor.equipo.map(mapItem)),
      contadores: await Promise.all(actor.contadores.map(mapItem)),
      woundSlots,
      heridasOverflow: heridas.slice(heridasMax),
      heridasCount: heridas.length,
      heridasMax,
      estaDerrotado: heridas.length >= heridasMax,
      enrichedBiografia: await enrich(system.biografia),
      enrichedNotas: await enrich(system.notas),
    };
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

  static async _onSetNoPreset(_event, target) {
    const val = Number(target.dataset.value ?? 5);
    await this.actor.update({ "system.nivelOposicion": val });
  }

  static async _onCreateItem(_event, target) {
    const type = target.dataset.type;
    const defaults = {
      descriptor: "Descriptor",
      don: "Don de PNJ",
      equipo: "Objeto",
      herida: "Herida",
      contador: "Contador",
    };
    const system = type === "don" ? { categoria: "pnj" } : {};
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

  static async _onAdjustContador(_event, target) {
    const itemId = target.closest("[data-item-id]")?.dataset.itemId;
    const delta = Number(target.dataset.delta ?? 0);
    await this.actor.items.get(itemId)?.adjustContador(delta);
  }
}
