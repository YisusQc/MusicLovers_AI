/* ==========================================================================
   3. CREACIÓN DE NODOS CON JERARQUÍA EXPLÍCITA (parentId, treeIndex)
   ========================================================================== */
const QUERY_SUGGESTIONS = [
  { label: 'Significado de Amazing Grace', query: 'Quiero comprender el significado de Amazing Grace' },
  { label: 'Love Shot — EXO', query: 'Quiero comprender el significado de Love Shot de EXO' },
  { label: 'Numb — Linkin Park', query: 'Quiero comprender el significado de Numb de Linkin Park' },
  { label: 'Historia de Linkin Park', query: 'Quiero saber la historia de Linkin Park' },
  { label: 'Historia de Evanescence', query: 'Quiero saber la historia de Evanescence' },
  { label: 'Historia de Paramore', query: 'Quiero saber la historia de Paramore' }
];
const SONG_FOLLOWUP_SUGGESTIONS = [
  '¿Qué significa el estribillo?',
  'Buscar el contexto de la canción',
  'Analizar sus metáforas',
  'Comparar interpretaciones'
];

// Devuelve siempre datos válidos para un tema (evita errores que vaciaban el lienzo).
function getTopic(key) {
  if (ARTIST_DB[key]) return ARTIST_DB[key];
  if (key === SONG_TOPIC_KEY) {
    ARTIST_DB[key] = {
      topic: 'Love Shot — EXO', title: 'Exploración del significado de Love Shot',
      timeline: [{ era: 'Consulta', heading: 'Exploración de la canción', text: 'Organiza la investigación de la letra, el contexto de lanzamiento y las interpretaciones de sus fragmentos.', thumb: svgThumb('#405f72', 'Love Shot', 'EXO') }],
      followups: ['Investigar el significado de la letra', 'Buscar el contexto de la canción', 'Analizar sus metáforas'],
      topSongs: [], members: []
    };
    return ARTIST_DB[key];
  }
  return ARTIST_DB[buildCustomArtistEntry(String(key || 'Consulta musical'))];
}

function isSongNode(n) {
  return !!n && (n.topicKey === SONG_TOPIC_KEY || String(n.subtype || '').startsWith('song_'));
}

function suggestionsFor(composer) {
  if (!composer.parentId) return QUERY_SUGGESTIONS;
  const parent = state.nodes.find(n => n.id === composer.parentId);
  if (!parent) return QUERY_SUGGESTIONS;
  if (isSongNode(parent)) return SONG_FOLLOWUP_SUGGESTIONS.map(q => ({ label: q, query: q }));
  const key = parent.topicKey || state.activeTopicKey;
  if (!key) return QUERY_SUGGESTIONS;
  return getTopic(key).followups.map(q => ({ label: q, query: q }));
}

function buildSongQueryGuide(q) {
  return `Guía demostrativa para investigar «${q}»: localiza el fragmento o el dato exacto en la letra, consulta al menos dos fuentes (entrevistas, wikis, artículos) y anota qué interpretación respalda cada una.`;
}

function openQueryComposer(parentId = null) {
  document.getElementById('bottomDock').style.display = 'none';
  document.getElementById('minimapPanel').style.display = 'flex';
  const parent = parentId ? state.nodes.find(n => n.id === parentId) : null;
  if (parent) state.detachedNextQuery = false;
  const composer = createNode({
    type: 'composer', title: '', draft: '', parentId: parent ? parent.id : null,
    topicKey: parent?.topicKey || state.activeTopicKey,
    treeIndex: parent ? parent.treeIndex : state.treeCount,
    isLateral: false, branchOffsetIndex: 0
  });
  // El nodo de consulta nace conectado al nodo desde el que se pulsó "+".
  if (parent) state.edges.push({ from: parent.id, to: composer.id, style: 'vertical' });
  state.selectedNodeId = composer.id;
  renderAll(() => {
    focusCameraOn(composer.x - 60, composer.y - 80);
    const input = document.querySelector(`#${composer.id} .composer-input`);
    if (input) input.focus();
  });
  return composer;
}

function submitNodeQuery(composerId, rawQuery) {
  const query = rawQuery.trim();
  if (!query) { showToast('Escribe una consulta antes de continuar'); return; }
  const composer = state.nodes.find(n => n.id === composerId && n.type === 'composer');
  if (!composer) return;
  const parentId = composer.parentId || null;
  pushHistory();
  state.nodes = state.nodes.filter(n => n.id !== composerId);
  state.edges = state.edges.filter(e => e.from !== composerId && e.to !== composerId);
  state.selectedNodeId = parentId;
  handleUserQuery(query, parentId);
}

