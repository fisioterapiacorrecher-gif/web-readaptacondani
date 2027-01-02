# RCD App (pacientes) — notas del proyecto

App propia de RCD Clinic que sustituirá al sistema de hojas de Google + formularios del curso
(carpeta **PhysiOne** en Drive). Se construye poco a poco, preguntando a Dani en cada paso.

## Cómo funciona el sistema actual (analizado el 11/11/2026)

- **Formulario pre-sesión** (Google Form, ~60 preguntas + 10 propias de tendinopatía) → respuestas en
  la hoja «Pacientes – Respuestas». El enlace lleva prellenado el ID de la plantilla de historia clínica.
- **Historia clínica** (hoja privada de Dani): exploración subjetiva (volcado / correcciones / asociaciones),
  objetiva, banderas rojas, diferencial, prescripción general, prescripción del ejercicio (por días,
  fuerza y cardio), interruptor de automatización y histórico de envíos.
- **Seguimiento del paciente** (hoja compartida): una pestaña por semana con el diario de ejercicio,
  diario de dolor, diario semanal, listado de ejercicios con vídeo (Drive) y gráficas de mejora
  (pestaña «Datos»: RM y tonelaje, dolor medio, adherencia, distancia y velocidad por protocolo).
- **Todo el código es cerrado.** Los scripts de cada hoja solo llaman a dos bibliotecas externas del curso:
  `IndomitalApp` (hojas) y `FisioterapiaOnline` (formularios). Hay 14 huecos `uiAction1..14` que el
  proveedor rellena a distancia, así que el comportamiento puede cambiar sin aviso. Por eso Dani no
  sabe de dónde vienen los fallos. No se copia ese código: la app se reescribe desde cero a partir
  del comportamiento observado.

## Decisiones tomadas con Dani

- Se empieza por **la parte del paciente**: sesión diaria con vídeos, dolor y encuesta semanal.
- **Coste cero:** backend en Google Apps Script propio, datos en su Google Workspace y vídeos en Drive.
  El frontend es una app web instalable alojada gratis. Objetivo: un mínimo de 10 pacientes a la vez.
- **Sin IA para progresar cargas.** Dani decide cada semana: si el dolor general es ≤ 4, sube reps,
  tiempo bajo tensión o peso. La app le facilita esa decisión y la registra, para deducir sus reglas más adelante.
- Las automatizaciones (enviar la encuesta, crear la semana nueva, volcar el dolor) usan reglas fijas.
  La IA, si se usa, solo para el diferencial, como sugerencia y con una API de pago (los datos de salud no van a una IA gratuita).

## Archivos

- `prototipo.html` — app del paciente (prototipo visual, datos de ejemplo).
- `panel.html` — panel de Dani (prototipo): bandeja «Para hoy», lista de pacientes, revisión semanal con
  botones de decisión por ejercicio (mantener / + reps / + tiempo bajo tensión / + peso / bajar), historia clínica y registros.
- Ambos son el cuerpo de un Artifact, por eso no llevan `<!doctype>`.
- Colores del dolor en las dos apps: ≤ 4 menta (se progresa), 5 ámbar, ≥ 6 coral.

## Lo que registra el paciente (de las capturas de RICARDO, 11/11/2026)

- **Diario de ejercicio** (por día): molestia antes de entrenar · bloque de fuerza · bloque cardiovascular
  · molestia después · comentario · tiempo de la sesión.
- **Diario de dolor**: escala NRS + caras de Wong-Baker (sin dolor → dolor extremo), un valor por día de L a D,
  y anotaciones.
- **Encuesta semanal** (escalas 1–10 salvo donde se indica):
  - Lesión: seguimiento de pautas, dolor de arranque, rigidez matutina, malestar*, recuperación tras fuerza*,
    recuperación tras cardio.
  - Contexto: miedo, pasos/día (número), motivación, horas de sueño (número), calidad del descanso,
    cansancio general*, estrés, cambios respecto a la semana pasada (4 opciones).
  - *Deducidas de las filas del «Diario semanal» (una captura salió en blanco); hay que confirmarlas.
    No sabemos qué hay en la sección 3 de 3 del formulario.
- **Gráficas**: mejora del dolor, adherencia, actividad física (pasos), cardio (distancia y velocidad máxima
  por protocolo), tonelaje y RM estimado por ejercicio.

## Plantillas, alta, revisión mensual y mensajes (11/11/2026)

Todo en `data/rcd-datos.js` (lo usan las dos apps y lo usará la app real):
- **Plantillas de 12 semanas**: rotuliana y Aquiles salen de los protocolos de Dani (Drive › ANAMNESIS).
  En Aquiles, las semanas 8 y 10–12 estaban vacías: van como *propuesta*. Isquiotibiales (tendinopatía
  proximal) y cintilla iliotibial son *propuestas* enteras de Claude para que Dani las revise.
  Solo llevan ejercicios por nombre; las dosis las pone Dani al usarlas.
