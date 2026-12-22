# RCD Clinic — Landing (memoria del proyecto)

Si abres una sesión nueva de Claude Code aquí, **empieza leyendo esto**.

## Qué es

Landing de **una sola página** para **RCD Clinic (Readapta con Dani)**: fisioterapia online
para **runners/corredores** con tendinopatías. Objetivo: que un corredor con dolor de tendón
entienda el método y contacte (WhatsApp/Instagram/formulario).

**Proyecto independiente y autocontenido.** No forma parte de ningún otro proyecto ni repo.

## Stack

- **Estático**: HTML5 + CSS moderno (variables CSS) + JavaScript vanilla. **Sin framework, sin build.**
- Se despliega subiendo la carpeta a cualquier hosting estático (Netlify, Vercel, GitHub Pages…).

## Estructura de la página (en `index.html`)

1. **Hero** — "Vuelve a correr sin dolor" sobre foto a pantalla completa (entrada escalonada al cargar).
   - Debajo, **franja de garantías** (plan adaptado · seguimiento 1:1 · largo plazo).
2. **¿Funciona?** — banda que responde a la duda de la fisio online.
3. **Qué hago** — el método en **3 pasos** (filas con número grande, no tarjetas) (educación en dolor · ejercicio terapéutico · seguimiento).
4. **Sobre Dani** — foto + texto ("soy experto en corredores").
5. **5 pilares** — el enfoque (título fijo a la izquierda + lista con divisores).
6. **Cita** a pantalla completa.
7. **Planes** — 3 tarjetas (¿Encajas en RCD? · Readaptación Completa · Vuelta a Competir).
8. **Contacto** — WhatsApp + Instagram + formulario (el formulario abre WhatsApp con el mensaje).

## Marca

- **Fuente de verdad: manual de marca en Canva** ("MANUAL DE MARCA", pág. 04 tipografías y 05 paleta).
- **Paleta (sin añadir tonos nuevos):** negro `#000000`, blanco hueso `#FFFBE8` (texto), gris `#F1F1F1`
  (superficies = gris con transparencia sobre negro), **rojo coral `#FF3434`** como eje y verde menta
  `#E9FFB9` **muy puntual**. Variables al inicio de `styles.css` (`:root`).
- **Tipografías del manual:** Pragmatica (títulos Bold en mayúsculas, texto Regular) y Stavok Groteske
  (subtítulos con interletrado amplio y números). Son de pago: en la web se usan **Geist** (por Pragmatica)
  y **Outfit** (por Stavok), autoalojadas en `fonts/` (OFL). Si se consiguen las licencias web, añadir su
  `@font-face` en `styles.css`: ya van primeras en `--font` y `--font-accent`.
- Radios: botones en píldora, superficies 16px, inputs 14px.
- El logo es un **destello/estrella SVG** hecho a mano como marcador, hasta tener el logo oficial.

## Contacto real (ya en la web)

- WhatsApp: **+34 684 78 00 66**
- Instagram: **@readaptacondani**

## Pendiente / ideas

- Poner el **dominio real** en el SEO (ahora `rcdclinic.com` de ejemplo): `index.html`
  (canonical/Open Graph/Twitter/datos estructurados), `robots.txt`, `sitemap.xml`.
