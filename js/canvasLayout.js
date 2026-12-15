/* ==========================================================================
   4. MOTOR DE REFLUJO DINÁMICO (EVITA SUPERPOSICIÓN AL EXPANDIR/COLAPSAR)
   ========================================================================== */
function reflowLayout() {
  const VERTICAL_GAP = 52;
  const HORIZONTAL_GAP = 76;
  const TREE_GAP = 150;
  const movable = state.nodes.filter(n => !n.free && !n.manualPosition && !n.isLateral);
  const byTree = new Map();
  movable.forEach(n => { if (!byTree.has(n.treeIndex)) byTree.set(n.treeIndex, []); byTree.get(n.treeIndex).push(n); });
  let cursorX = 90;

  [...byTree.keys()].sort((a,b)=>a-b).forEach(treeIndex => {
    const nodes = byTree.get(treeIndex);
    const ids = new Set(nodes.map(n=>n.id));
    const children = new Map();
    nodes.forEach(n => {
      if (!n.parentId || !ids.has(n.parentId)) return;
      if (!children.has(n.parentId)) children.set(n.parentId, []);
      children.get(n.parentId).push(n);
    });
    const roots = nodes.filter(n => !n.parentId || !ids.has(n.parentId));
    const widthCache = new Map();
    const subtreeWidth = (n) => {
      if (widthCache.has(n.id)) return widthCache.get(n.id);
      const el = document.getElementById(n.id);
      const own = Math.max(190, el ? el.offsetWidth : 440);
      const kids = children.get(n.id) || [];
      const childSpan = kids.reduce((sum,k)=>sum+subtreeWidth(k),0) + Math.max(0,kids.length-1)*HORIZONTAL_GAP;
      const w = Math.max(own, childSpan);
      widthCache.set(n.id,w); return w;
    };
    const place = (n, left, top) => {
      const el = document.getElementById(n.id); if (!el) return;
      const w = subtreeWidth(n);
      n.x = left + (w - el.offsetWidth)/2;
      n.y = top;
      el.style.left = `${n.x}px`; el.style.top = `${n.y}px`;
      const kids = children.get(n.id) || [];
      const total = kids.reduce((sum,k)=>sum+subtreeWidth(k),0) + Math.max(0,kids.length-1)*HORIZONTAL_GAP;
      let childLeft = left + (w-total)/2;
      kids.forEach(k => {
        place(k, childLeft, top + el.offsetHeight + VERTICAL_GAP);
        childLeft += subtreeWidth(k) + HORIZONTAL_GAP;
      });
    };
    // Los hijos de un nodo con posición propia (manual, libre o lateral) se colocan justo debajo de él,
    // en lugar de saltar a la esquina del árbol (eso los dejaba desconectados o tapados).
    const allById = new Map(state.nodes.map(n => [n.id, n]));
    const anchored = roots.filter(r => r.parentId && allById.has(r.parentId));
    const looseRoots = roots.filter(r => !anchored.includes(r));
    const byParent = new Map();
    anchored.forEach(r => { if (!byParent.has(r.parentId)) byParent.set(r.parentId, []); byParent.get(r.parentId).push(r); });
    byParent.forEach((group, pid) => {
      const parent = allById.get(pid);
      const pel = document.getElementById(pid);
      if (!parent || !pel) return;
      const groupW = group.reduce((sum,r)=>sum+subtreeWidth(r),0) + Math.max(0,group.length-1)*HORIZONTAL_GAP;
      let left = parent.x + pel.offsetWidth/2 - groupW/2;
      const top = parent.y + pel.offsetHeight + VERTICAL_GAP;
      group.forEach(r => { place(r, left, top); left += subtreeWidth(r) + HORIZONTAL_GAP; });
    });
    if (looseRoots.length) {
      const total = looseRoots.reduce((sum,r)=>sum+subtreeWidth(r),0) + Math.max(0,looseRoots.length-1)*HORIZONTAL_GAP;
      let rootLeft = cursorX;
      looseRoots.forEach(root => { place(root, rootLeft, 70); rootLeft += subtreeWidth(root)+HORIZONTAL_GAP; });
      cursorX += total + TREE_GAP;
    }
  });

  // Los nodos manuales, laterales y libres conservan su posición, salvo que se solapen
  // con un nodo recién creado: se desplazan hacia abajo de forma determinista.
  state.nodes.filter(n => n.free || n.manualPosition || n.isLateral).forEach(n => {
    const el = document.getElementById(n.id); if (el) { el.style.left = n.x+'px'; el.style.top = n.y+'px'; }
  });
}

