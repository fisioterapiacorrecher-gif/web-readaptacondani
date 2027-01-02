/**
 * RCD Clinic · motor de la app (Google Apps Script, cuenta de Workspace info@rcdclinic.com).
 *
 * Qué hace:
 *   - Guarda todos los datos en una hoja de cálculo de tu Workspace («RCD App · Datos»), una pestaña por tabla.
 *   - Responde a las dos apps (paciente y panel) con una API JSON: POST { action, token, ... }.
 *   - Acceso con código por email: el paciente (o Dani) escribe su email, recibe un código de 6 cifras y entra.
 *   - Envía los recordatorios por email (dolor diario, encuesta semanal, revisión mensual).
 *
 * Instalación: sigue app/backend/INSTALAR.md. La primera vez ejecuta la función `instalar` desde el editor.
 * Nada aquí depende de bibliotecas externas: todo el código está a la vista.
 */

/* ============================== Configuración ============================== */

const VERSION = '1.31.0';
const DIAS_AVISO_SETTER = 5;   // el aviso del Setter sale cuando faltan estos días (solo en campaña)
const NOMBRE_HOJA = 'RCD App · Datos';
const DURACION_SESION_DIAS = 90;      // cuánto dura el acceso antes de volver a pedir código
const CODIGO_MINUTOS = 10;            // validez del código de acceso
const CODIGO_INTENTOS = 5;            // intentos antes de invalidar el código
const ZONA = 'Europe/Madrid';

/** Tablas y sus columnas. Cambiar el orden de columnas aquí cambia la hoja: no lo toques con datos dentro. */
const TABLAS = {
  Config: ['clave', 'valor'],
  Pacientes: ['id', 'nombre', 'email', 'telefono', 'plantilla', 'plan', 'semanas', 'fechaInicio', 'estado', 'semanaActual', 'cuestionario', 'creado', 'notas', 'canal', 'deporte', 'fechaSalida', 'motivoBaja', 'notaBaja', 'ladoLesion', 'recordatorioDolor', 'fases', 'faseActual'],
  Codigos: ['email', 'hash', 'expira', 'intentos', 'creado', 'tipo', 'usos'],   // tipo: email (un uso) · dani (WhatsApp, varios dispositivos) · app (pasar a la app instalada)
  Accesos: ['hash', 'email', 'rol', 'pacienteId', 'expira', 'creado'],
  Prescripcion: ['id', 'pacienteId', 'semana', 'dia', 'orden', 'tipo', 'ejercicio', 'series', 'valor', 'unidad', 'kg', 'tempo', 'descanso', 'indicacion', 'video', 'publicada', 'creado', 'cardio'],   // cardio: JSON {modo: series|tirada, series:[{r1,r2}], ritmo, objetivo}
  Series: ['id', 'pacienteId', 'fecha', 'semana', 'dia', 'prescripcionId', 'serie', 'valor', 'kg', 'hecha'],
  Ejercicios: ['id', 'pacienteId', 'fecha', 'semana', 'dia', 'prescripcionId', 'dolor', 'distancia', 'tiempo', 'velMax'],
  Sesiones: ['id', 'pacienteId', 'fecha', 'semana', 'dia', 'dolorAntes', 'dolorDespues', 'minutos', 'comentario', 'dificultad', 'sinHacer'],   // dificultad 0 (nada) – 10 (muy complicado); sinHacer: ejercicios que dejó sin hacer (nombres)
  Dolor: ['id', 'pacienteId', 'fecha', 'dolor', 'nota'],
  Encuestas: ['id', 'pacienteId', 'semana', 'fecha', 'respuestas'],
  Cuestionarios: ['id', 'pacienteId', 'tipo', 'fecha', 'semana', 'puntuacion', 'respuestas', 'visto'],   // visto: Dani ya lo ha revisado (sale de «Por revisar»)
  Decisiones: ['id', 'pacienteId', 'semana', 'prescripcionId', 'ejercicio', 'accion', 'propuesta', 'final', 'dolorMedio', 'fecha'],
  Mensajes: ['id', 'pacienteId', 'semana', 'texto', 'fecha'],
  Alta: ['id', 'pacienteId', 'prueba', 'criterio', 'resultado', 'superada', 'fecha', 'pedida'],   // pedida: Dani se la ha pedido (sin vídeo) y espera el resultado
  Biblioteca: ['nombre', 'video', 'notas'],
  Registro: ['fecha', 'tipo', 'detalle'],
  Avisos: ['pacienteId', 'endpoint', 'p256dh', 'auth', 'creado'],   // móviles con notificaciones activadas
  Presesion: ['pacienteId', 'fecha', 'version', 'respuestas'],        // formulario pre-sesión del paciente
  Consentimientos: ['pacienteId', 'documento', 'version', 'aceptado', 'fecha'],
  Historia: ['pacienteId', 'clave', 'valor', 'fecha'],                // lo que escribe Dani en la historia clínica
  Invitaciones: ['pacienteId', 'hash', 'creada'],                    // enlace personal de acceso (solo la huella)
  Planes: ['pacienteId', 'nombre', 'precio', 'actualizado'],          // plan contratado y precio total
  Pagos: ['id', 'pacienteId', 'concepto', 'importe', 'vence', 'pagado', 'fechaPago', 'metodo', 'factura', 'notas'],
  Movimientos: ['id', 'tipo', 'fecha', 'categoria', 'concepto', 'importe', 'recurrencia', 'hasta', 'notas'], // gastos e ingresos de RCD
  Setter: ['fecha', 'bienvenidas', 'contestadas', 'inboundsInstagram', 'inboundsWhatsapp', 'followUps', 'notas'],   // un día por fila
  Campanas: ['id', 'nombre', 'inicio', 'fin', 'notas', 'creado'],   // campañas de anuncios (fin vacío = en marcha)
  PlantillasDrive: ['id', 'tipo', 'datos', 'actualizado'],   // tratamientos y valoraciones leídos de la carpeta de Drive de Dani
  Llamadas: ['id', 'nombre', 'telefono', 'fecha', 'canal', 'origen', 'lesion', 'encaja', 'resultado', 'objeciones', 'notas', 'pacienteId', 'creado'],
  Tareas: ['id', 'texto', 'fecha', 'hecha', 'hechaEl', 'creado', 'llamadaId', 'hora', 'eventoId'],   // eventoId: su evento en el calendario «RCD · Tareas»   // llamadaId: tarea «volver a contactar» de una llamada en espera
  Objetivos: ['id', 'mes', 'tipo', 'texto', 'meta', 'hecho', 'creado'],
  // Semana del calendario de cada semana publicada: lunes de inicio y día de la semana de cada sesión ({"1":0,"2":3}; 0 = lunes)
  Semanas: ['pacienteId', 'semana', 'inicio', 'dias', 'creado'],
  // Vídeos de valoración, técnica y alta: la petición de Dani, el archivo en Drive y el análisis
  Videos: ['id', 'pacienteId', 'apartado', 'momento', 'prueba', 'nombre', 'lado', 'instrucciones', 'prescripcionId', 'altaId', 'estado', 'fileId', 'mime', 'tamano', 'fpsGrabacion',
    'subido', 'sesion', 'medidas', 'resultado', 'unidad', 'texto', 'comentario', 'imagenId', 'analizado', 'creado', 'vistoPaciente'],   // tipo: llamadas, clientes, ingresos, bienvenidas, inbounds o manual
};

const CONFIG_INICIAL = {
  ADMIN_EMAIL: 'info@rcdclinic.com',
  CLINICA: 'RCD Clinic',
  WHATSAPP: '34684780066',
  APP_URL: 'https://app.rcdclinic.com',
  RESERVA_CALENDARIO: '',
  RECORDATORIO_DOLOR_HORA: '21',
  RECORDATORIO_DOLOR_FRECUENCIA: 'diario',   // diario · cada2 · cada3 · entreno · dias:0,2,4 (0 = lunes) · nunca. Cada paciente puede tener la suya
  RECORDATORIO_ENCUESTA_DIA: '0',   // 0 = domingo
  RECORDATORIO_ENCUESTA_HORA: '18',
  RECORDATORIO_ENCUESTA_REPITE_HORA: '12', // lunes
  ENCUESTA_ABIERTA: 'domingo',   // domingo = solo se puede rellenar desde el correo del domingo hasta el lunes por la noche · siempre
  RECORDATORIOS_ACTIVOS: 'si',
  SETTER_CLAVE_HASH: '',   // clave de la rutina diaria de Claude (solo puede apuntar el Setter). Se genera en Ajustes
  CALENDARIO_ID: '',   // calendario «RCD · Tareas» (lo crea activarCalendario desde el editor de Apps Script)
  // Notificaciones en el móvil (se rellenan desde el panel: Ajustes › Notificaciones)
  PUSH_URL: 'https://app.rcdclinic.com/api/push',   // función de Cloudflare Pages (app/functions/api/push.js)
  PUSH_CLAVE_PUBLICA: '',
  PUSH_SECRETO: '',
  EMAIL_SI_NO_HAY_NOTIFICACIONES: 'si',
  VIDEOS_CARPETA_ID: '',   // carpeta de Drive con los vídeos de los ejercicios (Biblioteca › Sincronizar)
  VIDEOS_PACIENTES_ID: '', // carpeta «RCD · Vídeos de pacientes» (se crea sola con el primer vídeo)
};

/* ============================== Instalación ============================== */

/** Ejecútala una vez desde el editor. Crea la hoja de datos, las pestañas y el recordatorio horario. */
function instalar() {
  const props = PropertiesService.getScriptProperties();
  let ss;
  const id = props.getProperty('HOJA_ID');
  if (id) ss = SpreadsheetApp.openById(id);
  else {
    ss = SpreadsheetApp.create(NOMBRE_HOJA);
    props.setProperty('HOJA_ID', ss.getId());
  }
  Object.keys(TABLAS).forEach(nombre => {
    let sh = ss.getSheetByName(nombre);
    if (!sh) sh = ss.insertSheet(nombre);
    const cols = TABLAS[nombre];
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
    sh.setFrozenRows(1);
  });
  const sobrante = ss.getSheetByName('Hoja 1') || ss.getSheetByName('Sheet1');
  if (sobrante && ss.getSheets().length > 1) ss.deleteSheet(sobrante);
  const cfg = leerConfig_(ss, true);
  Object.keys(CONFIG_INICIAL).forEach(k => { if (!(k in cfg)) anadir_('Config', { clave: k, valor: CONFIG_INICIAL[k] }, ss); });

  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'recordatorios').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('recordatorios').timeBased().everyHours(1).create();

  registrar_('instalar', 'Versión ' + VERSION, ss);
  Logger.log('Listo. Hoja de datos: ' + ss.getUrl());
  return ss.getUrl();
}

/* ============================== Entrada web ============================== */

function doGet() {
  return json_({ ok: true, app: 'RCD Clinic', version: VERSION });
}

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); }
  catch (err) { return json_({ ok: false, error: 'Petición mal formada.' }); }
  try {
    const res = enrutar_(req);
    return json_(Object.assign({ ok: true }, res));
  } catch (err) {
    const msg = err && err.publico ? err.message : 'Algo ha fallado en el servidor. Prueba otra vez en un momento.';
    if (!(err && err.publico)) registrar_('error', (req.action || '?') + ': ' + (err && err.stack || err));
    return json_({ ok: false, error: msg, codigo: err && err.codigo });
  }
}

const ACCIONES_PUBLICAS = { pedirCodigo: 1, verificarCodigo: 1, invitacion: 1, entrarConEnlace: 1, setterAutomatico: 1 };
const ACCIONES_PACIENTE = { videoEjercicio: 1, codigoApp: 1, iniciarSubida: 1, subirTrozo: 1, videoSubido: 1, verVideo: 1, imagenVideo: 1, videoVisto: 1, yo: 1, guardarEjercicio: 1, guardarSesion: 1, guardarDolor: 1, guardarEncuesta: 1, guardarCuestionario: 1, resultadoAlta: 1, progreso: 1, salir: 1, guardarAviso: 1, quitarAviso: 1, guardarPresesion: 1 };
const ACCIONES_ADMIN = { cuestionarioVisto: 1, pedirVideos: 1, videos: 1, accesoVideo: 1, guardarAnalisis: 1, borrarVideo: 1, imagenVideo: 1, darBaja: 1, ventas: 1, actualizarPlantillas: 1, pedirPruebaAlta: 1, guardarSetter: 1, guardarCampana: 1, borrarCampana: 1, claveSetter: 1, guardarLlamada: 1, borrarLlamada: 1, gestion: 1, guardarTarea: 1, borrarTarea: 1, guardarObjetivo: 1, borrarObjetivo: 1, bandeja: 1, pacientes: 1, ficha: 1, crearPaciente: 1, editarPaciente: 1, publicarSemana: 1, guardarAlta: 1, darAlta: 1, guardarBiblioteca: 1, config: 1, guardarConfig: 1, salir: 1, guardarHistoria: 1, codigoManual: 1, enlaceAcceso: 1, guardarFinanzasPaciente: 1, finanzas: 1, guardarMovimiento: 1, borrarMovimiento: 1, sincronizarVideos: 1 };

function enrutar_(req) {
  const a = req.action;
  if (ACCIONES_PUBLICAS[a]) return ACC[a](req);
  const quien = autenticar_(req.token);
  if (quien.rol === 'admin' && ACCIONES_ADMIN[a]) return ACC[a](req, quien);
  if (quien.rol === 'paciente' && ACCIONES_PACIENTE[a]) return ACC[a](req, quien);
  throw publico_('No tienes permiso para hacer eso.', 'permiso');
}

/* ============================== Acciones ============================== */

