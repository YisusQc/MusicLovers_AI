/* Integración de tarea 2 con el lienzo existente.
 * Cargar después de tools.js, canvasLayout.js, nodeBuilders.js y discovery.js,
 * antes de main.js. Las funciones de tarea 1 siguen siendo la ruta por defecto.
 */
(function integrateDiscovery() {
  'use strict';
  const isDiscoveryNode = node => String(node.subtype || '').startsWith('discovery_');

  QUERY_SUGGESTIONS.unshift({
    label: 'Descubrir canciones similares',
    query: 'Quiero descubrir canciones similares a Numb de Linkin Park'
  });
  SONG_FOLLOWUP_SUGGESTIONS.unshift('Descubrir canciones similares');

  const originalBuildResponse = buildResponseNodeHTML;
  buildResponseNodeHTML = function (node) {
    return isDiscoveryNode(node) ? Discovery.html(node) : originalBuildResponse(node);
  };

  const originalHandleQuery = handleUserQuery;
  handleUserQuery = function (rawQuery, forcedParentId = null) {
    const query = rawQuery.trim();
    if (query && Discovery.isQuery(query)) {
      document.getElementById('bottomDock').style.display = 'none';
      document.getElementById('minimapPanel').style.display = 'flex';
      return Discovery.fromQuery(query, forcedParentId);
    }
    const parent=state.nodes.find(n=>n.id===forcedParentId);
    // A lyric/listening request connected to a discovery or general text node
    // opens the shared player rather than an unrelated artist history.
    if(parent && (isDiscoveryNode(parent)||parent.selectionKind==='text') &&
      /^(?:quiero\s+)?(?:ver|leer|mostrar|escuchar|reproducir)\s+(?:la\s+)?(?:letra|canci[oó]n|esta canci[oó]n)|^(?:la\s+)?letra\s+(?:de esta canci[oó]n|de la canci[oó]n)/i.test(query)){
      const track=Discovery.trackFor(parent);
      if(track)return Discovery.listen(parent,track,/escuchar|reproducir/i.test(query));
    }
    return originalHandleQuery(rawQuery, forcedParentId);
  };

  const originalSubmit = submitNodeQuery;
  submitNodeQuery = function (composerId, rawQuery) {
    const query = rawQuery.trim();
    if (!query || !Discovery.isQuery(query)) return originalSubmit(composerId, rawQuery);
    const composer = state.nodes.find(n => n.id === composerId && n.type === 'composer');
    if (!composer) return;
    const parentId = composer.parentId || null;
    pushHistory();
    state.nodes = state.nodes.filter(n => n.id !== composerId);
    state.edges = state.edges.filter(e => e.from !== composerId && e.to !== composerId);
    state.selectedNodeId = parentId;
    return Discovery.fromQuery(query, parentId, false);
  };

  const originalRender = renderAll;
  renderAll = function (onComplete = null) {
    // El render original reconstruye los nodos de forma síncrona y mide
    // posiciones en requestAnimationFrame. Agregar estilos y eventos antes de medir.
    originalRender(onComplete);
    for (const node of state.nodes) {
      const el = document.getElementById(node.id);
      if (!el) continue;
      if (isDiscoveryNode(node)) {
        el.classList.add('discovery-node', node.subtype.replace('_', '-'));
        if (el.querySelector('.d-body')) Discovery.bind(el, node);
      }
      if (node.subtype === 'song_lyrics' && !node.queryFlipped) {
        const body = el.querySelector('.node-body');
        if (!body) continue;
        const explore = document.createElement('button');
        explore.type = 'button';
        explore.className = 'd-btn d-launch';
        explore.textContent = 'Descubrir canciones similares';
        explore.addEventListener('click', event => {
          event.stopPropagation();
          if (!state.tool) Discovery.start(node.id);
        });
        body.append(explore);
      }
    }
  };
})();

