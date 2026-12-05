---
name: Registro de autos AGP
description: Estándar visual AGP (UI-AGP-001) aplicado a la app de patio · el acabado de LoroAPI en azul AGP, sobre la escena desenfocada del patio de vehículos.
colors:
  brand: "#1f78f0"
  brand-strong: "#1746c9"
  brand-deep: "#12358f"
  brand-foreground: "#ffffff"
  sidebar-navy: "#0d2a66"
  bg: "#f4f7fb"
  bg-2: "#edf2f9"
  surface: "#ffffff"
  surface-2: "#f7f9fd"
  ink: "#0f2240"
  fg: "#2d3b52"
  fg-muted: "#5d6f8c"
  fg-faint: "#8796ae"
  border: "rgba(15, 34, 64, 0.10)"
  border-soft: "rgba(15, 34, 64, 0.06)"
  border-strong: "rgba(15, 34, 64, 0.16)"
  success: "#079455"
  success-bg: "rgba(7, 148, 85, 0.12)"
  success-fg: "#05603a"
  warning: "#f79009"
  warning-bg: "rgba(247, 144, 9, 0.13)"
  warning-fg: "#b45309"
  danger: "#f04438"
  danger-bg: "rgba(240, 68, 56, 0.12)"
  danger-fg: "#d92d20"
typography:
  display:
    fontFamily: "\"Baloo 2\", ui-rounded, system-ui, sans-serif"
    fontSize: "clamp(30px, 3.4vw, 44px)"
    fontWeight: 800
    lineHeight: 1.02
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "\"Baloo 2\", ui-rounded, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Nunito, ui-sans-serif, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.55
  small:
    fontFamily: "Nunito, ui-sans-serif, system-ui, sans-serif"
    fontSize: "12.5px"
    fontWeight: 600
    lineHeight: 1.45
  mono:
    fontFamily: "\"JetBrains Mono\", ui-monospace, monospace"
    fontSize: "12.5px"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  xs: "6px"
  sm: "10px"
  md: "14px"
  lg: "20px"
  xl: "28px"
  pill: "999px"
components:
  button-primary:
    backgroundColor: "{colors.brand}"
    textColor: "{colors.brand-foreground}"
    rounded: "{rounded.md}"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "44px"
  card-glass:
    rounded: "{rounded.lg}"
  modal:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.xl}"
  topbar-mobile:
    backgroundColor: "rgba(10, 34, 92, 0.82)"
    textColor: "{colors.brand-foreground}"
  toast:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.brand-foreground}"
    rounded: "{rounded.md}"
---

# Design System: Registro de autos AGP

> Migrado al estándar visual AGP el 2026-11-15 (ticket UI-AGP-001). La referencia del sistema es Cotizaciones (`Cotizaciones/DESIGN.md` y `public/styles.css`); aquí solo se anota lo propio de esta app. Reemplaza el tema oscuro anterior ("mismo lenguaje que Actas de Reunión").

## Overview

**North Star: "El patio detrás del vidrio".** Una herramienta de inspección que se usa en el celular, de pie y muchas veces al sol. Detrás de todo va una sola foto del patio (bodegas azules y la flota), ya desenfocada; encima, el menú de vidrio azul noche y tarjetas de vidrio esmerilado blanco con tinta azul marino. Tema claro a propósito: se lee mejor bajo luz de día que el oscuro anterior.

Prioridades en este orden: 390 px, áreas de toque de 44 px, texto chico nunca por debajo de 11,5 px, contraste AA.

## Dónde vive cada cosa

