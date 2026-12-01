export class PnjData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      categoria: new fields.StringField({
        required: true,
        choices: ["menor", "principal", "presenciaOscura", "amenaza"],
        initial: "principal",
      }),
      nivelOposicion: new fields.NumberField({ required: true, integer: true, min: 1, max: 12, initial: 5 }),
      heridasMax: new fields.NumberField({ required: true, integer: true, min: 1, max: 12, initial: 3 }),
      objetivo: new fields.StringField({ initial: "" }),
      cuentoOrigen: new fields.StringField({ initial: "" }),
      palabrasClave: new fields.StringField({ initial: "" }),
      efectoEntorno: new fields.StringField({ initial: "" }),
      biografia: new fields.HTMLField({ initial: "" }),
      notas: new fields.HTMLField({ initial: "" }),
    };
  }
}