function renderAll(onComplete = null) {
  hideHandle();
  hideSelPop();
  nodesContainer.innerHTML = '';

  state.nodes.forEach(node => {
    try {
    const el = document.createElement('div');
    el.id = node.id;

    const classes = ['node', `node-${node.type}`];
    if (node.subtype === 'song_task') classes.push('song-task-node');
    if (node.subtype === 'song_detail') classes.push('song-detail-node');
    if (node.subtype === 'song_lyrics') classes.push('song-lyrics-node');
    if (node.subtype === 'song_fragment') classes.push('song-fragment-node');
    if (node.subtype === 'song_entity') classes.push('song-entity-node');
    if (node.id === state.selectedNodeId) classes.push('selected');
    if (node.collapsed) classes.push('collapsed');
    el.className = classes.join(' ');

    el.addEventListener('click', (e) => {
      const btn = e.target.closest('button, .keyword-trigger');
      if (btn && !(state.tool && btn.matches('.lyric-line'))) return;
      if (state.tool === 'delete') { deleteNode(node.id); return; }
      if (state.tool === 'link' && !state.pendingRelationFrom) {
        selectNode(node.id, node.topicKey);
        beginNodeRelation(node.id, 'right');
        renderAll();
        return;
      }
      if (state.pendingRelationFrom && state.pendingRelationFrom !== node.id) {
        const source = state.nodes.find(n => n.id === state.pendingRelationFrom);
        createRelationBetween(source, node);
        return;
      }
      if (e.target.closest('.query-edit-input')) return;
      if (e.target.closest('input')) return;
      { const sel = window.getSelection();
        if (sel && !sel.isCollapsed && sel.rangeCount && el.contains(sel.getRangeAt(0).commonAncestorContainer)) return; }
      if (e.target.closest('textarea')) {
        if (state.selectedNodeId !== node.id) {
          selectNode(node.id, node.topicKey);
          nodesContainer.querySelectorAll('.node.selected').forEach(other=>other.classList.remove('selected'));
          el.classList.add('selected'); // preserve focus, caret and draft
        }
        return;
      }
      selectNode(node.id, node.topicKey);
      renderAll();
    });
    el.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || state.tool || state.pendingRelationFrom) return;
      if (e.target.closest('button, a, input, textarea, select, summary, .keyword-trigger, .node-ports, .entity-link, .player-track')) return;
      // Drag only from the card boundary, grip or Alt+drag. All written content remains selectable.
      if (e.target !== el && !e.target.closest('.node-drag-grip') && !e.altKey) return;
      e.preventDefault();
      state.draggedNode = node;
      state.nodeDragStart = { x: e.clientX, y: e.clientY, nodeX: node.x, nodeY: node.y, moved: false, snap: snapshot() };
      e.stopPropagation();
    });

    if (node.type === 'composer') {
      const suggestions = suggestionsFor(node);
      const isRootComposer = !node.parentId;
      el.innerHTML = `
        <div class="composer-label">＋ ${isRootComposer ? 'Nueva consulta' : 'Nueva consulta conectada'}</div>
        <form class="composer-form">
          <textarea class="composer-input" rows="3" placeholder="Escribe tu consulta…" aria-label="Escribe tu consulta"></textarea>
          <div class="composer-suggestions">${suggestions.map((sg, i) => `<button type="button" class="suggest-chip" data-i="${i}">${escapeHtml(sg.label)}</button>`).join('')}</div>
          <div class="composer-actions"><button class="composer-submit" type="submit">Generar nodo →</button></div>
        </form>
      `;
      const form = el.querySelector('.composer-form');
      const input = el.querySelector('.composer-input');
      input.value = node.draft || '';
      input.addEventListener('input', () => { node.draft = input.value; });
      el.querySelectorAll('.suggest-chip').forEach(chip => {
        chip.addEventListener('click', event => {
          event.stopPropagation();
          const sg = suggestions[Number(chip.dataset.i)];
          if (!sg) return;
          input.value = sg.query; node.draft = sg.query; input.focus();
        });
      });
      form.addEventListener('submit', event => {
        event.preventDefault(); event.stopPropagation();
        submitNodeQuery(node.id, input.value);
      });
      input.addEventListener('keydown', event => {
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
          event.preventDefault(); form.requestSubmit();
        }
        event.stopPropagation();
      });
    } else if (node.type === 'prompt') {
      el.innerHTML = `
        <div class="node-header">
          <div class="node-prompt-content">
            <div class="node-prompt-label">● Consulta del usuario</div>
            <div class="node-prompt-text">${escapeHtml(node.title)}</div>
          </div>
          <div class="node-controls"><button type="button" class="mini-btn" onclick="toggleCollapseNode('${node.id}')" title="${node.collapsed ? 'Expandir nodo' : 'Minimizar nodo'}">${node.collapsed ? '↗' : '−'}</button></div>
        </div>
      `;
    } else if (node.type === 'response') {
      if (node.queryFlipped && node.queryTitle) {
        el.classList.add('query-flipped');
        el.innerHTML = `<div class="node-header"><h3 class="node-title">Editar consulta</h3><div class="node-controls"><button type="button" class="eye-btn active" data-eye-flip title="Volver a la respuesta">◉</button><button type="button" class="mini-btn" onclick="toggleCollapseNode('${node.id}')">${node.collapsed?'↗':'−'}</button></div></div><div class="query-edit-face"><textarea class="query-edit-input" aria-label="Editar consulta">${escapeHtml(node.queryTitle)}</textarea><div class="query-edit-actions"><button type="button" class="query-save-btn">Guardar consulta</button></div></div>`;
        const ta = el.querySelector('.query-edit-input');
        ta.addEventListener('keydown', e => e.stopPropagation());
        el.querySelector('.query-save-btn').addEventListener('click', e => { e.stopPropagation(); const value=ta.value.trim(); if(!value)return showToast('La consulta no puede estar vacía'); pushHistory(); node.queryTitle=value; node.queryFlipped=false; renderAll(); showToast('Consulta actualizada'); });
      } else {
        el.innerHTML = buildResponseNodeHTML(node);
        if (node.queryTitle) {
          const q = document.createElement('div'); q.className='combined-query-title';
          q.innerHTML = `<span>CONSULTA</span><strong>${escapeHtml(node.queryTitle)}</strong>`;
          el.insertBefore(q, el.firstChild);
        }
      }
    } else if (node.type === 'context') {
      el.innerHTML = buildContextNodeHTML(node);
    } else if (node.type === 'member') {
      el.innerHTML = buildMemberNodeHTML(node);
    } else if (node.type === 'relation') {
      el.innerHTML = `<div class="node-relation-label">Relación</div><div class="node-title">${escapeHtml(node.title)}</div><p class="relation-body">${escapeHtml(node.relationText || '')}</p>`;
    } else if (node.type === 'note') {
      el.innerHTML = `<div class="node-header"><div class="node-note-label">Nota</div><div class="node-controls"></div></div><div class="node-body"><textarea class="note-text" rows="3" placeholder="Escribe tu nota…" spellcheck="false"></textarea></div><div class="node-title note-title-far">${escapeHtml(node.title || 'Nota')}</div>`;
      const ta = el.querySelector('textarea');
      ta.value = node.title || '';
      let editSnap = null;
      ta.addEventListener('focus', () => { editSnap = snapshot(); });
      ta.addEventListener('input', () => {
        node.title = ta.value;
        autosizeNote(ta);
        const far = el.querySelector('.note-title-far');
        if (far) far.textContent = ta.value || 'Nota';
        renderConnections();
      });
      ta.addEventListener('change', () => { if (editSnap) { pushHistory(editSnap); editSnap = null; } });
      ta.addEventListener('keydown', e => e.stopPropagation());
    }
    if (['response', 'context', 'member', 'prompt'].includes(node.type)) {
      const addQueryBtn = document.createElement('button');
      addQueryBtn.type = 'button';
      addQueryBtn.className = 'node-add-query';
      addQueryBtn.innerHTML = '<span class="plus">＋</span> Nueva consulta';
      addQueryBtn.title = 'Crear una nueva consulta desde este nodo';
      addQueryBtn.setAttribute('aria-label', 'Añadir consulta');
      addQueryBtn.addEventListener('click', event => {
        event.stopPropagation();
        openQueryComposer(node.id);
      });
      el.appendChild(addQueryBtn);
    }

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'node-delete';
    deleteBtn.type = 'button';
    deleteBtn.title = 'Cerrar y eliminar nodo';
    deleteBtn.setAttribute('aria-label', 'Cerrar y eliminar nodo');
    deleteBtn.textContent = '×';
    deleteBtn.addEventListener('click', (e) => { e.stopPropagation(); deleteNode(node.id); });
    // Mantener minimizar y eliminar agrupados en el encabezado del nodo.
    const grip = document.createElement('span');
    grip.className = 'node-drag-grip';
    grip.textContent = '⠿';
    grip.title = 'Mover nodo';
    grip.setAttribute('aria-hidden','true');
    el.appendChild(grip);
    const header = el.querySelector('.node-header');
    if (header) {
      let controls = header.querySelector('.node-controls');
      if (!controls) {
        controls = document.createElement('div');
        controls.className = 'node-controls';
        const minimizeBtn = header.querySelector('.mini-btn');
        if (minimizeBtn) controls.appendChild(minimizeBtn);
        header.appendChild(controls);
      }
      if (node.type === 'response' && node.queryTitle) {
        const eyeBtn = document.createElement('button');
        eyeBtn.type = 'button'; eyeBtn.className = 'eye-btn'; eyeBtn.textContent = '◉';
        eyeBtn.title = 'Voltear para editar la consulta'; eyeBtn.setAttribute('aria-label','Editar consulta');
        eyeBtn.addEventListener('click', e => { e.stopPropagation(); node.queryFlipped = !node.queryFlipped; renderAll(); });
        controls.insertBefore(eyeBtn, controls.firstChild);
      }
      controls.appendChild(deleteBtn);
    } else {
      el.appendChild(deleteBtn);
    }


    el.querySelectorAll('.line-play').forEach(btn => btn.addEventListener('click', event => {
      event.stopPropagation();
      const v = Number(btn.closest('.lyric-line').dataset.verse);
      const song = SONG_CATALOG[node.songId];
      if (isPlayableSong(song) && song.lines[v]) seekSong(node.id, song.lines[v].start);
    }));
    el.querySelectorAll('[data-play]').forEach(btn => btn.addEventListener('click', event => { event.stopPropagation(); toggleSong(node.id); }));
    el.querySelectorAll('[data-seek-verse]').forEach(btn => btn.addEventListener('click', event => {
      event.stopPropagation();
      const song = SONG_CATALOG[node.songId];
      if (isPlayableSong(song) && song.lines[node.selectedVerse]) seekSong(node.id, song.lines[node.selectedVerse].start);
    }));
    el.querySelectorAll('[data-listen]').forEach(btn => btn.addEventListener('click', event => {
      event.stopPropagation();
      const song = SONG_CATALOG[node.songId] || {};
      openListen(song.title || node.title, song.artist, btn.dataset.listen);
    }));
    const trackEl = el.querySelector('.player-track');
    if (trackEl) trackEl.addEventListener('click', event => {
      event.stopPropagation();
      const song = SONG_CATALOG[node.songId];
      if (!isPlayableSong(song)) return;
      const r = trackEl.getBoundingClientRect();
      const f = Math.min(0.999, Math.max(0, (event.clientX - r.left) / r.width));
      seekSong(node.id, f * song.total);
    });
    const pasteTa = el.querySelector('.lyric-paste-input');
    if (pasteTa) {
      pasteTa.value = node.pasteDraft || '';
      pasteTa.addEventListener('input', () => { node.pasteDraft = pasteTa.value; });
      pasteTa.addEventListener('keydown', event => event.stopPropagation());
    }
    el.querySelectorAll('[data-save-lyrics]').forEach(btn => btn.addEventListener('click', event => {
      event.stopPropagation();
      const lines = (pasteTa ? pasteTa.value : '').split(/\r?\n/).map(l => l.trim()).filter(Boolean).slice(0, 80);
      if (!lines.length) { showToast('Pega la letra antes de continuar'); return; }
      pushHistory();
      node.userLyrics = lines; node.selectedVerse = -1; node.pasteDraft = '';
      renderAll();
    }));
    el.querySelectorAll('[data-change-lyrics]').forEach(btn => btn.addEventListener('click', event => {
      event.stopPropagation();
      pushHistory();
      node.userLyrics = null; node.selectedVerse = -1;
      renderAll();
    }));
    el.querySelectorAll('.song-action-chip').forEach(chip => {
      chip.addEventListener('click', (event) => {
        if (state.tool) return;
        event.stopPropagation();
        createSongSubtask(node.id, chip.dataset.question || chip.textContent.trim());
      });
    });
    // --- Cambiar canción (título / autor)
    el.querySelectorAll('[data-edit-song]').forEach(btn => btn.addEventListener('click', ev => {
      ev.stopPropagation();
      node.songEditing = !node.songEditing;
      renderAll(() => { const i = document.querySelector('#' + node.id + ' .song-edit-title'); if (i) { i.focus(); i.select(); } });
    }));
    const editForm = el.querySelector('.song-edit');
    if (editForm) {
      const tIn = editForm.querySelector('.song-edit-title'), aIn = editForm.querySelector('.song-edit-artist');
      const song0 = SONG_CATALOG[node.songId] || {};
      tIn.value = song0.title || ''; aIn.value = authorOf(song0);
      const apply = () => changeSong(node.id, tIn.value, aIn.value);
      editForm.querySelector('[data-song-apply]').addEventListener('click', ev => { ev.stopPropagation(); apply(); });
      editForm.querySelector('[data-song-cancel]').addEventListener('click', ev => { ev.stopPropagation(); node.songEditing = false; renderAll(); });
      [tIn, aIn].forEach(inp => inp.addEventListener('keydown', ev => {
        ev.stopPropagation();
        if (ev.key === 'Enter') { ev.preventDefault(); apply(); }
        if (ev.key === 'Escape') { node.songEditing = false; renderAll(); }
      }));
    }
    // --- Nombres de la canción y del artista: abren su nodo de explicación
    el.querySelectorAll('.entity-link').forEach(link => link.addEventListener('click', ev => {
      ev.stopPropagation();
      const sl = window.getSelection();
      if (sl && !sl.isCollapsed) return;
      openEntityNode(node.id, link.dataset.entity);
    }));
    // --- Nodo de fragmento / explicación: preguntar
    if (node.subtype === 'song_fragment' || node.subtype === 'song_entity') {
      const ta = el.querySelector('.frag-input');
      const sendBtn = el.querySelector('[data-frag-send]');
      if (ta) {
        ta.value = node.askDraft || '';
        ta.addEventListener('input', () => { node.askDraft = ta.value; });
        ta.addEventListener('keydown', ev => { ev.stopPropagation(); if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); askFragment(node.id, ta.value); } });
      }
      if (sendBtn) sendBtn.addEventListener('click', ev => { ev.stopPropagation(); askFragment(node.id, ta ? ta.value : ''); });
      el.querySelectorAll('[data-frag-q]').forEach(b => b.addEventListener('click', ev => { ev.stopPropagation(); askFragment(node.id, b.dataset.fragQ); }));
    }
    nodesContainer.appendChild(el);
    } catch (err) {
      // Un nodo con datos inesperados ya no vacía todo el lienzo.
      console.error('No se pudo renderizar el nodo', node.id, err);
      const fb = document.createElement('div');
      fb.id = node.id; fb.className = 'node node-response'; fb.style.width = '320px';
      fb.innerHTML = `<div class="node-title">${escapeHtml(node.title || 'Nodo')}</div><p class="body-text">No se pudo mostrar el contenido de este nodo.</p>`;
      nodesContainer.appendChild(fb);
    }
  });

  // Medir alturas reales, recalcular posiciones sin superposición y dibujar flechas
  requestAnimationFrame(() => {
    nodesContainer.querySelectorAll('.note-text').forEach(autosizeNote);
    reflowLayout();
    renderConnections();
    renderMinimap();
    updatePlayheadUI();
    if (typeof onComplete === 'function') onComplete();
  });
}

