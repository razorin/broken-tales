export class BaseItemData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      descripcion: new fields.HTMLField({ initial: "" }),
    };
  }
}
