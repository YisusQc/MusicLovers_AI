/* ==========================================================================
   6. EVENTOS DE INTERFAZ
   ========================================================================== */
// Clic en un espacio vacío: muestra el menú para crear una consulta independiente o una nota en ese punto.
canvasViewport.addEventListener('click', (e) => {
  if (e.target.closest('.node')) return;
  { const sl = window.getSelection(); if (sl && !sl.isCollapsed) return; }
  if (state.suppressCanvasClick) return;
  if (state.dragMoved) { state.dragMoved = false; return; }
  if (state.tool) { setTool(state.tool); return; }
  if (e.target.closest('.minimap-panel') || e.target.closest('.bottom-dock')) return;
  if (e.target === canvasViewport || e.target === canvasWorld || e.target === nodesContainer || e.target.closest('#connectionsLayer')) {
    state.selectedNodeId = null;
    state.pendingRelationFrom = null;
      state.detachedNextQuery = true;
    document.getElementById('activeBranchName').textContent = 'Nueva consulta independiente';
    renderAll();
    showBoardMenu(e.clientX, e.clientY);
  }
});

canvasViewport.addEventListener('mousedown', (e) => {
  if (e.target.closest('.node')) return;
  state.isDragging = true;
  state.dragMoved = false;
  state.dragStartX = e.clientX - state.panX;
  state.dragStartY = e.clientY - state.panY;
});

window.addEventListener('mousemove', (e) => {
  if (state.pendingRelationFrom && state.relationStartPoint) {
    const vr = canvasViewport.getBoundingClientRect();
    state.relationPointer = { x: (e.clientX - vr.left - state.panX) / state.scale, y: (e.clientY - vr.top - state.panY) / state.scale };
    renderConnections();
  }
  if (state.draggedNode && state.nodeDragStart) {
    const dx = (e.clientX - state.nodeDragStart.x) / state.scale;
    const dy = (e.clientY - state.nodeDragStart.y) / state.scale;
    if (Math.abs(dx) + Math.abs(dy) > 3) state.nodeDragStart.moved = true;
    if (state.nodeDragStart.moved) {
      state.draggedNode.x = state.nodeDragStart.nodeX + dx;
      state.draggedNode.y = state.nodeDragStart.nodeY + dy;
      state.draggedNode.manualPosition = true;
      const el = document.getElementById(state.draggedNode.id);
      if (el) { el.classList.add('dragging'); el.style.left = state.draggedNode.x + 'px'; el.style.top = state.draggedNode.y + 'px'; }
      renderConnections();
      renderMinimap();
    }
    return;
  }
  if (!state.isDragging) return;
  if (Math.abs(e.clientX - (state.dragStartX + state.panX)) > 3 || Math.abs(e.clientY - (state.dragStartY + state.panY)) > 3) state.dragMoved = true;
  state.panX = e.clientX - state.dragStartX;
  state.panY = e.clientY - state.dragStartY;
  applyTransform(false);
});

window.addEventListener('mouseup', () => {
  if (state.draggedNode && state.nodeDragStart) {
    const wasMoved = state.nodeDragStart.moved;
    const el = document.getElementById(state.draggedNode.id);
    if (el) el.classList.remove('dragging');
    if (wasMoved) {
      if (state.nodeDragStart.snap) pushHistory(state.nodeDragStart.snap);
      state.selectedNodeId = state.draggedNode.id;
      renderAll();
      showToast('Nodo reubicado');
    }
    state.draggedNode = null;
    state.nodeDragStart = null;
  }
  state.isDragging = false;
});

canvasViewport.addEventListener('wheel', (e) => {
  e.preventDefault();
  const delta = e.deltaY < 0 ? 0.1 : -0.1;
  setZoom(state.scale + delta);
}, { passive: false });

document.getElementById('zoomInBtn').addEventListener('click', () => setZoom(state.scale + 0.15));
document.getElementById('zoomOutBtn').addEventListener('click', () => setZoom(state.scale - 0.15));

document.getElementById('minimapBox').addEventListener('click', (e) => {
  const rect = e.currentTarget.getBoundingClientRect();
  const clickX = (e.clientX - rect.left) / rect.width;
  const clickY = (e.clientY - rect.top) / rect.height;
  focusCameraOn(clickX * 3200 - 300, clickY * 1800 - 200);
});