function handleUserQuery(rawQuery, forcedParentId = null) {
  const query = rawQuery.trim();
  if (!query) return;
  document.getElementById('bottomDock').style.display = 'none';
  document.getElementById('minimapPanel').style.display = 'flex';

  const songInfo = parseSongQuery(query);
  const detectedKey = songInfo ? null : detectArtist(query);
  const forcedParent = forcedParentId ? state.nodes.find(n => n.id === forcedParentId) : null;
  const isNewTopic = !forcedParent && (songInfo || (detectedKey && detectedKey !== state.activeTopicKey));
  const selectedIsFree = !forcedParent && !!(state.nodes.find(n => n.id === state.selectedNodeId) || {}).free;
  // Con un padre explícito (botón "+" o sugerencias) la consulta siempre se conecta a él.
  const createIndependentTree = !forcedParent && (state.nodes.length === 0 || isNewTopic || state.detachedNextQuery || selectedIsFree || !state.selectedNodeId);

  pushHistory();

  if (createIndependentTree) {
    state.detachedNextQuery = false;
    const topicKey = songInfo ? SONG_TOPIC_KEY : (detectedKey || buildCustomArtistEntry(query));
    state.activeTopicKey = topicKey;
    const treeIndex = state.treeCount;
    state.treeCount += 1;
    const rootProps = songInfo
      ? { subtype: 'song_lyrics', songId: songInfo.key, selectedVerse: -1, title: songInfo.title + (songInfo.artist ? ' — ' + songInfo.artist : '') }
      : { subtype: 'history', title: getTopic(topicKey).title };

    const responseNode = createNode({
      type: 'response',
      topicKey,
      treeIndex,
      parentId: null,
      isLateral: false,
      branchOffsetIndex: 0,
      queryTitle: query,
      ...rootProps
    });
    selectNode(responseNode.id, topicKey);
    renderAll(() => focusCameraOn(responseNode.x - 40, 0));

    if (state.treeCount > 1) {
      showToast(`Nuevo tema detectado: árbol creado para ${songInfo ? songInfo.title : getTopic(topicKey).topic}`);
    }
  } else {
    // RAMIFICAR DENTRO DEL ÁRBOL ACTIVO
    const parentNode = forcedParent || state.nodes.find(n => n.id === state.selectedNodeId);
    if (!parentNode) { state.detachedNextQuery = true; handleUserQuery(query); return; }
    const parentIsSong = isSongNode(parentNode);
    const topicKey = parentNode.topicKey || state.activeTopicKey || 'linkin park';
    const treeIndex = parentNode.treeIndex;
    state.activeTopicKey = topicKey;

    // Minimizar el nodo padre para enfocar la lectura (salvo canciones: sus versos deben seguir visibles)
    if (parentNode.type === 'response' && !parentIsSong) {
      parentNode.collapsed = true;
    }

    const qLower = query.toLowerCase();
    let targetFocusNode;
    if (parentIsSong) {
      targetFocusNode = createNode({ type: 'response', subtype: 'song_detail', topicKey: SONG_TOPIC_KEY, treeIndex,
        parentId: parentNode.id, isLateral: false, branchOffsetIndex: 0,
        queryTitle: query, title: 'Exploración de la consulta', detailText: buildSongQueryGuide(query) });
      state.edges.push({ from: parentNode.id, to: targetFocusNode.id, style: 'vertical' });
    } else if (qLower.includes('integrante') || qLower.includes('miembro')) {
      // Para resultados múltiples se conserva una tarjeta de consulta-resumen.
      const promptNode = createNode({ type: 'response', topicKey, subtype: 'history', treeIndex,
        parentId: parentNode.id, queryTitle: query, title: 'Integrantes', isLateral: false, branchOffsetIndex: 0 });
      state.edges.push({ from: parentNode.id, to: promptNode.id, style: 'vertical' });
      const members = getTopic(topicKey).members || [];
      members.forEach((m, idx) => {
        const mNode = createNode({ type: 'member', topicKey, memberData: m, treeIndex,
          parentId: promptNode.id, isLateral: false, branchOffsetIndex: idx - 1, title: m.name });
        state.edges.push({ from: promptNode.id, to: mNode.id, style: 'vertical' });
        if (idx === 1) targetFocusNode = mNode;
      });
      targetFocusNode = targetFocusNode || promptNode;
    } else {
      const subtype = qLower.includes('álbum') || qLower.includes('disco') ? 'albums'
        : qLower.includes('actual') ? 'current' : 'top';
      targetFocusNode = createNode({ type: 'response', topicKey, subtype, treeIndex,
        parentId: parentNode.id, isLateral: false, branchOffsetIndex: 0,
        queryTitle: query, title: query });
      state.edges.push({ from: parentNode.id, to: targetFocusNode.id, style: 'vertical' });
    }
    state.selectedNodeId = parentNode.id;
    state.detachedNextQuery = false;
    renderAll(() => focusCameraOn(targetFocusNode.x - 80, targetFocusNode.y - 70));
  }
}

