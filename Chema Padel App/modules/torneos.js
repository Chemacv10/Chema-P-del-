/**
 * ============================================================
 * MÓDULO TORNEOS – Chema Pádel V2
 * 4 tipos: Round Robin, Americano, Mexicano, Escalera
 * Generación automática de jornadas, clasificación en tiempo real
 * ============================================================
 */

// ── Estado ───────────────────────────────────────────────────
let torneoActualId  = null;   // ID del torneo abierto en vista interior
let jornadaActual   = 0;      // índice 0-based
let filtroTipo      = '';

// ── Toast ─────────────────────────────────────────────────────
const toastEl = document.getElementById('toast');
let toastTimer;
function showToast(msg, tipo = 'toast-success') {
  clearTimeout(toastTimer);
  toastEl.textContent = msg;
  toastEl.className = `show ${tipo}`;
  toastTimer = setTimeout(() => { toastEl.className = ''; }, 2800);
}

// ════════════════════════════════════════════════════════════
// ── VISTA LISTA ──────────────────────────────────────────────
// ════════════════════════════════════════════════════════════

function setFiltroTipo(el, tipo) {
  filtroTipo = tipo;
  document.querySelectorAll('#filterTipo .filter-chip').forEach(b => b.classList.remove('active'));
  el.classList.add('active');
  renderLista();
}

function renderLista() {
  const db     = loadDB();
  const torneos = db.torneos || [];
  const lista   = document.getElementById('listaTorneos');
  const filtro  = document.getElementById('searchInput').value.toLowerCase();

  document.getElementById('sectionCount').textContent =
    `${torneos.length} torneo${torneos.length !== 1 ? 's' : ''}`;

  let filtrados = [...torneos].sort((a, b) => b.fecha.localeCompare(a.fecha));
  if (filtroTipo) filtrados = filtrados.filter(t => t.tipo === filtroTipo);
  if (filtro)     filtrados = filtrados.filter(t => t.nombre.toLowerCase().includes(filtro));

  if (torneos.length === 0) {
    lista.innerHTML = `<div class="empty-state"><div class="empty-icon">🏆</div>
      <p>Aún no hay torneos.<br>Pulsa <strong>＋</strong> para crear el primero.</p></div>`;
    return;
  }

  if (filtrados.length === 0) {
    lista.innerHTML = `<div class="empty-state"><div class="empty-icon">🔍</div>
      <p>No hay torneos con esos filtros.</p></div>`;
    return;
  }

  lista.innerHTML = filtrados.map(t => {
    const tipoClase  = tipoACss(t.tipo);
    const estadoBadge = `badge-${t.estado.toLowerCase().replace(' ', '-')}`;
    const fecha = new Date(t.fecha + 'T12:00:00').toLocaleDateString('es-ES',
      { day: 'numeric', month: 'short', year: 'numeric' });
    const nParticipantes = (t.participantes || []).length;

    return `
      <div class="torneo-card" onclick="abrirTorneo('${t.id}')">
        <div class="torneo-compact">
          <div class="torneo-tipo-icon">${tipoAEmoji(t.tipo)}</div>
          <div class="card-info">
            <div class="card-name">${escHtml(t.nombre)}</div>
            <div class="card-meta">
              <span class="tipo-chip ${tipoClase}">${t.tipo}</span>
              <span class="badge badge-estado ${estadoBadge}">${t.estado}</span>
              <span>· ${fecha} · ${nParticipantes} jugadores</span>
            </div>
          </div>
          <span style="color:var(--gris-4);font-size:1.1rem;">›</span>
        </div>
      </div>`;
  }).join('');
}

function tipoAEmoji(tipo) {
  return { 'Round Robin': '🔄', 'Americano': '🇺🇸', 'Mexicano': '🇲🇽', 'Escalera': '🪜' }[tipo] || '🏆';
}

function tipoACss(tipo) {
  return { 'Round Robin': 'tipo-robin', 'Americano': 'tipo-americano',
           'Mexicano': 'tipo-mexicano', 'Escalera': 'tipo-escalera' }[tipo] || '';
}

// ════════════════════════════════════════════════════════════
// ── MODAL CREAR TORNEO ────────────────────────────────────────
// ════════════════════════════════════════════════════════════

