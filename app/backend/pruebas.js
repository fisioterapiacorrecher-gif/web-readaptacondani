/* Pruebas del motor (Code.gs) fuera de Google: simula hojas, email y servicios de Apps Script.
   Ejecutar: node app/backend/pruebas.js */
const assert = require('assert');
const { crearMotor } = require('./simulador');
const { ctx, libro, correos, triggers, nueva, api, peticiones, setRespuestaPush, carpetas, carpeta, drive, trozoSubida } = crearMotor();
const ultimoCodigo = () => (correos[correos.length - 1].subject.match(/(\d{6})$/) || [])[1];
const ok = (r, msg) => { assert.ok(r.ok, (msg || '') + ' → ' + JSON.stringify(r)); return r; };
let pasos = 0; const paso = (t) => console.log(`  ✓ ${++pasos}. ${t}`);

/* ---------- Pruebas ---------- */
console.log('Pruebas del motor RCD');
nueva(); ctx.instalar();
assert.ok(libro.getSheetByName('Pacientes') && !libro.getSheetByName('Hoja 1') && triggers.includes('recordatorios'));
paso('instalar crea las pestañas, la configuración y el recordatorio horario');

let r = api({ action: 'pedirCodigo', email: 'desconocido@x.com' });
assert.ok(r.ok && correos.length === 0);
paso('un email desconocido no recibe código ni se le dice que no existe');

ok(api({ action: 'pedirCodigo', email: 'INFO@rcdclinic.com' }));
assert.strictEqual(correos.length, 1);
r = api({ action: 'verificarCodigo', email: 'info@rcdclinic.com', codigo: '000000' });
assert.ok(!r.ok && r.codigo === 'codigo');
r = ok(api({ action: 'verificarCodigo', email: 'info@rcdclinic.com', codigo: ultimoCodigo() }));
const admin = r.token; assert.strictEqual(r.rol, 'admin');
paso('Dani entra con código (un código erróneo se rechaza)');

r = api({ action: 'pacientes', token: 'falso' });
assert.ok(!r.ok && r.codigo === 'sesion');
paso('sin sesión válida no se puede leer nada');

r = ok(api({ action: 'crearPaciente', token: admin, nombre: 'Ricardo Prueba', email: 'ricardo@ejemplo.com', plantilla: 'aquiles', plan: 'Readaptación Completa', semanas: 12, cuestionario: 'VISA-A',
  fechaInicio: new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10), alta: [{ prueba: 'VISA-A', criterio: '≥ 90' }, { prueba: 'Pogos', criterio: 'dolor ≤ 2' }] }));
const pid = r.paciente.id;
assert.ok(!api({ action: 'crearPaciente', token: admin, nombre: 'Otro', email: 'ricardo@ejemplo.com' }).ok);
paso('Dani crea un paciente con sus pruebas de alta (sin duplicar emails)');

ok(api({ action: 'publicarSemana', token: admin, pacienteId: pid, semana: 1, mensaje: '¡Empezamos!', avisar: true, ejercicios: [
  { dia: 1, ejercicio: 'Isométrico de gemelo', series: 5, valor: '45', unidad: 's', kg: 0 },
  { dia: 1, ejercicio: 'Puntillas aguantando 2″', series: 4, valor: '10', unidad: 'reps', kg: 10, tempo: '3-0-3' },
  { dia: 2, tipo: 'cardio', ejercicio: 'Correr-caminar 4 × (5′ + 1′)', cardio: { modo: 'series', series: [{ r1: '5:30', r2: '7:00' }, { r1: '5:20', r2: '7:00' }], objetivo: '2 × 1 km', extra: 'x' } },
] }));
paso('Dani publica la semana 1');

ok(api({ action: 'pedirCodigo', email: 'ricardo@ejemplo.com' }));
r = api({ action: 'pedirCodigo', email: 'ricardo@ejemplo.com' });
assert.ok(!r.ok);
r = ok(api({ action: 'verificarCodigo', email: 'ricardo@ejemplo.com', codigo: ultimoCodigo() }));
const pac = r.token; assert.strictEqual(r.rol, 'paciente');
paso('el paciente entra con su código (y no puede pedir dos en menos de un minuto)');

r = api({ action: 'pacientes', token: pac });
assert.ok(!r.ok && r.codigo === 'permiso');
paso('un paciente no puede usar acciones del panel');

r = ok(api({ action: 'yo', token: pac }));
assert.strictEqual(r.prescripcion.length, 3); assert.strictEqual(r.mensaje, '¡Empezamos!'); assert.strictEqual(r.paciente.estado, 'activo');
const pr2 = r.prescripcion.find(x => x.ejercicio.startsWith('Puntillas')).id;
const prC = r.prescripcion.find(x => x.tipo === 'cardio').id;
assert.deepStrictEqual(r.prescripcion.find(x => x.tipo === 'cardio').cardio, { modo: 'series', series: [{ r1: '5:30', r2: '7:00' }, { r1: '5:20', r2: '7:00' }], objetivo: '2 × 1 km' });   // plan de cardio por series, sin campos de más
assert.strictEqual(r.prescripcion.find(x => x.tipo !== 'cardio').cardio, null);
paso('el paciente ve su semana, el mensaje de Dani y pasa a «activo»');

ok(api({ action: 'guardarEjercicio', token: pac, prescripcionId: pr2, dolor: 3, series: [{ valor: 10, kg: 10, hecha: true }, { valor: 10, kg: 10, hecha: true }, { valor: 8, kg: 10, hecha: true }] }));
ok(api({ action: 'guardarEjercicio', token: pac, prescripcionId: pr2, dolor: 3, series: [{ valor: 10, kg: 10, hecha: true }, { valor: 10, kg: 10, hecha: true }, { valor: 10, kg: 10, hecha: true }, { valor: 10, kg: 10, hecha: true }] }));
ok(api({ action: 'guardarEjercicio', token: pac, prescripcionId: prC, dolor: 2, distancia: 3.5, tiempo: 24, velMax: 10.4 }));
const pr3 = r.prescripcion.find(x => x.id !== pr2 && x.id !== prC);   // sin hacer: la sesión se guarda igual
ok(api({ action: 'guardarSesion', token: pac, dia: 1, dolorAntes: 3, dolorDespues: 6, dificultad: 7, minutos: 40, comentario: 'Tirantez al final', sinHacer: [pr3.id, 'id-de-otro-paciente'] }));
assert.ok(!api({ action: 'guardarSesion', token: pac, dia: 1, dolorDespues: 2, dificultad: 12 }).ok);   // dificultad fuera de 0–10
ok(api({ action: 'guardarDolor', token: pac, dolor: 4, nota: 'escaleras' }));
ok(api({ action: 'guardarDolor', token: pac, dolor: 3 }));
assert.ok(!api({ action: 'guardarDolor', token: pac, dolor: 14 }).ok);
r = ok(api({ action: 'yo', token: pac }));
assert.strictEqual(r.series.filter(s => s.prescripcionId === pr2).length, 4);
assert.strictEqual(r.dolor.length, 1); assert.strictEqual(r.dolor[0].dolor, 3);
assert.strictEqual(r.sesiones[0].dificultad, 7); assert.deepStrictEqual(r.sesiones[0].sinHacer, [pr3.ejercicio]);
assert.deepStrictEqual(ok(api({ action: 'ficha', token: admin, pacienteId: r.paciente.id })).sesiones[0].sinHacer, [pr3.ejercicio]);
assert.deepStrictEqual(ok(api({ action: 'progreso', token: pac })).dificultad.map(x => x.dificultad), [7]);
paso('guardar series, cardio, sesión (también sin terminar: lo que falta queda «sin hacer») y dolor (repetir el mismo día sustituye, no duplica; dolor fuera de 0–10 se rechaza)');

ok(api({ action: 'guardarConfig', token: admin, cambios: { ENCUESTA_ABIERTA: 'siempre' } }));   // las pruebas corren cualquier día
ok(api({ action: 'guardarEncuesta', token: pac, respuestas: { pautas: 9, pasos: 8900 } }));
ok(api({ action: 'guardarCuestionario', token: pac, tipo: 'VISA-A', puntuacion: 78, respuestas: [] }));
assert.ok(!api({ action: 'guardarCuestionario', token: pac, tipo: 'OTRO', puntuacion: 1 }).ok);
paso('encuesta semanal y cuestionario VISA-A');

r = ok(api({ action: 'bandeja', token: admin }));
const tipos = r.tareas.map(t => t.tipo);
assert.ok(tipos.includes('revision') && tipos.includes('dolor') && tipos.includes('mensual'), JSON.stringify(r.tareas));
paso('la bandeja de Dani avisa de la encuesta por revisar, el dolor > 4 y el cuestionario');
ok(api({ action: 'cuestionarioVisto', token: admin, pacienteId: pid }));
assert.ok(!ok(api({ action: 'bandeja', token: admin })).tareas.some(t => t.tipo === 'mensual'));
assert.strictEqual(api({ action: 'cuestionarioVisto', token: pac, pacienteId: pid }).ok, false);
paso('al abrir el cuestionario, sale de «Por revisar» (solo Dani puede marcarlo)');

r = ok(api({ action: 'ficha', token: admin, pacienteId: pid }));
const f = r.progreso.fuerza.find(x => x.ejercicio.startsWith('Puntillas'));
assert.strictEqual(f.semanas[0].tonelaje, 400);
assert.strictEqual(r.progreso.cardio[0].distancia, 3.5);
assert.strictEqual(r.progreso.adherencia[0].valor, 50);
paso('progreso: tonelaje 4×10×10 = 400 kg, distancia de cardio y adherencia 1 de 2 días = 50 %');

ok(api({ action: 'publicarSemana', token: admin, pacienteId: pid, semana: 2, mensaje: 'Subimos carga', ejercicios: [{ dia: 1, ejercicio: 'Puntillas aguantando 2″', series: 4, valor: '10', kg: 12.5 }],
  decisiones: [{ prescripcionId: pr2, ejercicio: 'Puntillas', accion: 'kg', propuesta: { kg: 12.5 }, final: { kg: 15 }, dolorMedio: 3.5 }] }));
r = ok(api({ action: 'yo', token: pac }));
assert.strictEqual(r.semana, 2); assert.strictEqual(r.prescripcion.length, 1); assert.strictEqual(r.mensaje, 'Subimos carga');
assert.ok(libro.getSheetByName('Decisiones').rows.length === 2);
paso('publicar la semana 2 avanza al paciente y guarda la decisión (propuesta y ajuste a mano)');

r = ok(api({ action: 'ficha', token: admin, pacienteId: pid }));
assert.ok(!api({ action: 'darAlta', token: admin, pacienteId: pid }).ok);
r.alta.forEach(a => ok(api({ action: 'guardarAlta', token: admin, id: a.id, resultado: 'ok', superada: true })));
ok(api({ action: 'darAlta', token: admin, pacienteId: pid }));
paso('no se puede dar el alta hasta superar todas las pruebas');
r = api({ action: 'yo', token: pac });
assert.ok(!r.ok && r.codigo === 'sesion');
let n9 = correos.length; ok(api({ action: 'pedirCodigo', email: 'ricardo@ejemplo.com' })); assert.strictEqual(correos.length, n9);
paso('al dar el alta se cierra su acceso en todos sus móviles y ya no recibe códigos');

ok(api({ action: 'guardarConfig', token: admin, cambios: { RESERVA_CALENDARIO: 'https://calendar.app.google/xyz', ADMIN_EMAIL: 'hacker@x.com' } }));
r = ok(api({ action: 'config', token: admin }));
assert.strictEqual(r.config.RESERVA_CALENDARIO, 'https://calendar.app.google/xyz'); assert.strictEqual(r.config.ADMIN_EMAIL, 'info@rcdclinic.com');
paso('ajustes: se guarda el enlace del calendario y no se puede cambiar el email de Dani desde la app');