function buildCustomArtistEntry(query) {
  const cleanName = query
    .replace(/quiero comprender el significado de|quiero saber el significado de|quiero saber la historia de|investigar el significado de|historia de|quienes son|qué es|que es|cuando se creo|cuándo se creó/gi, '')
    .trim() || 'Consulta musical';
  const capitalized = cleanName.charAt(0).toUpperCase() + cleanName.slice(1);
  const key = capitalized.toLowerCase();

  ARTIST_DB[key] = {
    topic: capitalized,
    title: `Exploración: ${capitalized}`,
    timeline: [
      {
        era: 'Etapa 1',
        heading: `Origen e identidad sonora de ${capitalized}`,
        text: `${capitalized} destaca por una propuesta musical distintiva que fusiona arreglos instrumentales característicos y letras de fuerte conexión con su audiencia.`,
        thumb: svgThumb('#1d4ed8', capitalized.slice(0, 12), 'Inicios')
      },
      {
        era: 'Etapa 2',
        heading: 'Impacto y reconocimiento',
        text: `A través de sus lanzamientos principales y presentaciones en vivo, ${capitalized} consolidó un catálogo de referencia dentro de su escena musical.`,
        thumb: svgThumb('#15803d', 'Esenciales', 'Catálogo')
      }
    ],
    followups: [
      'Quiero sus top canciones',
      'Quienes son sus integrantes',
      'Álbumes más exitosos',
      'Su época actual'
    ],
    topSongs: [
      { rank: '🥇 1', song: `Tema principal de ${capitalized}`, album: 'Álbum Debut', streams: '+450 millones' },
      { rank: '🥈 2', song: 'Sencillo emblemático II', album: 'Edición Especial', streams: '+310 millones' },
      { rank: '🥉 3', song: 'Clásico en vivo', album: 'Sesiones', streams: '+190 millones' }
    ],
    members: [
      { name: `Voz principal (${capitalized})`, role: 'Interpretación vocal y composición lírica.', color: '#1d4ed8' },
      { name: 'Guitarras y arreglos', role: 'Estructura armónica y sonido base.', color: '#374151' },
      { name: 'Sección rítmica', role: 'Bajo, percusión y dinámica en directo.', color: '#15803d' }
    ]
  };
  return key;
}

function spawnContextNode(sourceNodeId, keyword) {
  const existing = state.nodes.find(n => n.type === 'context' && n.parentId === sourceNodeId);
  if (existing) {
    existing.collapsed = false;
    selectNode(existing.id, existing.topicKey);
    renderAll(() => focusCameraOn(existing.x - 160, existing.y - 120));
    return;
  }

  const sourceNode = state.nodes.find(n => n.id === sourceNodeId);
  if (!sourceNode) return;
  pushHistory();

  const ctxNode = createNode({
    type: 'context',
    topicKey: sourceNode.topicKey,
    treeIndex: sourceNode.treeIndex,
    parentId: sourceNodeId,
    isLateral: true,
    branchOffsetIndex: 0,
    title: keyword
  });

  const srcEl = document.getElementById(sourceNode.id);
  ctxNode.x = sourceNode.x + (srcEl ? srcEl.offsetWidth : 560) + 90;
  ctxNode.y = sourceNode.y + 40;
  state.edges.push({ from: sourceNode.id, to: ctxNode.id, style: 'dotted' });
  selectNode(ctxNode.id, sourceNode.topicKey);
  renderAll(() => {
    focusCameraOn(sourceNode.x + 160, sourceNode.y - 90);
    showToast('Nodo de contexto abierto a la derecha');
  });
}

function beginNodeRelation(nodeId, direction) {
  state.pendingRelationFrom = nodeId;
  state.pendingRelationDirection = direction;
  const source = state.nodes.find(n => n.id === nodeId);
  const el = document.getElementById(nodeId);
  if (source && el) {
    const anchors = {
      top: { x: source.x + el.offsetWidth / 2, y: source.y },
      right: { x: source.x + el.offsetWidth, y: source.y + el.offsetHeight / 2 },
      bottom: { x: source.x + el.offsetWidth / 2, y: source.y + el.offsetHeight },
      left: { x: source.x, y: source.y + el.offsetHeight / 2 }
    };
    state.relationStartPoint = anchors[direction] || anchors.right;
  }
  showToast('Flecha activa: selecciona el nodo con el que deseas relacionarlo');
  renderConnections();
}

function nodeLabel(n) {
  const raw = n.type === 'note' ? ((n.title || '').trim() || 'Nota sin texto') : (n.title || n.type);
  const clean = String(raw).replace(/\s+/g, ' ');
  return clean.length > 38 ? clean.slice(0, 37) + '…' : clean;
}

function buildRelationText(a, b) {
  const A = `«${nodeLabel(a)}»`, B = `«${nodeLabel(b)}»`;
  if (a.type === 'note' && b.type === 'note') return `Tus notas ${A} y ${B} parecen tratar ideas conectadas. Revisa si una completa, matiza o contradice a la otra.`;
  if (a.type === 'note' || b.type === 'note') {
    const [n, o] = a.type === 'note' ? [A, B] : [B, A];
    return `Tu nota ${n} puede servir como evidencia o como pregunta abierta para ${o}. Anota qué parte del nodo la respalda.`;
  }
  return `${A} y ${B} se relacionan: compara qué aporta cada uno, en qué coinciden y qué tensión o refuerzo aparece entre ambos.`;
}

