import { BaseItemData } from "./item-base.mjs";

export class ContadorData extends BaseItemData {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      ...super.defineSchema(),
      valor: new fields.NumberField({ required: true, integer: true, min: 0, initial: 0 }),
      max: new fields.NumberField({ required: true, integer: true, min: 0, initial: 0 }),
      inicial: new fields.NumberField({ required: true, integer: true, min: 0, initial: 0 }),
    };
  }
}