function renderConnections() {
  const defs = connectionsLayer.querySelector('defs').outerHTML;
  let paths = '';

  state.edges.forEach(edge => {
    const fromEl = document.getElementById(edge.from);
    const toEl = document.getElementById(edge.to);
    if (!fromEl || !toEl) return;

    // ¿El nodo destino está a la izquierda del origen? Entonces la flecha sale por su lado izquierdo.
    const leftMode = (toEl.offsetLeft + toEl.offsetWidth) < (fromEl.offsetLeft + fromEl.offsetWidth / 2);
    if (edge.style === 'dotted') {
      const x1 = leftMode ? fromEl.offsetLeft : fromEl.offsetLeft + fromEl.offsetWidth;
      const y1 = fromEl.offsetTop + Math.min(72, fromEl.offsetHeight / 2);
      const x2 = leftMode ? toEl.offsetLeft + toEl.offsetWidth : toEl.offsetLeft;
      const y2 = toEl.offsetTop + Math.min(72, toEl.offsetHeight / 2);
      paths += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#1f2937" stroke-width="2" stroke-dasharray="6,5" marker-start="url(#arrow-hollow)" marker-end="url(#arrow-solid)" />`;
    } else if (edge.style === 'relation') {
      let x1 = fromEl.offsetLeft + fromEl.offsetWidth / 2;
      let y1 = fromEl.offsetTop + fromEl.offsetHeight / 2;
      let useVerse = false;
      if (Number.isInteger(edge.verseIndex)) {
        const verseEl = fromEl.querySelector(`.lyric-line[data-verse="${edge.verseIndex}"]`);
        if (verseEl) {
          // Medir el verso en pantalla y convertirlo a coordenadas del canvas.
          // Así la conexión nace exactamente desde el verso incluso con zoom/pan.
          const verseRect = verseEl.getBoundingClientRect();
          const worldRect = canvasWorld.getBoundingClientRect();
          const scale = state.scale || 1;
          if (verseRect.width > 0) {
            x1 = ((leftMode ? verseRect.left : verseRect.right) - worldRect.left) / scale;
            y1 = (verseRect.top + verseRect.height / 2 - worldRect.top) / scale;
            useVerse = true;
          }
        }
      }
      let x2 = leftMode ? toEl.offsetLeft + toEl.offsetWidth : toEl.offsetLeft;
      let y2 = toEl.offsetTop + Math.min(30, toEl.offsetHeight / 2);
      if (!useVerse) {
        const c1 = { x: fromEl.offsetLeft + fromEl.offsetWidth / 2, y: fromEl.offsetTop + fromEl.offsetHeight / 2 };
        const c2 = { x: toEl.offsetLeft + toEl.offsetWidth / 2, y: toEl.offsetTop + toEl.offsetHeight / 2 };
        const p1 = clipToBox(fromEl, c2.x, c2.y), p2 = clipToBox(toEl, c1.x, c1.y);
        x1 = p1.x; y1 = p1.y; x2 = p2.x; y2 = p2.y;
      }
      paths += `<line class="connection-relation" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" marker-start="url(#arrow-hollow)" marker-end="url(#arrow-solid)" />`;
    } else {
      const x1 = fromEl.offsetLeft + fromEl.offsetWidth / 2;
      const y1 = fromEl.offsetTop + fromEl.offsetHeight;
      const x2 = toEl.offsetLeft + toEl.offsetWidth / 2;
      const y2 = toEl.offsetTop;
      paths += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#1f2937" stroke-width="2" marker-start="url(#arrow-hollow)" marker-end="url(#arrow-solid)" />`;
    }
  });

  if (state.pendingRelationFrom && state.relationStartPoint && state.relationPointer) {
    paths += `<line class="connection-relation relation-preview" x1="${state.relationStartPoint.x}" y1="${state.relationStartPoint.y}" x2="${state.relationPointer.x}" y2="${state.relationPointer.y}" marker-start="url(#arrow-hollow)" marker-end="url(#arrow-solid)" />`;
  }
  connectionsLayer.innerHTML = defs + paths;
}