function createRelationBetween(nodeA, nodeB) {
  if (!nodeA || !nodeB || nodeA.id === nodeB.id) return;
  pushHistory();
  const ti = Number.isInteger(nodeA.treeIndex) ? nodeA.treeIndex : (Number.isInteger(nodeB.treeIndex) ? nodeB.treeIndex : null);
  const ea = document.getElementById(nodeA.id), eb = document.getElementById(nodeB.id);
  const cx = ((nodeA.x + (ea ? ea.offsetWidth : 0) / 2) + (nodeB.x + (eb ? eb.offsetWidth : 0) / 2)) / 2;
  const cy = ((nodeA.y + (ea ? ea.offsetHeight : 0) / 2) + (nodeB.y + (eb ? eb.offsetHeight : 0) / 2)) / 2;
  const relation = createNode({
    type: 'relation',
    title: `Relación entre «${nodeLabel(nodeA)}» y «${nodeLabel(nodeB)}»`,
    relationText: buildRelationText(nodeA, nodeB),
    topicKey: nodeA.topicKey || nodeB.topicKey,
    treeIndex: ti,
    free: ti === null,
    parentId: null,
    isLateral: false,
    manualPosition: true,
    x: cx - 145,
    y: cy - 45
  });
  state.edges.push({ from: nodeA.id, to: relation.id, style: 'relation' });
  state.edges.push({ from: relation.id, to: nodeB.id, style: 'relation' });
  cancelPendingRelation();
  state.tool = null;
  applyToolUI();
  selectNode(relation.id, relation.topicKey);
  renderAll(() => focusCameraOn(relation.x - 120, relation.y - 80));
  showToast('Nodo de relación creado');
}

function deleteNode(nodeId) {
  const root = state.nodes.find(n => n.id === nodeId);
  if (!root) return;
  pushHistory();
  const removeIds = new Set([nodeId]);
  // Eliminar también los descendientes para evitar ramas huérfanas.
  let changed = true;
  while (changed) {
    changed = false;
    state.nodes.forEach(n => {
      if (n.parentId && removeIds.has(n.parentId) && !removeIds.has(n.id)) {
        removeIds.add(n.id); changed = true;
      }
    });
  }
  // Las relaciones que tocan un nodo eliminado también dejan de ser válidas.
  let relationChanged = true;
  while (relationChanged) {
    relationChanged = false;
    state.edges.forEach(edge => {
      if (removeIds.has(edge.from) || removeIds.has(edge.to)) {
        const otherId = removeIds.has(edge.from) ? edge.to : edge.from;
        const other = state.nodes.find(n => n.id === otherId);
        if (other && other.type === 'relation' && !removeIds.has(otherId)) {
          removeIds.add(otherId); relationChanged = true;
        }
      }
    });
  }
  if (removeIds.has(songPlayer.nodeId)) stopSong();
  state.nodes = state.nodes.filter(n => !removeIds.has(n.id));
  state.nodes.forEach(n => { if (n.fragments) n.fragments = n.fragments.filter(f => !removeIds.has(f.nodeId)); });
  state.edges = state.edges.filter(e => !removeIds.has(e.from) && !removeIds.has(e.to));
  if (removeIds.has(state.selectedNodeId)) state.selectedNodeId = null;
  if (removeIds.has(state.pendingRelationFrom)) { state.pendingRelationFrom = null; state.relationStartPoint = null; state.relationPointer = null; }
  if (state.nodes.length === 0) {
    state.treeCount = 0; state.activeTopicKey = null;
    openQueryComposer(null);
    showToast('Lienzo vacío: escribe una nueva consulta');
    return;
  }
  renderAll();
  showToast('Nodo eliminado');
}

function createNode(props) {
  const node = {
    id: 'node_' + Math.random().toString(36).slice(2, 9),
    collapsed: false,
    x: 0,
    y: 0,
    ...props
  };
  state.nodes.push(node);
  return node;
}

function selectNode(nodeId, topicKey) {
  state.selectedNodeId = nodeId;
  state.detachedNextQuery = false;
  if (topicKey) state.activeTopicKey = topicKey;
  const artistName = ARTIST_DB[state.activeTopicKey]?.topic || 'Tema activo';
  document.getElementById('activeBranchName').textContent = artistName;
}