document.getElementById('dockForm').addEventListener('submit', (e) => { e.preventDefault(); });

document.getElementById('nodeSearchInput').addEventListener('input', (e) => {
  const term = e.target.value.trim().toLowerCase();
  let firstMatch = null;

  state.nodes.forEach(n => {
    const el = document.getElementById(n.id);
    if (!el) return;
    const text = (n.title + ' ' + (n.topicKey || '') + ' ' + (n.quote || '')).toLowerCase();
    if (term && text.includes(term)) {
      el.classList.add('search-match');
      if (!firstMatch) firstMatch = n;
    } else {
      el.classList.remove('search-match');
    }
  });

  if (firstMatch) {
    focusCameraOn(firstMatch.x - 100, firstMatch.y - 80);
  }
});

    function clearBoard() {
      if (state.nodes.length === 0) { showToast('La pizarra ya está vacía'); return; }
      pushHistory();
      stopSong();
      state.nodes = [];
      state.edges = [];
      state.treeCount = 0;
      state.activeTopicKey = null;
      state.selectedNodeId = null;
      state.detachedNextQuery = false;
      resetTransientTools();
      document.getElementById('activeBranchName').textContent = 'Ninguna';
      openQueryComposer(null);
      showToast('Pizarra borrada · puedes recuperarla con Deshacer');
    }

    document.getElementById('toolArrange').addEventListener('click', () => arrangeNodes());
    document.getElementById('undoBtn').addEventListener('click', undoAction);
    document.getElementById('redoBtn').addEventListener('click', redoAction);

    // Borrar: clic = modo borrar nodos · mantener pulsado = limpiar toda la pizarra
    (() => {
      const btn = document.getElementById('toolDelete');
      let timer = null, fired = false;
      const start = (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        fired = false;
        btn.classList.add('pressing');
        clearTimeout(timer);
        timer = setTimeout(() => { fired = true; btn.classList.remove('pressing'); clearBoard(); }, LONG_PRESS_MS);
      };
      const end = () => { clearTimeout(timer); timer = null; btn.classList.remove('pressing'); };
      btn.addEventListener('pointerdown', start);
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => btn.addEventListener(t, end));
      btn.addEventListener('click', () => { if (fired) { fired = false; return; } setTool('delete'); });
      btn.addEventListener('contextmenu', e => e.preventDefault());
    })();