const ACC = {
  /* ---------- Acceso ---------- */
  pedirCodigo(req) {
    const inv = req.invitacion ? invitacion_(req.invitacion) : null;   // con enlace personal, el email lo pone el motor
    const email = inv ? canonEmail_(inv.email) : canonEmail_(req.email);
    if (!email) throw publico_('Escribe un email válido.');
    const cfg = leerConfig_();
    const esAdmin = email === canonEmail_(cfg.ADMIN_EMAIL);
    const paciente = buscar_('Pacientes', p => canonEmail_(p.email) === email && !accesoCerrado_(p))[0];
    // Misma respuesta exista o no el email, para no revelar quién es paciente (pero queda en el Registro para Dani).
    if (!esAdmin && !paciente) { registrar_('codigo', 'Pedido con un email sin acceso: ' + normEmail_(req.email)); return { enviado: true }; }
    // Solo se sustituye el último código por email: los códigos que Dani manda por WhatsApp siguen valiendo
    const previos = buscar_('Codigos', c => c.email === email && tipoCodigo_(c) === 'email');
    if (previos.some(c => Date.now() - new Date(c.creado).getTime() < 60 * 1000)) throw publico_('Espera un minuto antes de pedir otro código.');
    borrar_('Codigos', c => c.email === email && tipoCodigo_(c) === 'email');
    const codigo = String(Math.floor(100000 + Math.random() * 900000));
    anadir_('Codigos', { email, hash: hash_(codigo), expira: new Date(Date.now() + CODIGO_MINUTOS * 60000).toISOString(), intentos: 0, creado: new Date().toISOString(), tipo: 'email', usos: 0 });
    const destino = esAdmin ? normEmail_(cfg.ADMIN_EMAIL) : normEmail_(paciente.email);
    try {
      MailApp.sendEmail({
        to: destino,
        subject: `Tu código de acceso a ${cfg.CLINICA}: ${codigo}`,
        htmlBody: plantillaEmail_(cfg, `Tu código de acceso es`, `<p style="font-size:34px;letter-spacing:6px;font-weight:700;margin:12px 0">${codigo}</p><p>Caduca en ${CODIGO_MINUTOS} minutos. Si no lo has pedido tú, ignora este mensaje.</p>`),
        name: cfg.CLINICA,
      });
      registrar_('codigo', 'Código enviado a ' + destino);
    } catch (e) { registrar_('codigo', 'No se pudo enviar el email a ' + destino + ': ' + e); }   // el paciente puede entrar con el código de Dani
    return { enviado: true };
  },

  verificarCodigo(req) {
    const inv = req.invitacion ? invitacion_(req.invitacion) : null;
    const email = inv ? canonEmail_(inv.email) : canonEmail_(req.email);
    const codigo = String(req.codigo || '').replace(/\D/g, '');
    borrar_('Codigos', c => c.email === email && new Date(c.expira).getTime() < Date.now());   // caducados fuera
    const filas = buscar_('Codigos', c => c.email === email && tipoCodigo_(c) !== 'correo');
    if (!filas.length) throw publico_('Ese código ya no vale. Pide uno nuevo o pídeselo a Dani por WhatsApp.', 'codigo');
    const fila = filas.filter(c => c.hash === hash_(codigo))[0];
    if (!fila) {
      // Los fallos cuentan para todos los códigos de ese email: 5 fallos y hay que pedir otro
      const n = Math.max.apply(null, filas.map(c => Number(c.intentos) || 0)) + 1;
      if (n >= CODIGO_INTENTOS) { borrar_('Codigos', c => c.email === email); throw publico_('Demasiados intentos. Pide un código nuevo a Dani.', 'codigo'); }
      actualizar_('Codigos', c => c.email === email, { intentos: n });
      throw publico_('Código incorrecto.', 'codigo');
    }
    // El código del email vale una vez; el de Dani y el de la app instalada, unas cuantas (Safari + app instalada)
    const usos = (Number(fila.usos) || 0) + 1, max = USOS_CODIGO[tipoCodigo_(fila)] || 1;
    if (usos >= max) borrar_('Codigos', c => c.email === email && c.hash === fila.hash);
    else actualizar_('Codigos', c => c.email === email && c.hash === fila.hash, { usos, intentos: 0 });
    return abrirSesion_(email);
  },

  /** Botón «Abrir RCD» de los emails: entra sin código (el enlace solo lo tiene quien recibe su correo). */
  entrarConEnlace(req) {
    const h = hash_(String(req.enlace || ''));
    const fila = buscar_('Codigos', c => c.hash === h && tipoCodigo_(c) === 'correo')[0];
    if (!fila || new Date(fila.expira).getTime() < Date.now()) throw publico_('Este enlace del correo ha caducado. Entra con tu email o pídele un código a Dani.', 'codigo');
    const usos = (Number(fila.usos) || 0) + 1;
    if (usos >= USOS_CODIGO.correo) borrar_('Codigos', c => c.hash === h); else actualizar_('Codigos', c => c.hash === h, { usos });
    return abrirSesion_(fila.email);
  },

  /** Enlace personal: muestra a quién pertenece (para el «¿Eres tú?») sin revelar el email completo. */
  invitacion(req) {
    const p = invitacion_(req.invitacion);
    return { nombre: p.nombre, email: ocultarEmail_(p.email) };
  },

  /** Dani genera el enlace personal del paciente (anula el anterior). */
  enlaceAcceso(req) {
    const p = paciente_(req.pacienteId);
    const cerrado = accesoCerrado_(p);
    if (cerrado) throw publico_(cerrado === 'plan' ? 'Su plan ha terminado: amplía la duración en la pestaña Datos.' : 'Este paciente está de alta, de baja o archivado.');
    // Con el enlace va también un código para WhatsApp: así no depende de que le llegue el email
    return { token: nuevaInvitacion_(p.id), codigo: codigoDani_(p), horas: HORAS_CODIGO.dani };
  },

  /** Código para el paciente por WhatsApp (sin email). Vale 3 días y para varios dispositivos. */
  codigoManual(req) {
    const p = paciente_(req.pacienteId);
    if (p.estado === 'archivado') throw publico_('Este paciente está archivado.');
    return { codigo: codigoDani_(p), email: normEmail_(p.email), horas: HORAS_CODIGO.dani };
  },

  /** El paciente, ya dentro desde Safari, saca un código para entrar en la app instalada (iPhone no comparte la sesión). */
  codigoApp(req, q) {
    const p = paciente_(q.pacienteId), email = canonEmail_(p.email);
    const codigo = String(Math.floor(100000 + Math.random() * 900000));
    conBloqueo_(() => {
      borrar_('Codigos', c => c.email === email && tipoCodigo_(c) === 'app');
      anadir_('Codigos', { email, hash: hash_(codigo), expira: new Date(Date.now() + HORAS_CODIGO.app * 3600000).toISOString(), intentos: 0, creado: new Date().toISOString(), tipo: 'app', usos: 0 });
    });
    return { codigo, email: normEmail_(p.email), minutos: HORAS_CODIGO.app * 60 };
  },

  salir(req) {
    borrar_('Accesos', a => a.hash === hash_(req.token));
    return {};
  },

  /* ---------- Paciente ---------- */
  yo(req, q) {
    const p = paciente_(q.pacienteId);
    const semana = semanaDe_(p);
    const presc = buscar_('Prescripcion', x => x.pacienteId === p.id && Number(x.semana) === semana && esSi_(x.publicada)).sort(porDiaOrden_);
    const hoy = fecha_(new Date());
    const series = buscar_('Series', s => s.pacienteId === p.id && Number(s.semana) === semana);
    const ejercicios = buscar_('Ejercicios', s => s.pacienteId === p.id && Number(s.semana) === semana);
    const sesiones = buscar_('Sesiones', s => s.pacienteId === p.id && Number(s.semana) === semana);
    const dolor = ultimosDias_(buscar_('Dolor', d => d.pacienteId === p.id), 14);
    const mensaje = buscar_('Mensajes', m => m.pacienteId === p.id && Number(m.semana) <= semana).sort((a, b) => b.semana - a.semana)[0];
    const semEnc = semanaEncuesta_(p, leerConfig_(), new Date());
    const encuesta = buscar_('Encuestas', e => e.pacienteId === p.id && Number(e.semana) === semEnc)[0];
    const mes = Math.floor((semana - 1) / 4) + 1;
    const cuestionarioHecho = buscar_('Cuestionarios', c => c.pacienteId === p.id && Number(c.semana) > (mes - 1) * 4 && Number(c.semana) <= mes * 4)[0];
    const alta = buscar_('Alta', a => a.pacienteId === p.id);
    const cfg = leerConfig_();
    return {
      paciente: publicoPaciente_(p), semana, hoy,
      prescripcion: presc.map(x => conBiblioteca_(limpiarPresc_(x))),
      finanzas: finanzasPaciente_(p.id),
      series: series.map(s => ({ prescripcionId: s.prescripcionId, serie: Number(s.serie), valor: num_(s.valor), kg: num_(s.kg), hecha: esSi_(s.hecha), fecha: fecha_(s.fecha) })),
      ejercicios: ejercicios.map(x => ({ prescripcionId: x.prescripcionId, dolor: num_(x.dolor), distancia: num_(x.distancia), tiempo: num_(x.tiempo), velMax: num_(x.velMax), fecha: fecha_(x.fecha) })),
      sesiones: sesiones.map(s => ({ dia: Number(s.dia), dolorAntes: num_(s.dolorAntes), dolorDespues: num_(s.dolorDespues), minutos: num_(s.minutos), dificultad: num_(s.dificultad), fecha: fecha_(s.fecha), sinHacer: listaSinHacer_(s) })),
      dolor: dolor.map(d => ({ fecha: fecha_(d.fecha), dolor: num_(d.dolor) })),
      mensaje: mensaje ? mensaje.texto : '',
      encuestaHecha: !!encuesta,
      encuestaSemana: semEnc,
      encuestaAbierta: encuestaAbierta_(cfg, new Date()),
      encuestaAbre: encuestaAbreTexto_(cfg),
      revisionMensual: semana % 4 === 0 || (semana > 1 && (semana - 1) % 4 === 0) ? { tipo: p.cuestionario, mes, hecha: !!cuestionarioHecho } : null,
      plantillaDrive: plantillasDrive_().plantillas.find(t => t.id === p.plantilla) || null,
      alta: alta.map(a => ({ id: a.id, prueba: a.prueba, criterio: a.criterio, resultado: a.resultado || '', superada: esSi_(a.superada), pedida: esperaAlta_(a), cuestionario: cuestionarioDeAlta_(a, p) })),
      contacto: { whatsapp: cfg.WHATSAPP, reservaCalendario: cfg.RESERVA_CALENDARIO },
      avisos: { clave: cfg.PUSH_CLAVE_PUBLICA || '', activados: buscar_('Avisos', a => a.pacienteId === p.id).length },
      presesion: { hecha: buscar_('Presesion', x => x.pacienteId === p.id).length > 0 },
      semanaInfo: semanaInfo_(p, semana),
      videos: videosDe_(p.id, true),
    };
  },

  guardarEjercicio(req, q) {
    const p = paciente_(q.pacienteId);
    const pr = buscar_('Prescripcion', x => x.id === req.prescripcionId && x.pacienteId === p.id)[0];
    if (!pr) throw publico_('Ese ejercicio no está en tu plan.');
    const ahora = new Date().toISOString();
    // Se prepara y valida todo antes de borrar lo anterior del mismo día
    const series = (req.series || []).slice(0, 20).map((s, i) => ({ id: id_(), pacienteId: p.id, fecha: ahora, semana: pr.semana, dia: pr.dia, prescripcionId: pr.id, serie: i + 1, valor: num_(s.valor), kg: num_(s.kg), hecha: s.hecha ? 'si' : 'no' }));
    const resumen = { id: id_(), pacienteId: p.id, fecha: ahora, semana: pr.semana, dia: pr.dia, prescripcionId: pr.id, dolor: dolor_(req.dolor, true), distancia: num_(req.distancia), tiempo: num_(req.tiempo), velMax: num_(req.velMax) };
    conBloqueo_(() => {
      borrar_('Series', s => s.prescripcionId === pr.id && fecha_(s.fecha) === fecha_(ahora));
      series.forEach(f => anadir_('Series', f));
      borrar_('Ejercicios', s => s.prescripcionId === pr.id && fecha_(s.fecha) === fecha_(ahora));
      anadir_('Ejercicios', resumen);
    });
    return {};
  },

  guardarSesion(req, q) {
    const p = paciente_(q.pacienteId), semana = semanaDe_(p), dia = Number(req.dia) || 1;
    // Sesión guardada sin terminar: los ejercicios que marca como no hechos (solo los de ese día de su semana)
    const ids = Array.isArray(req.sinHacer) ? req.sinHacer.map(String) : [];
    const sinHacer = ids.length ? buscar_('Prescripcion', x => x.pacienteId === p.id && Number(x.semana) === semana && Number(x.dia) === dia && ids.indexOf(String(x.id)) >= 0).sort(porDiaOrden_).map(x => texto_(x.ejercicio, 120)) : [];
    anadir_('Sesiones', { id: id_(), pacienteId: p.id, fecha: new Date().toISOString(), semana, dia, dolorAntes: dolor_(req.dolorAntes, true), dolorDespues: dolor_(req.dolorDespues), minutos: num_(req.minutos), comentario: texto_(req.comentario, 1000), dificultad: dolor_(req.dificultad, true), sinHacer: sinHacer.join(' · ') });
    return {};
  },

  guardarDolor(req, q) {
    const p = paciente_(q.pacienteId);
    // Se puede apuntar el de hoy o el de un día de los últimos 7 que se le olvidó
    const hoy = fecha_(new Date()), dia = req.fecha ? fechaTexto_(req.fecha) : hoy;
    const atras = Math.round((new Date(hoy + 'T12:00:00') - new Date(dia + 'T12:00:00')) / 86400000);
    if (!dia || atras < 0 || atras > 7) throw publico_('Solo puedes apuntar el dolor de hoy o de los últimos 7 días.');
    const fila = { id: id_(), pacienteId: p.id, fecha: dia === hoy ? new Date().toISOString() : dia + 'T12:00:00.000Z', dolor: dolor_(req.dolor), nota: texto_(req.nota, 500) }; // valida antes de borrar nada
    conBloqueo_(() => {
      borrar_('Dolor', d => d.pacienteId === p.id && fecha_(d.fecha) === dia);
      anadir_('Dolor', fila);
    });
    return {};
  },

  guardarEncuesta(req, q) {
    const p = paciente_(q.pacienteId);
    const cfg = leerConfig_();
    if (!encuestaAbierta_(cfg, new Date())) throw publico_(`Tu diario semanal se abre ${encuestaAbreTexto_(cfg)}. Te avisaremos.`, 'cerrada');
    const semana = semanaEncuesta_(p, cfg, new Date());
    conBloqueo_(() => {
      borrar_('Encuestas', e => e.pacienteId === p.id && Number(e.semana) === semana);
      anadir_('Encuestas', { id: id_(), pacienteId: p.id, semana, fecha: new Date().toISOString(), respuestas: JSON.stringify(req.respuestas || {}) });
    });
    return {};
  },

  guardarCuestionario(req, q) {
    const p = paciente_(q.pacienteId);
    const tipo = String(req.tipo || '');
    if (!/^(VISA-A|VISA-P|VISA-H|LEFS)$/.test(tipo)) throw publico_('Cuestionario desconocido.');
    const max = tipo === 'LEFS' ? 80 : 100;
    const punt = Math.max(0, Math.min(max, Math.round(Number(req.puntuacion) || 0)));
    anadir_('Cuestionarios', { id: id_(), pacienteId: p.id, tipo, fecha: new Date().toISOString(), semana: semanaDe_(p), puntuacion: punt, respuestas: JSON.stringify(req.respuestas || []) });
    // Si Dani le había pedido este cuestionario como prueba de alta, el resultado se apunta solo
    actualizar_('Alta', a => a.pacienteId === p.id && esperaAlta_(a) && cuestionarioDeAlta_(a, p) === tipo, { resultado: punt + ' puntos', pedida: 'respondida', fecha: new Date().toISOString() });
    return {};
  },

  progreso(req, q) {
    return resumenProgreso_(paciente_(q.pacienteId));
  },

  /* ---------- Panel de Dani ---------- */
  pacientes() {
    return { pacientes: buscar_('Pacientes', p => p.estado !== 'archivado').map(p => Object.assign(publicoPaciente_(p), resumenCorto_(p))) };
  },

  bandeja() {
    const tareas = [];
    const hoy = new Date();
    buscar_('Pacientes', p => p.estado === 'activo').forEach(p => {
      const semana = semanaDe_(p);
      const enc = buscar_('Encuestas', e => e.pacienteId === p.id && Number(e.semana) === semana)[0];
      const publicada = buscar_('Prescripcion', x => x.pacienteId === p.id && Number(x.semana) === semana + 1 && esSi_(x.publicada)).length > 0;
      if (enc && !publicada) tareas.push({ tipo: 'revision', pacienteId: p.id, titulo: `Revisar la semana ${semana} de ${p.nombre}`, detalle: 'Encuesta recibida el ' + fechaLarga_(enc.fecha) });
      const altos = buscar_('Sesiones', s => s.pacienteId === p.id && Number(s.dolorDespues) > 4 && (hoy - new Date(s.fecha)) < 2 * 86400000)
        .concat(buscar_('Dolor', d => d.pacienteId === p.id && Number(d.dolor) > 4 && (hoy - new Date(d.fecha)) < 2 * 86400000));
      if (altos.length) { const x = altos[altos.length - 1]; tareas.push({ tipo: 'dolor', pacienteId: p.id, titulo: `${p.nombre}: dolor ${x.dolorDespues || x.dolor}/10`, detalle: x.comentario ? `«${x.comentario}»` : fechaLarga_(x.fecha) }); }
      const ultimo = ultimaActividad_(p.id);
      if (ultimo && (hoy - ultimo) > 3 * 86400000) tareas.push({ tipo: 'silencio', pacienteId: p.id, titulo: `${p.nombre} lleva ${Math.floor((hoy - ultimo) / 86400000)} días sin registrar`, detalle: 'Último registro: ' + fechaLarga_(ultimo) });
      const cu = buscar_('Cuestionarios', c => c.pacienteId === p.id && !esSi_(c.visto) && (hoy - new Date(c.fecha)) < 14 * 86400000).pop();   // hasta que Dani lo abre
      if (cu) tareas.push({ tipo: 'mensual', pacienteId: p.id, titulo: `${p.nombre} completó su cuestionario ${cu.tipo}`, detalle: `${cu.puntuacion} puntos` });
    });
    buscar_('Pacientes', p => p.estado === 'pendiente').forEach(p => tareas.push({ tipo: 'nuevo', pacienteId: p.id, titulo: `${p.nombre}: pendiente de su primer acceso`, detalle: 'Tiene que entrar con su email' }));
    // Formularios pre-sesión recibidos y aún sin valorar
    buscar_('Presesion', () => true).forEach(x => {
      const p = buscar_('Pacientes', y => y.id === x.pacienteId && y.estado !== 'archivado')[0];
      if (!p) return;
      const valorada = buscar_('Historia', h => h.pacienteId === p.id && h.clave === 'valorada' && h.valor === 'si').length > 0;
      if (!valorada) tareas.push({ tipo: 'valoracion', pacienteId: p.id, titulo: `Nueva valoración: ${p.nombre}`, detalle: 'Rellenó el formulario pre-sesión el ' + fechaLarga_(x.fecha) });
    });
    // Vídeos que el paciente ya ha subido y Dani aún no ha analizado
    const porPaciente = {};
    buscar_('Videos', v => v.estado === 'subido').forEach(v => (porPaciente[v.pacienteId] = porPaciente[v.pacienteId] || []).push(v));
    Object.keys(porPaciente).forEach(pid => {
      const p = buscar_('Pacientes', y => y.id === pid && y.estado !== 'archivado')[0]; if (!p) return;
      const vs = porPaciente[pid];
      tareas.push({ tipo: 'video', pacienteId: pid, titulo: vs.length === 1 ? `${p.nombre} ha subido un vídeo: ${vs[0].nombre}` : `${p.nombre} ha subido ${vs.length} vídeos`, detalle: 'Pendiente de analizar · ' + APARTADOS_VIDEO[vs[0].apartado] });
    });
    // Pruebas de alta que el paciente ya ha respondido y Dani aún no ha revisado
    buscar_('Alta', a => a.pedida === 'respondida' && !esSi_(a.superada)).forEach(a => {
      const p = buscar_('Pacientes', y => y.id === a.pacienteId && y.estado !== 'archivado')[0]; if (!p) return;
      tareas.push({ tipo: 'alta', pacienteId: p.id, titulo: `${p.nombre} ha hecho la prueba: ${a.prueba}`, detalle: `Resultado: ${a.resultado} · criterio: ${a.criterio}` });
    });
    // Plantillas de Drive con algo que revisar
    const avP = plantillasDrive_().avisos;
    if (avP.length) tareas.push({ tipo: 'plantillas', pacienteId: '', titulo: `Plantillas: ${avP.length} aviso${avP.length > 1 ? 's' : ''} por revisar`, detalle: avP[0] });
    // Tus tareas pendientes (Gestión) van arriba del todo en «Para hoy»
    sincronizarCalendario_();
    const misTareas = buscar_('Tareas', t => !esSi_(t.hecha)).map(publicoTarea_).sort(ordenTareas_);
    // Setter sin apuntar: solo con una campaña de anuncios en marcha, y cuando ya faltan 5 días o más
    // (desde que empezó la campaña, hasta ayer). Así avisa como mucho cada 5 días. Un día sin actividad se apunta con ceros.
    let setter = null;
    const hoyS = fecha_(new Date());
    const campana = buscar_('Campanas', c => !c.fin && fecha_(c.inicio) <= hoyS)[0];
    if (campana) {
      const hechos = {}; buscar_('Setter', () => true).forEach(x => hechos[fecha_(x.fecha)] = 1);
      const inicio = fecha_(campana.inicio), faltan = [];
      for (let i = 14; i >= 1; i--) { const d = fecha_(new Date(Date.now() - i * 86400000)); if (d >= inicio && !hechos[d]) faltan.push(d); }
      if (faltan.length >= DIAS_AVISO_SETTER) setter = { desde: faltan[0], faltan: faltan.length, campana: campana.nombre || '' };
    }
    const mes = fecha_(new Date()).slice(0, 7);
    const objetivos = buscar_('Objetivos', o => o.mes === mes).map(o => publicoObjetivo_(o, mes));
    return { tareas, misTareas, setter, objetivos };
  },

  ficha(req) {
    const p = paciente_(req.pacienteId);
    const semana = semanaDe_(p);
    return {
      paciente: publicoPaciente_(p), semana,
      prescripcion: buscar_('Prescripcion', x => x.pacienteId === p.id).sort(porDiaOrden_).map(limpiarPresc_),
      encuestas: buscar_('Encuestas', e => e.pacienteId === p.id).map(e => ({ semana: Number(e.semana), fecha: fecha_(e.fecha), respuestas: parse_(e.respuestas, {}) })),
      cuestionarios: buscar_('Cuestionarios', c => c.pacienteId === p.id).map(c => ({ tipo: c.tipo, semana: Number(c.semana), fecha: fecha_(c.fecha), puntuacion: num_(c.puntuacion), respuestas: parse_(c.respuestas, []) })),
      sesiones: buscar_('Sesiones', s => s.pacienteId === p.id).map(s => ({ semana: Number(s.semana), dia: Number(s.dia), fecha: fecha_(s.fecha), dolorAntes: num_(s.dolorAntes), dolorDespues: num_(s.dolorDespues), minutos: num_(s.minutos), dificultad: num_(s.dificultad), comentario: s.comentario, sinHacer: listaSinHacer_(s) })),
      ejercicios: buscar_('Ejercicios', s => s.pacienteId === p.id).map(x => ({ semana: Number(x.semana), prescripcionId: x.prescripcionId, dolor: num_(x.dolor), distancia: num_(x.distancia), velMax: num_(x.velMax), fecha: fecha_(x.fecha) })),
      series: buscar_('Series', s => s.pacienteId === p.id).map(s => ({ semana: Number(s.semana), prescripcionId: s.prescripcionId, serie: Number(s.serie), valor: num_(s.valor), kg: num_(s.kg), hecha: esSi_(s.hecha) })),
      dolor: buscar_('Dolor', d => d.pacienteId === p.id).map(d => ({ fecha: fecha_(d.fecha), dolor: num_(d.dolor), nota: d.nota })),
      alta: buscar_('Alta', a => a.pacienteId === p.id).map(a => ({ id: a.id, prueba: a.prueba, criterio: a.criterio, resultado: a.resultado, superada: esSi_(a.superada), pedida: esperaAlta_(a) ? fecha_(a.pedida) : '', respondida: a.pedida === 'respondida', cuestionario: cuestionarioDeAlta_(a, p) })),
      mensajes: buscar_('Mensajes', m => m.pacienteId === p.id).map(m => ({ semana: Number(m.semana), texto: m.texto })),
      progreso: resumenProgreso_(p),
      presesion: (x => x ? { fecha: fecha_(x.fecha), version: x.version, respuestas: parse_(x.respuestas, {}) } : null)(buscar_('Presesion', x => x.pacienteId === p.id)[0]),
      consentimientos: buscar_('Consentimientos', c => c.pacienteId === p.id).map(c => ({ documento: c.documento, version: c.version, aceptado: esSi_(c.aceptado), fecha: fecha_(c.fecha) })),
      historia: buscar_('Historia', h => h.pacienteId === p.id).reduce((o, h) => (o[h.clave] = String(h.valor), o), {}),
      finanzas: finanzasPaciente_(p.id),
      videos: videosDe_(p.id),
      semanas: Array.from({ length: Math.max(semana, ...buscar_('Prescripcion', x => x.pacienteId === p.id).map(x => Number(x.semana) || 1)) }, (_, i) => semanaInfo_(p, i + 1)),
    };
  },

  crearPaciente(req) {
    const email = normEmail_(req.email);
    if (!email) throw publico_('Falta un email válido.');
    const canon = canonEmail_(email);
    if (!texto_(req.nombre, 120)) throw publico_('Falta el nombre.');
    if (buscar_('Pacientes', p => canonEmail_(p.email) === canon && p.estado !== 'archivado').length) throw publico_('Ya hay un paciente con ese email.');
    const p = {
      id: id_(), nombre: texto_(req.nombre, 120), email, telefono: texto_(req.telefono, 30), plantilla: texto_(req.plantilla, 80),   // id de protocolo o el nombre de otra lesión
      plan: texto_(req.plan, 60), semanas: Number(req.semanas) || 12, fechaInicio: req.fechaInicio || lunesDe_(new Date()),
      estado: 'pendiente', semanaActual: 1, cuestionario: texto_(req.cuestionario, 10), creado: new Date().toISOString(), notas: '',
      canal: canalLibre_(req.canal), deporte: texto_(req.deporte, 40), fechaSalida: '', motivoBaja: '',
    };
    anadir_('Pacientes', p);
    // Si viene de una llamada de venta, la llamada queda como «compró» y enlazada al paciente
    if (req.llamadaId) actualizar_('Llamadas', l => l.id === String(req.llamadaId), { resultado: 'compro', pacienteId: p.id });
    (req.alta || []).forEach(a => anadir_('Alta', { id: id_(), pacienteId: p.id, prueba: texto_(a.prueba, 200), criterio: texto_(a.criterio, 200), resultado: '', superada: 'no', fecha: '' }));
    registrar_('paciente', 'Creado ' + p.id);
    return { paciente: publicoPaciente_(p), token: nuevaInvitacion_(p.id), codigo: codigoDani_(p), horas: HORAS_CODIGO.dani };
  },

  editarPaciente(req) {
    const campos = {};
    ['nombre', 'telefono', 'plan', 'estado', 'notas', 'cuestionario', 'canal', 'deporte', 'motivoBaja', 'ladoLesion', 'recordatorioDolor'].forEach(k => { if (k in req.cambios) campos[k] = texto_(req.cambios[k], 2000); });
    if ('canal' in campos) campos.canal = canalLibre_(campos.canal);
    if ('deporte' in campos) campos.deporte = campos.deporte.slice(0, 40);
    if ('recordatorioDolor' in campos) campos.recordatorioDolor = frecuencia_(campos.recordatorioDolor);
    if ('ladoLesion' in campos) campos.ladoLesion = opcion_(campos.ladoLesion, ['derecha', 'izquierda', 'ambas']);
    if ('semanaActual' in req.cambios) campos.semanaActual = Number(req.cambios.semanaActual) || 1;
    if ('semanas' in req.cambios) campos.semanas = Number(req.cambios.semanas) || 12;
    actualizar_('Pacientes', p => p.id === req.pacienteId, campos);
    if (campos.estado === 'alta' || campos.estado === 'baja' || campos.estado === 'archivado') cerrarAccesos_(req.pacienteId);
    return { paciente: publicoPaciente_(paciente_(req.pacienteId)) };
  },

  /** Publica (o republica) la prescripción de una semana, guarda las decisiones y el mensaje. */
  publicarSemana(req) {
    const p = paciente_(req.pacienteId);
    const semana = Number(req.semana);
    if (!semana) throw publico_('Falta la semana.');
    conBloqueo_(() => {
      // Si se corrige una semana ya publicada, los ejercicios que siguen conservan su id: así no se pierden las series,
      // el dolor ni el cardio que el paciente ya haya apuntado.
      const previas = {}; buscar_('Prescripcion', x => x.pacienteId === p.id && Number(x.semana) === semana).forEach(x => { previas[x.id] = 1; });
      const usados = {};
      const idDe = e => { const k = String(e.id || ''); if (k && previas[k] && !usados[k]) { usados[k] = 1; return k; } return id_(); };
      borrar_('Prescripcion', x => x.pacienteId === p.id && Number(x.semana) === semana);
      (req.ejercicios || []).forEach((e, i) => anadir_('Prescripcion', {
        id: idDe(e), pacienteId: p.id, semana, dia: Number(e.dia) || 1, orden: i + 1, tipo: e.tipo === 'cardio' ? 'cardio' : 'fuerza',
        ejercicio: texto_(e.ejercicio, 160), series: num_(e.series), valor: texto_(e.valor, 40), unidad: texto_(e.unidad, 20), kg: num_(e.kg),
        tempo: texto_(e.tempo, 20), descanso: texto_(e.descanso, 20), indicacion: texto_(e.indicacion, 500), video: texto_(e.video, 300), publicada: 'si', creado: new Date().toISOString(),
        cardio: e.tipo === 'cardio' ? cardioTexto_(e.cardio) : '',
      }));
      (req.decisiones || []).forEach(d => anadir_('Decisiones', {
        id: id_(), pacienteId: p.id, semana, prescripcionId: texto_(d.prescripcionId, 60), ejercicio: texto_(d.ejercicio, 160), accion: texto_(d.accion, 20),
        propuesta: JSON.stringify(d.propuesta || {}), final: JSON.stringify(d.final || {}), dolorMedio: num_(d.dolorMedio), fecha: new Date().toISOString(),
      }));
      borrar_('Mensajes', m => m.pacienteId === p.id && Number(m.semana) === semana);
      if (req.mensaje) anadir_('Mensajes', { id: id_(), pacienteId: p.id, semana, texto: texto_(req.mensaje, 1500), fecha: new Date().toISOString() });
      if (semana > Number(p.semanaActual || 0)) actualizar_('Pacientes', x => x.id === p.id, { semanaActual: semana });
      // Fases del paciente tal como Dani las deja al publicar (o corregir) la semana
      if (Array.isArray(req.fases)) {
        const fs = fasesTexto_(req.fases), n = Number(req.faseActual);
        actualizar_('Pacientes', x => x.id === p.id, { fases: fs ? JSON.stringify(fs) : '', faseActual: fs && req.faseActual !== null && req.faseActual !== '' && n >= 0 && n < fs.length ? Math.round(n) : '' });
      }
      // Qué semana del calendario es y qué día de la semana toca cada sesión
      const sesiones = [...new Set((req.ejercicios || []).map(e => Number(e.dia) || 1))].sort((a, b) => a - b);
      const info = semanaInfo_(p, semana, { inicio: req.inicio, dias: req.dias, sesiones });
      borrar_('Semanas', x => x.pacienteId === p.id && Number(x.semana) === semana);
      anadir_('Semanas', { pacienteId: p.id, semana, inicio: info.inicio, dias: JSON.stringify(info.dias), creado: new Date().toISOString() });
    });
    let aviso = null;
    if (req.avisar && p.estado === 'activo') {
      const cfg = leerConfig_();
      // Primero notificación en el móvil; el email solo si no tiene notificaciones activadas (y está permitido en Ajustes)
      const enviadas = notificar_(cfg, p.id, `Tu semana ${semana} ya está lista`, 'Dani ha preparado tu plan. Ábrelo para ver tus ejercicios.', cfg.APP_URL);
      if (enviadas > 0) aviso = 'notificacion';
      else if (cfg.EMAIL_SI_NO_HAY_NOTIFICACIONES !== 'no') {
        enviar_(cfg, p, `Tu semana ${semana} ya está lista`, `Hola ${nombrePila_(p.nombre)}`, `<p>Dani ha preparado tu semana ${semana}.</p>${req.mensaje ? `<p><i>«${escapar_(req.mensaje)}»</i></p>` : ''}`);
        aviso = 'email';
      }
    }
    return { aviso };
  },

  /* ---------- Notificaciones en el móvil ---------- */
  guardarAviso(req, q) {
    const s = req.suscripcion || {};
    const endpoint = String(s.endpoint || ''), keys = s.keys || {};
    if (!/^https:\/\/[^\s]+$/.test(endpoint) || endpoint.length > 1000 || !keys.p256dh || !keys.auth) throw publico_('No se ha podido activar el aviso en este móvil.');
    conBloqueo_(() => {
      borrar_('Avisos', a => a.endpoint === endpoint);
      anadir_('Avisos', { pacienteId: q.pacienteId, endpoint, p256dh: texto_(keys.p256dh, 200), auth: texto_(keys.auth, 100), creado: new Date().toISOString() });
    });
    return { activados: buscar_('Avisos', a => a.pacienteId === q.pacienteId).length };
  },

  /** Formulario pre-sesión + consentimientos. Los tres consentimientos principales son obligatorios. */
  guardarPresesion(req, q) {
    const p = paciente_(q.pacienteId);
    const c = req.consentimientos || {};
    if (!c.privacidad || !c.informado || !c.condiciones) throw publico_('Para continuar tienes que aceptar la política de privacidad, el consentimiento informado y las condiciones.');
    const r = req.respuestas || {};
    const limpio = {};
    Object.keys(r).slice(0, 120).forEach(k => { if (/^[a-zA-Z0-9_]{1,40}$/.test(k)) limpio[k] = texto_(r[k], 3000); });
    if (!limpio.nombre) throw publico_('Falta tu nombre.');
    const version = texto_(req.version, 20) || 'v1';
    const ahora = new Date().toISOString();
    conBloqueo_(() => {
      borrar_('Presesion', x => x.pacienteId === p.id);
      anadir_('Presesion', { pacienteId: p.id, fecha: ahora, version, respuestas: JSON.stringify(limpio) });
      ['privacidad', 'informado', 'condiciones', 'grabacion', 'docencia', 'rrss', 'comerciales'].forEach(d =>
        anadir_('Consentimientos', { pacienteId: p.id, documento: d, version, aceptado: c[d] ? 'si' : 'no', fecha: ahora }));
      const cambios = {};
      if (!p.telefono && limpio.telefono) cambios.telefono = limpio.telefono.replace(/[^\d+]/g, '');
      if (Object.keys(cambios).length) actualizar_('Pacientes', x => x.id === p.id, cambios);
    });
    registrar_('presesion', p.id);
    return {};
  },

  quitarAviso(req, q) {
    borrar_('Avisos', a => a.pacienteId === q.pacienteId && a.endpoint === String(req.endpoint || ''));
    return {};
  },

  /** Dani pide una prueba de alta: con vídeo (una o las dos piernas) o sin vídeo (el paciente apunta su resultado
      o, si es un cuestionario, lo rellena en la app). */
  pedirPruebaAlta(req) {
    const a = buscar_('Alta', x => x.id === String(req.altaId || ''))[0];
    if (!a) throw publico_('No encuentro esa prueba de alta.');
    const p = paciente_(a.pacienteId), cfg = leerConfig_();
    if (req.video && !cuestionarioDeAlta_(a, p)) {
      const lados = req.piernas ? ['derecha', 'izquierda'] : [''];
      conBloqueo_(() => lados.forEach(lado => anadir_('Videos', { id: id_(), pacienteId: p.id, apartado: 'alta', momento: '', prueba: texto_(req.prueba, 40), nombre: texto_(a.prueba, 120),
        lado, instrucciones: texto_(req.mensaje, 1000), prescripcionId: '', altaId: a.id, estado: 'pedido', creado: new Date().toISOString() })));
      if (p.estado === 'activo') notificar_(cfg, p.id, `Dani te pide un vídeo: ${a.prueba}`, 'Abre la app: tienes las instrucciones para grabarlo.', cfg.APP_URL);
    } else {
      actualizar_('Alta', x => x.id === a.id, { pedida: new Date().toISOString() });
      if (p.estado === 'activo') notificar_(cfg, p.id, `Dani te pide una prueba: ${a.prueba}`, cuestionarioDeAlta_(a, p) ? 'Abre la app y rellena el cuestionario.' : 'Abre la app y apunta tu resultado.', cfg.APP_URL);
    }
    return { alta: buscar_('Alta', x => x.pacienteId === p.id).map(x => ({ id: x.id, prueba: x.prueba, criterio: x.criterio, resultado: x.resultado, superada: esSi_(x.superada), pedida: esperaAlta_(x) ? fecha_(x.pedida) : '', respondida: x.pedida === 'respondida', cuestionario: cuestionarioDeAlta_(x, p) })), videos: videosDe_(p.id) };
  },

  /** El paciente apunta el resultado de una prueba de alta que Dani le ha pedido. */
  resultadoAlta(req, q) {
    const a = buscar_('Alta', x => x.id === String(req.id || '') && x.pacienteId === q.pacienteId)[0];
    if (!a) throw publico_('No encuentro esa prueba.');
    const resultado = texto_(req.resultado, 200);
    if (!resultado) throw publico_('Escribe tu resultado.');
    actualizar_('Alta', x => x.id === a.id, { resultado, pedida: 'respondida', fecha: new Date().toISOString() });
    return {};
  },

  /** Dani ha visto los cuestionarios de un paciente: salen de «Por revisar». */
  cuestionarioVisto(req) {
    const p = paciente_(req.pacienteId);
    actualizar_('Cuestionarios', c => c.pacienteId === p.id && !esSi_(c.visto), { visto: 'si' });
    return {};
  },

  guardarAlta(req) {
    actualizar_('Alta', a => a.id === req.id, { resultado: texto_(req.resultado, 200), superada: req.superada ? 'si' : 'no', fecha: new Date().toISOString(), pedida: '' });
    return {};
  },

  darAlta(req) {
    const p = paciente_(req.pacienteId);
    const pendientes = buscar_('Alta', a => a.pacienteId === p.id && !esSi_(a.superada));
    if (pendientes.length) throw publico_('Faltan pruebas de alta por superar.');
    actualizar_('Pacientes', x => x.id === p.id, { estado: 'alta', fechaSalida: fecha_(new Date()) });
    cerrarAccesos_(p.id);
    registrar_('alta', p.id);
    return {};
  },

  guardarBiblioteca(req) {
    const nombre = texto_(req.nombre, 160);
    if (!nombre) throw publico_('Falta el nombre del ejercicio.');
    if (buscar_('Biblioteca', b => b.nombre === nombre).length) actualizar_('Biblioteca', b => b.nombre === nombre, { video: texto_(req.video, 300), notas: texto_(req.notas, 500) });
    else anadir_('Biblioteca', { nombre, video: texto_(req.video, 300), notas: texto_(req.notas, 500) });
    return { biblioteca: buscar_('Biblioteca', () => true) };
  },

  /** Notas de Dani en la historia clínica: pares clave → texto (exploración, banderas rojas, diferencial…). */
  guardarHistoria(req) {
    const p = paciente_(req.pacienteId);
    const cambios = req.cambios || {};
    const ahora = new Date().toISOString();
    conBloqueo_(() => Object.keys(cambios).slice(0, 200).forEach(k => {
      if (!/^[a-zA-Z0-9_.-]{1,60}$/.test(k)) return;
      const v = texto_(cambios[k], 5000);
      borrar_('Historia', h => h.pacienteId === p.id && h.clave === k);
      if (v !== '') anadir_('Historia', { pacienteId: p.id, clave: k, valor: v, fecha: ahora });
    }));
    return { historia: buscar_('Historia', h => h.pacienteId === p.id).reduce((o, h) => (o[h.clave] = String(h.valor), o), {}) };
  },

  /* ---------- Finanzas ---------- */
  /** Plan y calendario de pagos del paciente (sustituye la lista; conserva lo ya marcado como pagado). */
  guardarFinanzasPaciente(req) {
    const p = paciente_(req.pacienteId);
    const plan = req.plan || {};
    const pagos = (req.pagos || []).slice(0, 60).map((x, i) => ({
      id: /^[\w-]{6,40}$/.test(x.id || '') ? x.id : id_(), pacienteId: p.id,
      concepto: texto_(x.concepto, 80) || `Pago ${i + 1}`, importe: dinero_(x.importe), vence: fechaTexto_(x.vence),
      pagado: x.pagado ? 'si' : 'no', fechaPago: x.pagado ? (fechaTexto_(x.fechaPago) || fecha_(new Date())) : '',
      metodo: texto_(x.metodo, 30), factura: texto_(x.factura, 400), notas: texto_(x.notas, 300),
    }));
    conBloqueo_(() => {
      borrar_('Planes', x => x.pacienteId === p.id);
      anadir_('Planes', { pacienteId: p.id, nombre: texto_(plan.nombre, 120), precio: dinero_(plan.precio), actualizado: new Date().toISOString() });
      borrar_('Pagos', x => x.pacienteId === p.id);
      pagos.forEach(x => anadir_('Pagos', x));
    });
    return { finanzas: finanzasPaciente_(p.id) };
  },

  /** Todo lo necesario para el CRM: pagos de pacientes y movimientos de RCD. */
  finanzas() {
    const nombres = {}; buscar_('Pacientes', () => true).forEach(x => nombres[x.id] = x.nombre);
    return {
      pagos: buscar_('Pagos', () => true).map(x => Object.assign(publicoPago_(x), { pacienteId: x.pacienteId, paciente: nombres[x.pacienteId] || '—', metodo: x.metodo })),
      planes: buscar_('Planes', () => true).map(x => ({ pacienteId: x.pacienteId, paciente: nombres[x.pacienteId] || '—', nombre: x.nombre, precio: num_(x.precio) })),
      bajas: buscar_('Pacientes', x => x.estado === 'baja').map(x => ({ motivo: x.motivoBaja || 'Otro', fecha: x.fechaSalida ? fecha_(x.fechaSalida) : '' })),
      altas: buscar_('Pacientes', x => x.estado === 'alta').length,
      movimientos: buscar_('Movimientos', () => true).map(m => ({ id: m.id, tipo: m.tipo, fecha: fecha_(m.fecha), categoria: m.categoria, concepto: m.concepto, importe: num_(m.importe), recurrencia: m.recurrencia || 'no', hasta: m.hasta ? fecha_(m.hasta) : '', notas: m.notas })),
    };
  },

  guardarMovimiento(req) {
    const m = req.movimiento || {};
    const fila = { id: /^[\w-]{6,40}$/.test(m.id || '') ? m.id : id_(), tipo: m.tipo === 'ingreso' ? 'ingreso' : 'gasto', fecha: fechaTexto_(m.fecha) || fecha_(new Date()),
      categoria: texto_(m.categoria, 60) || 'Otros', concepto: texto_(m.concepto, 160), importe: dinero_(m.importe),
      recurrencia: ['no', 'mensual', 'trimestral', 'anual'].indexOf(m.recurrencia) >= 0 ? m.recurrencia : 'no', hasta: fechaTexto_(m.hasta), notas: texto_(m.notas, 300) };
    if (!fila.concepto) throw publico_('Escribe el concepto.');
    if (!(fila.importe > 0)) throw publico_('El importe tiene que ser mayor que 0.');
    conBloqueo_(() => { borrar_('Movimientos', x => x.id === fila.id); anadir_('Movimientos', fila); });
    return ACC.finanzas();
  },

  borrarMovimiento(req) {
    borrar_('Movimientos', x => x.id === String(req.id || ''));
    return ACC.finanzas();
  },

  /* ---------- Vídeos: sincronizar la carpeta de Drive con la Biblioteca ---------- */
  sincronizarVideos(req) {
    const cfg = leerConfig_();
    const carpetaId = texto_(req.carpeta || cfg.VIDEOS_CARPETA_ID, 200).replace(/^.*folders\//, '').replace(/[?#].*$/, '');
    if (!carpetaId) throw publico_('Pega primero el enlace de tu carpeta de vídeos de Drive.');
    let carpeta;
    try { carpeta = DriveApp.getFolderById(carpetaId); } catch (e) { throw publico_('No puedo abrir esa carpeta. Comprueba el enlace y que info@rcdclinic.com tenga acceso.'); }
    if (req.carpeta) ACC.guardarConfig({ cambios: { VIDEOS_CARPETA_ID: carpetaId } });
    return sincronizarCarpeta_(carpeta, req.nombres || []);
  },

  /* ---------- Baja (sale sin el alta) ---------- */
  darBaja(req) {
    const p = paciente_(req.pacienteId);
    const motivo = MOTIVOS_BAJA.filter(m => m === String(req.motivo || ''))[0];
    if (!motivo) throw publico_('Elige el motivo de la baja.');
    if (p.estado === 'alta' || p.estado === 'baja') throw publico_('Este paciente ya no está en tratamiento.');
    actualizar_('Pacientes', x => x.id === p.id, { estado: 'baja', motivoBaja: motivo, notaBaja: texto_(req.nota, 500), fechaSalida: fechaTexto_(req.fecha) || fecha_(new Date()) });
    cerrarAccesos_(p.id);
    registrar_('baja', p.id);
    return { paciente: publicoPaciente_(paciente_(p.id)) };
  },

  /* ---------- Ventas: Setter (mensajes de cada día) y Closer (llamadas) ---------- */
  ventas() {
    importarLlamadasNotion_();
    const volver = {};
    buscar_('Tareas', t => t.llamadaId && !esSi_(t.hecha)).forEach(t => volver[t.llamadaId] = t.fecha ? fecha_(t.fecha) : '');
    return {
      setter: buscar_('Setter', () => true).map(publicoSetter_).sort((a, b) => a.fecha < b.fecha ? -1 : 1),
      llamadas: buscar_('Llamadas', () => true).map(l => Object.assign(publicoLlamada_(l), { volverEl: volver[l.id] || '' })).sort((a, b) => a.fecha < b.fecha ? 1 : -1),
      campanas: buscar_('Campanas', () => true).map(c => ({ id: c.id, nombre: c.nombre || '', inicio: fecha_(c.inicio), fin: c.fin ? fecha_(c.fin) : '', notas: c.notas || '' })).sort((a, b) => a.inicio < b.inicio ? 1 : -1),
    };
  },

  /** Campaña de anuncios: empezar (sin fin), terminar (con fin) o apuntar una pasada. Solo puede haber una en marcha. */
  guardarCampana(req) {
    const c = req.campana || {};
    const previa = c.id ? buscar_('Campanas', x => x.id === String(c.id))[0] : null;
    const fila = { id: previa ? previa.id : id_(), nombre: texto_(c.nombre, 80), inicio: fechaTexto_(c.inicio), fin: fechaTexto_(c.fin), notas: texto_(c.notas, 300), creado: previa ? previa.creado : new Date().toISOString() };
    if (!fila.nombre) throw publico_('Ponle un nombre a la campaña.');
    if (!fila.inicio) throw publico_('Falta el día en que empezó la campaña.');
    if (fila.fin && fila.fin < fila.inicio) throw publico_('La campaña no puede terminar antes de empezar.');
    const solapa = buscar_('Campanas', x => x.id !== fila.id).some(x => {
      const i = fecha_(x.inicio), f = x.fin ? fecha_(x.fin) : '9999-12-31';
      return fila.inicio <= f && (fila.fin || '9999-12-31') >= i;
    });
    if (solapa) throw publico_('Esas fechas se cruzan con otra campaña. Termina o corrige la otra antes.');
    conBloqueo_(() => { borrar_('Campanas', x => x.id === fila.id); anadir_('Campanas', fila); });
    return ACC.ventas();
  },
  borrarCampana(req) {
    borrar_('Campanas', x => x.id === String(req.id || ''));
    return ACC.ventas();
  },

  guardarSetter(req) {
    const d = req.dia || {};
    const fecha = fechaTexto_(d.fecha);
    if (!fecha) throw publico_('Falta el día.');
    const fila = { fecha, notas: texto_(d.notas, 500) };
    CAMPOS_SETTER.forEach(k => { const n = Math.round(Number(d[k]) || 0); fila[k] = n > 0 ? Math.min(n, 9999) : 0; });
    if (fila.contestadas > fila.bienvenidas) throw publico_('No puede haber más bienvenidas contestadas que dadas.');
    conBloqueo_(() => { borrar_('Setter', x => fecha_(x.fecha) === fecha); anadir_('Setter', fila); });
    return ACC.ventas();
  },

  /* Rutina diaria de Claude: una clave que SOLO sirve para apuntar días del Setter (no ve pacientes ni ventas).
     Dani la genera en Ajustes; se guarda solo su huella. */
  claveSetter(req) {
    if (req.quitar) { guardarClave_('SETTER_CLAVE_HASH', ''); return { activa: false }; }
    const clave = 'rcds_' + (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
    guardarClave_('SETTER_CLAVE_HASH', hash_(clave));
    registrar_('ventas', 'Nueva clave para la rutina del Setter');
    return { activa: true, clave };
  },
  setterAutomatico(req) {
    const h = leerConfig_().SETTER_CLAVE_HASH;
    if (!h || !req.clave || hash_(req.clave) !== h) throw publico_('Clave del Setter no válida. Genera una nueva en Ajustes.', 'permiso');
    const hoy = fecha_(new Date());
    const dias = buscar_('Setter', () => true).map(x => fecha_(x.fecha)).filter(Boolean).sort();
    if (!req.dia) {   // ¿qué días faltan? Desde el último apuntado (máximo 7 días atrás) hasta hoy
      const ultimo = dias[dias.length - 1] || '';
      const faltan = [];
      for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); const f = fecha_(d); if (f > ultimo && dias.indexOf(f) < 0) faltan.push(f); }
      return { hoy, ultimo, faltan, campos: CAMPOS_SETTER.concat('notas') };
    }
    const f = fechaTexto_(req.dia.fecha);
    const hace30 = new Date(); hace30.setDate(hace30.getDate() - 30);
    if (!f || f > hoy || f < fecha_(hace30)) throw publico_('La fecha tiene que ser de los últimos 30 días (AAAA-MM-DD).');
    ACC.guardarSetter({ dia: Object.assign({}, req.dia, { fecha: f }) });
    registrar_('ventas', 'Setter apuntado por la rutina de Claude: ' + f);
    return { guardado: f };
  },

  guardarLlamada(req) {
    const l = req.llamada || {};
    const previa = l.id ? buscar_('Llamadas', x => x.id === String(l.id))[0] : null;
    const fila = {
      id: previa ? previa.id : id_(), nombre: texto_(l.nombre, 120), telefono: texto_(l.telefono, 30).replace(/[^\d+]/g, ''),
      fecha: fechaTexto_(l.fecha) || fecha_(new Date()), canal: opcion_(l.canal, CANALES), origen: opcion_(l.origen, ['bienvenida', 'inbound']),
      lesion: texto_(l.lesion, 80), encaja: opcion_(l.encaja, ['si', 'no']), resultado: opcion_(l.resultado, ['espera', 'compro', 'no']) || 'espera',
      objeciones: texto_(l.objeciones, 1500), notas: texto_(l.notas, 1500), pacienteId: previa ? previa.pacienteId : '', creado: previa ? previa.creado : new Date().toISOString(),
    };
    if (!fila.nombre) throw publico_('Escribe el nombre.');
    const volverEl = fila.resultado === 'espera' ? fechaTexto_(l.volverEl) : '';
    conBloqueo_(() => {
      borrar_('Llamadas', x => x.id === fila.id); anadir_('Llamadas', fila);
      // «Volver a contactar»: una sola tarea pendiente por llamada en espera; si ya decidió, se da por hecha
      const pendientes = buscar_('Tareas', t => t.llamadaId === fila.id && !esSi_(t.hecha));
      if (volverEl) {
        borrar_('Tareas', t => t.llamadaId === fila.id && !esSi_(t.hecha));
        anadir_('Tareas', { id: pendientes[0] ? pendientes[0].id : id_(), texto: 'Volver a contactar a ' + fila.nombre, fecha: volverEl, hecha: 'no', hechaEl: '', creado: new Date().toISOString(), llamadaId: fila.id });
      } else if (pendientes.length) {
        if (fila.resultado === 'espera') borrar_('Tareas', t => t.llamadaId === fila.id && !esSi_(t.hecha));
        else actualizar_('Tareas', t => t.llamadaId === fila.id && !esSi_(t.hecha), { hecha: 'si', hechaEl: new Date().toISOString() });
      }
    });
    return Object.assign(ACC.ventas(), { id: fila.id });
  },

  borrarLlamada(req) {
    borrar_('Llamadas', x => x.id === String(req.id || ''));
    borrar_('Tareas', t => t.llamadaId === String(req.id || '') && !esSi_(t.hecha));
    return ACC.ventas();
  },

  /* ---------- Gestión: tareas y objetivos del mes ---------- */
  gestion(req) {
    sincronizarCalendario_();
    const mes = /^\d{4}-\d{2}$/.test(req.mes || '') ? req.mes : fecha_(new Date()).slice(0, 7);
    return {
      mes,
      tareas: buscar_('Tareas', () => true).map(publicoTarea_).sort(ordenTareas_),
      objetivos: buscar_('Objetivos', o => o.mes === mes).map(o => publicoObjetivo_(o, mes)),
      meses: [...new Set(buscar_('Objetivos', () => true).map(o => o.mes))].sort(),
    };
  },

  guardarTarea(req) {
    const t = req.tarea || {};
    const previa = t.id ? buscar_('Tareas', x => x.id === String(t.id))[0] : null;
    const fila = {
      id: previa ? previa.id : id_(), texto: texto_(t.texto, 300), fecha: fechaTexto_(t.fecha),
      hecha: t.hecha ? 'si' : 'no', hechaEl: t.hecha ? (previa && esSi_(previa.hecha) ? previa.hechaEl : new Date().toISOString()) : '',
      creado: previa ? previa.creado : new Date().toISOString(), llamadaId: previa ? previa.llamadaId : '',
      hora: /^\d{1,2}:\d{2}$/.test(String(t.hora || '')) ? horaTexto_(t.hora) : '', eventoId: previa ? previa.eventoId || '' : '',
    };
    if (!fila.texto) throw publico_('Escribe la tarea.');
    if (!fila.fecha) fila.hora = '';
    fila.eventoId = eventoDeTarea_(fila);   // la pone (o la quita) en Google Calendar
    conBloqueo_(() => { borrar_('Tareas', x => x.id === fila.id); anadir_('Tareas', fila); });
    return { tareas: buscar_('Tareas', () => true).map(publicoTarea_).sort(ordenTareas_) };
  },

  borrarTarea(req) {
    const t = buscar_('Tareas', x => x.id === String(req.id || ''))[0];
    if (t && t.eventoId) quitarEvento_(t.eventoId);
    borrar_('Tareas', x => x.id === String(req.id || ''));
    return { tareas: buscar_('Tareas', () => true).map(publicoTarea_).sort(ordenTareas_) };
  },

  guardarObjetivo(req) {
    const o = req.objetivo || {};
    const previo = o.id ? buscar_('Objetivos', x => x.id === String(o.id))[0] : null;
    const mes = /^\d{4}-\d{2}$/.test(o.mes || '') ? o.mes : (previo ? previo.mes : fecha_(new Date()).slice(0, 7));
    const tipo = TIPOS_OBJETIVO[o.tipo] ? o.tipo : 'manual';
    const fila = { id: previo ? previo.id : id_(), mes, tipo, texto: texto_(o.texto, 200) || (TIPOS_OBJETIVO[tipo] || ''), meta: tipo === 'manual' ? '' : dinero_(o.meta), hecho: o.hecho ? 'si' : 'no', creado: previo ? previo.creado : new Date().toISOString() };
    if (!fila.texto) throw publico_('Escribe el objetivo.');
    if (tipo !== 'manual' && !(fila.meta > 0)) throw publico_('Pon la cifra que quieres alcanzar.');
    conBloqueo_(() => { borrar_('Objetivos', x => x.id === fila.id); anadir_('Objetivos', fila); });
    return ACC.gestion({ mes });
  },

  borrarObjetivo(req) {
    const o = buscar_('Objetivos', x => x.id === String(req.id || ''))[0];
    borrar_('Objetivos', x => x.id === String(req.id || ''));
    return ACC.gestion({ mes: o ? o.mes : '' });
  },

  /* ---------- Vídeos: Dani los pide, el paciente los sube a Drive y Dani los analiza ---------- */
  /** Dani pide uno o varios vídeos (una prueba por lado). Le llega al paciente en «Hoy» y como notificación. */
  pedirVideos(req) {
    const p = paciente_(req.pacienteId);
    const apartado = APARTADOS_VIDEO[req.apartado] ? req.apartado : '';
    if (!apartado) throw publico_('Elige valoración, técnica o alta.');
    const momento = apartado === 'valoracion' ? momentoVideo_(req.momento) : '';
    if (apartado === 'valoracion' && !momento) throw publico_('Elige el momento de la valoración.');
    const items = (req.items || []).slice(0, 30).map(x => ({
      id: id_(), pacienteId: p.id, apartado, momento, prueba: texto_(x.prueba, 40), nombre: texto_(x.nombre, 120), lado: opcion_(x.lado, ['derecha', 'izquierda']),
      instrucciones: texto_(x.instrucciones || req.mensaje, 1000), prescripcionId: texto_(x.prescripcionId, 40), altaId: texto_(x.altaId, 40),
      estado: 'pedido', creado: new Date().toISOString(),
    }));
    if (!items.length || items.some(x => !x.nombre)) throw publico_('Elige al menos una prueba.');
    conBloqueo_(() => items.forEach(x => anadir_('Videos', x)));
    const cfg = leerConfig_();
    if (p.estado === 'activo') notificar_(cfg, p.id, items.length === 1 ? `Dani te pide un vídeo: ${items[0].nombre}` : `Dani te pide ${items.length} vídeos`, 'Abre la app: tienes las instrucciones para grabarlo.', cfg.APP_URL);
    return { videos: videosDe_(p.id) };
  },

  videos(req) {
    const p = paciente_(req.pacienteId);
    return { videos: videosDe_(p.id), ladoLesion: p.ladoLesion || '' };
  },

  /** El paciente empieza a subir: el motor abre una subida directa a su carpeta de Drive y le da la dirección. */
  iniciarSubida(req, q) {
    const v = videoDelPaciente_(req.videoId, q.pacienteId);
    if (v.estado === 'analizado') throw publico_('Dani ya ha analizado este vídeo.');
    const tamano = Math.round(Number(req.tamano) || 0), mime = /^video\/[\w.+-]{1,40}$/.test(req.tipo || '') ? req.tipo : 'video/mp4';
    if (!(tamano > 0)) throw publico_('Ese archivo está vacío.');
    if (tamano > MAX_VIDEO_MB * 1048576) throw publico_(`El vídeo pesa demasiado (máximo ${MAX_VIDEO_MB} MB). Recórtalo para que solo salga la prueba.`);
    const carpeta = carpetaVideos_(paciente_(q.pacienteId), v.apartado);
    const ext = (String(req.nombre || '').match(/\.(\w{2,5})$/) || [, 'mp4'])[1].toLowerCase();
    const nombre = `${fecha_(new Date())} · ${v.nombre}${v.lado ? ' (' + v.lado + ')' : ''}${v.momento ? ' · ' + etiquetaMomento_(v.momento) : ''}.${ext}`;
    const origen = /^https:\/\/[\w.-]+(:\d+)?$|^http:\/\/localhost(:\d+)?$/.test(req.origen || '') ? req.origen : leerConfig_().APP_URL.replace(/\/$/, '');
    // «Origin» hace que Drive deje subir directo desde el navegador del paciente. Si Google no deja ponerlo,
    // la subida se abre igual y el paciente sube a trozos a través del motor (subirTrozo).
    const abrir = conOrigen => UrlFetchApp.fetch(DRIVE_API + '/upload/drive/v3/files?uploadType=resumable&fields=id,size,mimeType', {
      method: 'post', contentType: 'application/json; charset=UTF-8', muteHttpExceptions: true,
      headers: Object.assign({ Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'X-Upload-Content-Type': mime, 'X-Upload-Content-Length': String(tamano) }, conOrigen ? { Origin: origen } : {}),
      payload: JSON.stringify({ name: nombre, mimeType: mime, parents: [carpeta.getId()] }),
    });
    let r;
    try { r = abrir(true); } catch (e) { registrar_('video', 'Subida sin Origin: ' + e); r = abrir(false); }
    const h = r.getHeaders(), url = h.Location || h.location;
    if (r.getResponseCode() !== 200 || !url) { registrar_('video', 'No se pudo abrir la subida: ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 300)); throw publico_('No se ha podido preparar la subida. Prueba otra vez en un momento.'); }
    actualizar_('Videos', x => x.id === v.id, { sesion: url, tamano, mime, fpsGrabacion: num_(req.fps) });
    return { url, trozo: TROZO_MB * 1048576 };
  },

  /** Plan B si el navegador no puede subir directo a Drive: manda el vídeo a trozos y el motor los reenvía. */
  subirTrozo(req, q) {
    const v = videoDelPaciente_(req.videoId, q.pacienteId);
    if (!v.sesion) throw publico_('Vuelve a elegir el vídeo para empezar la subida.');
    const bytes = Utilities.base64Decode(String(req.datos || ''));
    const inicio = Math.round(Number(req.inicio) || 0), total = Number(v.tamano);
    if (!bytes.length || inicio < 0 || inicio + bytes.length > total) throw publico_('Trozo del vídeo no válido.');
    const r = UrlFetchApp.fetch(v.sesion, { method: 'put', muteHttpExceptions: true, contentType: v.mime || 'video/mp4', payload: bytes,
      headers: { 'Content-Range': `bytes ${inicio}-${inicio + bytes.length - 1}/${total}` } });
    const c = r.getResponseCode();
    if (c === 308) return { hecho: false, recibido: inicio + bytes.length };
    if (c === 200 || c === 201) return { hecho: true, fileId: JSON.parse(r.getContentText()).id };
    registrar_('video', 'Trozo rechazado: ' + c + ' ' + r.getContentText().slice(0, 300));
    throw publico_('Se ha cortado la subida. Prueba otra vez.');
  },

  /** El vídeo ya está en Drive: se comprueba que está en su carpeta y queda listo para que Dani lo analice. */
  videoSubido(req, q) {
    const v = videoDelPaciente_(req.videoId, q.pacienteId);
    let f;
    try { f = DriveApp.getFileById(String(req.fileId || '')); } catch (e) { throw publico_('No encuentro el vídeo subido. Prueba otra vez.'); }
    const carpeta = carpetaVideos_(paciente_(q.pacienteId), v.apartado).getId();
    let dentro = false; const ps = f.getParents(); while (ps.hasNext()) if (ps.next().getId() === carpeta) dentro = true;
    if (!dentro) throw publico_('Ese archivo no es el vídeo que se ha subido.');
    if (v.fileId && v.fileId !== f.getId()) { try { DriveApp.getFileById(v.fileId).setTrashed(true); } catch (e) { } }   // lo vuelve a subir: el anterior a la papelera
    actualizar_('Videos', x => x.id === v.id, { fileId: f.getId(), mime: f.getMimeType(), tamano: f.getSize(), estado: 'subido', subido: new Date().toISOString(), sesion: '' });
    registrar_('video', 'Subido ' + v.id);
    return { videos: videosDe_(q.pacienteId, true) };
  },

  /** El paciente vuelve a ver su vídeo (si no lo tiene guardado en el móvil). Solo vídeos pequeños. */
  verVideo(req, q) {
    const v = videoDelPaciente_(req.videoId, q.pacienteId);
    if (!v.fileId) throw publico_('Este vídeo aún no se ha subido.');
    const f = DriveApp.getFileById(v.fileId);
    if (f.getSize() > VER_VIDEO_MB * 1048576) throw publico_(`Este vídeo pesa más de ${VER_VIDEO_MB} MB y solo se puede ver en el móvil desde el que lo subiste.`);
    return { tipo: f.getMimeType(), datos: Utilities.base64Encode(f.getBlob().getBytes()) };
  },

  /** Vídeo de un ejercicio de su plan (de la carpeta de vídeos de Dani), para verlo dentro de la app: Drive no deja que el móvil
      lo baje directamente sin sesión de Google. Solo vídeos que están en la prescripción de ese paciente. */
  videoEjercicio(req, q) {
    const id = String(req.id || '').replace(/[^\w-]/g, '');
    if (id.length < 20 || !buscar_('Prescripcion', x => x.pacienteId === q.pacienteId && String(x.video || '').indexOf(id) >= 0).length) throw publico_('Vídeo no encontrado.');
    const f = DriveApp.getFileById(id);
    if (f.getSize() > VER_VIDEO_MB * 1048576) throw publico_(`Este vídeo pesa más de ${VER_VIDEO_MB} MB: ábrelo en Drive.`);
    return { tipo: f.getMimeType(), datos: Utilities.base64Encode(f.getBlob().getBytes()) };
  },

  /** Imagen con las marcas de Dani (corrección de técnica o medición). */
  imagenVideo(req, q) {
    const v = buscar_('Videos', x => x.id === String(req.videoId || '') && (!q.pacienteId || x.pacienteId === q.pacienteId))[0];
    if (!v || !v.imagenId) throw publico_('Esta medición no tiene imagen.');
    return { datos: 'data:image/jpeg;base64,' + Utilities.base64Encode(DriveApp.getFileById(v.imagenId).getBlob().getBytes()) };
  },

  /** Panel: acceso de lectura al vídeo en Drive para analizarlo en el navegador (caduca en 1 hora). */
  accesoVideo(req) {
    const v = buscar_('Videos', x => x.id === String(req.videoId || ''))[0];
    if (!v || !v.fileId) throw publico_('Este vídeo aún no se ha subido.');
    return { url: DRIVE_API + '/drive/v3/files/' + encodeURIComponent(v.fileId) + '?alt=media', token: ScriptApp.getOAuthToken(), tipo: v.mime, fpsGrabacion: num_(v.fpsGrabacion) };
  },

  /** Dani guarda lo medido: resultado, detalle de las marcas, comentario y (opcional) la imagen marcada. */
  guardarAnalisis(req) {
    const v = buscar_('Videos', x => x.id === String(req.videoId || ''))[0];
    if (!v) throw publico_('No encuentro ese vídeo.');
    const p = paciente_(v.pacienteId);
    const valor = req.valor === '' || req.valor == null ? '' : redondear_(Number(req.valor), 2);
    if (valor !== '' && !isFinite(valor)) throw publico_('El resultado no es un número.');
    const cambios = {
      medidas: JSON.stringify(req.medidas || {}).slice(0, 40000), resultado: valor, unidad: texto_(req.unidad, 10), texto: texto_(req.texto, 300),
      comentario: texto_(req.comentario, 2000), estado: 'analizado', analizado: new Date().toISOString(), fpsGrabacion: num_(req.fps) || v.fpsGrabacion,
    };
    const img = String(req.imagen || '').match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/);
    if (img) {
      if (img[1].length > 3 * 1048576) throw publico_('La imagen es demasiado grande.');
      const carpeta = carpetaVideos_(p, v.apartado);
      if (v.imagenId) { try { DriveApp.getFileById(v.imagenId).setTrashed(true); } catch (e) { } }
      cambios.imagenId = carpeta.createFile(Utilities.newBlob(Utilities.base64Decode(img[1]), 'image/jpeg', `${fecha_(new Date())} · ${v.nombre} · marcas.jpg`)).getId();
    }
    conBloqueo_(() => {
      actualizar_('Videos', x => x.id === v.id, cambios);
      // Alta: el resultado se apunta solo en la prueba de alta (Dani decide si la marca como superada)
      if (v.apartado === 'alta' && v.altaId && cambios.texto) {
        const otros = buscar_('Videos', x => x.altaId === v.altaId && x.id !== v.id && x.estado === 'analizado' && x.texto).map(x => x.texto);
        actualizar_('Alta', a => a.id === v.altaId && a.pacienteId === p.id, { resultado: otros.concat(cambios.texto).join(' · ').slice(0, 200), fecha: new Date().toISOString() });
      }
    });
    if (v.apartado === 'tecnica' && cambios.comentario && p.estado === 'activo') {
      const cfg = leerConfig_();
      notificar_(cfg, p.id, `Dani ha revisado tu técnica: ${v.nombre}`, cambios.comentario.slice(0, 120), cfg.APP_URL);
    }
    return { videos: videosDe_(p.id) };
  },

  /** Quita una petición o un vídeo (el archivo va a la papelera de Drive, de donde se puede recuperar 30 días). */
  borrarVideo(req) {
    const v = buscar_('Videos', x => x.id === String(req.videoId || ''))[0];
    if (!v) throw publico_('No encuentro ese vídeo.');
    [v.fileId, v.imagenId].filter(Boolean).forEach(id => { try { DriveApp.getFileById(id).setTrashed(true); } catch (e) { } });
    borrar_('Videos', x => x.id === v.id);
    return { videos: videosDe_(v.pacienteId) };
  },

  /** El paciente marca como vista la corrección de Dani (deja de salir el aviso en «Hoy»). */
  videoVisto(req, q) {
    actualizar_('Videos', x => x.id === String(req.videoId || '') && x.pacienteId === q.pacienteId, { vistoPaciente: new Date().toISOString() });
    return {};
  },

  /* ---------- Plantillas desde una carpeta de Google Drive ----------
     Dani pega el enlace de una carpeta con dos documentos de Google: TRATAMIENTOS (un apartado por tratamiento:
     semanas, días y ejercicios) y VALORACIONES (un apartado por sesión de valoración o de alta). «Actualizar» los lee
     y la app usa lo que pone ahí. Lo que la app no tiene se devuelve como avisos y se manda a Dani por email. */
  actualizarPlantillas(req) {
    const cfg = leerConfig_();
    const id = String(req.carpeta || '').trim().replace(/^.*folders\//, '').replace(/[?#].*$/, '') || cfg.PLANTILLAS_CARPETA || '';
    if (!id) throw publico_('Pega el enlace de tu carpeta de Drive con los documentos TRATAMIENTOS y VALORACIONES.');
    let carpeta;
    try { carpeta = DriveApp.getFolderById(id); }
    catch (e) { throw publico_('No puedo abrir esa carpeta. Compártela con ' + (cfg.ADMIN_EMAIL || 'info@rcdclinic.com') + ' (Lector) y vuelve a probar.'); }
    // Todos los documentos de la carpeta (y de sus subcarpetas): los que se llaman «valoración…» son valoraciones;
    // el resto, tratamientos. Antes solo se leía el primero de cada tipo y los demás se ignoraban.
    const docs = { tratamientos: [], valoraciones: [], altas: [] }, otros = [];
    const recorrer = (c, nivel) => {
      const it = c.getFiles();
      while (it.hasNext()) {
        const f = it.next();
        if (f.getMimeType() !== 'application/vnd.google-apps.document') { otros.push(f); continue; }
        const nf = nombreComparable_(f.getName());
        docs[/valoracion/.test(nf) ? 'valoraciones' : /\balta\b/.test(nf) ? 'altas' : 'tratamientos'].push(f);
      }
      if (nivel < 2) { const sub = c.getFolders(); while (sub.hasNext()) recorrer(sub.next(), nivel + 1); }
    };
    recorrer(carpeta, 0);
    const avisos = [];
    otros.filter(f => /tratamiento|protocolo|valoracion|\balta\b/.test(nombreComparable_(f.getName())))
      .forEach(f => avisos.push(`«${f.getName()}» no es un documento de Google: ábrelo y guárdalo como documento de Google (Archivo › Guardar como Documentos de Google).`));
    if (!docs.tratamientos.length && !docs.valoraciones.length && !docs.altas.length) throw publico_('En esa carpeta no encuentro documentos de Google con tus tratamientos o valoraciones.');
    const texto = f => {
      const r = UrlFetchApp.fetch(DRIVE_API + '/drive/v3/files/' + encodeURIComponent(f.getId()) + '/export?mimeType=text%2Fplain', { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
      if (r.getResponseCode() !== 200) { avisos.push(`No he podido leer «${f.getName()}» (error ${r.getResponseCode()}).`); return ''; }
      return r.getContentText();
    };
    const con = req.conocidos || {};
    const conocidos = {
      cuestionarios: (con.cuestionarios || []).map(String),
      pruebas: (con.pruebas || []).map(p => ({ id: String(p.id), nombre: String(p.nombre || ''), corto: String(p.corto || '') })),
      plantillas: (con.plantillas || []).map(t => ({ id: String(t.id), nombre: String(t.nombre || ''), corto: String(t.corto || '') })),
      ejercicios: (con.ejercicios || []).map(nombreComparable_),
    };
    if (!docs.tratamientos.length) avisos.push('En la carpeta no hay documentos de tratamientos: sigo con las plantillas de la app.');
    if (!docs.valoraciones.length) avisos.push('En la carpeta falta el documento VALORACIONES: sigo con las valoraciones de la app.');
    // Cada documento por separado. Si un documento de tratamiento no tiene ninguna línea «TRATAMIENTO …», su nombre hace de cabecera.
    const leidos = [], plantillas = [];
    docs.tratamientos.sort((a, b) => a.getName() < b.getName() ? -1 : 1).forEach(f => {
      let txt = texto(f);
      if (txt && !lineasDoc_(txt).some(l => /^(tratamiento|protocolo|plantilla)\b/.test(nombreComparable_(l)))) txt = 'TRATAMIENTO: ' + f.getName() + '\n' + txt;
      const ts = txt ? leerTratamientos_(txt, conocidos, avisos) : [];
      ts.forEach(t => {
        const i = plantillas.findIndex(x => x.id === t.id);
        if (i >= 0) { avisos.push(`«${t.nombre}» aparece dos veces (también en «${f.getName()}»): uso la última.`); plantillas.splice(i, 1); }
        plantillas.push(t);
      });
      leidos.push({ nombre: f.getName(), tipo: 'tratamientos', n: ts.length, que: ts.map(t => t.nombre) });
    });
    // Valoraciones y documentos de pruebas de alta: todos, y lo de cada tratamiento se junta (las pruebas de alta del último documento mandan)
    const valoraciones = {};
    const juntar = v => Object.keys(v).forEach(k => {
      const a = valoraciones[k], b = v[k];
      if (!a) { valoraciones[k] = b; return; }
      ['pruebas', 'cuestionarios', 'tecnica', 'guion'].forEach(c => { a[c] = (a[c] || []).concat(b[c] || []); });
      if ((b.alta || []).length) a.alta = b.alta;
    });
    docs.valoraciones.forEach(f => {
      const v = leerValoraciones_(texto(f), conocidos, avisos, plantillas);
      juntar(v);
      leidos.push({ nombre: f.getName(), tipo: 'valoraciones', n: Object.keys(v).length, que: Object.keys(v).map(k => v[k].nombre) });
    });
    docs.altas.forEach(f => {
      let txt = texto(f);
      // Sin ninguna línea «ALTA: tratamiento», el documento entero es el alta del tratamiento que dice su nombre («Alta rotuliana»)
      if (txt && !lineasDoc_(txt).some(l => /^(sesion de )?alta\b/.test(nombreComparable_(l)) && nombreDeCabecera_(l))) txt = 'SESIÓN DE ALTA: ' + f.getName() + '\n' + txt;
      const v = txt ? leerValoraciones_(txt, conocidos, avisos, plantillas) : {};
      Object.keys(v).forEach(k => { if (!(v[k].alta || []).length) delete v[k]; });
      juntar(v);
      leidos.push({ nombre: f.getName(), tipo: 'altas', n: Object.keys(v).length, que: Object.keys(v).map(k => `${v[k].nombre} (${v[k].alta.length} prueba${v[k].alta.length === 1 ? '' : 's'})`) });
    });
    leidos.filter(d => !d.n).forEach(d => avisos.push(`«${d.nombre}»: no he encontrado ${d.tipo === 'valoraciones' ? 'ninguna valoración (cada una empieza por «VALORACIÓN …»)' : d.tipo === 'altas' ? 'pruebas de alta (pon una línea «ALTA: nombre del tratamiento» y debajo una prueba por línea, «Prueba: criterio»)' : 'ningún tratamiento con semanas («SEM 1», «DÍA 1»…)'}.`));
    if (!plantillas.length && !Object.keys(valoraciones).length) throw publico_('No he encontrado ningún tratamiento ni valoración en los documentos. Cada uno empieza por «TRATAMIENTO …» o «VALORACIÓN …».');
    const previo = plantillasDrive_();
    const ahora = new Date().toISOString();
    const enlace = 'https://drive.google.com/drive/folders/' + id;
    conBloqueo_(() => {
      borrar_('PlantillasDrive', () => true);
      plantillas.forEach(t => anadir_('PlantillasDrive', { id: t.id, tipo: 'plantilla', datos: JSON.stringify(t), actualizado: ahora }));
      Object.keys(valoraciones).forEach(k => anadir_('PlantillasDrive', { id: k, tipo: 'valoracion', datos: JSON.stringify(valoraciones[k]), actualizado: ahora }));
      anadir_('PlantillasDrive', { id: 'estado', tipo: 'estado', datos: JSON.stringify({ avisos, carpeta: enlace, leidos }), actualizado: ahora });
      guardarClave_('PLANTILLAS_CARPETA', id);
    });
    const nuevos = avisos.filter(a => previo.avisos.indexOf(a) < 0);
    if (nuevos.length) {
      try { MailApp.sendEmail({ to: cfg.ADMIN_EMAIL, subject: 'RCD · Revisa tus plantillas', name: cfg.CLINICA,
        htmlBody: plantillaEmail_(cfg, 'Hola Dani', `<p>He actualizado tus tratamientos y valoraciones desde Drive, pero hay cosas que la app todavía no tiene o no cuadran:</p><ul>${nuevos.map(a => `<li>${esc_(a)}</li>`).join('')}</ul><p>Pásaselas a Claude para que las añada, o corrígelas en el documento y vuelve a pulsar «Actualizar».</p>`) }); }
      catch (e) { registrar_('email', 'Aviso de plantillas no enviado: ' + e); }
    }
    return { plantillasDrive: plantillasDrive_() };
  },

  config() {
    return { config: leerConfig_(), biblioteca: buscar_('Biblioteca', () => true), plantillasDrive: plantillasDrive_() };
  },

  guardarConfig(req) {
    const permitidas = Object.keys(CONFIG_INICIAL).filter(k => k !== 'ADMIN_EMAIL' && k !== 'SETTER_CLAVE_HASH' && k !== 'CALENDARIO_ID');
    if ('RECORDATORIO_DOLOR_FRECUENCIA' in (req.cambios || {})) req.cambios.RECORDATORIO_DOLOR_FRECUENCIA = frecuencia_(req.cambios.RECORDATORIO_DOLOR_FRECUENCIA) || 'diario';
    Object.keys(req.cambios || {}).forEach(k => {
      if (permitidas.indexOf(k) < 0) return;
      if (buscar_('Config', c => c.clave === k).length) actualizar_('Config', c => c.clave === k, { valor: texto_(req.cambios[k], 300) });
      else anadir_('Config', { clave: k, valor: texto_(req.cambios[k], 300) });
    });
    return { config: leerConfig_() };
  },
};

/* La encuesta semanal solo se puede rellenar desde que sale el correo (domingo a las 18) hasta el final del día
   siguiente (el lunes, cuando llega el recordatorio). Así nadie la rellena a mitad de semana. */
function encuestaAbierta_(cfg, ahora) {
  if (cfg.ENCUESTA_ABIERTA === 'siempre') return true;
  const dia = Number(cfg.RECORDATORIO_ENCUESTA_DIA) || 0, hora = Number(cfg.RECORDATORIO_ENCUESTA_HORA) || 0;
  const d = Number(Utilities.formatDate(ahora, ZONA, 'u')) % 7, h = Number(Utilities.formatDate(ahora, ZONA, 'H'));
  return (d === dia && h >= hora) || d === (dia + 1) % 7;
}
/** Semana de la que va la encuesta. Es la semana en curso, salvo dentro de la ventana (domingo a lunes) si el paciente
    ya ha pasado a la semana siguiente en ella: porque Dani publicó la nueva semana después de abrirse la encuesta, o porque
    ya rellenó en esta ventana la de la semana anterior. Así, tras rellenar la semana 4 el domingo y recibir la 5, el lunes no
    se le pide la encuesta de la semana 5, que acaba de empezar. */
function semanaEncuesta_(p, cfg, ahora) {
  const semana = semanaDe_(p);
  if (semana <= 1 || !encuestaAbierta_(Object.assign({}, cfg, { ENCUESTA_ABIERTA: 'domingo' }), ahora)) return semana;
  const dia = Number(cfg.RECORDATORIO_ENCUESTA_DIA) || 0, hora = Number(cfg.RECORDATORIO_ENCUESTA_HORA) || 0;
  const d = Number(Utilities.formatDate(ahora, ZONA, 'u')) % 7, atras = (d - dia + 7) % 7;
  const inicio = Utilities.formatDate(new Date(ahora.getTime() - atras * 86400000), ZONA, 'yyyy-MM-dd') + ' ' + String(hora).padStart(2, '0');   // apertura de la ventana, hora de Madrid
  const local = v => { const t = v instanceof Date ? v : new Date(v); return isNaN(t) ? '' : Utilities.formatDate(t, ZONA, 'yyyy-MM-dd HH'); };
  const nueva = buscar_('Prescripcion', x => x.pacienteId === p.id && Number(x.semana) === semana && esSi_(x.publicada)).map(x => local(x.creado)).filter(Boolean).sort()[0];
  const anteriorEnVentana = buscar_('Encuestas', e => e.pacienteId === p.id && Number(e.semana) === semana - 1).some(e => local(e.fecha) >= inicio);
  return (nueva && nueva >= inicio) || anteriorEnVentana ? semana - 1 : semana;
}
function encuestaAbreTexto_(cfg) {
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  return `el ${DIAS[(Number(cfg.RECORDATORIO_ENCUESTA_DIA) || 0) % 7]} a las ${Number(cfg.RECORDATORIO_ENCUESTA_HORA) || 0}:00`;
}

/* ============================== Google Calendar: tareas ⇄ calendario «RCD · Tareas» ==============================
   Cada tarea con fecha es un evento (de día entero, o de 30 min si tiene hora). Lo que Dani crea, mueve o borra en ese
   calendario se refleja en las tareas al abrir el panel (y cada hora). Un evento que empieza por «✓ » es una tarea hecha. */

/** Ejecutar UNA vez desde el editor de Apps Script (botón Ejecutar): pide el permiso de Calendar y crea el calendario. */
function activarCalendario() {
  const cfg = leerConfig_();
  let cal = cfg.CALENDARIO_ID ? CalendarApp.getCalendarById(cfg.CALENDARIO_ID) : null;
  if (!cal) {
    cal = CalendarApp.createCalendar('RCD · Tareas', { color: CalendarApp.Color.RED, summary: 'Tareas del panel de RCD. Lo que crees aquí sale en «Para hoy» del panel.' });
    guardarClave_('CALENDARIO_ID', cal.getId());
  }
  // Las tareas que ya había con fecha pasan al calendario
  buscar_('Tareas', t => !esSi_(t.hecha) && t.fecha && !t.eventoId).forEach(t => {
    const id = eventoDeTarea_(t); if (id) actualizar_('Tareas', x => x.id === t.id, { eventoId: id });
  });
  Logger.log('Calendario listo: «RCD · Tareas». Compártelo con tu Gmail si usas otro calendario. ID: ' + cal.getId());
  return cal.getId();
}
function calendario_() {
  const id = leerConfig_().CALENDARIO_ID;
  if (!id) return null;
  try { return CalendarApp.getCalendarById(id); } catch (e) { return null; }
}
function horaTexto_(h) { const m = String(h || '').match(/(\d{1,2}):(\d{2})/); return m ? ('0' + m[1]).slice(-2) + ':' + m[2] : ''; }
/** La fecha y hora de Madrid como Date (no depende de la zona horaria del proyecto de Apps Script). */
function enZona_(fecha, hora) {
  const utc = txt => { const m = txt.match(/(\d+)-(\d+)-(\d+)T(\d+):(\d+)/); return Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5]); };
  const quiero = utc(fecha + 'T' + hora);
  let t = quiero;
  for (let i = 0; i < 2; i++) t += quiero - utc(Utilities.formatDate(new Date(t), ZONA, "yyyy-MM-dd'T'HH:mm"));
  return new Date(t);
}
const MARCA_HECHA = '✓ ';
/** Crea o actualiza el evento de una tarea. Devuelve su id ('' si no tiene fecha o no hay calendario). */
function eventoDeTarea_(t) {
  const cal = calendario_();
  if (!cal) return t.eventoId || '';
  const fecha = t.fecha ? fecha_(t.fecha) : '';
  let ev = null;
  if (t.eventoId) { try { ev = cal.getEventById(t.eventoId); } catch (e) { ev = null; } }
  if (!fecha) { if (ev) { try { ev.deleteEvent(); } catch (e) { } } return ''; }
  const titulo = (esSi_(t.hecha) ? MARCA_HECHA : '') + t.texto;
  const dia = enZona_(fecha, '00:00'), hora = horaTexto_(t.hora);
  const ini = hora ? enZona_(fecha, hora) : null, fin = ini ? new Date(ini.getTime() + 30 * 60000) : null;
  try {
    if (!ev) {
      ev = hora ? cal.createEvent(titulo, ini, fin, { description: 'Tarea del panel de RCD' }) : cal.createAllDayEvent(titulo, dia, { description: 'Tarea del panel de RCD' });
    } else {
      ev.setTitle(titulo);
      if (hora) ev.setTime(ini, fin); else ev.setAllDayDate(dia);
    }
    return ev.getId();
  } catch (e) { registrar_('calendario', 'No se pudo guardar el evento de «' + t.texto + '»: ' + e); return t.eventoId || ''; }
}
function quitarEvento_(id) {
  const cal = calendario_(); if (!cal) return;
  try { const ev = cal.getEventById(id); if (ev) ev.deleteEvent(); } catch (e) { }
}
/** Trae al panel lo que Dani ha hecho en el calendario: eventos nuevos, movidos, renombrados, marcados «✓ » o borrados. */
function sincronizarCalendario_(forzar) {
  const cal = calendario_(); if (!cal) return;
  const props = PropertiesService.getScriptProperties(), ahora = Date.now();
  if (!forzar && ahora - Number(props.getProperty('CAL_ULTIMA') || 0) < 60 * 1000) return;   // como mucho una vez por minuto
  props.setProperty('CAL_ULTIMA', String(ahora));
  const desde = new Date(ahora - 30 * 86400000), hasta = new Date(ahora + 120 * 86400000);
  let eventos;
  try { eventos = cal.getEvents(desde, hasta); } catch (e) { registrar_('calendario', 'No se pudo leer el calendario: ' + e); return; }
  const vistos = {};
  conBloqueo_(() => {
    eventos.forEach(ev => {
      const id = ev.getId(); if (vistos[id]) return; vistos[id] = 1;   // un evento repetido cuenta una vez
      const todoElDia = ev.isAllDayEvent();
      const fecha = fecha_(todoElDia ? ev.getAllDayStartDate() : ev.getStartTime());
      const hora = todoElDia ? '' : Utilities.formatDate(ev.getStartTime(), ZONA, 'HH:mm');
      let titulo = String(ev.getTitle() || '').trim();
      const hecha = titulo.indexOf(MARCA_HECHA.trim()) === 0;
      if (hecha) titulo = titulo.slice(MARCA_HECHA.trim().length).trim();
      if (!titulo) return;
      const t = buscar_('Tareas', x => x.eventoId === id)[0];
      if (!t) {
        anadir_('Tareas', { id: id_(), texto: texto_(titulo, 300), fecha, hora, hecha: hecha ? 'si' : 'no', hechaEl: hecha ? new Date().toISOString() : '', creado: new Date().toISOString(), llamadaId: '', eventoId: id });
        return;
      }
      const cambios = {};
      if (t.texto !== titulo) cambios.texto = texto_(titulo, 300);
      if (fecha_(t.fecha) !== fecha) cambios.fecha = fecha;
      if (horaTexto_(t.hora) !== hora) cambios.hora = hora;
      if (esSi_(t.hecha) !== hecha) { cambios.hecha = hecha ? 'si' : 'no'; cambios.hechaEl = hecha ? new Date().toISOString() : ''; }
      if (Object.keys(cambios).length) actualizar_('Tareas', x => x.id === t.id, cambios);
    });
    // Borradas en el calendario: si la tarea caía dentro del periodo leído, se quita también del panel
    const d0 = fecha_(desde), d1 = fecha_(hasta);
    borrar_('Tareas', x => x.eventoId && !vistos[x.eventoId] && fecha_(x.fecha) >= d0 && fecha_(x.fecha) <= d1);
  });
}

/* ============================== Recordatorios (cada hora) ============================== */

function recordatorios() {
  const cfg = leerConfig_();
  try { sincronizarCalendario_(true); } catch (e) { registrar_('calendario', 'Sincronización fallida: ' + e); }
  if (cfg.RECORDATORIOS_ACTIVOS !== 'si') return;
  const ahora = new Date();
  const hora = Number(Utilities.formatDate(ahora, ZONA, 'H'));
  const diaSemana = Number(Utilities.formatDate(ahora, ZONA, 'u')) % 7; // 0 = domingo
  const hoy = fecha_(ahora);
  if (hora === 3) borrar_('Codigos', c => new Date(c.expira).getTime() < Date.now());
  if (hora === 4 && cfg.VIDEOS_CARPETA_ID) { try { sincronizarCarpeta_(DriveApp.getFolderById(cfg.VIDEOS_CARPETA_ID), []); } catch (e) { registrar_('videos', 'Sincronización automática fallida: ' + e); } }
  buscar_('Pacientes', p => p.estado === 'activo' && !accesoCerrado_(p)).forEach(p => {   // sin recordatorios si su plan ya terminó
    const nombre = nombrePila_(p.nombre);
    const semana = semanaDe_(p);
    if (hora === Number(cfg.RECORDATORIO_DOLOR_HORA) && tocaRecordatorioDolor_(p, cfg, ahora) && !buscar_('Dolor', d => d.pacienteId === p.id && fecha_(d.fecha) === hoy).length)
      avisar_(cfg, p, '¿Cómo está tu tendón hoy?', 'Apunta tu dolor de hoy: son 10 segundos.', '<p>Te falta apuntar el dolor de hoy. Son 10 segundos.</p>');
    const semEnc = semanaEncuesta_(p, cfg, ahora);
    const encuestaHecha = buscar_('Encuestas', e => e.pacienteId === p.id && Number(e.semana) === semEnc).length > 0;
    const esDomingo = diaSemana === Number(cfg.RECORDATORIO_ENCUESTA_DIA);
    if (!encuestaHecha && ((esDomingo && hora === Number(cfg.RECORDATORIO_ENCUESTA_HORA)) || (diaSemana === (Number(cfg.RECORDATORIO_ENCUESTA_DIA) + 1) % 7 && hora === Number(cfg.RECORDATORIO_ENCUESTA_REPITE_HORA))))
      avisar_(cfg, p, `Tu encuesta de la semana ${semEnc}`, `Rellénala (2 minutos) y Dani prepara tu semana ${semEnc + 1}.`, `<p>Rellena tu encuesta semanal (2 minutos) y preparo tu semana ${semEnc + 1}.</p>`);
    if (esDomingo && hora === Number(cfg.RECORDATORIO_ENCUESTA_HORA) && semana % 4 === 0 && p.cuestionario) {
      const hecho = buscar_('Cuestionarios', c => c.pacienteId === p.id && Number(c.semana) > semana - 4).length > 0;
      if (!hecho) avisar_(cfg, p, 'Tu revisión mensual', `Toca el cuestionario ${p.cuestionario} (5 minutos).`, `<p>Cumples ${semana / 4} ${semana / 4 === 1 ? 'mes' : 'meses'} en RCD. Toca el cuestionario ${p.cuestionario} (5 minutos). Si quieres una videollamada de seguimiento, escríbeme por WhatsApp.</p>`);
    }
  });
}

/* ============================== Cálculos ============================== */

/** Días de la semana por defecto según el nº de sesiones (0 = lunes): 2 → L y J; 3 → L, X y V… */
const DIAS_POR_DEFECTO = { 1: [0], 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6] };
/** Semana del calendario de una semana del plan: lunes de inicio (AAAA-MM-DD) y {sesión: día de la semana}. */
function semanaInfo_(p, semana, nueva) {
  const guardada = nueva ? null : buscar_('Semanas', x => x.pacienteId === p.id && Number(x.semana) === Number(semana))[0];
  const sesiones = nueva ? nueva.sesiones : [...new Set(buscar_('Prescripcion', x => x.pacienteId === p.id && Number(x.semana) === Number(semana)).map(x => Number(x.dia) || 1))].sort((a, b) => a - b);
  let inicio = nueva ? fechaTexto_(nueva.inicio) : guardada ? fecha_(guardada.inicio) : '';
  if (!inicio) { const ini = new Date((fecha_(p.fechaInicio) || fecha_(new Date())) + 'T12:00:00'); ini.setDate(ini.getDate() + (Number(semana) - 1) * 7); inicio = lunesDe_(ini); }
  else inicio = lunesDe_(new Date(inicio + 'T12:00:00'));
  const dias = nueva ? nueva.dias : guardada ? parse_(guardada.dias, null) : null;
  const ok = {}, usados = {};
  sesiones.forEach(s => { const d = dias && dias[s] !== '' && dias[s] != null ? Number(dias[s]) : -1; if (d >= 0 && d <= 6 && !usados[d]) { ok[s] = d; usados[d] = 1; } });
  if (Object.keys(ok).length !== sesiones.length) {   // faltan o se repiten: reparto por defecto
    const pordef = DIAS_POR_DEFECTO[Math.min(7, sesiones.length)] || [];
    sesiones.forEach((s, i) => { ok[s] = pordef[i] ?? Math.min(6, i); });
  }
  return { semana: Number(semana), inicio, dias: ok };
}
/** Frecuencia del recordatorio de dolor: diario · cada2 · cada3 · entreno · nunca · dias:0,2,4 ('' = la general). */
function frecuencia_(v) {
  const s = String(v || '').trim();
  if (/^(diario|cada2|cada3|entreno|nunca)$/.test(s)) return s;
  const m = s.match(/^dias:([0-6](,[0-6]){0,6})$/);
  return m ? 'dias:' + [...new Set(m[1].split(','))].sort().join(',') : '';
}
/** ¿Toca hoy recordarle el dolor? (Solo se manda si hoy no lo ha apuntado.) */
function tocaRecordatorioDolor_(p, cfg, ahora) {
  const f = frecuencia_(p.recordatorioDolor) || frecuencia_(cfg.RECORDATORIO_DOLOR_FRECUENCIA) || 'diario';
  const hoy = fecha_(ahora), lunes0 = Number(Utilities.formatDate(ahora, ZONA, 'u')) - 1;
  if (f === 'diario') return true;
  if (f === 'nunca') return false;
  if (f === 'cada2' || f === 'cada3') {
    const desde = Math.round((new Date(hoy + 'T12:00:00') - new Date((fecha_(p.fechaInicio) || hoy) + 'T12:00:00')) / 86400000);
    return desde >= 0 && desde % (f === 'cada2' ? 2 : 3) === 0;
  }
  if (f === 'entreno') {
    const info = semanaInfo_(p, semanaDe_(p)), dif = Math.round((new Date(hoy + 'T12:00:00') - new Date(info.inicio + 'T12:00:00')) / 86400000);
    return dif >= 0 && dif <= 6 && Object.values(info.dias).indexOf(dif) >= 0;
  }
  return f.slice(5).split(',').map(Number).indexOf(lunes0) >= 0;
}
function semanaDe_(p) {
  const s = Number(p.semanaActual) || 1;
  return Math.max(1, Math.min(s, Number(p.semanas) || 52));
}

function resumenCorto_(p) {
  const semana = semanaDe_(p);
  const dolorSemanal = mediasDolorPorSemana_(p);
  const ultima = ultimaActividad_(p.id);
  return { semana, dolor: dolorSemanal.map(d => d.media), ultimaActividad: ultima ? ultima.toISOString() : null, adherencia: adherencia_(p, semana) };
}

function mediasDolorPorSemana_(p) {
  const inicio = new Date(p.fechaInicio);
  const porSemana = {};
  buscar_('Dolor', d => d.pacienteId === p.id).forEach(d => {
    const s = Math.floor((new Date(d.fecha) - inicio) / (7 * 86400000)) + 1;
    if (s < 1) return;
    (porSemana[s] = porSemana[s] || []).push(Number(d.dolor));
  });
  return Object.keys(porSemana).map(Number).sort((a, b) => a - b).map(s => ({ semana: s, media: redondear_(media_(porSemana[s]), 1) }));
}

function adherencia_(p, semana) {
  const dias = {};
  buscar_('Prescripcion', x => x.pacienteId === p.id && Number(x.semana) === semana && esSi_(x.publicada)).forEach(x => dias[x.dia] = 1);
  const programados = Object.keys(dias).length;
  if (!programados) return null;
  const hechas = {};
  buscar_('Sesiones', s => s.pacienteId === p.id && Number(s.semana) === semana).forEach(s => hechas[s.dia] = 1);
  return Math.round(Object.keys(hechas).length / programados * 100);
}

function resumenProgreso_(p) {
  const semanas = [];
  for (let s = 1; s <= semanaDe_(p); s++) semanas.push(s);
  const dolor = mediasDolorPorSemana_(p);
  const presc = buscar_('Prescripcion', x => x.pacienteId === p.id);
  const nombrePorId = {}; presc.forEach(x => nombrePorId[x.id] = x.ejercicio);
  const fuerza = {};
  buscar_('Series', s => s.pacienteId === p.id && esSi_(s.hecha)).forEach(s => {
    const n = nombrePorId[s.prescripcionId]; if (!n) return;
    const f = fuerza[n] = fuerza[n] || {};
    const w = f[s.semana] = f[s.semana] || { tonelaje: 0, rm: 0 };
    const kg = Number(s.kg) || 0, reps = Number(s.valor) || 0;
    w.tonelaje += kg * reps;
    w.rm = Math.max(w.rm, kg * (1 + reps / 30)); // Epley
  });
  const cardio = {};
  buscar_('Ejercicios', e => e.pacienteId === p.id && Number(e.distancia) > 0).forEach(e => {
    const c = cardio[e.semana] = cardio[e.semana] || { distancia: 0, velMax: 0 };
    c.distancia += Number(e.distancia) || 0; c.velMax = Math.max(c.velMax, Number(e.velMax) || 0);
  });
  const pasos = buscar_('Encuestas', e => e.pacienteId === p.id).map(e => ({ semana: Number(e.semana), pasos: Number(parse_(e.respuestas, {}).pasos) || null }));
  return {
    semanas,
    dolor,
    adherencia: semanas.map(s => ({ semana: s, valor: adherencia_(p, s) })),
    fuerza: Object.keys(fuerza).filter(n => Object.keys(fuerza[n]).some(s => fuerza[n][s].tonelaje > 0)).map(n => ({ ejercicio: n, semanas: Object.keys(fuerza[n]).map(Number).sort((a, b) => a - b).map(s => ({ semana: s, tonelaje: Math.round(fuerza[n][s].tonelaje), rm: redondear_(fuerza[n][s].rm, 1) })) })),
    cardio: Object.keys(cardio).map(Number).sort((a, b) => a - b).map(s => ({ semana: s, distancia: redondear_(cardio[s].distancia, 1), velMax: redondear_(cardio[s].velMax, 1) })),
    pasos,
    dificultad: buscar_('Sesiones', s => s.pacienteId === p.id && s.dificultad !== '' && s.dificultad != null).map(s => ({ fecha: fecha_(s.fecha), semana: Number(s.semana), dia: Number(s.dia), dificultad: num_(s.dificultad) })).sort((a, b) => a.fecha < b.fecha ? -1 : 1),
    cuestionarios: buscar_('Cuestionarios', c => c.pacienteId === p.id).map(c => ({ tipo: c.tipo, semana: Number(c.semana), puntuacion: num_(c.puntuacion) })),
  };
}

function ultimaActividad_(pacienteId) {
  const fechas = []
    .concat(buscar_('Dolor', d => d.pacienteId === pacienteId).map(d => new Date(d.fecha)))
    .concat(buscar_('Sesiones', d => d.pacienteId === pacienteId).map(d => new Date(d.fecha)))
    .concat(buscar_('Encuestas', d => d.pacienteId === pacienteId).map(d => new Date(d.fecha)));
  return fechas.length ? new Date(Math.max.apply(null, fechas)) : null;
}

/* ============================== Datos (hoja de cálculo) ============================== */

let _ss = null;
const _cache = {};
const _cabeceras = {};

function hoja_(ss) {
  if (ss) return ss;
  if (_ss) return _ss;
  const id = PropertiesService.getScriptProperties().getProperty('HOJA_ID');
  if (!id) throw publico_('La app aún no está instalada: ejecuta «instalar» en el editor.');
  _ss = SpreadsheetApp.openById(id);
  return _ss;
}

/** Devuelve la pestaña de una tabla y la crea si falta (así una versión nueva no obliga a reinstalar). */
function pestana_(tabla, ss) {
  const libro = hoja_(ss);
  let sh = libro.getSheetByName(tabla);
  if (!sh) {
    sh = libro.insertSheet(tabla);
    sh.getRange(1, 1, 1, TABLAS[tabla].length).setValues([TABLAS[tabla]]).setFontWeight('bold');
    sh.setFrozenRows(1);
  } else if (!_cabeceras[tabla]) {
    // Una versión nueva puede añadir columnas al final: se escriben sus cabeceras si faltan
    const cols = TABLAS[tabla], actual = sh.getRange(1, 1, 1, cols.length).getValues()[0];
    cols.forEach((c, i) => { if (actual[i] === '' || actual[i] == null) sh.getRange(1, i + 1).setValue(c); });
  }
  _cabeceras[tabla] = true;
  return sh;
}

function filas_(tabla, ss) {
  if (_cache[tabla]) return _cache[tabla];
  const sh = pestana_(tabla, ss);
  const cols = TABLAS[tabla];
  const n = sh.getLastRow() - 1;
  const vals = n > 0 ? sh.getRange(2, 1, n, cols.length).getValues() : [];
  // Google Sheets convierte «2026-12» en una fecha (1 dic). La columna «mes» se lee siempre como texto AAAA-MM.
  _cache[tabla] = vals.map(v => { const o = {}; cols.forEach((c, i) => o[c] = v[i] instanceof Date ? (c === 'mes' ? Utilities.formatDate(v[i], ZONA, 'yyyy-MM') : v[i].toISOString()) : v[i]); return o; });
  return _cache[tabla];
}

function buscar_(tabla, filtro, ss) { return filas_(tabla, ss).filter(filtro); }

function anadir_(tabla, obj, ss) {
  const cols = TABLAS[tabla];
  const fila = cols.map(c => (obj[c] === undefined || obj[c] === null) ? '' : obj[c]);
  pestana_(tabla, ss).appendRow(fila);
  if (_cache[tabla]) { const o = {}; cols.forEach((c, i) => o[c] = fila[i]); _cache[tabla].push(o); }
}

function actualizar_(tabla, filtro, cambios) {
  const cols = TABLAS[tabla];
  const sh = pestana_(tabla);
  const filas = filas_(tabla);
  filas.forEach((f, i) => {
    if (!filtro(f)) return;
    Object.keys(cambios).forEach(k => {
      const c = cols.indexOf(k); if (c < 0) return;
      f[k] = cambios[k];
      sh.getRange(i + 2, c + 1).setValue(cambios[k]);
    });
  });
}

function borrar_(tabla, filtro) {
  const sh = pestana_(tabla);
  const filas = filas_(tabla);
  for (let i = filas.length - 1; i >= 0; i--) if (filtro(filas[i])) { sh.deleteRow(i + 2); filas.splice(i, 1); }
}

/** Configuración guardada en la pestaña Config. Las claves que aún no existan toman su valor inicial. */
function leerConfig_(ss, soloGuardada) {
  const o = soloGuardada ? {} : Object.assign({}, CONFIG_INICIAL);
  filas_('Config', ss).forEach(r => o[r.clave] = String(r.valor));
  return o;
}

function registrar_(tipo, detalle, ss) {
  try { anadir_('Registro', { fecha: new Date().toISOString(), tipo, detalle: String(detalle).slice(0, 2000) }, ss); } catch (e) { /* no bloquear por el registro */ }
}

function conBloqueo_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}

