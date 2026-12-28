/* RCD · semanas en el panel: esquema de la semana (lo planificado y lo hecho), tira L–D para elegir los días de
   entrenar al preparar la semana, visión global de Registros y selector de frecuencia del recordatorio de dolor. */
(() => {
  const { $, $$, esc, fmt, nivel } = window.RCDUI;
  const LETRAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  const LARGOS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
  const POR_DEFECTO = { 1: [0], 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6] };
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const hoyISO = () => iso(new Date());
  const masDias = (f, n) => { const d = new Date(f + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
  const lunesDe = f => { const d = new Date(f + 'T12:00:00'); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return iso(d); };
  const corta = f => new Date(f + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }).replace('.', '');
  const rango = ini => { const a = new Date(ini + 'T12:00:00'), b = new Date(masDias(ini, 6) + 'T12:00:00'); return a.getMonth() === b.getMonth() ? `${a.getDate()}–${b.getDate()} ${b.toLocaleDateString('es-ES', { month: 'short' }).replace('.', '')}` : `${corta(ini)} – ${corta(masDias(ini, 6))}`; };
  const sesionesDe = (F, s) => [...new Set(F.prescripcion.filter(x => x.semana === s).map(x => x.dia))].sort((a, b) => a - b);
  const reparto = sesiones => { const o = {}; sesiones.forEach((s, i) => { o[s] = (POR_DEFECTO[Math.min(7, sesiones.length)] || [])[i] ?? i; }); return o; };

  /** Semana del calendario de la semana s del plan: lunes de inicio, {sesión: día} y las 7 fechas. */
  function info(F, s) {
    const g = (F.semanas || []).find(x => x.semana === s), sesiones = sesionesDe(F, s);
    let inicio = g?.inicio;
    if (!inicio) { const base = (F.semanas || []).find(x => x.semana === s - 1)?.inicio; inicio = base ? masDias(base, 7) : lunesDe(masDias(F.paciente.fechaInicio || hoyISO(), (s - 1) * 7)); }
    const dias = g?.dias && Object.keys(g.dias).length ? Object.fromEntries(Object.entries(g.dias).map(([k, v]) => [Number(k), Number(v)])) : reparto(sesiones);
    return { semana: s, inicio, dias, sesiones, fechas: Array.from({ length: 7 }, (_, i) => masDias(inicio, i)) };
  }

  /* ================= Revisión semanal: esquema + sesiones de la semana ================= */
  function esquema(cont, contSes, F, s) {
    const w = info(F, s), hoy = hoyISO(), porDia = {};
    Object.entries(w.dias).forEach(([ses, d]) => porDia[d] = Number(ses));
    const hechas = F.sesiones.filter(x => x.semana === s);
    const dolor = Object.fromEntries(F.dolor.map(d => [d.fecha, d]));
    const celdas = w.fechas.map((f, i) => {
      const ses = porDia[i], h = ses != null ? hechas.find(x => x.dia === ses) : null;
      const estado = ses == null ? 'descanso' : h ? 'hecha' : f < hoy ? 'falta' : 'pendiente';
      const otroDia = h && h.fecha && h.fecha !== f ? `<small>hecha el ${corta(h.fecha)}</small>` : '';
      const dentro = ses == null ? '<span class="sr">Descanso</span><i class="es-desc" aria-hidden="true"></i>'
        : `<b class="es-s">Día ${ses} ${estado === 'hecha' ? '✓' : estado === 'falta' ? '✗' : ''}</b>${h ? `<span class="es-d num" title="Dolor antes → después">${h.dolorAntes === '' || h.dolorAntes == null ? '—' : h.dolorAntes}→${h.dolorDespues}</span>${h.dificultad !== '' && h.dificultad != null ? `<small class="lvl-${nivel(h.dificultad)}" title="Dificultad de la sesión">dif. ${h.dificultad}</small>` : ''}${h.minutos ? `<small>${h.minutos} min</small>` : ''}${h.sinHacer?.length ? `<small class="lvl-mid" title="${esc(h.sinHacer.join(', '))}">${h.sinHacer.length} sin hacer</small>` : ''}` : `<small>${estado === 'falta' ? 'no la hizo' : 'pendiente'}</small>`}${otroDia}`;
      const dd = dolor[f];
      return `<div class="es-dia ${estado}${f === hoy ? ' hoy' : ''}"><p class="es-cab"><b>${LETRAS[i]}</b> ${new Date(f + 'T12:00:00').getDate()}</p><div class="es-caja">${dentro}</div>
        <p class="es-dolor" title="Dolor diario">${dd ? `<span class="lvl-${nivel(dd.dolor)} num">${dd.dolor}</span>` : '<span class="mute">—</span>'}</p></div>`;
    });
    const plan = w.sesiones.length, hechasN = hechas.length, faltan = w.sesiones.filter(ses => !hechas.some(x => x.dia === ses) && w.fechas[w.dias[ses]] < hoy).length;
    cont.innerHTML = `<div class="esquema-grid">${celdas.join('')}</div>
      <p class="mute es-pie">${plan ? `${hechasN} de ${plan} sesiones hechas${faltan ? ` · <span class="lvl-high">${faltan} sin hacer</span>` : ''}` : 'Esta semana no tiene sesiones publicadas.'} · Debajo de cada día, su dolor diario. En cada sesión, dolor antes → después.</p>`;
    // Sesiones de la semana con sus comentarios, y las notas del dolor diario
    const items = hechas.map(x => ({ f: x.fecha, t: `Día ${x.dia} · ${LARGOS[(new Date(x.fecha + 'T12:00:00').getDay() + 6) % 7]} ${corta(x.fecha)}`, s: `Antes ${x.dolorAntes === '' || x.dolorAntes == null ? '—' : x.dolorAntes} · después ${x.dolorDespues}${x.dificultad !== '' && x.dificultad != null ? ` · dificultad ${x.dificultad}` : ''}${x.minutos ? ` · ${x.minutos} min` : ''}${x.sinHacer?.length ? ` · sin hacer: ${x.sinHacer.join(', ')}` : ''}`, c: x.comentario, v: x.dolorDespues }))
      .concat(F.dolor.filter(d => d.nota && w.fechas.includes(d.fecha)).map(d => ({ f: d.fecha, t: `Dolor diario · ${corta(d.fecha)}`, s: '', c: d.nota, v: d.dolor })))
      .sort((a, b) => a.f.localeCompare(b.f));
    contSes.innerHTML = items.length ? items.map(x => `<div class="log-item"><span class="d">${corta(x.f)}</span><div><b>${esc(x.t)}</b>${x.s ? `<p class="mute">${esc(x.s)}</p>` : ''}${x.c ? `<p class="soft" style="font-size:14px;margin-top:4px">«${esc(x.c)}»</p>` : ''}</div>${x.v !== null && x.v !== '' && x.v != null ? `<span class="v lvl-${nivel(x.v)}">${x.v}</span>` : '<span></span>'}</div>`).join('')
      : '<p class="mute">Sin sesiones ni comentarios esta semana.</p>';
    return w;
  }

  /* ================= Registros: visión global semana a semana ================= */
  function registros(cont, F, irASemana) {
    const ultima = Math.max(F.semana, ...F.prescripcion.map(x => x.semana), 1), hoy = hoyISO();
    const filas = Array.from({ length: ultima }, (_, k) => {
      const s = k + 1, w = info(F, s);
      const dias = w.fechas.map(f => F.dolor.find(d => d.fecha === f)?.dolor), vals = dias.filter(v => v != null && v !== '');
      const media = vals.length ? Math.round(vals.reduce((a, b) => a + Number(b), 0) / vals.length * 10) / 10 : null;
      const hechas = F.sesiones.filter(x => x.semana === s), plan = w.sesiones.length;
      const faltan = w.sesiones.filter(ses => !hechas.some(x => x.dia === ses) && w.fechas[w.dias[ses]] < hoy).length;
      const enc = F.encuestas.some(e => e.semana === s), cu = F.cuestionarios.filter(c => c.semana === s);
      const barras = dias.map(v => `<span style="height:${v == null || v === '' ? 2 : 4 + Number(v) * 2.2}px" class="${v == null || v === '' ? 'rb-vacio' : 'lvl-' + nivel(v)}"></span>`).join('');
      return { s, w, media, hechas, plan, faltan, enc, cu, barras };
    }).reverse();
    cont.innerHTML = `<div class="reg-tabla" role="table" aria-label="Tratamiento semana a semana">
      <div class="reg-fila reg-cab" role="row"><span>Semana</span><span>Dolor diario</span><span>Sesiones</span><span>Encuesta</span><span></span></div>
      ${filas.map(f => `<details class="reg-det" ${f.s === F.semana ? 'open' : ''}><summary class="reg-fila" role="row">
          <span><b>S${f.s}</b> <small class="mute">${rango(f.w.inicio)}</small></span>
          <span class="reg-dolor"><span class="reg-barras" aria-hidden="true">${f.barras}</span><b class="num ${f.media != null ? 'lvl-' + nivel(f.media) : 'mute'}">${f.media != null ? fmt(f.media) : '—'}</b></span>
          <span class="num ${f.faltan ? 'lvl-high' : f.plan && f.hechas.length >= f.plan ? 'lvl-ok' : ''}">${f.hechas.length}/${f.plan || '—'}${f.faltan ? ' ✗' : f.plan && f.hechas.length >= f.plan ? ' ✓' : ''}</span>
          <span>${f.enc ? '<span class="lvl-ok">✓</span>' : '<span class="mute">—</span>'}${f.cu.map(c => ` <small class="pill">${esc(c.tipo)} ${c.puntuacion}</small>`).join('')}</span></summary>
        <div class="reg-cuerpo">${f.hechas.length ? f.hechas.slice().sort((a, b) => a.dia - b.dia).map(x => `<p><b>Día ${x.dia}</b> · ${corta(x.fecha)} · ${x.dolorAntes === '' || x.dolorAntes == null ? '—' : x.dolorAntes}→${x.dolorDespues}${x.dificultad !== '' && x.dificultad != null ? ` · dificultad ${x.dificultad}` : ''}${x.minutos ? ` · ${x.minutos} min` : ''}${x.sinHacer?.length ? ` · <span class="lvl-mid">sin hacer: ${esc(x.sinHacer.join(', '))}</span>` : ''}${x.comentario ? ` · <span class="soft">«${esc(x.comentario)}»</span>` : ''}</p>`).join('') : '<p class="mute">Sin sesiones registradas.</p>'}
          ${F.dolor.filter(d => d.nota && f.w.fechas.includes(d.fecha)).map(d => `<p class="mute">Dolor ${corta(d.fecha)}: ${d.dolor} · «${esc(d.nota)}»</p>`).join('')}
          <button class="btn btn-ghost" type="button" data-ir-semana="${f.s}">Abrir en la revisión semanal</button></div></details>`).join('')}
    </div>`;
    $$('[data-ir-semana]', cont).forEach(b => b.addEventListener('click', () => irASemana(Number(b.dataset.irSemana))));
  }

  /* ================= Preparar semana: tira L–D para elegir los días de entrenar ================= */
  /** estado: { inicio, orden: [días tocados en orden] }. Sesión k = k-ésimo día tocado. */
  function tira(cont, F, semana, estado, sesiones, alCambiar) {
    const fechas = Array.from({ length: 7 }, (_, i) => masDias(estado.inicio, i)), n = sesiones.length, k = estado.orden.filter(d => d != null).length;
    let plegada = false; try { plegada = localStorage.getItem('rcd_tira_plegada') === '1'; } catch { }
    cont.classList.toggle('plegada', plegada);
    cont.innerHTML = `<div class="tira-cab"><p class="sec-title">Días de entrenamiento · semana ${semana}</p>
        <button class="act tira-plegar" type="button" aria-expanded="${!plegada}">${plegada ? 'Mostrar días' : 'Ocultar días'}</button>
        <div class="tira-sem"><button class="act" type="button" data-mov="-7" aria-label="Semana anterior">‹</button><span>${rango(estado.inicio)}</span><button class="act" type="button" data-mov="7" aria-label="Semana siguiente">›</button></div></div>
      <div class="tira-dias">${fechas.map((f, i) => { const pos = estado.orden.indexOf(i); return `<button type="button" class="tira-d${pos >= 0 ? ' on' : ''}" data-d="${i}" aria-pressed="${pos >= 0}" aria-label="${LARGOS[i]} ${new Date(f + 'T12:00:00').getDate()}${pos >= 0 ? ', día ' + sesiones[pos] : ''}"><b>${LETRAS[i]}</b><span class="num">${new Date(f + 'T12:00:00').getDate()}</span><i>${pos >= 0 ? 'Día ' + (sesiones[pos] ?? pos + 1) : ''}</i></button>`; }).join('')}</div>
      <p class="mute tira-pie ${n && k !== n ? 'lvl-high' : ''}">${!n ? 'Añade ejercicios para elegir los días.' : k === n ? estado.orden.map((d, j) => `Día ${sesiones[j]} → ${LARGOS[d]} ${new Date(fechas[d] + 'T12:00:00').getDate()}`).join(' · ') : estado.orden.includes(null) ? `Toca el día nuevo para el Día ${sesiones[estado.orden.indexOf(null)]}.` : `Toca ${n} día${n > 1 ? 's' : ''} en orden: el primero será el Día ${sesiones[0]}${n > 1 ? `, el segundo el Día ${sesiones[1]}…` : '.'} (llevas ${k})`}</p>`;
    $('.tira-plegar', cont).addEventListener('click', e => {
      const p = !cont.classList.contains('plegada'); cont.classList.toggle('plegada', p);
      e.target.textContent = p ? 'Mostrar días' : 'Ocultar días'; e.target.setAttribute('aria-expanded', String(!p));
      try { localStorage.setItem('rcd_tira_plegada', p ? '1' : '0'); } catch { }
    });
    $$('[data-d]', cont).forEach(b => b.addEventListener('click', () => {
      const d = Number(b.dataset.d), pos = estado.orden.indexOf(d);
      // Quitar un día deja su hueco; el siguiente día que toques ocupa esa sesión (así cambias un día sin reordenar las demás)
      const hueco = estado.orden.indexOf(null);
      if (pos >= 0) estado.orden[pos] = null;
      else if (hueco >= 0) estado.orden[hueco] = d;
      else if (estado.orden.length < n) estado.orden.push(d);
      else estado.orden = [d];
      while (estado.orden.length && estado.orden[estado.orden.length - 1] == null) estado.orden.pop();
      tira(cont, F, semana, estado, sesiones, alCambiar); alCambiar();
    }));
    $$('[data-mov]', cont).forEach(b => b.addEventListener('click', () => { estado.inicio = masDias(estado.inicio, Number(b.dataset.mov)); tira(cont, F, semana, estado, sesiones, alCambiar); alCambiar(); }));
  }
  /** Estado inicial de la tira para la semana que se prepara. */
  function estadoTira(F, semana, sesiones) {
    const g = (F.semanas || []).find(x => x.semana === semana && F.prescripcion.some(p => p.semana === semana));
    let inicio = g?.inicio;
    if (!inicio) {
      const prev = (F.semanas || []).find(x => x.semana === semana - 1)?.inicio;
      const hoy = hoyISO(), dsem = (new Date(hoy + 'T12:00:00').getDay() + 6) % 7;
      inicio = prev && masDias(prev, 7) >= lunesDe(hoy) ? masDias(prev, 7) : dsem >= 3 ? masDias(lunesDe(hoy), 7) : lunesDe(hoy);   // de jueves en adelante, la semana que viene
    }
    const dias = g ? g.dias : reparto(sesiones);
    const orden = sesiones.map(s => Number(dias[s])).filter(d => d >= 0 && d <= 6);
    return { inicio, orden: orden.length === sesiones.length && new Set(orden).size === orden.length ? orden : sesiones.map((s, i) => (POR_DEFECTO[Math.min(7, sesiones.length)] || [])[i] ?? i) };
  }
  /** Para publicar: {inicio, dias:{sesión: día}} o null si faltan días por marcar. */
  function paraPublicar(estado, sesiones) {
    if (estado.orden.length !== sesiones.length || estado.orden.some(d => d == null)) return null;
    return { inicio: estado.inicio, dias: Object.fromEntries(sesiones.map((s, j) => [s, estado.orden[j]])) };
  }

  /* ================= Frecuencia del recordatorio de dolor ================= */
  const OPCIONES = [['diario', 'Cada día'], ['cada2', 'Cada 2 días'], ['cada3', 'Cada 3 días'], ['entreno', 'Solo los días de entrenar'], ['dias', 'Días concretos…'], ['nunca', 'No recordárselo']];
  function frecuencia(cont, valor, { general, alCambiar } = {}) {
    const v = String(valor || ''), modo = v.startsWith('dias:') ? 'dias' : v || (general ? '' : 'diario'), marcados = v.startsWith('dias:') ? v.slice(5).split(',').map(Number) : [0, 2, 4];
    cont.innerHTML = `<select class="frec-sel">${general ? `<option value="" ${modo === '' ? 'selected' : ''}>Como en Ajustes (general)</option>` : ''}${OPCIONES.map(([k, l]) => `<option value="${k}" ${modo === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <div class="frec-dias chipline" ${modo === 'dias' ? '' : 'hidden'}>${LETRAS.map((l, i) => `<button class="chip" type="button" data-fd="${i}" aria-pressed="${marcados.includes(i)}">${l}</button>`).join('')}</div>`;
    const sel = $('.frec-sel', cont);
    sel.addEventListener('change', () => { $('.frec-dias', cont).hidden = sel.value !== 'dias'; alCambiar?.(); });
    $$('[data-fd]', cont).forEach(b => b.addEventListener('click', () => { b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); alCambiar?.(); }));
    return () => sel.value === 'dias' ? (($$('[data-fd][aria-pressed="true"]', cont).map(b => b.dataset.fd)).join(',') ? 'dias:' + $$('[data-fd][aria-pressed="true"]', cont).map(b => b.dataset.fd).join(',') : 'nunca') : sel.value;
  }
  const textoFrecuencia = v => { v = String(v || ''); if (v.startsWith('dias:')) return 'los ' + v.slice(5).split(',').map(d => LARGOS[d]).join(', '); return (OPCIONES.find(o => o[0] === v) || [, 'cada día'])[1].toLowerCase(); };

  window.RCDSemanas = { info, esquema, registros, tira, estadoTira, paraPublicar, sesionesDe, frecuencia, textoFrecuencia, rango, LARGOS };
})();
