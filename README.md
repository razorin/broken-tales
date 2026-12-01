# Broken Tales — Sistema nativo para Foundry VTT v14

Sistema nativo de **Broken Tales** (*Monad Echo*, creado por *The World Anvil*) para **Foundry VTT v14** (compatible con v13+), diseñado con la estética gótica oscura y carmesí oficial.

## Instalación en Foundry VTT

1. Abre Foundry VTT y ve a **Sistemas de juego (Game Systems)** → **Instalar sistema (Install System)**.
2. Pega la siguiente **URL de manifiesto (Manifest URL)** en la parte inferior y pulsa **Instalar**:

```text
https://github.com/razorin/broken-tales/releases/latest/download/system.json
```

---

## Características principales

- **3 tipos de Actor nativos (`TypeDataModel` + `ApplicationV2`)**:
  - **Cazador (`cazador`)**: ficha de 3 pestañas (*Hoja del Cazador*, *Punto de libro* y *Biografía*), medallones circulares de **Soma** y **PX**, casillas circulares de **«Érase una vez...»**, **Ego Oscuro** (activación rápida o autoinfligiendo 1 Herida), **Heridas** (1, 2, 3 + Herida adicional), **Contadores** y **Equipo**.
  - **Aldeano (`aldeano` — *El Pueblo / The Village*)**: ficha propia sin Ego Oscuro, 2 Descriptores, límite de Heridas según Edad, regla **El Horror de los Cuentos Rotos (+1 NO)** integrada en el asistente de pruebas (respetando *Acostumbrado al Horror*), y **Asistente interactivo de creación** con todas las tablas de *The Broken Ones* traducidas al español (4 Edades, 21 Roles `11`–`66`, 36 Rasgos distintivos, 36 Posesiones extra, 10 Dones genéricos, Contactos y Vínculos).
  - **PNJ / Presencia Oscura (`pnj`)**: ficha para el Narrador con categoría (*Menor*, *Principal*, *Presencia Oscura*, *Amenaza*), presets de Nivel de Oposición (3 / 5 / 7), Heridas máximas, Objetivo, Cuento de origen, Descriptores, Dones y Contadores embebibles.
- **6 tipos de Ítem normalizados y arrastrables**:
  - `descriptor` · `don` · `egoOscuro` · `equipo` · `herida` · `contador`
- **Asistente interactivo de tiradas (*Monad Echo*)**:
  - Selección manual de **Nivel de Oposición** (Fácil 3, Intermedio 5, Difícil 7 o ajuste libre), interruptor **Posición / Defensa**, selección clicable de Descriptores, gasto automático de **Soma**, modificadores y **3 tarjetas de apuesta** (*Triunfo con coste*, *Triunfo*, *Triunfo con incremento*) con probabilidades en vivo y soporte de **0 dados (éxito automático)**.
- **Tarjetas de chat y soporte 3D para *Dice So Nice!***:
  - Dado personalizado `db` (*BrokenTalesDie*) con textura carmesí y símbolo del **Lobo** en el `1` (Fracaso) y desglose condicional de ajustes de la tirada con tooltips de Descriptores.
- **Diálogo guiado de Interludio**:
  - Conversión de Descriptores marcados en PX, recuperación gratuita (curar 1 Herida o +2 Soma) y gasto de PX.
- **6 Compendios listos para jugar** (organizados en 2 carpetas):
  - **Cazadores Pregenerados (Libro Básico)**: 14 Cazadores oficiales con retratos e ítems embebidos.
  - **Cazadores — The Broken Ones**: 13 Cazadores adicionales con retratos, contadores e ítems embebidos.
  - **Tesoros de la Orden**: 17 reliquias y objetos mágicos ilustrados y traducidos al español.
  - **Dones de Aldeano (El Pueblo)**: 31 dones (10 genéricos + 21 de rol).
  - **Presencias Oscuras**: 23 Presencias Oscuras y acompañantes (Libro Básico + *The Broken Ones*).
  - **PNJs de Escenarios**: 56 PNJs principales y enemigos emblemáticos de ambos libros.

---

## Desarrollo y GitFlow

Este repositorio sigue **GitFlow**:

- `main`: rama estable de producción; cada release se etiqueta como `vX.Y.Z`.
- `develop`: rama de integración continua donde se fusionan las ramas `feature/*` y `fix/*`.
- **CI automático (`.github/workflows/ci.yml`)**: valida la sintaxis JavaScript (`node --check`) y ejecuta la suite de pruebas (`node --test`) en cada `push` y Pull Request sobre `main` y `develop`.
- **Releases automáticos para Foundry (`.github/workflows/release.yml`)**: al publicar un tag `vX.Y.Z` en `main`, GitHub Actions actualiza la versión y URL de descarga en `system.json`, empaqueta `broken-tales.zip` y publica la GitHub Release con `system.json` y `broken-tales.zip` listos para instalar desde Foundry VTT.

### Recompilar compendios y ejecutar pruebas en local

> Cierra Foundry VTT antes de recompilar los compendios LevelDB para liberar los archivos `LOCK`.

```powershell
node tools/build-packs.mjs
node --test tests/broken-tales.test.mjs
```
