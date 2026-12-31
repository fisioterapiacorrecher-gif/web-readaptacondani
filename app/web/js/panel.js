/* RCD · panel de Dani conectado al motor (acciones: bandeja, pacientes, ficha, crearPaciente, editarPaciente,
   publicarSemana, guardarAlta, darAlta, darBaja, guardarBiblioteca, config, guardarConfig). Ventas, tareas y objetivos en gestion.js. */
(() => {
  const { $, $$, esc, fmt, crearApi, pantallaAcceso, toast, lineas, vacio, nivel, media, graficaDificultad } = window.RCDUI;
  const D = window.RCD;
  const api = crearApi('rcd_panel');
  const shell = $('#shell');
  const escritorio = () => window.matchMedia('(min-width: 960px)').matches;
  let pacientes = [], tareas = [], misTareas = [], avisoSetter = null, objetivosMes = [], CFG = { config: {}, biblioteca: [] }, F = null, actualId = null;

  /* ================= Acceso ================= */
  api.onSesion = () => mostrarAcceso();
  function mostrarAcceso() {
    shell.hidden = true; $('#cargando').hidden = true; $('#acceso').hidden = false;
    pantallaAcceso($('#acceso'), api, {
      titulo: 'Panel de Dani', subtitulo: 'Entra con info@rcdclinic.com. Te llegará un código a ese correo.', rolEsperado: 'admin',
      alEntrar: () => { $('#acceso').hidden = true; arrancar(); },
    });
  }
  async function arrancar() {
    $('#cargando').hidden = false;
    try {
      [CFG] = await Promise.all([api('config'), recargarLateral()]);
      D.usarDrive(CFG.plantillasDrive); pintarSelectPlantillas();
      $('#cargando').hidden = true; shell.hidden = false;
      if (escritorio() && pacientes.length) abrir(pacientes[0].id);
      pintarPlantillas(D.plantillas[0].id); pintarEstadoDrive(); pintarBiblioteca(); pintarAjustes();
      if (CFG.config.VIDEOS_CARPETA_ID) $('#sync-carpeta').value = 'https://drive.google.com/drive/folders/' + CFG.config.VIDEOS_CARPETA_ID;
    } catch (e) {
      if (e.codigo === 'sesion' || e.codigo === 'permiso') return mostrarAcceso();
      $('#cargando').textContent = e.message;
    }
  }
  $('#salir').addEventListener('click', async () => { try { await api('salir'); } catch { } api.setToken(null); mostrarAcceso(); });

  /* ================= Lateral: bandeja y pacientes ================= */
  const KIND = { video: 'call', revision: 'review', dolor: 'pain', silencio: 'silent', mensual: 'call', nuevo: 'new', valoracion: 'new' };
  async function recargarLateral() {
    const [b, p] = await Promise.all([api('bandeja'), api('pacientes')]);
    tareas = b.tareas; misTareas = b.misTareas || []; avisoSetter = b.setter || null; objetivosMes = b.objetivos || []; pacientes = p.pacientes;
    pintarLateral();
  }
  function sparkline(v) {
    const w = 56, h = 18, x = i => v.length === 1 ? w / 2 : i * w / (v.length - 1), y = n => h - 2 - n / 10 * (h - 4);
    return `<svg width="${w}" height="${h}" aria-hidden="true"><polyline points="${v.map((n, i) => x(i) + ',' + y(n)).join(' ')}" fill="none" stroke="#FF3434" stroke-width="1.5" stroke-linejoin="round"/><circle cx="${x(v.length - 1)}" cy="${y(v[v.length - 1])}" r="2.5" fill="#FFFBE8"/></svg>`;
  }
  const hace = iso => { if (!iso) return 'sin registros'; const d = Math.floor((Date.now() - new Date(iso)) / 86400000); return d <= 0 ? 'hoy' : d === 1 ? 'ayer' : `hace ${d} días`; };
  function pintarLateral() {
    $('#task-count').textContent = tareas.length + misTareas.length + (avisoSetter ? 1 : 0);
    window.RCDGestion.pintarMisTareas($('#mis-tareas'), misTareas, api, nuevas => { misTareas = nuevas; pintarLateral(); }, {
      setter: avisoSetter, objetivos: objetivosMes,
      irSetter: fecha => { Object.assign(ctxVentas, { parte: 'setter', mes: fecha.slice(0, 7), fechaSetter: fecha }); irA('v-ventas'); },
      irGestion: () => irA('v-gestion'),
    });
    $('#inbox').innerHTML = tareas.length ? tareas.map((t, i) => `<button class="task" type="button" data-kind="${KIND[t.tipo] || 'review'}" data-i="${i}"><i></i><span><b>${esc(t.titulo)}</b><span>${esc(t.detalle)}</span></span></button>`).join('')
      : '<p class="mute">Ningún paciente por revisar. 👌</p>';
    $$('#inbox .task').forEach(b => b.addEventListener('click', async () => { const t = tareas[b.dataset.i]; if (t.tipo === 'plantillas') return irA('v-plantillas'); await abrir(t.pacienteId); if (t.tipo === 'alta') $('.tab[data-pane="alta"]')?.click(); if (t.tipo === 'mensual') abrirCuestionario(t.pacienteId); }));
    $('#patients').innerHTML = pacientes.length ? pacientes.map(p => {
      const d = p.dolor || [], u = d[d.length - 1];
      return `<button class="pt" type="button" data-id="${p.id}" aria-current="${p.id === actualId}">
        <span class="av">${esc((p.nombre || '·')[0].toUpperCase())}</span>
        <span style="min-width:0"><b>${esc(p.nombre)}</b><span>${p.estado === 'activo' ? `Semana ${p.semana} · ${hace(p.ultimaActividad)}` : esc(estadoTxt(p.estado))}</span></span>
        <span class="spark-wrap">${d.length ? sparkline(d) + `<em class="lvl-${nivel(u)}">${fmt(u)}</em>` : '<em class="mute">—</em>'}</span></button>`;
    }).join('') : '<p class="mute">Aún no hay pacientes. Pulsa «+ Nuevo paciente».</p>';
    $$('#patients .pt').forEach(b => b.addEventListener('click', () => abrir(b.dataset.id)));
  }
  const estadoTxt = e => ({ pendiente: 'Pendiente de su primer acceso', activo: 'Activo', pausado: 'En pausa', alta: 'De alta', baja: 'De baja', archivado: 'Archivado' }[e] || e);

  /* ================= Menú y vistas ================= */
  const vistas = ['v-patient', 'v-ventas', 'v-gestion', 'v-plantillas', 'v-biblioteca', 'v-finanzas', 'v-ajustes'];
  const ctxVentas = { crearPaciente: l => abrirNP(l), abrirPaciente: id => abrir(id), alCambiar: () => recargarLateral().catch(() => {}) };
  const ctxGestion = { alCambiarTareas: nuevas => { misTareas = nuevas; pintarLateral(); }, alCambiar: () => recargarLateral().catch(() => {}) };
  const irA = v => $(`.sidenav button[data-v="${v}"]`).click();
  function verVista(id) {
    vistas.forEach(v => $('#' + v).hidden = v !== id);
    $$('.sidenav button').forEach(b => b.setAttribute('aria-current', String(b.dataset.v === id)));
    shell.dataset.screen = 'detail'; $('#main').scrollTop = 0; window.scrollTo({ top: 0 });
  }
  $$('.sidenav button').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.v === 'v-patient') { verVista('v-patient'); if (!escritorio()) shell.dataset.screen = 'list'; return; }
    if (b.dataset.v === 'v-finanzas') window.RCDFinanzas.pintarCRM($('#crm'), api);
    if (b.dataset.v === 'v-ventas') window.RCDGestion.pintarVentas($('#ventas'), api, ctxVentas);
    if (b.dataset.v === 'v-gestion') window.RCDGestion.pintarGestion($('#gestion'), api, ctxGestion);
    verVista(b.dataset.v);
  }));
  $$('[data-back]').forEach(b => b.addEventListener('click', () => { shell.dataset.screen = 'list'; }));
  $$('.tab').forEach(t => t.addEventListener('click', () => {
    $$('.tab').forEach(x => x.setAttribute('aria-selected', String(x === t)));
    $$('.pane').forEach(p => p.hidden = p.id !== 'pane-' + t.dataset.pane);
  }));

  /* ================= Ficha ================= */
  async function abrir(id) {
    actualId = id; verVista('v-patient'); pintarLateral();
    $('#sin-paciente').hidden = true; $('#ficha').hidden = false;
    $('#p-name').textContent = 'Cargando…'; $('#p-sub').textContent = '';
    if (id !== F?.paciente?.id) { $('.tab[data-pane="review"]').click(); semVer = null; } // otro paciente: vuelve a «Revisión semanal» y a su semana actual
    try { F = await api('ficha', { pacienteId: id }); } catch (e) { toast(e.message); return; }
    pintarFicha();
  }
  const plantillaDe = p => D.plantillas.find(t => t.id === p.plantilla);
  function pintarFicha() {
    const p = F.paciente, t = plantillaDe(p);
    $('#p-av').textContent = (p.nombre || '·')[0].toUpperCase(); $('#p-name').textContent = p.nombre;
    $('#p-sub').textContent = [t?.nombre || p.plantilla, p.estado === 'activo' ? `Semana ${F.semana} de ${p.semanas}` : estadoTxt(p.estado), p.plan].filter(Boolean).join(' · ');
    const tel = String(p.telefono || '').replace(/\D/g, '');
    $('#p-wa').hidden = !tel; $('#p-wa').href = `https://wa.me/${tel}`;
    $('#p-code').hidden = false; $('#p-code-wa').hidden = true; $('#p-link').hidden = false; $('#p-link-wa').hidden = true;
    if (!semVer || semVer > Math.max(F.semana, ...F.prescripcion.map(x => x.semana))) semVer = F.semana;
    pintarRevision(); prepararPlan(); pintarRegistros(); pintarAlta(); pintarDatos();
    window.RCDHistoria.pintar($('#hc'), F, api, () => recargarLateral());
    window.RCDFinanzas.pintarPagos($('#pagos'), F, api);
    window.RCDVideosPanel.pintar($('#vids'), F, api, () => recargarLateral().catch(() => {}));
  }

  /* Enlace personal del paciente (anula el anterior) para mandárselo por WhatsApp */
  const urlApp = () => (CFG.config.APP_URL || 'https://app.rcdclinic.com').replace(/\/$/, '');
  const mensajeEnlace = (nombre, enlace, codigo) => `Hola ${nombre.split(' ')[0]}, soy Dani de RCD Clinic. Este es tu acceso personal a la app: ${enlace}\n\nÁbrelo, confirma que eres tú y escribe este código: ${codigo}\n(Vale 3 días. Te servirá también cuando añadas la app a tu pantalla de inicio: allí escribe tu email, pulsa «Tengo un código» y pon el mismo.)\n\nEs personal, no lo compartas.`;
  $('#p-link').addEventListener('click', async () => {
    const b = $('#p-link'); b.disabled = true;
    try {
      const r = await api('enlaceAcceso', { pacienteId: F.paciente.id });
      const enlace = `${urlApp()}/#i=${r.token}`, tel = String(F.paciente.telefono || '').replace(/\D/g, '');
      const a = $('#p-link-wa'); a.href = `https://wa.me/${tel}?text=` + encodeURIComponent(mensajeEnlace(F.paciente.nombre, enlace, r.codigo)); a.hidden = false; b.hidden = true;
      try { await navigator.clipboard.writeText(enlace); toast('Enlace nuevo copiado · el anterior ya no vale'); } catch { toast('Enlace nuevo listo · el anterior ya no vale'); }
    } catch (x) { toast(x.message); } finally { b.disabled = false; }
  });

  /* Plan B si al paciente no le llega el correo: código manual (24 h) para mandárselo por WhatsApp */
  $('#p-code').addEventListener('click', async () => {
    const b = $('#p-code'); b.disabled = true;
    try {
      const r = await api('codigoManual', { pacienteId: F.paciente.id });
      const url = (CFG.config.APP_URL || 'https://app.rcdclinic.com').replace(/\/$/, '');
      const msg = `Hola ${F.paciente.nombre.split(' ')[0]}, tu código para entrar en la app de RCD Clinic es ${r.codigo} (vale 3 días y puedes usarlo en el móvil y en la app instalada).\nEntra en ${url}, escribe tu email (${r.email}), pulsa «Tengo un código» y escríbelo.`;
      const tel = String(F.paciente.telefono || '').replace(/\D/g, '');
      const a = $('#p-code-wa'); a.href = `https://wa.me/${tel}?text=` + encodeURIComponent(msg); a.textContent = `Enviar código ${r.codigo} por WhatsApp`;
      a.hidden = false; b.hidden = true;
      try { await navigator.clipboard.writeText(msg); toast(`Código ${r.codigo} copiado · vale 3 días`); } catch { toast(`Código ${r.codigo} · vale 3 días`); }
    } catch (x) { toast(x.message); } finally { b.disabled = false; }
  });

  /* ---------- Revisión semanal ---------- */
  const deSemana = (lista, s) => lista.filter(x => x.semana === s);
  let semVer = null;   // semana que se está revisando (‹ › para ver otras)
  function pintarRevision() {
    const s = semVer || F.semana, P = F.progreso, ultima = Math.max(F.semana, ...F.prescripcion.map(x => x.semana), 1);
    const w = window.RCDSemanas.info(F, s);
    $('#rev-nav').innerHTML = `<button class="act" type="button" id="rev-ant" ${s <= 1 ? 'disabled' : ''} aria-label="Semana anterior">‹</button>
      <p><b>Semana ${s}</b> <span class="mute">· ${window.RCDSemanas.rango(w.inicio)}${s === F.semana ? ' · la actual' : ''}</span></p>
      <button class="act" type="button" id="rev-sig" ${s >= ultima ? 'disabled' : ''} aria-label="Semana siguiente">›</button>
      ${s !== F.semana ? '<button class="act" type="button" id="rev-hoy">Ir a la actual</button>' : ''}`;
    $('#rev-ant').addEventListener('click', () => { semVer = s - 1; pintarRevision(); });
    $('#rev-sig').addEventListener('click', () => { semVer = s + 1; pintarRevision(); });
    $('#rev-hoy')?.addEventListener('click', () => { semVer = F.semana; pintarRevision(); });
    $('#esq-title').textContent = `La semana ${s}: planificado y hecho`;
    $('#editar-sem').hidden = !deSemana(F.prescripcion, s).length || editando === s;
    $('#editar-sem').onclick = () => editarSemana(s);
    window.RCDSemanas.esquema($('#esquema'), $('#ses-sem'), F, s);
    const presc = deSemana(F.prescripcion, s);
    const dm = P.dolor.find(d => d.semana === s), dmPrev = P.dolor.find(d => d.semana === s - 1);
    const adh = P.adherencia.find(a => a.semana === s)?.valor;
    const ses = deSemana(F.sesiones, s), maxSes = ses.length ? Math.max(...ses.map(x => Number(x.dolorDespues) || 0)) : null;
    const km = P.cardio.find(c => c.semana === s)?.distancia;
    $('#kpis').innerHTML = [
      [`Dolor medio S${s}`, dm ? fmt(dm.media) : '—', dm && dmPrev ? `${dm.media <= dmPrev.media ? '−' : '+'}${fmt(Math.abs(Math.round((dm.media - dmPrev.media) * 10) / 10))} vs S${s - 1}` : 'de su diario', dm && dm.media > 4],
      ['Adherencia', adh != null && adh !== '' ? adh + '%' : '—', `${ses.length} sesiones`, adh != null && adh !== '' && adh < 60],
      ['Dolor máx. tras sesión', maxSes ?? '—', maxSes > 4 ? 'por encima de 4' : 'esta semana', maxSes > 4],
      ['Km corriendo', km ? fmt(km) : '—', 'esta semana', false],
    ].map(([l, v, d, malo]) => `<div class="kpi"><span>${l}</span><b class="${malo ? 'lvl-high' : ''}">${v}</b><em class="${malo ? 'lvl-high' : 'lvl-ok'}">${esc(d)}</em></div>`).join('');

    // Encuesta de esta semana comparada con la anterior
    const e = F.encuestas.find(x => x.semana === s), ep = F.encuestas.find(x => x.semana === s - 1);
    const peores = [];
    $('#survey-title').textContent = `Encuesta de la semana ${s}${ep ? ` · comparada con la ${s - 1}` : ''}`;
    if (e) {
      $('#survey-box').innerHTML = `<table><thead><tr><th>Pregunta</th>${ep ? `<th class="n">S${s - 1}</th>` : ''}<th class="n">S${s}</th></tr></thead><tbody>${D.encuesta.filter(q => q.id).map(q => {
        const a = ep?.respuestas[q.id], b = e.respuestas[q.id];
        let d = '', flag = false;
        if (typeof a === 'number' && typeof b === 'number' && a !== b && q.bien && !q.num) {
          const mejor = q.bien === 'alto' ? b > a : b < a; flag = !mejor && Math.abs(b - a) >= 2; if (flag) peores.push(q.q.toLowerCase());
          d = `<span class="delta ${mejor ? 'lvl-ok' : 'lvl-high'}">${b > a ? '▲' : '▼'}${Math.abs(b - a)}</span>`;
        }
        const f = v => v === undefined || v === '' ? '—' : (q.id === 'pasos' ? Number(v).toLocaleString('es-ES') : fmt(v));
        return `<tr class="${flag ? 'flag' : ''}"><td>${esc(q.q.replace(' (media diaria de pasos)', '').replace(' (media diaria)', ''))}</td>${ep ? `<td class="n mute">${f(a)}</td>` : ''}<td class="n">${f(b)}${d}</td></tr>`;
      }).join('')}</tbody></table>`;
    } else $('#survey-box').innerHTML = `<p class="mute">Todavía no ha enviado la encuesta de la semana ${s}.</p>`;

    // Aviso con tu regla
    const rule = $('#rule');
    if (dm) {
      const ok = dm.media <= 4, extra = [];
      if (maxSes > 4) extra.push(`tras una sesión llegó a ${maxSes}`);
      if (peores.length) extra.push(`ha empeorado: ${peores.slice(0, 2).join(', ')}`);
      rule.hidden = false; rule.className = 'rule' + (ok ? '' : ' stop');
      rule.innerHTML = `<svg><use href="#${ok ? 'i-check' : 'i-alert'}"></use></svg><p><b>Dolor general ${fmt(dm.media)}: ${ok ? 'por debajo de tu límite de 4. Puedes progresar.' : 'por encima de tu límite de 4.'}</b>${extra.length ? ' Ojo: ' + extra.join('; ') + '.' : ''}</p>`;
    } else rule.hidden = true;

    const ult = F.dolor.slice().sort((a, b) => a.fecha.localeCompare(b.fecha)).slice(-14);
    if (ult.length) lineas($('#chart-daily'), ult.map(d => d.dolor), { max: 10, limite: 4, ticks: [0, 5, 10], etiquetas: ult.map((d, i) => i === 0 || i === ult.length - 1 ? d.fecha.slice(8) + '/' + d.fecha.slice(5, 7) : '') });
    else vacio($('#chart-daily'), 'Sin registros de dolor todavía');
    graficaDificultad($('#chart-dif'), F.sesiones.slice().sort((a, b) => a.fecha.localeCompare(b.fecha)), 'Aún no ha puntuado la dificultad de ninguna sesión');
  }

  /* ---------- Preparar la semana siguiente ---------- */
  let plan = [], destino = 1;
  let editando = null;   // semana ya publicada que se está corrigiendo (null = preparar la siguiente)
  const base = r => ({ series: r.series, valor: r.valor, unidad: r.unidad, kg: r.kg, tempo: r.tempo, descanso: r.descanso });
  const videoDe = nombre => { const k = String(nombre || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    return (CFG.biblioteca.find(b => String(b.nombre || '').replace(/\.[a-z0-9]{2,4}$/i, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() === k) || {}).video || ''; };
  /** Corregir una semana ya publicada: ejercicios, dosis, días y mensaje. Al guardar no se avisa al paciente. */
  function editarSemana(s) {
    editando = s; destino = s;
    plan = deSemana(F.prescripcion, s).map(r => ({ id: r.id, dia: r.dia, tipo: r.tipo, ejercicio: r.ejercicio, indicacion: r.indicacion, video: r.video || videoDe(r.ejercicio),
      cardio: r.cardio ? JSON.parse(JSON.stringify(r.cardio)) : (r.tipo === 'cardio' ? null : null),
      base: base(r), vals: r.tipo === 'cardio' ? {} : base(r), auto: null, accion: 'editar', stats: 'publicada', dolor: null }));
    $('#prep-title').textContent = `Editando la semana ${s} · ya publicada`;
    $('#from-tpl').hidden = true; $('#edit-cancel').hidden = false;
    $('#edit-aviso').hidden = false;
    $('#edit-aviso').textContent = 'Cambia lo que necesites: ejercicios, series, el día de cada ejercicio o los días de la semana. Lo que ya haya apuntado el paciente se conserva. No se le avisa.';
    $('#note').value = (F.mensajes || []).find(m => m.semana === s)?.texto || '';
    cargarFases(s);
    tiraEstado = window.RCDSemanas.estadoTira(F, s, sesionesPlan()); tiraSesiones = '';
    pintarRevision(); pintarTira(); pintarPlan();
    $('#prep-title').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  $('#edit-cancel').addEventListener('click', () => { editando = null; prepararPlan(); pintarRevision(); });

  /* ---------- Fases del paciente (debajo del mensaje): se ven igual cada semana y Dani las cambia si hace falta ---------- */
  let FE = null;   // { fases: [{nombre, de, a}], actual, abierto }
  function cargarFases(semana) {
    const t = plantillaDe(F.paciente), FP = window.RCDUI.fasesPaciente(F.paciente, t, semana);
    FE = { fases: FP.fases.map(f => ({ nombre: f.nombre, de: f.de, a: f.a })), actual: FP.actual, abierto: false, cambiadas: false };
    pintarFasesEdit();
  }
  function pintarFasesEdit() {
    const box = $('#fases-edit'); if (!box || !FE) return;
    const quien = esc(F.paciente.nombre.split(' ')[0]);
    const total = Math.max(1, FE.fases.reduce((t, f) => t + (f.a - f.de + 1), 0));
    box.innerHTML = `
      <div class="fe-cab"><span class="sec-title">Fases de ${quien}</span><span class="mute">${FE.fases.length ? 'Toca la fase en la que está' : 'Sin fases'}</span></div>
      ${FE.fases.length ? `<div class="phases fe-barra" role="radiogroup" aria-label="Fase en la que está ${quien}">${FE.fases.map((f, i) => `<button type="button" role="radio" aria-checked="${i === FE.actual}" class="ph ${i < FE.actual ? 'done' : i === FE.actual ? 'now' : ''}" data-fase="${i}" style="flex-basis:${(f.a - f.de + 1) / total * 100}%"><i></i><b>${esc(f.nombre)}</b><span>S${f.de}${f.a > f.de ? '–' + f.a : ''}</span></button>`).join('')}</div>
        <p class="fe-txt">Esta semana: fase <b class="text-coral">${esc(FE.fases[FE.actual]?.nombre || '')}</b>${FE.cambiadas ? ' · <span class="mute">cambiada, se guarda al publicar</span>' : ''}</p>` : ''}
      <details class="fe-ajustar" ${FE.abierto ? 'open' : ''}><summary>Ajustar fases y semanas</summary>
        <div class="fe-filas">${FE.fases.map((f, i) => `<div class="fe-fila">
          <label>Fase<input type="text" maxlength="40" data-fe="${i}" data-k="nombre" value="${esc(f.nombre)}"></label>
          <label>De la semana<input type="number" min="1" max="60" inputmode="numeric" data-fe="${i}" data-k="de" value="${f.de}"></label>
          <label>a la<input type="number" min="1" max="60" inputmode="numeric" data-fe="${i}" data-k="a" value="${f.a}"></label>
          <button class="quitar" type="button" data-fe-quitar="${i}">Quitar</button></div>`).join('')}</div>
        <div class="fe-acts"><button class="mt-add" type="button" id="fe-add">+ Añadir fase</button>${plantillaDe(F.paciente) ? '<button class="mt-add" type="button" id="fe-plantilla">Volver a las de la plantilla</button>' : ''}</div>
      </details>`;
    const marca = () => { FE.cambiadas = true; };
    $$('[data-fase]', box).forEach(b => b.addEventListener('click', () => { FE.actual = Number(b.dataset.fase); marca(); pintarFasesEdit(); }));
    $('.fe-ajustar', box).addEventListener('toggle', e => { FE.abierto = e.target.open; });
    $$('[data-fe]', box).forEach(inp => inp.addEventListener('change', () => {
      const f = FE.fases[inp.dataset.fe], k = inp.dataset.k;
      if (k === 'nombre') f.nombre = inp.value.trim() || 'Fase';
      else { f[k] = Math.max(1, Math.min(60, Math.round(Number(inp.value) || 1))); if (f.a < f.de) { if (k === 'de') f.a = f.de; else f.de = f.a; } }
      marca(); setTimeout(pintarFasesEdit);
    }));
    $$('[data-fe-quitar]', box).forEach(b => b.addEventListener('click', () => {
      const i = Number(b.dataset.feQuitar); FE.fases.splice(i, 1);
      if (FE.actual >= FE.fases.length) FE.actual = Math.max(0, FE.fases.length - 1); else if (i < FE.actual) FE.actual--;
      marca(); pintarFasesEdit();
    }));
    $('#fe-add', box).addEventListener('click', () => {
      const ult = FE.fases[FE.fases.length - 1], de = ult ? ult.a + 1 : 1;
      FE.fases.push({ nombre: 'Nueva fase', de, a: de }); marca(); pintarFasesEdit();
      const ins = $$('[data-k="nombre"]', box); ins[ins.length - 1]?.select();
    });
    $('#fe-plantilla', box)?.addEventListener('click', () => {
      const t = plantillaDe(F.paciente); FE.fases = t.fases.map(f => ({ nombre: f.nombre, de: f.de, a: f.a }));
      const i = FE.fases.findIndex(f => destino >= f.de && destino <= f.a); FE.actual = i < 0 ? 0 : i; marca(); pintarFasesEdit();
    });
  }

  function prepararPlan() {
    editando = null; $('#edit-cancel').hidden = true; $('#edit-aviso').hidden = true;
    const actual = deSemana(F.prescripcion, F.semana);
    destino = actual.length ? F.semana + 1 : F.semana;
    const t = plantillaDe(F.paciente);
    $('#prep-title').textContent = actual.length ? `Preparar semana ${destino} · desde la ${F.semana}` : `Preparar la semana ${destino}`;
    $('#from-tpl').hidden = !t; $('#from-tpl').textContent = `Usar ejercicios de la semana ${destino} de «${t?.corto ?? ''}»`;
    plan = actual.map(r => {
      const ej = F.ejercicios.filter(x => x.prescripcionId === r.id), se = F.series.filter(x => x.prescripcionId === r.id);
      const dol = ej.filter(x => x.dolor !== '' && x.dolor != null).map(x => Number(x.dolor));
      return { id: r.id, dia: r.dia, tipo: r.tipo, ejercicio: r.ejercicio, indicacion: r.indicacion, video: r.video || videoDe(r.ejercicio), cardio: r.cardio ? JSON.parse(JSON.stringify(r.cardio)) : null,
        base: base(r), vals: null, auto: null, accion: null,
        stats: r.tipo === 'cardio' ? `${ej.length ? 'hecho' : 'sin registrar'}${ej[0]?.distancia ? ' · ' + fmt(ej[0].distancia) + ' km' : ''}` : `${se.filter(x => x.hecha).length}/${(Number(r.series) || 0) * Math.max(1, new Set(ej.map(x => x.fecha)).size)} series`,
        dolor: dol.length ? Math.max(...dol) : null };
    });
    if (!plan.length && t) usarPlantilla(true);
    tiraEstado = window.RCDSemanas.estadoTira(F, destino, sesionesPlan());
    cargarFases(destino);
    $('#note').value = mensajeSugerido();
    pintarPlan();
  }
  /* Días de entrenar de la semana que se prepara (tira L–D) */
  let tiraEstado = null, tiraSesiones = '';
  const sesionesPlan = () => [...new Set(plan.map(r => r.dia))].sort((a, b) => a - b);
  function pintarTira() {
    const ses = sesionesPlan();
    if (tiraEstado.orden.length > ses.length) tiraEstado.orden = tiraEstado.orden.slice(0, ses.length);
    if (ses.length && !tiraEstado.orden.length) tiraEstado = window.RCDSemanas.estadoTira(F, destino, ses);
    tiraSesiones = ses.join(',');
    window.RCDSemanas.tira($('#plan-dias'), F, destino, tiraEstado, ses, () => contar(true));
  }
  function semanaPlantilla(t, n) {
    for (let k = Math.min(n, Math.max(0, ...t.plan.map(x => x.n))); k >= 1; k--) { const w = t.plan.find(x => x.n === k); if (w && w.dias) return w; }
    return null;
  }
  function usarPlantilla(silencio) {
    const t = plantillaDe(F.paciente); if (!t) return;
    const w = semanaPlantilla(t, destino); if (!w) return;
    const previos = Object.fromEntries(plan.map(r => [r.ejercicio, r]));
    plan = [];
    w.dias.forEach((dia, i) => dia.forEach(nombre => {
      const p = previos[nombre];
      plan.push(p ? { ...p, dia: i + 1 } : { id: null, dia: i + 1, tipo: 'fuerza', ejercicio: nombre, indicacion: '', video: videoDe(nombre), base: null,
        vals: { series: '', valor: '', unidad: 'reps', kg: '', tempo: '', descanso: '' }, auto: null, accion: 'nuevo', stats: 'nuevo', dolor: null });
    }));
    if (w.cardio) plan.push({ id: null, dia: w.dias.length, tipo: 'cardio', ejercicio: 'Cardio', indicacion: w.cardio, video: '', base: null, vals: {}, auto: null, accion: 'nuevo', stats: 'nuevo', dolor: null });
    if (!silencio) toast(`Cargados los ejercicios de la semana ${w.n} de la plantilla${w.n !== destino ? ' (la ' + destino + ' es de progresión)' : ''}`);
    pintarPlan();
  }
  $('#from-tpl').addEventListener('click', () => usarPlantilla(false));

  function proponer(r, a) {
    const v = { ...r.base };
    const s = r.unidad === 's' || v.unidad === 's';
    if (a === 'reps') v.valor = String((parseFloat(v.valor) || 0) + (s ? 15 : 2));
    if (a === 'tut') v.tempo = !v.tempo || v.tempo === '—' ? '4-2-4' : v.tempo.split('-').map(n => (+n || 0) + 1).join('-');
    if (a === 'kg') v.kg = (Number(v.kg) || 0) + (s ? 5 : 2.5);
    if (a === 'down') { v.kg = Math.max(0, (Number(v.kg) || 0) - 2.5); v.valor = String(Math.max(1, (parseFloat(v.valor) || 0) - (s ? 15 : 2))); }
    return v;
  }
  const dosis = v => !v ? '' : [v.series && v.valor ? `${v.series} × ${v.valor}${v.unidad === 's' ? ' s' : ' reps'}` : '', +v.kg ? `+${fmt(v.kg)} kg` : '', v.tempo || ''].filter(Boolean).join(' · ') || 'sin dosis';
  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const ACC = { keep: 'Mantener', reps: '+ Reps', tut: '+ Tiempo bajo tensión', kg: '+ Peso', down: 'Bajar' };
  function lineaDosis(r) {
    if (r.tipo === 'cardio') return `<span>${esc(resumenCardio(r.cardio) || r.indicacion || 'Cardio')}</span>`;
    if (!r.base) return `<span class="new">${esc(dosis(r.vals))}</span>`;
    if (!r.vals || igual(r.vals, r.base)) return `<span>${esc(dosis(r.base))}</span>${r.accion ? '<span class="mute">sin cambios</span>' : ''}`;
    return `<span class="old">${esc(dosis(r.base))}</span><span>→</span><span class="new">${esc(dosis(r.vals))}</span>${r.auto && !igual(r.vals, r.auto) ? '<span class="handed">ajustado a mano</span>' : ''}`;
  }
  function pintarPlan() {
    const cont = $('#rx-list');
    if (!plan.length) { cont.innerHTML = '<p class="vacio">No hay ejercicios. Usa la plantilla o añádelos abajo.</p>'; contar(); return; }
    const orden = plan.map((r, i) => ({ r, i })).sort((a, b) => a.r.dia - b.r.dia);
    const tarjeta = ({ r, i }) => {
      const campos = r.tipo === 'cardio' ? formCardio(r, i) : `<div class="edit" style="grid-template-columns:repeat(6, minmax(0, 1fr))">
          ${[['series', 'Series', 'number'], ['valor', r.vals?.unidad === 's' ? 'Segundos' : 'Reps', 'number'], ['kg', 'Kg extra', 'number'], ['tempo', 'Tempo', 'text'], ['descanso', 'Descanso', 'text']].map(([k, l, ty]) =>
            `<label>${l}<input data-i="${i}" data-k="${k}" type="${ty}" ${ty === 'number' ? 'inputmode="decimal" step="0.5" min="0"' : ''} value="${esc(r.vals?.[k] ?? '')}"></label>`).join('')}
          <label>Unidad<select data-i="${i}" data-k="unidad"><option value="reps" ${r.vals?.unidad !== 's' ? 'selected' : ''}>reps</option><option value="s" ${r.vals?.unidad === 's' ? 'selected' : ''}>seg</option></select></label>
        </div>`;
      const extra = r.vals || r.tipo === 'cardio' ? `<div class="rx-extra">
          <label>${r.tipo === 'cardio' ? 'Qué tiene que hacer' : 'Especificaciones para este paciente (adaptaciones)'}<input data-i="${i}" data-x="indicacion" type="text" value="${esc(r.indicacion || '')}"></label>
          <label>Vídeo (enlace de Drive)<input data-i="${i}" data-x="video" type="text" value="${esc(r.video || '')}" placeholder="https://drive.google.com/…"></label></div>` : '';
      return `<div class="rx">
        <div class="rx-top"><div><span class="tag">${r.tipo === 'cardio' ? 'Cardio' : 'Fuerza'}</span><b>${esc(r.ejercicio)}</b></div>
          ${editando ? `<label class="rx-mover">Día<select data-mover="${i}" aria-label="Día de ${esc(r.ejercicio)}">${Array.from({ length: Math.max(...sesionesPlan(), 1) + 1 }, (_, k) => k + 1).map(n => `<option value="${n}" ${n === r.dia ? 'selected' : ''}>Día ${n}</option>`).join('')}</select></label>` : ''}
          <span class="rx-stats">${esc(r.stats || '')}${r.dolor != null ? ` · dolor <span class="lvl-${nivel(r.dolor)} num">${r.dolor}</span>` : ''}</span></div>
        <div class="rx-dose" id="dose-${i}">${lineaDosis(r)}</div>
        <div class="acts" role="group" aria-label="Decisión para ${esc(r.ejercicio)}">
          ${r.base && r.tipo !== 'cardio' && !editando ? Object.entries(ACC).map(([k, l]) => `<button class="act" type="button" data-i="${i}" data-a="${k}" aria-pressed="${r.accion === k}">${l}</button>`).join('') : ''}
          ${r.tipo === 'cardio' && r.base !== undefined && r.id && !editando ? `<button class="act" type="button" data-i="${i}" data-a="keep" aria-pressed="${r.accion === 'keep'}">Mantener</button>` : ''}
          <button class="quitar" type="button" data-q="${i}">Quitar</button>
        </div>
        ${r.tipo === 'cardio' || r.vals ? campos : ''}${extra}
      </div>`;
    };
    // Agrupados por día de entrenamiento: cabecera grande «Día N» y sus ejercicios debajo
    cont.innerHTML = sesionesPlan().map(d => {
      const del = orden.filter(x => x.r.dia === d);
      return `<section class="rx-dia" aria-label="Día ${d}">
        <header class="rx-dia-h"><h3>Día ${d}</h3><span class="rx-dia-cuando" data-dia="${d}"></span><span class="rx-dia-n">${del.length} ejercicio${del.length === 1 ? '' : 's'}</span></header>
        <div class="rx-dia-lista">${del.map(tarjeta).join('')}</div>
        <form class="rx-dia-add" data-dia="${d}"><label class="sr" for="add-${d}">Añadir ejercicio al día ${d}</label><input id="add-${d}" type="text" list="lib-names" placeholder="+ Añadir ejercicio al día ${d}…" autocomplete="off"><button class="btn btn-ghost" type="submit">Añadir</button></form></section>`;
    }).join('');
    $$('#rx-list .act').forEach(b => b.addEventListener('click', () => {
      const r = plan[b.dataset.i]; r.accion = b.dataset.a;
      if (r.tipo === 'cardio') { r.vals = {}; } else { r.auto = proponer(r, r.accion); r.vals = { ...r.auto }; }
      pintarPlan();
    }));
    $$('#rx-list .quitar').forEach(b => b.addEventListener('click', () => { plan.splice(+b.dataset.q, 1); pintarPlan(); }));
    $$('#rx-list .edit input, #rx-list .edit select').forEach(inp => inp.addEventListener('input', () => {
      const r = plan[inp.dataset.i]; r.vals[inp.dataset.k] = inp.type === 'number' ? (inp.value === '' ? '' : Number(inp.value)) : inp.value;
      if (!r.accion) r.accion = 'editar';
      $('#dose-' + inp.dataset.i).innerHTML = lineaDosis(r); contar();
    }));
    $$('#rx-list .rx-extra input').forEach(inp => inp.addEventListener('input', () => { plan[inp.dataset.i][inp.dataset.x] = inp.value; }));
    engancharCardio();
    $$('#rx-list [data-mover]').forEach(sel => sel.addEventListener('change', () => { plan[sel.dataset.mover].dia = Number(sel.value); setTimeout(pintarPlan); }));
    $$('#rx-list .rx-dia-add').forEach(f => f.addEventListener('submit', e => {
      e.preventDefault(); const inp = f.querySelector('input');
      if (anadirEjercicio(inp.value, Number(f.dataset.dia))) $('#add-' + f.dataset.dia)?.focus();
    }));
    contar();
  }
  function contar(desdeTira) {
    if (tiraEstado && !desdeTira && sesionesPlan().join(',') !== tiraSesiones) pintarTira();   // cambió el nº de sesiones
    const pend = plan.filter(r => !r.accion).length, mano = plan.filter(r => r.auto && r.vals && !igual(r.vals, r.auto)).length;
    const v = r => r.vals || r.base || {};
    const sinDosis = plan.filter(r => r.tipo !== 'cardio' && (!Number(v(r).series) || !String(v(r).valor ?? '').trim())).length;
    $('#decisions').textContent = !plan.length ? '' : sinDosis ? `Faltan series y reps en ${sinDosis} ejercicio${sinDosis > 1 ? 's' : ''}.`
      : editando ? `${plan.length} ejercicio${plan.length > 1 ? 's' : ''} · al guardar se sustituye la semana ${editando} tal cual la ves aquí`
      : `${plan.length - pend} de ${plan.length} decididos${mano ? ` · ${mano} ajustado${mano > 1 ? 's' : ''} a mano` : ''} · se guarda la propuesta y tu ajuste para aprender tu criterio`;
    const sinDias = plan.length && tiraEstado && !window.RCDSemanas.paraPublicar(tiraEstado, sesionesPlan());
    if (sinDias && !sinDosis) $('#decisions').textContent = 'Marca los días de entrenamiento de la semana (arriba).';
    $('#publish').disabled = !plan.length || pend > 0 || sinDosis > 0 || !!sinDias;
    $('#publish').textContent = editando ? `Guardar cambios de la semana ${destino}` : `Publicar semana ${destino}`;
    pintarCuandoDias();
  }
  /** En la cabecera de cada día, qué día de la semana le toca según la tira L–D. */
  function pintarCuandoDias() {
    const ses = sesionesPlan(), L = window.RCDSemanas.LARGOS;
    $$('#rx-list .rx-dia-cuando').forEach(el => {
      const pos = ses.indexOf(Number(el.dataset.dia)), d = tiraEstado && tiraEstado.orden[pos];
      if (d == null || !tiraEstado.inicio) { el.textContent = ''; return; }
      const f = new Date(tiraEstado.inicio + 'T12:00:00'); f.setDate(f.getDate() + d);
      el.textContent = L[d] + ' ' + f.getDate();
    });
  }
  /** Añade un ejercicio a un día. Correr, rodaje, series de carrera, bici… entran como cardio. */
  function anadirEjercicio(texto, d) {
    const nombre = String(texto || '').trim(); if (!nombre) return false;
    const cardio = /correr|carrera|cardio|bici|trote|caminar|rodaje|tirada|run/i.test(nombre);
    plan.push({ id: null, dia: d, tipo: cardio ? 'cardio' : 'fuerza', ejercicio: nombre, indicacion: '', video: videoDe(nombre), base: null, cardio: cardio ? { modo: 'tirada', ritmo: '', objetivo: '' } : null,
      vals: cardio ? {} : { series: '', valor: '', unidad: 'reps', kg: '', tempo: '', descanso: '' }, auto: null, accion: 'nuevo', stats: 'nuevo', dolor: null });
    pintarPlan(); return true;
  }
  $('#add-ex').addEventListener('click', () => { if (anadirEjercicio($('#add-name').value, +$('#add-day').value)) $('#add-name').value = ''; });

  /* ---------- Cardio: por series (ritmo 1 y 2 de cada serie) o tirada (ritmo por km), con objetivo ---------- */
  function resumenCardio(c) {
    if (!c) return '';
    if (c.modo === 'series') {
      const s = c.series || [], r = s[0] ? [s[0].r1, s[0].r2].filter(Boolean).join(' / ') : '';
      return [s.length ? `${s.length} series` : 'Series', r ? r + ' min/km' : '', c.objetivo].filter(Boolean).join(' · ');
    }
    return ['Tirada', c.ritmo ? c.ritmo + ' min/km' : '', c.objetivo].filter(Boolean).join(' · ');
  }
  function formCardio(r, i) {
    const c = r.cardio || (r.cardio = { modo: 'tirada', ritmo: '', objetivo: '' });
    const ritmo = (k, v, etiqueta, j = '') => `<label>${j !== '' && j > 0 ? `<span class="sr">${etiqueta}, serie ${j + 1}</span>` : etiqueta}<input data-ci="${i}" data-ck="${k}" ${j !== '' ? `data-cj="${j}"` : ''} type="text" inputmode="numeric" placeholder="5:30" maxlength="12" value="${esc(v || '')}"></label>`;
    const filas = c.modo === 'series' ? (c.series || []).map((s, j) => `<div class="cardio-serie"><span class="num">Serie ${j + 1}</span>${ritmo('r1', s.r1, 'Ritmo 1 (min/km)', j)}${ritmo('r2', s.r2, 'Ritmo 2 (min/km)', j)}</div>`).join('') : '';
    return `<div class="cardio-edit">
      <div class="chips" role="group" aria-label="Tipo de cardio"><button class="chip" type="button" data-cmodo="series" data-ci="${i}" aria-pressed="${c.modo === 'series'}">Series</button><button class="chip" type="button" data-cmodo="tirada" data-ci="${i}" aria-pressed="${c.modo === 'tirada'}">Tirada</button></div>
      ${c.modo === 'series'
        ? `<div class="cardio-fila"><label>Nº de series<input data-ci="${i}" data-cn="1" type="number" inputmode="numeric" min="1" max="30" value="${(c.series || []).length || ''}"></label><label>Objetivo<input data-ci="${i}" data-ck="objetivo" type="text" maxlength="120" placeholder="Ej.: 6 × 400 m" value="${esc(c.objetivo || '')}"></label></div>${filas}`
        : `<div class="cardio-fila">${ritmo('ritmo', c.ritmo, 'Ritmo (min/km)')}<label>Objetivo<input data-ci="${i}" data-ck="objetivo" type="text" maxlength="120" placeholder="Ej.: 5 km o 30 min" value="${esc(c.objetivo || '')}"></label></div>`}
    </div>`;
  }
  function engancharCardio() {
    $$('#rx-list [data-cmodo]').forEach(b => b.addEventListener('click', () => {
      const r = plan[b.dataset.ci], c = r.cardio || {};
      r.cardio = b.dataset.cmodo === 'series' ? { modo: 'series', series: c.series?.length ? c.series : [{ r1: '', r2: '' }], objetivo: c.objetivo || '' } : { modo: 'tirada', ritmo: c.ritmo || '', objetivo: c.objetivo || '' };
      if (!r.accion) r.accion = 'editar';
      pintarPlan();
    }));
    $$('#rx-list [data-cn]').forEach(inp => inp.addEventListener('change', () => {
      const r = plan[inp.dataset.ci], n = Math.max(1, Math.min(30, Math.round(Number(inp.value) || 1))), s = r.cardio.series || [];
      r.cardio.series = Array.from({ length: n }, (_, j) => s[j] || { r1: s[j - 1]?.r1 || '', r2: s[j - 1]?.r2 || '' });   // las nuevas copian el ritmo de la anterior
      if (!r.accion) r.accion = 'editar';
      setTimeout(pintarPlan);   // fuera del «change»: puede saltar al perder el foco mientras se repinta la lista
    }));
    $$('#rx-list [data-ck]').forEach(inp => inp.addEventListener('input', () => {
      const r = plan[inp.dataset.ci], k = inp.dataset.ck;
      if (inp.dataset.cj !== undefined) {
        const j = +inp.dataset.cj, viejo = r.cardio.series[j][k];
        r.cardio.series[j][k] = inp.value.trim();
        for (let m = j + 1; m < r.cardio.series.length && (r.cardio.series[m][k] === '' || r.cardio.series[m][k] === viejo); m++) {
          r.cardio.series[m][k] = r.cardio.series[j][k];
          const o = $(`#rx-list [data-ci="${inp.dataset.ci}"][data-ck="${k}"][data-cj="${m}"]`); if (o) o.value = r.cardio.series[m][k];
        }
      } else r.cardio[k] = inp.value.trim();
      if (!r.accion) r.accion = 'editar';
      $('#dose-' + inp.dataset.ci).innerHTML = lineaDosis(r); contar();
    }));
  }

  function mensajeSugerido() {
    const p = F.paciente, total = p.semanas, rest = total - destino + 1, dm = F.progreso.dolor.find(d => d.semana === F.semana);
    // La fase de la semana que se va a publicar (de su plantilla): el mensaje cuenta en qué nos centramos
    const t = plantillaDe(p), FPm = window.RCDUI.fasesPaciente(p, t, destino), fase = FPm.fases[FPm.actual];
    const id = destino === 1 ? 'primera' : destino === total ? 'ultima' : rest <= 3 ? 'semanal-final' : fase && fase.de === destino ? 'fase-nueva' : destino <= 4 ? 'semanal-inicio' : 'semanal-medio';
    const m = D.mensajes.find(x => x.id === id);
    const meses = Math.floor(F.semana / 4);
    const vars = { nombre: p.nombre.split(' ')[0], semana: F.semana, semana_siguiente: destino, semanas_restantes: rest, dolor_medio: dm ? fmt(dm.media) : '—', meses: meses === 1 ? '1 mes' : meses + ' meses', cuestionario: p.cuestionario || '', fase: fase ? fase.nombre.toLowerCase() : 'tu plan', objetivo: fase?.objetivo || 'seguir progresando sin que el dolor pase de 4/10' };
    return m.texto.replace(/\{(\w+)\}/g, (x, k) => vars[k] ?? x);
  }

  $('#publish').addEventListener('click', async () => {
    const btn = $('#publish'); btn.disabled = true; btn.textContent = 'Publicando…';
    const dmSem = F.progreso.dolor.find(d => d.semana === F.semana)?.media ?? '';
    const ejercicios = plan.slice().sort((a, b) => a.dia - b.dia).map(r => {
      const v = r.tipo === 'cardio' ? {} : (r.vals || r.base || {});
      return { id: editando ? r.id : null, dia: r.dia, tipo: r.tipo, ejercicio: r.ejercicio, series: v.series, valor: v.valor, unidad: v.unidad, kg: v.kg, tempo: v.tempo, descanso: v.descanso, indicacion: r.indicacion, video: r.video, cardio: r.tipo === 'cardio' ? r.cardio : null };
    });
    const decisiones = editando ? [] : plan.filter(r => r.id).map(r => ({ prescripcionId: r.id, ejercicio: r.ejercicio, accion: r.accion, propuesta: r.auto || r.base || {}, final: r.vals || r.base || {}, dolorMedio: dmSem }));
    try {
      const dias = window.RCDSemanas.paraPublicar(tiraEstado, sesionesPlan()) || {};
      const corrige = editando;
      const r = await api('publicarSemana', { pacienteId: F.paciente.id, semana: destino, ejercicios, decisiones, mensaje: $('#note').value.trim(), avisar: !corrige, inicio: dias.inicio, dias: dias.dias,
        fases: FE ? FE.fases : undefined, faseActual: FE ? FE.actual : undefined });
      const quien = F.paciente.nombre.split(' ')[0];
      if (corrige) toast(`Semana ${destino} corregida · ${quien} la verá cambiada al abrir su app`);
      else toast(`Semana ${destino} publicada · ${r.aviso === 'notificacion' ? quien + ' recibirá una notificación en el móvil' : r.aviso === 'email' ? quien + ' recibirá un email' : 'la verá al abrir su app'}`);
      // Guarda en la biblioteca los vídeos nuevos para la próxima vez
      const nuevos = plan.filter(r => r.video && r.video !== videoDe(r.ejercicio));
      for (const r of nuevos) { try { CFG.biblioteca = (await api('guardarBiblioteca', { nombre: r.ejercicio, video: r.video })).biblioteca; } catch { } }
      semVer = corrige || null; editando = null; await Promise.all([recargarLateral(), abrir(F.paciente.id)]);
    } catch (e) { toast(e.message); btn.disabled = false; btn.textContent = editando ? `Guardar cambios de la semana ${destino}` : `Publicar semana ${destino}`; }
  });

  /* ---------- Registros ---------- */
  function pintarRegistros() {
    window.RCDSemanas.registros($('#log'), F, s => { semVer = s; $('.tab[data-pane="review"]').click(); pintarRevision(); $('#main').scrollTop = 0; });
    const dfmt = f => new Date(f + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
    // Cada cuestionario se abre para ver pregunta por pregunta: su respuesta, los puntos y el cambio respecto al anterior del mismo tipo
    let visto = false;
    const orden = F.cuestionarios.slice().sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
    $('#cuest').innerHTML = orden.length ? orden.map((c, k) => [c, k]).reverse().map(([c, k]) => {
      const prev = orden.slice(0, k).filter(x => x.tipo === c.tipo).pop();
      const C = D.cuestionarios?.[c.tipo], det = C && Array.isArray(c.respuestas) && c.respuestas.length ? detalleCuestionario(C, c.respuestas, prev?.respuestas) : '';
      const dif = prev ? c.puntuacion - prev.puntuacion : null;
      const cab = `<span class="d">${dfmt(c.fecha)}</span><div><b>${esc(c.tipo)}</b><p class="mute">Semana ${c.semana}${dif != null ? ` · <span class="${dif >= 0 ? 'lvl-ok' : 'lvl-high'}">${dif >= 0 ? '+' : ''}${dif} vs semana ${prev.semana}</span>` : ''}</p></div><span class="v">${c.puntuacion}${C ? `<small class="mute">/${C.max}</small>` : ''}</span>`;
      return det ? `<details class="cq"><summary class="log-item">${cab}</summary>${det}</details>` : `<div class="log-item">${cab}</div>`;
    }).join('') : '<p class="mute">Aún no ha hecho ningún cuestionario.</p>';
    $$('#cuest details').forEach(d => d.addEventListener('toggle', () => { if (d.open && !visto) { visto = true; api('cuestionarioVisto', { pacienteId: F.paciente.id }).then(() => recargarLateral()).catch(() => {}); } }));
  }

  /** Desde «Por revisar»: abre Registros con el último cuestionario desplegado y lo da por visto. */
  function abrirCuestionario(pid) {
    $('.tab[data-pane="log"]')?.click();
    const d = $('#cuest details'); if (d) { d.open = true; requestAnimationFrame(() => d.scrollIntoView({ block: 'start', behavior: 'smooth' })); }
    api('cuestionarioVisto', { pacienteId: pid }).then(() => recargarLateral()).catch(() => {});
  }

  /** Respuestas de un cuestionario, pregunta por pregunta (texto de la respuesta y puntos), con la del anterior al lado. */
  function detalleCuestionario(C, R, P) {
    const resp = (it, r) => {
      if (r == null || r === '') return { t: 'Sin responder', p: null };
      if (it.tipo === 'escala') return { t: `${r} de 10`, p: Number(r) };
      if (it.tipo === 'opciones') { const o = it.opciones[r]; return o ? { t: o[0], p: o[1] } : { t: '—', p: null }; }
      if (it.tipo === 'rama') { const b = it.ramas.find(x => x.id === r.rama); return b ? { t: `${b.id} · ${(it.tiempos || [])[r.i] ?? ''}`, p: r.i != null ? b.puntos[r.i] : null } : { t: '—', p: null }; }
      return { t: String(r), p: null };
    };
    return `<ol class="cq-lista">${C.items.map((it, i) => {
      const a = resp(it, R[i]), b = P ? resp(it, P[i]) : null, d = b && a.p != null && b.p != null ? a.p - b.p : null;
      return `<li><p>${esc(it.q)}</p><p class="cq-r"><b>${esc(a.t)}</b>${a.p != null && it.tipo !== 'escala' ? ` <span class="mute">· ${a.p} pts</span>` : ''}${d ? ` <span class="${d > 0 ? 'lvl-ok' : 'lvl-high'}">${d > 0 ? '+' : ''}${d}</span>` : ''}${b ? `<span class="mute cq-ant">antes: ${esc(b.t)}</span>` : ''}</p></li>`;
    }).join('')}</ol>`;
  }

  /* ---------- Alta ---------- */
  const barraFases = FP => `<div class="phases" role="img" aria-label="Fases del tratamiento">${FP.fases.map((f, i) => {
    const st = i < FP.actual ? 'done' : i === FP.actual ? 'now' : '';
    return `<div class="ph ${st}" style="flex-basis:${(f.a - f.de + 1) / FP.total * 100}%"><i></i><b>${esc(f.nombre)}</b><span>S${f.de}${f.a > f.de ? '–' + f.a : ''}</span></div>`;
  }).join('')}</div>`;
  function pintarAlta() {
    const t = plantillaDe(F.paciente), A = F.alta, todas = A.length && A.every(a => a.superada);
    $('#alta').innerHTML = `
      ${(() => { const FP = window.RCDUI.fasesPaciente(F.paciente, t, F.semana); return FP.fases.length ? `<div class="card" style="display:grid;gap:12px"><p class="sec-title">${esc(t?.nombre || 'Fases')} · semana ${F.semana} de ${F.paciente.semanas}</p>${barraFases(FP)}<p class="mute">Las fases se ajustan al preparar cada semana, debajo del mensaje.</p></div>` : ''; })()}
      <div class="card"><p class="mute" style="margin-bottom:10px">${esc(F.paciente.nombre.split(' ')[0])} ve esta lista en su app. Apunta el resultado y márcala cuando la supere.</p>
        <div class="alta-rows">${A.length ? A.map(a => `<div class="alta-row">
          <div><b>${esc(a.prueba)}</b><p class="mute">Criterio: ${esc(a.criterio)}</p><div class="pedir-alta" data-pedir-box="${a.id}"></div></div>
          <label class="sr" for="ar-${a.id}">Resultado</label><input type="text" id="ar-${a.id}" placeholder="Resultado" value="${esc(a.resultado || '')}">
          <button class="act" type="button" data-id="${a.id}" aria-pressed="${a.superada}">${a.superada ? 'Superada' : 'Marcar superada'}</button></div>`).join('') : '<p class="mute">Este paciente no tiene pruebas de alta.</p>'}</div></div>
      <button class="btn btn-primary" type="button" id="give-alta" ${todas && F.paciente.estado !== 'alta' ? '' : 'disabled'}>${F.paciente.estado === 'alta' ? 'Ya está de alta' : 'Dar el alta'}</button>
      <p class="mute">${A.filter(a => a.superada).length} de ${A.length} pruebas superadas.</p>
      ${F.paciente.estado === 'baja' ? `<div class="card baja"><p class="sec-title">De baja desde el ${esc(fechaLarga(F.paciente.fechaSalida))}</p><p><b>${esc(F.paciente.motivoBaja || 'Sin motivo apuntado')}</b>${F.paciente.notaBaja ? ' · ' + esc(F.paciente.notaBaja) : ''}</p></div>`
        : F.paciente.estado !== 'alta' ? `<details class="card baja"><summary>¿Deja el tratamiento sin el alta? Dar de baja</summary>
        <div class="baja-body"><div class="hc-lab">Motivo de la baja<div class="chipline" role="group" aria-label="Motivo de la baja">${MOTIVOS_BAJA.map(m => `<button class="chip" type="button" data-motivo="${esc(m)}" aria-pressed="false">${esc(m)}</button>`).join('')}</div></div>
        <label class="hc-lab" for="baja-nota">Nota (opcional)<textarea class="hc-in" id="baja-nota" rows="2" maxlength="500" placeholder="Algo más que quieras recordar…"></textarea></label>
        <p class="mute">Se le cierra el acceso a la app, como con el alta. Sus datos y pagos se quedan guardados.</p>
        <button class="btn btn-ghost peligro" type="button" id="give-baja">Dar de baja</button></div></details>` : ''}`;
    $$('#alta [data-pedir-box]').forEach(box => window.RCDVideosPanel.pedirPrueba(box, F, A.find(x => x.id === box.dataset.pedirBox), api, r => { F.alta = r.alta; F.videos = r.videos; pintarAlta(); recargarLateral().catch(() => {}); }));
    $$('#alta [data-id]').forEach(b => b.addEventListener('click', async () => {
      const a = A.find(x => x.id === b.dataset.id); const nuevo = !a.superada; b.disabled = true;
      try { await api('guardarAlta', { id: a.id, resultado: $('#ar-' + a.id).value, superada: nuevo }); a.superada = nuevo; a.resultado = $('#ar-' + a.id).value; pintarAlta(); }
      catch (e) { toast(e.message); b.disabled = false; }
    }));
    let motivoBaja = '';
    $$('#alta [data-motivo]').forEach(b => b.addEventListener('click', () => { motivoBaja = b.dataset.motivo; $$('#alta [data-motivo]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); }));
    $('#give-baja')?.addEventListener('click', async () => {
      if (!motivoBaja) { toast('Elige el motivo de la baja'); return; }
      if (!confirm(`¿Dar de baja a ${F.paciente.nombre}? Se le cerrará el acceso a la app.`)) return;
      try { await api('darBaja', { pacienteId: F.paciente.id, motivo: motivoBaja, nota: $('#baja-nota').value.trim() }); toast('Baja registrada'); await Promise.all([recargarLateral(), abrir(F.paciente.id)]); } catch (e) { toast(e.message); }
    });
    $('#give-alta').addEventListener('click', async () => {
      try { await api('darAlta', { pacienteId: F.paciente.id }); toast('Alta registrada'); await Promise.all([recargarLateral(), abrir(F.paciente.id)]); } catch (e) { toast(e.message); }
    });
  }

  const MOTIVOS_BAJA = ['Precio', 'Falta de tiempo', 'Mejoró y lo deja', 'Otra lesión', 'No responde', 'Otro'];
  const fechaLarga = f => f ? new Date(f + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }) : '—';
  const finPlan = p => { const d = new Date(p.fechaInicio + 'T12:00:00'); if (isNaN(d)) return '—'; d.setDate(d.getDate() + (Number(p.semanas) || 12) * 7); return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }); };

  /* ---------- Datos del paciente ---------- */
  function pintarDatos() {
    const p = F.paciente;
    $('#datos').innerHTML = `
      <div class="two"><label class="cfg-row">Nombre<input id="d-nombre" type="text" value="${esc(p.nombre)}"></label><label class="cfg-row">Teléfono<input id="d-tel" type="text" inputmode="tel" value="${esc(p.telefono || '')}"></label></div>
      <p class="mute">Email de acceso: <b>${esc(p.email)}</b> · Empezó el ${esc(p.fechaInicio)} · <b>Su plan y su acceso terminan el ${esc(finPlan(p))}</b> · Plantilla: ${esc(plantillaDe(p)?.nombre || p.plantilla || '—')}</p>
      <p class="mute">Para renovar o ampliar su plan, sube la duración: su acceso se amplía solo.</p>
      <div class="two"><label class="cfg-row">Plan<input id="d-plan" type="text" value="${esc(p.plan || '')}"></label><label class="cfg-row">Duración (semanas)<input id="d-sem" type="number" min="1" value="${p.semanas}"></label></div>
      <div class="two"><label class="cfg-row">Canal de captación<select id="d-canal"><option value="">—</option>${Object.entries(window.RCDGestion.CANALES).map(([k, v]) => `<option value="${k}" ${p.canal === k || (k === 'otro' && p.canal && !window.RCDGestion.CANALES[p.canal]) ? 'selected' : ''}>${k === 'otro' ? 'Otro…' : v}</option>`).join('')}</select>
          <input type="text" id="d-canal-otro" maxlength="60" placeholder="¿Cuál?" value="${esc(p.canal && !window.RCDGestion.CANALES[p.canal] ? p.canal : '')}" ${p.canal === 'otro' || (p.canal && !window.RCDGestion.CANALES[p.canal]) ? '' : 'hidden'}></label>
        <label class="cfg-row">Deporte<input id="d-deporte" type="text" list="deportes" maxlength="40" value="${esc(p.deporte || '')}"></label></div>
      ${p.estado === 'baja' ? `<p class="mute">De baja desde el ${esc(fechaLarga(p.fechaSalida))} · Motivo: <b>${esc(p.motivoBaja || '—')}</b>${p.notaBaja ? ' · ' + esc(p.notaBaja) : ''}</p>` : p.estado === 'alta' && p.fechaSalida ? `<p class="mute">De alta desde el ${esc(fechaLarga(p.fechaSalida))}</p>` : ''}
      <div class="two"><label class="cfg-row">Estado<select id="d-estado">${['pendiente', 'activo', 'pausado', 'alta', 'baja', 'archivado'].filter(e => e !== 'baja' || p.estado === 'baja').map(e => `<option value="${e}" ${p.estado === e ? 'selected' : ''}>${estadoTxt(e)}</option>`).join('')}</select></label>
        <label class="cfg-row">Semana actual<input id="d-actual" type="number" min="1" value="${p.semanaActual}"></label></div>
      <div class="cfg-row frec-row"><span>Recordatorio del dolor diario <span class="mute">(solo si ese día no lo ha apuntado)</span></span><div id="d-frec"></div></div>
      <p class="mute">«Archivado» quita el acceso al paciente y lo oculta de la lista. Sus datos se quedan en tu hoja. Para una baja con motivo, usa la pestaña «Alta».</p>
      <button class="btn btn-primary" type="button" id="d-save">Guardar cambios</button>`;
    const leerFrec = window.RCDSemanas.frecuencia($('#d-frec'), p.recordatorioDolor, { general: true });
    $('#d-canal').addEventListener('change', e => { $('#d-canal-otro').hidden = e.target.value !== 'otro'; if (e.target.value === 'otro') $('#d-canal-otro').focus(); });
    $('#d-save').addEventListener('click', async () => {
      try {
        await api('editarPaciente', { pacienteId: p.id, cambios: { nombre: $('#d-nombre').value, telefono: $('#d-tel').value, canal: $('#d-canal').value === 'otro' ? ($('#d-canal-otro').value.trim() || 'otro') : $('#d-canal').value, deporte: $('#d-deporte').value.trim(), recordatorioDolor: leerFrec(), plan: $('#d-plan').value, semanas: $('#d-sem').value, estado: $('#d-estado').value, semanaActual: $('#d-actual').value } });
        toast('Datos guardados'); await recargarLateral(); if ($('#d-estado').value === 'archivado') { $('#ficha').hidden = true; $('#sin-paciente').hidden = false; } else abrir(p.id);
      } catch (e) { toast(e.message); }
    });
  }

  /* ================= Plantillas ================= */
  function pintarPlantillas(id) {
    const t = D.plantillas.find(p => p.id === id) || D.plantillas[0]; id = t.id;
    const bat = (window.RCD.videos?.BATERIAS[t.id] || []).map(x => window.RCD.videos.prueba(x)).filter(Boolean);
    $('#tpl-pick').innerHTML = D.plantillas.map(p => `<button class="chip" type="button" data-id="${p.id}" aria-pressed="${p.id === id}">${esc(p.corto)}</button>`).join('');
    $$('#tpl-pick .chip').forEach(c => c.addEventListener('click', () => pintarPlantillas(c.dataset.id)));
    const C = D.cuestionarios?.[t.cuestionario];
    $('#tpl-body').innerHTML = `
      <div class="card" style="display:grid;gap:14px">
        <div class="rx-top"><div><b style="font-size:18px">${esc(t.nombre)}</b><p class="mute">${esc(t.nota)}</p></div><span class="pill ${t.drive ? 'ok' : t.origen === 'dani' ? 'ok' : 'warnp'}">${t.drive ? 'De tu Drive' : t.origen === 'dani' ? 'Tu protocolo' : 'Propuesta · revisar'}</span></div>
        ${barraFases(t)}
        <p class="mute">Revisión mensual con el cuestionario <b>${esc(t.cuestionario)}</b>${C ? ` (${C.items.length} preguntas · ${C.texto === 'traduccion' ? 'traducción provisional' : 'preguntas de la versión española validada'})` : ''}.</p>
      </div>
      <p class="sec-title">Semanas</p><div class="hc">${t.plan.map(w => `<details ${w.n === 1 ? 'open' : ''}><summary>Semana ${w.n} <span>${esc(w.fase)}${w.progresar ? ' · progresión' : ''}${w.origen === 'propuesta' && t.origen !== 'propuesta' ? ' · <em class="prop">propuesta</em>' : ''}</span></summary>
        <div class="hc-body">${w.progresar ? `<p class="soft">↻ Se copia la semana anterior y se progresa: ${esc(w.progresar)}${w.cambios ? '<br>' + esc(w.cambios) : ''}</p>`
          : `<div class="days3">${w.dias.map((d, i) => `<div><p class="dayname">Día ${i + 1}${w.titulos ? ' · ' + esc(w.titulos[i]) : ''}</p><ul>${d.map(e => `<li>${esc(e)}</li>`).join('')}</ul></div>`).join('')}</div>`}
          ${w.cardio ? `<p class="mute">Cardio: ${esc(w.cardio)}</p>` : ''}</div></details>`).join('')}</div>
      <p class="sec-title">Pruebas de alta</p>
      <div class="card"><ul class="alta-list">${t.alta.map(a => `<li><b>${esc(a.prueba)}</b><span>${esc(a.criterio)}</span>${a.origen === 'propuesta' ? '<em class="prop">propuesta</em>' : ''}</li>`).join('') || '<li class="mute">Sin pruebas de alta.</li>'}</ul></div>
      <p class="sec-title">Sesión de valoración</p>
      <div class="card" style="display:grid;gap:12px">
        <div><p class="mini-title">Pruebas en vídeo</p>${bat.length ? `<div class="chipline">${bat.map(p => `<span class="pill${p.drive ? ' warnp' : ''}">${esc(p.corto)}${p.unilateral ? ' ×2' : ''}</span>`).join('')}</div>` : '<p class="mute">Sin batería propia: se proponen CMJ y Single hop.</p>'}</div>
        ${t.valoracion ? guionValoracion(t.valoracion) : '<p class="mute">Escribe esta valoración en tu documento VALORACIONES para verla aquí.</p>'}</div>`;
  }
  /** Lo que pone el documento VALORACIONES para esta lesión (cuestionarios, técnica y el resto del guion de la sesión). */
  function guionValoracion(v) {
    return `<div class="tpl-guion">${(v.guion || []).filter(g => g.clase !== 'pruebas' && (g.titulo || g.items.length)).map(g => g.items.length
      ? `<details><summary>${esc(g.titulo || 'Sesión')} <span class="mute">${g.items.length}</span></summary><ul>${g.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>`
      : `<p>${esc(g.titulo)}</p>`).join('')}</div>`;
  }

  /* Plantillas en la hoja de Drive: «Actualizar» lee la hoja; si aún no hay hoja, se crea con las plantillas actuales */
  const conocidosDrive = () => ({ cuestionarios: Object.keys(D.cuestionarios || {}),
    plantillas: D.plantillas.map(t => ({ id: t.id, nombre: t.nombre, corto: t.corto })),
    pruebas: window.RCD.videos.PRUEBAS.filter(p => !p.libre && !p.drive).map(p => ({ id: p.id, nombre: p.nombre, corto: p.corto })),
    ejercicios: (CFG.biblioteca || []).filter(b => b.video).map(b => b.nombre) });
  function pintarEstadoDrive() {
    const pd = CFG.plantillasDrive || {};
    if (pd.carpeta && !$('#tpl-hoja').value) $('#tpl-hoja').value = pd.carpeta;
    const np = (pd.plantillas || []).length, nv = Object.keys(pd.valoraciones || {}).length;
    $('#tpl-estado').innerHTML = (pd.carpeta ? `<p class="mute">${pd.actualizado ? `Actualizado el ${esc(new Date(pd.actualizado).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' }))} · ` : ''}${np} tratamiento${np === 1 ? '' : 's'} y ${nv} valoraci${nv === 1 ? 'ón' : 'ones'} desde tu carpeta · <a href="${esc(pd.carpeta)}" target="_blank" rel="noopener">Abrir la carpeta ↗</a></p>`
        : '<p class="mute">Mientras no pegues tu carpeta, la app usa las plantillas que ya tenía. Comparte la carpeta con info@rcdclinic.com (Lector).</p>')
      + ((pd.leidos || []).length ? `<div class="tpl-leidos"><p class="mini-title">Documentos leídos (${pd.leidos.length})</p><ul>${pd.leidos.map(d => `<li><b>${esc(d.nombre)}</b> · ${d.n ? `${d.tipo === 'altas' ? 'pruebas de alta de' : `${d.n} ${d.tipo === 'valoraciones' ? (d.n === 1 ? 'valoración' : 'valoraciones') : (d.n === 1 ? 'tratamiento' : 'tratamientos')}`}: ${esc(d.que.join(', '))}` : '<span class="text-coral">nada</span>'}</li>`).join('')}</ul></div>` : '')
      + ((pd.avisos || []).length ? `<div class="tpl-avisos"><p class="mini-title">Por revisar (${pd.avisos.length})</p><ul>${pd.avisos.map(a => `<li>${esc(a)}</li>`).join('')}</ul><p class="mute">Corrígelo en el documento y vuelve a pulsar «Actualizar», o pásaselo a Claude para que lo añada a la app.</p></div>` : '');
  }
  function trasDrive(pd) {
    CFG.plantillasDrive = pd; D.usarDrive(pd); pintarSelectPlantillas();
    $('#tpl-hoja').value = pd.carpeta || '';
    const actual = $('#tpl-pick [aria-pressed="true"]')?.dataset.id;
    pintarPlantillas(actual); pintarEstadoDrive(); pintarBiblioteca(); recargarLateral();
  }
  $('#tpl-act').addEventListener('click', async () => {
    const b = $('#tpl-act'); b.disabled = true; b.textContent = 'Actualizando…';
    try {
      const r = await api('actualizarPlantillas', { carpeta: $('#tpl-hoja').value.trim(), conocidos: conocidosDrive() });
      trasDrive(r.plantillasDrive);
      const n = r.plantillasDrive.avisos.length;
      toast(n ? `Plantillas actualizadas · ${n} cosa${n > 1 ? 's' : ''} por revisar` : 'Plantillas actualizadas');
    } catch (x) { toast(x.message); }
    finally { b.disabled = false; b.textContent = 'Actualizar'; }
  });

  /* ================= Biblioteca ================= */
  // Nombre comparable (igual que en el motor): sin acentos, mayúsculas, signos ni extensión
  const comparable = s => String(s || '').replace(/\.[a-z0-9]{2,4}$/i, '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  function nombresBiblioteca() {
    const m = new Map(D.biblioteca.map(e => [comparable(e.nombre), { nombre: e.nombre, en: e.en, video: '', notas: '' }]));
    CFG.biblioteca.forEach(b => { const k = comparable(b.nombre); const x = m.get(k) || { nombre: b.nombre, en: [] }; x.video = b.video; x.notas = b.notas || ''; m.set(k, x); });
    return [...m.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }
  function pintarBiblioteca(q = $('#lib-q').value) {
    const todos = nombresBiblioteca();
    $('#lib-names').innerHTML = todos.map(e => `<option value="${esc(e.nombre)}"></option>`).join('');
    const n = comparable(q);
    const lista = todos.filter(e => comparable(e.nombre).includes(n));
    $('#lib-count').textContent = `${lista.length} de ${todos.length} ejercicios · ${todos.filter(e => e.video).length} con vídeo`;
    $('#lib').innerHTML = lista.map((e, i) => {
      const ia = D.comoSeHace?.(e.nombre);
      return `<details class="lib-row"><summary><b>${esc(e.nombre)}</b><span class="chipline">${(e.en || []).map(x => `<span class="pill">${esc(x)}</span>`).join('')}</span>
        ${e.video ? '<span class="pill ok">vídeo</span>' : '<span class="mute">sin vídeo</span>'}</summary>
        <div class="lib-body">
          ${e.video ? `<a href="${esc(e.video)}" target="_blank" rel="noopener">Ver vídeo ↗</a>` : ''}
          <label>Enlace del vídeo<input id="lv-${i}" type="text" placeholder="Pega el enlace de Drive (o usa «Sincronizar con Drive»)" value="${esc(e.video || '')}"></label>
          ${ia ? `<div class="lib-ia"><p class="mini-title">Cómo se hace · texto de la IA</p><p>${esc(ia.como)}</p><ul>${ia.claves.map(c => `<li>${esc(c)}</li>`).join('')}</ul></div>` : ''}
          <label>Tu descripción (opcional: si la escribes, el paciente verá la tuya en lugar de la de la IA)<textarea id="ln-${i}" rows="3">${esc(e.notas || '')}</textarea></label>
          <button class="btn btn-ghost" type="button" data-n="${esc(e.nombre)}" data-i="${i}">Guardar</button>
        </div></details>`;
    }).join('') || `<p class="mute">Ningún ejercicio contiene «${esc(q)}». Escríbelo al preparar una semana y se añadirá.</p>`;
    $$('#lib [data-n]').forEach(b => b.addEventListener('click', async () => {
      b.disabled = true;
      try { CFG.biblioteca = (await api('guardarBiblioteca', { nombre: b.dataset.n, video: $('#lv-' + b.dataset.i).value.trim(), notas: $('#ln-' + b.dataset.i).value.trim() })).biblioteca; toast('Guardado'); pintarBiblioteca(); }
      catch (x) { toast(x.message); b.disabled = false; }
    }));
  }
  $('#lib-q').addEventListener('input', e => pintarBiblioteca(e.target.value));
  // Sincronizar los vídeos de la carpeta de Drive con la Biblioteca (por nombre de archivo)
  $('#sync-btn').addEventListener('click', async () => {
    const b = $('#sync-btn'), out = $('#sync-out'); b.disabled = true; b.textContent = 'Sincronizando…'; out.textContent = '';
    try {
      const r = await api('sincronizarVideos', { carpeta: $('#sync-carpeta').value.trim(), nombres: D.biblioteca.map(e => e.nombre) });
      CFG.biblioteca = r.biblioteca; if (r.encontrados >= 0) CFG.config.VIDEOS_CARPETA_ID = CFG.config.VIDEOS_CARPETA_ID || 'ok';
      out.innerHTML = `<b>${r.encontrados} vídeos encontrados.</b> ${r.asociados.length} asociados a ejercicios de tus plantillas${r.nuevos.length ? `, ${r.nuevos.length} nuevos añadidos a la Biblioteca (${esc(r.nuevos.slice(0, 5).join(', '))}${r.nuevos.length > 5 ? '…' : ''})` : ''}.`
        + (r.sinPermiso.length ? `<br><span class="lvl-mid">No he podido compartir ${r.sinPermiso.length} vídeo(s) que no son de info@rcdclinic.com: compártelos tú como «Cualquier persona con el enlace».</span>` : '');
      pintarBiblioteca();
    } catch (x) { out.innerHTML = `<span class="lvl-high">${esc(x.message)}</span>`; }
    finally { b.disabled = false; b.textContent = 'Sincronizar con Drive'; }
  });

  /* ================= Ajustes ================= */
  const CAMPOS = [
    ['RECORDATORIOS_ACTIVOS', 'Recordatorios por email', 'select'], ['RECORDATORIO_DOLOR_HORA', 'Hora del recordatorio de dolor diario (0–23)', 'number'],
    ['RECORDATORIO_ENCUESTA_HORA', 'Hora del recordatorio de la encuesta del domingo (0–23)', 'number'], ['ENCUESTA_ABIERTA', 'Cuándo pueden rellenar la encuesta semanal', 'encuesta'], ['RECORDATORIO_ENCUESTA_REPITE_HORA', 'Hora del segundo aviso el lunes, si falta (0–23)', 'number'],
    ['WHATSAPP', 'Tu WhatsApp (con prefijo, sin +)', 'text'], ['RESERVA_CALENDARIO', 'Enlace de citas de Google Calendar (cuando lo actives)', 'text'], ['APP_URL', 'Dirección de la app para pacientes', 'text'],
  ];
  function pintarAjustes() {
    const c = CFG.config || {};
    $('#cfg').innerHTML = CAMPOS.map(([k, l, t]) => `<label class="cfg-row">${l}${t === 'select'
      ? `<select data-k="${k}"><option value="si" ${c[k] !== 'no' ? 'selected' : ''}>Activados</option><option value="no" ${c[k] === 'no' ? 'selected' : ''}>Desactivados</option></select>`
      : t === 'encuesta' ? `<select data-k="${k}"><option value="domingo" ${c[k] !== 'siempre' ? 'selected' : ''}>Solo desde el correo del domingo hasta el lunes</option><option value="siempre" ${c[k] === 'siempre' ? 'selected' : ''}>Siempre abierta</option></select>`
      : `<input data-k="${k}" type="${t}" ${t === 'number' ? 'min="0" max="23"' : ''} value="${esc(c[k] ?? '')}">`}</label>`).join('')
      + `<div class="cfg-row frec-row"><span>Frecuencia del recordatorio de dolor (para todos; en la ficha de cada paciente puedes cambiarla)</span><div id="cfg-frec"></div><input type="hidden" data-k="RECORDATORIO_DOLOR_FRECUENCIA" id="cfg-frec-v"></div>`;
    const leer = window.RCDSemanas.frecuencia($('#cfg-frec'), c.RECORDATORIO_DOLOR_FRECUENCIA || 'diario', { alCambiar: () => { $('#cfg-frec-v').value = leer(); } });
    $('#cfg-frec-v').value = leer();
    pintarPush(); pintarSetterAuto(); pintarCalendario();
    $('#msgs').innerHTML = D.mensajes.map(m => `<div class="card msg"><p class="eyebrow">${esc(m.cuando)}</p><p class="preview">${esc(m.texto)}</p></div>`).join('');
  }
  /* ---------- Setter automático: clave para la rutina diaria de Claude en el ordenador de Dani ---------- */
  function promptSetter(clave) {
    return `Rutina diaria del Setter de RCD Clinic (Instagram + WhatsApp → app RCD).

1. Abre en Chrome https://app.rcdclinic.com/panel y, en esa pestaña, ejecuta este JavaScript para saber qué días faltan:
   fetch(window.RCD_API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'setterAutomatico', clave: '${clave}' }) }).then(r => r.json())
   Devuelve { hoy, ultimo, faltan: ['AAAA-MM-DD', …] }. Si «faltan» está vacío, termina y dilo.

2. Para cada día de «faltan», del más antiguo al más reciente, cuenta con la skill «rutina-setter-diario» (mismos criterios, en Instagram Direct y en WhatsApp Business Web, con mi sesión ya iniciada; no inicies sesión tú):
   - bienvenidas: bienvenidas dadas ese día (la plantilla de bienvenida)
   - contestadas: de esas, cuántas han contestado
   - inboundsInstagram / inboundsWhatsapp: personas que escribieron por iniciativa propia
   - followUps: mensajes míos retomando una conversación
   - notas: nombres y casos dudosos (si dudas, no lo cuentes y anótalo aquí)

3. Apunta cada día en la app (NO en Notion) ejecutando en la misma pestaña:
   fetch(window.RCD_API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'setterAutomatico', clave: '${clave}', dia: { fecha: 'AAAA-MM-DD', bienvenidas: 0, contestadas: 0, inboundsInstagram: 0, inboundsWhatsapp: 0, followUps: 0, notas: '' } }) }).then(r => r.json())
   Tiene que devolver ok: true. Si da error, dímelo.

4. Al terminar, resúmeme los días apuntados, sus cifras y los casos dudosos.

Esta clave solo sirve para apuntar el Setter: no la uses para nada más ni la compartas.`;
  }
  /** Google Calendar: estado y cómo verlo en el calendario de Gmail. Se activa una vez desde el editor de Apps Script. */
  function pintarCalendario() {
    const id = (CFG.config || {}).CALENDARIO_ID;
    $('#cal-card').innerHTML = id ? `
      <p><b>Conectado.</b> Tus tareas con fecha salen en el calendario <b>«RCD · Tareas»</b>, y lo que crees, muevas o borres en ese calendario aparece aquí (al abrir el panel y cada hora). Para marcar una tarea como hecha desde el calendario, pon <b>✓</b> al principio del título.</p>
      <details><summary>Verlo en el Google Calendar de tu Gmail</summary>
        <ol class="pasos-cal">
          <li>Entra en <b>calendar.google.com</b> con la cuenta <b>info@rcdclinic.com</b>.</li>
          <li>A la izquierda, en «Mis calendarios», pasa el ratón por <b>RCD · Tareas</b> › <b>⋮</b> › <b>Configuración y uso compartido</b>.</li>
          <li>En «Compartir con personas o grupos específicos» pulsa <b>Añadir personas y grupos</b>, escribe tu Gmail y elige <b>Hacer cambios en eventos</b>. Pulsa <b>Enviar</b>.</li>
          <li>Abre el correo que te llega en tu Gmail y pulsa <b>Añadir este calendario</b>. Listo: ya lo ves y lo editas desde tu móvil.</li>
        </ol>
        <p class="mute">ID del calendario: <code>${esc(id)}</code></p>
      </details>`
      : `<p>Aún no está activado. Se hace una sola vez desde el editor de Apps Script (cuenta info@rcdclinic.com): arriba, en el desplegable de funciones, elige <b>activarCalendario</b> y pulsa <b>Ejecutar</b>. Acepta los permisos de Google Calendar. Luego vuelve a abrir el panel.</p>`;
  }
  function pintarSetterAuto(nueva) {
    const activa = !!(CFG.config || {}).SETTER_CLAVE_HASH;
    $('#setter-auto').innerHTML = nueva ? `
      <p><b>Clave creada.</b> Copia este texto y pégalo como instrucciones de una tarea programada diaria en la app de Claude de tu ordenador. La clave no se vuelve a mostrar: si la pierdes, genera otra.</p>
      <div class="clave"><div class="row"><b>Instrucciones de la tarea</b><button class="btn btn-primary" type="button" id="sa-copiar">Copiar</button></div><code style="white-space:pre-wrap">${esc(promptSetter(nueva))}</code></div>`
      : `<p>${activa ? '<b>Activado.</b> La rutina de Claude puede apuntar los días del Setter. La clave solo sirve para eso: no ve pacientes ni ventas.' : 'Claude puede rellenar cada día el Setter mirando tu Instagram y tu WhatsApp Business desde tu ordenador. Genera una clave y te doy las instrucciones para la tarea programada.'}</p>
      <div class="acciones-fila"><button class="btn ${activa ? 'btn-ghost' : 'btn-primary'}" type="button" id="sa-gen">${activa ? 'Generar clave nueva' : 'Generar clave'}</button>${activa ? '<button class="btn btn-ghost" type="button" id="sa-quitar">Desactivar</button>' : ''}</div>
      ${activa ? '<p class="mute">Con una clave nueva, la anterior deja de funcionar: cambia también las instrucciones de la tarea.</p>' : ''}`;
    $('#sa-copiar')?.addEventListener('click', async () => { try { await navigator.clipboard.writeText(promptSetter(nueva)); toast('Copiado'); } catch { toast('Selecciona el texto y cópialo'); } });
    $('#sa-gen')?.addEventListener('click', async e => {
      e.target.disabled = true;
      try { const r = await api('claveSetter', {}); CFG.config = Object.assign({}, CFG.config, { SETTER_CLAVE_HASH: 'si' }); pintarSetterAuto(r.clave); }
      catch (x) { toast(x.message); e.target.disabled = false; }
    });
    $('#sa-quitar')?.addEventListener('click', async e => {
      e.target.disabled = true;
      try { await api('claveSetter', { quitar: true }); CFG.config = Object.assign({}, CFG.config, { SETTER_CLAVE_HASH: '' }); pintarSetterAuto(); toast('Setter automático desactivado'); }
      catch (x) { toast(x.message); e.target.disabled = false; }
    });
  }

  /* ---------- Notificaciones: claves generadas en este navegador (solo se copian a Cloudflare y al motor) ---------- */
  const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  function pintarPush(nuevas) {
    const c = CFG.config || {}, activas = !!c.PUSH_CLAVE_PUBLICA;
    const fila = (nombre, valor) => `<div class="clave"><div class="row"><b>${nombre}</b><button class="btn btn-ghost" type="button" data-copy="${esc(valor)}">Copiar</button></div><code>${esc(valor)}</code></div>`;
    $('#push-card').innerHTML = nuevas ? `
      <p><b>Claves generadas.</b> Cópialas ahora en Cloudflare, una por una, con estos nombres exactos (abajo te digo dónde).
        La clave privada no se guarda en ningún otro sitio: si cierras esta página sin copiarla, genera otras.</p>
      ${fila('VAPID_PUBLIC_KEY', nuevas.pub)}${fila('VAPID_PRIVATE_KEY', nuevas.priv)}${fila('PUSH_SECRETO', nuevas.secreto)}
      <p class="mute">Cópialas en Cloudflare: tu proyecto › <b>Settings › Variables and Secrets › Add</b> (tipo «Secret», en Production), con estos tres nombres. Después, <b>Deployments › … › Retry deployment</b> para que las use. Listo: los pacientes verán «Activar notificaciones» en su app.</p>`
      : `<p>${activas ? '<b>Activadas.</b> Los pacientes pueden activarlas desde su app; al publicar una semana les llega un aviso al móvil.' : 'Aún no están activadas. Genera las claves una vez y cópialas en Cloudflare.'}</p>
      <label class="cfg-row">Si un paciente no tiene notificaciones activadas
        <select id="push-email"><option value="si" ${c.EMAIL_SI_NO_HAY_NOTIFICACIONES !== 'no' ? 'selected' : ''}>Enviarle el aviso por email</option><option value="no" ${c.EMAIL_SI_NO_HAY_NOTIFICACIONES === 'no' ? 'selected' : ''}>No avisarle</option></select></label>
      <button class="btn ${activas ? 'btn-ghost' : 'btn-primary'}" type="button" id="push-gen">${activas ? 'Generar claves nuevas' : 'Generar claves'}</button>
      ${activas ? '<p class="mute">Ojo: con claves nuevas, cada paciente tendrá que volver a pulsar «Activar» en su app.</p>' : ''}`;
    document.querySelectorAll('#push-card [data-copy]').forEach(b => b.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(b.dataset.copy); toast('Copiado'); } catch { toast('Selecciona el texto y cópialo'); }
    }));
    $('#push-email')?.addEventListener('change', async e => { try { CFG.config = (await api('guardarConfig', { cambios: { EMAIL_SI_NO_HAY_NOTIFICACIONES: e.target.value } })).config; toast('Guardado'); } catch (x) { toast(x.message); } });
    $('#push-gen')?.addEventListener('click', async () => {
      const btn = $('#push-gen'); btn.disabled = true;
      try {
        const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
        const pub = b64u(await crypto.subtle.exportKey('raw', k.publicKey));
        const priv = (await crypto.subtle.exportKey('jwk', k.privateKey)).d;
        const secreto = b64u(crypto.getRandomValues(new Uint8Array(32)));
        const url = (c.APP_URL || 'https://app.rcdclinic.com').replace(/\/$/, '') + '/api/push';
        CFG.config = (await api('guardarConfig', { cambios: { PUSH_CLAVE_PUBLICA: pub, PUSH_SECRETO: secreto, PUSH_URL: url } })).config;
        pintarPush({ pub, priv, secreto });
      } catch (x) { toast(x.message || 'No se han podido generar las claves.'); btn.disabled = false; }
    });
  }

  $('#cfg-save').addEventListener('click', async () => {
    const cambios = Object.fromEntries($$('#cfg [data-k]').map(i => [i.dataset.k, i.value.trim()]));
    try { CFG.config = (await api('guardarConfig', { cambios })).config; toast('Ajustes guardados'); } catch (e) { toast(e.message); }
  });

  /* ================= Nuevo paciente ================= */
  const pintarSelectPlantillas = () => { $('#np-tpl').innerHTML = D.plantillas.map(p => `<option value="${p.id}">${esc(p.nombre)}</option>`).join('') + '<option value="__otra">Otra lesión…</option>'; };
  pintarSelectPlantillas();
  /* «Otra lesión»: se escribe (te sugiere las que ya usaste) y se elige su cuestionario. «Otro» canal: se escribe cuál. */
  const esProtocolo = id => D.plantillas.some(t => t.id === id);
  $('#np-tpl').addEventListener('change', () => {
    const otra = $('#np-tpl').value === '__otra'; $('#np-otra').hidden = !otra;
    if (otra) { $('#np-lesiones').innerHTML = [...new Set(pacientes.map(p => p.plantilla).filter(x => x && !esProtocolo(x)))].map(x => `<option value="${esc(x)}">`).join(''); $('#np-lesion').focus(); }
  });
  $('#np-canal').addEventListener('change', () => { const o = $('#np-canal').value === 'otro'; $('#np-canal-otro-l').hidden = !o; if (o) $('#np-canal-otro').focus(); });
  let creado = null, desdeLlamada = null;
  /* Adivina la plantilla por la lesión escrita en la llamada */
  const plantillaPorLesion = t => { const s = String(t || '').toLowerCase(); return s.includes('rotul') ? 'rotuliana' : s.includes('aquil') ? 'aquiles' : s.includes('isquio') ? 'isquio' : s.includes('cintilla') ? 'cintilla' : ''; };
  const paso = n => $$('#np .np-step').forEach(s => s.hidden = s.dataset.step !== String(n));
  function abrirNP(llamada) {
    desdeLlamada = llamada && llamada.id ? llamada : null;
    ['#np-name', '#np-email', '#np-phone', '#np-deporte', '#np-lesion', '#np-canal-otro'].forEach(s => $(s).value = ''); $('#np-canal').value = ''; $('#np-tpl').selectedIndex = 0; $('#np-otra').hidden = true; $('#np-canal-otro-l').hidden = true; $('#np-err').textContent = ''; $('#np-create').disabled = true;
    $('#np-title').textContent = desdeLlamada ? 'Nuevo paciente · desde la llamada' : 'Nuevo paciente';
    if (desdeLlamada) {
      $('#np-name').value = desdeLlamada.nombre || ''; $('#np-phone').value = desdeLlamada.telefono || ''; $('#np-canal').value = desdeLlamada.canal || '';
      const t = plantillaPorLesion(desdeLlamada.lesion); if (t) $('#np-tpl').value = t;
    }
    paso(1); $('#np').hidden = false; $('#np-scrim').classList.add('open'); requestAnimationFrame(() => $('#np').classList.add('open')); $(desdeLlamada ? '#np-email' : '#np-name').focus();
  }
  function cerrarNP() { $('#np').classList.remove('open'); $('#np-scrim').classList.remove('open'); setTimeout(() => { $('#np').hidden = true; }, 200); }
  $('#new-patient').addEventListener('click', () => abrirNP());
  $('#np-close').addEventListener('click', cerrarNP); $('#np-scrim').addEventListener('click', cerrarNP);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#np').hidden) cerrarNP(); });
  ['#np-name', '#np-email'].forEach(s => $(s).addEventListener('input', () => { $('#np-create').disabled = $('#np-name').value.trim().length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test($('#np-email').value.trim()); }));
  $('#np-create').addEventListener('click', async () => {
    const otra = $('#np-tpl').value === '__otra', lesion = $('#np-lesion').value.trim();
    if (otra && !lesion) { $('#np-err').textContent = 'Escribe qué lesión tiene.'; $('#np-lesion').focus(); return; }
    const canalOtro = $('#np-canal-otro').value.trim();
    const t = otra ? { id: lesion, cuestionario: $('#np-cuest').value, alta: [] } : D.plantillas.find(p => p.id === $('#np-tpl').value), btn = $('#np-create'); btn.disabled = true; $('#np-err').textContent = '';
    try {
      const r = await api('crearPaciente', { nombre: $('#np-name').value.trim(), email: $('#np-email').value.trim(), telefono: $('#np-phone').value.replace(/[^\d]/g, ''),
        plantilla: t.id, plan: $('#np-plan').value, semanas: +$('#np-weeks').value, cuestionario: t.cuestionario, alta: t.alta.map(a => ({ prueba: a.prueba, criterio: a.criterio })),
        canal: $('#np-canal').value === 'otro' ? (canalOtro || 'otro') : $('#np-canal').value, deporte: $('#np-deporte').value.trim(), llamadaId: desdeLlamada ? desdeLlamada.id : '' });
      if (desdeLlamada) { desdeLlamada = null; ctxVentas.refrescar?.(); }
      creado = r.paciente;
      const enlace = `${urlApp()}/#i=${r.token}`;
      $('#np-link').textContent = enlace.replace(/^https?:\/\//, '');
      $('#np-wa').href = `https://wa.me/${creado.telefono || ''}?text=` + encodeURIComponent(mensajeEnlace(creado.nombre, enlace, r.codigo));
      paso(2); recargarLateral();
    } catch (e) { $('#np-err').textContent = e.message; btn.disabled = false; }
  });
  $('#np-copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText('https://' + $('#np-link').textContent); toast('Enlace personal copiado'); }
    catch { const r = document.createRange(); r.selectNodeContents($('#np-link')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast('Selecciona y copia el enlace'); }
  });
  $('#np-done').addEventListener('click', () => { cerrarNP(); if (creado) abrir(creado.id); });

  // Instalable como programa (ordenador y móvil): usa el mismo service worker que la app
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('../sw.js').catch(() => {});

  $('#tema-btn').addEventListener('click', () => window.RCDTema.cambiar());
  window.RCDUI.vigilarVersion('../sw.js');
  api.conToken() ? arrancar() : mostrarAcceso();
})();