- **Pruebas de alta** por plantilla (todas *propuesta*, Dani las tiene que diseñar o confirmar).
  El paciente las ve desde el día 1 en «Progreso › Camino al alta». Dani las marca en la pestaña «Alta».
- **Revisión mensual**: cuestionario validado (VISA-P / VISA-A / VISA-H / LEFS; el texto en castellano
  lo aporta Dani) y botón para pedir videollamada por WhatsApp (sin opciones que elegir). Cuando Dani active las citas de Google Calendar, se pone el enlace en `config.reservaCalendario` y aparece un segundo botón.
- **Recordatorios**: dolor diario 21:00 si falta · encuesta domingo 18:00 y lunes 12:00 si falta · revisión mensual.
- **Mensajes de ánimo**: semanal (inicio / mitad / tramo final), mensual y última semana, con variables {nombre}…
- **Biblioteca**: por nombre (como trabaja Dani), sacada de las plantillas. Falta importar su
  «Listado de ejercicios» de Drive con los vídeos.
- **Alta de paciente nuevo**: datos → enlace (formulario pre-sesión + consentimiento RGPD) → seguimiento.

## Motor (backend) · `backend/`

- `Code.gs`: Google Apps Script en la cuenta de Workspace (info@rcdclinic.com). API JSON (POST {action, token}),
  datos en la hoja «RCD App · Datos» (una pestaña por tabla), acceso con código de 6 cifras por email
  (sesiones de 90 días; en la hoja solo se guarda la huella SHA-256), recordatorios por email cada hora.
- `pruebas.js`: simula Google y prueba el flujo completo → `node app/backend/pruebas.js` (19 pruebas).
- `INSTALAR.md`: guía paso a paso para Dani.
- Dominio: `rcdclinic.com` = landing; `app.rcdclinic.com` = app del paciente; `app.rcdclinic.com/panel` = panel.

## Apps reales · `web/` (lo que se publica en app.rcdclinic.com)

- `web/index.html` + `js/paciente.js`: app del paciente (acceso con código por email).
- `web/panel/index.html` + `js/panel.js`: panel de Dani (solo entra info@rcdclinic.com).
- `js/config.js`: dirección del motor. `js/comun.js`: conexión, acceso, avisos y gráficas.
- `data/`: plantillas, encuesta, mensajes y cuestionarios (fuente de verdad para las apps reales;
  `app/data/` solo la usan los prototipos).
- PWA: `manifest.webmanifest`, `sw.js`, iconos en `img/`. Cabeceras de seguridad en `_headers` (Cloudflare Pages).
- Probar en local sin tocar datos reales: `node app/backend/servidor-pruebas.js` → http://localhost:8787
  (el código de acceso se ve en `/__codigo?email=…`).
- Publicación: `web/PUBLICAR.md` (Cloudflare Pages + CNAME `app` en IONOS; Netlify borrado el 22/12/2026).
- Notificaciones (Web Push): al publicar una semana, el motor llama a la función de Cloudflare
  `app/functions/api/push.js` (`/api/push`, WebCrypto sin librerías), que firma y envía el aviso.
  Claves VAPID generadas en el navegador de Dani (Ajustes del panel) y guardadas como variables en Cloudflare.
  Móviles suscritos en la pestaña «Avisos». Si no hay notificación posible → email (configurable).

## Formulario pre-sesión e historia clínica (motor 1.2.0)

- `web/data/rcd-presesion.js`: las preguntas del formulario de PhysiOne por bloques (datos, dolor, entrenamiento,
  antecedentes, creencias), consentimientos (3 obligatorios + 4 opcionales de la política de privacidad) y la
  estructura de la historia clínica (exploración objetiva de los guiones de valoración de Dani, banderas rojas).
- El paciente lo rellena la primera vez que entra (`js/presesion.js`, con borrador en el móvil). Los documentos
  legales se enlazan a los Google Docs de Dani (no se copian al repositorio: llevan NIF y domicilio).
- Panel › pestaña «Historia clínica» (`js/historia.js`): respuestas, consentimientos con fecha/versión, avisos
  automáticos, notas de Dani (pestaña «Historia» de la hoja) y «Marcar valoración hecha».
- Pendiente: subir body chart / informes de imagen desde la app (de momento, por WhatsApp).
- El panel también se instala como app (`panel/manifest.webmanifest`).

## Acceso con enlace personal (motor 1.4.0)