/* ============================== Utilidades ============================== */

function autenticar_(token) {
  if (!token) throw publico_('Inicia sesión de nuevo.', 'sesion');
  const a = buscar_('Accesos', x => x.hash === hash_(token))[0];
  if (!a || new Date(a.expira).getTime() < Date.now()) throw publico_('Tu sesión ha caducado. Entra de nuevo con tu email.', 'sesion');
  if (a.rol === 'paciente') {
    const p = buscar_('Pacientes', x => x.id === a.pacienteId)[0];
    const cerrado = p ? accesoCerrado_(p) : 'cerrado';
    if (cerrado) throw publico_(MENSAJE_CERRADO[cerrado], 'permiso');
  }
  return { rol: a.rol, email: a.email, pacienteId: a.pacienteId };
}

function paciente_(id) {
  const p = buscar_('Pacientes', x => x.id === id)[0];
  if (!p) throw publico_('No encuentro ese paciente.');
  return p;
}

/** Si la prueba de alta es un cuestionario (VISA-A/P/H o LEFS), devuelve cuál; si no, ''. */
/** La prueba de alta está pedida y el paciente aún no ha respondido. */
function esperaAlta_(a) { return !!a.pedida && a.pedida !== 'respondida' && !esSi_(a.superada); }
function cuestionarioDeAlta_(a, p) {
  const t = String(a.prueba || '').toUpperCase().replace(/\s+/g, '');
  const m = t.match(/VISA-?([APH])|LEFS/);
  if (m) return m[0] === 'LEFS' ? 'LEFS' : 'VISA-' + m[1];
  return /CUESTIONARIO/.test(t) ? (p.cuestionario || '') : '';
}
function publicoPaciente_(p) {
  return { id: p.id, nombre: p.nombre, email: p.email, telefono: p.telefono, plantilla: p.plantilla, plan: p.plan, semanas: Number(p.semanas), fechaInicio: fecha_(p.fechaInicio), estado: p.estado, semanaActual: Number(p.semanaActual), cuestionario: p.cuestionario,
    canal: p.canal || '', deporte: p.deporte || '', fechaSalida: p.fechaSalida ? fecha_(p.fechaSalida) : '', motivoBaja: p.motivoBaja || '', notaBaja: p.notaBaja || '', ladoLesion: p.ladoLesion || '', recordatorioDolor: p.recordatorioDolor || '',
    fases: parse_(p.fases, null), faseActual: p.faseActual === '' || p.faseActual == null ? null : Number(p.faseActual) };
}
/** Fases propias del paciente (Dani las adapta cada semana): [{nombre, de, a}], máx. 10. */
function fasesTexto_(lista) {
  if (!Array.isArray(lista)) return null;
  const f = lista.slice(0, 10).map(x => { const de = Math.max(1, Math.min(60, Math.round(Number(x.de) || 1))); return { nombre: texto_(x.nombre, 40) || 'Fase', de, a: Math.max(de, Math.min(60, Math.round(Number(x.a) || de))) }; });
  return f.length ? f.sort((a, b) => a.de - b.de) : null;
}