function abrirModal() {
  const hoy = new Date().toISOString().slice(0, 10);
  document.getElementById('fFecha').value    = hoy;
  document.getElementById('fNombre').value   = '';
  document.getElementById('fTipo').value     = 'Americano';
  document.getElementById('fPistas').value   = '2';
  document.getElementById('fSistema').value  = 'puntos';
  document.getElementById('fCantidad').value = '24';
  document.getElementById('fDuracion').value = '90 min';
  onTipoChange();
  document.getElementById('modalOverlay').classList.add('open');
  setTimeout(() => document.getElementById('fNombre').focus(), 300);
}

function cerrarModal() {
  document.getElementById('modalOverlay').classList.remove('open');
}
function cerrarModalOverlay(e) {
  if (e.target === document.getElementById('modalOverlay')) cerrarModal();
}

function onTipoChange() {
  const tipo   = document.getElementById('fTipo').value;
  const selPistas = document.getElementById('fPistas');

  // Ajustar pistas disponibles según tipo
  if (tipo === 'Americano') {
    selPistas.innerHTML = '<option value="1">1 pista (4 jugadores)</option>' +
      '<option value="2" selected>2 pistas (8 jugadores)</option>' +
      '<option value="3">3 pistas (12 jugadores)</option>';
  } else {
    selPistas.innerHTML = '<option value="2" selected>2 pistas (8 jugadores)</option>' +
      '<option value="3">3 pistas (12 jugadores)</option>';
  }
  onPistasChange();
}

function onPistasChange() {
  const tipo   = document.getElementById('fTipo').value;
  const pistas = parseInt(document.getElementById('fPistas').value);
  const n      = tipo === 'Americano' && pistas === 1 ? 4 : pistas * 4;

  document.getElementById('labelParticipantes').textContent = `Participantes (${n})`;
  renderParticipantesInputs(n, tipo);
}

function renderParticipantesInputs(n, tipo) {
  const esEscalera = tipo === 'Escalera';
  const mitad      = n / 2;
  let html = '';

  for (let i = 0; i < n; i++) {
    const rolDefault = esEscalera ? (i < mitad ? 'estrella' : 'promesa') : null;
    html += `
      <div class="participante-row">
        <span class="participante-num">${i + 1}</span>
        <input type="text" id="p_${i}" placeholder="Nombre jugador ${i + 1}" />
        ${esEscalera ? `
          <button class="rol-btn" id="rol_${i}" data-rol="${rolDefault}"
            onclick="toggleRol(${i})"
            style="background:${rolDefault === 'estrella' ? '#fef9e7' : '#f4ecf7'}">
            ${rolDefault === 'estrella' ? '⭐' : '🌟'}
          </button>` : ''}
      </div>`;
  }

  document.getElementById('participantesContainer').innerHTML = html;
}

function toggleRol(i) {
  const btn = document.getElementById(`rol_${i}`);
  const actual = btn.dataset.rol;
  const nuevo  = actual === 'estrella' ? 'promesa' : 'estrella';
  btn.dataset.rol = nuevo;
  btn.textContent = nuevo === 'estrella' ? '⭐' : '🌟';
  btn.style.background = nuevo === 'estrella' ? '#fef9e7' : '#f4ecf7';
}

function crearTorneo() {
  const nombre  = document.getElementById('fNombre').value.trim();
  const tipo    = document.getElementById('fTipo').value;
  const fecha   = document.getElementById('fFecha').value;
  const hora    = document.getElementById('fHora').value;
  const pistas  = parseInt(document.getElementById('fPistas').value);
  const sistema = document.getElementById('fSistema').value;
  const cantidad = parseInt(document.getElementById('fCantidad').value) || 24;
  const duracion = document.getElementById('fDuracion').value;

  if (!nombre || !fecha) {
    showToast('⚠️ Nombre y fecha son obligatorios', 'toast-error');
    return;
  }

  // Recoger participantes
  const nJugadores = tipo === 'Americano' && pistas === 1 ? 4 : pistas * 4;
  const participantes = [];

  for (let i = 0; i < nJugadores; i++) {
    const nombre_p = document.getElementById(`p_${i}`)?.value.trim();
    if (!nombre_p) {
      showToast(`⚠️ Falta el nombre del jugador ${i + 1}`, 'toast-error');
      return;
    }
    const rolBtn = document.getElementById(`rol_${i}`);
    participantes.push({
      id:     `jug_${i}_${Date.now()}`,
      nombre: nombre_p,
      rol:    rolBtn ? rolBtn.dataset.rol : null
    });
  }

  // Generar jornadas según tipo
  const jornadas = generarJornadas(tipo, participantes, pistas);

  const torneo = {
    id:            generarId('tor'),
    nombre, tipo, fecha, hora, pistas, sistema, cantidad, duracion,
    participantes,
    jornadas,
    estado:        'En curso',
    creadoEn:      new Date().toISOString()
  };

  const db = loadDB();
  if (!db.torneos) db.torneos = [];
  db.torneos.push(torneo);
  saveDB(db);

  cerrarModal();
  showToast(`🏆 "${nombre}" creado`);
  renderLista();
  abrirTorneo(torneo.id);
}