- Al crear un paciente (o con «Enlace de acceso» en su ficha) se genera su enlace `app.rcdclinic.com/#i=…`
  (pestaña «Invitaciones»: solo la huella). Uno nuevo anula el anterior.
- El paciente ve «¿Eres tú?» con su nombre y el email oculto → «Sí, soy yo» → código a su email (o el manual
  de Dani por WhatsApp) solo la primera vez en cada móvil.
- La sesión dura 90 días o hasta el fin del plan (inicio + semanas), lo que llegue antes; se comprueba en cada
  uso, así que ampliar la duración en «Datos» amplía el acceso. Alta o archivado cierran sesiones y enlace.
- Sin recordatorios para planes terminados. Tras entrar, la app guía a instalarla (iPhone/Android).

## Vídeos, ficha del ejercicio, modo día/noche y finanzas (motor 1.5.0)

- Biblioteca › «Sincronizar con Drive»: lee la carpeta de vídeos (`VIDEOS_CARPETA_ID`), asocia cada vídeo al
  ejercicio con el mismo nombre (sin acentos, mayúsculas ni extensión), añade los nuevos y comparte por enlace los
  de info@. Se repite sola a las 4:00. Necesita el permiso de Drive: ejecutar `autorizar` una vez en el editor.
  El paciente recibe el vídeo aunque la semana ya estuviera publicada (se resuelve al vuelo desde la Biblioteca).
- Ficha del ejercicio: vídeo → «Cómo se hace» (`web/data/rcd-ejercicios.js`, texto de IA para los 111 ejercicios,
  sustituible por la descripción propia de Dani en la Biblioteca) → «Especificaciones para ti» (campo de la prescripción).
- Modo día/noche en las dos apps (`js/tema.js` en el head + paleta clara en `css/comun.css`).
- Finanzas: pestañas Planes, Pagos y Movimientos. Paciente › pestaña «Plan» (total, pagado, falta, facturas) y aviso
  al abrir la app si un pago vence en ≤ 3 días y no está marcado. Panel › ficha › «Pagos» (calendario generado y
  editable) y vista «Finanzas» (CRM: ingresos, gastos por categoría con recurrencias, beneficio, pendiente de cobro
  y progresión de 12 meses) en `js/finanzas.js`.

## Gestión: ventas, tareas, objetivos y bajas (motor 1.6.0)

Decidido con Dani: de Notion («Universo RCD Clinic») solo se traen Setter, Closer, Tareas diarias y Objetivos
mensuales, **sin importar sus datos tal cual** (había información de más). Fuera: Registro de cargas (ya lo guarda
la app), Mejoras del servicio, Página web y Experiencia de los pacientes. Redes sociales sigue en Notion.

- Pacientes: columnas nuevas `canal`, `deporte`, `fechaSalida`, `motivoBaja` (las cabeceras que falten se escriben
  solas en la hoja). Ficha › «Alta» › «¿Deja el tratamiento sin el alta?» → baja con motivo (estado `baja`, cierra el
  acceso como el alta). Canal y deporte en «Datos» y al crear paciente.
- Ventas (`Setter`: un día por fila; `Llamadas`): embudo del mes (bienvenidas y % contestadas, inbounds IG/WA,
  follow ups, llamadas, ventas y % de cierre). Closer: nombre, teléfono, fecha, canal, origen (bienvenida/inbound),
  lesión, ¿encaja con el cliente ideal?, resultado (en espera/compró/no), objeciones, notas. «Compró» → «Crear
  paciente» con los datos prellenados; la llamada queda enlazada al paciente.
- Tareas (`Tareas`): las pendientes salen arriba en «Para hoy» del lateral (vencidas en coral). Vista «Tareas y
  objetivos» con todas, y las hechas plegadas.
- Objetivos (`Objetivos`, por mes): con contador automático (llamadas, clientes nuevos, ingresos —cobros de
  pacientes + otros ingresos de Finanzas—, bienvenidas, inbounds) o a mano. «Copiar los del mes anterior».
- Código en `web/js/gestion.js`.
- 1.7.0: baja con motivo de una lista (Precio, Falta de tiempo, Mejoró y lo deja, Otra lesión, No responde, Otro) +
  nota (`notaBaja`), y gráfico «Por qué se van» en Finanzas. Llamada «en espera» → fecha «Volver a contactar el» que
  crea/mueve una tarea enlazada (`Tareas.llamadaId`) y se da por hecha al decidir. Aviso en «Para hoy» si falta
  apuntar algún día del Setter en la última semana (se calla apuntando el día, aunque sea con ceros). Mini barras
  de los objetivos del mes en el lateral.