function toggleCollapseNode(nodeId) {
  const node = state.nodes.find(n => n.id === nodeId);
  if (!node) return;
  node.collapsed = !node.collapsed;
  renderAll();
}

// ---- Ordenar todos los nodos
// Cada nodo se mide con su tamaño real. Los nodos "hijos" verticales van debajo; los laterales
// (fragmentos, explicaciones, contexto) se reparten a izquierda y derecha equilibrando alturas;
// los árboles se empaquetan en filas para aprovechar el ancho de la pantalla.
function layoutAllNodes() {
  const V = 56, H = 70, SIDE = 90, TREE = 110, X0 = 90, Y0 = 70;
  const byId = new Map(state.nodes.map(n => [n.id, n]));
  const floating = n => n.type === 'note' || n.type === 'relation' || n.free;
  const treeNodes = state.nodes.filter(n => !floating(n));
  const treeIds = new Set(treeNodes.map(n => n.id));
  const size = n => { const el = document.getElementById(n.id); return { w: el ? el.offsetWidth : 440, h: el ? el.offsetHeight : 200 }; };
  const kidsBelow = new Map(), kidsSide = new Map();
  treeNodes.forEach(n => {
    if (!n.parentId || n.parentId === n.id || !treeIds.has(n.parentId)) return;
    const e = state.edges.find(ed => ed.from === n.parentId && ed.to === n.id);
    const side = !!e && (e.style === 'dotted' || e.style === 'relation');
    const map = side ? kidsSide : kidsBelow;
    if (!map.has(n.parentId)) map.set(n.parentId, []);
    map.get(n.parentId).push({ n, order: side && Number.isInteger(e.verseIndex) ? e.verseIndex : 1e6 });
  });
  kidsSide.forEach(arr => arr.sort((a, b) => a.order - b.order));

  const seen = new Set();
  function measure(n) {
    seen.add(n.id);
    const { w: ow, h: oh } = size(n);
    const bm = (kidsBelow.get(n.id) || []).map(k => k.n).filter(k => !seen.has(k.id)).map(measure);
    const sm = (kidsSide.get(n.id) || []).map(k => k.n).filter(k => !seen.has(k.id)).map(measure);
    // Reparto equilibrado: cada lateral va a la columna (izquierda o derecha) que lleva menos altura.
    const R = [], L = [];
    let hR = 0, hL = 0;
    sm.forEach(m => { if (hR <= hL) { R.push(m); hR += m.h + V; } else { L.push(m); hL += m.h + V; } });
    const colHR = Math.max(0, hR - V), colHL = Math.max(0, hL - V);
    const wR = R.reduce((t, m) => Math.max(t, m.w), 0), wL = L.reduce((t, m) => Math.max(t, m.w), 0);
    const rowW = bm.reduce((t, m) => t + m.w, 0) + Math.max(0, bm.length - 1) * H;
    const rowH = bm.reduce((t, m) => Math.max(t, m.h), 0);
    const mainW = Math.max(ow, rowW);
    const mainH = oh + (bm.length ? V + rowH : 0);
    const leftSpace = L.length ? wL + SIDE : 0, rightSpace = R.length ? SIDE + wR : 0;
    return { n, ow, oh, bm, R, L, wL, rowW, mainW, leftSpace, w: leftSpace + mainW + rightSpace, h: Math.max(mainH, colHR, colHL) };
  }
  function place(m, left, top) {
    const mainLeft = left + m.leftSpace;
    m.n.x = Math.round(mainLeft + (m.mainW - m.ow) / 2);
    m.n.y = Math.round(top);
    let cx = mainLeft + (m.mainW - m.rowW) / 2;
    const cy = top + m.oh + V;
    m.bm.forEach(k => { place(k, cx, cy); cx += k.w + H; });
    let ry = top;
    m.R.forEach(k => { place(k, mainLeft + m.mainW + SIDE, ry); ry += k.h + V; });
    let ly = top;
    m.L.forEach(k => { place(k, left + m.wL - k.w, ly); ly += k.h + V; });
  }

  const roots = treeNodes.filter(n => !n.parentId || !treeIds.has(n.parentId))
    .sort((a, b) => (Number.isInteger(a.treeIndex) ? a.treeIndex : 1e6) - (Number.isInteger(b.treeIndex) ? b.treeIndex : 1e6));
  const ms = [];
  roots.forEach(r => { if (!seen.has(r.id)) ms.push(measure(r)); });

  // Empaquetado por filas: el ancho de fila se elige según el área total y la proporción de la pantalla.
  const vr = canvasViewport.getBoundingClientRect();
  const aspect = Math.max(1, (vr.width - 490) / Math.max(300, vr.height - 250));
  const area = ms.reduce((t, m) => t + (m.w + TREE) * (m.h + TREE), 0);
  const widest = ms.reduce((t, m) => Math.max(t, m.w), 0);
  const rowLimit = Math.max(widest, Math.sqrt(area * aspect));
  let x = X0, y = Y0, rowH = 0, maxBottom = Y0 - 100, maxRight = X0;
  ms.forEach(m => {
    if (x > X0 && x + m.w > X0 + rowLimit) { x = X0; y += rowH + TREE; rowH = 0; }
    place(m, x, y);
    maxBottom = Math.max(maxBottom, y + m.h);
    maxRight = Math.max(maxRight, x + m.w);
    rowH = Math.max(rowH, m.h);
    x += m.w + TREE;
  });

  // Notas y nodos libres: en filas debajo de todo
  let nx = X0, ny = maxBottom + 100, nrow = 0;
  const limit = Math.max(maxRight, X0 + Math.min(rowLimit, 900));
  state.nodes.filter(n => floating(n) && n.type !== 'relation').forEach(n => {
    const { w, h } = size(n);
    if (nx > X0 && nx + w > limit) { nx = X0; ny += nrow + 40; nrow = 0; }
    n.x = nx; n.y = ny; nx += w + 40; nrow = Math.max(nrow, h);
  });
  // Relaciones: a medio camino entre los dos nodos que unen
  state.nodes.filter(n => n.type === 'relation').forEach(r => {
    const ends = state.edges.filter(e => e.from === r.id || e.to === r.id)
      .map(e => byId.get(e.from === r.id ? e.to : e.from)).filter(Boolean);
    if (ends.length < 2) return;
    const c = ends.slice(0, 2).map(o => { const sz = size(o); return { x: o.x + sz.w / 2, y: o.y + sz.h / 2 }; });
    const rs = size(r);
    r.x = Math.round((c[0].x + c[1].x) / 2 - rs.w / 2);
    r.y = Math.round((c[0].y + c[1].y) / 2 - rs.h / 2);
  });

  state.nodes.forEach(n => {
    n.manualPosition = true;
    const el = document.getElementById(n.id);
    if (el) { el.style.left = n.x + 'px'; el.style.top = n.y + 'px'; }
  });
}