function limpiarPresc_(x) {
  return { id: x.id, semana: Number(x.semana), dia: Number(x.dia), orden: Number(x.orden), tipo: x.tipo, ejercicio: x.ejercicio, series: num_(x.series), valor: String(x.valor), unidad: x.unidad, kg: num_(x.kg), tempo: x.tempo, descanso: x.descanso, indicacion: x.indicacion, video: x.video, cardio: x.tipo === 'cardio' ? parse_(x.cardio, null) : null };
}
/** Plan de cardio: por series (ritmo 1 y ritmo 2 de cada serie) o tirada (ritmo por km), con objetivo. Se guarda como JSON. */
function cardioTexto_(c) {
  if (!c || (c.modo !== 'series' && c.modo !== 'tirada')) return '';
  const t = v => texto_(v, 12);
  const limpio = c.modo === 'series'
    ? { modo: 'series', series: (Array.isArray(c.series) ? c.series : []).slice(0, 30).map(s => ({ r1: t(s && s.r1), r2: t(s && s.r2) })), objetivo: texto_(c.objetivo, 120) }
    : { modo: 'tirada', ritmo: t(c.ritmo), objetivo: texto_(c.objetivo, 120) };
  return JSON.stringify(limpio);
}

function porDiaOrden_(a, b) { return (a.semana - b.semana) || (a.dia - b.dia) || (a.orden - b.orden); }

