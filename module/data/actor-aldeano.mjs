export class AldeanoData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      jugador: new fields.StringField({ initial: "" }),
      edadGrupo: new fields.StringField({
        required: true,
        choices: ["nino", "joven", "adulto", "anciano"],
        initial: "adulto",
      }),
      edadTexto: new fields.StringField({ initial: "" }),
      rol: new fields.StringField({ initial: "" }),
      rolCodigo: new fields.StringField({ initial: "" }),
      soma: new fields.SchemaField({
        value: new fields.NumberField({ required: true, integer: true, min: 0, initial: 3 }),
        max: new fields.NumberField({ required: true, integer: true, min: 1, initial: 3 }),
      }),
      px: new fields.NumberField({ required: true, integer: true, min: 0, initial: 0 }),
      heridasMax: new fields.NumberField({ required: true, integer: true, min: 1, max: 6, initial: 2 }),
      contactoCuentos: new fields.StringField({ initial: "" }),
      rasgosDistintivos: new fields.StringField({ initial: "" }),
      vinculo: new fields.StringField({ initial: "" }),
      palabrasClave: new fields.StringField({ initial: "" }),
      resumen: new fields.HTMLField({ initial: "" }),
      biografia: new fields.HTMLField({ initial: "" }),
      notas: new fields.HTMLField({ initial: "" }),
    };
  }

  prepareDerivedData() {
    super.prepareDerivedData();
    if (this.soma.value < 0) {
      this.soma.value = 0;
    }
    // Nota: en El Pueblo los Aldeanos pueden superar su Soma máximo al gastar PX entre escenarios,
    // por lo que no recortamos soma.value contra soma.max salvo al recuperar en Interludio.
  }
}