// ════════════════════════════════════════════════════════════
// ── GENERACIÓN DE JORNADAS ────────────────────────────────────
// ════════════════════════════════════════════════════════════

function generarJornadas(tipo, participantes, pistas) {
  switch (tipo) {
    case 'Round Robin': return generarRoundRobin(participantes, pistas);
    case 'Americano':   return generarAmericano(participantes, pistas);
    case 'Mexicano':    return generarMexicano(participantes, pistas);
    case 'Escalera':    return generarEscalera(participantes, pistas);
    default: return [];
  }
}

// ── Round Robin ───────────────────────────────────────────────
function generarRoundRobin(participantes, pistas) {
  // Parejas fijas: P1=[0,1], P2=[2,3], P3=[4,5], P4=[6,7], P5=[8,9], P6=[10,11]
  const parejas = [];
  for (let i = 0; i < participantes.length; i += 2) {
    parejas.push([participantes[i].id, participantes[i + 1].id]);
  }

  // Calendarios predefinidos
  const cal4 = [ // 4 parejas, 3 jornadas
    [[0,1],[2,3]], [[0,2],[1,3]], [[0,3],[1,2]]
  ];
  const cal6 = [ // 6 parejas, 5 jornadas
    [[0,1],[2,3],[4,5]], [[0,2],[1,4],[3,5]],
    [[0,3],[1,5],[2,4]], [[0,4],[1,3],[2,5]],
    [[0,5],[1,2],[3,4]]
  ];

  const calendario = parejas.length === 4 ? cal4 : cal6;

  return calendario.map((ronda, ji) => ({
    numero: ji + 1,
    partidos: ronda.map((par, pi) => ({
      id:      `p${ji}_${pi}`,
      pista:   pi + 1,
      // Round Robin: equipos son parejas
      equipoA: parejas[par[0]],
      equipoB: parejas[par[1]],
      scoreA:  null, scoreB: null, finalizado: false
    }))
  }));
}

// ── Americano ────────────────────────────────────────────────
function generarAmericano(participantes, pistas) {
  const ids = participantes.map(p => p.id);
  const n   = ids.length; // 4, 8 o 12

  // Tablas de rotación estándar para americano
  // Cada fila: [comp1_eq1, comp2_eq1, comp1_eq2, comp2_eq2] por pista
  const tablas = {
    4: [ // 1 pista, 3 partidos
      [[0,1],[2,3]], [[0,2],[1,3]], [[0,3],[1,2]]
    ],
    8: [ // 2 pistas, 7 jornadas
      [[[0,1],[2,3]],[[4,5],[6,7]]], [[[0,2],[4,6]],[[1,3],[5,7]]],
      [[[0,3],[5,6]],[[1,2],[4,7]]], [[[0,4],[1,5]],[[2,6],[3,7]]],
      [[[0,5],[3,4]],[[1,6],[2,7]]], [[[0,6],[2,5]],[[1,7],[3,4]]],
      [[[0,7],[1,4]],[[2,3],[5,6]]]
    ],
    12: [ // 3 pistas, 11 jornadas
      [[[0,1],[2,3]],[[4,5],[6,7]],[[8,9],[10,11]]],
      [[[0,2],[4,8]],[[1,5],[6,10]],[[3,7],[9,11]]],
      [[[0,3],[5,9]],[[1,6],[4,11]],[[2,8],[7,10]]],
      [[[0,4],[3,7]],[[1,2],[8,11]],[[5,6],[9,10]]],
      [[[0,5],[7,11]],[[1,8],[2,6]],[[3,4],[9,10]]],
      [[[0,6],[8,10]],[[1,9],[3,5]],[[2,4],[7,11]]],
      [[[0,7],[2,10]],[[1,11],[4,6]],[[3,9],[5,8]]],
      [[[0,8],[4,9]],[[1,10],[2,7]],[[3,6],[5,11]]],
      [[[0,9],[6,11]],[[1,4],[3,10]],[[2,5],[7,8]]],
      [[[0,10],[5,7]],[[1,3],[6,9]],[[2,11],[4,8]]],
      [[[0,11],[3,6]],[[1,7],[5,10]],[[2,9],[4,5]]]
    ]
  };

  const tabla = tablas[n] || tablas[8];

  return tabla.map((ronda, ji) => ({
    numero: ji + 1,
    partidos: (n === 4 ? [ronda] : ronda).map((partido, pi) => ({
      id:      `p${ji}_${pi}`,
      pista:   pi + 1,
      equipoA: [ids[partido[0][0]], ids[partido[0][1]]],
      equipoB: [ids[partido[1][0]], ids[partido[1][1]]],
      scoreA:  null, scoreB: null, finalizado: false
    }))
  }));
}