function ultimosDias_(lista, n) {
  const limite = Date.now() - n * 86400000;
  return lista.filter(d => new Date(d.fecha).getTime() >= limite).sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
}

/** Envía una notificación a todos los móviles del paciente a través de la función de Cloudflare (/api/push).
    Devuelve cuántas se entregaron. Los móviles que ya no existen se borran solos. */
function notificar_(cfg, pacienteId, titulo, texto, url) {
  const subs = buscar_('Avisos', a => a.pacienteId === pacienteId);
  if (!subs.length || !cfg.PUSH_URL || !cfg.PUSH_SECRETO) return 0;
  try {
    const r = UrlFetchApp.fetch(cfg.PUSH_URL, {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      payload: JSON.stringify({ secreto: cfg.PUSH_SECRETO, titulo, texto, url, subs: subs.map(s => ({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } })) }),
    });
    if (r.getResponseCode() !== 200) { registrar_('aviso', 'Servicio de notificaciones respondió ' + r.getResponseCode()); return 0; }
    const res = JSON.parse(r.getContentText()).resultados || [];
    res.filter(x => x.status === 404 || x.status === 410).forEach(x => borrar_('Avisos', a => a.endpoint === x.endpoint));
    return res.filter(x => x.ok).length;
  } catch (e) { registrar_('aviso', 'No enviada: ' + e); return 0; }
}

