import { BROKEN_TALES } from "../config.mjs";

export class BrokenTalesActor extends Actor {
  /** @override */
  async _preCreate(data, options, user) {
    await super._preCreate(data, options, user);
    const defaultImg = BROKEN_TALES.DEFAULT_ICONS.Actor[this.type];
    const updates = {};
    if (!data.img || data.img === "icons/svg/mystery-man.svg") {
      if (defaultImg) updates.img = defaultImg;
    }
    if ((this.type === "cazador" || this.type === "aldeano") && !data.prototypeToken) {
      updates.prototypeToken = {
        actorLink: true,
        disposition: CONST.TOKEN_DISPOSITIONS.FRIENDLY,
        sight: { enabled: true },
        bar1: { attribute: "soma" },
      };
    }
    if (Object.keys(updates).length) {
      this.updateSource(updates);
    }
  }

  /* -------------------------------------------- */
  /*  Getters de ítems normalizados               */
  /* -------------------------------------------- */

  get descriptores() {
    return this.items.filter((i) => i.type === "descriptor");
  }

  get descriptoresPrincipales() {
    return this.descriptores.filter((i) => i.system.categoria !== "adicional");
  }

  get descriptoresAdicionales() {
    return this.descriptores.filter((i) => i.system.categoria === "adicional");
  }

  get descriptoresMarcados() {
    return this.descriptores.filter((i) => Boolean(i.system.marcado));
  }

  get dones() {
    return this.items.filter((i) => i.type === "don");
  }

  get donesPrincipales() {
    return this.dones.filter((i) => i.system.categoria !== "escenario");
  }

  get donesEscenario() {
    return this.dones.filter((i) => i.system.categoria === "escenario");
  }

  get egosOscuros() {
    return this.items.filter((i) => i.type === "egoOscuro");
  }

  get egoOscuroPrincipal() {
    return this.egosOscuros[0] ?? null;
  }

  get equipo() {
    return this.items.filter((i) => i.type === "equipo");
  }

  get heridas() {
    return this.items.filter((i) => i.type === "herida");
  }

  get heridasNormales() {
    return this.heridas.filter((i) => i.system.tipo !== "adicional");
  }

  get heridasAdicionales() {
    return this.heridas.filter((i) => i.system.tipo === "adicional");
  }

  get contadores() {
    return this.items.filter((i) => i.type === "contador");
  }

  get limiteHeridas() {
    if (this.type === "pnj") {
      return Number(this.system.heridasMax ?? 3);
    }
    if (this.type === "aldeano") {
      return Number(this.system.heridasMax ?? 2);
    }
    const extra = this.system.heridaAdicionalDisponible || this.heridasAdicionales.length > 0;
    return extra ? 4 : 3;
  }

  get estaFueraDeJuego() {
    return this.heridas.length >= this.limiteHeridas;
  }

  /* -------------------------------------------- */
  /*  Operaciones de Soma, PX, Heridas, Ego       */
  /* -------------------------------------------- */

  async adjustSoma(delta) {
    if (this.type !== "cazador" && this.type !== "aldeano") return;
    const current = Number(this.system.soma.value ?? 0);
    const max = Number(this.system.soma.max ?? 6);
    const upper = this.type === "aldeano" ? Math.max(max, current + Number(delta)) : max;
    const next = Math.clamp(current + Number(delta), 0, upper);
    if (next === current) return;
    await this.update({ "system.soma.value": next });
  }

  async spendSoma(amount) {
    if (this.type !== "cazador" && this.type !== "aldeano") return true;
    const cost = Math.max(0, Number(amount ?? 0));
    if (cost === 0) return true;
    const current = Number(this.system.soma.value ?? 0);
    if (current < cost) {
      ui.notifications.warn(game.i18n.localize("BROKEN_TALES.Notifications.SinSoma"));
      return false;
    }
    await this.update({ "system.soma.value": current - cost });
    return true;
  }

  async adjustPX(delta) {
    if (this.type !== "cazador" && this.type !== "aldeano") return;
    const current = Number(this.system.px ?? 0);
    const next = Math.max(0, current + Number(delta));
    if (next === current) return;
    await this.update({ "system.px": next });
  }

  async addHerida({ name = "Nueva Herida", tipo = "normal", descripcion = "", agravada = false, silent = false } = {}) {
    const created = await this.createEmbeddedDocuments("Item", [
      {
        name,
        type: "herida",
        img: BROKEN_TALES.DEFAULT_ICONS.Item.herida,
        system: { tipo, descripcion, agravada },
      },
    ]);

    if (!silent && (this.type === "cazador" || this.type === "aldeano")) {
      if (this.estaFueraDeJuego) {
        ui.notifications.error(
          game.i18n.format("BROKEN_TALES.Notifications.FueraDeJuego", { name: this.name })
        );
      } else if (this.type === "cazador" && this.egoOscuroPrincipal && !this.egoOscuroPrincipal.system.activo) {
        ui.notifications.info(game.i18n.localize("BROKEN_TALES.Notifications.EgoOscuroHint"));
      }
    }

    return created[0] ?? null;
  }

  async selfInflictForDarkEgo() {
    if (this.type !== "cazador") return null;
    const ego = this.egoOscuroPrincipal;
    if (!ego) return null;

    const tipo = this.heridasNormales.length >= 3 && this.system.heridaAdicionalDisponible ? "adicional" : "normal";
    const wound = await this.addHerida({
      name: `Herida voluntaria (${ego.name})`,
      tipo,
      descripcion: `<p>Herida autoinfligida para despertar el Ego Oscuro <strong>${ego.name}</strong>.</p>`,
      silent: true,
    });

    await ego.update({ "system.activo": true });

    ui.notifications.warn(
      game.i18n.format("BROKEN_TALES.Notifications.HeridaAutoinfligida", { name: this.name })
    );

    if (this.estaFueraDeJuego) {
      ui.notifications.error(
        game.i18n.format("BROKEN_TALES.Notifications.FueraDeJuego", { name: this.name })
      );
    }

    return { wound, ego };
  }
}