- Histórico de Notion: solo el Closer (18 llamadas), preparado en una hoja del Drive de Dani para pegarlo en la
  pestaña `Llamadas` (mismas columnas). No está en el repo (datos reales).

## Vídeos: valoración, técnica y alta con analizador tipo MyJump (motor 1.8.0)

- Dani pide vídeos desde la ficha › «Vídeos» (tres apartados). **Valoración**: momento (inicial / revisión semana N /
  final) + batería por lesión editable (`web/data/rcd-videos.js`: pruebas, baterías e instrucciones de grabación);
  las pruebas a una pierna se piden de las dos. **Técnica**: un ejercicio de su plan. **Alta**: ligada a una prueba de alta.
- El paciente lo ve en «Hoy» (con notificación): qué hacer, cómo colocar el móvil y cómo grabar a cámara lenta
  (iPhone/Android). El vídeo va **directo del móvil a Drive** (subida reanudable que abre el motor con `Origin`),
  a trozos de 8 MB; si el navegador no puede, plan B a trozos de 4 MB por el motor (`subirTrozo`). Máx. 500 MB.
  Carpetas privadas: `RCD · Vídeos de pacientes / Nombre · id / Valoración | Técnica | Alta` (`VIDEOS_PACIENTES_ID`).
- Analizador (`web/js/analizador.js`): descarga el vídeo de Drive con un acceso de 1 h (`accesoVideo`), lee los fps
  del propio MP4/MOV y permite indicar los fps reales (cámara lenta del iPhone que se exporta a 30 fps).
  Salto: altura = g·t²/8 por tiempo de vuelo (despegue/aterrizaje fotograma a fotograma). Drop jump: contacto + vuelo
  → RSI. Distancia: referencia en el suelo (cinta de 1 m) y proyección sobre su línea. Goniómetro de 3 puntos o
  respecto a la vertical, a mano o con IA de pose (MediaPipe Pose Landmarker full, alojado en `web/vendor/mediapipe`,
  en CPU, todo en el navegador) y «Seguir en todo el vídeo» (máximo y mínimo). Comparar dos vídeos lado a lado
  sincronizados. Guarda resultado, marcas, comentario e imagen del fotograma (JPEG en Drive).
- Resultados: tabla de evolución por momento con diferencias y **simetría** (pierna afectada ÷ sana, campo
  `ladoLesion`); en alta, el resultado se escribe solo en la prueba de alta. El paciente ve en «Progreso» sus
  resultados y sus vídeos, y en «Hoy» y en la ficha del ejercicio la corrección de técnica (con la imagen marcada).
- CSP (`web/_headers`): `connect-src` añade `https://www.googleapis.com`, `media-src`/`img-src` con `blob:` y
  `'wasm-unsafe-eval'` para la IA. El paciente vuelve a ver su vídeo desde la copia local (Cache API «rcd-videos»)
  o, si pesa ≤ 20 MB, desde Drive a través del motor.
- Tras pegar el motor nuevo: ejecutar `autorizar` otra vez (Drive + peticiones externas) y nueva versión.
- 16/12/2026: el paciente ya **no graba a cámara lenta**: «Grabar ahora» (abre la cámara, `capture`) o «Ya lo tengo
  grabado». El analizador lo reproduce a 0,25× y fotograma a fotograma, y en los saltos muestra el margen de error
  por fotograma según los fps (a 30 fps ≈ ±4 cm en un CMJ de 30 cm; a 60 fps la mitad).

## Acceso sin depender del email (motor 1.9.0)

- Primeras pruebas reales: los emails con el código no llegaban y en el iPhone la app instalada (que no comparte la
  sesión con Safari) pedía otro código que solo se podía recibir por email.
- Ahora «Enlace de acceso» y el alta de paciente generan también un **código de Dani** que va en el mismo WhatsApp
  (`Codigos.tipo = dani`): vale 72 h y hasta 5 entradas (Safari + app instalada). Pedir el código por email ya no
  borra el de Dani. El del email sigue valiendo una sola vez. Cinco fallos seguidos anulan todos los códigos del email.
- En el iPhone, la tarjeta «Instala la app» tiene «Sacar código para la app» (`codigoApp`, tipo `app`: 30 min, 3 usos).
- La pantalla de entrada dice «Tengo un código». Si `MailApp` falla, queda en el Registro y el paciente entra igual.

## Días de la semana, dolor atrasado, recordatorio y enlace del correo (motor 1.11.0, 14/12/2026)

- **Días de entrenar**: al preparar la semana, Dani toca los días en una tira L–D (el primer día tocado = sesión 1…).
  Se guarda en la tabla `Semanas` (`inicio` = lunes, `dias` = {sesión: 0–6}). Sin elegir: 2 sesiones → L y J; 3 → L, X, V.