- **Tokens:** `:root` de `src/app/globals.css` (idénticos a Cotizaciones).
- **Tailwind (`tailwind.config.ts`):** las vistas están escritas con utilidades. En lugar de reescribirlas, la escala `slate` es el neutro teñido de azul marino (900 = ink, 700 = fg, 500 = fg-muted), `blue` e `indigo` son la escala de la marca (500 = brand, 600 = brand-strong, 700 = brand-deep), `emerald/red/amber` en sus pasos usados son los semánticos de LoroAPI, y los radios y sombras solo tienen los pasos de LoroAPI.
- **Capa `.app-ui` (globals.css):** da el acabado sobre las utilidades: tarjetas de vidrio, primario en degradado, campos de 44 px con anillo, tablas, modales, tamaños mínimos de texto y de toque. Las páginas de impresión (`/acta/[id]`, `/imprimir-qr`) no llevan `.app-ui` y siguen siendo hoja blanca (solo heredan la escala teñida).
- **Fuentes:** `next/font/google` en `src/app/layout.tsx` (Baloo 2, Nunito, JetBrains Mono), autoalojadas: no dependen de la CSP ni de Google en tiempo de ejecución.
- **Escena:** `public/img/escena-panel.webp` (800 px, 6 KB), derivada de `public/entrada/img/flota.webp` con desenfoque. Sin costo de generación.
- **Menú:** `public/vendor/glass-sidebar.css` (kit glass-sidebar) + `src/components/Sidebar.tsx`, tinte `rgba(10, 34, 92, .74)`.

## Componentes

- **Tarjeta** (`bg-white border rounded-xl|2xl` dentro de `main`): vidrio blanco esmerilado, radio 20, sombra `--glass-sh`. El desenfoque va en `::before`, nunca en la tarjeta: un `backdrop-filter` en la tarjeta la convertiría en el bloque contenedor de los modales `fixed` que viven adentro (botiquín, caja de herramientas). La tarjeta anidada queda casi transparente y sin sombra.
- **Primario** (`bg-blue-600/500/700`, `bg-indigo-600`, y el botón final de la revisión mensual): degradado 150° de brand a brand-strong, `--sh-brand-sm`, sube 1 px al pasar el mouse.
- **Éxito / peligro sólidos** (OK, NOK, guardar botiquín): el mismo acabado en verde y rojo de LoroAPI.
- **Oscuro** (`bg-slate-800/900` en botones): degradado de tinta.
- **Bandas oscuras** (encabezado de modales `bg-[#0A2540]`, banda del asistente del tablero): vidrio azul noche, `--grad-noche`.
- **Campos:** 44 px mínimo (16 px de letra en táctil para que iOS no haga zoom), radio 14, borde fuerte; al enfocar, borde de marca y anillo de 3,5 px en `--ring`. Select con chevron propio.
- **Cabecera de vista:** el formato o la sección va en un badge de píldora con punto (no en un rótulo espaciado); título Baloo 2 800 con el énfasis en brand-strong.
- **Modales:** velo `rgba(15, 34, 64, .42)` con desenfoque, panel blanco sólido radio 28. Todos llevan `<FocoModal>` (`src/components/FocoModal.tsx`): `role="dialog"`, `aria-modal`, foco inicial adentro, foco atrapado con Tab, Esc cierra (solo el de más arriba) y el foco vuelve al botón que lo abrió.
- **Barra superior en celular (≤900 px):** vidrio azul noche, logo blanco redondo de 44 px, pestañas en píldora (activa en blanco con tinta), botón QR redondo en degradado de marca.
- **Toast:** tinta con punto de estado; el de error en `--danger-fg`.

## Do's and Don'ts

- **Do** dejar los lienzos de firma y de carrocería (`.lienzo-blanco`) en blanco puro y sin vidrio.
- **Do** usar `animation-fill-mode: backwards` (no `both`) en animaciones de entrada de contenedores: una animación retenida de transform u opacidad crea una pila propia y deja los modales debajo de la barra superior.
- **Don't** usar `--fg-faint` (`text-slate-400`) para texto de lectura; en `.app-ui` se reasigna a fg-muted.
- **Don't** poner `backdrop-filter`, `transform` ni `filter` en un ancestro de los modales.
- **Don't** introducir otro color de acción (el violeta de la revisión mensual pasó a la marca).
