import { BROKEN_TALES } from "../config.mjs";

export class BrokenTalesItem extends Item {
  /** @override */
  async _preCreate(data, options, user) {
    await super._preCreate(data, options, user);
    const defaultImg = BROKEN_TALES.DEFAULT_ICONS.Item[this.type];
    if ((!data.img || data.img === "icons/svg/item-bag.svg") && defaultImg) {
      this.updateSource({ img: defaultImg });
    }
  }

  async adjustContador(delta) {
    if (this.type !== "contador") return;
    const current = Number(this.system.valor ?? 0);
    const max = Number(this.system.max ?? 0);
    let next = Math.max(0, current + Number(delta));
    if (max > 0) next = Math.min(next, max);
    if (next === current) return;
    await this.update({ "system.valor": next });
  }

  async toggleDescriptorMarca() {
    if (this.type !== "descriptor") return;
    await this.update({ "system.marcado": !this.system.marcado });
  }

  async toggleEgoOscuro() {
    if (this.type !== "egoOscuro") return;
    await this.update({ "system.activo": !this.system.activo });
  }
}