- **Paciente**: tira de la semana completa (menta = hecha, coral = hoy, rojo = pasada sin hacer) y dolor de los
  **últimos 7 días** (puede apuntar días atrás).
- **Revisión semanal**: flechas ‹ › para ver cualquier semana, esquema de la semana (planificado / hecho / sin hacer,
  dolor antes → después y dolor diario) y sesiones con comentarios. **Registros**: una fila por semana; al abrirla,
  sus sesiones, y botón «Abrir en la revisión semanal».
- **Recordatorio de dolor**: general en Ajustes (`RECORDATORIO_DOLOR_FRECUENCIA`) y propio en Datos del paciente
  (`recordatorioDolor`): diario, cada 2, cada 3, solo días de entrenar, días concretos o nunca. Va por notificación y,
  si no tiene, por correo.
- **Botón «Abrir RCD» de los correos**: lleva `#e=<enlace>` (7 días, 3 usos) que entra sin código. En iPhone sin la app
  abierta enseña el icono para abrirla desde la pantalla de inicio.
- **Sábado 13/12 («Hola» vacío)**: no hubo caída de Cloudflare. La app ahora reintenta, guarda una copia de los datos
  y, si no conecta, la enseña con aviso o muestra un error con «Reintentar» (nunca la pantalla vacía).

## Día de descanso y encuesta solo el domingo (motor 1.12.0, 15/12/2026)

- Las sesiones se llaman **«Día 1, Día 2…»** (no «S1», que se confundía con «semana»), en la app y en el panel.
- Si hoy no toca entrenar, «Hoy» dice **«Hoy no tienes ejercicios»**. Si se saltó un día de esta semana: «Ayer (o el
  miércoles 16) no hiciste el Día 1. Complétalo hoy» con botón para hacerlo. Si no, le dice cuál es su próximo entreno.
- **Encuesta semanal**: solo se puede rellenar desde el correo del domingo (18:00) hasta el lunes por la noche. El resto
  de la semana ve «se abre el domingo a las 18:00». El motor también lo impide. En Ajustes: «Cuándo pueden rellenar la
  encuesta semanal» (`ENCUESTA_ABIERTA`: domingo · siempre).
- El título «Mensaje de Dani · Semana 2» va siempre en una línea: la app encoge un poco la letra si no cabe.

## Objetivos, llamadas de Notion y Setter automático (motor 1.14.0, 15/12/2026)

- **Objetivos**: Google Sheets convertía el mes «2026-12» en fecha y no salían. La columna `mes` se lee siempre como
  AAAA-MM. El simulador de pruebas imita esa conversión de Sheets.
- **Traspaso de llamadas de Notion**: Ventas › Closer › «Traer mis llamadas de Notion». Se pega el enlace de la hoja
  (compartida con info@rcdclinic.com) y el motor la lee sola al abrir Ventas, una sola vez (`importarLlamadasNotion_`, guarda `LLAMADAS_NOTION_ID`). Sin botón de importar desde 1.28.0.
- **Setter automático**: Ajustes › «Setter automático (Claude)» › «Generar clave». Da unas instrucciones para una
  tarea programada diaria en la app de Claude del ordenador de Dani (con Chrome, Instagram y WhatsApp Business abiertos).
  La tarea usa la acción pública `setterAutomatico` con esa clave: sin `dia` devuelve los días que faltan (máx. 7);
  con `dia` apunta ese día. La clave solo sirve para eso (se guarda su huella en `SETTER_CLAVE_HASH`).

## Tareas ⇄ Google Calendar (motor 1.15.0, 15/12/2026)

- Calendario propio **«RCD · Tareas»** en la cuenta info@ (lo crea `activarCalendario`, que se ejecuta **una vez desde el
  editor de Apps Script** para aceptar el permiso de Calendar; su id queda en `CALENDARIO_ID`, que no se toca desde Ajustes).
  Dani lo comparte con su Gmail con «Hacer cambios en eventos» y lo ve y edita en su Google Calendar.
- Panel → calendario: cada tarea con fecha es un evento (de día entero, o de 30 min si tiene hora). Hecha = título con «✓ ».
  Sin fecha o borrada = se quita el evento. Columnas nuevas en Tareas: `hora`, `eventoId`.
- Calendario → panel (`sincronizarCalendario_`, de −30 a +120 días): evento nuevo = tarea nueva; movido/renombrado = se
  actualiza; «✓ » al principio = hecha; borrado = se quita la tarea. Se lee al abrir el panel (como mucho 1 vez por minuto)
  y cada hora en `recordatorios`. Las horas se calculan en Europe/Madrid (`enZona_`), sin depender de la zona del proyecto.