/* ---------- Notificaciones en el móvil ---------- */
{
  // Paciente nuevo con su semana; Dani activa las notificaciones en Ajustes
  let r2 = ok(api({ action: 'crearPaciente', token: admin, nombre: 'Marta Avisos', email: 'marta@ejemplo.com', plantilla: 'rotuliana', semanas: 12 }));
  const mid = r2.paciente.id;
  ok(api({ action: 'pedirCodigo', email: 'marta@ejemplo.com' }));
  const tM = ok(api({ action: 'verificarCodigo', email: 'marta@ejemplo.com', codigo: ultimoCodigo() })).token;
  r2 = ok(api({ action: 'yo', token: tM }));
  assert.strictEqual(r2.avisos.clave, ''); assert.ok(!('PUSH_SECRETO' in r2.avisos));
  ok(api({ action: 'guardarConfig', token: admin, cambios: { PUSH_CLAVE_PUBLICA: 'BClavePublica', PUSH_SECRETO: 'secreto-largo' } }));
  r2 = ok(api({ action: 'yo', token: tM }));
  assert.strictEqual(r2.avisos.clave, 'BClavePublica');
  assert.ok(!JSON.stringify(r2).includes('secreto-largo'));
  paso('la app del paciente recibe la clave pública de notificaciones, nunca el secreto');

  assert.ok(!api({ action: 'guardarAviso', token: tM, suscripcion: { endpoint: 'http://inseguro', keys: { p256dh: 'a', auth: 'b' } } }).ok);
  ok(api({ action: 'guardarAviso', token: tM, suscripcion: { endpoint: 'https://push.ejemplo/movil-1', keys: { p256dh: 'p1', auth: 'a1' } } }));
  r2 = ok(api({ action: 'guardarAviso', token: tM, suscripcion: { endpoint: 'https://push.ejemplo/movil-1', keys: { p256dh: 'p1', auth: 'a1' } } }));
  assert.strictEqual(r2.activados, 1);
  ok(api({ action: 'guardarAviso', token: tM, suscripcion: { endpoint: 'https://push.ejemplo/movil-2', keys: { p256dh: 'p2', auth: 'a2' } } }));
  paso('activar notificaciones en dos móviles (repetir el mismo móvil no lo duplica; solo direcciones https)');

  const correosAntes = correos.length;
  r2 = ok(api({ action: 'publicarSemana', token: admin, pacienteId: mid, semana: 1, avisar: true, ejercicios: [{ dia: 1, ejercicio: 'Sentadilla isométrica 1', series: 4, valor: '45', unidad: 's' }] }));
  assert.strictEqual(r2.aviso, 'notificacion');
  const pet = peticiones[peticiones.length - 1];
  assert.strictEqual(pet.cuerpo.secreto, 'secreto-largo'); assert.strictEqual(pet.cuerpo.subs.length, 2);
  assert.ok(/semana 1/.test(pet.cuerpo.titulo));
  assert.strictEqual(correos.length, correosAntes);
  paso('al publicar la semana llega una notificación a sus dos móviles y no se envía email');

  setRespuestaPush(b => ({ ok: true, resultados: b.subs.map((x, i) => i === 0 ? { endpoint: x.endpoint, ok: true } : { endpoint: x.endpoint, ok: false, status: 410 }) }));
  ok(api({ action: 'publicarSemana', token: admin, pacienteId: mid, semana: 2, avisar: true, ejercicios: [] }));
  assert.strictEqual(libro.getSheetByName('Avisos').rows.length - 1, 1);
  paso('un móvil que ya no existe (respuesta 410) se borra solo');

  setRespuestaPush(b => ({ ok: true, resultados: b.subs.map(x => ({ endpoint: x.endpoint, ok: false, status: 500 })) }));
  r2 = ok(api({ action: 'publicarSemana', token: admin, pacienteId: mid, semana: 3, avisar: true, ejercicios: [] }));
  assert.strictEqual(r2.aviso, 'email'); assert.strictEqual(correos.length, correosAntes + 1);
  ok(api({ action: 'guardarConfig', token: admin, cambios: { EMAIL_SI_NO_HAY_NOTIFICACIONES: 'no' } }));
  r2 = ok(api({ action: 'publicarSemana', token: admin, pacienteId: mid, semana: 4, avisar: true, ejercicios: [] }));
  assert.strictEqual(r2.aviso, null); assert.strictEqual(correos.length, correosAntes + 1);
  paso('si la notificación no llega, email de reserva (y se puede desactivar en Ajustes)');

  // Actualizar el código sin reinstalar: falta la pestaña Avisos y claves nuevas de Config
  libro.sheets.splice(libro.sheets.indexOf(libro.getSheetByName('Avisos')), 1);
  ok(api({ action: 'yo', token: tM }));
  assert.ok(libro.getSheetByName('Avisos'));
  paso('al actualizar el código, la pestaña nueva se crea sola (no hace falta reinstalar)');
}

/* ---------- Emails de Gmail escritos de otra forma (caso Sonia) ---------- */
{
  ok(api({ action: 'crearPaciente', token: admin, nombre: 'Sonia Gmail', email: 'sonia.valencia.sonia@gmail.com', plantilla: 'rotuliana' }));
  assert.ok(!api({ action: 'crearPaciente', token: admin, nombre: 'Duplicada', email: 'SoniaValencia.Sonia@gmail.com' }).ok);
  const n0 = correos.length;
  ok(api({ action: 'pedirCodigo', email: '  SoniaValencia.Sonia+app@Gmail.com ' }));
  assert.strictEqual(correos.length, n0 + 1); assert.strictEqual(correos[correos.length - 1].to, 'sonia.valencia.sonia@gmail.com');
  ok(api({ action: 'verificarCodigo', email: 'soniavalenciasonia@gmail.com', codigo: ultimoCodigo() }));
  const reg = libro.getSheetByName('Registro').rows.map(r => r.join(' ')).join('\n');
  assert.ok(reg.includes('Código enviado a sonia.valencia.sonia@gmail.com'));
  ok(api({ action: 'pedirCodigo', email: 'sonia.valencia@gmail.com' }));
  assert.ok(libro.getSheetByName('Registro').rows.map(r => r.join(' ')).join('\n').includes('Pedido con un email sin acceso: sonia.valencia@gmail.com'));
  paso('Gmail sin puntos, con mayúsculas o con «+» entra igual (el código va a su email real); los intentos quedan en el Registro');
}

/* ---------- Plan B: código manual por WhatsApp ---------- */
{
  const pM = ok(api({ action: 'crearPaciente', token: admin, nombre: 'Pablo Manual', email: 'pablo.manual@ejemplo.com', plantilla: 'aquiles' })).paciente.id;
  const n0 = correos.length;
  const r4 = ok(api({ action: 'codigoManual', token: admin, pacienteId: pM }));
  assert.strictEqual(correos.length, n0); assert.ok(/^\d{6}$/.test(r4.codigo));
  ok(api({ action: 'pedirCodigo', email: 'otro@ejemplo.com' }));
  const t4 = ok(api({ action: 'verificarCodigo', email: 'Pablo.Manual@ejemplo.com', codigo: r4.codigo }));
  assert.strictEqual(t4.rol, 'paciente');
  assert.ok(!api({ action: 'codigoManual', token: t4.token, pacienteId: pM }).ok);
  paso('plan B: Dani genera un código (sin email), el paciente entra con él; un paciente no puede generarlos');
}

/* ---------- Formulario pre-sesión e historia clínica ---------- */
{
  let r3 = ok(api({ action: 'crearPaciente', token: admin, nombre: 'Nora Pre', email: 'nora@ejemplo.com', plantilla: 'aquiles', semanas: 12 }));
  const nid = r3.paciente.id;
  ok(api({ action: 'pedirCodigo', email: 'nora@ejemplo.com' }));
  const tN = ok(api({ action: 'verificarCodigo', email: 'nora@ejemplo.com', codigo: ultimoCodigo() })).token;
  assert.strictEqual(ok(api({ action: 'yo', token: tN })).presesion.hecha, false);
  paso('un paciente nuevo aún no tiene el formulario pre-sesión');

  r3 = api({ action: 'guardarPresesion', token: tN, version: 'v2026-09', respuestas: { nombre: 'Nora' }, consentimientos: { privacidad: true, informado: true } });
  assert.ok(!r3.ok && /aceptar/.test(r3.error));
  ok(api({ action: 'guardarPresesion', token: tN, version: 'v2026-09', respuestas: { nombre: 'Nora Pre', telefono: '+34 600 11 22 33', motivo: 'Dolor en el Aquiles', 'mal clave': 'x' },
    consentimientos: { privacidad: true, informado: true, condiciones: true, rrss: true } }));
  assert.strictEqual(ok(api({ action: 'yo', token: tN })).presesion.hecha, true);
  paso('sin los tres consentimientos obligatorios no se guarda; con ellos sí');

  r3 = ok(api({ action: 'bandeja', token: admin }));
  assert.ok(r3.tareas.some(t => t.tipo === 'valoracion' && t.pacienteId === nid));
  r3 = ok(api({ action: 'ficha', token: admin, pacienteId: nid }));
  assert.strictEqual(r3.presesion.respuestas.motivo, 'Dolor en el Aquiles'); assert.ok(!('mal clave' in r3.presesion.respuestas));
  assert.strictEqual(r3.paciente.telefono, '+34600112233');
  assert.strictEqual(r3.consentimientos.find(c => c.documento === 'rrss').aceptado, true);
  assert.strictEqual(r3.consentimientos.find(c => c.documento === 'comerciales').aceptado, false);
  paso('Dani ve las respuestas, los consentimientos (con fecha y versión) y la tarea «Nueva valoración»');

  ok(api({ action: 'guardarHistoria', token: admin, pacienteId: nid, cambios: { 'obj.0': 'Lunge 9 cm dcha / 12 cm izda', 'rojas.0': 'no', 'dif.principal': 'Tendinopatía porción media' } }));
  r3 = ok(api({ action: 'guardarHistoria', token: admin, pacienteId: nid, cambios: { 'obj.0': 'Lunge 10 cm dcha', 'dif.principal': '', valorada: 'si' } }));
  assert.strictEqual(r3.historia['obj.0'], 'Lunge 10 cm dcha'); assert.ok(!('dif.principal' in r3.historia));
  assert.ok(!api({ action: 'guardarHistoria', token: tN, pacienteId: nid, cambios: { x: 'y' } }).ok);
  r3 = ok(api({ action: 'bandeja', token: admin }));
  assert.ok(!r3.tareas.some(t => t.tipo === 'valoracion' && t.pacienteId === nid));
  paso('historia clínica: Dani guarda y corrige sus notas (un paciente no puede); «valorada» quita la tarea');
}

/* ---------- Enlace personal y duración del acceso según el plan ---------- */
{
  const hoy = new Date().toISOString().slice(0, 10);
  let r5 = ok(api({ action: 'crearPaciente', token: admin, nombre: 'Elena Enlace', email: 'elena.enlace@gmail.com', plantilla: 'aquiles', semanas: 4, fechaInicio: hoy }));
  const eid = r5.paciente.id; let tok = r5.token;
  assert.ok(/^[0-9a-f]{64}$/.test(tok));
  r5 = ok(api({ action: 'invitacion', invitacion: tok }));
  assert.strictEqual(r5.nombre, 'Elena Enlace'); assert.strictEqual(r5.email, 'el•••@gmail.com');
  assert.ok(!api({ action: 'invitacion', invitacion: 'f'.repeat(64) }).ok);
  paso('al crear el paciente se genera su enlace personal; muestra su nombre y el email oculto');

  const n1 = correos.length;
  ok(api({ action: 'pedirCodigo', invitacion: tok }));
  assert.strictEqual(correos.length, n1 + 1); assert.strictEqual(correos[correos.length - 1].to, 'elena.enlace@gmail.com');
  const tE = ok(api({ action: 'verificarCodigo', invitacion: tok, codigo: ultimoCodigo() })).token;
  ok(api({ action: 'yo', token: tE }));
  paso('«Sí, soy yo»: el código va a su email sin que tenga que escribirlo, y entra');

  const viejo = tok; tok = ok(api({ action: 'enlaceAcceso', token: admin, pacienteId: eid })).token;
  assert.ok(!api({ action: 'invitacion', invitacion: viejo }).ok); ok(api({ action: 'invitacion', invitacion: tok }));
  assert.ok(!api({ action: 'enlaceAcceso', token: tE, pacienteId: eid }).ok);
  paso('Dani genera un enlace nuevo y el anterior deja de valer (un paciente no puede generarlos)');

  // Plan de 4 semanas que empezó hace 30 días: el acceso se cierra aunque no hayan pasado 90
  const hace30 = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  ok(api({ action: 'editarPaciente', token: admin, pacienteId: eid, cambios: {} }));
  libro.getSheetByName('Pacientes').rows.forEach(row => { if (row[0] === eid) row[7] = hace30; });
  r5 = api({ action: 'yo', token: tE });
  assert.ok(!r5.ok && /plan ha terminado/.test(r5.error));
  assert.ok(!api({ action: 'invitacion', invitacion: tok }).ok);
  paso('si el plan es más corto que 90 días, el acceso termina con el plan («Tu plan ha terminado»)');

  ok(api({ action: 'editarPaciente', token: admin, pacienteId: eid, cambios: { semanas: 8 } }));
  ok(api({ action: 'yo', token: tE }));
  paso('al ampliar el plan en su ficha, su acceso vuelve a funcionar sin pedir nada');

  ok(api({ action: 'editarPaciente', token: admin, pacienteId: eid, cambios: { estado: 'archivado' } }));
  assert.ok(!api({ action: 'yo', token: tE }).ok); assert.ok(!api({ action: 'invitacion', invitacion: tok }).ok);
  paso('archivar al paciente cierra su sesión y anula su enlace');
}

