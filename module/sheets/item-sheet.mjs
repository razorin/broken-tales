import { BROKEN_TALES } from "../config.mjs";

const { api, sheets } = foundry.applications;
const { TextEditor } = foundry.applications.ux;

export class BrokenTalesItemSheet extends api.HandlebarsApplicationMixin(sheets.ItemSheetV2) {
  static DEFAULT_OPTIONS = {
    classes: ["broken-tales", "sheet", "item"],
    position: {
      width: 560,
      height: 520,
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
    },
  };

  static PARTS = {
    header: {
      template: "systems/broken-tales/templates/item/item-header.hbs",
    },
    body: {
      template: "systems/broken-tales/templates/item/item-body.hbs",
      scrollable: [""],
    },
  };

  /** @override */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const item = this.item;

    const localizeMap = (obj) =>
      Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, game.i18n.localize(v)]));

    return {
      ...context,
      item,
      system: item.system,
      editable: this.isEditable,
      typeLabel: game.i18n.localize(`TYPES.Item.${item.type}`),
      isDescriptor: item.type === "descriptor",
      isDon: item.type === "don",
      isEgoOscuro: item.type === "egoOscuro",
      isEquipo: item.type === "equipo",
      isHerida: item.type === "herida",
      isContador: item.type === "contador",
      descriptorChoices: localizeMap(BROKEN_TALES.DESCRIPTOR_CATEGORIES),
      donChoices: localizeMap(BROKEN_TALES.DON_CATEGORIES),
      equipoChoices: localizeMap(BROKEN_TALES.EQUIPO_CATEGORIES),
      heridaChoices: localizeMap(BROKEN_TALES.HERIDA_TYPES),
      enrichedDescripcion: await TextEditor.implementation.enrichHTML(item.system.descripcion ?? "", {
        relativeTo: item,
        secrets: item.isOwner,
      }),
    };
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
}