// ── Mexicano ─────────────────────────────────────────────────
function generarMexicano(participantes, pistas) {
  const ids = shuffle([...participantes.map(p => p.id)]);
  // Jornada 1: distribución aleatoria en grupos de 4 por pista
  const jornadas = [];
  jornadas.push(generarJornadaMexicano(ids, pistas, 1));
  return jornadas;
}

function generarJornadaMexicano(ids, pistas, numero) {
  const partidos = [];
  for (let p = 0; p < pistas; p++) {
    const grupo = ids.slice(p * 4, p * 4 + 4); // 4 jugadores por pista
    // 3 partidos del mini-americano
    // J1+J2 vs J3+J4, J1+J3 vs J2+J4, J1+J4 vs J2+J3
    const combos = [
      [[grupo[0],grupo[1]],[grupo[2],grupo[3]]],
      [[grupo[0],grupo[2]],[grupo[1],grupo[3]]],
      [[grupo[0],grupo[3]],[grupo[1],grupo[2]]]
    ];
    combos.forEach((c, ci) => {
      partidos.push({
        id: `j${numero}_p${p}_m${ci}`,
        pista: p + 1,
        miniPartido: ci + 1,
        equipoA: c[0], equipoB: c[1],
        scoreA: null, scoreB: null, finalizado: false
      });
    });
  }
  return { numero, partidos };
}

// ── Escalera ─────────────────────────────────────────────────
function generarEscalera(participantes, pistas) {
  // Separar por rol
  let estrellas = shuffle(participantes.filter(p => p.rol === 'estrella').map(p => p.id));
  let promesas  = shuffle(participantes.filter(p => p.rol === 'promesa').map(p => p.id));

  const jornadas = [];
  jornadas.push(generarJornadaEscalera(estrellas, promesas, pistas, 1, []));
  return jornadas;
}

function generarJornadaEscalera(estrellasPorPista, promesasPorPista, pistas, numero, historial) {
  // Distribuir: 2 estrellas + 2 promesas por pista
  const partidos = [];
  for (let p = 0; p < pistas; p++) {
    const e1 = estrellasPorPista[p * 2];
    const e2 = estrellasPorPista[p * 2 + 1];
    const pr1 = promesasPorPista[p * 2];
    const pr2 = promesasPorPista[p * 2 + 1];

    if (!e1 || !e2 || !pr1 || !pr2) continue;

    // Emparejar: e1+pr1 vs e2+pr2 (evitar pareja repetida del historial)
    const pareja1 = [e1, pr1];
    const pareja2 = [e2, pr2];

    partidos.push({
      id: `j${numero}_p${p}`,
      pista: p + 1,
      equipoA: pareja1,
      equipoB: pareja2,
      scoreA: null, scoreB: null, finalizado: false
    });
  }
  return { numero, partidos, estrellas: estrellasPorPista, promesas: promesasPorPista };
}

// ════════════════════════════════════════════════════════════
// ── VISTA INTERIOR TORNEO ────────────────────────────────────
// ════════════════════════════════════════════════════════════

