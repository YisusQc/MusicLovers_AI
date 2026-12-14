/* =====================================================================
   7. INICIO CON UN EJEMPLO VISIBLE
   Reproduce el flujo del wireframe: historia -> pregunta -> top canciones
   -> nodo contextual de Spotify. Todos los datos son demostrativos.
   ===================================================================== */
function resetBoard() {
  stopSong();
  state.nodes = [];
  state.edges = [];
  state.historyStack = []; state.redoStack = [];
  state.treeCount = 0;
  state.activeTopicKey = null;
  state.selectedNodeId = null;
  state.detachedNextQuery = false;
  state.scale = 1;
  document.getElementById('minimapPanel').style.display = 'flex';
  document.getElementById('bottomDock').style.display = 'none';
  document.getElementById('activeBranchName').textContent = 'Ninguna';
  document.querySelectorAll('.chat-item').forEach(b => b.classList.remove('active'));
  updateHistoryButtons(); resetTransientTools();
}

// Al entrar (y con "Nuevo chat") lo primero que se ve es un nodo de consulta con recomendaciones.
function startFresh() {
  resetBoard();
  openQueryComposer(null);
}

// Ejemplo precargado desde la barra lateral: letra de Amazing Grace con versos explorables.
function initializeDemo() {
  resetBoard();
  state.treeCount = 1;
  state.activeTopicKey = SONG_TOPIC_KEY;
  const root = createNode({
    type: 'response', subtype: 'song_lyrics', topicKey: SONG_TOPIC_KEY, songId: 'amazing grace',
    treeIndex: 0, parentId: null,
    queryTitle: 'Quiero comprender el significado de Amazing Grace',
    title: 'Amazing Grace — canción tradicional', selectedVerse: -1
  });
  state.selectedNodeId = root.id;
  renderAll(() => focusCameraOn(root.x - 40, 0));
  showToast('Selecciona un verso para explorar su significado o contexto');
}

startFresh();