/* ---------- Finanzas: plan y pagos del paciente, gastos e ingresos de RCD ---------- */
{
  const fid = ok(api({ action: 'crearPaciente', token: admin, nombre: 'Fran Finanzas', email: 'fran@ejemplo.com', plantilla: 'rotuliana', semanas: 12 })).paciente.id;
  let r6 = ok(api({ action: 'guardarFinanzasPaciente', token: admin, pacienteId: fid, plan: { nombre: 'Readaptación Completa · 3 meses', precio: '470' },
    pagos: [{ concepto: 'Pago 1 de 3', importe: 160, vence: '2026-10-01', pagado: true, fechaPago: '2026-10-01', metodo: 'Bizum', factura: 'https://drive.google.com/file/d/factura1/view' },
            { concepto: 'Pago 2 de 3', importe: '155', vence: '2026-11-01' }, { concepto: 'Pago 3 de 3', importe: 155, vence: '2026-12-01' }] }));
  assert.strictEqual(r6.finanzas.total, 470); assert.strictEqual(r6.finanzas.pagado, 160); assert.strictEqual(r6.finanzas.pendiente, 310);
  const pagoId = r6.finanzas.pagos[1].id;
  ok(api({ action: 'pedirCodigo', email: 'fran@ejemplo.com' }));
  const tF = ok(api({ action: 'verificarCodigo', email: 'fran@ejemplo.com', codigo: ultimoCodigo() })).token;
  r6 = ok(api({ action: 'yo', token: tF }));
  assert.strictEqual(r6.finanzas.plan.nombre, 'Readaptación Completa · 3 meses'); assert.strictEqual(r6.finanzas.pagos.length, 3);
  assert.strictEqual(r6.finanzas.pagos[0].factura, 'https://drive.google.com/file/d/factura1/view');
  assert.ok(!api({ action: 'guardarFinanzasPaciente', token: tF, pacienteId: fid, pagos: [] }).ok);
  paso('plan de 470 € en 3 pagos: el paciente ve lo pagado (160 €), lo pendiente (310 €) y su factura; no puede modificarlo');

  r6 = ok(api({ action: 'ficha', token: admin, pacienteId: fid }));
  const pagos = r6.finanzas.pagos.map(x => x.id === pagoId ? Object.assign(x, { pagado: true, fechaPago: '2026-11-03', metodo: 'Transferencia' }) : x);
  r6 = ok(api({ action: 'guardarFinanzasPaciente', token: admin, pacienteId: fid, plan: r6.finanzas.plan, pagos }));
  assert.strictEqual(r6.finanzas.pagado, 315); assert.strictEqual(r6.finanzas.pagos.find(x => x.id === pagoId).fechaPago, '2026-11-03');
  paso('Dani marca el pago 2 como cobrado (fecha y método) y se conserva su identificador');

  assert.ok(!api({ action: 'guardarMovimiento', token: admin, movimiento: { tipo: 'gasto', concepto: '', importe: 10 } }).ok);
  ok(api({ action: 'guardarMovimiento', token: admin, movimiento: { tipo: 'gasto', fecha: '2026-10-05', categoria: 'Software', concepto: 'Google Workspace', importe: '13,60', recurrencia: 'mensual' } }));
  r6 = ok(api({ action: 'guardarMovimiento', token: admin, movimiento: { tipo: 'gasto', fecha: '2026-11-02', categoria: 'Publicidad', concepto: 'Anuncios Instagram', importe: 50 } }));
  assert.strictEqual(r6.movimientos.length, 2); assert.strictEqual(r6.movimientos.find(m => m.concepto === 'Google Workspace').importe, 13.6);
  assert.ok(r6.pagos.some(x => x.paciente === 'Fran Finanzas' && x.pagado));
  r6 = ok(api({ action: 'borrarMovimiento', token: admin, id: r6.movimientos.find(m => m.concepto === 'Anuncios Instagram').id }));
  assert.strictEqual(r6.movimientos.length, 1);
  assert.ok(!api({ action: 'finanzas', token: tF }).ok);
  paso('CRM: gastos con categoría y recurrencia (importes con coma), borrar movimientos; un paciente no puede verlo');
}

/* ---------- Vídeos: sincronizar la carpeta de Drive ---------- */
{
  carpetas['carpeta123'] = carpeta([['Isometrico de gemelo.mp4', 'vid1'], ['notas.pdf', 'doc1', 'application/pdf']],
    [carpeta([['Sentadilla búlgara con peso.MOV', 'vid2', 'video/quicktime', false], ['Ejercicio nuevo de Dani.mp4', 'vid3']])]);
  assert.ok(!api({ action: 'sincronizarVideos', token: admin }).ok);
  const r7 = ok(api({ action: 'sincronizarVideos', token: admin, carpeta: 'https://drive.google.com/drive/folders/carpeta123?usp=sharing', nombres: ['Isométrico de gemelo', 'Sentadilla búlgara con peso'] }));
  assert.strictEqual(r7.encontrados, 3); assert.deepStrictEqual(r7.asociados.sort(), ['Isométrico de gemelo', 'Sentadilla búlgara con peso']);
  assert.deepStrictEqual(r7.nuevos, ['Ejercicio nuevo de Dani']); assert.deepStrictEqual(r7.sinPermiso, ['Sentadilla búlgara con peso']);
  assert.strictEqual(ok(api({ action: 'config', token: admin })).config.VIDEOS_CARPETA_ID, 'carpeta123');
  // El paciente recibe el vídeo aunque Dani lo subiera después de publicar la semana
  const vid = ok(api({ action: 'crearPaciente', token: admin, nombre: 'Vera Video', email: 'vera@ejemplo.com', plantilla: 'aquiles' })).paciente.id;
  ok(api({ action: 'publicarSemana', token: admin, pacienteId: vid, semana: 1, ejercicios: [{ dia: 1, ejercicio: 'Isométrico de gemelo', series: 5, valor: '45', unidad: 's' }] }));
  ok(api({ action: 'pedirCodigo', email: 'vera@ejemplo.com' }));
  const tV = ok(api({ action: 'verificarCodigo', email: 'vera@ejemplo.com', codigo: ultimoCodigo() })).token;
  assert.strictEqual(ok(api({ action: 'yo', token: tV })).prescripcion[0].video, 'https://drive.google.com/file/d/vid1/view');
  paso('sincronizar Drive: asocia vídeos por nombre (sin importar acentos ni extensión), añade los nuevos y llegan solos al paciente');
}

const tS = (() => { ok(api({ action: 'crearPaciente', token: admin, nombre: 'Saúl Salir', email: 'saul@ejemplo.com', plantilla: 'aquiles' }));
  ok(api({ action: 'pedirCodigo', email: 'saul@ejemplo.com' })); return ok(api({ action: 'verificarCodigo', email: 'saul@ejemplo.com', codigo: ultimoCodigo() })).token; })();
ok(api({ action: 'salir', token: tS }));
assert.ok(!api({ action: 'yo', token: tS }).ok);
paso('cerrar sesión invalida el acceso');

const antes = correos.length; nueva(); ctx.recordatorios();
assert.ok(correos.length >= antes);
paso('los recordatorios se ejecutan sin errores');

const tokensGuardados = libro.getSheetByName('Accesos').rows.flat().join(' ');
assert.ok(!tokensGuardados.includes(admin));
paso('en la hoja solo se guarda la huella de las sesiones, nunca el acceso en sí');

/* ---------- Gestión: baja, ventas, tareas y objetivos ---------- */
const mesHoy = new Date().toISOString().slice(0, 7), hoyISO = new Date().toISOString().slice(0, 10);
const tB = (() => { ok(api({ action: 'crearPaciente', token: admin, nombre: 'Bea Baja', email: 'bea@ejemplo.com', plantilla: 'rotuliana', canal: 'Instagram', deporte: 'Trail' }));
  ok(api({ action: 'pedirCodigo', email: 'bea@ejemplo.com' })); return ok(api({ action: 'verificarCodigo', email: 'bea@ejemplo.com', codigo: ultimoCodigo() })).token; })();
const bea = ok(api({ action: 'pacientes', token: admin })).pacientes.find(x => x.nombre === 'Bea Baja');
assert.strictEqual(bea.canal, 'instagram'); assert.strictEqual(bea.deporte, 'Trail');
assert.ok(!api({ action: 'darBaja', token: admin, pacienteId: bea.id, motivo: '' }).ok);
assert.ok(!api({ action: 'darBaja', token: admin, pacienteId: bea.id, motivo: 'Me caía mal' }).ok);
r = ok(api({ action: 'darBaja', token: admin, pacienteId: bea.id, motivo: 'Otra lesión', nota: 'Se rompió el tobillo' }));
assert.strictEqual(r.paciente.notaBaja, 'Se rompió el tobillo');
assert.deepStrictEqual(ok(api({ action: 'finanzas', token: admin })).bajas.map(b => b.motivo), ['Otra lesión']);
assert.strictEqual(r.paciente.estado, 'baja'); assert.strictEqual(r.paciente.fechaSalida, hoyISO);
assert.ok(!api({ action: 'yo', token: tB }).ok);
assert.ok(!api({ action: 'darBaja', token: admin, pacienteId: bea.id, motivo: 'otra vez' }).ok);
paso('la baja (sin alta) pide un motivo de la lista, guarda la nota y la fecha, y cierra el acceso');

r = ok(api({ action: 'guardarSetter', token: admin, dia: { fecha: hoyISO, bienvenidas: 12, contestadas: 5, inboundsInstagram: 3, inboundsWhatsapp: 1, followUps: 4 } }));
ok(api({ action: 'guardarSetter', token: admin, dia: { fecha: hoyISO, bienvenidas: 14, contestadas: 6, inboundsInstagram: 3, inboundsWhatsapp: 1, followUps: 4 } }));
assert.ok(!api({ action: 'guardarSetter', token: admin, dia: { fecha: hoyISO, bienvenidas: 2, contestadas: 5 } }).ok);
r = ok(api({ action: 'ventas', token: admin }));
assert.strictEqual(r.setter.length, 1); assert.strictEqual(r.setter[0].bienvenidas, 14);
paso('el Setter guarda un día por fila (volver a guardar el día lo corrige)');

r = ok(api({ action: 'guardarLlamada', token: admin, llamada: { nombre: 'Lola Lead', telefono: '34 600 11 22 33', fecha: hoyISO, canal: 'instagram', origen: 'inbound', lesion: 'Tendinopatía rotuliana', encaja: 'si', objeciones: 'Duda de que online funcione' } }));
const llamadaId = r.id; assert.strictEqual(r.llamadas[0].resultado, 'espera'); assert.strictEqual(r.llamadas[0].telefono, '34600112233');
ok(api({ action: 'guardarLlamada', token: admin, llamada: { nombre: 'Nico No', fecha: hoyISO, resultado: 'no' } }));
r = ok(api({ action: 'crearPaciente', token: admin, nombre: 'Lola Lead', email: 'lola@ejemplo.com', plantilla: 'rotuliana', canal: 'instagram', llamadaId }));
const lola = ok(api({ action: 'ventas', token: admin })).llamadas.find(l => l.id === llamadaId);
assert.strictEqual(lola.resultado, 'compro'); assert.strictEqual(lola.pacienteId, r.paciente.id);
paso('una llamada «compró» crea el paciente y queda enlazada a él');

r = ok(api({ action: 'guardarTarea', token: admin, tarea: { texto: 'Pasarela de pago', fecha: '2020-01-01' } }));
ok(api({ action: 'guardarTarea', token: admin, tarea: { texto: 'Grabar reel' } }));
const tarea = r.tareas[0];
r = ok(api({ action: 'bandeja', token: admin }));
assert.deepStrictEqual(r.misTareas.map(t => t.texto), ['Pasarela de pago', 'Grabar reel']);
ok(api({ action: 'guardarTarea', token: admin, tarea: Object.assign({}, tarea, { hecha: true }) }));
assert.deepStrictEqual(ok(api({ action: 'bandeja', token: admin })).misTareas.map(t => t.texto), ['Grabar reel']);
assert.ok(!api({ action: 'guardarTarea', token: admin, tarea: { texto: '  ' } }).ok);
paso('las tareas pendientes salen en «Para hoy» y desaparecen al marcarlas');

