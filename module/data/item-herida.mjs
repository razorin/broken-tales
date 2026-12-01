import { BaseItemData } from "./item-base.mjs";

export class HeridaData extends BaseItemData {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      ...super.defineSchema(),
      tipo: new fields.StringField({
        required: true,
        choices: ["normal", "adicional"],
        initial: "normal",
      }),
      agravada: new fields.BooleanField({ initial: false }),
    };
  }
}