- Panel: campo de hora opcional al añadir tareas; tarjeta «Google Calendar» en Ajustes con el estado y los pasos para
  compartirlo. Prueba local: `/__calendario` en el servidor de pruebas simula ejecutar `activarCalendario`.

## Abrir desde el correo (motor 1.15.1, 20/12/2026)

- En el móvil (iPhone y Android) y fuera de la app instalada, el enlace del correo enseña siempre «Abre RCD» con el
  icono, **aunque el navegador ya tenga sesión** (antes entraba directo en la web). «Seguir aquí» usa la sesión o el enlace.
- El correo dice que se abra desde el icono de RCD de la pantalla de inicio y deja el botón para quien no la tenga.

## Dificultad de la sesión (motor 1.16.0, 21/12/2026)

- Al terminar la sesión, debajo del dolor: «¿Cómo de difícil ha sido la sesión?» de 0 (nada difícil) a 10 (muy
  complicado); hacen falta las dos para terminar. Columna nueva `Sesiones.dificultad`; `progreso` devuelve `dificultad`.
- Gráfica de barras por sesión (últimas 14) con el corte del dolor: verde 0–4, ámbar 5, rojo 6–10. En la app
  (Progreso) y en el panel (revisión semanal, debajo del dolor diario). La dificultad también sale en el esquema y en Registros.

## Preparar semana más rápido y cardio por series o tirada (motor 1.17.0, 22/12/2026)

- La tira de días L–D se puede plegar («Ocultar días»; se recuerda en el navegador) y cada día tiene su propio campo
  «+ Añadir ejercicio al día N» al final de su grupo.
- Cardio: botones «Series» (nº de series, objetivo y una fila por serie con ritmo 1 y ritmo 2 en min/km; al escribir el
  ritmo de una serie, las siguientes vacías lo copian) o «Tirada» (ritmo en min/km y objetivo). Columna nueva
  `Prescripcion.cardio` (JSON limpio con `cardioTexto_`). El paciente lo ve en la lista y en la ficha (tabla de ritmos).

## Arreglos de la hoja de ruta (motor 1.21.0, 24/12/2026)

- Aviso del Setter en «Para hoy»: solo con una campaña de anuncios en marcha y cuando faltan 5 días o más
  (desde que empezó la campaña). Sin campaña no avisa (`DIAS_AVISO_SETTER`).
- Pruebas de alta: «Pedir prueba» en la pestaña Alta y en Vídeos › Alta. Vídeo sí / no (y una o las dos piernas);
  los cuestionarios (VISA-A/P/H, LEFS) nunca van con vídeo. Sin vídeo, el paciente ve «Dani te pide una prueba» en
  Hoy y escribe su resultado, o rellena el cuestionario (el resultado se apunta solo). Columna `Alta.pedida`
  (fecha, o «respondida»): lo respondido sale en «Por revisar» hasta que Dani lo marca. Acciones `pedirPruebaAlta`
  (Dani) y `resultadoAlta` (paciente).
- Analizador: tras «Seguir en todo el vídeo», los puntos de la IA siguen el movimiento al reproducir o mover la barra
  (interpolados entre muestras, hasta 120). Arrastrar un punto corrige esa muestra. Casilla «Los puntos siguen el vídeo».
- App: la tarjeta «Dani ha revisado tu técnica» tenía el icono sin tamaño (salía enorme).

## Fases propias de cada paciente (motor 1.20.0, 22/12/2026)

- Debajo del «Mensaje para el paciente» (al preparar o editar una semana) sale «Fases de NOMBRE» con la misma barra:
  tocar una fase la marca como la actual; «Ajustar fases y semanas» cambia nombres y semanas, añade o quita fases y
  «Volver a las de la plantilla». Se guarda al publicar. Si no se toca, queda igual que estaba.
- `Pacientes` gana `fases` (JSON) y `faseActual` (índice; vacío = por semanas). Alta, el mensaje sugerido y la app del
  paciente (Progreso) usan esas fases (`RCDUI.fasesPaciente`).

## Editar una semana ya publicada (motor 1.19.0, 22/12/2026)

- Revisión semanal: botón «Editar semana» junto a «La semana N: planificado y hecho» (solo si esa semana está publicada).
  Carga esa semana en «Preparar semana» («Editando la semana N · ya publicada»): ejercicios, dosis, mensaje, días de la
  tira y un selector «Día» en cada ejercicio para moverlo de día. «Guardar cambios de la semana N» no avisa al paciente;
  «Cancelar edición» vuelve a preparar la siguiente. Sin pulsar el botón, todo se ve igual que antes.
- Motor: `publicarSemana` conserva el id de los ejercicios que siguen (manda `id`), así no se pierde lo ya apuntado.