// Escala con la que todo el contenido cabe en la zona visible (sin cambiar la vista)
function computeFitScale() {
  const vr = canvasViewport.getBoundingClientRect();
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  state.nodes.forEach(n => {
    const el = document.getElementById(n.id);
    x0 = Math.min(x0, n.x); y0 = Math.min(y0, n.y);
    x1 = Math.max(x1, n.x + (el ? el.offsetWidth : 300)); y1 = Math.max(y1, n.y + (el ? el.offsetHeight : 200));
  });
  if (x0 > x1) return null;
  const wide = vr.width > 900;
  const pad = { l: wide ? 450 : 24, r: 40, t: 90, b: wide ? 160 : 90 };
  const availW = Math.max(200, vr.width - pad.l - pad.r), availH = Math.max(200, vr.height - pad.t - pad.b);
  return { fit: Math.min(availW / (x1 - x0), availH / (y1 - y0)), x0, y0, w: x1 - x0, h: y1 - y0, pad, availW, availH };
}
function applyFitView(f, scale) {
  state.scale = scale;
  state.panX = f.pad.l + (f.availW - f.w * scale) / 2 - f.x0 * scale;
  state.panY = f.pad.t + (f.availH - f.h * scale) / 2 - f.y0 * scale;
  applyTransform(true);
}