/** Email al paciente con el botón «Abrir RCD»: lleva a su app (en Android la abre si está instalada) y entra sin código. */
function enviar_(cfg, p, asunto, saludo, cuerpo) {
  try {
    const url = String(cfg.APP_URL || '').replace(/\/$/, '') + '/#e=' + enlaceCorreo_(p);
    MailApp.sendEmail({ to: p.email, subject: asunto, name: cfg.CLINICA, htmlBody: plantillaEmail_(cfg, saludo, cuerpo + `<p>Ábrelo desde el icono de <b>RCD</b> de la pantalla de inicio de tu móvil. Si no tienes la app instalada, toca el botón:</p><p><a href="${url}" style="display:inline-block;background:#FF3434;color:#000;font-weight:700;padding:12px 22px;border-radius:999px;text-decoration:none">Abrir RCD</a></p>`) });
  } catch (e) { registrar_('email', 'No enviado a ' + p.email + ': ' + e); }
}
/** Recordatorio: primero notificación en el móvil; si no tiene, email (si está permitido en Ajustes). */
function avisar_(cfg, p, titulo, texto, cuerpoEmail) {
  if (notificar_(cfg, p.id, titulo, texto, cfg.APP_URL) > 0) return 'notificacion';
  if (cfg.EMAIL_SI_NO_HAY_NOTIFICACIONES === 'no') return '';
  enviar_(cfg, p, titulo, `Hola ${nombrePila_(p.nombre)}`, cuerpoEmail);
  return 'email';
}