ok(api({ action: 'guardarObjetivo', token: admin, objetivo: { mes: mesHoy, tipo: 'llamadas', meta: 3 } }));
ok(api({ action: 'guardarObjetivo', token: admin, objetivo: { mes: mesHoy, tipo: 'bienvenidas', meta: 10 } }));
ok(api({ action: 'guardarObjetivo', token: admin, objetivo: { mes: mesHoy, tipo: 'manual', texto: 'Pasarela de pago' } }));
assert.ok(!api({ action: 'guardarObjetivo', token: admin, objetivo: { mes: mesHoy, tipo: 'clientes' } }).ok);
r = ok(api({ action: 'gestion', token: admin, mes: mesHoy }));
const obj = k => r.objetivos.find(o => o.tipo === k);
assert.strictEqual(obj('llamadas').valor, 2); assert.strictEqual(obj('llamadas').hecho, false);
assert.strictEqual(obj('bienvenidas').valor, 14); assert.strictEqual(obj('bienvenidas').hecho, true);
assert.strictEqual(obj('manual').valor, null); assert.strictEqual(obj('manual').hecho, false);
paso('los objetivos con contador se calculan solos con Ventas; los demás se marcan a mano');

r = ok(api({ action: 'guardarLlamada', token: admin, llamada: { nombre: 'Eva Espera', fecha: hoyISO, resultado: 'espera', volverEl: '2030-01-10' } }));
const eva = r.id;
assert.strictEqual(r.llamadas.find(l => l.id === eva).volverEl, '2030-01-10');
ok(api({ action: 'guardarLlamada', token: admin, llamada: { id: eva, nombre: 'Eva Espera', fecha: hoyISO, resultado: 'espera', volverEl: '2030-01-12' } }));
let vuelta = ok(api({ action: 'bandeja', token: admin })).misTareas.filter(t => t.llamadaId === eva);
assert.strictEqual(vuelta.length, 1); assert.strictEqual(vuelta[0].fecha, '2030-01-12'); assert.ok(/Eva Espera/.test(vuelta[0].texto));
ok(api({ action: 'guardarLlamada', token: admin, llamada: { id: eva, nombre: 'Eva Espera', fecha: hoyISO, resultado: 'no' } }));
assert.strictEqual(ok(api({ action: 'bandeja', token: admin })).misTareas.filter(t => t.llamadaId === eva).length, 0);
paso('una llamada en espera crea (y mueve) la tarea «volver a contactar»; al decidir, se da por hecha');

assert.strictEqual(ok(api({ action: 'bandeja', token: admin })).setter, null);   // hoy ya está apuntado
libro.getSheetByName('Setter').rows.splice(1);
const hace4 = new Date(Date.now() - 4 * 86400000).toISOString().slice(0, 10);
ok(api({ action: 'guardarSetter', token: admin, dia: { fecha: hace4, bienvenidas: 1 } }));
r = ok(api({ action: 'bandeja', token: admin }));
assert.strictEqual(r.setter, null);   // sin campaña de anuncios no avisa
assert.ok(r.objetivos.length >= 3);
const diaAtras = n => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
let camp = ok(api({ action: 'guardarCampana', token: admin, campana: { nombre: 'Prueba aviso', inicio: diaAtras(4) } })).campanas.find(c => c.nombre === 'Prueba aviso');
assert.strictEqual(ok(api({ action: 'bandeja', token: admin })).setter, null);   // en campaña, pero solo faltan 3 días
ok(api({ action: 'guardarCampana', token: admin, campana: Object.assign({}, camp, { inicio: diaAtras(10) }) }));
libro.getSheetByName('Setter').rows.splice(1);
ok(api({ action: 'guardarSetter', token: admin, dia: { fecha: diaAtras(6), bienvenidas: 1 } }));
ok(api({ action: 'guardarSetter', token: admin, dia: { fecha: diaAtras(7), bienvenidas: 1 } }));
ok(api({ action: 'guardarSetter', token: admin, dia: { fecha: diaAtras(8), bienvenidas: 1 } }));
ok(api({ action: 'guardarSetter', token: admin, dia: { fecha: diaAtras(9), bienvenidas: 1 } }));
ok(api({ action: 'guardarSetter', token: admin, dia: { fecha: diaAtras(10), bienvenidas: 1 } }));
r = ok(api({ action: 'bandeja', token: admin }));
assert.strictEqual(r.setter.faltan, 5); assert.strictEqual(r.setter.desde, diaAtras(5));
ok(api({ action: 'borrarCampana', token: admin, id: camp.id }));
assert.strictEqual(ok(api({ action: 'bandeja', token: admin })).setter, null);
paso('el aviso del Setter solo sale en campaña de anuncios y cuando faltan 5 días; la bandeja trae los objetivos del mes');

/* ---------- Vídeos: petición, subida a Drive (directa y por el motor) y análisis ---------- */
const vera = ok(api({ action: 'crearPaciente', token: admin, nombre: 'Vera Vídeo', email: 'vera.valoracion@ejemplo.com', plantilla: 'rotuliana', alta: [{ prueba: 'Single leg hop', criterio: 'LSI ≥ 90 %' }] })).paciente;
ok(api({ action: 'pedirCodigo', email: 'vera.valoracion@ejemplo.com' }));
const tV = ok(api({ action: 'verificarCodigo', email: 'vera.valoracion@ejemplo.com', codigo: ultimoCodigo() })).token;
ok(api({ action: 'editarPaciente', token: admin, pacienteId: vera.id, cambios: { ladoLesion: 'izquierda' } }));
assert.ok(!api({ action: 'pedirVideos', token: admin, pacienteId: vera.id, apartado: 'valoracion', items: [{ prueba: 'cmj', nombre: 'CMJ' }] }).ok);   // falta el momento
r = ok(api({ action: 'pedirVideos', token: admin, pacienteId: vera.id, apartado: 'valoracion', momento: 'inicial', items: [
  { prueba: 'cmj', nombre: 'CMJ' }, { prueba: 'hop', nombre: 'Single leg hop', lado: 'derecha' }, { prueba: 'hop', nombre: 'Single leg hop', lado: 'izquierda' }] }));
assert.strictEqual(r.videos.length, 3);
const altaId = ok(api({ action: 'ficha', token: admin, pacienteId: vera.id })).alta[0].id;
ok(api({ action: 'pedirVideos', token: admin, pacienteId: vera.id, apartado: 'alta', items: [{ prueba: 'hop', nombre: 'Single leg hop', lado: 'izquierda', altaId }] }));
ok(api({ action: 'pedirVideos', token: admin, pacienteId: vera.id, apartado: 'tecnica', items: [{ prueba: 'tecnica', nombre: 'Peso muerto', instrucciones: 'De perfil, 3 repeticiones' }] }));
let yoV = ok(api({ action: 'yo', token: tV }));
assert.strictEqual(yoV.videos.filter(v => v.estado === 'pedido').length, 5);
assert.ok(!('medidas' in yoV.videos[0]));
paso('Dani pide vídeos de valoración (con momento), alta y técnica; el paciente los ve pendientes');

const cmj = yoV.videos.find(v => v.prueba === 'cmj');
assert.ok(!api({ action: 'iniciarSubida', token: tV, videoId: cmj.id, tamano: 600 * 1048576, tipo: 'video/mp4' }).ok);
r = ok(api({ action: 'iniciarSubida', token: tV, videoId: cmj.id, tamano: 10, tipo: 'video/quicktime', nombre: 'IMG_1.MOV', fps: 240, origen: 'https://app.rcdclinic.com' }));
const abierta = peticiones[peticiones.length - 1];
assert.strictEqual(abierta.o.headers.Origin, 'https://app.rcdclinic.com'); assert.strictEqual(abierta.o.headers.Authorization, 'Bearer token-de-prueba');
const sid = r.url.split('/__subida/')[1];
assert.strictEqual(trozoSubida(sid, 'bytes 0-5/10', Buffer.from('ABCDEF')).codigo, 308);
const fin = trozoSubida(sid, 'bytes 6-9/10', Buffer.from('GHIJ'));
assert.strictEqual(fin.codigo, 200);
const otro = Object.values(drive.carpetas).find(c => c.nombre === 'Técnica') || ctx.DriveApp.createFolder('ajena');
const ajeno = otro.createFile({ nombre: 'x.mp4', tipo: 'video/mp4', bytes: [1] });
assert.ok(!api({ action: 'videoSubido', token: tV, videoId: cmj.id, fileId: ajeno.getId() }).ok);   // un archivo de otra carpeta no vale
r = ok(api({ action: 'videoSubido', token: tV, videoId: cmj.id, fileId: fin.cuerpo.id }));
assert.strictEqual(r.videos.find(v => v.id === cmj.id).estado, 'subido');
const archivo = drive.archivos[fin.cuerpo.id];
assert.strictEqual(archivo.bytes.toString(), 'ABCDEFGHIJ');
assert.ok(/Valoración/.test(drive.carpetas[archivo.padre].nombre) && /Vera Vídeo/.test(drive.carpetas[drive.carpetas[archivo.padre].padre].nombre));
assert.ok(/Valoración inicial/.test(archivo.nombre) && /\.mov$/.test(archivo.nombre));
paso('el vídeo se sube directo a Drive en su carpeta privada (Paciente / Valoración) y se comprueba al terminar');

const hopIzq = yoV.videos.find(v => v.apartado === 'valoracion' && v.lado === 'izquierda');
r = ok(api({ action: 'iniciarSubida', token: tV, videoId: hopIzq.id, tamano: 7, tipo: 'video/mp4' }));
r = ok(api({ action: 'subirTrozo', token: tV, videoId: hopIzq.id, inicio: 0, datos: Buffer.from('1234').toString('base64') }));
assert.strictEqual(r.hecho, false);
r = ok(api({ action: 'subirTrozo', token: tV, videoId: hopIzq.id, inicio: 4, datos: Buffer.from('567').toString('base64') }));
assert.ok(r.hecho && r.fileId);
ok(api({ action: 'videoSubido', token: tV, videoId: hopIzq.id, fileId: r.fileId }));
assert.strictEqual(ok(api({ action: 'verVideo', token: tV, videoId: hopIzq.id })).datos, Buffer.from('1234567').toString('base64'));
paso('si el navegador no puede subir directo, el vídeo va a trozos por el motor (y el paciente lo puede volver a ver)');

const tOtro = (() => { ok(api({ action: 'crearPaciente', token: admin, nombre: 'Otra Paciente', email: 'otra.video@ejemplo.com', plantilla: 'aquiles' }));
  ok(api({ action: 'pedirCodigo', email: 'otra.video@ejemplo.com' })); return ok(api({ action: 'verificarCodigo', email: 'otra.video@ejemplo.com', codigo: ultimoCodigo() })).token; })();
assert.ok(!api({ action: 'iniciarSubida', token: tOtro, videoId: cmj.id, tamano: 10 }).ok);
assert.ok(!api({ action: 'verVideo', token: tOtro, videoId: hopIzq.id }).ok);
assert.ok(!api({ action: 'accesoVideo', token: tV, videoId: cmj.id }).ok);
paso('nadie más puede subir, ver ni pedir acceso a los vídeos de un paciente');

assert.ok(ok(api({ action: 'bandeja', token: admin })).tareas.some(t => t.tipo === 'video' && t.pacienteId === vera.id && /2 vídeos/.test(t.titulo)));
r = ok(api({ action: 'accesoVideo', token: admin, videoId: cmj.id }));
assert.ok(/\/drive\/v3\/files\/fil\d+\?alt=media$/.test(r.url) && r.token && r.fpsGrabacion === 240);
const jpg = 'data:image/jpeg;base64,' + Buffer.from('imagen').toString('base64');
r = ok(api({ action: 'guardarAnalisis', token: admin, videoId: cmj.id, valor: 31.24, unidad: 'cm', texto: 'CMJ 31,2 cm', medidas: { tipo: 'salto', intentos: [{ vuelo: 0.505 }] }, imagen: jpg }));
const cmjA = r.videos.find(v => v.id === cmj.id);
assert.strictEqual(cmjA.estado, 'analizado'); assert.strictEqual(cmjA.resultado, 31.24); assert.ok(cmjA.imagen && cmjA.medidas.intentos.length === 1);
assert.strictEqual(ok(api({ action: 'imagenVideo', token: tV, videoId: cmj.id })).datos, jpg);
assert.ok(!ok(api({ action: 'bandeja', token: admin })).tareas.some(t => t.tipo === 'video' && /2 vídeos/.test(t.titulo)));
paso('Dani analiza el vídeo: se guardan el resultado, las marcas y la imagen; el paciente ve su resultado y la imagen');

const hopAlta = ok(api({ action: 'yo', token: tV })).videos.find(v => v.apartado === 'alta');
r = ok(api({ action: 'iniciarSubida', token: tV, videoId: hopAlta.id, tamano: 3, tipo: 'video/mp4' }));
const fa = trozoSubida(r.url.split('/__subida/')[1], 'bytes 0-2/3', Buffer.from('abc'));
ok(api({ action: 'videoSubido', token: tV, videoId: hopAlta.id, fileId: fa.cuerpo.id }));
ok(api({ action: 'guardarAnalisis', token: admin, videoId: hopAlta.id, valor: 158, unidad: 'cm', texto: 'Izquierda 158 cm · LSI 94 %' }));
assert.strictEqual(ok(api({ action: 'ficha', token: admin, pacienteId: vera.id })).alta[0].resultado, 'Izquierda 158 cm · LSI 94 %');
paso('el resultado de un vídeo de alta se apunta solo en su prueba de alta');

