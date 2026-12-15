const songPlayer = { nodeId: null, songId: null, ctx: null, audio: null, t0: 0, offset: 0, playing: false, started: false, raf: null };

function playerCurrentTime() {
  if (!songPlayer.started) return songPlayer.offset;
  if (songPlayer.audio) return songPlayer.audio.currentTime;
  if (songPlayer.ctx) return Math.max(0, songPlayer.ctx.currentTime - songPlayer.t0);
  return songPlayer.offset;
}

function teardownEngine() {
  cancelAnimationFrame(songPlayer.raf);
  if (songPlayer.audio) { songPlayer.audio.pause(); songPlayer.audio = null; }
  if (songPlayer.ctx) { try { songPlayer.ctx.close(); } catch (e) {} songPlayer.ctx = null; }
}

function stopSong() {
  teardownEngine();
  Object.assign(songPlayer, { nodeId: null, songId: null, playing: false, started: false, offset: 0 });
  updatePlayheadUI();
}

function scheduleSynth(song, offset) {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) { showToast('Este navegador no admite Web Audio'); return false; }
  const ctx = new AC();
  const master = ctx.createGain();
  master.gain.value = 0.22;
  master.connect(ctx.destination);
  const base = ctx.currentTime + 0.08;
  song.events.forEach(ev => {
    const evEnd = ev.t + ev.d;
    if (evEnd <= offset) return;
    const from = Math.max(ev.t, offset);
    const when = base + (from - offset);
    const dur = Math.max(0.06, evEnd - from) * 0.96;
    [['triangle', 1, 1], ['sine', 2, 0.28]].forEach(([type, mult, amp]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = ev.f * mult;
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(amp, when + 0.03);
      g.gain.setValueAtTime(amp * 0.85, Math.max(when + 0.03, when + dur - 0.1));
      g.gain.linearRampToValueAtTime(0.0001, when + dur);
      o.connect(g); g.connect(master);
      o.start(when); o.stop(when + dur + 0.05);
    });
  });
  songPlayer.ctx = ctx;
  songPlayer.t0 = base - offset;
  return true;
}

function startAudioFile(song, offset) {
  const a = new Audio(song.audioSrc);
  if (offset > 0) a.addEventListener('loadedmetadata', () => { a.currentTime = offset; }, { once: true });
  a.addEventListener('ended', () => stopSong());
  a.play().catch(() => showToast('No se pudo reproducir el archivo de audio'));
  songPlayer.audio = a;
  return true;
}

function startSong(nodeId, offset = 0) {
  const node = state.nodes.find(n => n.id === nodeId);
  const song = node && SONG_CATALOG[node.songId];
  if (!isPlayableSong(song)) return;
  teardownEngine();
  const ok = song.audioSrc ? startAudioFile(song, offset) : scheduleSynth(song, offset);
  if (!ok) return;
  Object.assign(songPlayer, { nodeId, songId: node.songId, offset, playing: true, started: true });
  tickPlayer();
}

function toggleSong(nodeId) {
  if (songPlayer.nodeId === nodeId && songPlayer.started) {
    if (songPlayer.playing) {
      songPlayer.offset = playerCurrentTime();
      songPlayer.playing = false;
      if (songPlayer.audio) songPlayer.audio.pause(); else if (songPlayer.ctx) songPlayer.ctx.suspend();
      cancelAnimationFrame(songPlayer.raf);
      updatePlayheadUI();
    } else {
      songPlayer.playing = true;
      if (songPlayer.audio) songPlayer.audio.play(); else if (songPlayer.ctx) songPlayer.ctx.resume();
      tickPlayer();
    }
  } else {
    startSong(nodeId, 0);
  }
}

function seekSong(nodeId, seconds) { startSong(nodeId, Math.max(0, seconds)); }

function tickPlayer() {
  cancelAnimationFrame(songPlayer.raf);
  const loop = () => {
    if (!songPlayer.playing) return;
    const node = state.nodes.find(n => n.id === songPlayer.nodeId);
    const song = node && SONG_CATALOG[node.songId];
    if (!song) { stopSong(); return; }
    const t = playerCurrentTime();
    if (t >= song.total) { stopSong(); showToast('Fin de la canción'); return; }
    updatePlayheadUI(t);
    songPlayer.raf = requestAnimationFrame(loop);
  };
  updatePlayheadUI();
  songPlayer.raf = requestAnimationFrame(loop);
}

// Sincroniza botón, barra de progreso y verso resaltado en todos los nodos de canción.
function updatePlayheadUI(tNow) {
  document.querySelectorAll('.node.song-lyrics-node').forEach(el => {
    const node = state.nodes.find(n => n.id === el.id);
    const song = node && SONG_CATALOG[node.songId];
    const playable = isPlayableSong(song);
    const active = playable && songPlayer.nodeId === el.id && songPlayer.started;
    const t = active ? (tNow !== undefined ? tNow : playerCurrentTime()) : 0;
    const btn = el.querySelector('[data-play]');
    if (btn) {
      btn.textContent = active ? (songPlayer.playing ? '⏸ Pausar' : '▶ Continuar') : '▶ Reproducir';
      btn.classList.toggle('is-playing', active && songPlayer.playing);
    }
    const fill = el.querySelector('.player-fill'), time = el.querySelector('.player-time');
    if (fill && playable) fill.style.width = active ? Math.min(100, t / song.total * 100) + '%' : '0%';
    if (time && playable) time.textContent = fmtTime(t) + ' / ' + fmtTime(song.total);
    el.querySelectorAll('.lyric-line').forEach((lineEl, i) => {
      const l = playable && song.lines[i];
      const on = !!(active && l && t >= l.start && t < l.end);
      lineEl.classList.toggle('playing', on);
      if (on) lineEl.style.setProperty('--p', ((t - l.start) / (l.end - l.start) * 100) + '%');
      else lineEl.style.removeProperty('--p');
    });
  });
}

