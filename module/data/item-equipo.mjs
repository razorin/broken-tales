import { BaseItemData } from "./item-base.mjs";

export class EquipoData extends BaseItemData {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      ...super.defineSchema(),
      categoria: new fields.StringField({
        required: true,
        choices: ["equipo", "objeto", "reliquia", "consumible"],
        initial: "equipo",
      }),
      cantidad: new fields.NumberField({ required: true, integer: true, min: 0, initial: 1 }),
    };
  }
}