function createSongSubtask(parentId, question) {
  const parent = state.nodes.find(n => n.id === parentId);
  if (!parent) return;
  pushHistory();
  const details = {
    'Significado del fragmento': `Analiza el sentido literal y posible sentido figurado del verso seleccionado: «${getSongLines(parent)[parent.selectedVerse] || 'fragmento seleccionado'}». Esta es una guía de análisis demostrativa.`,
    'Contexto y origen del fragmento': parent.songId === 'amazing grace'
      ? 'Amazing Grace fue escrita por John Newton y publicada en 1779. Investiga el contexto histórico, religioso y biográfico de su creación, distinguiendo datos documentados de interpretaciones posteriores.'
      : 'Investiga cuándo y por qué se escribió este fragmento: entrevistas, créditos oficiales y declaraciones de sus autores. Distingue datos documentados de teorías de fans.',
    'Metáforas y expresiones del fragmento': parent.songId === 'amazing grace'
      ? 'Identifica imágenes como estar perdido, ser encontrado o estar ciego y analiza cómo pueden funcionar como metáforas de transformación y comprensión.'
      : 'Busca expresiones con posible sentido figurado en el verso seleccionado y anota qué significados sugiere cada una.',
    'Interpretaciones de otras personas': 'Compara interpretaciones históricas, religiosas y personales del verso. Registra quién propone cada lectura y qué evidencia aporta.',
    'Buscar letra original': 'Localiza una fuente fiable de la letra de Love Shot. Comprueba que el título y el artista indiquen EXO y evita copiar contenido de fuentes dudosas.',
    'Comprobar canción': 'Verifica título, artista, versión y correspondencia con la grabación que estás escuchando.',
    'Escuchar y leer': 'Reproduce la canción y sigue la letra. Identifica estrofas, versos y estribillo para ubicar los fragmentos.',
    'Seleccionar un verso': 'Elige un verso concreto, cópialo como referencia breve y explica qué aspecto te genera curiosidad.',
    'Detectar metáforas': 'Busca expresiones que puedan tener un sentido figurado y anota qué significados posibles sugieren.',
    'Anotar una duda': 'Formula una pregunta específica sobre el fragmento: qué significa, a quién se dirige o qué emoción comunica.',
    'Fecha y lanzamiento': 'Investiga la fecha de lanzamiento y distingue entre el lanzamiento del sencillo, el vídeo musical y el álbum.',
    'Álbum y autores': 'Identifica el álbum al que pertenece la canción y consulta créditos oficiales para compositores y productores.',
    'Contexto de creación': 'Busca entrevistas o declaraciones que expliquen las decisiones creativas y el contexto de la canción.',
    'Buscar interpretaciones': 'Busca el fragmento junto con “Love Shot” y “EXO”. Registra qué interpretación ofrece cada fuente y qué argumentos presenta.',
    'Revisar Reddit y blogs': 'Consulta discusiones de fans, blogs y comentarios. Distingue las teorías de fans de las declaraciones verificables.',
    'Contrastar fuentes': 'Busca una segunda fuente independiente y compara qué elementos coinciden y cuáles son interpretaciones particulares.',
    'Crear ficha del fragmento': 'Organiza el verso, la duda inicial, las interpretaciones encontradas y la conclusión provisional en una misma ficha.',
    'Guardar enlace': 'Registra el título de la página, autor o sitio, URL y fecha de consulta para poder volver a la fuente.',
    'Organizar notas': 'Agrupa las notas por fragmento y separa la letra original, las fuentes externas y tus propias observaciones.',
    'Comparar dos fuentes': 'Coloca las dos interpretaciones lado a lado. Identifica similitudes, diferencias y evidencias utilizadas.',
    'Relacionar con el contexto': 'Contrasta las interpretaciones con la información de lanzamiento, créditos y declaraciones sobre la creación.',
    'Evaluar argumentos': 'Valora qué interpretación está mejor respaldada por el texto y por fuentes confiables, sin asumir que existe una única lectura.',
    'Definir tema principal': 'Resume en una frase el tema central que identificas en la canción y señala qué fragmentos respaldan esa idea.',
    'Formular el mensaje': 'Explica qué mensaje consideras que transmite la canción y cómo se relacionan sus versos con ese mensaje.',
    'Redactar conclusión': 'Redacta una interpretación personal que distinga lo que dicen las fuentes de tu propia lectura y justifica tus conclusiones.'
  };
  const parentEl = document.getElementById(parent.id);
  const x = parent.x + (parentEl ? parentEl.offsetWidth : 650) + 100;
  let y = parent.y + 34;
  if (Number.isInteger(parent.selectedVerse) && parentEl) {
    const verseEl = parentEl.querySelector(`.lyric-line[data-verse="${parent.selectedVerse}"]`);
    if (verseEl) y = parent.y + Math.max(20, verseEl.offsetTop - 12);
  }
  // Apilar las subtareas en columna para que no se pisen entre sí
  state.nodes.filter(n => n.parentId === parent.id && n.type === 'prompt').forEach(sib => {
    const sEl = document.getElementById(sib.id);
    let bottom = sib.y + (sEl ? sEl.offsetHeight : 120);
    state.nodes.filter(c => c.parentId === sib.id).forEach(c => {
      const cEl = document.getElementById(c.id);
      bottom = Math.max(bottom, c.y + (cEl ? cEl.offsetHeight : 160));
    });
    y = Math.max(y, bottom + 50);
  });
  const prompt = createNode({ type: 'prompt', topicKey: SONG_TOPIC_KEY, treeIndex: parent.treeIndex, parentId: parent.id, manualPosition: true, x, y, title: question });
  const response = createNode({ type: 'response', subtype: 'song_detail', topicKey: SONG_TOPIC_KEY, treeIndex: parent.treeIndex, parentId: prompt.id, title: `Explorar: ${question}`, detailText: details[question] || 'Profundiza en esta subtarea, registra la fuente consultada y relaciona el hallazgo con la pregunta inicial.' });
  state.edges.push(
    { from: parent.id, to: prompt.id, style: 'relation', verseIndex: Number.isInteger(parent.selectedVerse) ? parent.selectedVerse : null },
    { from: prompt.id, to: response.id, style: 'vertical' }
  );
  state.selectedNodeId = response.id;
  state.activeTopicKey = SONG_TOPIC_KEY;
  renderAll(() => focusCameraOn(response.x - 100, response.y - 60));
  showToast('Nueva subtarea creada desde la etapa seleccionada');
}

/* =====================================================================
   V9: selección de letra -> nodo de fragmento · cambio de canción con barrido
   ===================================================================== */
function authorOf(song) { return (song && (song.author !== undefined ? song.author : song.artist)) || ''; }

function resolveSong(title, artist) {
  const t = title.trim().toLowerCase(), a = artist.trim().toLowerCase();
  if (t === 'amazing grace' && (!a || /newton|tradicional|traditional/.test(a))) return 'amazing grace';
  if (t === 'love shot' && a === 'exo') return 'love shot - exo';
  const key = `song:${t}|${a}`;
  if (!SONG_CATALOG[key]) SONG_CATALOG[key] = makeDemoSong(title.trim().charAt(0).toUpperCase() + title.trim().slice(1), artist.trim());
  return key;
}