/* ---- Círculo de relación: sigue al mouse sobre el borde del nodo; arrastrarlo dibuja una flecha ---- */
    const edgeHandle = document.getElementById('edgeHandle');
    let handleHideTimer = null;

    function hideHandle() {
      clearTimeout(handleHideTimer);
      edgeHandle.classList.remove('visible');
      state.handleNodeId = null;
    }
    function hideHandleSoon() {
      clearTimeout(handleHideTimer);
      handleHideTimer = setTimeout(hideHandle, 160);
    }
    function placeHandle(nodeEl, e) {
      clearTimeout(handleHideTimer);
      const wr = canvasWorld.getBoundingClientRect();
      const px = (e.clientX - wr.left) / state.scale, py = (e.clientY - wr.top) / state.scale;
      const x = nodeEl.offsetLeft, y = nodeEl.offsetTop, w = nodeEl.offsetWidth, h = nodeEl.offsetHeight, m = 16;
      const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
      const dl = px - x, dr = x + w - px, dt = py - y, db = y + h - py;
      const min = Math.min(dl, dr, dt, db);
      let hx, hy;
      if (min === dt) { hy = y; hx = clamp(px, x + m, x + w - m); }
      else if (min === db) { hy = y + h; hx = clamp(px, x + m, x + w - m); }
      else if (min === dl) { hx = x; hy = clamp(py, y + m, y + h - m); }
      else { hx = x + w; hy = clamp(py, y + m, y + h - m); }
      state.handleNodeId = nodeEl.id;
      edgeHandle.style.left = hx + 'px';
      edgeHandle.style.top = hy + 'px';
      edgeHandle.style.transform = `scale(${1 / state.scale})`;
      edgeHandle.classList.add('visible');
    }

    canvasViewport.addEventListener('mousemove', (e) => {
      if (state.linking || state.draggedNode || state.isDragging || state.tool === 'delete') return;
      if (e.target.closest('#edgeHandle')) {
        const own = state.handleNodeId && document.getElementById(state.handleNodeId);
        if (own) placeHandle(own, e);
        return;
      }
      const nodeEl = e.target.closest('.node');
      if (!nodeEl) { hideHandleSoon(); return; }
      if (e.target.closest('button')) { hideHandle(); return; }
      placeHandle(nodeEl, e);
    });
    canvasViewport.addEventListener('mouseleave', () => { if (!state.linking) hideHandleSoon(); });

    edgeHandle.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || !state.handleNodeId) return;
      e.preventDefault();
      e.stopPropagation();
      const hx = parseFloat(edgeHandle.style.left), hy = parseFloat(edgeHandle.style.top);
      state.linking = { fromId: state.handleNodeId };
      state.pendingRelationFrom = state.handleNodeId;
      state.relationStartPoint = { x: hx, y: hy };
      state.relationPointer = { x: hx, y: hy };
      edgeHandle.classList.add('dragging');
      canvasViewport.classList.add('is-linking');
    });

    window.addEventListener('mousemove', (e) => {
      if (!state.linking) return;
      const under = document.elementFromPoint(e.clientX, e.clientY);
      const target = under && under.closest('.node');
      document.querySelectorAll('.node.link-target').forEach(n => { if (n !== target) n.classList.remove('link-target'); });
      if (target && target.id !== state.linking.fromId) target.classList.add('link-target');
    });

    window.addEventListener('mouseup', (e) => {
      if (!state.linking) return;
      const fromId = state.linking.fromId;
      state.linking = null;
      edgeHandle.classList.remove('dragging');
      canvasViewport.classList.remove('is-linking');
      document.querySelectorAll('.node.link-target').forEach(n => n.classList.remove('link-target'));
      // el click posterior al soltar no debe deseleccionar el lienzo
      state.suppressCanvasClick = true;
      setTimeout(() => { state.suppressCanvasClick = false; }, 80);
      const under = document.elementFromPoint(e.clientX, e.clientY);
      const tEl = under && under.closest('.node');
      const target = tEl && state.nodes.find(n => n.id === tEl.id);
      const source = state.nodes.find(n => n.id === fromId);
      hideHandle();
      if (target && source && target.id !== source.id) {
        createRelationBetween(source, target);
      } else {
        cancelPendingRelation();
        renderConnections();
        if (!target) showToast('Suelta la flecha sobre otro nodo para relacionarlos');
      }
    });

    document.addEventListener('keydown', (e) => {
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      const mod = e.ctrlKey || e.metaKey;
      const key = (e.key || '').toLowerCase();
      if (mod && key === 'z') { e.preventDefault(); e.shiftKey ? redoAction() : undoAction(); }
      else if (mod && key === 'y') { e.preventDefault(); redoAction(); }
      else if (key === 'escape' && state.tool) { setTool(state.tool); }
      else if (key === 'delete' && state.selectedNodeId) { e.preventDefault(); deleteNode(state.selectedNodeId); }
    });

    const sidebar = document.getElementById('sidebar');
    document.getElementById('menuToggle').addEventListener('click', () => {
      sidebar.classList.toggle('closed');
      document.body.classList.toggle('sidebar-collapsed', sidebar.classList.contains('closed'));
    });
    document.getElementById('closeSidebarBtn').addEventListener('click', () => {
      sidebar.classList.add('closed');
      document.body.classList.add('sidebar-collapsed');
    });

    document.getElementById('newChatBtn').addEventListener('click', () => { startFresh(); });

    document.querySelectorAll('.chat-item').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.chat-item').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const preset = btn.dataset.preset;
        sidebar.classList.remove('open');
        if (preset === 'song') {
          initializeDemo();
        } else if (ARTIST_DB[preset]) {
          handleUserQuery(`Quiero saber la historia de ${ARTIST_DB[preset].topic}`);
        }
      });
    });

