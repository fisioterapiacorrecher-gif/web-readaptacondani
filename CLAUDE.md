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

**Tema oscuro** (negro, texto hueso, coral como eje con resplandores, menta solo en el verde del semáforo).
Dani probó los bloques de color a pantalla completa y **no le gustaron**: no volver a ellos. Quiere **mucho movimiento
ligado al scroll** y textos destacados que aparezcan al bajar. Cada idea se cuenta **una sola vez**.

1. **Portada** (`#hero`): "Tu tendón no necesita reposo. Necesita un plan." "Reposo" empieza SIN tachar y se tacha al bajar.
2. **El bucle** (`#bucle`): un aro se cierra con cada frase y se rompe al final.
3. **Semáforo** (`#semaforo`): tres deslizadores de dolor y WhatsApp con el resultado.
   Los límites están en `script.js` (`leerSemaforo`), **aprobados por Dani** (24-12-2026): no cambiarlos sin preguntarle.
4. **Método** (`#metodo`): Entender, Calmar, Cargar, Correr, en tarjetas que se apilan (fotos del manual).
5. **La app** (`#app`): el móvil se queda fijo y el scroll pasa las 6 funciones. Pantallas provisionales hasta tener `img/app-*.jpg`.
6. **Una semana dentro** (`#semana`): se baja en vertical y los 7 días pasan en horizontal.
7. **Julia** (`#julia`): la foto se abre a pantalla completa. Con su permiso. Falta el enlace a su reel.
8. **Sobre mí** (`#sobre-dani`): "5 meses sin correr" y los tratamientos que se tachan uno a uno. Falta su foto (`img/dani.jpg`).
9. **Programa ReadaptaConDani** (`#programa`): plan único, cuatro situaciones que se encienden al leerlas.
10. **Preguntas** (`#preguntas`). 11. **Contacto** (`#contacto`): WhatsApp, Instagram y formulario.

Se dice **"seguimiento diario e individualizado"**, nunca "1:1". CTA único: **"Llamada gratuita"**.

## Marca

- **Fuente de verdad: manual de marca en Canva** ("MANUAL DE MARCA", pág. 04 tipografías y 05 paleta).
- **Paleta (sin añadir tonos nuevos):** negro `#000000`, blanco hueso `#FFFBE8` (texto), gris `#F1F1F1`
  (superficies = gris con transparencia sobre negro), **rojo coral `#FF3434`** como eje y verde menta
  `#E9FFB9` muy puntual. Variables al inicio de `styles.css` (`:root`).
- **Tipografías del manual:** Pragmatica (títulos Bold en mayúsculas, texto Regular) y Stavok Groteske
  (subtítulos con interletrado amplio y números). Son de pago: en la web se usan **Geist** (por Pragmatica)
  y **Outfit** (por Stavok), autoalojadas en `fonts/` (OFL). Si se consiguen las licencias web, añadir su
  `@font-face` en `styles.css`: ya van primeras en `--font` y `--font-accent`.
- Radios: botones en píldora, superficies 16px, inputs 14px.
- El logo, la estrella y la estela son los **oficiales**, trazados del manual de Canva (símbolos SVG en `index.html`).
- Contraste: hueso sobre coral solo desde 19px en negrita (los botones ya lo cumplen).

## Contacto real (ya en la web)

- WhatsApp: **+34 684 78 00 66**
- Instagram: **@readaptacondani**
- Titular profesional: **Daniel Correcher Sales**, fisioterapeuta por la Universitat de València, máster en Valoración,
  Fisioterapia y Readaptación en el Deporte, colegiado **8187** (Colegio de Fisioterapeutas de la Comunitat Valenciana).
  Se dice "fisioterapeuta con máster en readaptación". Su otra formación no se menciona (decisión suya).

## Pendiente / ideas

- Publicar en **https://www.rcdclinic.com/** (con www, confirmado por Dani): dominio en IONOS, web de prueba en
  `rcdclinic.pages.dev` (Cloudflare Pages, se actualiza con cada push; ver `README.md`). No conectar el dominio sin textos legales. Del DNS cuelgan el correo `info@` (Google Workspace)
  y la app de pacientes (`app.rcdclinic.com`, proyecto `rcd-app` de Cloudflare): **no tocar ninguno de los dos**.
- Tipografía oficial (licencias web de Pragmatica y Stavok) cuando esté disponible.
- Fotos: retrato de Dani, capturas de la app y foto propia de portada (la actual sale del manual de marca).
- Enlace al reel de Julia.
- **Aviso legal y política de privacidad**: la web recoge datos de salud por WhatsApp.

## SEO ya hecho

Keyword objetivo: **"fisio online para runners"** (hipótesis, sin medir volumen ni dificultad).

- Medidas que seguimos: título 50-60 caracteres con la búsqueda delante; meta description 150-160; un solo H1;
  H2 y H3 en orden; respuestas de 40-60 palabras; fotos en WebP de menos de 100 KB, con nombre descriptivo y ALT.
- Datos estructurados `@graph` (Organization, Person, WebSite, Service, FAQPage): **solo lo que se ve en la página**.
  Si cambia una pregunta de `#preguntas`, cambiarla también ahí. No marcar reseñas propias.
- `404.html` con noindex, favicon con la estrella oficial, `robots.txt` abierto (también a buscadores de IA).
- Todo sale de un **único dominio**: canonical, Open Graph, datos estructurados, robots y sitemap (comando en `README.md`).
- Salud: sin promesas de curación ni "sin dolor"; señales de alarma visibles en el semáforo.
- Medición (cuando haya dominio): Search Console, Bing y GA4 con Tag Manager **solo tras consentimiento**. Nunca mandar
  a Analytics datos de salud (resultado del semáforo o texto del formulario).
- El H1 es el lema elegido por Dani: no lleva la búsqueda, que va en la primera frase. No cambiarlo sin preguntarle.
- Nunca meter en este repo (es **público**) documentos internos de otros negocios.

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
- Animaciones de scroll: función `escena()` de `script.js` (progreso 0 a 1, solo calcula lo que está en pantalla, sin librerías).
  Solo se activan con la clase `.mo`; con `prefers-reduced-motion` o sin JS todo se ve quieto y completo.
- Duraciones de UI ≤ 200ms (pulsación 160ms). Animar solo `transform` y `opacity` (+ colores).
- Todo `:hover` va dentro de `@media (hover: hover) and (pointer: fine)`.
- Botones: `:active { transform: scale(0.97) }`. `prefers-reduced-motion` quita desplazamientos pero mantiene color/opacidad.