const tec = ok(api({ action: 'yo', token: tV })).videos.find(v => v.apartado === 'tecnica');
ok(api({ action: 'guardarAnalisis', token: admin, videoId: tec.id, comentario: 'Mantén la espalda neutra y empuja con la cadera.', valor: '' }));
yoV = ok(api({ action: 'yo', token: tV }));
const tecP = yoV.videos.find(v => v.id === tec.id);
assert.ok(tecP.comentario && !tecP.visto);
ok(api({ action: 'videoVisto', token: tV, videoId: tec.id }));
assert.ok(ok(api({ action: 'yo', token: tV })).videos.find(v => v.id === tec.id).visto);
r = ok(api({ action: 'borrarVideo', token: admin, videoId: hopIzq.id }));
assert.ok(!r.videos.some(v => v.id === hopIzq.id) && archivo && drive.archivos[Object.keys(drive.archivos).find(k => drive.archivos[k].bytes.toString() === '1234567')].papelera);
paso('la corrección de técnica le llega al paciente (y deja de avisar al verla); borrar un vídeo lo manda a la papelera de Drive');

/* ---------- Códigos sin depender del email (WhatsApp y app instalada) ---------- */
{
  const r1 = ok(api({ action: 'crearPaciente', token: admin, nombre: 'Iris Iphone', email: 'iris@ejemplo.com', plantilla: 'aquiles' }));
  assert.ok(/^\d{6}$/.test(r1.codigo) && r1.horas === 72);
  const pidI = r1.paciente.id;
  const enlace = ok(api({ action: 'enlaceAcceso', token: admin, pacienteId: pidI }));
  const cod = enlace.codigo;
  ok(api({ action: 'pedirCodigo', invitacion: enlace.token }));                       // «Sí, soy yo» manda email…
  const t1 = ok(api({ action: 'verificarCodigo', invitacion: enlace.token, codigo: cod })).token;   // …pero el código de WhatsApp sigue valiendo
  const t2 = ok(api({ action: 'verificarCodigo', email: 'iris@ejemplo.com', codigo: cod })).token;  // y vale otra vez en la app instalada
  assert.ok(t1 && t2 && t1 !== t2);
  const deApp = ok(api({ action: 'codigoApp', token: t1 }));
  assert.ok(/^\d{6}$/.test(deApp.codigo) && deApp.minutos === 30);
  assert.ok(ok(api({ action: 'verificarCodigo', email: 'iris@ejemplo.com', codigo: deApp.codigo })).token);
  // El código del email vale una sola vez
  const viejo = Date.now; Date.now = () => viejo() + 61000;
  ok(api({ action: 'pedirCodigo', email: 'iris@ejemplo.com' }));
  Date.now = viejo;
  const delEmail = ultimoCodigo();
  ok(api({ action: 'verificarCodigo', email: 'iris@ejemplo.com', codigo: delEmail }));
  assert.ok(!api({ action: 'verificarCodigo', email: 'iris@ejemplo.com', codigo: delEmail }).ok);
  // 5 fallos seguidos anulan todos sus códigos
  for (let i = 0; i < 5; i++) api({ action: 'verificarCodigo', email: 'iris@ejemplo.com', codigo: '000001' });
  assert.ok(!api({ action: 'verificarCodigo', email: 'iris@ejemplo.com', codigo: cod }).ok);
  paso('el código de WhatsApp sobrevive al email, vale en varios dispositivos y el paciente saca uno para la app instalada');
}

{
  const r = ok(api({ action: 'crearPaciente', token: admin, nombre: 'Lola Lesion', email: 'lola.otra@ejemplo.com', plantilla: 'Fascitis plantar crónica del pie izquierdo', cuestionario: 'LEFS', canal: 'Club de running Les Planes' }));
  assert.strictEqual(r.paciente.plantilla, 'Fascitis plantar crónica del pie izquierdo');
  let lp = ok(api({ action: 'pacientes', token: admin })).pacientes.find(x => x.id === r.paciente.id);
  assert.strictEqual(lp.canal, 'Club de running Les Planes');
  ok(api({ action: 'editarPaciente', token: admin, pacienteId: r.paciente.id, cambios: { canal: 'instagram' } }));
  lp = ok(api({ action: 'pacientes', token: admin })).pacientes.find(x => x.id === r.paciente.id);
  assert.strictEqual(lp.canal, 'instagram');
  paso('se puede crear un paciente con otra lesión (sin protocolo) y con otro canal escrito a mano');
}