function plantillaEmail_(cfg, titulo, cuerpo) {
  return `<div style="font-family:Arial,sans-serif;background:#000;color:#FFFBE8;padding:28px;border-radius:16px;max-width:520px">
    <p style="color:#FF3434;font-weight:700;letter-spacing:2px;margin:0 0 16px">✦ ${escapar_(cfg.CLINICA).toUpperCase()}</p>
    <h2 style="margin:0 0 8px;font-size:22px">${escapar_(titulo)}</h2>${cuerpo}
    <p style="color:rgba(255,251,232,.6);font-size:12px;margin-top:24px">Readapta con Dani · fisioterapia online para corredores</p></div>`;
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function publico_(msg, codigo) { const e = new Error(msg); e.publico = true; e.codigo = codigo || 'error'; return e; }
function guardarClave_(k, v) {
  if (buscar_('Config', c => c.clave === k).length) actualizar_('Config', c => c.clave === k, { valor: v });
  else anadir_('Config', { clave: k, valor: v });
}
function hash_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8)); }
function id_() { return Utilities.getUuid().slice(0, 13); }
/* ---------- Finanzas y Biblioteca ---------- */
function dinero_(v) { const n = Math.round(Number(String(v ?? '').replace(',', '.')) * 100) / 100; return isFinite(n) && n >= 0 ? n : 0; }
function fechaTexto_(v) { const s = String(v || '').trim(); if (!s) return ''; const d = new Date(s.length === 10 ? s + 'T12:00:00' : s); return isNaN(d) ? '' : fecha_(d); }
function publicoPago_(x) {
  return { id: x.id, concepto: x.concepto, importe: num_(x.importe), vence: x.vence ? fecha_(x.vence) : '', pagado: esSi_(x.pagado), fechaPago: x.fechaPago ? fecha_(x.fechaPago) : '', factura: x.factura || '', metodo: x.metodo || '', notas: x.notas || '' };
}
function finanzasPaciente_(pacienteId) {
  const plan = buscar_('Planes', x => x.pacienteId === pacienteId)[0];
  const pagos = buscar_('Pagos', x => x.pacienteId === pacienteId).map(publicoPago_).sort((a, b) => String(a.vence).localeCompare(String(b.vence)));
  const total = plan ? num_(plan.precio) || 0 : pagos.reduce((t, x) => t + (Number(x.importe) || 0), 0);
  const pagado = pagos.filter(x => x.pagado).reduce((t, x) => t + (Number(x.importe) || 0), 0);
  return { plan: plan ? { nombre: plan.nombre, precio: num_(plan.precio) } : null, pagos, total, pagado: Math.round(pagado * 100) / 100, pendiente: Math.max(0, Math.round((total - pagado) * 100) / 100) };
}
/** Nombre comparable: sin acentos, mayúsculas, signos ni extensión de archivo. */
/* ---------- Vídeos ---------- */
var DRIVE_API = 'https://www.googleapis.com';   // el servidor de pruebas lo cambia por uno local
const MAX_VIDEO_MB = 500, TROZO_MB = 8, VER_VIDEO_MB = 20;
const APARTADOS_VIDEO = { valoracion: 'Valoración', tecnica: 'Técnica', alta: 'Alta' };
function momentoVideo_(m) { const s = String(m || ''); return /^(inicial|final|semana-\d{1,2})$/.test(s) ? s : ''; }
function etiquetaMomento_(m) { return m === 'inicial' ? 'Valoración inicial' : m === 'final' ? 'Valoración final' : /^semana-/.test(m) ? 'Revisión semana ' + m.slice(7) : ''; }
function videoDelPaciente_(id, pacienteId) {
  const v = buscar_('Videos', x => x.id === String(id || '') && x.pacienteId === pacienteId)[0];
  if (!v) throw publico_('No encuentro ese vídeo.');
  return v;
}
/** Lista de vídeos del paciente. Para el propio paciente no van los datos internos (sesión de subida, detalle de marcas). */
function videosDe_(pacienteId, paraPaciente) {
  return buscar_('Videos', v => v.pacienteId === pacienteId).map(v => {
    const o = { id: v.id, apartado: v.apartado, momento: v.momento, prueba: v.prueba, nombre: v.nombre, lado: v.lado, instrucciones: v.instrucciones, prescripcionId: v.prescripcionId, altaId: v.altaId,
      estado: v.estado, subido: v.subido ? fecha_(v.subido) : '', analizado: v.analizado ? fecha_(v.analizado) : '', creado: fecha_(v.creado), resultado: num_(v.resultado), unidad: v.unidad, texto: v.texto,
      comentario: v.comentario, imagen: !!v.imagenId, tamano: Number(v.tamano) || 0, fpsGrabacion: num_(v.fpsGrabacion), visto: !!v.vistoPaciente };
    if (!paraPaciente) o.medidas = parse_(v.medidas, {});
    return o;
  }).sort((a, b) => a.creado < b.creado ? 1 : -1);
}
/** Carpeta privada de Drive del paciente para ese apartado: «RCD · Vídeos de pacientes / Nombre · id / Valoración». */
function carpetaVideos_(p, apartado) {
  const cfg = leerConfig_();
  let raiz = null;
  if (cfg.VIDEOS_PACIENTES_ID) { try { raiz = DriveApp.getFolderById(cfg.VIDEOS_PACIENTES_ID); } catch (e) { raiz = null; } }
  if (!raiz) { raiz = DriveApp.createFolder('RCD · Vídeos de pacientes'); ACC.guardarConfig({ cambios: { VIDEOS_PACIENTES_ID: raiz.getId() } }); }
  const hija = (padre, nombre) => { const it = padre.getFoldersByName(nombre); return it.hasNext() ? it.next() : padre.createFolder(nombre); };
  return hija(hija(raiz, `${p.nombre} · ${p.id}`), APARTADOS_VIDEO[apartado] || 'Otros');
}
/* ---------- Ventas y gestión ---------- */
const CANALES = ['instagram', 'whatsapp', 'referido', 'otro'];
const MOTIVOS_BAJA = ['Precio', 'Falta de tiempo', 'Mejoró y lo deja', 'Otra lesión', 'No responde', 'Otro'];
const CAMPOS_SETTER = ['bienvenidas', 'contestadas', 'inboundsInstagram', 'inboundsWhatsapp', 'followUps'];
const TIPOS_OBJETIVO = { llamadas: 'Llamadas de venta', clientes: 'Clientes nuevos', ingresos: 'Ingresos (€)', bienvenidas: 'Bienvenidas dadas', inbounds: 'Inbounds', manual: '' };
/** Canal de captación: uno de la lista o, si es «Otro», lo que Dani escriba (p. ej. «Google»). */
/* Traspaso único de las llamadas de Notion: si hay una hoja «RCD · Llamadas de Notion» compartida con esta cuenta
   (columnas en el orden de la tabla Llamadas, desde la fila 2), al abrir Ventas se añaden las que no estén ya
   (mismo id, o mismo nombre y fecha) y no se vuelve a leer. Dani no tiene que hacer nada. */
