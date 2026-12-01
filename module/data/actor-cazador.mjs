export class CazadorData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      jugador: new fields.StringField({ initial: "" }),
      soma: new fields.SchemaField({
        value: new fields.NumberField({ required: true, integer: true, min: 0, initial: 6 }),
        max: new fields.NumberField({ required: true, integer: true, min: 1, initial: 6 }),
      }),
      px: new fields.NumberField({ required: true, integer: true, min: 0, initial: 0 }),
      heridaAdicionalDisponible: new fields.BooleanField({ initial: false }),
      resumen: new fields.HTMLField({ initial: "" }),
      biografia: new fields.HTMLField({ initial: "" }),
      notas: new fields.HTMLField({ initial: "" }),
    };
  }

  prepareDerivedData() {
    super.prepareDerivedData();
    if (this.soma.value > this.soma.max) {
      this.soma.value = this.soma.max;
    }
    if (this.soma.value < 0) {
      this.soma.value = 0;
    }
  }
}
