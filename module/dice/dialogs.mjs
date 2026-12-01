import { BROKEN_TALES } from "../config.mjs";
import {
  VILLAGE_AGES,
  VILLAGE_ROLES,
  VILLAGE_FEATURES,
  VILLAGE_POSSESSIONS_TABLE,
  VILLAGE_GENERIC_GIFTS,
  lookupAgeByDie,
  lookupRoleByDice,
  lookupTable2d6,
} from "../data/village-catalog.mjs";
import { computeWagerTargets, computeDiceProbabilities, BrokenTalesRoller } from "./roller.mjs";
import { BrokenTalesChat } from "./chat.mjs";

const { DialogV2 } = foundry.applications.api;
const { renderTemplate } = foundry.applications.handlebars;

export class BrokenTalesDialogs {
  /* -------------------------------------------- */
  /*  Asistente Interactivo de Prueba Monad Echo  */
  /* -------------------------------------------- */

  static async openTestDialog(actor, { preselectDescriptorId = null, defaultTipo = "posicion" } = {}) {
    const descriptores = actor.descriptores.map((d) => ({
      id: d.id,
      name: d.name,
      snippet: String(d.system.descripcion ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim(),
      categoria: d.system.categoria,
      especializacion: Boolean(d.system.especializacion),
      especializacionUsada: Boolean(d.system.especializacionUsada),
      selected: d.id === preselectDescriptorId,
    }));

    const contadores = actor.contadores
      .filter((c) => Number(c.system.valor ?? 0) > 0)
      .map((c) => ({
        id: c.id,
        name: c.name,
        valor: Number(c.system.valor ?? 0),
      }));

    const somaActual = Number(actor.system.soma?.value ?? 0);
    const isAldeano = actor.type === "aldeano";
    const ignoraHorror =
      isAldeano &&
      actor.dones.some((d) => d.name.toLowerCase().includes("acostumbrado al horror"));
    const egoActivo = actor.egoOscuroPrincipal?.system?.activo ? actor.egoOscuroPrincipal : null;
    const egoActivoSnippet = egoActivo
      ? String(egoActivo.system.descripcion ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim()
      : "";

    const content = await renderTemplate("systems/broken-tales/templates/dialogs/test-roll.hbs", {
      actorName: actor.name,
      actorImg: actor.img ?? BROKEN_TALES.DEFAULT_ICONS.Actor[actor.type] ?? BROKEN_TALES.DEFAULT_ICONS.Actor.cazador,
      isAldeano,
      ignoraHorror,
      defaultTipo,
      descriptores,
      hasDescriptores: descriptores.length > 0,
      contadores,
      hasContadores: contadores.length > 0,
      somaActual,
      somaMax: Number(actor.system.soma?.max ?? 6),
      egoActivo,
      egoActivoSnippet,
      oppositionPresets: BROKEN_TALES.OPPOSITION_LEVELS.map((p) => ({
        ...p,
        label: game.i18n.localize(p.label),
      })),
    });

    const state = {
      tipoPrueba: defaultTipo,
      nivelOposicion: 5,
      horrorCuentos: false,
      selectedDescriptorIds: new Set(preselectDescriptorId ? [preselectDescriptorId] : []),
      usarEspecializacion: false,
      exitosAdicionales: 0,
      penalizadores: 0,
      somaGastado: 0,
      contadorId: "",
      selectedTargetKey: "triunfo",
      manualDiceOverride: null,
    };

    const result = await DialogV2.wait({
      window: {
        title: `Prueba — ${actor.name}`,
        icon: "fas fa-dice-d6",
      },
      position: { width: 540 },
      classes: ["broken-tales", "bt-dialog", "bt-test-dialog"],
      content,
      render: (_event, dialog) => {
        const root = dialog.element;

        const getSelectedSpecDescriptor = () => {
          for (const id of state.selectedDescriptorIds) {
            const d = descriptores.find((x) => x.id === id);
            if (d?.especializacion && !d.especializacionUsada) return d;
          }
          return null;
        };

        const syncUI = () => {
          // Tipo de prueba
          root.querySelectorAll("[data-test-type]").forEach((btn) => {
            btn.classList.toggle("is-active", btn.dataset.testType === state.tipoPrueba);
          });
          const typeDescEl = root.querySelector("[data-test-type-desc]");
          if (typeDescEl) {
            typeDescEl.textContent = game.i18n.localize(
              BROKEN_TALES.TEST_TYPES[state.tipoPrueba].desc
            );
          }

          // Nivel de Oposición (+1 si Horror de los Cuentos Rotos está activo en Aldeano)
          const effectiveNO = state.nivelOposicion + (state.horrorCuentos ? 1 : 0);
          root.querySelectorAll("[data-no-preset]").forEach((btn) => {
            btn.classList.toggle("is-active", Number(btn.dataset.noPreset) === state.nivelOposicion);
          });
          const noValEl = root.querySelector("[data-no-value]");
          if (noValEl) noValEl.textContent = String(effectiveNO);

          // Descriptores
          const usaDescriptor = state.selectedDescriptorIds.size > 0;
          root.querySelectorAll("[data-descriptor-id]").forEach((chip) => {
            chip.classList.toggle("is-selected", state.selectedDescriptorIds.has(chip.dataset.descriptorId));
          });
          const noDescBtn = root.querySelector("[data-no-descriptor]");
          if (noDescBtn) noDescBtn.classList.toggle("is-selected", !usaDescriptor);

          const baseBadge = root.querySelector("[data-base-badge]");
          if (baseBadge) {
            baseBadge.textContent = usaDescriptor ? "Base: 3" : "Base: 1";
            baseBadge.classList.toggle("is-boosted", usaDescriptor);
          }

          // Especialización disponible
          const specDesc = getSelectedSpecDescriptor();
          const specWrap = root.querySelector("[data-spec-wrap]");
          const specCheck = root.querySelector("[data-spec-check]");
          if (specWrap && specCheck) {
            specWrap.hidden = !specDesc;
            if (!specDesc) {
              state.usarEspecializacion = false;
              specCheck.checked = false;
            }
          }

          // Contadores de steppers
          const addEl = root.querySelector("[data-add-value]");
          if (addEl) addEl.textContent = String(state.exitosAdicionales);
          const penEl = root.querySelector("[data-pen-value]");
          if (penEl) penEl.textContent = String(state.penalizadores);
          const somaEl = root.querySelector("[data-soma-value]");
          if (somaEl) somaEl.textContent = String(state.somaGastado);
          const somaRemEl = root.querySelector("[data-soma-remaining]");
          if (somaRemEl) somaRemEl.textContent = `${somaActual - state.somaGastado} / ${actor.system.soma.max}`;

          // Cálculo Monad Echo en vivo
          const bonoEspecializacion = specDesc && state.usarEspecializacion ? 1 : 0;
          const wager = computeWagerTargets({
            nivelOposicion: effectiveNO,
            usaDescriptor,
            bonoEspecializacion,
            exitosAdicionales: state.exitosAdicionales,
            penalizadores: state.penalizadores,
            somaGastado: state.somaGastado,
          });

          const guarEl = root.querySelector("[data-guaranteed-value]");
          if (guarEl) guarEl.textContent = String(wager.garantizados);

          // Actualizar las 3 tarjetas de apuesta (NO, NO+1, NO+2)
          let activeTarget = wager.targets.find((t) => t.key === state.selectedTargetKey) ?? wager.targets[1];
          wager.targets.forEach((t) => {
            const card = root.querySelector(`[data-target-card="${t.key}"]`);
            if (!card) return;
            card.classList.toggle(
              "is-selected",
              state.manualDiceOverride === null && state.selectedTargetKey === t.key
            );
            card.classList.toggle("is-auto", t.automatic);

            const threshEl = card.querySelector("[data-target-threshold]");
            if (threshEl) threshEl.textContent = `NO ${t.target === wager.nivelOposicion ? "" : `+${t.target - wager.nivelOposicion} `}(${t.target})`;

            const diceEl = card.querySelector("[data-target-dice]");
            if (diceEl) {
              diceEl.textContent = t.automatic
                ? "Auto"
                : `${t.diceNeeded} ${t.diceNeeded === 1 ? "dado" : "dados"}`;
            }

            const barFill = card.querySelector("[data-target-bar]");
            if (barFill) {
              barFill.style.width = `${t.probExito}%`;
            }

            const probEl = card.querySelector("[data-target-prob]");
            if (probEl) {
              if (t.automatic) {
                probEl.innerHTML = `<span class="bt-prob-ok">100% seguro</span>`;
              } else {
                probEl.innerHTML = `<span class="bt-prob-ok">${t.probExito}%</span> <span class="bt-prob-sep">/</span> <span class="bt-prob-fail">${t.probFracaso}%</span>`;
              }
            }
          });

          // Número final de dados a tirar (por objetivo elegido o ajuste manual)
          const finalDice =
            state.manualDiceOverride !== null ? state.manualDiceOverride : activeTarget.diceNeeded;
          const totalProjected = Math.max(0, wager.rawGarantizados + finalDice);
          const reachesNO = totalProjected >= wager.nivelOposicion;
          const probs = computeDiceProbabilities(finalDice, reachesNO);

          let projectedLabel = game.i18n.localize("BROKEN_TALES.RollDialog.NoAlcanza");
          if (totalProjected >= wager.nivelOposicion + 2) {
            projectedLabel = game.i18n.localize("BROKEN_TALES.Outcomes.TriunfoIncremento");
          } else if (totalProjected === wager.nivelOposicion + 1) {
            projectedLabel = game.i18n.localize("BROKEN_TALES.Outcomes.Triunfo");
          } else if (totalProjected === wager.nivelOposicion) {
            projectedLabel = game.i18n.localize("BROKEN_TALES.Outcomes.TriunfoCoste");
          }

          const finalDiceEl = root.querySelector("[data-final-dice]");
          if (finalDiceEl) finalDiceEl.textContent = String(finalDice);

          const summaryEl = root.querySelector("[data-wager-summary]");
          if (summaryEl) {
            if (!reachesNO) {
              summaryEl.innerHTML = `
                <div class="bt-wager-warn">
                  <i class="fas fa-exclamation-triangle"></i>
                  <span><strong>${totalProjected} éxitos</strong> — No alcanzas el NO (${wager.nivelOposicion}). Añade dados, Soma o un Descriptor.</span>
                </div>
              `;
            } else if (finalDice === 0) {
              summaryEl.innerHTML = `
                <div class="bt-wager-safe">
                  <i class="fas fa-check-circle"></i>
                  <span><strong>Éxito automático (${totalProjected} éxitos):</strong> ${projectedLabel} · <strong>100% seguro</strong>.</span>
                </div>
              `;
            } else {
              const dLabel = finalDice === 1 ? "1 dado" : `${finalDice} dados`;
              summaryEl.innerHTML = `
                <div class="bt-wager-live">
                  <span>Tiras <strong>${dLabel}</strong> para <strong>${projectedLabel}</strong> (${totalProjected} éxitos):</span>
                  <span class="bt-prob-ok">${probs.probExito}% éxito</span>
                  <span class="bt-sep">·</span>
                  <span class="bt-prob-fail">${probs.probFracaso}% fracaso (algún 1)</span>
                </div>
              `;
            }
          }

          // Actualizar etiqueta del botón principal
          const confirmBtn = root.querySelector('button[data-action="roll"]');
          if (confirmBtn) {
            const dWord = finalDice === 1 ? "1 dado" : `${finalDice} dados`;
            confirmBtn.innerHTML =
              finalDice === 0
                ? `<i class="fas fa-feather-alt"></i> ${game.i18n.localize("BROKEN_TALES.RollDialog.ConfirmarSinDados")}`
                : `<i class="fas fa-dice-d6"></i> ${game.i18n.localize("BROKEN_TALES.RollDialog.ConfirmarTirada")} (${dWord})`;
          }
        };

        // Listeners
        root.addEventListener("click", (ev) => {
          const typeBtn = ev.target.closest("[data-test-type]");
          if (typeBtn) {
            state.tipoPrueba = typeBtn.dataset.testType;
            syncUI();
            return;
          }

          const noPreset = ev.target.closest("[data-no-preset]");
          if (noPreset) {
            state.nivelOposicion = Number(noPreset.dataset.noPreset);
            state.manualDiceOverride = null;
            syncUI();
            return;
          }

          const stepBtn = ev.target.closest("[data-step-field]");
          if (stepBtn) {
            const field = stepBtn.dataset.stepField;
            const delta = Number(stepBtn.dataset.stepDelta);
            if (field === "no") {
              state.nivelOposicion = Math.clamp(state.nivelOposicion + delta, 1, 12);
              state.manualDiceOverride = null;
            } else if (field === "add") {
              state.exitosAdicionales = Math.clamp(state.exitosAdicionales + delta, 0, 10);
              state.manualDiceOverride = null;
            } else if (field === "pen") {
              state.penalizadores = Math.clamp(state.penalizadores + delta, 0, 10);
              state.manualDiceOverride = null;
            } else if (field === "soma") {
              state.somaGastado = Math.clamp(state.somaGastado + delta, 0, somaActual);
              state.manualDiceOverride = null;
            } else if (field === "dice") {
              const usaDesc = state.selectedDescriptorIds.size > 0;
              const spec = getSelectedSpecDescriptor();
              const wager = computeWagerTargets({
                nivelOposicion: state.nivelOposicion,
                usaDescriptor: usaDesc,
                bonoEspecializacion: spec && state.usarEspecializacion ? 1 : 0,
                exitosAdicionales: state.exitosAdicionales,
                penalizadores: state.penalizadores,
                somaGastado: state.somaGastado,
              });
              const activeT = wager.targets.find((t) => t.key === state.selectedTargetKey) ?? wager.targets[1];
              const currentDice = state.manualDiceOverride !== null ? state.manualDiceOverride : activeT.diceNeeded;
              state.manualDiceOverride = Math.clamp(currentDice + delta, 0, 10);
            }
            syncUI();
            return;
          }

          const descChip = ev.target.closest("[data-descriptor-id]");
          if (descChip) {
            const id = descChip.dataset.descriptorId;
            if (state.selectedDescriptorIds.has(id)) {
              state.selectedDescriptorIds.delete(id);
            } else {
              state.selectedDescriptorIds.add(id);
            }
            state.manualDiceOverride = null;
            syncUI();
            return;
          }

          if (ev.target.closest("[data-no-descriptor]")) {
            state.selectedDescriptorIds.clear();
            state.usarEspecializacion = false;
            state.manualDiceOverride = null;
            syncUI();
            return;
          }

          const targetCard = ev.target.closest("[data-target-card]");
          if (targetCard) {
            state.selectedTargetKey = targetCard.dataset.targetCard;
            state.manualDiceOverride = null;
            syncUI();
          }
        });

        root.addEventListener("change", (ev) => {
          if (ev.target.matches("[data-spec-check]")) {
            state.usarEspecializacion = ev.target.checked;
            state.manualDiceOverride = null;
            syncUI();
          }
          if (ev.target.matches("[data-horror-check]")) {
            state.horrorCuentos = ev.target.checked;
            state.manualDiceOverride = null;
            syncUI();
          }
          if (ev.target.matches("[data-counter-select]")) {
            state.contadorId = ev.target.value;
          }
        });

        syncUI();
      },
      buttons: [
        {
          action: "roll",
          label: game.i18n.localize("BROKEN_TALES.RollDialog.ConfirmarTirada"),
          icon: "fas fa-dice-d6",
          default: true,
          callback: (_event, _button, dialog) => {
            const root = dialog.element;
            const nota = root.querySelector("[data-roll-note]")?.value?.trim() ?? "";
            const usaDescriptor = state.selectedDescriptorIds.size > 0;
            let specItem = null;
            for (const id of state.selectedDescriptorIds) {
              const d = descriptores.find((x) => x.id === id);
              if (d?.especializacion && !d.especializacionUsada) {
                specItem = d;
                break;
              }
            }
            const bonoEspecializacion = specItem && state.usarEspecializacion ? 1 : 0;
            const effectiveNO = state.nivelOposicion + (state.horrorCuentos ? 1 : 0);
            const wager = computeWagerTargets({
              nivelOposicion: effectiveNO,
              usaDescriptor,
              bonoEspecializacion,
              exitosAdicionales: state.exitosAdicionales,
              penalizadores: state.penalizadores,
              somaGastado: state.somaGastado,
            });
            const activeTarget = wager.targets.find((t) => t.key === state.selectedTargetKey) ?? wager.targets[1];
            const diceCount =
              state.manualDiceOverride !== null ? state.manualDiceOverride : activeTarget.diceNeeded;

            const selectedDescs = descriptores
              .filter((d) => state.selectedDescriptorIds.has(d.id))
              .map((d) => ({ name: d.name, snippet: d.snippet }));
            const totalIntended = Math.max(0, wager.rawGarantizados + diceCount);
            let intendedOutcomeLabel = "";
            if (totalIntended >= wager.nivelOposicion + 2) {
              intendedOutcomeLabel = game.i18n.localize("BROKEN_TALES.Outcomes.TriunfoIncremento");
            } else if (totalIntended === wager.nivelOposicion + 1) {
              intendedOutcomeLabel = game.i18n.localize("BROKEN_TALES.Outcomes.Triunfo");
            } else if (totalIntended === wager.nivelOposicion) {
              intendedOutcomeLabel = game.i18n.localize("BROKEN_TALES.Outcomes.TriunfoCoste");
            }

            return {
              tipoPrueba: state.tipoPrueba,
              nivelOposicion: effectiveNO,
              usaDescriptor,
              descriptors: selectedDescs,
              descriptorNames: selectedDescs.map((d) => d.name),
              bonoEspecializacion,
              especializacionItemId: bonoEspecializacion ? specItem?.id : null,
              especializacionName: bonoEspecializacion ? specItem?.name ?? "" : "",
              egoActivoName: egoActivo?.name ?? "",
              egoActivoSnippet,
              intendedOutcomeLabel,
              intendedExitos: totalIntended,
              exitosAdicionales: state.exitosAdicionales,
              penalizadores: state.penalizadores,
              somaGastado: state.somaGastado,
              contadorId: state.contadorId,
              diceCount,
              nota,
            };
          },
        },
        {
          action: "cancel",
          label: game.i18n.localize("BROKEN_TALES.RollDialog.Cancelar"),
          icon: "fas fa-times",
        },
      ],
    });

    if (!result || result === "cancel") return null;

    const executed = await BrokenTalesRoller.executeTest(actor, result);
    if (!executed) return null;

    await BrokenTalesChat.postTestResult(actor, executed);
    return executed;
  }

  /* -------------------------------------------- */
  /*  Diálogo Guiado de Interludio                */
  /* -------------------------------------------- */

  static async openInterludioDialog(actor) {
    const marcados = actor.descriptoresMarcados.map((d) => ({ id: d.id, name: d.name }));
    const heridasCurables = actor.heridas
      .filter((h) => !h.system.agravada)
      .map((h) => ({ id: h.id, name: h.name, tipo: h.system.tipo }));
    const descriptoresSinEspec = actor.descriptores
      .filter((d) => !d.system.especializacion)
      .map((d) => ({ id: d.id, name: d.name }));

    const pxActual = Number(actor.system.px ?? 0);
    const somaActual = Number(actor.system.soma.value ?? 0);
    const somaMax = Number(actor.system.soma.max ?? 6);

    const content = await renderTemplate("systems/broken-tales/templates/dialogs/interludio.hbs", {
      actorName: actor.name,
      marcados,
      hasMarcados: marcados.length > 0,
      marcadosCount: marcados.length,
      heridasCurables,
      hasHeridasCurables: heridasCurables.length > 0,
      descriptoresSinEspec,
      hasDescriptoresSinEspec: descriptoresSinEspec.length > 0,
      pxActual,
      pxTrasMarcas: pxActual + marcados.length,
      somaActual,
      somaMax,
    });

    const data = await DialogV2.wait({
      window: {
        title: `${game.i18n.localize("BROKEN_TALES.Interludio.Title")} — ${actor.name}`,
        icon: "fas fa-campground",
      },
      position: { width: 560 },
      classes: ["broken-tales", "bt-dialog", "bt-interludio-dialog"],
      content,
      render: (_event, dialog) => {
        const root = dialog.element;

        const updateInterludioPreview = () => {
          const convertMarks = root.querySelector('[name="convertirMarcas"]')?.checked ?? false;
          const totalPX = pxActual + (convertMarks ? marcados.length : 0);

          const extraSoma = Math.max(0, Number(root.querySelector('[name="pxSoma"]')?.value ?? 0));
          const freeChoice = root.querySelector('[name="descansoGratuito"]:checked')?.value ?? "soma";
          const freeWoundId = root.querySelector('[name="heridaGratuitaId"]')?.value ?? "";
          const pxHeridaVal = root.querySelector('[name="pxHeridaId"]')?.value ?? "";
          const extraHerida = Boolean(
            pxHeridaVal && !(freeChoice === "herida" && pxHeridaVal === freeWoundId)
          );
          const specId = root.querySelector('[name="pxEspecId"]')?.value ?? "";
          const buyDon = root.querySelector('[name="pxComprarDon"]')?.checked ?? false;

          const spent = extraSoma + (extraHerida ? 1 : 0) + (specId ? 1 : 0) + (buyDon ? 1 : 0);
          const remaining = totalPX - spent;

          const availEl = root.querySelector("[data-px-available]");
          if (availEl) availEl.textContent = String(totalPX);

          const remEl = root.querySelector("[data-px-remaining]");
          if (remEl) {
            remEl.textContent = String(remaining);
            remEl.classList.toggle("is-negative", remaining < 0);
          }

          const donFields = root.querySelector("[data-don-escenario-fields]");
          if (donFields) donFields.hidden = !buyDon;

          const freeWoundSelect = root.querySelector("[data-free-wound-wrap]");
          if (freeWoundSelect) freeWoundSelect.hidden = freeChoice !== "herida";
        };

        root.addEventListener("change", updateInterludioPreview);
        root.addEventListener("input", updateInterludioPreview);
        updateInterludioPreview();
      },
      buttons: [
        {
          action: "apply",
          label: game.i18n.localize("BROKEN_TALES.Interludio.Aplicar"),
          icon: "fas fa-check",
          default: true,
          callback: (_event, _button, dialog) => {
            const root = dialog.element;
            const convertirMarcas = root.querySelector('[name="convertirMarcas"]')?.checked ?? false;
            const descansoGratuito = root.querySelector('[name="descansoGratuito"]:checked')?.value ?? "soma";
            const heridaGratuitaId = root.querySelector('[name="heridaGratuitaId"]')?.value ?? "";
            const pxSoma = Math.max(0, Number(root.querySelector('[name="pxSoma"]')?.value ?? 0));
            const pxHeridaRaw = root.querySelector('[name="pxHeridaId"]')?.value ?? "";
            const pxHeridaId =
              descansoGratuito === "herida" && pxHeridaRaw === heridaGratuitaId ? "" : pxHeridaRaw;
            const pxEspecId = root.querySelector('[name="pxEspecId"]')?.value ?? "";
            const pxComprarDon = root.querySelector('[name="pxComprarDon"]')?.checked ?? false;
            const donNombre = root.querySelector('[name="donEscenarioNombre"]')?.value?.trim() ?? "";
            const donDesc = root.querySelector('[name="donEscenarioDesc"]')?.value?.trim() ?? "";

            const totalPX = pxActual + (convertirMarcas ? marcados.length : 0);
            const spent =
              pxSoma +
              (pxHeridaId ? 1 : 0) +
              (pxEspecId ? 1 : 0) +
              (pxComprarDon ? 1 : 0);

            if (spent > totalPX) {
              ui.notifications.error(game.i18n.localize("BROKEN_TALES.Notifications.SinPX"));
              return false;
            }

            return {
              convertirMarcas,
              descansoGratuito,
              heridaGratuitaId,
              pxSoma,
              pxHeridaId,
              pxEspecId,
              pxComprarDon,
              donNombre,
              donDesc,
              pxGanados: convertirMarcas ? marcados.length : 0,
              pxGastados: spent,
              pxFinal: totalPX - spent,
            };
          },
        },
        {
          action: "cancel",
          label: game.i18n.localize("BROKEN_TALES.Interludio.Cancelar"),
          icon: "fas fa-times",
        },
      ],
    });

    if (!data || data === "cancel") return null;

    const actionsLog = [];

    // 1. Convertir marcas de "Érase una vez..." en PX y desmarcar
    if (data.convertirMarcas && marcados.length > 0) {
      await actor.updateEmbeddedDocuments(
        "Item",
        marcados.map((m) => ({ _id: m.id, "system.marcado": false }))
      );
      actionsLog.push(`Descriptores marcados convertidos en +${marcados.length} PX.`);
    }

    // 2. Recuperación gratuita + PX extra en Soma/Heridas
    let somaGain = 0;
    const heridasToDelete = new Set();

    if (data.descansoGratuito === "soma") {
      somaGain += 2;
      actionsLog.push("Descanso gratuito: recupera +2 Soma.");
    } else if (data.descansoGratuito === "herida" && data.heridaGratuitaId) {
      const w = actor.items.get(data.heridaGratuitaId);
      if (w) {
        heridasToDelete.add(w.id);
        actionsLog.push(`Descanso gratuito: cura la Herida «${w.name}».`);
      }
    }

    if (data.pxSoma > 0) {
      somaGain += data.pxSoma * 2;
      actionsLog.push(`Gasta ${data.pxSoma} PX para recuperar +${data.pxSoma * 2} Soma.`);
    }

    if (data.pxHeridaId && !heridasToDelete.has(data.pxHeridaId)) {
      const w = actor.items.get(data.pxHeridaId);
      if (w) {
        heridasToDelete.add(w.id);
        actionsLog.push(`Gasta 1 PX para curar la Herida «${w.name}».`);
      }
    }

    if (heridasToDelete.size > 0) {
      await actor.deleteEmbeddedDocuments("Item", Array.from(heridasToDelete));
    }

    if (data.pxEspecId) {
      const d = actor.items.get(data.pxEspecId);
      if (d) {
        await d.update({ "system.especializacion": true, "system.especializacionUsada": false });
        actionsLog.push(`Gasta 1 PX: «${d.name}» ahora es una Especialización (+1 Éxito la 1.ª vez por escena).`);
      }
    }

    if (data.pxComprarDon) {
      const donName = data.donNombre || "Don de escenario";
      await actor.createEmbeddedDocuments("Item", [
        {
          name: donName,
          type: "don",
          img: BROKEN_TALES.DEFAULT_ICONS.Item.don,
          system: {
            categoria: "escenario",
            costeSoma: 0,
            descripcion: data.donDesc ? `<p>${data.donDesc}</p>` : "",
          },
        },
      ]);
      actionsLog.push(`Gasta 1 PX: obtiene el Don de escenario «${donName}».`);
    }

    const nextSoma = Math.min(somaMax, somaActual + somaGain);
    await actor.update({
      "system.soma.value": nextSoma,
      "system.px": data.pxFinal,
    });

    await BrokenTalesChat.postInterludioCard(actor, {
      actionsLog,
      somaFinal: nextSoma,
      somaMax,
      pxFinal: data.pxFinal,
    });

    ui.notifications.info(
      game.i18n.format("BROKEN_TALES.Notifications.InterludioCompletado", { name: actor.name })
    );

    return data;
  }

  /* -------------------------------------------- */
  /*  Asistente de Creación de Aldeano (El Pueblo)*/
  /* -------------------------------------------- */

  static async openVillagerWizard(actor) {
    const d6 = () => Math.floor(Math.random() * 6) + 1;

    const rollExtraPossessions = (count) => {
      const picked = new Set();
      let guard = 0;
      while (picked.size < count && guard < 40) {
        guard++;
        picked.add(lookupTable2d6(VILLAGE_POSSESSIONS_TABLE, d6(), d6()));
      }
      return Array.from(picked);
    };

    const initialAge =
      VILLAGE_AGES.find((a) => a.key === actor.system.edadGrupo) ?? VILLAGE_AGES[2];
    const initialRole =
      VILLAGE_ROLES.find((r) => r.code === actor.system.rolCodigo) ?? VILLAGE_ROLES[0];

    const state = {
      ageKey: initialAge.key,
      roleCode: initialRole.code,
      contactIdx: 0,
      bondIdx: 0,
      features: `${lookupTable2d6(VILLAGE_FEATURES, d6(), d6())} / ${lookupTable2d6(VILLAGE_FEATURES, d6(), d6())}`,
      extraPossessions: rollExtraPossessions(initialAge.posesionesExtra),
      selectedGiftKeys: new Set(["role"]),
    };

    const content = await renderTemplate("systems/broken-tales/templates/dialogs/villager-wizard.hbs", {
      ages: VILLAGE_AGES,
      roles: VILLAGE_ROLES,
    });

    const result = await DialogV2.wait({
      window: {
        title: `Creación de Aldeano — ${actor.name}`,
        icon: "fas fa-wand-magic-sparkles",
      },
      position: { width: 600 },
      classes: ["broken-tales", "bt-dialog", "bt-test-dialog", "bt-wizard-dialog"],
      content,
      render: (_event, dialog) => {
        const root = dialog.element;
        const ageSel = root.querySelector("[data-wiz-age]");
        const roleSel = root.querySelector("[data-wiz-role]");
        const contactSel = root.querySelector("[data-wiz-contact]");
        const bondSel = root.querySelector("[data-wiz-bond]");
        const featInput = root.querySelector("[data-wiz-features]");
        const ageStatsEl = root.querySelector("[data-wiz-age-stats]");
        const roleSummaryEl = root.querySelector("[data-wiz-role-summary]");
        const possEl = root.querySelector("[data-wiz-possessions]");
        const giftsEl = root.querySelector("[data-wiz-gifts]");
        const giftsCountEl = root.querySelector("[data-wiz-gifts-count]");

        const getAge = () => VILLAGE_AGES.find((a) => a.key === state.ageKey) ?? VILLAGE_AGES[2];
        const getRole = () => VILLAGE_ROLES.find((r) => r.code === state.roleCode) ?? VILLAGE_ROLES[0];

        const syncWizard = () => {
          const age = getAge();
          const role = getRole();

          if (ageSel) ageSel.value = age.key;
          if (roleSel) roleSel.value = role.code;
          if (featInput) featInput.value = state.features;

          if (ageStatsEl) {
            ageStatsEl.innerHTML = `
              <span>Heridas: <strong>${age.heridas}</strong></span>
              <span>Soma: <strong>${age.soma}</strong></span>
              <span>Dones: <strong>${age.dones}</strong></span>
              <span>Posesiones: <strong>+${age.posesionesExtra}</strong></span>
            `;
          }

          if (roleSummaryEl) {
            roleSummaryEl.textContent = role.summary;
          }

          if (contactSel) {
            contactSel.innerHTML = role.contacts
              .map((c, idx) => `<option value="${idx}" ${idx === state.contactIdx ? "selected" : ""}>${idx * 2 + 1}–${idx * 2 + 2}: ${c}</option>`)
              .join("");
          }

          if (bondSel) {
            bondSel.innerHTML = role.bonds
              .map((b, idx) => `<option value="${idx}" ${idx === state.bondIdx ? "selected" : ""}>${idx * 2 + 1}–${idx * 2 + 2}: ${b.replace(/<[^>]*>/g, "")}</option>`)
              .join("");
          }

          const hasSavings = state.selectedGiftKeys.has("ahorros");
          const neededExtras = age.posesionesExtra + (hasSavings ? 2 : 0);
          while (state.extraPossessions.length < neededExtras) {
            const candidate = lookupTable2d6(VILLAGE_POSSESSIONS_TABLE, d6(), d6());
            if (!state.extraPossessions.includes(candidate)) state.extraPossessions.push(candidate);
            else break;
          }
          if (state.extraPossessions.length > neededExtras) {
            state.extraPossessions = state.extraPossessions.slice(0, neededExtras);
          }

          if (possEl) {
            const roleItems = role.possessions.map((p) => `<span class="bt-wiz-chip">${p}</span>`).join("");
            const extraItems = state.extraPossessions
              .map((p) => `<span class="bt-wiz-chip is-extra">+ ${p}</span>`)
              .join("");
            possEl.innerHTML = roleItems + extraItems;
          }

          if (giftsCountEl) {
            giftsCountEl.textContent = `${state.selectedGiftKeys.size} / ${age.dones} recomendados`;
            giftsCountEl.classList.toggle("is-boosted", state.selectedGiftKeys.size === age.dones);
          }

          if (giftsEl) {
            const roleGiftChecked = state.selectedGiftKeys.has("role") ? "checked" : "";
            const roleGiftHtml = `
              <label class="bt-wiz-gift-item is-role">
                <input type="checkbox" data-wiz-gift="role" ${roleGiftChecked} />
                <div>
                  <strong>${role.gift.name} <em>(Rol)</em></strong>
                  <small>${role.gift.costeSomaNota || ""}</small>
                </div>
              </label>
            `;
            const genericHtml = VILLAGE_GENERIC_GIFTS.map((g) => {
              const chk = state.selectedGiftKeys.has(g.id) ? "checked" : "";
              return `
                <label class="bt-wiz-gift-item" data-tooltip="${g.descripcion.replace(/<[^>]*>/g, "")}">
                  <input type="checkbox" data-wiz-gift="${g.id}" ${chk} />
                  <div>
                    <strong>${g.name}</strong>
                    <small>${g.costeSomaNota || ""}</small>
                  </div>
                </label>
              `;
            }).join("");
            giftsEl.innerHTML = roleGiftHtml + genericHtml;
          }
        };

        root.addEventListener("change", (ev) => {
          if (ev.target.matches("[data-wiz-age]")) {
            state.ageKey = ev.target.value;
            const age = getAge();
            state.extraPossessions = rollExtraPossessions(age.posesionesExtra);
            syncWizard();
          } else if (ev.target.matches("[data-wiz-role]")) {
            state.roleCode = ev.target.value;
            state.contactIdx = 0;
            state.bondIdx = 0;
            syncWizard();
          } else if (ev.target.matches("[data-wiz-contact]")) {
            state.contactIdx = Number(ev.target.value);
          } else if (ev.target.matches("[data-wiz-bond]")) {
            state.bondIdx = Number(ev.target.value);
          } else if (ev.target.matches("[data-wiz-gift]")) {
            const key = ev.target.dataset.wizGift;
            if (ev.target.checked) state.selectedGiftKeys.add(key);
            else state.selectedGiftKeys.delete(key);
            syncWizard();
          }
        });

        root.addEventListener("input", (ev) => {
          if (ev.target.matches("[data-wiz-features]")) {
            state.features = ev.target.value;
          }
        });

        root.addEventListener("click", (ev) => {
          const rollBtn = ev.target.closest("[data-wiz-roll]");
          if (!rollBtn) return;
          const kind = rollBtn.dataset.wizRoll;

          if (kind === "all" || kind === "age") {
            const rolledAge = lookupAgeByDie(d6());
            state.ageKey = rolledAge.key;
          }
          if (kind === "all" || kind === "role") {
            const rolledRole = lookupRoleByDice(d6(), d6());
            state.roleCode = rolledRole.code;
          }
          if (kind === "all" || kind === "contact") {
            state.contactIdx = Math.floor(Math.random() * 3);
          }
          if (kind === "all" || kind === "bond") {
            state.bondIdx = Math.floor(Math.random() * 3);
          }
          if (kind === "all" || kind === "features") {
            const f1 = lookupTable2d6(VILLAGE_FEATURES, d6(), d6());
            let f2 = lookupTable2d6(VILLAGE_FEATURES, d6(), d6());
            if (f2 === f1) f2 = lookupTable2d6(VILLAGE_FEATURES, d6(), d6());
            state.features = `${f1} · ${f2}`;
          }
          if (kind === "all") {
            const age = getAge();
            state.selectedGiftKeys = new Set(["role"]);
            if (age.dones >= 2) {
              const randGeneric = VILLAGE_GENERIC_GIFTS[Math.floor(Math.random() * VILLAGE_GENERIC_GIFTS.length)];
              state.selectedGiftKeys.add(randGeneric.id);
            }
          }
          if (kind === "all" || kind === "possessions" || kind === "age") {
            const age = getAge();
            const bonus = state.selectedGiftKeys.has("ahorros") ? 2 : 0;
            state.extraPossessions = rollExtraPossessions(age.posesionesExtra + bonus);
          }

          syncWizard();
        });

        syncWizard();
      },
      buttons: [
        {
          action: "apply",
          label: "Aplicar a la Ficha",
          icon: "fas fa-check",
          default: true,
          callback: (_event, _button, dialog) => {
            const root = dialog.element;
            const replaceItems = root.querySelector("[data-wiz-replace]")?.checked ?? true;
            return {
              age: VILLAGE_AGES.find((a) => a.key === state.ageKey) ?? VILLAGE_AGES[2],
              role: VILLAGE_ROLES.find((r) => r.code === state.roleCode) ?? VILLAGE_ROLES[0],
              contactIdx: state.contactIdx,
              bondIdx: state.bondIdx,
              features: state.features,
              extraPossessions: [...state.extraPossessions],
              selectedGiftKeys: Array.from(state.selectedGiftKeys),
              replaceItems,
            };
          },
        },
        {
          action: "cancel",
          label: "Cancelar",
          icon: "fas fa-times",
        },
      ],
    });

    if (!result || result === "cancel") return null;

    const { age, role, contactIdx, bondIdx, features, extraPossessions, selectedGiftKeys, replaceItems } = result;
    const hasAccustomed = selectedGiftKeys.includes("acostumbrado-al-horror");
    const somaMax = Math.max(1, age.soma + (hasAccustomed ? -1 : 0));

    await actor.update({
      "system.edadGrupo": age.key,
      "system.edadTexto": age.label,
      "system.rol": role.name,
      "system.rolCodigo": role.code,
      "system.heridasMax": age.heridas,
      "system.soma.value": somaMax,
      "system.soma.max": somaMax,
      "system.contactoCuentos": role.contacts[contactIdx] ?? "",
      "system.rasgosDistintivos": features,
      "system.vinculo": (role.bonds[bondIdx] ?? "").replace(/<[^>]*>/g, ""),
      "system.palabrasClave": role.keywords,
      "system.resumen": `<p>${role.summary}</p>`,
    });

    if (replaceItems) {
      const toDelete = actor.items
        .filter((i) => ["descriptor", "don", "equipo"].includes(i.type))
        .map((i) => i.id);
      if (toDelete.length) {
        await actor.deleteEmbeddedDocuments("Item", toDelete);
      }
    }

    const itemsToCreate = [
      {
        name: `Pasado — ${role.name}`,
        type: "descriptor",
        img: BROKEN_TALES.DEFAULT_ICONS.Item.descriptor,
        system: {
          categoria: "principal",
          descripcion: `<p><em>Edita este descriptor con tu pasado oscuro, tu contacto con los Cuentos Rotos y una desventaja.</em></p><p><strong>Palabras clave:</strong> ${role.keywords}</p>`,
        },
      },
      {
        name: `Lucha contra la Oscuridad`,
        type: "descriptor",
        img: BROKEN_TALES.DEFAULT_ICONS.Item.descriptor,
        system: {
          categoria: "principal",
          descripcion: `<p><em>Edita este descriptor con cómo combates a los Cuentos Rotos, qué te une al grupo y su desventaja.</em></p>`,
        },
      },
    ];

    if (selectedGiftKeys.includes("role")) {
      itemsToCreate.push({
        name: role.gift.name,
        type: "don",
        img: BROKEN_TALES.DEFAULT_ICONS.Item.don,
        system: {
          categoria: "don",
          costeSoma: role.gift.costeSoma ?? 0,
          costeSomaNota: role.gift.costeSomaNota ?? "",
          incrementoEspecial: role.gift.incrementoEspecial ?? "",
          descripcion: role.gift.descripcion,
        },
      });
    }

    for (const key of selectedGiftKeys) {
      if (key === "role") continue;
      const g = VILLAGE_GENERIC_GIFTS.find((x) => x.id === key);
      if (!g) continue;
      itemsToCreate.push({
        name: g.name,
        type: "don",
        img: BROKEN_TALES.DEFAULT_ICONS.Item.don,
        system: {
          categoria: "don",
          costeSoma: g.costeSoma ?? 0,
          costeSomaNota: g.costeSomaNota ?? "",
          incrementoEspecial: g.incrementoEspecial ?? "",
          descripcion: g.descripcion,
        },
      });
    }

    for (const p of [...role.possessions, ...extraPossessions]) {
      itemsToCreate.push({
        name: p,
        type: "equipo",
        img: BROKEN_TALES.DEFAULT_ICONS.Item.equipo,
        system: {
          categoria: "equipo",
          cantidad: 1,
          descripcion: "",
        },
      });
    }

    await actor.createEmbeddedDocuments("Item", itemsToCreate);
    ui.notifications.info(`Aldeano «${actor.name}» generado como ${role.name} (${age.label}).`);
    return result;
  }
}
