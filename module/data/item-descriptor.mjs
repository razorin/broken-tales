import { BaseItemData } from "./item-base.mjs";

export class DescriptorData extends BaseItemData {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      ...super.defineSchema(),
      categoria: new fields.StringField({
        required: true,
        choices: ["principal", "adicional", "especial"],
        initial: "principal",
      }),
      marcado: new fields.BooleanField({ initial: false }),
      especializacion: new fields.BooleanField({ initial: false }),
      especializacionUsada: new fields.BooleanField({ initial: false }),
    };
  }
}