function collectDescendants(rootId) {
  const ids = new Set([rootId]);
  let changed = true;
  while (changed) {
    changed = false;
    state.nodes.forEach(n => { if (n.parentId && ids.has(n.parentId) && !ids.has(n.id)) { ids.add(n.id); changed = true; } });
    state.edges.forEach(e => {
      if (ids.has(e.from) || ids.has(e.to)) {
        const oid = ids.has(e.from) ? e.to : e.from;
        const o = state.nodes.find(n => n.id === oid);
        if (o && o.type === 'relation' && !ids.has(oid)) { ids.add(oid); changed = true; }
      }
    });
  }
  ids.delete(rootId);
  return ids;
}

function changeSong(nodeId, rawTitle, rawArtist) {
  const node = state.nodes.find(n => n.id === nodeId);
  if (!node) return;
  const title = rawTitle.trim(), artist = rawArtist.trim();
  if (!title) { showToast('Escribe el título de la canción'); return; }
  const newKey = resolveSong(title, artist);
  if (newKey === node.songId) { node.songEditing = false; renderAll(); showToast('Es la misma canción que ya se muestra'); return; }
  const oldEl = document.getElementById(nodeId);
  const oldInner = oldEl ? oldEl.innerHTML : '';
  pushHistory();
  if (songPlayer.nodeId === nodeId) stopSong();
  const rm = collectDescendants(nodeId);
  if (rm.size) {
    state.nodes = state.nodes.filter(n => !rm.has(n.id));
    state.edges = state.edges.filter(e => !rm.has(e.from) && !rm.has(e.to));
  }
  const song = SONG_CATALOG[newKey];
  const label = song.title + (authorOf(song) ? ' — ' + authorOf(song) : '');
  node.songId = newKey; node.title = label;
  node.userLyrics = null; node.selectedVerse = -1; node.fragments = []; node.entityNodes = {}; node.pasteDraft = ''; node.songEditing = false;
  node.queryTitle = `Quiero comprender el significado de ${song.title}${authorOf(song) ? ' de ' + authorOf(song) : ''}`;
  node.queryFlipped = false;
  state.selectedNodeId = node.id;
  state.activeTopicKey = SONG_TOPIC_KEY;
  renderAll(() => playSweep(nodeId, oldInner));
  showToast(`Canción cambiada: ${label}` + (rm.size ? ` · se quitaron ${rm.size} nodo(s) de la anterior (Deshacer los recupera)` : ''));
}

// Barrido hacia abajo: la canción anterior se borra de arriba abajo y deja ver la nueva.
function playSweep(nodeId, oldInner) {
  const el = document.getElementById(nodeId);
  if (!el || !oldInner) return;
  const ov = document.createElement('div');
  ov.className = 'sweep-old';
  ov.setAttribute('aria-hidden', 'true');
  ov.innerHTML = oldInner;
  ov.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
  const bar = document.createElement('div');
  bar.className = 'sweep-bar';
  el.appendChild(ov); el.appendChild(bar);
  el.classList.add('song-changed');
  const done = () => { ov.remove(); bar.remove(); el.classList.remove('song-changed'); };
  ov.addEventListener('animationend', done, { once: true });
  setTimeout(done, 1600);
}

// ---- Selección de texto en la letra
function captureLyricSelection() {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
  const range = sel.getRangeAt(0);
  const elOf = n => (n.nodeType === 3 ? n.parentElement : n);
  const sEl = elOf(range.startContainer), eEl = elOf(range.endContainer);
  const container = (sEl && sEl.closest && sEl.closest('.lyric-lines')) || (eEl && eEl.closest && eEl.closest('.lyric-lines'));
  if (!container) return null;
  const nodeEl = container.closest('.node');
  const node = nodeEl && state.nodes.find(n => n.id === nodeEl.id);
  if (!node) return null;
  const segs = [];
  container.querySelectorAll('.lyric-line').forEach(lineEl => {
    const span = lineEl.querySelector('.lyric-text');
    if (!span || !range.intersectsNode(span)) return;
    const txt = span.textContent, len = txt.length;
    const off = (cont, o) => { const m = document.createRange(); m.selectNodeContents(span); m.setEnd(cont, o); return m.toString().length; };
    let s = span.contains(range.startContainer) ? off(range.startContainer, range.startOffset) : 0;
    let e = span.contains(range.endContainer) ? off(range.endContainer, range.endOffset) : len;
    while (s < e && /\s/.test(txt[s])) s++;
    while (e > s && /\s/.test(txt[e - 1])) e--;
    if (e > s) segs.push({ line: Number(lineEl.dataset.verse), s, e });
  });
  if (!segs.length) return null;
  return { nodeId: node.id, segs, rect: range.getBoundingClientRect() };
}

const selPop = document.createElement('div');
selPop.className = 'sel-pop';
selPop.innerHTML = '<button type="button">＋ Preguntar sobre esta parte</button>';
document.body.appendChild(selPop);
let pendingSel = null;

