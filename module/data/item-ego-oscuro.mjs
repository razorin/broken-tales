import { BaseItemData } from "./item-base.mjs";

export class EgoOscuroData extends BaseItemData {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      ...super.defineSchema(),
      activador: new fields.StringField({ initial: "" }),
      activo: new fields.BooleanField({ initial: false }),
      costeSoma: new fields.NumberField({ required: true, integer: true, min: 0, initial: 0 }),
    };
  }
}