- Sustituir **logo oficial** y **tipografía oficial** cuando estén disponibles.
- Posible **sección de FAQ** (buena para SEO: "¿funciona la fisio online?", "¿cuánto tarda una
  tendinopatía?"…).
- Foto de Dani (`img/dani.jpg`) ya lleva difuminada la marca de la otra clínica del fondo y del polo.

## SEO ya hecho

Título, meta description, Open Graph/Twitter, datos estructurados Schema.org (`MedicalBusiness`),
`robots.txt` y `sitemap.xml`. Keyword objetivo: **"fisio online para runners"**.

## Skills del proyecto

- **`emil-design-eng`** (`.claude/skills/emil-design-eng/`): filosofía de diseño e interacción de
  Emil Kowalski (animaciones, easing, estados de botones, detalles de pulido). Úsala al tocar
  estilos, animaciones o interacciones de la landing. Fuente: github.com/emilkowalski/skills (MIT).
- **`review-animations`**: revisión estricta de animaciones (tabla Antes/Después/Por qué + veredicto).
- **`mobile-native`**: detalles para que la web se sienta nativa en el móvil (hover pegado, flash al tocar, zoom en inputs…).
- **`find-animation-opportunities`**: dónde añadir movimiento y dónde no (solo propone, no toca código).

Todas vienen de github.com/emilkowalski/skills (MIT) y llevan su `LICENSE`.

- **`design-taste-frontend`** (`.claude/skills/taste-skill/`): la "Taste Skill" anti-plantilla para landings
  (github.com/Leonxlnx/taste-skill, MIT). Úsala para criticar/rediseñar layout, tipografía, color y copy.
  **Cómo aplicarla aquí:**
  - Su stack por defecto (React/Next/Tailwind/Motion) **no aplica**: este proyecto es HTML/CSS/JS sin build.
  - En **animación mandan las reglas de Emil** (arriba). Ignora su `transition: all 0.3s` de ejemplo.
  - Marca y contenido reales (colores `#FF3434`/`#E9FFB9`, tema oscuro, textos de Dani, logo) no se cambian
    sin que Dani lo pida: trátalo como "redesign - preserve" (su sección 11).

- **`impeccable`** (`.claude/skills/impeccable/`, github.com/pbakaus/impeccable, Apache 2.0): skill de
  diseño con 24 comandos (`/impeccable init`, `critique`, `audit`, `polish`, `typeset`…) + 4 subagentes
  (`.claude/agents/impeccable-*.md`) + hooks en `.claude/settings.json` que analizan cada edición de UI
  y hacen una pasada completa al terminar. El motor se descarga solo la primera vez (verificado por SHA-256)
  a `~/.impeccable/bin/`; no va en el repo. Pendiente: `/impeccable init` para crear `PRODUCT.md`.
  **El manual de marca de Canva manda sobre sus reglas** (negro `#000000`, estrella de 4 puntas, paleta cerrada).

### Convenciones de movimiento (tras la revisión con las skills de Emil)

- Curvas en `:root`: `--ease` (ease-out fuerte `0.23,1,0.32,1`) y `--ease-in-out`. No usar `ease-in`.
- Duraciones de UI ≤ 200ms (pulsación 160ms). Animar solo `transform` y `opacity` (+ colores).
- Todo `:hover` va dentro de `@media (hover: hover) and (pointer: fine)`.
- Botones: `:active { transform: scale(0.97) }`. `prefers-reduced-motion` quita desplazamientos pero mantiene color/opacidad.

## App de pacientes (en construcción)

Carpeta `app/`: app propia para sustituir las hojas de Google del curso (PhysiOne). Lee `app/README.md`
antes de tocarla: tiene el análisis del sistema actual, las decisiones tomadas con Dani y lo pendiente.
Datos de pacientes reales: nunca en el repo; para pruebas, solo el paciente «RICARDO».

### Recordar a Dani al empezar la conversación (pedido el 20/12/2026)

En el primer mensaje de la próxima conversación, antes de nada, recuérdale estas dos cosas y pregúntale si ya las ha
hecho. Cuando confirme que una está hecha, bórrala de esta lista.

1. **Pegar el motor nuevo (1.17.0)** en Apps Script: trae el texto nuevo del correo («Ábrelo desde el icono de RCD…»), la dificultad de la sesión, el cardio por series/tirada
   y la sincronización con Google Calendar. Comprobar la versión en la URL del motor (`/exec` devuelve `version`).
   Pasos: abrir el `Code.gs` en raw de la rama `claude/beautiful-brown-d4d5t4` → copiar todo → script.google.com
   (cuenta info@rcdclinic.com) → «Código.gs» → pegar → «Guardar» → «Implementar» › «Gestionar implementaciones» › ✏️ ›
   «Nueva versión» › «Implementar». Luego ejecutar `activarCalendario` una vez y compartir «RCD · Tareas» con su Gmail.
2. **Borrar el proyecto de Netlify** (la app ya va en Cloudflare). Antes: Panel › Ajustes › «Dirección de la app para
   pacientes» = `https://app.rcdclinic.com`. Después: quitar del repo `app/web/netlify.toml` y `app/web/netlify/`
   y actualizar las menciones a Netlify en `app/README.md` y `app/web/js/panel.js`.