const state = {
  nodes: [],
  edges: [],
  historyStack: [],
  redoStack: [],
  tool: null,
  selectedNodeId: null,
  detachedNextQuery: false,
  activeTopicKey: null,
  treeCount: 0,
  scale: 1,
  panX: 80,
  panY: 85,
  isDragging: false,
  dragMoved: false,
  dragStartX: 0,
  dragStartY: 0,
  draggedNode: null,
  nodeDragStart: null,
  pendingRelationFrom: null
};

const nodesContainer = document.getElementById('nodesContainer');
const connectionsLayer = document.getElementById('connectionsLayer');
const canvasWorld = document.getElementById('canvasWorld');
const canvasViewport = document.getElementById('canvasViewport');

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove('show'), 2200);
}

function detectArtist(query) {
  const q = query.toLowerCase();
  for (const key of Object.keys(ARTIST_DB)) {
    if (q.includes(key)) return key;
  }
  return null;
}

/* =====================================================================
   HERRAMIENTAS: historial, notas, relacionar, borrar
   ===================================================================== */
const LONG_PRESS_MS = 1000;

function snapshot() {
  return {
    nodes: JSON.parse(JSON.stringify(state.nodes)),
    edges: JSON.parse(JSON.stringify(state.edges)),
    treeCount: state.treeCount,
    activeTopicKey: state.activeTopicKey,
    selectedNodeId: state.selectedNodeId
  };
}
function updateHistoryButtons() {
  document.getElementById('undoBtn').disabled = state.historyStack.length === 0;
  document.getElementById('redoBtn').disabled = state.redoStack.length === 0;
}
function pushHistory(snap) {
  state.historyStack.push(snap || snapshot());
  if (state.historyStack.length > 100) state.historyStack.shift();
  state.redoStack = [];
  updateHistoryButtons();
}
function restoreSnapshot(snap) {
  const restored=snap.nodes.find(n=>n.id===songPlayer.nodeId);
  if(songPlayer.nodeId&&(!restored||restored.songId!==songPlayer.songId||restored.subtype!=='song_lyrics'))stopSong();
  state.nodes = snap.nodes;
  state.edges = snap.edges;
  state.treeCount = snap.treeCount;
  state.activeTopicKey = snap.activeTopicKey;
  state.selectedNodeId = snap.selectedNodeId;
  cancelPendingRelation();
}
function undoAction() {
  const prev = state.historyStack.pop();
  if (!prev) return;
  state.redoStack.push(snapshot());
  restoreSnapshot(prev);
  updateHistoryButtons();
  renderAll();
  showToast('Acción deshecha');
}
function redoAction() {
  const next = state.redoStack.pop();
  if (!next) return;
  state.historyStack.push(snapshot());
  restoreSnapshot(next);
  updateHistoryButtons();
  renderAll();
  showToast('Acción rehecha');
}

function cancelPendingRelation() {
  state.pendingRelationFrom = null;
  state.pendingRelationDirection = null;
  state.relationStartPoint = null;
  state.relationPointer = null;
}
function applyToolUI() {
  canvasViewport.classList.toggle('tool-delete', state.tool === 'delete');
  canvasViewport.classList.toggle('tool-link', state.tool === 'link');
  document.getElementById('toolDelete').classList.toggle('active', state.tool === 'delete');
}
function setTool(name) {
  const next = state.tool === name ? null : name;
  if (state.tool === 'link' && next !== 'link') cancelPendingRelation();
  state.tool = next;
  applyToolUI();
  renderConnections();
  if (next === 'delete') {
    hideHandle();
    showToast('Modo borrar: haz clic en un nodo para eliminarlo (Esc para salir)');
  } else if (next === 'link') {
    const sel = state.nodes.find(n => n.id === state.selectedNodeId);
    if (sel) beginNodeRelation(sel.id, 'right');
    else showToast('Elige el primer nodo o nota y luego el segundo (Esc para cancelar)');
  }
}
function resetTransientTools() {
  cancelPendingRelation();
  state.tool = null;
  applyToolUI();
}

function clipToBox(el, tx, ty) {
  const w = el.offsetWidth, h = el.offsetHeight;
  const cx = el.offsetLeft + w / 2, cy = el.offsetTop + h / 2;
  const dx = tx - cx, dy = ty - cy;
  if (!dx && !dy) return { x: cx, y: cy };
  const k = Math.min((w / 2) / (Math.abs(dx) || 1e-9), (h / 2) / (Math.abs(dy) || 1e-9));
  return { x: cx + dx * k, y: cy + dy * k };
}
function autosizeNote(ta) {
  ta.style.height = 'auto';
  ta.style.height = Math.max(64, ta.scrollHeight) + 'px';
}
function focusNote(nodeId) {
  const ta = document.querySelector('#' + nodeId + ' textarea');
  if (ta) ta.focus();
}

function addNote(pos) {
  if (state.tool) setTool(state.tool);
  const snap = snapshot();
  const vr = canvasViewport.getBoundingClientRect();
  const k = state.nodes.filter(n => n.type === 'note').length % 6;
  const at = pos && Number.isFinite(pos.wx) ? pos : null;
  const x = at ? at.wx - 115 : (vr.width / 2 - state.panX) / state.scale - 115 + k * 26;
  const y = at ? at.wy - 30 : (vr.height / 2 - state.panY) / state.scale - 60 + k * 26;
  pushHistory(snap);
  const note = createNode({ type: 'note', title: '', free: true, treeIndex: null, parentId: null, manualPosition: true, x, y });
  selectNode(note.id);
  renderAll(() => focusNote(note.id));
}


