/* ==========================================================================
   5. ZOOM SEMÁNTICO, PANEO Y MINIMAPA RADAR
   ========================================================================== */
function applyTransform(recalculateTree = false) {
  canvasWorld.style.transform = `translate(${state.panX}px, ${state.panY}px) scale(${state.scale})`;

  const pct = Math.round(state.scale * 100);
  document.getElementById('zoomLabel').textContent = pct + '%';

  const prevClass = canvasWorld.className;
  canvasWorld.classList.remove('zoom-high', 'zoom-mid', 'zoom-low', 'zoom-far', 'zoom-farther');
  const modeText = document.getElementById('zoomModeText');
  const panHint = document.getElementById('panHint');

  if (pct >= 80) {
    canvasWorld.classList.add('zoom-high');
    modeText.textContent = `Vista detallada (${pct}%)`;
    panHint.classList.remove('visible');
  } else if (pct >= 60) {
    canvasWorld.classList.add('zoom-mid');
    modeText.textContent = `Vista resumida (${pct}%)`;
    panHint.classList.remove('visible');
  } else if (pct >= 42) {
    canvasWorld.classList.add('zoom-low');
    modeText.textContent = `Vista de títulos (${pct}%)`;
    panHint.classList.add('visible');
  } else if (pct >= 34) {
    canvasWorld.classList.add('zoom-far');
    modeText.textContent = `Vista de nodos (${pct}%)`;
    panHint.classList.add('visible');
  } else {
    canvasWorld.classList.add('zoom-farther');
    modeText.textContent = `Vista panorámica (${pct}%)`;
    panHint.classList.add('visible');
  }

  // Si cambió la densidad visual del zoom, recalcular alturas de nodos y flechas
  if (recalculateTree && prevClass !== canvasWorld.className && state.nodes.length > 0) {
    requestAnimationFrame(() => {
      reflowLayout();
      renderConnections();
      renderMinimap();
    });
  } else {
    renderMinimap();
  }
}

function setZoom(newScale) {
  state.scale = Math.min(1.5, Math.max(0.25, newScale));
  applyTransform(true);
}

function focusCameraOn(worldX, worldY) {
  state.panX = Math.max(-5000, Math.min(200, -worldX * state.scale + 160));
  state.panY = Math.max(-5000, Math.min(140, -worldY * state.scale + 95));
  applyTransform(false);
}

function renderMinimap() {
  const miniNodes = document.getElementById('minimapNodes');
  const miniRect = document.getElementById('minimapRect');
  const mapW = 196;
  const mapH = 108;
  const worldW = 3200;
  const worldH = 1800;
  const ratioX = mapW / worldW;
  const ratioY = mapH / worldH;

  miniNodes.innerHTML = state.nodes.map(n => {
    const el = document.getElementById(n.id);
    const w = (el ? el.offsetWidth : 440) * ratioX;
    const h = (el ? el.offsetHeight : 120) * ratioY;
    const left = Math.max(0, n.x * ratioX);
    const top = Math.max(0, n.y * ratioY);
    const bg = n.id === state.selectedNodeId ? '#1d4ed8' : '#374151';
    return `<div style="position:absolute; left:${left}px; top:${top}px; width:${Math.max(8, w)}px; height:${Math.max(5, h)}px; background:${bg}; border-radius:2px;"></div>`;
  }).join('');

  const viewW = (window.innerWidth / state.scale) * ratioX;
  const viewH = (window.innerHeight / state.scale) * ratioY;
  const viewX = (-state.panX / state.scale) * ratioX;
  const viewY = (-state.panY / state.scale) * ratioY;

  miniRect.style.width = Math.min(mapW, Math.max(20, viewW)) + 'px';
  miniRect.style.height = Math.min(mapH, Math.max(16, viewH)) + 'px';
  miniRect.style.left = Math.max(0, Math.min(mapW - 20, viewX)) + 'px';
  miniRect.style.top = Math.max(0, Math.min(mapH - 16, viewY)) + 'px';
}