/* ---------- Semana del calendario, dolor de días anteriores, recordatorio por paciente y botón del email ---------- */
{
  const r = ok(api({ action: 'crearPaciente', token: admin, nombre: 'Marta Semana', email: 'marta.semana@ejemplo.com', plantilla: 'rotuliana' }));
  const id = r.paciente.id;
  ok(api({ action: 'publicarSemana', token: admin, pacienteId: id, semana: 1, inicio: '2030-01-09', dias: { 1: 3, 2: 0 }, ejercicios: [{ dia: 1, ejercicio: 'A', series: 3, valor: '8' }, { dia: 2, ejercicio: 'B', series: 3, valor: '8' }] }));
  const f = ok(api({ action: 'ficha', token: admin, pacienteId: id }));
  assert.deepStrictEqual(f.semanas[0], { semana: 1, inicio: '2030-01-07', dias: { 1: 3, 2: 0 } });   // el lunes de esa semana; Día 1 = jueves, Día 2 = lunes
  ok(api({ action: 'publicarSemana', token: admin, pacienteId: id, semana: 2, dias: { 1: 2, 2: 2 }, ejercicios: [{ dia: 1, ejercicio: 'A', series: 3, valor: '8' }, { dia: 2, ejercicio: 'B', series: 3, valor: '8' }, { dia: 3, ejercicio: 'C', series: 3, valor: '8' }] }));
  assert.deepStrictEqual(ok(api({ action: 'ficha', token: admin, pacienteId: id })).semanas[1].dias, { 1: 0, 2: 2, 3: 4 });   // repetidos → reparto por defecto (L, X, V)
  paso('cada semana publicada guarda su semana del calendario y qué día toca cada sesión (con reparto por defecto)');

  ok(api({ action: 'pedirCodigo', email: 'marta.semana@ejemplo.com' }));
  const tM = ok(api({ action: 'verificarCodigo', email: 'marta.semana@ejemplo.com', codigo: ultimoCodigo() })).token;
  assert.ok(ok(api({ action: 'yo', token: tM })).semanaInfo.dias);
  const d = n => { const x = new Date(); x.setDate(x.getDate() - n); return x.toISOString().slice(0, 10); };
  ok(api({ action: 'guardarDolor', token: tM, dolor: 3, fecha: d(2) }));
  ok(api({ action: 'guardarDolor', token: tM, dolor: 5, fecha: d(2) }));   // corrige ese día
  assert.ok(!api({ action: 'guardarDolor', token: tM, dolor: 3, fecha: d(9) }).ok);
  assert.ok(!api({ action: 'guardarDolor', token: tM, dolor: 3, fecha: d(-1) }).ok);
  const dol = ok(api({ action: 'ficha', token: admin, pacienteId: id })).dolor.filter(x => x.fecha === d(2));
  assert.ok(dol.length === 1 && dol[0].dolor === 5);
  paso('el paciente puede apuntar el dolor de un día de la última semana (no de más atrás ni del futuro)');

  ok(api({ action: 'editarPaciente', token: admin, pacienteId: id, cambios: { recordatorioDolor: 'dias:4,0,2' } }));
  assert.strictEqual(ok(api({ action: 'pacientes', token: admin })).pacientes.find(x => x.id === id).recordatorioDolor, 'dias:0,2,4');
  ok(api({ action: 'editarPaciente', token: admin, pacienteId: id, cambios: { recordatorioDolor: 'cada 5 dias' } }));
  assert.strictEqual(ok(api({ action: 'pacientes', token: admin })).pacientes.find(x => x.id === id).recordatorioDolor, '');
  nueva();
  const P = { id, fechaInicio: '2030-01-07', recordatorioDolor: 'cada3' }, cfg = ctx.leerConfig_();
  const en = s => new Date(s + 'T21:00:00');
  assert.deepStrictEqual(['2030-01-07', '2030-01-08', '2030-01-10'].map(x => ctx.tocaRecordatorioDolor_(P, cfg, en(x))), [true, false, true]);
  assert.deepStrictEqual(['2030-01-07', '2030-01-08'].map(x => ctx.tocaRecordatorioDolor_(Object.assign({}, P, { recordatorioDolor: 'dias:1' }), cfg, en(x))), [false, true]);
  assert.strictEqual(ctx.tocaRecordatorioDolor_(Object.assign({}, P, { recordatorioDolor: '' }), cfg, en('2030-01-08')), true);   // la general: cada día
  paso('el recordatorio de dolor sigue la frecuencia del paciente (cada 3 días, días concretos) o la general');

  ok(api({ action: 'guardarConfig', token: admin, cambios: { EMAIL_SI_NO_HAY_NOTIFICACIONES: 'si' } }));
  const antes = correos.length;
  ok(api({ action: 'publicarSemana', token: admin, pacienteId: id, semana: 2, avisar: true, ejercicios: [{ dia: 1, ejercicio: 'A', series: 3, valor: '8' }] }));
  const mail = correos.slice(antes).find(c => c.to === 'marta.semana@ejemplo.com');
  const enlace = (mail.htmlBody.match(/#e=([0-9a-f]+)/) || [])[1];
  assert.ok(enlace && /Abrir RCD/.test(mail.htmlBody));
  const t1 = ok(api({ action: 'entrarConEnlace', enlace })).token;
  assert.ok(ok(api({ action: 'yo', token: t1 })).paciente.id === id);
  ok(api({ action: 'entrarConEnlace', enlace })); ok(api({ action: 'entrarConEnlace', enlace }));
  assert.ok(!api({ action: 'entrarConEnlace', enlace }).ok);   // 3 entradas como máximo
  assert.ok(!api({ action: 'entrarConEnlace', enlace: 'abc' }).ok);
  assert.ok(!api({ action: 'verificarCodigo', email: 'marta.semana@ejemplo.com', codigo: enlace.slice(0, 6) }).ok);
  paso('el botón «Abrir RCD» del email entra sin código (hasta 3 veces en 7 días)');
}

{
  // La encuesta semanal solo se abre del domingo a las 18:00 al lunes por la noche (hora de Madrid)
  const cfg = { RECORDATORIO_ENCUESTA_DIA: '0', RECORDATORIO_ENCUESTA_HORA: '18', ENCUESTA_ABIERTA: 'domingo' };
  const t = s => ctx.encuestaAbierta_(cfg, new Date(s));
  assert.strictEqual(t('2026-12-20T16:59:00Z'), false);   // domingo 17:59 en Madrid
  assert.strictEqual(t('2026-12-20T17:00:00Z'), true);    // domingo 18:00
  assert.strictEqual(t('2026-12-21T22:30:00Z'), true);    // lunes 23:30
  assert.strictEqual(t('2026-12-21T23:00:00Z'), false);   // martes 00:00
  assert.strictEqual(t('2026-12-17T10:00:00Z'), false);   // jueves
  assert.strictEqual(ctx.encuestaAbierta_({ ...cfg, ENCUESTA_ABIERTA: 'siempre' }, new Date('2026-12-17T10:00:00Z')), true);
  assert.strictEqual(ctx.encuestaAbreTexto_(cfg), 'el domingo a las 18:00');
  ok(api({ action: 'guardarConfig', token: admin, cambios: { ENCUESTA_ABIERTA: 'domingo' } }));
  const abierta = ctx.encuestaAbierta_(ctx.leerConfig_(), new Date());
  ok(api({ action: 'crearPaciente', token: admin, nombre: 'Eva Encuesta', email: 'eva.encuesta@ejemplo.com', plantilla: 'aquiles' }));
  ok(api({ action: 'pedirCodigo', email: 'eva.encuesta@ejemplo.com' }));
  const tE = ok(api({ action: 'verificarCodigo', email: 'eva.encuesta@ejemplo.com', codigo: ultimoCodigo() })).token;
  const r = api({ action: 'guardarEncuesta', token: tE, respuestas: { pautas: 8 } });
  assert.strictEqual(r.ok, abierta); if (!abierta) assert.ok(/domingo a las 18:00/.test(r.error || r.mensaje), JSON.stringify(r));
  assert.strictEqual(ok(api({ action: 'yo', token: tE })).encuestaAbierta, abierta);
  paso('la encuesta semanal solo se puede rellenar del domingo a las 18:00 al lunes (Dani puede abrirla siempre en Ajustes)');
}

{
  // Caso de Dani: el domingo rellena la encuesta de la semana 4, recibe la semana 5 y el lunes NO se le pide la de la 5
  ok(api({ action: 'crearPaciente', token: admin, nombre: 'Rita Semanas', email: 'rita.semanas@ejemplo.com', plantilla: 'rotuliana' }));
  const p = ctx.buscar_('Pacientes', x => x.email === 'rita.semanas@ejemplo.com')[0];
  const cfg = { RECORDATORIO_ENCUESTA_DIA: '0', RECORDATORIO_ENCUESTA_HORA: '18', ENCUESTA_ABIERTA: 'domingo' };
  const lunes = new Date('2026-12-28T09:00:00Z'), domingo = new Date('2026-12-27T19:00:00Z'), jueves = new Date('2026-12-24T10:00:00Z');
  ctx.actualizar_('Pacientes', x => x.id === p.id, { semanaActual: 5 });
  const pac = () => ctx.buscar_('Pacientes', x => x.id === p.id)[0];
  const presc = (semana, creado) => ctx.anadir_('Prescripcion', { id: 'pr-rita-' + semana, pacienteId: p.id, semana, dia: 1, orden: 1, tipo: 'fuerza', ejercicio: 'Puente', publicada: 'si', creado });
  // Semana 5 publicada el domingo a las 20:00 (después de abrirse la encuesta) → la encuesta va de la semana 4
  presc(5, '2026-12-27T19:00:00.000Z');
  assert.strictEqual(ctx.semanaEncuesta_(pac(), cfg, lunes), 4);
  assert.strictEqual(ctx.semanaEncuesta_(pac(), cfg, jueves), 5);   // fuera de la ventana, la semana en curso
  // Semana 5 publicada antes (el viernes), pero la de la semana 4 rellenada el domingo → tampoco pide la 5
  ctx.actualizar_('Prescripcion', x => x.id === 'pr-rita-5', { creado: '2026-12-25T10:00:00.000Z' });
  assert.strictEqual(ctx.semanaEncuesta_(pac(), cfg, lunes), 5);
  ctx.anadir_('Encuestas', { id: 'enc-rita-4', pacienteId: p.id, semana: 4, fecha: domingo.toISOString(), respuestas: '{}' });
  assert.strictEqual(ctx.semanaEncuesta_(pac(), cfg, lunes), 4);
  // La encuesta de la semana 4 de la ventana anterior no cuenta: el domingo siguiente toca la 5
  assert.strictEqual(ctx.semanaEncuesta_(pac(), cfg, new Date('2027-01-03T18:30:00Z')), 5);
  paso('la encuesta del domingo va de la semana que termina: tras rellenarla y recibir la semana nueva, el lunes no pide la siguiente');
}

{
  // Google Sheets guarda «2026-12» como fecha: los objetivos tienen que seguir saliendo en su mes
  const mesX = '2031-03';
  ok(api({ action: 'guardarObjetivo', token: admin, objetivo: { mes: mesX, tipo: 'llamadas', meta: 4 } }));
  const hoja = libro.getSheetByName('Objetivos').rows;
  assert.ok(hoja.some(f => f[1] instanceof Date), 'el simulador debe guardar el mes como fecha, como Sheets');
  assert.strictEqual(ok(api({ action: 'gestion', token: admin, mes: mesX })).objetivos.length, 1);
  paso('los objetivos del mes se guardan y se ven aunque Google Sheets convierta el mes en fecha');
}

{
  // Traspaso único de llamadas de Notion: la hoja compartida se lee sola al abrir Ventas
  const filas = [['id', 'nombre'], ['notion-1', 'Lola Notion', '+34 600 000 001', '2026-11-10', 'instagram', 'inbound', 'Aquiles', 'si', 'compro', 'precio', '', '', ''],
    ['', 'Pepe Notion', 600000002, new Date('2026-11-12T10:00:00Z'), 'Tiktok', 'bienvenida', '', '', 'no', '', 'nota', '', ''], ['', '', '', '', '', '', '', '', '', '', '', '', '']];
  const hojaFalsa = { getSheets: () => [{ getLastRow: () => filas.length, getRange: (r, c, n, k) => ({ getValues: () => filas.slice(r - 1, r - 1 + n).map(f => Array.from({ length: k }, (_, j) => f[j] ?? '')) }) }] };
  const abrir = ctx.SpreadsheetApp.openById;
  ctx.SpreadsheetApp.openById = id => id === 'hojaNotion' ? hojaFalsa : abrir(id);
  let veces = 0;
  ctx.DriveApp.searchFiles = q => { veces++; const hay = q.includes('RCD · Llamadas de Notion'); let dado = false; return { hasNext: () => hay && !dado, next: () => { dado = true; return { getId: () => 'hojaNotion' }; } }; };
  assert.ok(!api({ action: 'importarLlamadas', token: admin, url: 'hojaNotion' }).ok);   // ya no existe la acción
  let r = ok(api({ action: 'ventas', token: admin }));
  const lola = r.llamadas.find(l => l.nombre === 'Lola Notion'), pepe = r.llamadas.find(l => l.nombre === 'Pepe Notion');
  assert.ok(lola && pepe);
  assert.strictEqual(lola.resultado, 'compro'); assert.strictEqual(lola.telefono, '+34600000001'); assert.strictEqual(pepe.fecha, '2026-11-12'); assert.strictEqual(pepe.canal, 'Tiktok'); assert.strictEqual(pepe.telefono, '600000002');
  const n = r.llamadas.length;
  r = ok(api({ action: 'ventas', token: admin }));
  assert.strictEqual(r.llamadas.length, n); assert.strictEqual(veces, 1);   // solo se lee una vez
  ctx.SpreadsheetApp.openById = abrir; delete ctx.DriveApp.searchFiles;
  paso('las llamadas de Notion se traen solas una vez desde la hoja compartida, sin repetirse');
}

{
  // Setter automático: clave que solo sirve para apuntar días del Setter
  assert.ok(!api({ action: 'setterAutomatico', clave: 'rcds_falsa' }).ok);
  const { clave } = ok(api({ action: 'claveSetter', token: admin }));
  assert.ok(/^rcds_[0-9a-f]{64}$/.test(clave));
  assert.ok(!JSON.stringify(ok(api({ action: 'config', token: admin }))).includes(clave));   // solo se guarda la huella
  let r = ok(api({ action: 'setterAutomatico', clave }));
  assert.ok(Array.isArray(r.faltan) && r.faltan.includes(r.hoy) && !('llamadas' in r) && !('pacientes' in r));
  r = ok(api({ action: 'setterAutomatico', clave, dia: { fecha: r.hoy, bienvenidas: 12, contestadas: 5, inboundsInstagram: 1, inboundsWhatsapp: 2, followUps: 3, notas: 'Rutina' } }));
  assert.deepStrictEqual(Object.keys(r).sort(), ['guardado', 'ok']);
  const dia = ok(api({ action: 'ventas', token: admin })).setter.find(d => d.fecha === r.guardado);
  assert.strictEqual(dia.bienvenidas, 12); assert.strictEqual(dia.followUps, 3);
  assert.ok(!ok(api({ action: 'setterAutomatico', clave })).faltan.includes(r.guardado));
  assert.ok(!api({ action: 'setterAutomatico', clave, dia: { fecha: '2020-01-01', bienvenidas: 1 } }).ok);
  assert.ok(!api({ action: 'pacientes', clave }).ok);                                         // la clave no abre nada más
  ok(api({ action: 'guardarConfig', token: admin, cambios: { SETTER_CLAVE_HASH: '' } }));       // no se puede tocar desde Ajustes
  assert.ok(ok(api({ action: 'setterAutomatico', clave })).faltan);
  ok(api({ action: 'claveSetter', token: admin, quitar: true }));
  assert.ok(!api({ action: 'setterAutomatico', clave }).ok);
  paso('la rutina de Claude apunta el Setter con su propia clave, que no sirve para nada más');
}

{
  // Google Calendar: las tareas del panel y el calendario «RCD · Tareas» van en los dos sentidos
  const CA = ctx.CalendarApp, ahora = new Date();
  const dia = n => ctx.fecha_(new Date(ahora.getTime() + n * 86400000));
  let r = ok(api({ action: 'guardarTarea', token: admin, tarea: { texto: 'Antes del calendario', fecha: dia(1) } }));
  assert.strictEqual(r.tareas.find(t => t.texto === 'Antes del calendario').enCalendario, false);   // sin activar, no pasa nada
  nueva(); const calId = ctx.activarCalendario();
  const cal = CA.getCalendarById(calId);
  assert.ok(cal && cal.eventos.some(e => e.titulo === 'Antes del calendario' && e.todo));          // las que ya había se pasan
  assert.ok(ok(api({ action: 'config', token: admin })).config.CALENDARIO_ID);
  r = ok(api({ action: 'guardarTarea', token: admin, tarea: { texto: 'Llamar a Lola', fecha: dia(2), hora: '9:30' } }));
  let t = r.tareas.find(x => x.texto === 'Llamar a Lola');
  assert.ok(t.enCalendario && t.hora === '09:30');
  let ev = cal.eventos.find(e => e.titulo === 'Llamar a Lola');
  assert.ok(!ev.todo && ctx.Utilities.formatDate(ev.ini, 'Europe/Madrid', 'HH:mm') === '09:30' && ev.fin - ev.ini === 30 * 60000);
  ok(api({ action: 'guardarTarea', token: admin, tarea: Object.assign({}, t, { texto: 'Llamar a Lola (WhatsApp)', hora: '' }) }));
  assert.ok(ev.todo && ev.titulo === 'Llamar a Lola (WhatsApp)' && cal.eventos.filter(e => !e.borrado).length === 2);
  ok(api({ action: 'guardarTarea', token: admin, tarea: Object.assign({}, t, { texto: 'Llamar a Lola (WhatsApp)', hora: '', hecha: true }) }));
  assert.strictEqual(ev.titulo, '✓ Llamar a Lola (WhatsApp)');
  // Desde Google Calendar: un evento nuevo, uno movido, uno marcado ✓ y uno borrado
  const nuevoEv = CA._nuevoEvento(cal, 'Grabar vídeo pilares', ctx.enZona_(dia(3), '17:00'), ctx.enZona_(dia(3), '18:00'));
  const antes = cal.eventos.find(e => e.titulo === 'Antes del calendario'); antes.setAllDayDate(ctx.enZona_(dia(5), '00:00'));
  ev.setTitle('Llamar a Lola (WhatsApp)');   // le quita el ✓: vuelve a estar pendiente
  r = ok(api({ action: 'gestion', token: admin }));
  t = r.tareas.find(x => x.texto === 'Grabar vídeo pilares');
  assert.ok(t && t.fecha === dia(3) && t.hora === '17:00' && t.enCalendario);
  assert.strictEqual(r.tareas.find(x => x.texto === 'Antes del calendario').fecha, dia(5));
  assert.strictEqual(r.tareas.find(x => x.texto === 'Llamar a Lola (WhatsApp)').hecha, false);
  nuevoEv.setTitle('✓ Grabar vídeo pilares');
  ctx.PropertiesService.getScriptProperties().setProperty('CAL_ULTIMA', '0');
  assert.ok(!ok(api({ action: 'bandeja', token: admin })).misTareas.some(x => x.texto === 'Grabar vídeo pilares'));
  antes.deleteEvent(); ctx.PropertiesService.getScriptProperties().setProperty('CAL_ULTIMA', '0');
  r = ok(api({ action: 'gestion', token: admin }));
  assert.ok(!r.tareas.some(x => x.texto === 'Antes del calendario'));
  assert.ok(r.tareas.some(x => x.texto === 'Grabar reel'));                                       // las que no tienen fecha no se tocan
  ok(api({ action: 'borrarTarea', token: admin, id: t.id }));
  assert.ok(nuevoEv.borrado);
  ok(api({ action: 'guardarConfig', token: admin, cambios: { CALENDARIO_ID: '' } }));            // no se puede tocar desde Ajustes
  assert.strictEqual(ok(api({ action: 'config', token: admin })).config.CALENDARIO_ID, calId);
  paso('las tareas salen en Google Calendar y lo que se hace en el calendario vuelve al panel');
}

{
  // Campañas de anuncios: con nombre, una sola en marcha, sin cruzarse, y terminarla
  assert.ok(!api({ action: 'guardarCampana', token: admin, campana: { inicio: '2030-01-01' } }).ok);                       // sin nombre
  let r = ok(api({ action: 'guardarCampana', token: admin, campana: { nombre: 'Reels enero', inicio: '2030-01-01' } }));
  const c = r.campanas.find(x => x.nombre === 'Reels enero'); assert.strictEqual(c.fin, '');
  assert.ok(!api({ action: 'guardarCampana', token: admin, campana: { nombre: 'Otra', inicio: '2030-02-01' } }).ok);      // se cruza con la que sigue en marcha
  assert.ok(!api({ action: 'guardarCampana', token: admin, campana: Object.assign({}, c, { fin: '2029-12-01' }) }).ok);    // termina antes de empezar
  r = ok(api({ action: 'guardarCampana', token: admin, campana: Object.assign({}, c, { fin: '2030-01-20' }) }));
  assert.strictEqual(r.campanas.find(x => x.id === c.id).fin, '2030-01-20');
  ok(api({ action: 'guardarCampana', token: admin, campana: { nombre: 'Febrero', inicio: '2030-02-01', fin: '2030-02-10' } }));
  r = ok(api({ action: 'borrarCampana', token: admin, id: c.id }));
  assert.deepStrictEqual(r.campanas.map(x => x.nombre), ['Febrero']);
  paso('las campañas de anuncios se empiezan, terminan y apuntan con nombre, sin cruzarse');
}

{
  // Corregir una semana ya publicada: los ejercicios que siguen conservan su id y lo apuntado no se pierde
  const pa = ok(api({ action: 'crearPaciente', token: admin, nombre: 'RICARDO Edita', email: 'ricardo.edita@ejemplo.com', plantilla: 'aquiles', semanas: 8, fechaInicio: '2030-03-04' })).paciente;
  ok(api({ action: 'publicarSemana', token: admin, pacienteId: pa.id, semana: 1, inicio: '2030-03-04', dias: { 1: 0, 2: 4, 3: 2 }, ejercicios: [
    { dia: 1, ejercicio: 'Puente', series: 3, valor: '10' }, { dia: 2, ejercicio: 'Sentadilla', series: 3, valor: '8' }, { dia: 3, ejercicio: 'Gemelo', series: 4, valor: '12' }] }));
  let f = ok(api({ action: 'ficha', token: admin, pacienteId: pa.id }));
  const antes = Object.fromEntries(f.prescripcion.map(x => [x.ejercicio, x.id]));
  ok(api({ action: 'publicarSemana', token: admin, pacienteId: pa.id, semana: 1, inicio: '2030-03-04', dias: { 1: 0, 2: 2, 3: 4 }, avisar: false, ejercicios: [
    { id: antes['Puente'], dia: 1, ejercicio: 'Puente', series: 4, valor: '10' }, { id: antes['Gemelo'], dia: 2, ejercicio: 'Gemelo', series: 4, valor: '12' },
    { id: antes['Gemelo'], dia: 3, ejercicio: 'Gemelo repetido', series: 2, valor: '5' }, { id: 'inventado', dia: 3, ejercicio: 'Nuevo', series: 2, valor: '6' }] }));
  f = ok(api({ action: 'ficha', token: admin, pacienteId: pa.id }));
  const d = Object.fromEntries(f.prescripcion.map(x => [x.ejercicio, x]));
  assert.strictEqual(d['Puente'].id, antes['Puente']); assert.strictEqual(d['Puente'].series, 4);
  assert.strictEqual(d['Gemelo'].id, antes['Gemelo']); assert.strictEqual(d['Gemelo'].dia, 2);
  assert.ok(d['Gemelo repetido'].id !== antes['Gemelo'] && d['Nuevo'].id !== 'inventado' && !d['Sentadilla']);
  assert.deepStrictEqual(f.semanas.find(x => x.semana === 1).dias, { 1: 0, 2: 2, 3: 4 });
  paso('una semana ya publicada se puede corregir (ejercicios, días y dosis) sin perder lo apuntado');
}

{
  // Fases propias del paciente: Dani las ajusta al publicar y marca en cuál está
  const pa = ok(api({ action: 'crearPaciente', token: admin, nombre: 'RICARDO Fases', email: 'ricardo.fases@ejemplo.com', plantilla: 'aquiles', semanas: 12, fechaInicio: '2030-03-04' })).paciente;
  assert.strictEqual(pa.fases, null); assert.strictEqual(pa.faseActual, null);
  ok(api({ action: 'publicarSemana', token: admin, pacienteId: pa.id, semana: 1, ejercicios: [{ dia: 1, ejercicio: 'Puente', series: 3, valor: '10' }],
    fases: [{ nombre: 'Fuerza', de: 3, a: 6 }, { nombre: 'Control del dolor', de: 1, a: 2, extra: 'x' }, { nombre: '', de: 9, a: 4 }], faseActual: 1 }));
  let f = ok(api({ action: 'ficha', token: admin, pacienteId: pa.id }));
  assert.deepStrictEqual(f.paciente.fases, [{ nombre: 'Control del dolor', de: 1, a: 2 }, { nombre: 'Fuerza', de: 3, a: 6 }, { nombre: 'Fase', de: 9, a: 9 }]);
  assert.strictEqual(f.paciente.faseActual, 1);
  ok(api({ action: 'publicarSemana', token: admin, pacienteId: pa.id, semana: 2, ejercicios: [{ dia: 1, ejercicio: 'Puente', series: 3, valor: '10' }] }));   // sin fases: no se tocan
  f = ok(api({ action: 'ficha', token: admin, pacienteId: pa.id })); assert.strictEqual(f.paciente.faseActual, 1);
  ok(api({ action: 'publicarSemana', token: admin, pacienteId: pa.id, semana: 2, ejercicios: [{ dia: 1, ejercicio: 'Puente', series: 3, valor: '10' }], fases: [{ nombre: 'Una', de: 1, a: 3 }], faseActual: 7 }));
  f = ok(api({ action: 'ficha', token: admin, pacienteId: pa.id })); assert.strictEqual(f.paciente.faseActual, null);
  paso('las fases de cada paciente se adaptan al publicar y se marca en cuál está');
}

{
  // Pruebas de alta: «Pedir prueba» con vídeo o sin vídeo; el paciente apunta el resultado o rellena el cuestionario
  const pa = ok(api({ action: 'crearPaciente', token: admin, nombre: 'RICARDO Alta', email: 'ricardo.alta@ejemplo.com', plantilla: 'rotuliana', semanas: 12, fechaInicio: '2030-03-04',
    alta: [{ prueba: 'Cuestionario VISA-P', criterio: '≥ 80 puntos' }, { prueba: 'Sentadilla monopodal en plano inclinado', criterio: 'Dolor ≤ 2/10 en 10 repeticiones' }, { prueba: 'Carrera continua', criterio: '30 min sin dolor' }] })).paciente;
  let f = ok(api({ action: 'ficha', token: admin, pacienteId: pa.id }));
  const [visa, sent, carr] = ['VISA-P', 'Sentadilla', 'Carrera'].map(k => f.alta.find(a => a.prueba.includes(k)));
  assert.strictEqual(visa.cuestionario, 'VISA-P'); assert.strictEqual(sent.cuestionario, '');
  // Con vídeo y las dos piernas
  let r = ok(api({ action: 'pedirPruebaAlta', token: admin, altaId: sent.id, video: true, piernas: true, prueba: 'slsquat' }));
  assert.strictEqual(r.videos.filter(v => v.altaId === sent.id && v.estado === 'pedido').length, 2);
  // Sin vídeo
  r = ok(api({ action: 'pedirPruebaAlta', token: admin, altaId: carr.id, video: false }));
  assert.ok(r.alta.find(a => a.id === carr.id).pedida);
  // El cuestionario nunca va con vídeo
  r = ok(api({ action: 'pedirPruebaAlta', token: admin, altaId: visa.id, video: true }));
  assert.strictEqual(r.videos.filter(v => v.altaId === visa.id).length, 0); assert.ok(r.alta.find(a => a.id === visa.id).pedida);
  // El paciente lo ve y responde
  ok(api({ action: 'pedirCodigo', email: 'ricardo.alta@ejemplo.com' }));
  const tk = ok(api({ action: 'verificarCodigo', email: 'ricardo.alta@ejemplo.com', codigo: ultimoCodigo() })).token;
  let y = ok(api({ action: 'yo', token: tk }));
  assert.deepStrictEqual(y.alta.filter(a => a.pedida).map(a => a.prueba).sort(), ['Carrera continua', 'Cuestionario VISA-P']);
  assert.ok(!api({ action: 'resultadoAlta', token: tk, id: carr.id, resultado: '' }).ok);
  ok(api({ action: 'resultadoAlta', token: tk, id: carr.id, resultado: '30 min, dolor 1/10' }));
  ok(api({ action: 'guardarCuestionario', token: tk, tipo: 'VISA-P', puntuacion: 84, respuestas: [] }));
  y = ok(api({ action: 'yo', token: tk }));
  assert.strictEqual(y.alta.filter(a => a.pedida).length, 0);
  f = ok(api({ action: 'ficha', token: admin, pacienteId: pa.id }));
  assert.strictEqual(f.alta.find(a => a.id === carr.id).resultado, '30 min, dolor 1/10');
  assert.strictEqual(f.alta.find(a => a.id === visa.id).resultado, '84 puntos');
  let b = ok(api({ action: 'bandeja', token: admin })).tareas.filter(t => t.tipo === 'alta' && t.pacienteId === pa.id);
  assert.strictEqual(b.length, 2);
  ok(api({ action: 'guardarAlta', token: admin, id: carr.id, resultado: '30 min, dolor 1/10', superada: true }));
  b = ok(api({ action: 'bandeja', token: admin })).tareas.filter(t => t.tipo === 'alta' && t.pacienteId === pa.id);
  assert.strictEqual(b.length, 1);
  paso('las pruebas de alta se piden con o sin vídeo; el paciente apunta su resultado o rellena el cuestionario y te avisa');
}

{
  // Plantillas desde una carpeta de Drive con los documentos TRATAMIENTOS y VALORACIONES (escritos a mano por Dani)
  const conocidos = { cuestionarios: ['VISA-A', 'VISA-P', 'VISA-H', 'LEFS'], ejercicios: ['Puente glúteo', 'Peso muerto'],
    pruebas: [{ id: 'cmj', nombre: 'Salto con contramovimiento (CMJ)', corto: 'CMJ' }, { id: 'slcmj', nombre: 'CMJ a una pierna', corto: 'CMJ 1 pierna' }, { id: 'triplehop', nombre: 'Triple hop', corto: 'Triple hop' },
      { id: 'lunge', nombre: 'Dorsiflexión en carga (rodilla a la pared)', corto: 'Dorsiflexión' }, { id: 'slsquat', nombre: 'Sentadilla a una pierna (de frente)', corto: 'Sentadilla 1 pierna' }, { id: 'sentadilla', nombre: 'Sentadilla profunda (de perfil)', corto: 'Sentadilla' }],
    plantillas: [{ id: 'rotuliana', nombre: 'Tendinopatía rotuliana', corto: 'Rotuliana' }, { id: 'aquiles', nombre: 'Tendinopatía aquílea', corto: 'Aquiles' }] };
  const TRAT = `TRATAMIENTO BASE DE TENDINOPATIA ROTULIANA:

SEM 1:
DIA 1:
* Sentadilla isometrica 1
* Extensión en máquina de cuádriceps: subir, aguantar y bajar lento
* Puente glúteo
DIA 2:
* Zancada isométrica
* Peso muerto
+1 dia de cardio

SEM 2:
Progresar en pesos/repes
DIA 2: Añadir sentadilla libre sin peso

SEM 10:
DIA 1: Fuerza pura
* Sentadilla búlgara con peso
DIA 2: Pliometria
* Pogos unilaterales
Introducir trote el día de cardio si va bien

SEM 12:
Progresar en peso y repeticiones.
Test de ALTA:
* Salto monopodal: 90 % de la pierna sana

-PROTOCOLO TENDINOPATÍA AQUÍLEA
CUESTIONARIO: VISA-A
-SEM 1:
    * Dia 1:
-Isométrico de gemelo
-Peso muerto
-SEM 2:
    * Dia 1:
    * Día 2:
-Progresar en tiempo y repeticiones
-SEM 3:
    * Dia 1:
    * Día 2:

TRATAMIENTO: Fascitis plantar
FASES:
Control del dolor (sem 1-2): bajar el dolor
Fuerza (sem 3-6): ganar fuerza
CUESTIONARIO: FFI
SEM 1:
DÍA 1:
* Toalla con los dedos
`;
  const VAL = `-SESÍÓN DE VALORACIÓN: Tendinopatía aquílea
    * CUESTIONARIOS:
        * Visa-a: Mide dolor, función y actividad.
        * LEFS: Complementa al Visa-a.
        * EVA: Dolor diario.
        * GROC: Percepción global del cambio.
    * PRUEBAS FUNCIONALES:
        * Lunge Test: Movilidad de tobillo
        * Pogos test: Cantidad de saltos unilaterales sin dolor. 90% simetría.
        * CMJ: Salto de altura unilateral. 90% de simetría
        * Triple hop: 3 rebotes en distancia
    * VIDEOS TÉCNICA: Pedir pesos
        * Peso muerto
        * Sentadilla
    * ESTABLECER OBJETIVOS CONJUNTOS
    * AGENDAR LLAMADA 1 MES VISTA

-SESÍÓN DE ALTA: Tendinopatía aquílea
    * CRITERIOS DE ALTA:
        * Pogos test: 90 % de simetría sin dolor
        * Carrera continua: 30 min sin dolor

-Valoración tendinopatía rotuliana
    * Cuestionario pre-sesión
    * Test específicos:
1. Movilidad: Lunge test
2. Sentadilla normal: Ver punto de dolor y calidad
3. Sentadilla unipodal
    * Valorar calidad de movimiento:
        * Bisagra de cadera
    * Educación en dolor y sobre tendinopatias
`;
  const dir = carpeta([['TRATAMIENTOS', 'docTrat', 'application/vnd.google-apps.document'], ['VALORACIONES', 'docVal', 'application/vnd.google-apps.document'], ['foto.jpg', 'x1', 'image/jpeg']]);
  carpetas.dirPlantillas1234567890 = dir;
  drive.textos.docTrat = TRAT; drive.textos.docVal = VAL;
  assert.ok(!api({ action: 'actualizarPlantillas', token: admin, carpeta: '', conocidos }).ok);
  const antes = correos.length;
  let r = ok(api({ action: 'actualizarPlantillas', token: admin, carpeta: 'https://drive.google.com/drive/folders/dirPlantillas1234567890?usp=sharing', conocidos }));
  let pd = r.plantillasDrive;
  const rot = pd.plantillas.find(t => t.id === 'rotuliana'), aq = pd.plantillas.find(t => t.id === 'aquiles'), fa = pd.plantillas.find(t => t.id === 'fascitis-plantar');
  assert.ok(rot && aq && fa, JSON.stringify(pd.plantillas.map(t => t.id)));
  assert.strictEqual(rot.nombre, 'Tendinopatia rotuliana');
  assert.deepStrictEqual(rot.plan[0].dias, [['Sentadilla isometrica 1', 'Extensión en máquina de cuádriceps (subir, aguantar y bajar lento)', 'Puente glúteo'], ['Zancada isométrica', 'Peso muerto']]);
  assert.strictEqual(rot.plan[0].cardio, '1 dia de cardio');
  assert.strictEqual(rot.plan[1].progresar, 'Progresar en pesos/repes'); assert.strictEqual(rot.plan[1].cambios, 'Día 2: Añadir sentadilla libre sin peso');
  const s10 = rot.plan.find(w => w.n === 10);
  assert.deepStrictEqual(s10.titulos, ['Fuerza pura', 'Pliometria']); assert.ok(/trote/.test(s10.cardio));
  assert.strictEqual(rot.semanas, 12); assert.deepStrictEqual(rot.alta, [{ prueba: 'Salto monopodal', criterio: '90 % de la pierna sana' }]);
  assert.ok(!rot.fases, 'sin FASES se quedan las de la app');
  assert.strictEqual(aq.cuestionario, 'VISA-A'); assert.deepStrictEqual(aq.plan.map(w => w.n), [1, 2]); assert.deepStrictEqual(aq.plan[0].dias, [['Isométrico de gemelo', 'Peso muerto']]);
  assert.strictEqual(aq.plan[1].progresar, 'Progresar en tiempo y repeticiones');
  assert.deepStrictEqual(fa.fases.map(f => [f.nombre, f.de, f.a]), [['Control del dolor', 1, 2], ['Fuerza', 3, 6]]); assert.strictEqual(fa.plan[0].fase, 'Control del dolor');
  // Valoraciones: pruebas de la app, pruebas nuevas, cuestionarios, técnica, guion y criterios de alta
  const va = pd.valoraciones.aquiles, vr = pd.valoraciones.rotuliana;
  assert.deepStrictEqual(va.pruebas.map(x => x.id), ['lunge', 'x-pogos-test', 'slcmj', 'triplehop']);
  assert.strictEqual(va.pruebas[1].unilateral, true); assert.ok(/saltos unilaterales/.test(va.pruebas[1].pasos[0]));
  assert.deepStrictEqual(va.cuestionarios, ['VISA-A', 'LEFS', 'EVA', 'GROC']); assert.deepStrictEqual(va.tecnica, ['Peso muerto', 'Sentadilla']); assert.strictEqual(va.guion.find(g => g.clase === 'tecnica').items[0], 'Pedir pesos');
  assert.deepStrictEqual(va.alta, [{ prueba: 'Pogos test', criterio: '90 % de simetría sin dolor' }, { prueba: 'Carrera continua', criterio: '30 min sin dolor' }]);
  assert.ok(va.guion.some(g => g.titulo === 'Establecer objetivos conjuntos'));
  assert.deepStrictEqual(vr.pruebas.map(x => x.id), ['lunge', 'sentadilla', 'slsquat']);
  assert.ok(vr.guion.some(g => g.items.includes('Bisagra de cadera')) && vr.guion.some(g => g.items.includes('Cuestionario pre-sesión')));
  // Avisos de lo que la app no tiene
  const av = pd.avisos.join('\n');
  ['GROC', 'FFI', 'Pogos test', 'semana 3 está vacía', 'foto'].forEach(x => assert.ok(x === 'foto' ? !av.includes('foto.jpg') : av.includes(x), 'falta el aviso ' + x + '\n' + av));
  assert.ok(/sin vídeo en la Biblioteca/.test(av) && !/EVA/.test(av));
  assert.strictEqual(correos.length, antes + 1); assert.ok(/plantillas/i.test(correos[correos.length - 1].subject));
  ok(api({ action: 'actualizarPlantillas', token: admin, conocidos })); assert.strictEqual(correos.length, antes + 1);   // la carpeta se recuerda y los mismos avisos no se repiten
  assert.ok(ok(api({ action: 'bandeja', token: admin })).tareas.some(t => t.tipo === 'plantillas'));
  assert.strictEqual(ok(api({ action: 'config', token: admin })).plantillasDrive.plantillas.length, 3);
  drive.textos.docTrat = 'Notas sueltas'; drive.textos.docVal = '';
  assert.ok(!api({ action: 'actualizarPlantillas', token: admin, conocidos }).ok);
  assert.strictEqual(ok(api({ action: 'config', token: admin })).plantillasDrive.plantillas.length, 3, 'si la lectura falla se queda lo de antes');
  assert.ok(!api({ action: 'actualizarPlantillas', token: admin, carpeta: 'https://drive.google.com/drive/folders/noexiste', conocidos }).ok);
  drive.textos.docTrat = TRAT; drive.textos.docVal = VAL; ok(api({ action: 'actualizarPlantillas', token: admin, conocidos }));
  // Caso de Dani: un tratamiento nuevo en OTRO documento (sin la palabra «TRATAMIENTO» dentro) y otro en una subcarpeta
  carpetas.dirPlantillas1234567890 = carpeta([['TRATAMIENTOS', 'docTrat', 'application/vnd.google-apps.document'], ['VALORACIONES', 'docVal', 'application/vnd.google-apps.document'],
    ['Tendinopatía de isquiotibiales', 'docIsq', 'application/vnd.google-apps.document']],
    [carpeta([['Protocolo pata de ganso', 'docPg', 'application/vnd.google-apps.document']])]);
  drive.textos.docIsq = 'SEM 1\nDÍA 1\nPuente isométrico\nCurl nórdico excéntrico\nSEM 2\nProgresar cargas';
  drive.textos.docPg = 'PROTOCOLO: Pata de ganso\nSEM 1\nDÍA 1\nSentadilla isométrica';
  const pd2 = ok(api({ action: 'actualizarPlantillas', token: admin, conocidos })).plantillasDrive;
  assert.strictEqual(pd2.plantillas.length, 5, pd2.plantillas.map(t => t.nombre).join(', '));
  assert.ok(pd2.plantillas.some(t => /isquiotibiales/i.test(t.nombre)) && pd2.plantillas.some(t => /pata de ganso/i.test(t.nombre)));
  assert.strictEqual(pd2.leidos.length, 4); assert.ok(pd2.leidos.find(d => d.nombre === 'TRATAMIENTOS').n === 3);
  paso('se leen todos los documentos de la carpeta (y subcarpetas), no solo el primero; el panel dice qué ha sacado de cada uno');
  // Pruebas de alta en sus propios documentos: uno con cabeceras «ALTA: …» y otro cuyo nombre dice el tratamiento
  carpetas.dirPlantillas1234567890 = carpeta([['TRATAMIENTOS', 'docTrat', 'application/vnd.google-apps.document'], ['VALORACIONES', 'docVal', 'application/vnd.google-apps.document'],
    ['PRUEBAS DE ALTA', 'docAlta', 'application/vnd.google-apps.document'], ['Alta isquiotibiales', 'docAltaIsq', 'application/vnd.google-apps.document'],
    ['Tendinopatía de isquiotibiales', 'docIsq', 'application/vnd.google-apps.document']]);
  drive.textos.docAlta = 'ALTA: Tendinopatía rotuliana\nVISA-P: ≥ 90 puntos\nSALTO MONOPODAL A DISTANCIA: ≥ 95 % de la pierna sana\nCorrer 45 min sin dolor';
  drive.textos.docAltaIsq = 'Puente a una pierna: 25 repeticiones sin dolor\nSprint progresivo: sin dolor a las 24 h';
  const pd3 = ok(api({ action: 'actualizarPlantillas', token: admin, conocidos })).plantillasDrive;
  const altaRot = pd3.valoraciones.rotuliana?.alta || [];
  assert.deepStrictEqual(altaRot.map(a => a.prueba), ['VISA-P', 'SALTO MONOPODAL A DISTANCIA', 'Correr 45 min sin dolor'], JSON.stringify(pd3.valoraciones.rotuliana));
  assert.strictEqual(altaRot[1].criterio, '≥ 95 % de la pierna sana');
  assert.ok((pd3.valoraciones.rotuliana.pruebas || []).length, 'se mantiene la valoración de VALORACIONES');
  const isq = pd3.plantillas.find(t => /isquiotibiales/i.test(t.nombre));
  assert.deepStrictEqual((pd3.valoraciones[isq.id]?.alta || []).map(a => a.prueba), ['Puente a una pierna', 'Sprint progresivo']);
  assert.ok(pd3.leidos.some(d => d.tipo === 'altas' && d.nombre === 'PRUEBAS DE ALTA' && d.n === 1));
  paso('las pruebas de alta se leen de sus propios documentos de la carpeta y mandan sobre las de VALORACIONES');
  carpetas.dirPlantillas1234567890 = dir; ok(api({ action: 'actualizarPlantillas', token: admin, conocidos }));
  paso('los tratamientos y valoraciones se leen de los documentos TRATAMIENTOS y VALORACIONES de la carpeta de Drive y avisan de lo que la app no tiene');
}

{
  // Vídeo de un ejercicio de su plan a través del motor (el iPhone no puede bajarlo directo de Drive)
  const vid = '1VideoDeEjercicioDeDani0123456789';
  ok(api({ action: 'crearPaciente', token: admin, nombre: 'Vicente Vídeo', email: 'vicente.video@ejemplo.com', plantilla: 'aquiles' }));
  ok(api({ action: 'pedirCodigo', email: 'vicente.video@ejemplo.com' }));
  const tV = ok(api({ action: 'verificarCodigo', email: 'vicente.video@ejemplo.com', codigo: ultimoCodigo() })).token;
  const pidV = ctx.buscar_('Pacientes', x => x.email === 'vicente.video@ejemplo.com')[0].id;
  drive.archivos[vid] = { getSize: () => 4, getMimeType: () => 'video/quicktime', getBlob: () => ({ getBytes: () => [1, 2, 3, 4] }) };
  assert.ok(!api({ action: 'videoEjercicio', token: tV, id: vid }).ok, 'un vídeo que no está en su plan no se sirve');
  ctx.anadir_('Prescripcion', { id: 'pr-video', pacienteId: pidV, semana: 1, dia: 1, orden: 9, tipo: 'fuerza', ejercicio: 'L-T', publicada: 'si', video: 'https://drive.google.com/file/d/' + vid + '/view' });
  const r = ok(api({ action: 'videoEjercicio', token: tV, id: vid }));
  assert.strictEqual(r.tipo, 'video/quicktime'); assert.strictEqual(r.datos, Buffer.from([1, 2, 3, 4]).toString('base64'));
  paso('el vídeo de un ejercicio de su plan se ve dentro de la app a través del motor; otros vídeos no');
}

console.log(`\nTodo correcto: ${pasos} pruebas.`);