## Campañas de anuncios en el Setter (motor 1.18.0, 22/12/2026)

- Ventas › Setter: tarjeta «Campaña de anuncios» con «Sí, en campaña: «nombre»» (desde cuándo y cuántos días) o
  «No, sin campaña». «Empezar campaña» (nombre obligatorio, fecha de inicio) y «Terminar campaña» (fin = hoy).
  «+ Apuntar una campaña pasada» con inicio y fin. Tabla nueva `Campanas` (sin cruces de fechas, solo una en marcha).
- Comparación por día apuntado con y sin anuncios: inbounds, bienvenidas, % contestadas, llamadas y ventas cada 7
  días. Los días del Setter dentro de una campaña llevan la etiqueta «anuncios».

## Ideas anotadas (siguientes cambios)

- **Semana entera en «Hoy» (pedido por Dani, 2 dic, probando con una paciente):** ahora salen solo «Día 1, Día 2» y el
  paciente no sabe qué día entrenar. Mostrar la semana L–D con los días de entrenamiento marcados. Falta decidir con
  Dani quién asigna los días (él al publicar, el paciente o reparto automático).

## Pendiente de Dani

- Confirmado: «Recuperación tras fuerza» y «Cansancio general» existen. «Malestar asociado a la lesión» se quita (decisión de Dani).
- Panel: cada botón de decisión propone el cambio y Dani puede retocarlo a mano. Se guardan la propuesta automática y el ajuste final (sirve para aprender su criterio).
- La sección 3 del formulario solo tiene campos técnicos ocultos (ID del cuaderno y semana): en la app no hacen falta.
- Workspace: plan **Business Standard** en **info@rcdclinic.com**. Los datos actuales de PhysiOne están en la
  cuenta personal de Gmail. La app nueva irá en la cuenta de Workspace (contrato de tratamiento de datos para el RGPD).
- Revisar las plantillas de isquios y cintilla, las semanas propuestas de Aquiles y todas las pruebas de alta.
- Cuestionarios en `data/rcd-cuestionarios.js`, con puntuación automática (VISA 0–100, LEFS 0–80).
  VISA-H: preguntas de la versión española validada (Medina-Porqueres 2022). VISA-A, VISA-P y LEFS:
  traducción provisional de RCD desde el inglés. Si Dani consigue los artículos validados (JOSPT 2011 y 2018,
  Disabil Rehabil 2014), se sustituye el texto; la puntuación no cambia.
- Plantillas de tratamiento y de alta: se quedan así de momento. Cuando Dani deje en Drive su documento
  nuevo, se actualizan desde ahí.
- Ideas de mejora (cuando Dani quiera): el repositorio de GitHub es **público**; valorar hacerlo privado
  (GitHub → Settings → Change visibility). Cloudflare sigue funcionando igual. No hay datos de pacientes en el repo.

## Plantillas desde una carpeta de Google Drive (motor 1.23.0, 24/12/2026)

- Plantillas › «Tratamientos y valoraciones desde tu Drive»: Dani pega el enlace de una carpeta (compartida con info@,
  Lector) con dos documentos de Google, **TRATAMIENTOS** y **VALORACIONES**, y pulsa «Actualizar». No hay que crear
  hojas ni seguir un formato rígido: se leen como texto (export de Drive v3 a `text/plain`) y todo va por palabras clave.
- TRATAMIENTOS: cada tratamiento empieza por «TRATAMIENTO …» o «PROTOCOLO …»; «SEM N», «DÍA N[: título]» y un
  ejercicio por línea («Ejercicio: detalle» → «Ejercicio (detalle)»). Semana sin ejercicios = progresión (su texto);
  «DÍA 2: Añadir …» sin ejercicios = cambio; líneas con cardio/trote = cardio. Opcionales: «FASES:» («Nombre (sem 1-2):
  objetivo»), «CUESTIONARIO: VISA-P» y «TEST DE ALTA:». Semanas vacías se saltan (al usar la plantilla se copia la
  última con ejercicios).
- VALORACIONES: cada sesión empieza por «SESIÓN DE VALORACIÓN: …», «VALORACIÓN …» o «SESIÓN DE ALTA: …». Apartados
  (línea en mayúsculas o acabada en «:»): cuestionarios, pruebas/test (se unen a las pruebas en vídeo de la app: CMJ,
  lunge, triple hop…; las demás entran como pruebas libres con su explicación), vídeos de técnica, criterios de alta
  (mandan sobre las pruebas de alta) y el resto como guion de la sesión, que se ve en Plantillas.
