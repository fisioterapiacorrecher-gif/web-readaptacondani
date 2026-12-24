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

Rediseño de diciembre de 2026: **bloques de color a pantalla completa** (hueso, coral, menta, gris, negro) y
letras enormes, siguiendo el carrusel "Cómo funciona ReadaptaConDani" de Canva. Cada idea se cuenta **una sola vez**.

1. **Portada**: "Tu tendón no necesita ~~reposo~~. Necesita un plan." (la palabra se tacha al cargar).
2. **Semáforo** (`#semaforo`): tres deslizadores de dolor, resultado verde/ámbar/rojo y WhatsApp con el resultado.
   Los límites están en `script.js` (`leerSemaforo`), **pendientes de que Dani los revise**.
3. **Método** (`#metodo`): escalera Entender, Calmar, Cargar, Correr. Une los antiguos 3 pasos y 5 pilares.
4. **La app** (`#app`): pestañas + móvil. Las pantallas son carteles hasta tener capturas reales (`img/app-*.jpg`).
5. **Una semana dentro** (`#semana`): carrusel de 7 días; la palabra grande es cómo se siente el paciente.
6. **Julia** (`#julia`): testimonio con su permiso (confirmado por Dani). Falta el enlace a su reel.
7. **Sobre mí** (`#sobre-dani`): historia y lesión de Dani. Falta su foto (`img/dani.jpg`).
8. **Programa ReadaptaConDani** (`#programa`): plan único que se adapta a cuatro situaciones.
9. **Preguntas** (`#preguntas`). 10. **Contacto** (`#contacto`): WhatsApp, Instagram y formulario.

Se dice **"seguimiento diario e individualizado"**, nunca "1:1". CTA único: **"Llamada gratuita"**.

## Marca

- **Fuente de verdad: manual de marca en Canva** ("MANUAL DE MARCA", pág. 04 tipografías y 05 paleta).
- **Paleta (sin añadir tonos nuevos):** negro `#000000`, blanco hueso `#FFFBE8` (texto), gris `#F1F1F1`
  (superficies = gris con transparencia sobre negro), **rojo coral `#FF3434`** como eje y verde menta
  `#E9FFB9` como color de bloque complementario. Variables al inicio de `styles.css` (`:root`).
- **Tipografías del manual:** Pragmatica (títulos Bold en mayúsculas, texto Regular) y Stavok Groteske
  (subtítulos con interletrado amplio y números). Son de pago: en la web se usan **Geist** (por Pragmatica)
  y **Outfit** (por Stavok), autoalojadas en `fonts/` (OFL). Si se consiguen las licencias web, añadir su
  `@font-face` en `styles.css`: ya van primeras en `--font` y `--font-accent`.
- Radios: botones en píldora, superficies 16px, inputs 14px.
- El logo, la estrella y la estela son los **oficiales**, trazados del manual de Canva (símbolos SVG en `index.html`).
- Contraste: sobre coral, el texto pequeño va en negro; hueso sobre coral solo en letras muy grandes.

## Contacto real (ya en la web)

- WhatsApp: **+34 684 78 00 66**
- Instagram: **@readaptacondani**

## Pendiente / ideas

- Poner el **dominio real** en el SEO (ahora `rcdclinic.com` de ejemplo): `index.html`
  (canonical/Open Graph/Twitter/datos estructurados), `robots.txt`, `sitemap.xml`.
- Tipografía oficial (licencias web de Pragmatica y Stavok) cuando esté disponible.
- Fotos: retrato de Dani, capturas de la app y foto propia de portada (la actual sale del manual de marca).
- Enlace al reel de Julia. Límites del semáforo revisados por Dani.
- **Aviso legal y política de privacidad**: la web recoge datos de salud por WhatsApp.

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
  - Marca y contenido reales (colores `#FF3434`/`#E9FFB9`, bloques de color, textos de Dani, logo) no se cambian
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
