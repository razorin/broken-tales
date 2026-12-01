import { BROKEN_TALES } from "../config.mjs";
import { BrokenTalesDialogs } from "../dice/dialogs.mjs";
import { BrokenTalesChat } from "../dice/chat.mjs";

const { api, sheets } = foundry.applications;
const { TextEditor } = foundry.applications.ux;

export class BrokenTalesCazadorSheet extends api.HandlebarsApplicationMixin(sheets.ActorSheetV2) {
  static DEFAULT_OPTIONS = {
    classes: ["broken-tales", "sheet", "actor", "cazador"],
    position: {
      width: 880,
      height: 820,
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
      toggleEgoOscuro: this._onToggleEgoOscuro,
      selfInflictEgo: this._onSelfInflictEgo,
      adjustContador: this._onAdjustContador,
      adjustEquipoCantidad: this._onAdjustEquipoCantidad,
      toggleHeridaAdicional: this._onToggleHeridaAdicional,
    },
  };

  static PARTS = {
    header: {
      template: "systems/broken-tales/templates/actor/cazador-header.hbs",
    },
    tabs: {
      template: "systems/broken-tales/templates/actor/cazador-tabs.hbs",
    },
    hoja: {
      template: "systems/broken-tales/templates/actor/cazador-hoja.hbs",
      scrollable: [""],
    },
    puntoLibro: {
      template: "systems/broken-tales/templates/actor/cazador-punto-libro.hbs",
      scrollable: [""],
    },
    biografia: {
      template: "systems/broken-tales/templates/actor/cazador-biografia.hbs",
      scrollable: [""],
    },
  };

