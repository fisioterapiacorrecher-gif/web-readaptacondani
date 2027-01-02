/* RCD · app del paciente conectada al motor (acciones: yo, guardarEjercicio, guardarSesion, guardarDolor,
   guardarEncuesta, guardarCuestionario, progreso). */
(() => {
  const { $, $$, esc, fmt, crearApi, pantallaAcceso, toast, lineas, barras, escala, vacio, nivel, media, graficaDificultad } = window.RCDUI;
  const D = window.RCD;
  const api = crearApi('rcd_paciente');
  const palabras = ['Sin dolor', 'Incómodo', 'Poco dolor', 'Poco dolor', 'Dolor moderado', 'Dolor moderado', 'Dolor fuerte', 'Dolor fuerte', 'Dolor muy fuerte', 'Dolor muy fuerte', 'Dolor extremo'];
  const DIAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  let Y = null;            // datos de «yo»
  let dia = 1;             // día del plan que se está viendo
  let actual = null;       // ejercicio abierto en la hoja
  let hojaPrevio = null;   // lo que ya había guardado de ese ejercicio
  const escalas = {};      // valores elegidos en cada escala

  /* ---------- Arranque y acceso ---------- */
  api.onSesion = () => mostrarAcceso();
  function mostrarAcceso() {
    $('#app').hidden = true; $('#presesion').hidden = true; $('#cargando').hidden = true; $('#acceso').hidden = false;
    pantallaAcceso($('#acceso'), api, {
      titulo: 'Entra en tu plan', subtitulo: 'Escribe el email que le diste a Dani y te enviaremos un código para entrar.', rolEsperado: 'paciente',
      alEntrar: () => { $('#acceso').hidden = true; cargar(); },
    });
  }
  /* Copia de los últimos datos: si el motor tarda o falla, la app enseña lo último en vez de quedarse vacía */
  const COPIA = 'rcd_paciente_copia';
  const leerCopia = () => { try { return JSON.parse(localStorage.getItem(COPIA) || 'null'); } catch { return null; } };
  const guardarCopia = y => { try { localStorage.setItem(COPIA, JSON.stringify(Object.assign({}, y, { _guardado: Date.now() }))); } catch { } };
  function avisoCarga(texto) {
    let a = $('#carga-aviso');
    if (!a) { a = document.createElement('div'); a.id = 'carga-aviso'; a.className = 'notice warn show carga-aviso'; $('#view-hoy').prepend(a); }
    a.hidden = !texto;
    if (texto) { a.innerHTML = `<svg><use href="#i-alert"></use></svg><div><p>${esc(texto)}</p><button class="btn btn-ghost" type="button" id="carga-reintentar">Reintentar</button></div>`; $('#carga-reintentar').addEventListener('click', () => cargar()); }
  }
  async function cargar() {
    $('#cargando').hidden = false; $('#cargando').textContent = 'Cargando…';
    try {
      Y = await api('yo');
      if (Y.plantillaDrive) D.usarDrive({ plantillas: [Y.plantillaDrive] });
      guardarCopia(Y); avisoCarga('');
      $('#cargando').hidden = true;
      if (Y.presesion && !Y.presesion.hecha && window.RCDPresesion) {   // primera vez: formulario pre-sesión
        $('#app').hidden = true; $('#presesion').hidden = false;
        window.RCDPresesion.mostrar($('#presesion'), Y, api, () => { $('#presesion').hidden = true; $('#presesion').innerHTML = ''; window.scrollTo(0, 0); cargar(); });
        return;
      }
      $('#app').hidden = false;
      try { pintarTodo(); } catch (err) { console.error(err); avisoCarga('Algo no se ha mostrado bien. Pulsa «Reintentar» y, si sigue, escríbele a Dani.'); }
    } catch (e) {
      if (e.codigo === 'sesion' || e.codigo === 'permiso') return mostrarAcceso();
      const copia = leerCopia();
      if (copia && copia.paciente) {   // sin conexión con el motor: lo último que tenía guardado
        Y = copia; if (Y.plantillaDrive) D.usarDrive({ plantillas: [Y.plantillaDrive] }); $('#cargando').hidden = true; $('#app').hidden = false;
        try { pintarTodo(); } catch (err) { console.error(err); }
        const h = new Date(copia._guardado).toLocaleString('es-ES', { weekday: 'long', hour: '2-digit', minute: '2-digit' });
        avisoCarga(`No he podido conectar con RCD. Estás viendo tus datos del ${h}. Lo que apuntes ahora puede no guardarse.`);
        return;
      }
      $('#cargando').innerHTML = `<div class="carga-error"><p>${esc(e.message)}</p><button class="btn btn-primary" type="button" id="cargando-reintentar">Reintentar</button></div>`;
      $('#cargando-reintentar').addEventListener('click', () => cargar());
    }
  }
  $('#avatar').addEventListener('click', async () => {
    if (!confirmarSalida()) return;
    try { await api('salir'); } catch { } api.setToken(null); try { localStorage.removeItem(COPIA); } catch { } mostrarAcceso();
  });
  let pidioSalir = 0;
  function confirmarSalida() { if (Date.now() - pidioSalir < 3000) return true; pidioSalir = Date.now(); toast('Toca otra vez para cerrar sesión'); return false; }

  /* ---------- Pestañas ---------- */
  $$('.tab').forEach(tab => tab.addEventListener('click', () => {
    $$('.tab').forEach(t => t.setAttribute('aria-selected', String(t === tab)));
    $$('.view').forEach(v => v.hidden = v.id !== 'view-' + tab.dataset.view);
    window.scrollTo({ top: 0 });
    if (tab.dataset.view === 'progreso') pintarProgreso();
    if (tab.dataset.view === 'plan') pintarPlan();
    if (tab.dataset.view === 'hoy') ajustarLinea($('#dani-eyebrow'));
  }));

  /* ---------- Escalas ---------- */
  function escala010(el, { min = 0, max = 10, neutral = false, onPick }) {
    el.innerHTML = ''; el.style.gridTemplateColumns = `repeat(${max - min + 1}, minmax(0, 1fr))`;
    for (let n = min; n <= max; n++) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = n; b.className = neutral ? 'neutral' : nivel(n);
      b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-label', `${n} de ${max}`);
      b.addEventListener('click', () => { $$('button', el).forEach(x => x.setAttribute('aria-pressed', String(x === b))); onPick(n); });
      el.appendChild(b);
    }
  }
  function escalaDolor(nombre, despues) {
    escala010($(`[data-scale="${nombre}"]`), { onPick: n => {
      escalas[nombre] = n;
      const w = $('#' + nombre + '-word'); if (w) { w.textContent = `${n} · ${palabras[n]}`; w.dataset.level = nivel(n); }
      despues?.(n);
    } });
  }
  function limpiarEscala(nombre) {
    $$(`[data-scale="${nombre}"] button`).forEach(x => x.setAttribute('aria-pressed', 'false'));
    delete escalas[nombre];
    const w = $('#' + nombre + '-word'); if (w) { w.textContent = nombre === 'dificultad' ? '0 nada difícil · 10 muy complicado' : 'Toca un número de 0 a 10'; delete w.dataset.level; }
  }
  escalaDolor('before', n => { if (n > 4) toast('Más de 4 antes de empezar: haz solo la parte isométrica y avisa a Dani'); });
  const listaParaTerminar = () => { $('#finish-btn').disabled = escalas.session == null || escalas.dificultad == null; };
  escalaDolor('session', n => { $('#session-warn').classList.toggle('show', n > 4); listaParaTerminar(); });
  const palabrasDif = ['Nada difícil', 'Muy fácil', 'Fácil', 'Fácil', 'Normal', 'Algo difícil', 'Difícil', 'Difícil', 'Muy difícil', 'Muy difícil', 'Muy complicado'];
  escala010($('[data-scale="dificultad"]'), { onPick: n => {
    escalas.dificultad = n;
    const w = $('#dificultad-word'); w.textContent = `${n} · ${palabrasDif[n]}`; w.dataset.level = nivel(n);
    listaParaTerminar();
  } });
  escalaDolor('exercise');
  escalaDolor('daily', n => { $('#pain-good').classList.toggle('show', n <= 4); $('#pain-warn').classList.toggle('show', n > 4); $('#pain-save').disabled = false; });

  /* Encoge un texto hasta que quepa en una sola línea (título del mensaje de Dani) */
  function ajustarLinea(el) {
    if (!el || el.offsetParent === null) return;
    el.style.fontSize = ''; el.style.letterSpacing = '';
    let t = parseFloat(getComputedStyle(el).fontSize), ls = 0.14;
    while (el.scrollWidth > el.clientWidth + 1 && t > 9) { if (ls > 0.06) ls -= 0.02; else t -= 0.5; el.style.fontSize = t + 'px'; el.style.letterSpacing = ls.toFixed(2) + 'em'; }
  }
  window.addEventListener('resize', () => ajustarLinea($('#dani-eyebrow')));
  /* ---------- Pintar ---------- */
  function pintarTodo() {
    const p = Y.paciente;
    $('#avatar').textContent = (p.nombre || '·')[0].toUpperCase();
    $('#t-hoy').textContent = 'Hola, ' + p.nombre.split(' ')[0];
    $('#dani-card').hidden = !Y.mensaje; $('#dani-text').textContent = Y.mensaje; $('#dani-eyebrow').textContent = `Mensaje de Dani · Semana ${Y.semana}`; requestAnimationFrame(() => ajustarLinea($('#dani-eyebrow')));
    const dias = [...new Set(Y.prescripcion.map(x => x.dia))].sort((a, b) => a - b);
    const hechos = new Set(Y.sesiones.map(s => s.dia));
    // Por defecto: el día de entreno de hoy. Si hoy es de descanso (dentro de esta semana), la vista de descanso (dia = null)
    const deHoy = dias.find(d => fechaSesion(d) === Y.hoy);
    dia = deHoy ?? (dias.length && enEstaSemana(Y.hoy) ? null : dias.find(d => !hechos.has(d)) ?? dias[0] ?? 1);
    pintarDias(dias, hechos);
    pintarHoy();
    pintarDolor();
    pintarSemana();
    $('#dot-dolor').hidden = Y.dolor.some(d => d.fecha === Y.hoy);
    $('#dot-semana').hidden = (Y.encuestaHecha || Y.encuestaAbierta === false) && !(Y.revisionMensual && !Y.revisionMensual.hecha);
    pintarAvisos().catch(() => {});
    pintarInstalar();
    pintarPagoAviso();
    pintarVideos();
  }
  function pintarVideos() { window.RCDVideosPaciente.pintarHoy($('#videos-hoy'), Y, api, () => { pintarVideos(); if (!$('#view-progreso').hidden) window.RCDVideosPaciente.pintarProgreso($('#videos-prog'), Y); }); }

  /* La semana del calendario de este plan: lunes de inicio y qué día de la semana toca cada sesión (0 = lunes) */
  const DIAS_LARGOS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
  const POR_DEFECTO = { 1: [0], 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6] };
  function infoSemana() {
    const sesiones = [...new Set(Y.prescripcion.map(x => x.dia))].sort((a, b) => a - b);
    const si = Y.semanaInfo || {};
    const inicio = si.inicio ? new Date(si.inicio + 'T12:00:00') : lunes(Y.hoy);
    const dias = {}; sesiones.forEach((s, i) => { dias[s] = si.dias && si.dias[s] != null ? Number(si.dias[s]) : (POR_DEFECTO[Math.min(7, sesiones.length)] || [])[i] ?? i; });
    return { inicio, dias };
  }
  const enEstaSemana = f => { const w = infoSemana(), a = iso(w.inicio), b = new Date(w.inicio); b.setDate(b.getDate() + 6); return f >= a && f <= iso(b); };
  const fechaSesion = s => { const w = infoSemana(), d = new Date(w.inicio); d.setDate(d.getDate() + (w.dias[s] ?? 0)); return iso(d); };
  const nombreSesion = s => { const f = fechaSesion(s), d = new Date(f + 'T12:00:00'); return `${DIAS_LARGOS[(d.getDay() + 6) % 7]} ${d.getDate()}`; };
  function pintarDias(dias, hechos) {
    const w = infoSemana(), porDia = {};
    Object.entries(w.dias).forEach(([s, d]) => porDia[d] = Number(s));
    $('#dias').className = 'semana-tira'; $('#dias').setAttribute('aria-label', 'Tu semana: toca un día de entrenamiento');
    $('#dias').innerHTML = DIAS.map((letra, i) => {
      const f = new Date(w.inicio); f.setDate(f.getDate() + i);
      const s = porDia[i], fecha = iso(f), hoy = fecha === Y.hoy, hecha = s != null && hechos.has(s);
      const estado = s == null ? 'descanso' : hecha ? 'hecha' : fecha < Y.hoy ? 'pasada' : 'entreno';
      const etiqueta = `${DIAS_LARGOS[i]} ${f.getDate()}${s != null ? `, sesión ${s}${hecha ? ', hecha' : ''}` : ', descanso'}`;
      return s == null
        ? (hoy ? `<button class="dia-s descanso hoy" type="button" data-d="" aria-pressed="${dia == null}" aria-label="${etiqueta}, hoy"><b>${letra}</b><span class="num">${f.getDate()}</span><i>–</i></button>`
          : `<div class="dia-s descanso" aria-label="${etiqueta}"><b>${letra}</b><span class="num">${f.getDate()}</span><i>–</i></div>`)
        : `<button class="dia-s ${estado}${hoy ? ' hoy' : ''}" type="button" data-d="${s}" aria-pressed="${s === dia}" aria-label="${etiqueta}"><b>${letra}</b><span class="num">${f.getDate()}</span><i>${hecha ? '✓' : 'Día ' + s}</i></button>`;
    }).join('');
    $$('#dias [data-d]').forEach(c => c.addEventListener('click', () => elegirDia(c.dataset.d === '' ? null : +c.dataset.d)));
    $('#dias').hidden = !dias.length;
  }

  function elegirDia(d) {
    dia = d; $$('#dias [data-d]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.d === (d == null ? '' : String(d)))));
    pintarHoy();
  }
  /* Hoy no toca entrenar: lo dice claro y, si se saltó un día de esta semana, le propone hacerlo hoy */
  function pintarDescanso() {
    const hechos = new Set(Y.sesiones.map(s => s.dia)), sesiones = [...new Set(Y.prescripcion.map(x => x.dia))].sort((a, b) => a - b);
    const ayer = (() => { const d = new Date(Y.hoy + 'T12:00:00'); d.setDate(d.getDate() - 1); return iso(d); })();
    const sinHacer = sesiones.filter(s => !hechos.has(s) && fechaSesion(s) < Y.hoy).sort((a, b) => fechaSesion(b).localeCompare(fechaSesion(a)));
    const proxima = sesiones.filter(s => !hechos.has(s) && fechaSesion(s) > Y.hoy).sort((a, b) => fechaSesion(a).localeCompare(fechaSesion(b)))[0];
    const f = new Date(Y.hoy + 'T12:00:00'), hoyTxt = `${DIAS_LARGOS[(f.getDay() + 6) % 7]} ${f.getDate()}`;
    $('#hoy-eyebrow').textContent = `Semana ${Y.semana} de ${Y.paciente.semanas} · ${hoyTxt}`;
    $('#sesion-card').hidden = true; $('#before-card').hidden = true; $('#finish-card').hidden = true; $('#ex-h2').hidden = true;
    const falta = sinHacer[0];
    $('#ex-list').innerHTML = `<div class="card descanso-card">
        <p class="eyebrow">Descanso · ${hoyTxt}</p>
        <p class="title">Hoy no tienes ejercicios</p>
        ${falta != null ? `<p class="descanso-falta">${fechaSesion(falta) === ayer ? 'Ayer' : 'El ' + nombreSesion(falta)} no hiciste el <b>Día ${falta}</b>. Complétalo hoy.</p>
          <button class="btn btn-primary btn-block" type="button" id="hacer-falta">Hacer el Día ${falta}</button>`
        : `<p class="soft">Descansa: también es parte del tratamiento.${proxima != null ? ` Tu próximo entreno es el <b>Día ${proxima}</b>, el ${nombreSesion(proxima)}.` : ''}</p>`}
      </div>`;
    $('#hacer-falta')?.addEventListener('click', () => elegirDia(falta));
  }

  const delDia = () => Y.prescripcion.filter(x => x.dia === dia);
  const hecho = id => Y.ejercicios.some(e => e.prescripcionId === id);
  /** Resumen del plan de cardio: «4 series · 4:30 / 6:00 min/km» o «Tirada · 5:30 min/km · 5 km». */
  const resumenCardio = c => !c ? '' : c.modo === 'series'
    ? [`${(c.series || []).length} series`, c.series?.[0] ? [c.series[0].r1, c.series[0].r2].filter(Boolean).join(' / ') + ' min/km' : '', c.objetivo].filter(x => x && x !== ' min/km').join(' · ')
    : ['Tirada', c.ritmo ? c.ritmo + ' min/km' : '', c.objetivo].filter(Boolean).join(' · ');
  const dosis = e => e.tipo === 'cardio' ? (resumenCardio(e.cardio) || (e.indicacion ? e.indicacion.slice(0, 40) : 'Cardio'))
    : [e.series && e.valor ? `${e.series} × ${e.valor}${e.unidad === 's' ? ' s' : ''}` : '', e.kg ? `+${fmt(e.kg)} kg` : '', e.tempo || ''].filter(Boolean).join(' · ');

  function pintarHoy() {
    $('#ex-h2').hidden = false;
    if (dia == null && Y.prescripcion.length) return pintarDescanso();
    const lista = delDia();
    const ses = Y.sesiones.find(s => s.dia === dia), sesionHecha = !!ses, sinHacer = ses?.sinHacer || [];
    $('#hoy-eyebrow').textContent = Y.prescripcion.length ? `Semana ${Y.semana} de ${Y.paciente.semanas} · Día ${dia} · ${nombreSesion(dia)}` : `Semana ${Y.semana} de ${Y.paciente.semanas}`;
    if (!Y.prescripcion.length) {
      $('#sesion-card').hidden = true; $('#before-card').hidden = true; $('#finish-card').hidden = true;
      $('#ex-list').innerHTML = `<p class="vacio">Dani está preparando tu plan. Te avisaremos por email cuando tu primera semana esté lista.</p>`;
      return;
    }
    $('#sesion-card').hidden = false;
    const tipos = new Set(lista.map(e => e.tipo));
    $('#sesion-eyebrow').textContent = sesionHecha ? `Día ${dia} · ${sinHacer.length ? 'guardado' : 'completado'}` : fechaSesion(dia) === Y.hoy ? `Hoy · Día ${dia}` : `Día ${dia} · ${nombreSesion(dia)}`;
    $('#sesion-title').textContent = tipos.size > 1 ? 'Fuerza + cardio' : tipos.has('cardio') ? 'Cardio' : 'Fuerza';
    $('#sesion-min').textContent = '';
    $('#ex-list').innerHTML = '';
    lista.forEach((e, i) => {
      const ok = hecho(e.id), salto = !ok && sesionHecha && sinHacer.includes(e.ejercicio);
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'ex' + (ok ? ' done' : '') + (salto ? ' salto' : '') + (e.tipo === 'cardio' ? ' cardio' : '');
      b.innerHTML = `<span class="ix">${ok ? '<svg width="18" height="18"><use href="#i-check"></use></svg>' : i + 1}</span>
        <span><span class="tag">${e.tipo === 'cardio' ? 'Cardio' : 'Fuerza'}${salto ? ' · no hecho' : ''}</span><span class="name">${esc(e.ejercicio)}</span><br><span class="dose">${esc(dosis(e))}</span></span>
        <span class="state" aria-hidden="true">${ok ? '<svg width="14" height="14"><use href="#i-check"></use></svg>' : ''}</span>`;
      b.setAttribute('aria-label', `${e.ejercicio}, ${dosis(e)}${ok ? ', hecho' : salto ? ', no hecho' : ''}`);
      b.addEventListener('click', () => abrirHoja(e, i, lista.length));
      $('#ex-list').appendChild(b);
    });
    const n = lista.filter(e => hecho(e.id)).length;
    $('#progress-bar').style.transform = `scaleX(${lista.length ? n / lista.length : 0})`;
    $('#progress-text').textContent = sesionHecha ? (sinHacer.length ? `Sesión guardada · ${sinHacer.length} sin hacer` : '¡Sesión completada!') : `${n} de ${lista.length} ejercicios`;
    $('#before-card').hidden = sesionHecha;
    // Se puede guardar la sesión aunque falte algún ejercicio: al guardar se pregunta qué hacer con los que faltan
    $('#finish-card').hidden = sesionHecha;
    const faltan = lista.length - n;
    $('#finish-falta').hidden = !faltan;
    $('#finish-falta').textContent = faltan ? `Te ${faltan === 1 ? 'falta 1 ejercicio' : `faltan ${faltan} ejercicios`}. Si no los vas a hacer, puedes guardar igual la sesión.` : '';
  }

  /* ---------- Hoja de ejercicio ---------- */
  let foco;
  function abrirHoja(e, i, total) {
    actual = e; foco = document.activeElement;
    $('#sheet-cat').textContent = `Ejercicio ${i + 1} de ${total} · ${e.tipo === 'cardio' ? 'Cardio' : 'Fuerza'}`;
    $('#sheet-title').textContent = e.ejercicio;
    const video = $('#video-btn');
    $('#video-dentro').hidden = true; $('#video-dentro').innerHTML = ''; video.hidden = false;
    if (e.video) { video.href = e.video; video.classList.remove('off'); $('#video-note').textContent = 'Ver el vídeo de Dani'; video.removeAttribute('aria-disabled'); }
    else { video.removeAttribute('href'); video.classList.add('off'); $('#video-note').textContent = 'Dani aún no ha añadido el vídeo'; video.setAttribute('aria-disabled', 'true'); }
    const c = e.tipo === 'cardio' ? e.cardio : null;
    const rx = e.tipo === 'cardio' ? (!c ? [] : c.modo === 'series' ? [[(c.series || []).length || '—', 'Series'], [c.objetivo || '—', 'Objetivo']] : [[c.ritmo || '—', 'Ritmo min/km'], [c.objetivo || '—', 'Objetivo']]) : [[e.series || '—', 'Series'], [e.valor || '—', e.unidad === 's' ? 'Segundos' : 'Reps'], [e.tempo || '—', 'Tempo'], [e.descanso || '—', 'Descanso']];
    $('#sheet-rx').innerHTML = rx.map(([v, l]) => `<div><b>${esc(v)}</b><span>${l}</span></div>`).join('');
    $('#sheet-rx').hidden = !rx.length; $('#sheet-rx').classList.toggle('dos', rx.length === 2);
    const tabla = c && c.modo === 'series' && (c.series || []).length;
    $('#cardio-plan').hidden = !tabla;
    $('#cardio-plan').innerHTML = tabla ? `<div class="cp-cab"><span>Serie</span><span>Ritmo 1</span><span>Ritmo 2</span></div>${c.series.map((s, j) => `<div class="cp-fila"><span>${j + 1}</span><b class="num">${esc(s.r1 || '—')}</b><b class="num">${esc(s.r2 || '—')}</b></div>`).join('')}<p class="mute">Ritmos en min/km</p>` : '';
    const ia = e.descripcion ? { como: e.descripcion, claves: [] } : (D.comoSeHace ? D.comoSeHace(e.ejercicio) : null);
    $('#how-card').hidden = !ia;
    if (ia) { $('#how-text').textContent = ia.como; $('#how-claves').innerHTML = ia.claves.map(c => `<li>${esc(c)}</li>`).join(''); }
    $('#spec-card').hidden = !e.indicacion; $('#spec-text').textContent = e.indicacion || '';
    const tec = window.RCDVideosPaciente.correccionDe(Y, e);
    $('#tec-card').hidden = !tec; $('#tec-text').textContent = tec ? tec.comentario : ''; $('#tec-card').onclick = () => { cerrarHoja(); window.RCDVideosPaciente.verCorreccion(tec); };
    const cardio = e.tipo === 'cardio';
    $('#strength-block').hidden = cardio; $('#cardio-block').hidden = !cardio;
    const previo = Y.ejercicios.find(x => x.prescripcionId === e.id);
    if (cardio) {
      $('#c-dist').value = previo?.distancia ?? ''; $('#c-time').value = previo?.tiempo ?? ''; $('#c-vel').value = previo?.velMax ?? '';
    } else {
      $('#col-a').textContent = e.unidad === 's' ? 'Segundos' : 'Reps';
      const guardadas = Y.series.filter(s => s.prescripcionId === e.id).sort((a, b) => a.serie - b.serie);
      const n = Math.max(Number(e.series) || 1, guardadas.length);
      const cont = $('#sheet-sets'); cont.innerHTML = '';
      for (let s = 1; s <= n; s++) {
        const g = guardadas[s - 1];
        const row = document.createElement('div'); row.className = 'set';
        row.innerHTML = `<span class="lbl">Serie ${s}</span>
          <input type="number" inputmode="numeric" class="s-val" value="${esc(g?.valor ?? (parseFloat(e.valor) || ''))}" aria-label="${e.unidad === 's' ? 'Segundos' : 'Repeticiones'} serie ${s}">
          <input type="number" inputmode="decimal" step="0.5" class="s-kg" value="${esc(g?.kg ?? (e.kg || 0))}" aria-label="Kilos extra serie ${s}">
          <button class="tick" type="button" aria-pressed="${g ? g.hecha : false}" aria-label="Serie ${s} hecha"><svg width="18" height="18"><use href="#i-check"></use></svg></button>`;
        const t = $('.tick', row); t.addEventListener('click', () => { t.setAttribute('aria-pressed', String(t.getAttribute('aria-pressed') !== 'true')); etiquetaHoja(); });
        cont.appendChild(row);
      }
    }
    limpiarEscala('exercise');
    if (previo && previo.dolor !== '') { const b = $$('[data-scale="exercise"] button')[previo.dolor]; b?.click(); }
    hojaPrevio = previo; etiquetaHoja();
    $('#scrim').classList.add('open'); $('#sheet').classList.add('open'); $('#sheet').scrollTop = 0;
    setTimeout(() => $('#sheet-title').focus({ preventScroll: true }), 50);
  }
  /* Botón de la hoja: sin series marcadas, «Marcar como hecho» las da todas por hechas; si marcas solo algunas, se guardan solo esas. */
  function etiquetaHoja() {
    const ticks = $$('#sheet-sets .tick'), n = ticks.filter(t => t.getAttribute('aria-pressed') === 'true').length;
    $('#sheet-done').textContent = hojaPrevio ? 'Guardar cambios' : (!ticks.length || !n || n === ticks.length) ? 'Marcar como hecho' : `Guardar ${n} de ${ticks.length} series`;
  }
  function cerrarHoja() { $('#scrim').classList.remove('open'); $('#sheet').classList.remove('open'); foco?.focus?.(); }
  $('#scrim').addEventListener('click', cerrarHoja);
  $('#sheet-close').addEventListener('click', cerrarHoja);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { cerrarHoja(); cerrarQ(); } });
  /* Drive sirve el archivo como «octet-stream» y el iPhone no lo reproduce así: se descarga, se le pone tipo de vídeo y se
     reproduce desde la memoria (los de ejercicios son cortos). Se guarda en la sesión para no volver a bajarlo. */
  const videosDrive = {};
  const blobVideo = b => URL.createObjectURL(new Blob([b], { type: 'video/mp4' }));
  function verVideoDrive(id) {
    const clave = '/__ejercicio/' + id;
    return videosDrive[id] = videosDrive[id] || (async () => {
      // 1) Guardado en el móvil de otra vez
      try { const r = await (await caches.open('rcd-videos')).match(clave); if (r) return blobVideo(await r.blob()); } catch { }
      let b = null;
      // 2) Directo de Drive (si el vídeo es público y el navegador lo deja)
      try { const r = await fetch(`https://drive.usercontent.google.com/download?id=${id}&export=download`); if (r.ok && !/text\/html/.test(r.headers.get('content-type') || '')) b = await r.blob(); } catch { }
      // 3) A través del motor, que es el dueño de los vídeos
      if (!b) { const r = await api('videoEjercicio', { id }); const bin = atob(r.datos), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); b = new Blob([a]); }
      try { (await caches.open('rcd-videos')).put(clave, new Response(b)); } catch { }
      return blobVideo(b);
    })().catch(x => { delete videosDrive[id]; throw x; });
  }
  function aDrive(el, id, e) {
    el.replaceWith(Object.assign(document.createElement('iframe'), { src: `https://drive.google.com/file/d/${id}/preview`, title: 'Vídeo: ' + e.ejercicio, allow: 'autoplay; fullscreen', allowFullscreen: true }));
  }
  // Los vídeos de Drive se ven dentro de la app con el reproductor de Drive; si no es de Drive, se abre aparte como antes
  const idDrive = u => (String(u || '').match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{20,})/) || [])[1];
  $('#video-btn').addEventListener('click', ev => {
    if (!actual?.video) { ev.preventDefault(); return; }
    const id = idDrive(actual.video); if (!id) return;
    ev.preventDefault();
    const box = $('#video-dentro'), e = actual;
    box.innerHTML = `<div class="video-carga" role="status">Cargando el vídeo…</div><a class="mute" href="${esc(e.video)}" target="_blank" rel="noopener">¿No carga? Ábrelo en Drive</a>`;
    box.hidden = false; $('#video-btn').hidden = true;
    verVideoDrive(id).then(url => {
      if (actual !== e) return;
      const v = Object.assign(document.createElement('video'), { src: url, controls: true, loop: true, playsInline: true });
      v.setAttribute('playsinline', ''); v.setAttribute('aria-label', 'Vídeo: ' + e.ejercicio);
      v.addEventListener('error', () => aDrive(v, id, e), { once: true });
      $('.video-carga', box).replaceWith(v); v.play().catch(() => {});
    }).catch(() => { const c = $('.video-carga', box); if (c && actual === e) aDrive(c, id, e); });
  });

  $('#sheet-done').addEventListener('click', async () => {
    const e = actual, btn = $('#sheet-done');
    const datos = { prescripcionId: e.id, dolor: escalas.exercise ?? '' };
    if (e.tipo === 'cardio') Object.assign(datos, { distancia: $('#c-dist').value, tiempo: $('#c-time').value, velMax: $('#c-vel').value });
    else {
      const ticks = $$('#sheet-sets .tick');
      if (!hojaPrevio && !ticks.some(t => t.getAttribute('aria-pressed') === 'true')) ticks.forEach(t => t.setAttribute('aria-pressed', 'true'));   // nada marcado: hecho entero
      datos.series = $$('#sheet-sets .set').map(r => ({ valor: $('.s-val', r).value, kg: $('.s-kg', r).value, hecha: $('.tick', r).getAttribute('aria-pressed') === 'true' }));
    }
    btn.disabled = true;
    try {
      await api('guardarEjercicio', datos);
      Y.ejercicios = Y.ejercicios.filter(x => x.prescripcionId !== e.id).concat([{ prescripcionId: e.id, dolor: datos.dolor, distancia: datos.distancia, tiempo: datos.tiempo, velMax: datos.velMax, fecha: Y.hoy }]);
      if (datos.series) Y.series = Y.series.filter(s => s.prescripcionId !== e.id).concat(datos.series.map((s, i) => ({ prescripcionId: e.id, serie: i + 1, valor: s.valor, kg: s.kg, hecha: s.hecha })));
      cerrarHoja(); pintarHoy();
      toast(datos.dolor !== '' && datos.dolor > 4 ? `Guardado · Dani verá que te dolió ${datos.dolor}/10` : 'Ejercicio guardado');
    } catch (x) { toast(x.message); } finally { btn.disabled = false; }
  });

  /* Guardar la sesión. Si falta algún ejercicio, se pregunta: marcarlo como no hecho y guardar, o terminar la sesión. */
  const dlg = $('#falta-dlg');
  $('#finish-btn').addEventListener('click', () => {
    const faltan = delDia().filter(e => !hecho(e.id));
    if (!faltan.length) return guardarSesion([]);
    $('#falta-title').textContent = faltan.length === 1 ? 'Te falta este ejercicio' : `Te faltan ${faltan.length} ejercicios`;
    $('#falta-lista').innerHTML = faltan.map(e => `<li><b>${esc(e.ejercicio)}</b><span>${esc(dosis(e))}</span></li>`).join('');
    dlg.showModal(); $('#falta-terminar').focus();
  });
  $('#falta-terminar').addEventListener('click', () => {
    dlg.close();
    const primero = delDia().findIndex(e => !hecho(e.id));
    const b = $$('#ex-list .ex')[primero];
    if (b) { b.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); b.classList.add('pendiente'); setTimeout(() => b.classList.remove('pendiente'), 1600); }
  });
  $('#falta-guardar').addEventListener('click', () => { dlg.close(); guardarSesion(delDia().filter(e => !hecho(e.id))); });
  dlg.addEventListener('click', ev => { if (ev.target === dlg) dlg.close(); });   // tocar fuera cierra
  async function guardarSesion(faltan) {
    const btn = $('#finish-btn'); btn.disabled = true;
    try {
      await api('guardarSesion', { dia, dolorAntes: escalas.before ?? '', dolorDespues: escalas.session, dificultad: escalas.dificultad ?? '', minutos: $('#session-min').value, comentario: $('#session-note').value, sinHacer: faltan.map(e => e.id) });
      Y.sesiones.push({ dia, dolorAntes: escalas.before, dolorDespues: escalas.session, dificultad: escalas.dificultad, fecha: Y.hoy, sinHacer: faltan.map(e => e.ejercicio) });
      limpiarEscala('before'); limpiarEscala('session'); limpiarEscala('dificultad'); $('#session-min').value = ''; $('#session-note').value = ''; $('#session-warn').classList.remove('show');
      const dias = [...new Set(Y.prescripcion.map(x => x.dia))].sort((a, b) => a - b);
      pintarDias(dias, new Set(Y.sesiones.map(s => s.dia))); pintarHoy();
      toast(faltan.length ? `Sesión guardada · ${faltan.length} sin hacer` : 'Sesión guardada · ¡buen trabajo!');
    } catch (x) { toast(x.message); btn.disabled = false; }
  }

  /* ---------- Dolor ---------- */
  function lunes(fechaISO) { const d = new Date(fechaISO + 'T12:00:00'); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; }
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  let diaDolor = null;   // día que se está apuntando (null = hoy)
  function pintarDolor() {
    const porFecha = Object.fromEntries(Y.dolor.map(d => [d.fecha, d.dolor]));
    const atras = !!Y.semanaInfo;   // apuntar días anteriores necesita el motor 1.11 o posterior
    const hoy = new Date(Y.hoy + 'T12:00:00'), elegido = diaDolor || Y.hoy;
    $('#weekpain').innerHTML = Array.from({ length: 7 }, (_, k) => {
      const d = new Date(hoy); d.setDate(hoy.getDate() - 6 + k); const f = iso(d), v = porFecha[f];
      const cls = `wp${f === Y.hoy ? ' today' : ''}${f === elegido ? ' sel' : ''}`;
      const dentro = `<b>${DIAS[(d.getDay() + 6) % 7]} ${d.getDate()}</b><span class="num" ${v !== undefined ? `data-level="${nivel(v)}"` : ''}>${v ?? '–'}</span>`;
      return atras ? `<button class="${cls}" type="button" data-f="${f}" aria-pressed="${f === elegido}" aria-label="Dolor del ${DIAS_LARGOS[(d.getDay() + 6) % 7]} ${d.getDate()}: ${v ?? 'sin apuntar'}">${dentro}</button>` : `<div class="${cls}">${dentro}</div>`;
    }).join('');
    $$('#weekpain [data-f]').forEach(b => b.addEventListener('click', () => {
      diaDolor = b.dataset.f === Y.hoy ? null : b.dataset.f; pintarDolor();
      limpiarEscala('daily'); $('#pain-save').disabled = true; $('#pain-good').classList.remove('show'); $('#pain-warn').classList.remove('show');
      const v = porFecha[b.dataset.f]; if (v !== undefined) $$('[data-scale="daily"] button')[v]?.click();
      document.querySelector('#view-dolor .card.q').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }));
    const d = new Date(elegido + 'T12:00:00');
    $('#t-dolor').textContent = diaDolor ? `¿Cuánto te dolió el ${DIAS_LARGOS[(d.getDay() + 6) % 7]}?` : '¿Cuánto te duele hoy?';
    $('#dolor-label').textContent = diaDolor ? `Dolor del ${DIAS_LARGOS[(d.getDay() + 6) % 7]} ${d.getDate()} en el tendón` : 'Dolor de hoy en el tendón';
    $('#dolor-otro').hidden = !atras;
    const ult = Y.dolor.slice(-14);
    if (ult.length) lineas($('#chart-daily'), ult.map(d => d.dolor), { max: 10, limite: 4, ticks: [0, 5, 10], etiquetas: ult.map((d, i) => i === 0 || i === ult.length - 1 ? d.fecha.slice(8) + '/' + d.fecha.slice(5, 7) : '') });
    else vacio($('#chart-daily'), 'Aquí verás tu dolor de cada día');
  }
  $('#pain-save').addEventListener('click', async () => {
    const btn = $('#pain-save'); btn.disabled = true;
    try {
      const fecha = diaDolor || Y.hoy;
      await api('guardarDolor', { dolor: escalas.daily, nota: $('#daily-note').value, fecha });
      Y.dolor = Y.dolor.filter(d => d.fecha !== fecha).concat([{ fecha, dolor: escalas.daily }]).sort((a, b) => a.fecha < b.fecha ? -1 : 1);
      guardarCopia(Y);
      toast(diaDolor ? 'Dolor de ese día guardado' : 'Dolor de hoy guardado');
      diaDolor = null; $('#daily-note').value = ''; pintarDolor(); if (fecha === Y.hoy) $('#dot-dolor').hidden = true;
    } catch (x) { toast(x.message); btn.disabled = false; }
  });

  /* ---------- Semana: encuesta y revisión mensual ---------- */
  const respuestas = {};
  function pintarSemana() {
    const sE = Y.encuestaSemana || Y.semana;   // la encuesta del domingo va de la semana que termina
    $('#semana-eyebrow').textContent = `Diario de progreso semanal · Semana ${sE}`;
    $('#semana-sub').textContent = `Con esto Dani prepara tu semana ${sE + 1}. Te lleva 2 minutos.`;
    // Solo se rellena desde el correo del domingo hasta el lunes (motor 1.12). Si el motor es antiguo, siempre abierta.
    const cerrada = !Y.encuestaHecha && Y.encuestaAbierta === false;
    $('#survey-done').hidden = !Y.encuestaHecha; $('#survey-wrap').hidden = Y.encuestaHecha || cerrada;
    $('#survey-cerrada').hidden = !cerrada;
    if (cerrada) $('#survey-cerrada-text').textContent = `Se abre ${Y.encuestaAbre || 'el domingo'} y te avisaremos. Con ella Dani prepara tu semana ${sE + 1}.`;
    $('#semana-sub').hidden = cerrada;
    const rm = Y.revisionMensual;
    $('#month-card').hidden = !rm;
    if (rm) {
      const C = D.cuestionarios?.[rm.tipo];
      $('#month-eyebrow').textContent = `Revisión del mes ${rm.mes}${rm.hecha ? ' · hecha' : ' · toca esta semana'}`;
      $('#month-text').innerHTML = C ? `<b>Cuestionario ${esc(C.nombre)}</b> · 5 minutos. Sirve para medir tu mejora de forma objetiva.` : 'Revisión mensual.';
      $('#visa-start').hidden = !C || rm.hecha;
    }
    const wa = Y.contacto?.whatsapp || D.config.whatsapp;
    $('#call-wa').href = `https://wa.me/${wa}?text=` + encodeURIComponent(`Hola Dani, soy ${Y.paciente.nombre.split(' ')[0]}. Me gustaría hacer la videollamada de seguimiento${rm ? ' del mes ' + rm.mes : ''}.`);
    const cal = Y.contacto?.reservaCalendario; $('#call-cal').hidden = !cal; if (cal) $('#call-cal').href = cal;
    if (!Y.encuestaHecha && !cerrada) pintarEncuesta();
  }
  const preguntas = () => D.encuesta.filter(s => s.id);
  function contarEncuesta() {
    const n = preguntas().filter(s => respuestas[s.id] !== undefined && respuestas[s.id] !== '').length, t = preguntas().length;
    $('#survey-count').textContent = `${n} de ${t} respondidas`;
    $('#survey-bar').style.transform = `scaleX(${n / t})`;
    $('#week-send').disabled = n < t;
  }
  function pintarEncuesta() {
    const box = $('#survey'); box.innerHTML = ''; box.style.display = 'grid'; box.style.gap = '14px';
    D.encuesta.forEach(s => {
      if (s.section) { const h = document.createElement('div'); h.className = 'survey-section'; h.innerHTML = `<h2>${esc(s.section)}</h2>${s.intro ? `<p class="mute">${esc(s.intro)}</p>` : ''}`; box.appendChild(h); return; }
      const c = document.createElement('div'); c.className = 'card q';
      if (s.num) {
        c.innerHTML = `<label for="sv-${s.id}">${esc(s.q)}</label><input id="sv-${s.id}" type="number" inputmode="decimal" min="0" step="${s.step}" placeholder="${s.placeholder}">`;
        $('input', c).addEventListener('input', ev => { respuestas[s.id] = ev.target.value; contarEncuesta(); });
      } else if (s.opts) {
        c.innerHTML = `<p class="label">${esc(s.q)}</p><div class="chips">${s.opts.map(o => `<button class="chip" type="button" aria-pressed="false">${esc(o)}</button>`).join('')}</div>`;
        $$('.chip', c).forEach(ch => ch.addEventListener('click', () => { $$('.chip', c).forEach(x => x.setAttribute('aria-pressed', String(x === ch))); respuestas[s.id] = ch.textContent; contarEncuesta(); }));
      } else {
        c.innerHTML = `<p class="label">${esc(s.q)}</p>${s.hint ? `<p class="mute">${esc(s.hint)}</p>` : ''}<div class="scale"></div><div class="scale-legend"><span>1 · ${esc(s.lo)}</span><span>10 · ${esc(s.hi)}</span></div>`;
        escala010($('.scale', c), { min: 1, max: 10, neutral: true, onPick: n => { respuestas[s.id] = n; contarEncuesta(); } });
      }
      box.appendChild(c);
    });
    contarEncuesta();
  }
  $('#week-send').addEventListener('click', async () => {
    const btn = $('#week-send'); btn.disabled = true;
    try {
      const r = { ...respuestas }; ['pasos', 'sueno'].forEach(k => { if (r[k] !== undefined) r[k] = Number(String(r[k]).replace(',', '.')); });
      await api('guardarEncuesta', { respuestas: r });
      Y.encuestaHecha = true; pintarSemana(); $('#dot-semana').hidden = !(Y.revisionMensual && !Y.revisionMensual.hecha); window.scrollTo({ top: 0 });
      toast('Encuesta enviada a Dani');
    } catch (x) { toast(x.message); btn.disabled = false; }
  });

  /* ---------- Cuestionario mensual ---------- */
  let qTipo = null, qResp = [], qAlta = false;
  // Cuestionario pedido como prueba de alta (desde «Dani te pide una prueba»)
  window.RCDPaciente = Object.assign(window.RCDPaciente || {}, { abrirCuestionario: tipo => { qAlta = true; abrirQ(tipo); } });
  function abrirQ(id) {
    const C = D.cuestionarios?.[id]; if (!C) return;
    qTipo = id; qResp = [];
    $('#q-eyebrow').textContent = qAlta ? 'Prueba de alta' : `Revisión del mes ${Y.revisionMensual?.mes ?? ''}`;
    $('#q-title').textContent = 'Cuestionario ' + C.nombre; $('#q-intro').textContent = C.intro; $('#q-draft').hidden = C.texto !== 'traduccion';
    const box = $('#q-items'); box.innerHTML = '';
    const act = () => {
      const n = C.items.filter((it, i) => it.tipo === 'rama' ? qResp[i]?.i != null : qResp[i] != null).length;
      $('#q-score').textContent = D.puntuar(id, qResp); $('#q-left').textContent = `de ${C.max} · ${n}/${C.items.length} respondidas`; $('#q-send').disabled = n < C.items.length;
    };
    const lista = (ops, cb) => { const d = document.createElement('div'); d.className = 'optlist';
      ops.forEach((o, k) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'opt'; b.textContent = o; b.setAttribute('aria-pressed', 'false');
        b.addEventListener('click', () => { $$('.opt', d).forEach(x => x.setAttribute('aria-pressed', String(x === b))); cb(k); }); d.appendChild(b); }); return d; };
    C.items.forEach((it, i) => {
      const c = document.createElement('div'); c.className = 'card q';
      c.innerHTML = `<p class="qnum">${i + 1} de ${C.items.length}</p><p class="label">${esc(it.q)}</p>${it.ayuda ? `<p class="mute">${esc(it.ayuda)}</p>` : ''}`;
      if (it.tipo === 'escala') {
        const sc = document.createElement('div'); sc.className = 'scale'; c.appendChild(sc);
        const lg = document.createElement('div'); lg.className = 'scale-legend'; lg.innerHTML = `<span>0 · ${esc(it.lo)}</span><span>10 · ${esc(it.hi)}</span>`; c.appendChild(lg);
        escala010(sc, { neutral: true, onPick: n => { qResp[i] = n; act(); } });
      } else if (it.tipo === 'opciones') c.appendChild(lista(it.opciones.map(o => o[0]), k => { qResp[i] = k; act(); }));
      else if (it.tipo === 'rama') {
        const sub = document.createElement('div'); sub.style.cssText = 'display:grid;gap:10px';
        c.appendChild(lista(it.ramas.map(r => r.id + '. ' + r.q.split('. ')[0].split(', ¿')[0] + '.'), k => {
          const r = it.ramas[k]; qResp[i] = { rama: r.id, i: null }; act();
          sub.innerHTML = `<p class="soft">${esc(r.q)}</p>`; sub.appendChild(lista(it.tiempos, t => { qResp[i] = { rama: r.id, i: t }; act(); }));
        }));
        c.appendChild(sub);
      }
      box.appendChild(c);
    });
    act(); $('#qsheet').scrollTop = 0; $('#qsheet').classList.add('open'); $('#q-foot').hidden = false;
  }
  function cerrarQ() { $('#qsheet').classList.remove('open'); $('#q-foot').hidden = true; }
  $('#q-close').addEventListener('click', cerrarQ);
  $('#visa-start').addEventListener('click', () => { qAlta = false; abrirQ(Y.revisionMensual?.tipo); });
  $('#q-send').addEventListener('click', async () => {
    const btn = $('#q-send'); btn.disabled = true;
    const punt = D.puntuar(qTipo, qResp);
    try {
      await api('guardarCuestionario', { tipo: qTipo, puntuacion: punt, respuestas: qResp });
      if (Y.revisionMensual && Y.revisionMensual.tipo === qTipo) Y.revisionMensual.hecha = true;
      (Y.alta || []).forEach(a => { if (a.pedida && a.cuestionario === qTipo) { a.pedida = false; a.resultado = punt + ' puntos'; } });
      cerrarQ(); pintarSemana(); pintarVideos(); toast(`Enviado · ${punt} puntos`);
    } catch (x) { toast(x.message); btn.disabled = false; }
  });

  /* ---------- Progreso ---------- */
  let P = null;
  async function pintarProgreso() {
    const p = Y.paciente;
    $('#prog-eyebrow').textContent = `Gráficas de mejora · desde el ${new Date(p.fechaInicio + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}`;
    const t = D.plantillas.find(x => x.id === p.plantilla);
    const FP = window.RCDUI.fasesPaciente(p, t, Y.semana);
    if (FP.fases.length) {
      $('#phases').innerHTML = FP.fases.map((f, i) => `<div class="ph ${i < FP.actual ? 'done' : i === FP.actual ? 'now' : ''}" style="flex-basis:${(f.a - f.de + 1) / FP.total * 100}%"><i></i><b>${esc(f.nombre)}</b></div>`).join('');
      const fase = FP.fases[FP.actual];
      $('#phase-text').innerHTML = `Estás en la fase <b class="text-coral">${esc(fase?.nombre ?? '')}</b> · semana ${Y.semana} de ${p.semanas}.`;
    } else { $('#phases').innerHTML = ''; $('#phase-text').textContent = `Semana ${Y.semana} de ${p.semanas}.`; }
    $('#alta-list').innerHTML = Y.alta.length ? Y.alta.map(a => `<li><b>${esc(a.prueba)}</b><span>${esc(a.criterio)}${a.resultado ? ` · <b class="soft">tu resultado: ${esc(a.resultado)}</b>` : ''}</span><em>${a.superada ? 'Superada' : 'Pendiente'}</em></li>`).join('') : '<li><span>Dani te dirá tus pruebas de alta.</span></li>';
    window.RCDVideosPaciente.pintarProgreso($('#videos-prog'), Y);
    try { P = await api('progreso'); } catch (x) { toast(x.message); return; }
    const S = s => 'S' + s;
    const dol = P.dolor, adh = P.adherencia.filter(a => a.valor !== null && a.valor !== '');
    const ultD = dol[dol.length - 1], primD = dol[0];
    const pasos = P.pasos.filter(x => x.pasos).sort((a, b) => a.semana - b.semana);
    $('#stats').innerHTML = [
      ['Dolor medio', ultD ? fmt(ultD.media) : '—', ultD && primD && dol.length > 1 ? `${ultD.media <= primD.media ? '−' : '+'}${fmt(Math.abs(Math.round((ultD.media - primD.media) * 10) / 10))} vs S${primD.semana}` : `semana ${Y.semana}`, ultD && primD && ultD.media > primD.media],
      ['Adherencia', adh.length ? adh[adh.length - 1].valor + '%' : '—', 'esta semana'],
      ['Pasos / día', pasos.length ? fmt((pasos[pasos.length - 1].pasos / 1000).toFixed(1)) + 'k' : '—', 'de tu encuesta'],
    ].map(([l, v, d, malo]) => `<div class="stat"><span>${l}</span><b>${v}</b><em class="${malo ? 'lvl-high' : 'up'}">${esc(d)}</em></div>`).join('');
    if (dol.length) lineas($('#chart-weekly'), dol.map(d => d.media), { max: 10, limite: 4, ticks: [0, 5, 10], etiquetas: dol.map(d => S(d.semana)) }); else vacio($('#chart-weekly'), 'Apunta tu dolor cada día para ver la gráfica');
    graficaDificultad($('#chart-dif'), P.dificultad, 'Aparecerá cuando termines tu primera sesión');
    if (adh.length) lineas($('#chart-adh'), adh.map(a => a.valor), { max: 100, ticks: [0, 50, 100], etiquetas: adh.map(a => S(a.semana)), unidad: '%', yFmt: v => v + '%' }); else vacio($('#chart-adh'));
    const fu = P.fuerza;
    $('#ex-pick').innerHTML = fu.map((f, i) => `<button class="chip" type="button" data-i="${i}" aria-pressed="${i === 0}">${esc(f.ejercicio)}</button>`).join('');
    const verFuerza = i => {
      $$('#ex-pick .chip').forEach(c => c.setAttribute('aria-pressed', String(+c.dataset.i === i)));
      const s = fu[i].semanas, et = s.map(x => S(x.semana));
      const e1 = escala(s.map(x => x.tonelaje), 10), e2 = escala(s.map(x => x.rm), 10);
      lineas($('#chart-ton'), s.map(x => x.tonelaje), { max: e1.max, ticks: e1.ticks, etiquetas: et, unidad: ' kg' });
      lineas($('#chart-rm'), s.map(x => x.rm), { max: e2.max, ticks: e2.ticks, etiquetas: et, unidad: ' kg' });
    };
    if (fu.length) { $$('#ex-pick .chip').forEach(c => c.addEventListener('click', () => verFuerza(+c.dataset.i))); verFuerza(0); }
    else { vacio($('#chart-ton'), 'Aparecerá cuando apuntes series con peso'); vacio($('#chart-rm')); }
    const ca = P.cardio;
    if (ca.length) {
      const e1 = escala(ca.map(c => c.distancia), 5), e2 = escala(ca.map(c => c.velMax), 10);
      barras($('#chart-dist'), ca.map(c => c.distancia), { max: e1.max, ticks: e1.ticks, etiquetas: ca.map(c => S(c.semana)) });
      lineas($('#chart-vel'), ca.map(c => c.velMax), { max: e2.max, ticks: e2.ticks, etiquetas: ca.map(c => S(c.semana)), unidad: ' km/h' });
    } else { vacio($('#chart-dist'), 'Aparecerá cuando apuntes tu cardio'); vacio($('#chart-vel')); }
    if (pasos.length) { const e = escala(pasos.map(x => x.pasos), 10000); barras($('#chart-steps'), pasos.map(x => x.pasos), { max: e.max, ticks: e.ticks, etiquetas: pasos.map(x => S(x.semana)), yFmt: v => v / 1000 + 'k', valFmt: v => fmt((v / 1000).toFixed(1)) + 'k' }); }
    else vacio($('#chart-steps'), 'Aparecerá con tu encuesta semanal');
  }

  /* ---------- Instalar como app (service worker) y notificaciones ---------- */
  window.RCDUI.vigilarVersion('sw.js');
  const swListo = ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost'))
    ? navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).catch(() => null) : Promise.resolve(null);
  const b64aBytes = s => { const p = '='.repeat((4 - s.length % 4) % 4); const b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
  const esIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const instalada = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  async function pintarAvisos() {
    const card = $('#avisos-card'), clave = Y?.avisos?.clave;
    card.hidden = true; card.classList.remove('solo-texto'); $('#avisos-btn').hidden = false;
    if (!clave) return;                                   // Dani aún no ha activado las notificaciones
    if (esIOS && !instalada) {                            // en iPhone solo funcionan con la app en la pantalla de inicio
      card.hidden = false; card.classList.add('solo-texto'); $('#avisos-btn').hidden = true;
      $('#avisos-text').textContent = 'Para recibir avisos en el iPhone, añade la app a tu pantalla de inicio: botón Compartir → «Añadir a pantalla de inicio», y ábrela desde ahí.';
      return;
    }
    if (!('PushManager' in window) || !('Notification' in window) || Notification.permission === 'denied') return;
    const reg = await swListo; if (!reg) return;
    const sub = await reg.pushManager.getSubscription();
    if (sub && Notification.permission === 'granted') return; // ya activadas en este móvil
    card.hidden = false; $('#avisos-text').textContent = 'Te avisaremos en el móvil cuando Dani publique tu nueva semana.';
  }
  $('#avisos-btn').addEventListener('click', async () => {
    const btn = $('#avisos-btn'); btn.disabled = true;
    try {
      const permiso = await Notification.requestPermission();
      if (permiso !== 'granted') { toast('Sin permiso no podemos avisarte. Puedes activarlo en los ajustes del móvil.'); $('#avisos-card').hidden = true; return; }
      const reg = await swListo;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64aBytes(Y.avisos.clave) });
      await api('guardarAviso', { suscripcion: sub.toJSON() });
      $('#avisos-card').hidden = true; toast('Notificaciones activadas en este móvil');
    } catch (x) { toast(x.message || 'No se han podido activar las notificaciones.'); }
    finally { btn.disabled = false; }
  });

  /* ---------- Plan y pagos ---------- */
  const eur = n => (Math.round((Number(n) || 0) * 100) / 100).toLocaleString('es-ES', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' €';
  const fechaLarga = f => f ? new Date(f + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long' }) : '';
  const diasHasta = f => Math.round((new Date(f + 'T12:00:00') - new Date(Y.hoy + 'T12:00:00')) / 86400000);
  /** Pago que toca ya (vencido o en los próximos 3 días) y que Dani aún no ha marcado como cobrado. */
  const pagoQueToca = () => (Y.finanzas?.pagos || []).find(x => !x.pagado && x.vence && diasHasta(x.vence) <= 3);
  function pintarPagoAviso() {
    const p = pagoQueToca();
    $('#pago-aviso').hidden = !p; $('#dot-plan').hidden = !p;
    if (!p) return;
    const d = diasHasta(p.vence);
    $('#pago-aviso-text').innerHTML = `<b>${esc(p.concepto)} · ${eur(p.importe)}</b> — ${d < 0 ? `venció el ${fechaLarga(p.vence)}` : d === 0 ? 'vence hoy' : `vence el ${fechaLarga(p.vence)}`}. Si ya lo has pagado, Dani lo marcará en cuanto lo vea.`;
  }
  $('#pago-aviso-ver').addEventListener('click', () => $('.tab[data-view="plan"]').click());
  function pintarPlan() {
    const f = Y.finanzas || {}, t = D.plantillas.find(x => x.id === Y.paciente.plantilla);
    const cont = $('#plan-body');
    if (!f.plan && !(f.pagos || []).length) { cont.innerHTML = '<p class="vacio">Dani aún no ha añadido los datos de tu plan. Si tienes dudas sobre pagos, escríbele por WhatsApp.</p>'; return; }
    const hechos = f.pagos.filter(x => x.pagado).length;
    cont.innerHTML = `
      <div class="card plan-card">
        <p class="eyebrow">${esc(t ? t.nombre : 'Tu tratamiento')}</p>
        <p class="plan-nombre">${esc(f.plan?.nombre || Y.paciente.plan || 'Tu plan')}</p>
        <p class="soft">${Y.paciente.semanas} semanas · ${f.pagos.length} pago${f.pagos.length === 1 ? '' : 's'}</p>
        <p class="plan-total num">${eur(f.total)}</p>
        <div class="bar" aria-hidden="true"><i style="transform:scaleX(${f.total ? f.pagado / f.total : 0})"></i></div>
        <div class="plan-cifras"><span>Has pagado <b class="lvl-ok">${eur(f.pagado)}</b></span><span>Falta <b>${eur(f.pendiente)}</b></span></div>
      </div>
      <h2>Pagos · ${hechos} de ${f.pagos.length} completados</h2>
      <div class="list">${f.pagos.map(x => {
        const d = x.vence ? diasHasta(x.vence) : null, vencido = !x.pagado && d !== null && d < 0;
        return `<div class="card pago ${x.pagado ? 'ok' : vencido ? 'vencido' : ''}">
          <div class="pago-top"><b>${esc(x.concepto)}</b><b class="num">${eur(x.importe)}</b></div>
          <p class="mute">${x.pagado ? `Pagado${x.fechaPago ? ' el ' + esc(fechaLarga(x.fechaPago)) : ''}${x.metodo ? ' · ' + esc(x.metodo) : ''}` : vencido ? `<span class="lvl-high">Pendiente · venció el ${esc(fechaLarga(x.vence))}</span>` : `Pendiente${x.vence ? ' · a pagar antes del ' + esc(fechaLarga(x.vence)) : ''}`}</p>
          <div class="pago-pie"><span class="estado ${x.pagado ? 'ok' : ''}">${x.pagado ? '✓ Completado' : 'No pagado'}</span>
            ${x.factura ? `<a class="btn btn-ghost" href="${esc(x.factura)}" target="_blank" rel="noopener">Ver factura</a>` : x.pagado ? '<span class="mute">Factura pendiente</span>' : ''}</div>
        </div>`;
      }).join('')}</div>
      <p class="mute">¿Algún dato no cuadra? Escríbele a Dani por WhatsApp.</p>`;
  }

  /* ---------- Tarjeta «Instala la app» (después de entrar, si aún la usa desde el navegador) ---------- */
  let promptInstalar = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); promptInstalar = e; pintarInstalar(); });
  function pintarInstalar() {
    const card = $('#instalar-card'); if (!card) return;
    let oculta = false; try { oculta = localStorage.getItem('rcd_instalar_oculta') === '1'; } catch { }
    if (instalada || oculta || !Y) { card.hidden = true; return; }
    card.hidden = false;
    $('#instalar-text').innerHTML = esIOS
      ? 'Pulsa <b>Compartir</b> (el cuadrado con la flecha) → <b>«Añadir a pantalla de inicio»</b>. En el iPhone la app instalada te pedirá entrar otra vez: usa el código de Dani o saca uno aquí. <button class="btn btn-ghost" type="button" id="instalar-codigo" style="margin-top:8px">Sacar código para la app</button><span id="instalar-cod" class="instalar-cod" hidden></span>'
      : promptInstalar ? 'Tenla en tu pantalla de inicio como una app más, sin tener que buscar el enlace.'
      : 'En el menú <b>⋮</b> del navegador → <b>«Instalar aplicación»</b> o «Añadir a pantalla de inicio». Después, ábrela siempre desde el icono.';
    $('#instalar-btn').hidden = !promptInstalar;
    // Samsung Internet: Play Protect marca como «no segura» la app instalada desde ahí; con Chrome no pasa
    if (/SamsungBrowser/i.test(navigator.userAgent)) $('#instalar-text').innerHTML = 'Para instalarla sin avisos, ábrela en <b>Chrome</b>: copia la dirección <b>app.rcdclinic.com</b>, pégala en Chrome y allí pulsa <b>⋮ → «Instalar aplicación»</b>. Desde el navegador de Samsung, el móvil puede decir que es una app «no segura» (no lo es).';
    $('#instalar-codigo')?.addEventListener('click', async e => {
      const b = e.currentTarget; b.disabled = true;
      try {
        const r = await api('codigoApp');
        const c = $('#instalar-cod'); c.hidden = false; b.hidden = true;
        c.innerHTML = `Tu código: <b class="num">${esc(r.codigo)}</b>. Abre la app desde el icono, escribe <b>${esc(r.email)}</b>, pulsa «Tengo un código» y escríbelo. Vale ${r.minutos} minutos.`;
      } catch (x) { toast(x.message); b.disabled = false; }
    });
  }
  $('#instalar-btn').addEventListener('click', async () => {
    if (!promptInstalar) return; promptInstalar.prompt();
    const r = await promptInstalar.userChoice.catch(() => null); promptInstalar = null;
    if (r && r.outcome === 'accepted') { $('#instalar-card').hidden = true; toast('¡Instalada! Ábrela desde el icono'); } else pintarInstalar();
  });
  $('#instalar-x').addEventListener('click', () => { try { localStorage.setItem('rcd_instalar_oculta', '1'); } catch { } $('#instalar-card').hidden = true; });

  $('#tema-btn').addEventListener('click', () => window.RCDTema.cambiar());

  /* ---------- Arranque: enlace personal («¿Eres tú?»), sesión guardada o entrada con email ---------- */
  const invitacion = window.RCDInvitacion?.leerDeLaDireccion();
  const enlaceCorreo = (() => { const m = location.hash.match(/[#&]e=([0-9a-f]{32,128})/i); if (!m) return null; try { history.replaceState(null, '', location.pathname + location.search); } catch { } return m[1].toLowerCase(); })();
  async function entrarConCorreo() {
    $('#acceso').hidden = true; $('#cargando').hidden = false;
    try { const r = await api('entrarConEnlace', { enlace: enlaceCorreo }); api.setToken(r.token); cargar(); }
    catch (e) { toast(e.message); mostrarAcceso(); }
  }
  const enMovil = esIOS || /android/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (enlaceCorreo && enMovil && !instalada) {
      // Desde el correo en el móvil: un enlace no abre la app instalada (iPhone nunca; Android no desde Gmail).
      // Le enseñamos el icono para que la abra desde la pantalla de inicio, aunque en el navegador ya tenga sesión.
      $('#cargando').hidden = true; $('#acceso').hidden = true;
      const caja = document.createElement('section'); caja.id = 'abrir-app'; $('#acceso').before(caja);   // aparte, para no borrar el formulario de entrada
      caja.innerHTML = `<div class="login abrir-app">
        <div class="login-brand"><svg class="spark"><use href="#spark"></use></svg><div><b>RCD CLINIC</b><small>Readapta con Dani</small></div></div>
        <h1>Abre RCD</h1>
        <div class="card abrir-icono"><img src="img/icono-180.png" alt="" width="72" height="72"><p>¿Tienes la app en tu pantalla de inicio? Ciérrame y <b>toca este icono</b> en tu móvil: lo tendrás todo ahí, con tus avisos.</p></div>
        <button class="btn btn-primary btn-block" type="button" id="abrir-aqui">Seguir aquí, en el navegador</button>
        <p class="mute">Si todavía no la tienes instalada, sigue aquí y te explicamos cómo añadirla.</p></div>`;
      $('#abrir-aqui').addEventListener('click', () => { caja.remove(); if (api.conToken()) { $('#cargando').hidden = false; cargar(); } else entrarConCorreo(); });
  } else if (enlaceCorreo && !api.conToken()) entrarConCorreo();
  else if (api.conToken()) cargar();
  else if (invitacion) {
    $('#cargando').hidden = true; $('#acceso').hidden = false;
    window.RCDInvitacion.pantalla($('#acceso'), api, invitacion, {
      alEntrar: () => { $('#acceso').hidden = true; cargar(); },
      usarEmail: () => mostrarAcceso(),
    });
  } else mostrarAcceso();
})();