function arrangeNodes() {
  if (!state.nodes.length) { showToast('No hay nodos que ordenar'); return; }
  if (state.tool) setTool(state.tool);
  hideBoardMenu(); hideSelPop();
  pushHistory();
  canvasWorld.classList.add('arranging');
  // El tamaño de los nodos depende del nivel de zoom: se busca el mayor nivel en el que todo cabe,
  // y se ordena midiendo los nodos con ese mismo nivel (así no quedan huecos ni solapes).
  const LEVELS = [{ ub: 1, lb: 0.8 }, { ub: 0.79, lb: 0.6 }, { ub: 0.59, lb: 0.42 }, { ub: 0.41, lb: 0.34 }, { ub: 0.33, lb: 0.25 }];
  for (let i = 0; i < LEVELS.length; i++) {
    const L = LEVELS[i];
    state.scale = L.ub; applyTransform(false);
    layoutAllNodes();
    const f = computeFitScale();
    if (!f) break;
    // Se tolera pasarse hasta un 10 % del margen para no saltar a un nivel de zoom mucho más pobre.
    if (f.fit >= L.lb * 0.9 || i === LEVELS.length - 1) { applyFitView(f, Math.max(i === LEVELS.length - 1 ? 0.25 : L.lb, Math.min(L.ub, f.fit))); break; }
  }
  const t0 = performance.now();
  (function loop() {
    renderConnections(); renderMinimap();
    if (performance.now() - t0 < 700) requestAnimationFrame(loop);
    else canvasWorld.classList.remove('arranging');
  })();
  showToast('Nodos ordenados · Deshacer los devuelve a su sitio');
}