const HOJA_LLAMADAS_NOTION = 'RCD · Llamadas de Notion';
function importarLlamadasNotion_() {
  if (leerConfig_().LLAMADAS_NOTION_ID) return;
  let it;
  try { it = DriveApp.searchFiles(`title = '${HOJA_LLAMADAS_NOTION}' and mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false`); }
  catch (e) { return; }
  if (!it.hasNext()) return;
  const archivo = it.next();
  try {
    const r = importarHojaLlamadas_(SpreadsheetApp.openById(archivo.getId()).getSheets()[0]);
    guardarClave_('LLAMADAS_NOTION_ID', archivo.getId());
    registrar_('ventas', `Llamadas de Notion: ${r.nuevas} añadidas (${r.repetidas} ya estaban)`);
  } catch (e) { registrar_('ventas', 'No se pudieron traer las llamadas de Notion: ' + e); }
}
function importarHojaLlamadas_(hoja) {
    const cols = TABLAS.Llamadas, n = hoja.getLastRow() - 1;
    const filas = n > 0 ? hoja.getRange(2, 1, n, cols.length).getValues() : [];
    const clave = l => nombreComparable_(l.nombre) + '|' + fechaTexto_(l.fecha);
    let nuevas = 0, repetidas = 0;
    conBloqueo_(() => {
      const ya = buscar_('Llamadas', () => true), ids = {}, claves = {};
      ya.forEach(l => { ids[l.id] = 1; claves[clave(l)] = 1; });
      filas.forEach(v => {
        const o = {}; cols.forEach((c, i) => o[c] = v[i] instanceof Date ? fecha_(v[i]) : v[i]);
        if (!texto_(o.nombre, 120)) return;
        if ((o.id && ids[o.id]) || claves[clave(o)]) { repetidas++; return; }
        const fila = {
          id: texto_(o.id, 40) || id_(), nombre: texto_(o.nombre, 120), telefono: texto_(o.telefono, 30).replace(/[^\d+]/g, ''),
          fecha: fechaTexto_(o.fecha) || fecha_(new Date()), canal: canalLibre_(o.canal), origen: opcion_(o.origen, ['bienvenida', 'inbound']),
          lesion: texto_(o.lesion, 80), encaja: opcion_(o.encaja, ['si', 'no']), resultado: opcion_(o.resultado, ['espera', 'compro', 'no']) || 'espera',
          objeciones: texto_(o.objeciones, 1500), notas: texto_(o.notas, 1500), pacienteId: '', creado: new Date().toISOString(),
        };
        anadir_('Llamadas', fila); ids[fila.id] = 1; claves[clave(fila)] = 1; nuevas++;
      });
    });
    return { nuevas, repetidas };
}
function canalLibre_(v) { return opcion_(v, CANALES) || texto_(v, 60); }
function opcion_(v, lista) { const s = String(v || '').trim().toLowerCase(); return lista.indexOf(s) >= 0 ? s : ''; }
function publicoSetter_(x) { const o = { fecha: fecha_(x.fecha), notas: x.notas || '' }; CAMPOS_SETTER.forEach(k => o[k] = Number(x[k]) || 0); return o; }
/* Todo como texto: una fila pegada a mano en la hoja puede traer el teléfono como número */
function publicoLlamada_(x) {
  const t = k => String(x[k] == null ? '' : x[k]);
  return { id: t('id'), nombre: t('nombre'), telefono: t('telefono').replace(/[^\d+]/g, ''), fecha: fecha_(x.fecha), canal: t('canal'), origen: t('origen'), lesion: t('lesion'), encaja: t('encaja'), resultado: t('resultado') || 'espera', objeciones: t('objeciones'), notas: t('notas'), pacienteId: t('pacienteId') };
}
function publicoTarea_(x) { return { id: x.id, texto: x.texto, fecha: x.fecha ? fecha_(x.fecha) : '', hora: x.hora ? horaTexto_(x.hora) : '', hecha: esSi_(x.hecha), hechaEl: x.hechaEl ? fecha_(x.hechaEl) : '', llamadaId: x.llamadaId || '', enCalendario: !!x.eventoId }; }
/* Pendientes primero (las de fecha más próxima arriba; sin fecha al final), luego las hechas (recientes arriba) */
function ordenTareas_(a, b) {
  if (a.hecha !== b.hecha) return a.hecha ? 1 : -1;
  if (a.hecha) return a.hechaEl < b.hechaEl ? 1 : -1;
  return (a.fecha || '9999') < (b.fecha || '9999') ? -1 : (a.fecha || '9999') > (b.fecha || '9999') ? 1 : 0;
}
function difMeses_(a, b) { return (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7)); }
/** ¿Cuenta un movimiento de Finanzas en el mes AAAA-MM? (misma regla que el CRM: recurrencias incluidas) */
function cuentaEnMes_(m, mes) {
  const ini = fecha_(m.fecha).slice(0, 7); if (!ini || mes < ini) return false;
  if (m.hasta && mes > fecha_(m.hasta).slice(0, 7)) return false;
  const d = difMeses_(ini, mes);
  return m.recurrencia === 'mensual' ? true : m.recurrencia === 'trimestral' ? d % 3 === 0 : m.recurrencia === 'anual' ? d % 12 === 0 : d === 0;
}
/** Lo que llevas este mes de cada objetivo con contador (lo cuenta la app con tus datos). */
function valorObjetivo_(tipo, mes) {
  const delMes = f => fecha_(f).slice(0, 7) === mes;
  if (tipo === 'llamadas') return buscar_('Llamadas', l => delMes(l.fecha)).length;
  if (tipo === 'clientes') return buscar_('Pacientes', p => p.creado && delMes(p.creado)).length;
  if (tipo === 'bienvenidas') return buscar_('Setter', x => delMes(x.fecha)).reduce((t, x) => t + (Number(x.bienvenidas) || 0), 0);
  if (tipo === 'inbounds') return buscar_('Setter', x => delMes(x.fecha)).reduce((t, x) => t + (Number(x.inboundsInstagram) || 0) + (Number(x.inboundsWhatsapp) || 0), 0);
  if (tipo === 'ingresos') {
    const cobros = buscar_('Pagos', x => esSi_(x.pagado) && x.fechaPago && delMes(x.fechaPago)).reduce((t, x) => t + dinero_(x.importe), 0);
    const otros = buscar_('Movimientos', m => m.tipo === 'ingreso' && cuentaEnMes_(m, mes)).reduce((t, m) => t + dinero_(m.importe), 0);
    return redondear_(cobros + otros, 2);
  }
  return null;
}
function publicoObjetivo_(o, mes) {
  const meta = num_(o.meta), valor = o.tipo === 'manual' ? null : valorObjetivo_(o.tipo, mes);
  return { id: o.id, mes: o.mes, tipo: o.tipo, texto: o.texto, meta, valor, hecho: o.tipo === 'manual' ? esSi_(o.hecho) : valor >= meta };
}
/** Ejercicios que dejó sin hacer en una sesión (columna sinHacer, nombres separados por « · »). */
function listaSinHacer_(s) { return String(s.sinHacer || '').split(' · ').map(x => x.trim()).filter(Boolean); }
function nombreComparable_(s) {
  return String(s || '').replace(/\.[a-z0-9]{2,4}$/i, '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}
function conBiblioteca_(x) {
  const b = buscar_('Biblioteca', y => nombreComparable_(y.nombre) === nombreComparable_(x.ejercicio))[0];
  return Object.assign(x, { video: x.video || (b && b.video) || '', descripcion: (b && b.notas) || '' });
}
function sincronizarCarpeta_(carpeta, nombresConocidos) {
  const conocidos = {}; (nombresConocidos || []).concat(buscar_('Biblioteca', () => true).map(b => b.nombre)).forEach(n => conocidos[nombreComparable_(n)] = n);
  const res = { encontrados: 0, asociados: [], nuevos: [], sinPermiso: [] };
  const recorrer = c => {
    const fs = c.getFiles();
    while (fs.hasNext()) {
      const f = fs.next();
      if (!/^video\//.test(f.getMimeType())) continue;
      res.encontrados++;
      const clave = nombreComparable_(f.getName()), nombre = conocidos[clave] || f.getName().replace(/\.[a-z0-9]{2,4}$/i, '');
      try { f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { res.sinPermiso.push(nombre); }
      const url = 'https://drive.google.com/file/d/' + f.getId() + '/view';
      const fila = buscar_('Biblioteca', b => nombreComparable_(b.nombre) === clave)[0];
      if (fila) { if (fila.video !== url) actualizar_('Biblioteca', b => nombreComparable_(b.nombre) === clave, { video: url }); }
      else anadir_('Biblioteca', { nombre, video: url, notas: '' });
      (conocidos[clave] ? res.asociados : res.nuevos).push(nombre);
    }
    const sub = c.getFolders(); while (sub.hasNext()) recorrer(sub.next());
  };
  recorrer(carpeta);
  registrar_('videos', `Sincronizados ${res.encontrados} vídeos (${res.asociados.length} asociados, ${res.nuevos.length} nuevos)`);
  return Object.assign(res, { biblioteca: buscar_('Biblioteca', () => true) });
}
/** Ejecútala una vez desde el editor tras actualizar a 1.5.0: pide el permiso de Google Drive para leer tu carpeta de vídeos. */
function autorizar() { DriveApp.getRootFolder(); Logger.log('Permiso de Drive concedido. Ya puedes sincronizar los vídeos desde el panel.'); }

/* ---------- Acceso: enlace personal, fin del plan y cierre ---------- */
/* ---------- Códigos de acceso ---------- */
const HORAS_CODIGO = { dani: 72, app: 0.5 };
const USOS_CODIGO = { email: 1, dani: 5, app: 3, correo: 3 };
function tipoCodigo_(c) { return c.tipo === 'dani' || c.tipo === 'app' || c.tipo === 'correo' ? c.tipo : 'email'; }
/** Nuevo código de Dani para el paciente (sustituye al anterior de Dani; no toca el del email). */
function codigoDani_(p) {
  const email = canonEmail_(p.email), codigo = String(Math.floor(100000 + Math.random() * 900000));
  conBloqueo_(() => {
    borrar_('Codigos', c => c.email === email && tipoCodigo_(c) === 'dani');
    anadir_('Codigos', { email, hash: hash_(codigo), expira: new Date(Date.now() + HORAS_CODIGO.dani * 3600000).toISOString(), intentos: 0, creado: new Date(Date.now() - 120000).toISOString(), tipo: 'dani', usos: 0 });
  });
  registrar_('codigo', 'Código de Dani para ' + normEmail_(p.email));
  return codigo;
}
/** Crea la sesión (90 días) para un email ya comprobado. */
function abrirSesion_(email) {
  const cfg = leerConfig_();
  const esAdmin = email === canonEmail_(cfg.ADMIN_EMAIL);
  const paciente = esAdmin ? null : buscar_('Pacientes', p => canonEmail_(p.email) === email && !accesoCerrado_(p))[0];
  if (!esAdmin && !paciente) throw publico_('Este email no tiene acceso.', 'permiso');
  const token = Utilities.getUuid() + Utilities.getUuid();
  anadir_('Accesos', { hash: hash_(token), email, rol: esAdmin ? 'admin' : 'paciente', pacienteId: paciente ? paciente.id : '', expira: new Date(Date.now() + DURACION_SESION_DIAS * 86400000).toISOString(), creado: new Date().toISOString() });
  if (paciente && paciente.estado === 'pendiente') actualizar_('Pacientes', p => p.id === paciente.id, { estado: 'activo' });
  registrar_('acceso', email);
  return { token, rol: esAdmin ? 'admin' : 'paciente', nombre: paciente ? paciente.nombre : 'Dani' };
}
/** Enlace de un solo correo para el botón «Abrir RCD» (7 días, 3 entradas). */
function enlaceCorreo_(p) {
  const token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  anadir_('Codigos', { email: canonEmail_(p.email), hash: hash_(token), expira: new Date(Date.now() + 7 * 86400000).toISOString(), intentos: 0, creado: new Date().toISOString(), tipo: 'correo', usos: 0 });
  return token;
}
const MENSAJE_CERRADO = {
  cerrado: 'Tu acceso está cerrado. Si crees que es un error, escribe a Dani.',
  plan: 'Tu plan ha terminado. Escribe a Dani para renovarlo.',
};
/** Último día del plan: fecha de inicio + semanas contratadas (incluido ese día). */
function finPlan_(p) {
  const ini = new Date(p.fechaInicio);
  if (isNaN(ini)) return null;
  return new Date(ini.getTime() + (Number(p.semanas) || 12) * 7 * 86400000 + 86400000);
}
/** '' si puede entrar; 'cerrado' (alta o archivado) o 'plan' (plan terminado). */
function accesoCerrado_(p) {
  if (p.estado === 'alta' || p.estado === 'baja' || p.estado === 'archivado') return 'cerrado';
  const fin = finPlan_(p);
  return fin && Date.now() > fin.getTime() ? 'plan' : '';
}
function nuevaInvitacion_(pacienteId) {
  const token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  conBloqueo_(() => {
    borrar_('Invitaciones', i => i.pacienteId === pacienteId);
    anadir_('Invitaciones', { pacienteId, hash: hash_(token), creada: new Date().toISOString() });
  });
  return token;
}
function invitacion_(token) {
  const inv = buscar_('Invitaciones', i => i.hash === hash_(String(token || '')))[0];
  const p = inv && buscar_('Pacientes', x => x.id === inv.pacienteId)[0];
  if (!p) throw publico_('Este enlace no es válido o Dani ha generado uno nuevo. Pídele el enlace actualizado.', 'enlace');
  const cerrado = accesoCerrado_(p);
  if (cerrado) throw publico_(MENSAJE_CERRADO[cerrado], 'permiso');
  return p;
}
function cerrarAccesos_(pacienteId) {
  borrar_('Accesos', a => a.pacienteId === pacienteId);
  borrar_('Invitaciones', i => i.pacienteId === pacienteId);
}
function ocultarEmail_(e) {
  const [l, d] = String(e || '').split('@');
  return l ? l.slice(0, 2) + '•••@' + d : '';
}

/** Forma para comparar emails: en Gmail los puntos y lo que va tras «+» no cuentan (llegan al mismo buzón). */
function canonEmail_(e) {
  const s = normEmail_(e); if (!s) return '';
  let [local, dominio] = s.split('@');
  if (dominio === 'gmail.com' || dominio === 'googlemail.com') { local = local.split('+')[0].replace(/\./g, ''); dominio = 'gmail.com'; }
  return local + '@' + dominio;
}
function normEmail_(e) { const s = String(e || '').trim().toLowerCase(); return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : ''; }
function num_(v) { if (v === '' || v === null || v === undefined) return ''; const n = Number(String(v).replace(',', '.')); return isFinite(n) ? n : ''; }
function dolor_(v, opcional) { if ((v === '' || v == null) && opcional) return ''; const n = Math.round(Number(v)); if (!(n >= 0 && n <= 10)) throw publico_('El dolor va de 0 a 10.'); return n; }
function texto_(v, max) { return String(v == null ? '' : v).trim().slice(0, max); }
function esSi_(v) { return v === true || v === 'si' || v === 'TRUE'; }
function parse_(s, def) { try { return JSON.parse(s); } catch (e) { return def; } }
function media_(a) { return a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0; }
function redondear_(n, d) { const f = Math.pow(10, d); return Math.round(n * f) / f; }
function fecha_(d) { return d ? Utilities.formatDate(new Date(d), ZONA, 'yyyy-MM-dd') : ''; }
function fechaLarga_(d) { return Utilities.formatDate(new Date(d), ZONA, "d/MM 'a las' HH:mm"); }
function lunesDe_(d) { const x = new Date(d); const dia = (x.getDay() + 6) % 7; x.setDate(x.getDate() - dia); return fecha_(x); }
function nombrePila_(n) { return String(n || '').split(' ')[0]; }
function escapar_(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

/* ---------- Plantillas desde Drive: lectura de los documentos TRATAMIENTOS y VALORACIONES ----------
   Se leen como texto (sin formato), así que todo va por palabras clave y no por negritas o tamaños de letra:
   - TRATAMIENTOS: cada tratamiento empieza por «TRATAMIENTO …» o «PROTOCOLO …»; dentro, «SEM 1», «DÍA 1: título»
     y un ejercicio por línea. Una semana sin días es de progresión (su texto). Opcional: «FASES:» (una por línea,
     «Control del dolor (sem 1-2): objetivo»), «CUESTIONARIO: VISA-P» y «TEST DE ALTA:» (una prueba por línea, «prueba: criterio»).
   - VALORACIONES: cada sesión empieza por «SESIÓN DE VALORACIÓN: …», «VALORACIÓN …» o «SESIÓN DE ALTA: …»;
     dentro, apartados como «CUESTIONARIOS:», «PRUEBAS FUNCIONALES:» o «TEST ESPECÍFICOS:», «VÍDEOS TÉCNICA:»,
     «CRITERIOS DE ALTA:» y el resto se guarda como guion de la sesión. */
function idDocumento_(url) { const m = String(url || '').match(/\/d\/([\w-]{20,})/) || String(url || '').match(/^([\w-]{20,})$/); return m ? m[1] : ''; }
function esc_(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
/** Líneas limpias: sin viñetas, numeración, asteriscos ni barras de escape. */
function lineasDoc_(txt) {
  return String(txt || '').replace(/^\uFEFF/, '').split(/\r?\n/).map(l => l.replace(/[\\*_]/g, '').replace(/^[\s\-–—•·◦●○■▪➢>]+/, '').replace(/^\d{1,2}[.)]\s+/, '').replace(/\s+/g, ' ').trim()).filter(Boolean);
}
const mayus1_ = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
/** «TRATAMIENTO BASE DE TENDINOPATIA ROTULIANA:» → «Tendinopatia rotuliana»; «SESIÓN DE VALORACIÓN: Tendinopatía aquílea» → «Tendinopatía aquílea». */
function nombreDeCabecera_(l) {
  const i = l.indexOf(':'), tras = i >= 0 ? l.slice(i + 1).trim() : '';
  let nombre = tras || (i >= 0 ? l.slice(0, i) : l);
  if (!tras) {
    const palabras = nombre.trim().split(/\s+/), fuera = /^(sesion|de|del|la|el|base|para|valoracion|inicial|final|alta|tratamiento|protocolo|plantilla)$/;
    while (palabras.length > 1 && fuera.test(nombreComparable_(palabras[0]))) palabras.shift();
    nombre = palabras.join(' ');
  }
  nombre = nombre.replace(/[:.\s]+$/, '').trim();
  return mayus1_(nombre === nombre.toUpperCase() ? nombre.toLowerCase() : nombre).slice(0, 80);
}
const slugPlantilla_ = s => nombreComparable_(s).replace(/ /g, '-').slice(0, 30);
/** Código de plantilla para un nombre: el de una plantilla que ya existe si se parece (rotul…, aquil…), si no uno nuevo. */
function idPlantilla_(nombre, conocidos) {
  const n = nombreComparable_(nombre);
  // Mismo nombre, o el nombre corto / código aparece en el nombre («Aquiles» → «tendinopatía aquílea» por «aquil»)
  const t = conocidos.plantillas.find(x => nombreComparable_(x.nombre) === n) || conocidos.plantillas.find(x => [x.corto, x.id].some(k => { const c = nombreComparable_(k); return c && (n === c || (c.length >= 5 && (' ' + n).indexOf(' ' + c.slice(0, 5)) >= 0)); }));
  return t ? t.id : slugPlantilla_(n.replace(/^(tendinopatia|lesion|sindrome) (de (la |el )?)?/, '') || n);
}
const RE_SEMANA = /^sem(?:ana)?\.?\s*(\d{1,2})\b\s*[:.\-–]?\s*(.*)$/i;
const RE_DIA = /^d[ií]a\s*(\d)\b\s*[:.\-–]?\s*(.*)$/i;
const RE_ALTA = /^(test|tests|pruebas?|criterios?)( de)? alta\b/;
function leerTratamientos_(txt, conocidos, avisos) {
  const out = [];
  let t = null, w = null, dia = null, zona = '';
  const cerrarSemana = () => {
    if (!w) return;
    w._dias.forEach(d => { if (!d.ej.length && d.titulo) w._cambios.push(`Día ${d.n}: ${d.titulo}`); });
    const dias = w._dias.filter(d => d.ej.length);
    if (dias.length) {
      w.dias = dias.map(d => d.ej);
      if (dias.some(d => d.titulo)) w.titulos = dias.map(d => d.titulo || '');
      if (w._sueltas.length) w.cambios = w._sueltas.join(' ');
    } else if (w._sueltas.length || w._cambios.length) {
      w.progresar = w._sueltas.join(' ') || 'Progresar respecto a la semana anterior.';
      if (w._cambios.length) w.cambios = w._cambios.join(' ');
    } else avisos.push(`«${t.nombre}»: la semana ${w.n} está vacía. Al usar la plantilla se copia la última semana con ejercicios.`);
    if (w.dias || w.progresar) { ['_dias', '_sueltas', '_cambios'].forEach(k => delete w[k]); t.plan.push(w); }
    w = null; dia = null;
  };
  const cerrar = () => {
    if (!t) return;
    cerrarSemana();
    t.plan.sort((a, b) => a.n - b.n);
    if (!t.plan.length) { avisos.push(`«${t.nombre}»: no he encontrado semanas («SEM 1», «DÍA 1»…). No lo uso.`); t = null; return; }
    t.semanas = Math.max(t.semanas || 0, t.plan[t.plan.length - 1].n);
    if (!t.plan[0].dias) avisos.push(`«${t.nombre}»: la semana ${t.plan[0].n} tiene que llevar los ejercicios de cada día.`);
    if (t.fases && t.fases.length) t.plan.forEach(x => { const f = t.fases.find(f => x.n >= f.de && x.n <= f.a); x.fase = f ? f.nombre : ''; });
    else { delete t.fases; t.plan.forEach(x => { x.fase = ''; }); if (!conocidos.plantillas.some(x => x.id === t.id)) avisos.push(`«${t.nombre}»: no tiene fases. Añade «FASES:» con una por línea, p. ej. «Control del dolor (sem 1-2): bajar el dolor».`); }
    if (!t.alta.length) delete t.alta;
    // Ejercicios sin vídeo en la Biblioteca (o con el nombre escrito de otra forma)
    if (conocidos.ejercicios.length) {
      const sin = {}; t.plan.forEach(x => (x.dias || []).forEach(d => d.forEach(e => { if (conocidos.ejercicios.indexOf(nombreComparable_(e)) < 0) sin[e] = 1; })));
      const l = Object.keys(sin);
      if (l.length) avisos.push(`«${t.nombre}»: ${l.length} ejercicio${l.length > 1 ? 's' : ''} sin vídeo en la Biblioteca (o escrito${l.length > 1 ? 's' : ''} de otra forma): ${l.slice(0, 10).join(', ')}${l.length > 10 ? '…' : ''}.`);
    }
    out.push(t); t = null;
  };
  lineasDoc_(txt).forEach(l => {
    const n = nombreComparable_(l);
    if (/^(tratamiento|protocolo|plantilla)\b/.test(n)) {
      cerrar();
      const nombre = nombreDeCabecera_(l) || 'Tratamiento';
      t = { id: idPlantilla_(nombre, conocidos), nombre, origen: 'dani', drive: true, plan: [], alta: [], fases: [] };
      zona = ''; return;
    }
    if (!t) return;
    let m = l.match(RE_SEMANA);
    if (m) { cerrarSemana(); w = { n: +m[1], _dias: [], _sueltas: [], _cambios: [] }; zona = 'semana'; if (m[2]) w._sueltas.push(mayus1_(m[2])); return; }
    if (/^fases?\b/.test(n) && /:$|^fases?$/.test(l.toLowerCase().trim())) { cerrarSemana(); zona = 'fases'; return; }
    m = n.match(/^cuestionarios? (.+)$/);
    if (m && !w) { const c = l.replace(/^[^:]*:\s*/, '').trim().toUpperCase().replace(/^VISA ?([APH])$/, 'VISA-$1'); t.cuestionario = c; if (conocidos.cuestionarios.indexOf(c) < 0) avisos.push(`«${t.nombre}»: el cuestionario «${c}» no está en la app. Pásale a Claude las preguntas y cómo se puntúa.`); return; }
    if (RE_ALTA.test(n)) { cerrarSemana(); zona = 'alta'; const resto = l.replace(/^[^:]*:\s*/, ''); if (resto && resto !== l) t.alta.push(pruebaAlta_(resto)); return; }
    if (zona === 'fases') {
      const f = l.match(/^(.+?)\s*[(\-–:,]\s*sem(?:anas?)?\.?\s*(\d{1,2})\s*(?:-|–|a|al|y)\s*(\d{1,2})\s*\)?\s*[:.\-–]?\s*(.*)$/i);
      if (f) t.fases.push({ nombre: mayus1_(f[1].trim()).slice(0, 40), de: +f[2], a: +f[3], objetivo: f[4].trim().slice(0, 200) });
      else avisos.push(`«${t.nombre}»: no entiendo la fase «${l}». Escríbela así: «Control del dolor (sem 1-2): objetivo».`);
      return;
    }
    if (zona === 'alta') { t.alta.push(pruebaAlta_(l)); return; }
    if (!w) return;   // texto antes de la primera semana: nota del tratamiento
    m = l.match(RE_DIA);
    if (m) {
      // «DÍA 1: Fuerza pura» es el título del día; si el día se queda sin ejercicios («DÍA 2: Añadir…»), pasa a cambios de la semana
      dia = { n: +m[1], titulo: mayus1_(m[2].replace(RE_DIA, '').trim()).slice(0, 80), ej: [] };
      w._dias.push(dia); return;
    }
    if (/\bcardio\b|\btrote\b/.test(n)) { w.cardio = [w.cardio, mayus1_(l.replace(/^\+\s*/, ''))].filter(Boolean).join(' · ').slice(0, 200); return; }
    if (dia) {
      if (/^(progresar|progresion|mantener|igual que|repetir)\b/.test(n)) { w._sueltas.push(mayus1_(l)); return; }
      const e = mayus1_(l.replace(/\s*:\s*(.+)$/, ' ($1)').replace(/\.$/, '')).slice(0, 120);
      dia.ej.push(e); return;
    }
    w._sueltas.push(mayus1_(l));
  });
  cerrar();
  return out;
}
function pruebaAlta_(l) {
  const m = l.match(/^(.+?)\s*[:–\-]\s+(.+)$/) || l.match(/^(.+?)\s*\((.+)\)$/);
  return m ? { prueba: mayus1_(m[1].trim()).slice(0, 200), criterio: m[2].trim().slice(0, 200) } : { prueba: mayus1_(l).slice(0, 200), criterio: '' };
}
/** Prueba en vídeo de la app que corresponde a un texto de Dani («Lunge Test: movilidad…», «CMJ: salto unilateral»…). */
function pruebaConocida_(txt, conocidos) {
  const n = nombreComparable_(txt), nombre = nombreComparable_(String(txt).split(':')[0]);
  const una = /unilateral|una pierna|unipodal|monopodal|pata coja/.test(n);
  const reglas = [[/triple hop/, 'triplehop'], [/drop jump/, 'dj'], [/squat jump|^sj\b/, 'sj'], [/\bcmj\b|contramovimiento/, una ? 'slcmj' : 'cmj'],
    [/single (leg )?hop|\bhop test\b|salto horizontal a una pierna/, 'hop'], [/salto horizontal|broad jump/, 'broad'], [/lunge|rodilla a la pared|dorsiflexion en carga/, 'lunge'],
    [/sentadilla (unipodal|monopodal|a una pierna)|single leg squat/, 'slsquat'], [/^sentadilla( normal| profunda)?\b/, 'sentadilla']];
  for (const [re, id] of reglas) if (re.test(nombre) || re.test(n)) { const p = conocidos.pruebas.find(x => x.id === id); if (p) return p; }
  return conocidos.pruebas.find(p => [p.nombre, p.corto, p.id].some(k => nombreComparable_(k) === nombre)) || null;
}
const CUESTIONARIOS_APP_ = { EVA: 'el diario de dolor', 'RIGIDEZ MATUTINA': 'la encuesta semanal', DOLOR: 'el diario de dolor', 'CUESTIONARIO PRE SESION': 'el formulario pre-sesión', 'CUESTIONARIO PRESESION': 'el formulario pre-sesión' };
function leerValoraciones_(txt, conocidos, avisos, plantillas) {
  const out = {};
  const todas = conocidos.plantillas.concat(plantillas.map(t => ({ id: t.id, nombre: t.nombre, corto: t.nombre })));
  let v = null, tipo = '', sec = null;
  const nueva = (nombre, t) => {
    const id = idPlantilla_(nombre, { plantillas: todas });
    out[id] = out[id] || { nombre, pruebas: [], cuestionarios: [], tecnica: [], guion: [], alta: [] };
    v = out[id]; tipo = t; sec = { titulo: t === 'alta' ? 'Sesión de alta' : '', clase: t === 'alta' ? 'alta' : 'guion', items: [] };
    v.guion.push(sec);
  };
  lineasDoc_(txt).forEach(l => {
    const n = nombreComparable_(l);
    const m = n.match(/^(sesion de )?(valoracion|alta)\b/);
    if (m && !/^(valoracion|alta) (de |del )?(la |el )?(calidad|fuerza|movimiento|dolor)\b/.test(n)) {
      const nombre = nombreDeCabecera_(l);
      if (!nombre) return;
      nueva(nombre, m[2] === 'alta' ? 'alta' : 'valoracion'); return;
    }
    if (!v) return;
    // Apartado nuevo: una línea en mayúsculas o que termina en «:» sin nada detrás
    const cab = l.split(':')[0].trim(), mayus = cab === cab.toUpperCase() && /[A-ZÁÉÍÓÚÑ]{3}/.test(cab);
    const esApartado = /:$/.test(l) || (tipo !== 'alta' || !/:\s*\S/.test(l)) && (mayus && (/\s/.test(cab) || /cuestionario|prueba|test|tecnica|video|criterio|objetivo|explicacion/.test(nombreComparable_(cab))));
    if (esApartado) {
      const titulo = mayus1_(cab.toLowerCase());
      const clase = /cuestionario/.test(n) ? 'cuestionarios' : /video.*tecnica|tecnica/.test(n) ? 'tecnica' : /criterio|alta/.test(n) || tipo === 'alta' ? 'alta' : /prueba|test|funcional|especific/.test(n) ? 'pruebas' : 'guion';
      sec = { titulo, clase, items: [] }; v.guion.push(sec);
      const resto = l.slice(l.indexOf(':') + 1).trim();
      if (l.indexOf(':') >= 0 && resto) sec.items.push(resto);   // «VÍDEOS TÉCNICA: Pedir pesos»: lo de detrás es una nota del apartado
      return;
    }
    sec.items.push(l);
    if (sec.clase === 'cuestionarios') {
      const c = l.split(':')[0].trim().toUpperCase().replace(/^VISA ?- ?([APH])$/, 'VISA-$1');
      const cn = nombreComparable_(c).toUpperCase();
      v.cuestionarios.push(c);
      if (conocidos.cuestionarios.indexOf(c) < 0 && !CUESTIONARIOS_APP_[cn]) avisos.push(`Valoración de «${v.nombre}»: el cuestionario «${c}» no está en la app. Pásale a Claude las preguntas y cómo se puntúa.`);
    } else if (sec.clase === 'pruebas') {
      const p = pruebaConocida_(l, conocidos);
      if (p) { if (!v.pruebas.some(x => x.id === p.id)) v.pruebas.push({ id: p.id }); return; }
      const nombre = mayus1_(l.split(':')[0].trim()).slice(0, 80), pasos = l.indexOf(':') > 0 ? [mayus1_(l.slice(l.indexOf(':') + 1).trim())] : [];
      v.pruebas.push({ id: 'x-' + slugPlantilla_(nombre), nombre, unilateral: /unilateral|una pierna|unipodal|monopodal|pata coja|simetria/.test(n), pasos });
      avisos.push(`Valoración de «${v.nombre}»: la prueba «${nombre}» no la mide la app. Se pedirá en vídeo con tu explicación; dile a Claude si hay que medir algo (altura, distancia, ángulo, repeticiones).`);
    } else if (sec.clase === 'tecnica') v.tecnica.push(mayus1_(l.split(':')[0].trim()));
    else if (sec.clase === 'alta') v.alta.push(pruebaAlta_(l));
  });
  Object.keys(out).forEach(id => {
    const v = out[id];
    v.guion = v.guion.filter(s => s.items.length || s.titulo);
    if (!plantillas.some(t => t.id === id) && !conocidos.plantillas.some(t => t.id === id)) avisos.push(`La valoración «${v.nombre}» no corresponde a ningún tratamiento de TRATAMIENTOS.`);
    if (v.guion.some(s => s.clase === 'alta') && !v.alta.length) avisos.push(`La sesión de alta de «${v.nombre}» no tiene criterios: sigo con las pruebas de alta de la app.`);
  });
  return out;
}
/** Plantillas y valoraciones guardadas desde Drive. */
function plantillasDrive_() {
  const filas = buscar_('PlantillasDrive', () => true);
  const est = filas.find(f => f.tipo === 'estado');
  const e = est ? parse_(est.datos, {}) : {};
  const valoraciones = {};
  filas.filter(f => f.tipo === 'valoracion').forEach(f => { valoraciones[f.id] = parse_(f.datos, []); });
  return { plantillas: filas.filter(f => f.tipo === 'plantilla').map(f => parse_(f.datos, null)).filter(Boolean), valoraciones,
    avisos: e.avisos || [], actualizado: est ? String(est.actualizado) : '', carpeta: e.carpeta || '', leidos: e.leidos || [] };
}