- Cada apartado se une a su plantilla por el nombre (`idPlantilla_`: mismo nombre o «rotul…», «aquil…»); un nombre
  nuevo crea una plantilla nueva. `RCD.usarDrive()` aplica lo leído sobre las plantillas de `rcd-datos.js`.
- Avisos (en Plantillas, en «Por revisar» y por email solo los nuevos): cuestionarios que la app no tiene (EVA, rigidez y
  pre-sesión ya los cubre la app), pruebas que no mide, ejercicios sin vídeo en la Biblioteca, semanas vacías,
  tratamientos sin fases y valoraciones sin tratamiento.

## Guardar una sesión sin terminar (motor 1.24.0, 28/12/2026)

- En Hoy, la tarjeta de terminar está siempre (botón «Guardar sesión»), aunque falten ejercicios, y avisa de cuántos faltan.
- Si al guardar falta alguno, sale el aviso «Te falta este ejercicio» con la lista: «Terminar la sesión» (cierra y marca
  el primero que falta) o «Marcar como no hecho y guardar». Los no hechos salen en la lista como «no hecho».
- Columna nueva `Sesiones.sinHacer` (nombres separados por « · »; solo ejercicios de ese día de su semana). El panel lo
  muestra en la Revisión semanal («N sin hacer») y en Registros.

## Encuesta del domingo: de qué semana va (motor 1.25.0, 28/12/2026)

- Fallo: el domingo el paciente rellenaba la encuesta de la semana 4, Dani le publicaba la 5 y el lunes (la ventana
  sigue abierta hasta el lunes por la noche) la app le pedía la encuesta de la semana 5, que acababa de empezar.
- `semanaEncuesta_()`: dentro de la ventana, la encuesta va de la semana anterior si la semana en curso se publicó después
  de abrirse la ventana o si la de la semana anterior ya se rellenó en esta ventana. Se usa en `yo` (`encuestaSemana`),
  `guardarEncuesta` y los recordatorios. La app del paciente rotula la encuesta con esa semana.

## Respuestas de los cuestionarios y aviso de versión nueva (motor 1.26.0, 28/12/2026)

- Panel › Registros › Cuestionarios: cada cuestionario se abre y muestra pregunta por pregunta la respuesta, los puntos
  y la diferencia con el anterior del mismo tipo (`ficha.cuestionarios[].respuestas`). La cabecera lleva «+N vs semana X».
- `RCDUI.vigilarVersion()`: si la web se actualiza con el panel o la app abiertos, al volver a la pestaña (o cada 30 min)
  sale «Hay una versión nueva de la app · Actualizar». Evita usar el panel con el código de hace días.

## Aviso del cuestionario en «Por revisar» (motor 1.27.0, 28/12/2026)

- `Cuestionarios` gana la columna `visto`. El aviso «X completó su cuestionario…» se queda hasta que Dani lo abre
  (como mucho 14 días), no 3 días fijos. Pulsar el aviso abre Registros con el cuestionario desplegado y lo marca visto
  (`cuestionarioVisto`, solo panel); abrir cualquier cuestionario en Registros también.

## Plantillas de Drive: todos los documentos de la carpeta (motor 1.29.0, 31/12/2026)

- Antes solo se leía el primer documento «tratamiento/protocolo» y el primero «valoración»; los demás se ignoraban.
- Ahora se leen todos los documentos de Google de la carpeta y de sus subcarpetas (2 niveles). Los que se llaman «valoración…»
  son valoraciones; el resto, tratamientos. Cada documento se lee por separado; si uno no tiene ninguna línea «TRATAMIENTO …»,
  su nombre hace de cabecera. Si un tratamiento sale dos veces, gana el último y se avisa.
- `plantillasDrive.leidos`: qué documentos se han leído y qué ha salido de cada uno. El panel lo enseña en Plantillas.
- 1.30.0: los documentos cuyo nombre lleva «alta» («PRUEBAS DE ALTA», «Alta isquiotibiales»…) son pruebas de alta. Se leen
  todos; cada «ALTA: tratamiento» abre un bloque y debajo va una prueba por línea («Prueba: criterio»). Sin cabecera, el nombre
  del documento dice el tratamiento. Lo de varios documentos se junta por tratamiento y el alta del último documento manda.

## Vídeos de ejercicios dentro de la app (motor 1.31.0, 2/1/2027)

- La ficha del ejercicio reproduce el vídeo de Drive con el reproductor del móvil. Orden: copia guardada en el móvil
  (caché `rcd-videos`) → descarga directa de Drive → el motor (`videoEjercicio`, solo vídeos de la prescripción de ese
  paciente, hasta 20 MB) → reproductor de Drive incrustado. Drive sirve el archivo como octet-stream y sin sesión de Google
  no deja bajarlo desde Safari; por eso el paso por el motor.