function abrirTorneo(id) {
  torneoActualId = id;
  jornadaActual  = 0;

  document.getElementById('vistaLista').style.display    = 'none';
  document.getElementById('vistaInterior').style.display = 'block';
  document.getElementById('fabBtn').style.display        = 'none';
  document.getElementById('btnVolver').style.display     = 'flex';
  document.getElementById('btnHistoryBack').style.display = 'none';

  const db     = loadDB();
  const torneo = (db.torneos || []).find(t => t.id === id);
  if (!torneo) return;

  document.getElementById('torneoNombreHeader').textContent = torneo.nombre;
  document.getElementById('headerSub').textContent = `${tipoAEmoji(torneo.tipo)} ${torneo.tipo}`;

  const fecha = new Date(torneo.fecha + 'T12:00:00').toLocaleDateString('es-ES',
    { day: 'numeric', month: 'short', year: 'numeric' });
  document.getElementById('torneoInfoHeader').textContent =
    `${fecha}${torneo.hora ? ' · ' + torneo.hora : ''} · ${torneo.participantes.length} jugadores · ${torneo.estado}`;

  // Selector de jornadas
  const sel = document.getElementById('selJornada');
  sel.innerHTML = torneo.jornadas.map((j, i) =>
    `<option value="${i}">Jornada ${j.numero}</option>`
  ).join('');

  renderJornada(0);
  renderControles(torneo);
  renderClasificacion(torneo);
}

function volverALista() {
  torneoActualId = null;
  document.getElementById('vistaLista').style.display    = 'block';
  document.getElementById('vistaInterior').style.display = 'none';
  document.getElementById('fabBtn').style.display        = 'flex';
  document.getElementById('btnVolver').style.display     = 'none';
  document.getElementById('btnHistoryBack').style.display = 'flex';
  document.getElementById('headerSub').textContent       = '🏆 Torneos';
  renderLista();
}

function cambiarJornada(delta) {
  const db     = loadDB();
  const torneo = (db.torneos || []).find(t => t.id === torneoActualId);
  if (!torneo) return;
  const nuevo = jornadaActual + delta;
  if (nuevo < 0 || nuevo >= torneo.jornadas.length) return;
  renderJornada(nuevo);
}

function renderJornada(idx) {
  jornadaActual = idx;
  const db     = loadDB();
  const torneo = (db.torneos || []).find(t => t.id === torneoActualId);
  if (!torneo) return;

  const sel = document.getElementById('selJornada');
  sel.value = idx;

  document.getElementById('btnJornadaAnterior').disabled = idx === 0;
  document.getElementById('btnJornadaSiguiente').disabled = idx >= torneo.jornadas.length - 1;

  const jornada   = torneo.jornadas[idx];
  const container = document.getElementById('partidosContainer');
  const esFinalizado = torneo.estado === 'Finalizado';

  // Agrupar partidos por pista
  const porPista = {};
  jornada.partidos.forEach(p => {
    if (!porPista[p.pista]) porPista[p.pista] = [];
    porPista[p.pista].push(p);
  });

  container.innerHTML = Object.entries(porPista).map(([pista, partidos]) =>
    partidos.map(partido => renderPartido(partido, torneo, esFinalizado)).join('')
  ).join('');
}

function renderPartido(partido, torneo, soloLectura) {
  const nombreA = getNombresEquipo(partido.equipoA, torneo.participantes);
  const nombreB = getNombresEquipo(partido.equipoB, torneo.participantes);

  const scoreA = partido.scoreA !== null ? partido.scoreA : '';
  const scoreB = partido.scoreB !== null ? partido.scoreB : '';

  const claseA = partido.finalizado ? (partido.scoreA > partido.scoreB ? 'ganador' : 'perdedor') : '';
  const claseB = partido.finalizado ? (partido.scoreB > partido.scoreA ? 'ganador' : 'perdedor') : '';

  const miniLabel = partido.miniPartido ? ` · Partido ${partido.miniPartido}` : '';

  return `
    <div class="partido-card ${partido.finalizado ? 'finalizado' : ''}" id="card_${partido.id}">
      <div class="partido-pista">
        🎾 PISTA ${partido.pista}${miniLabel}
        ${partido.finalizado ? ' ✅' : ''}
      </div>
      <div class="partido-body">
        <div class="partido-equipos">
          <div class="equipo">${escHtml(nombreA)}</div>
          <div class="vs-badge">VS</div>
          <div class="equipo">${escHtml(nombreB)}</div>
        </div>
        <div class="partido-scores">
          <input class="score-input ${claseA}" type="number" min="0" max="99"
            id="sA_${partido.id}" value="${scoreA}"
            placeholder="${torneo.cantidad}"
            ${soloLectura || partido.finalizado ? 'readonly' : ''}
            onchange="onScoreChange('${partido.id}')" />
          <span class="score-sep">—</span>
          <input class="score-input ${claseB}" type="number" min="0" max="99"
            id="sB_${partido.id}" value="${scoreB}"
            placeholder="${torneo.cantidad}"
            ${soloLectura || partido.finalizado ? 'readonly' : ''}
            onchange="onScoreChange('${partido.id}')" />
        </div>
        ${!soloLectura ? `
        <div class="partido-btns">
          ${!partido.finalizado
            ? `<button class="btn btn-primary btn-sm" onclick="finalizarPartido('${partido.id}')">✅ Finalizar</button>`
            : `<button class="btn btn-secondary btn-sm" onclick="reiniciarPartido('${partido.id}')">🔄 Reiniciar</button>`}
        </div>` : ''}
      </div>
    </div>`;
}

