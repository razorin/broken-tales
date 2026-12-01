export const BROKEN_TALES = {
  SYSTEM_ID: "broken-tales",

  DEFAULT_ICONS: {
    Actor: {
      cazador: "systems/broken-tales/assets/icons/cazador.png",
      aldeano: "systems/broken-tales/assets/icons/aldeano.svg",
      pnj: "systems/broken-tales/assets/icons/pnj.svg",
    },
    Item: {
      descriptor: "systems/broken-tales/assets/icons/descriptor.svg",
      don: "systems/broken-tales/assets/icons/don.svg",
      egoOscuro: "systems/broken-tales/assets/icons/ego-oscuro.svg",
      equipo: "systems/broken-tales/assets/icons/equipo.svg",
      herida: "systems/broken-tales/assets/icons/herida.svg",
      contador: "systems/broken-tales/assets/icons/contador.svg",
    },
  },

  OPPOSITION_LEVELS: [
    { key: "facil", value: 3, label: "BROKEN_TALES.Opposition.Facil" },
    { key: "intermedio", value: 5, label: "BROKEN_TALES.Opposition.Intermedio" },
    { key: "dificil", value: 7, label: "BROKEN_TALES.Opposition.Dificil" },
  ],

  TEST_TYPES: {
    posicion: {
      label: "BROKEN_TALES.TestType.Posicion",
      desc: "BROKEN_TALES.TestType.PosicionDesc",
    },
    defensa: {
      label: "BROKEN_TALES.TestType.Defensa",
      desc: "BROKEN_TALES.TestType.DefensaDesc",
    },
  },

  DESCRIPTOR_CATEGORIES: {
    principal: "BROKEN_TALES.Descriptor.Principal",
    adicional: "BROKEN_TALES.Descriptor.Adicional",
    especial: "BROKEN_TALES.Descriptor.Especial",
  },

  DON_CATEGORIES: {
    don: "BROKEN_TALES.Don.Estandar",
    escenario: "BROKEN_TALES.Don.Escenario",
    pnj: "BROKEN_TALES.Don.Pnj",
  },

  EQUIPO_CATEGORIES: {
    equipo: "BROKEN_TALES.Equipo.Equipo",
    objeto: "BROKEN_TALES.Equipo.Objeto",
    reliquia: "BROKEN_TALES.Equipo.Reliquia",
    consumible: "BROKEN_TALES.Equipo.Consumible",
  },

  HERIDA_TYPES: {
    normal: "BROKEN_TALES.Herida.Normal",
    adicional: "BROKEN_TALES.Herida.Adicional",
  },

  PNJ_CATEGORIES: {
    menor: "BROKEN_TALES.Pnj.Menor",
    principal: "BROKEN_TALES.Pnj.Principal",
    presenciaOscura: "BROKEN_TALES.Pnj.PresenciaOscura",
    amenaza: "BROKEN_TALES.Pnj.Amenaza",
  },

  DICE_ASSETS: {
    wolfIcon: "systems/broken-tales/assets/dice/Wolf_icon.png",
    wolfIcon3d: "systems/broken-tales/assets/dice/Wolf_icon_resized.png",
    wolfBump: "systems/broken-tales/assets/dice/Wolf_icon_bump.png",
    blankDice: "systems/broken-tales/assets/dice/blank_dice.png",
    crowIcon: "systems/broken-tales/assets/dice/CaraCuervo.png",
    crowBump: "systems/broken-tales/assets/dice/CaraCuervo_Bump.png",
    redTexture: "systems/broken-tales/assets/textures/background-red-rep.png",
  },
};
