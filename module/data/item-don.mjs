import { BaseItemData } from "./item-base.mjs";

export class DonData extends BaseItemData {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      ...super.defineSchema(),
      categoria: new fields.StringField({
        required: true,
        choices: ["don", "escenario", "pnj"],
        initial: "don",
      }),
      costeSoma: new fields.NumberField({ required: true, integer: true, min: 0, initial: 0 }),
      costeSomaNota: new fields.StringField({ initial: "" }),
      incrementoEspecial: new fields.StringField({ initial: "" }),
    };
  }
}