function getNombresEquipo(ids, participantes) {
  return ids.map(id => {
    const p = participantes.find(j => j.id === id);
    return p ? p.nombre : '?';
  }).join(' & ');
}

function onScoreChange(partidoId) {
  // Guardar scores temporalmente al escribir (sin finalizar)
  const db     = loadDB();
  const torneo = (db.torneos || []).find(t => t.id === torneoActualId);
  if (!torneo) return;

  const partido = encontrarPartido(torneo, partidoId);
  if (!partido || partido.finalizado) return;

  const sA = parseInt(document.getElementById(`sA_${partidoId}`).value);
  const sB = parseInt(document.getElementById(`sB_${partidoId}`).value);
  if (!isNaN(sA)) partido.scoreA = sA;
  if (!isNaN(sB)) partido.scoreB = sB;

  saveDB(db);
}

function finalizarPartido(partidoId) {
  const db     = loadDB();
  const torneo = (db.torneos || []).find(t => t.id === torneoActualId);
  if (!torneo) return;

  const partido = encontrarPartido(torneo, partidoId);
  if (!partido) return;

  const sA = parseInt(document.getElementById(`sA_${partidoId}`).value);
  const sB = parseInt(document.getElementById(`sB_${partidoId}`).value);

  if (isNaN(sA) || isNaN(sB)) {
    showToast('⚠️ Introduce los marcadores primero', 'toast-error');
    return;
  }
  if (torneo.tipo === 'Escalera' && sA === sB) {
    showToast('⚠️ En la Escalera no se permiten empates', 'toast-error');
    return;
  }

  partido.scoreA     = sA;
  partido.scoreB     = sB;
  partido.finalizado = true;

  saveDB(db);
  showToast('✅ Partido finalizado');
  renderJornada(jornadaActual);
  renderClasificacion(torneo);
}

function reiniciarPartido(partidoId) {
  if (!confirm('¿Borrar el resultado de este partido?')) return;
  const db     = loadDB();
  const torneo = (db.torneos || []).find(t => t.id === torneoActualId);
  if (!torneo) return;

  const partido = encontrarPartido(torneo, partidoId);
  if (!partido) return;

  partido.scoreA     = null;
  partido.scoreB     = null;
  partido.finalizado = false;

  saveDB(db);
  renderJornada(jornadaActual);
  renderClasificacion(torneo);
}

function encontrarPartido(torneo, partidoId) {
  for (const jornada of torneo.jornadas) {
    const p = jornada.partidos.find(p => p.id === partidoId);
    if (p) return p;
  }
  return null;
}

// ── Controles del torneo ──────────────────────────────────────
function renderControles(torneo) {
  const cont = document.getElementById('torneoControls');
  if (torneo.estado === 'Finalizado') {
    cont.innerHTML = `<div style="font-size:.85rem;color:var(--verde);font-weight:700;">🏁 Torneo finalizado</div>`;
    return;
  }

  const tieneSigJornada = ['Mexicano', 'Escalera'].includes(torneo.tipo);

  cont.innerHTML = `
    ${tieneSigJornada ? `<button class="btn btn-primary" onclick="siguienteJornada()" style="background:var(--azul)">
      ➡️ Siguiente Jornada</button>` : ''}
    <button class="btn btn-danger-ghost" onclick="finalizarTorneo()">🏁 Finalizar Torneo</button>
    <button class="btn btn-secondary btn-sm" onclick="eliminarTorneo()">🗑️ Eliminar</button>`;
}