function hideSelPop() { selPop.classList.remove('show'); pendingSel = null; }
function maybeShowSelPop() {
  if (state.tool || state.linking || state.draggedNode) { hideSelPop(); return; }
  const cap = captureLyricSelection() || captureEntitySelection();
  if (!cap) { hideSelPop(); return; }
  pendingSel = cap;
  selPop.querySelector('button').textContent = cap.entity ? '＋ Explicar «' + (cap.entity.name.length > 28 ? cap.entity.name.slice(0, 27) + '…' : cap.entity.name) + '»' : '＋ Preguntar sobre esta parte';
  const r = cap.rect;
  const below = r.top < 70;
  selPop.classList.toggle('below', below);
  selPop.style.left = Math.min(window.innerWidth - 120, Math.max(120, r.left + r.width / 2)) + 'px';
  selPop.style.top = (below ? r.bottom : r.top) + 'px';
  selPop.classList.add('show');
}
document.addEventListener('mouseup', e => { if (e.target.closest && e.target.closest('.sel-pop')) return; setTimeout(maybeShowSelPop, 15); });
document.addEventListener('touchend', () => setTimeout(maybeShowSelPop, 350));
document.addEventListener('mousedown', e => { if (!(e.target.closest && e.target.closest('.sel-pop'))) hideSelPop(); }, true);
selPop.addEventListener('mousedown', e => e.preventDefault());
selPop.querySelector('button').addEventListener('click', () => {
  if (!pendingSel) return;
  const cap = pendingSel;
  hideSelPop();
  window.getSelection().removeAllRanges();
  if (cap.entity) openEntityNode(cap.entity.nodeId, cap.entity.kind); else createFragmentNode(cap);
});
canvasViewport.addEventListener('wheel', hideSelPop, { passive: true });

function focusFragInput(nodeId) {
  const ta = document.querySelector('#' + nodeId + ' .frag-input');
  if (ta) ta.focus({ preventScroll: true });
}

function createFragmentNode(cap) {
  const parent = state.nodes.find(n => n.id === cap.nodeId);
  if (!parent) return;
  const lines = getSongLines(parent);
  const text = cap.segs.map(sg => (lines[sg.line] || '').slice(sg.s, sg.e)).join('\n');
  if (!text.trim()) return;
  const key = JSON.stringify(cap.segs);
  const existing = (parent.fragments || []).find(f => JSON.stringify(f.segs) === key);
  const existingNode = existing && state.nodes.find(n => n.id === existing.nodeId);
  if (existingNode) {
    selectNode(existingNode.id, existingNode.topicKey);
    renderAll(() => { focusCameraOn(existingNode.x - 100, existingNode.y - 60); focusFragInput(existingNode.id); });
    showToast('Ese fragmento ya tiene su nodo');
    return;
  }
  pushHistory();
  parent.fragments = parent.fragments || [];
  const parentEl = document.getElementById(parent.id);
  const firstLine = cap.segs[0].line;
  const x = parent.x + (parentEl ? parentEl.offsetWidth : 650) + 100;
  let y = parent.y + 34;
  if (parentEl) {
    const verseEl = parentEl.querySelector(`.lyric-line[data-verse="${firstLine}"]`);
    if (verseEl) y = parent.y + Math.max(20, verseEl.offsetTop - 12);
  }
  state.nodes.filter(n => n.parentId === parent.id && n.manualPosition).forEach(sib => {
    const sEl = document.getElementById(sib.id);
    let bottom = sib.y + (sEl ? sEl.offsetHeight : 200);
    collectDescendants(sib.id).forEach(id => {
      const c = state.nodes.find(n => n.id === id), cEl = document.getElementById(id);
      if (c) bottom = Math.max(bottom, c.y + (cEl ? cEl.offsetHeight : 160));
    });
    y = Math.max(y, bottom + 50);
  });
  const short = text.replace(/\s+/g, ' ');
  const node = createNode({
    type: 'response', subtype: 'song_fragment', topicKey: SONG_TOPIC_KEY, treeIndex: parent.treeIndex,
    parentId: parent.id, manualPosition: true, x, y, songId: parent.songId,
    title: '«' + (short.length > 34 ? short.slice(0, 33) + '…' : short) + '»',
    quote: text, thread: [], askDraft: ''
  });
  parent.fragments.push({ id: 'frag_' + Math.random().toString(36).slice(2, 8), nodeId: node.id, segs: cap.segs, text });
  state.edges.push({ from: parent.id, to: node.id, style: 'relation', verseIndex: firstLine });
  state.selectedNodeId = node.id;
  state.activeTopicKey = SONG_TOPIC_KEY;
  renderAll(() => { focusCameraOn(node.x - 100, node.y - 60); focusFragInput(node.id); });
  showToast('Nodo creado con el fragmento seleccionado');
}

function askFragment(nodeId, rawQ) {
  const node = state.nodes.find(n => n.id === nodeId);
  if (!node) return;
  const q = (rawQ || '').trim();
  if (!q) { showToast('Escribe tu pregunta sobre este fragmento'); return; }
  pushHistory();
  node.thread = node.thread || [];
  node.thread.push({ q, a: node.subtype === 'song_entity' ? buildEntityAnswer(node, q) : buildFragmentAnswer(node, q) });
  node.askDraft = '';
  state.selectedNodeId = node.id;
  renderAll(() => focusFragInput(nodeId));
}

/* =====================================================================
   V10: menú de la pizarra (Nueva consulta / Nota en el punto del clic)
   ===================================================================== */