  static TABS = {
    primary: {
      initial: "hoja",
      tabs: [
        { id: "hoja", label: "BROKEN_TALES.Sheet.Tabs.Hoja", icon: "fas fa-scroll" },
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
    const egosOscuros = await Promise.all(actor.egosOscuros.map(mapItem));
    const equipo = await Promise.all(actor.equipo.map(mapItem));
    const contadores = await Promise.all(actor.contadores.map(mapItem));

    // Construir las 3 ranuras oficiales de Heridas (1., 2., 3.) + Herida adicional
    const heridasNormales = actor.heridasNormales;
    const heridasAdicionales = actor.heridasAdicionales;

    const woundSlots = [0, 1, 2].map((idx) => ({
      number: idx + 1,
      item: heridasNormales[idx] ?? null,
    }));
    // Si hay más de 3 heridas normales, incluirlas como overflow visible
    const extraNormalWounds = heridasNormales.slice(3);
    const showExtraWoundSlot = Boolean(
      system.heridaAdicionalDisponible || heridasAdicionales.length > 0
    );

    return {
      ...context,
      actor,
      system,
      editable: this.isEditable,
      tabs: this._prepareTabs("primary"),
      descriptoresPrincipales,
      descriptoresAdicionales,
      donesPrincipales,
      donesEscenario,
      egosOscuros,
      equipo,
      contadores,
      woundSlots,
      extraNormalWounds,
      heridasAdicionales,
      showExtraWoundSlot,
      heridasCount: actor.heridas.length,
      limiteHeridas: actor.limiteHeridas,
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

  /* -------------------------------------------- */
  /*  Drag & Drop de ítems normalizados           */
  /* -------------------------------------------- */

  /** @override */
  async _onDropItem(event, itemOrData) {
    if (!this.isEditable) return false;
    const item =
      itemOrData instanceof Item
        ? itemOrData
        : await Item.implementation.fromDropData(itemOrData);
    if (!item) return false;

    if (item.parent === this.actor) {
      return super._onDropItem(event, itemOrData);
    }

    const itemData = item.toObject();
    const created = await this.actor.createEmbeddedDocuments("Item", [itemData]);

    if (itemData.type === "herida") {
      if (this.actor.estaFueraDeJuego) {
        ui.notifications.error(
          game.i18n.format("BROKEN_TALES.Notifications.FueraDeJuego", { name: this.actor.name })
        );
      } else if (this.actor.egoOscuroPrincipal && !this.actor.egoOscuroPrincipal.system.activo) {
        ui.notifications.info(game.i18n.localize("BROKEN_TALES.Notifications.EgoOscuroHint"));
      }
    }

    return created;
  }

  /* -------------------------------------------- */
  /*  Acciones de la ficha                        */
  /* -------------------------------------------- */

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
    const woundType = target.dataset.woundType;

    const defaultNames = {
      descriptor: categoria === "adicional" ? "Nuevo descriptor adicional" : "Nuevo descriptor",
      don: categoria === "escenario" ? "Nuevo don de escenario" : "Nuevo don",
      egoOscuro: "Nuevo Ego Oscuro",
      equipo: "Nuevo objeto",
      herida: woundType === "adicional" ? "Herida adicional" : "Nueva Herida",
      contador: "Nuevo contador",
    };

    const system = {};
    if (type === "descriptor" && categoria) system.categoria = categoria;
    if (type === "don" && categoria) system.categoria = categoria;
    if (type === "herida") system.tipo = woundType || "normal";

    if (type === "herida") {
      const created = await this.actor.addHerida({
        name: defaultNames.herida,
        tipo: system.tipo,
      });
      created?.sheet?.render(true);
      return;
    }

    const [created] = await this.actor.createEmbeddedDocuments("Item", [
      {
        name: defaultNames[type] || "Nuevo elemento",
        type,
        img: BROKEN_TALES.DEFAULT_ICONS.Item[type],
        system,
      },
    ]);
    created?.sheet?.render(true);
  }

  static async _onOpenItem(_event, target) {
    const itemId = target.closest("[data-item-id]")?.dataset.itemId;
    const item = this.actor.items.get(itemId);
    item?.sheet?.render(true);
  }

  static async _onDeleteItem(_event, target) {
    const itemId = target.closest("[data-item-id]")?.dataset.itemId;
    const item = this.actor.items.get(itemId);
    if (!item) return;
    await item.delete();
  }

  static async _onPostItem(_event, target) {
    const itemId = target.closest("[data-item-id]")?.dataset.itemId;
    const item = this.actor.items.get(itemId);
    if (!item) return;
    await BrokenTalesChat.postItemCard(item, this.actor);
  }

  static async _onToggleDescriptorMarca(_event, target) {
    const itemId = target.closest("[data-item-id]")?.dataset.itemId;
    const item = this.actor.items.get(itemId);
    await item?.toggleDescriptorMarca();
  }

  static async _onToggleDescriptorSpecUsada(_event, target) {
    const itemId = target.closest("[data-item-id]")?.dataset.itemId;
    const item = this.actor.items.get(itemId);
    if (!item || item.type !== "descriptor") return;
    await item.update({ "system.especializacionUsada": !item.system.especializacionUsada });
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

  static async _onToggleEgoOscuro(_event, target) {
    const itemId = target.closest("[data-item-id]")?.dataset.itemId;
    const item = this.actor.items.get(itemId);
    if (!item) return;
    const nextState = !item.system.activo;
    await item.update({ "system.activo": nextState });
    if (nextState) {
      ui.notifications.info(
        game.i18n.format("BROKEN_TALES.Notifications.EgoOscuroActivado", {
          name: this.actor.name,
          ego: item.name,
        })
      );
      await BrokenTalesChat.postItemCard(item, this.actor);
    } else {
      ui.notifications.info(
        game.i18n.format("BROKEN_TALES.Notifications.EgoOscuroDesactivado", {
          name: this.actor.name,
        })
      );
    }
  }

  static async _onSelfInflictEgo() {
    const res = await this.actor.selfInflictForDarkEgo();
    if (res?.ego) {
      await BrokenTalesChat.postItemCard(res.ego, this.actor);
    }
  }

  static async _onAdjustContador(_event, target) {
    const itemId = target.closest("[data-item-id]")?.dataset.itemId;
    const delta = Number(target.dataset.delta ?? 0);
    const item = this.actor.items.get(itemId);
    await item?.adjustContador(delta);
  }

  static async _onAdjustEquipoCantidad(_event, target) {
    const itemId = target.closest("[data-item-id]")?.dataset.itemId;
    const delta = Number(target.dataset.delta ?? 0);
    const item = this.actor.items.get(itemId);
    if (!item || item.type !== "equipo") return;
    const next = Math.max(0, Number(item.system.cantidad ?? 1) + delta);
    await item.update({ "system.cantidad": next });
  }

  static async _onToggleHeridaAdicional() {
    await this.actor.update({
      "system.heridaAdicionalDisponible": !this.actor.system.heridaAdicionalDisponible,
    });
  }
}