function siguienteJornada() {
  const db     = loadDB();
  const torneo = (db.torneos || []).find(t => t.id === torneoActualId);
  if (!torneo) return;

  // Verificar que todos los partidos de la jornada actual estén finalizados
  const jornadaActualObj = torneo.jornadas[torneo.jornadas.length - 1];
  const pendientes = jornadaActualObj.partidos.filter(p => !p.finalizado);
  if (pendientes.length > 0) {
    showToast(`⚠️ Quedan ${pendientes.length} partido(s) por finalizar`, 'toast-error');
    return;
  }

  // Calcular clasificación actual
  const clasificacion = calcularClasificacion(torneo);
  const idsOrdenados  = clasificacion.map(r => r.id);
  const pistas        = torneo.pistas;
  const numJornada    = torneo.jornadas.length + 1;

  let nuevaJornada;

  if (torneo.tipo === 'Mexicano') {
    // Reagrupar: Pista 1 = puestos 1-4, Pista 2 = 5-8, etc.
    nuevaJornada = generarJornadaMexicano(idsOrdenados, pistas, numJornada);

  } else if (torneo.tipo === 'Escalera') {
    // Rotación: ganadores suben, perdedores bajan
    const nuevaDistribucion = calcularRotacionEscalera(torneo, clasificacion, pistas);
    nuevaJornada = generarJornadaEscalera(
      nuevaDistribucion.estrellas, nuevaDistribucion.promesas, pistas, numJornada,
      jornadaActualObj.partidos
    );
  }

  if (nuevaJornada) {
    torneo.jornadas.push(nuevaJornada);
    saveDB(db);
    showToast(`✅ Jornada ${numJornada} generada`);

    // Actualizar selector
    const sel = document.getElementById('selJornada');
    sel.innerHTML = torneo.jornadas.map((j, i) =>
      `<option value="${i}">Jornada ${j.numero}</option>`
    ).join('');

    renderJornada(torneo.jornadas.length - 1);
    renderControles(torneo);
  }
}

function calcularRotacionEscalera(torneo, clasificacion, pistas) {
  // Obtener ganadores/perdedores de la última jornada
  const ultimaJornada = torneo.jornadas[torneo.jornadas.length - 1];
  const porPista = {};

  ultimaJornada.partidos.forEach(p => {
    if (!porPista[p.pista]) porPista[p.pista] = p;
  });

  // Para cada pista: ganadores suben, perdedores bajan
  const asignaciones = {}; // pistaDestino → [ids]
  for (let p = 1; p <= pistas; p++) {
    const partido = porPista[p];
    if (!partido || !partido.finalizado) continue;

    const [ganadores, perdedores] = partido.scoreA > partido.scoreB
      ? [partido.equipoA, partido.equipoB]
      : [partido.equipoB, partido.equipoA];

    // Ganadores
    const pistaGan = p === 1 ? 1 : p - 1;
    if (!asignaciones[pistaGan]) asignaciones[pistaGan] = [];
    asignaciones[pistaGan].push(...ganadores);

    // Perdedores
    const pistaPer = p === pistas ? pistas : p + 1;
    if (!asignaciones[pistaPer]) asignaciones[pistaPer] = [];
    asignaciones[pistaPer].push(...perdedores);
  }

  // Separar estrellas y promesas en nueva distribución
  const estrellas = [];
  const promesas  = [];

  for (let p = 1; p <= pistas; p++) {
    const grupo = asignaciones[p] || [];
    const participantes = torneo.participantes;
    const grupoEstr = grupo.filter(id => {
      const jug = participantes.find(j => j.id === id);
      return jug && jug.rol === 'estrella';
    });
    const grupoProm = grupo.filter(id => {
      const jug = participantes.find(j => j.id === id);
      return jug && jug.rol === 'promesa';
    });
    estrellas.push(...grupoEstr);
    promesas.push(...grupoProm);
  }

  return { estrellas: shuffle(estrellas), promesas: shuffle(promesas) };
}