const boardMenu = document.createElement('div');
boardMenu.className = 'board-menu';
boardMenu.setAttribute('role', 'menu');
boardMenu.innerHTML = '<button type="button" role="menuitem" data-act="query"><span>＋</span> Nueva consulta</button><button type="button" role="menuitem" data-act="note"><span>✎</span> Nota</button>';
document.body.appendChild(boardMenu);
let boardMenuPoint = null;

function hideBoardMenu() { boardMenu.classList.remove('show'); boardMenuPoint = null; }
function showBoardMenu(clientX, clientY) {
  const vr = canvasViewport.getBoundingClientRect();
  boardMenuPoint = { wx: (clientX - vr.left - state.panX) / state.scale, wy: (clientY - vr.top - state.panY) / state.scale };
  boardMenu.classList.add('show');
  const w = boardMenu.offsetWidth, h = boardMenu.offsetHeight;
  boardMenu.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, clientX - w / 2)) + 'px';
  boardMenu.style.top = Math.max(8, Math.min(window.innerHeight - h - 8, clientY + 12)) + 'px';
}
document.addEventListener('mousedown', e => { if (!(e.target.closest && e.target.closest('.board-menu'))) hideBoardMenu(); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape') hideBoardMenu(); });
canvasViewport.addEventListener('wheel', hideBoardMenu, { passive: true });
boardMenu.addEventListener('click', e => {
  const btn = e.target.closest('button');
  if (!btn) return;
  const p = boardMenuPoint;
  hideBoardMenu();
  if (!p) return;
  if (btn.dataset.act === 'note') addNote(p); else openQueryComposerAt(p);
});

function openQueryComposerAt(p) {
  document.getElementById('bottomDock').style.display = 'none';
  document.getElementById('minimapPanel').style.display = 'flex';
  state.detachedNextQuery = true;
  const composer = createNode({
    type: 'composer', title: '', draft: '', parentId: null, topicKey: state.activeTopicKey,
    treeIndex: state.treeCount, isLateral: false, branchOffsetIndex: 0,
    manualPosition: true, x: p.wx - 240, y: p.wy - 24
  });
  state.selectedNodeId = composer.id;
  renderAll(() => { const input = document.querySelector(`#${composer.id} .composer-input`); if (input) input.focus({ preventScroll: true }); });
}

/* =====================================================================
   V11: nodos de explicación (artista / canción) y botón Ordenar
   ===================================================================== */

function openEntityNode(songNodeId, kind) {
  const parent = state.nodes.find(n => n.id === songNodeId);
  const song = parent && SONG_CATALOG[parent.songId];
  if (!parent || !song) return;
  const name = kind === 'artist' ? authorOf(song) : song.title;
  if (!name) { showToast('Esta canción no tiene artista indicado'); return; }
  parent.entityNodes = parent.entityNodes || {};
  const existing = state.nodes.find(n => n.id === parent.entityNodes[kind]);
  if (existing) {
    existing.collapsed = false;
    selectNode(existing.id, existing.topicKey);
    renderAll(() => { focusCameraOn(existing.x - 100, existing.y - 60); focusFragInput(existing.id); });
    return;
  }
  pushHistory();
  const parentEl = document.getElementById(parent.id);
  const x = parent.x + (parentEl ? parentEl.offsetWidth : 650) + 100;
  let y = parent.y + 34;
  state.nodes.filter(n => n.parentId === parent.id && n.manualPosition).forEach(sib => {
    const sEl = document.getElementById(sib.id);
    let bottom = sib.y + (sEl ? sEl.offsetHeight : 200);
    collectDescendants(sib.id).forEach(id => {
      const c = state.nodes.find(n => n.id === id), cEl = document.getElementById(id);
      if (c) bottom = Math.max(bottom, c.y + (cEl ? cEl.offsetHeight : 160));
    });
    y = Math.max(y, bottom + 50);
  });
  const node = createNode({
    type: 'response', subtype: 'song_entity', topicKey: SONG_TOPIC_KEY, treeIndex: parent.treeIndex,
    parentId: parent.id, manualPosition: true, x, y, songId: parent.songId,
    entityKind: kind, entityName: name, title: name, thread: [], askDraft: ''
  });
  parent.entityNodes[kind] = node.id;
  state.edges.push({ from: parent.id, to: node.id, style: 'dotted' });
  state.selectedNodeId = node.id;
  state.activeTopicKey = SONG_TOPIC_KEY;
  renderAll(() => { focusCameraOn(node.x - 100, node.y - 60); focusFragInput(node.id); });
  showToast(kind === 'artist' ? `Nodo creado sobre ${name}` : `Nodo creado sobre la canción «${name}»`);
}

function captureEntitySelection() {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
  const range = sel.getRangeAt(0);
  const elOf = n => (n.nodeType === 3 ? n.parentElement : n);
  const a = elOf(range.startContainer), b = elOf(range.endContainer);
  const ent = (a && a.closest && a.closest('.entity-link')) || (b && b.closest && b.closest('.entity-link'));
  if (!ent) return null;
  const nodeEl = ent.closest('.node');
  if (!nodeEl) return null;
  return { entity: { nodeId: nodeEl.id, kind: ent.dataset.entity, name: ent.textContent.trim() }, rect: range.getBoundingClientRect() };
}