function finalizarTorneo() {
  if (!confirm('¿Finalizar el torneo? Ya no se podrán editar los resultados.')) return;
  const db     = loadDB();
  const torneo = (db.torneos || []).find(t => t.id === torneoActualId);
  if (!torneo) return;
  torneo.estado = 'Finalizado';
  saveDB(db);
  showToast('🏁 Torneo finalizado');
  abrirTorneo(torneoActualId);
}

function eliminarTorneo() {
  const db     = loadDB();
  const torneo = (db.torneos || []).find(t => t.id === torneoActualId);
  if (!torneo) return;
  if (!confirm(`¿Eliminar el torneo "${torneo.nombre}"? Esta acción no se puede deshacer.`)) return;
  db.torneos = db.torneos.filter(t => t.id !== torneoActualId);
  saveDB(db);
  showToast('🗑️ Torneo eliminado');
  volverALista();
}

// ════════════════════════════════════════════════════════════
// ── CLASIFICACIÓN ────────────────────────────────────────────
// ════════════════════════════════════════════════════════════

function calcularClasificacion(torneo) {
  const stats = {};
  torneo.participantes.forEach(p => {
    stats[p.id] = { id: p.id, nombre: p.nombre, rol: p.rol,
                    pts: 0, pg: 0, pp: 0, pf: 0, pc: 0 };
  });

  torneo.jornadas.forEach(jornada => {
    jornada.partidos.forEach(partido => {
      if (!partido.finalizado) return;
      const sA = partido.scoreA, sB = partido.scoreB;
      const ganA = sA > sB;

      const procesarEquipo = (ids, puntos, gano) => {
        ids.forEach(id => {
          if (!stats[id]) return;
          if (torneo.tipo === 'Round Robin') {
            // Round Robin: 3 puntos por victoria (parejas)
            stats[id].pts += gano ? 3 : 0;
            stats[id].pg  += gano ? 1 : 0;
            stats[id].pp  += gano ? 0 : 1;
          } else if (torneo.tipo === 'Escalera') {
            // Escalera: +2 ganadores, +1 perdedores
            stats[id].pts += gano ? 2 : 1;
            stats[id].pg  += gano ? 1 : 0;
            stats[id].pp  += gano ? 0 : 1;
          } else {
            // Americano/Mexicano: puntos reales acumulados
            stats[id].pts += puntos;
            stats[id].pg  += gano ? 1 : 0;
            stats[id].pp  += gano ? 0 : 1;
          }
          stats[id].pf += gano ? sA : sB;
          stats[id].pc += gano ? sB : sA;
        });
      };

      procesarEquipo(partido.equipoA, sA, ganA);
      procesarEquipo(partido.equipoB, sB, !ganA);
    });
  });

  // Ordenar
  return Object.values(stats).sort((a, b) => {
    if (b.pts !== a.pts) return b.pts - a.pts;       // 1. Más puntos
    if (b.pg  !== a.pg)  return b.pg  - a.pg;        // 2. Más partidos ganados
    const difA = a.pf - a.pc, difB = b.pf - b.pc;
    if (difB !== difA) return difB - difA;             // 3. Diferencia
    return Math.random() - 0.5;                        // 4. Sorteo
  });
}

function renderClasificacion(torneo) {
  const clasificacion = calcularClasificacion(torneo);
  const medallas = ['🥇','🥈','🥉'];
  const container = document.getElementById('clasificacionContainer');

  container.innerHTML = `
    <table class="clasificacion-table">
      <thead>
        <tr>
          <th>#</th><th>Jugador</th><th>PTS</th><th>PG</th><th>DIF</th>
        </tr>
      </thead>
      <tbody>
        ${clasificacion.map((r, i) => {
          const dif = r.pf - r.pc;
          const rolBadge = r.rol === 'estrella' ? ' ⭐' : r.rol === 'promesa' ? ' 🌟' : '';
          return `
            <tr>
              <td><span class="pos-medal">${medallas[i] || (i + 1)}</span></td>
              <td>${escHtml(r.nombre)}${rolBadge}</td>
              <td><strong>${r.pts}</strong></td>
              <td>${r.pg}</td>
              <td style="color:${dif >= 0 ? 'var(--verde-dark)' : 'var(--rojo)'}">
                ${dif >= 0 ? '+' : ''}${dif}
              </td>
            </tr>`;
        }).join('')}
      </tbody>
    </table>`;
}

// ── Utilidades ────────────────────────────────────────────────
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ── Inicializar ───────────────────────────────────────────────
renderLista();
onTipoChange();
