function buildResponseNodeHTML(node) {
  if (node.subtype === 'song_lyrics') {
    const song = SONG_CATALOG[node.songId] || { title: node.title || 'Canción', artist: '', external: true };
    const lines = getSongLines(node);
    const selected = Number.isInteger(node.selectedVerse) ? node.selectedVerse : -1;
    const playable = isPlayableSong(song);
    const playerHTML = playable
      ? `<div class="player-bar"><button type="button" class="play-btn" data-play>▶ Reproducir</button><div class="player-track" title="Clic para saltar a ese punto"><div class="player-fill"></div></div><span class="player-time">0:00 / ${fmtTime(song.total)}</span></div>${song.demo ? '<div class="player-hint"><button type="button" class="seek-chip" data-listen="youtube">Escuchar la original en YouTube</button> <button type="button" class="seek-chip" data-listen="spotify">Spotify</button></div>' : ''}`
      : `<div class="player-bar"><button type="button" class="play-btn" data-listen="youtube">▶ Escuchar en YouTube</button><button type="button" class="play-btn alt" data-listen="spotify">Spotify</button></div>`;
    const lyricsHTML = lines.length
      ? `<div class="lyric-lines">${lines.map((line,i)=>renderLyricLine(node, line, i, playable)).join('')}</div>${node.userLyrics ? '<div class="lyric-footer"><button type="button" class="seek-chip" data-change-lyrics>Cambiar letra</button></div>' : ''}`
      : `<div class="lyric-paste"><div class="lyric-options-title">Letra</div><textarea class="lyric-paste-input" rows="5" placeholder="Pega aquí la letra…" aria-label="Pegar la letra"></textarea><div class="composer-actions"><button type="button" class="composer-submit" data-save-lyrics>Usar esta letra</button></div></div>`;
    const editHTML = node.songEditing ? `<div class="song-edit"><div class="song-edit-grid"><label>Título<input class="song-edit-title" type="text" autocomplete="off" placeholder="Título de la canción"></label><label>Autor / artista<input class="song-edit-artist" type="text" autocomplete="off" placeholder="Ej. EXO, Linkin Park…"></label></div><div class="song-edit-actions"><button type="button" class="song-edit-cancel" data-song-cancel>Cancelar</button><button type="button" class="composer-submit" data-song-apply>Mostrar esta canción</button></div></div>` : '';
    return `
      <div class="node-header"><div><h3 class="node-title"><span class="entity-link" data-entity="song" title="Ver información de la canción">${escapeHtml(song.title)}</span></h3><div class="caption">${songCaptionHTML(song)}</div></div><div class="node-controls"><button type="button" class="mini-btn" data-edit-song title="Cambiar el título o el autor de la canción">${node.songEditing ? '✕ Cerrar edición' : '✎ Cambiar canción'}</button><button type="button" class="mini-btn" onclick="toggleCollapseNode('${node.id}')">${node.collapsed ? '↗' : '−'}</button></div></div>
      <div class="node-body">
        ${editHTML}
        ${playerHTML}
        ${lyricsHTML}
      </div>`;
  }
  if (node.subtype === 'song_fragment') {
    const thread = (node.thread || []).length
      ? `<div class="frag-thread">${node.thread.map(t => `<div class="frag-q">${escapeHtml(t.q)}</div><div class="frag-a">${escapeHtml(t.a)}</div>`).join('')}</div>` : '';
    const quick = node.selectionKind === 'text'
      ? ['¿Qué significa?', '¿Cómo influye en la música?', '¿Puedes darme un ejemplo?']
      : ['¿Qué significa?', '¿Cuál es su contexto?', '¿Hay metáforas aquí?', '¿Cómo lo interpretan otras personas?'];
    return `
      <div class="node-header"><h3 class="node-title">${node.selectionKind === 'text' ? 'Sobre el fragmento' : 'Fragmento de la letra'}</h3><div class="node-controls"><button type="button" class="mini-btn" onclick="toggleCollapseNode('${node.id}')">${node.collapsed ? '↗' : '−'}</button></div></div>
      <div class="node-body">
        <blockquote class="frag-quote">${escapeHtml(node.quote || '')}</blockquote>
        ${thread}
        <div class="frag-quick">${quick.map(q => `<button type="button" class="frag-chip" data-frag-q="${escapeHtml(q)}">${escapeHtml(q)}</button>`).join('')}</div>
        <div class="frag-ask"><textarea class="frag-input" rows="2" placeholder="Pregunta sobre este fragmento…" aria-label="Pregunta sobre el fragmento"></textarea><button type="button" data-frag-send>Preguntar</button></div>
      </div>
      <div class="node-title note-title-far">${escapeHtml(node.title || 'Fragmento')}</div>`;
  }
  if (node.subtype === 'song_entity') {
    const info = entityInfo(node);
    const thread = (node.thread || []).length
      ? `<div class="frag-thread">${node.thread.map(t => `<div class="frag-q">${escapeHtml(t.q)}</div><div class="frag-a">${escapeHtml(t.a)}</div>`).join('')}</div>` : '';
    const quick = entityQuickQuestions(node);
    return `
      <div class="node-header"><div><h3 class="node-title">${escapeHtml(node.entityName)}</h3><div class="caption">${node.entityKind === 'artist' ? 'Artista' : 'Canción'}</div></div><div class="node-controls"><button type="button" class="mini-btn" onclick="toggleCollapseNode('${node.id}')">${node.collapsed ? '↗' : '−'}</button></div></div>
      <div class="node-body">
        <p class="entity-summary">${escapeHtml(info.summary)}</p>
        ${info.facts.length ? `<dl class="entity-facts">${info.facts.map(f => `<dt>${escapeHtml(f[0])}</dt><dd>${escapeHtml(f[1])}</dd>`).join('')}</dl>` : ''}
        ${thread}
        <div class="frag-quick">${quick.map(q => `<button type="button" class="frag-chip" data-frag-q="${escapeHtml(q)}">${escapeHtml(q)}</button>`).join('')}</div>
        <div class="frag-ask"><textarea class="frag-input" rows="2" placeholder="Pregunta sobre ${escapeHtml(node.entityName)}…" aria-label="Pregunta"></textarea><button type="button" data-frag-send>Preguntar</button></div>
      </div>
      <div class="node-title note-title-far">${escapeHtml(node.entityName)}</div>`;
  }
  if (node.subtype === 'song_task') {
    const task = SONG_WORKFLOW.find(item => item.id === node.taskId);
    if (!task) return '<div class="node-title">Canción</div>';
    return `
      <div class="node-header">
        <h3 class="node-title">${escapeHtml(task.title)}</h3>
        <div class="node-controls"><button type="button" class="mini-btn" onclick="toggleCollapseNode('${node.id}')" title="${node.collapsed ? 'Expandir nodo' : 'Minimizar nodo'}">${node.collapsed ? '↗' : '−'}</button></div>
      </div>
      <div class="node-body">

        <div class="song-actions">${task.actions.map(action => `<button type="button" class="song-action-chip" data-question="${escapeHtml(action)}">${escapeHtml(action)}</button>`).join('')}</div>
      </div>`;
  }
  if (node.subtype === 'song_detail') {
    const detail = node.detailText || 'La melodía, el ritmo y la letra contribuyen al significado de una canción.';
    return `
      <div class="node-header"><h3 class="node-title">${escapeHtml(node.title)}</h3><button type="button" class="mini-btn" onclick="toggleCollapseNode('${node.id}')">${node.collapsed ? '↗' : '−'}</button></div>
      <div class="node-body"><div class="song-detail-note">${escapeHtml(detail)}</div></div>`;
  }
  const data = getTopic(node.topicKey);
  let bodyHTML = '';

  if (node.subtype === 'history') {
    bodyHTML = `
      <div class="timeline-list">
        ${data.timeline.map(item => `
          <div class="timeline-item">
            <div class="era-col">
              <span class="era-badge">${item.era}</span>
              <div class="era-line"></div>
            </div>
            <div class="timeline-content">
              <h4>${item.heading}</h4>
              <p>${item.text}</p>
            </div>
            <div class="media-box">
              <span class="media-pointer">◁▶</span>
              <div class="thumb-card">${item.thumb}</div>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  } else if (node.subtype === 'top') {
    bodyHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>TOP</th>
            <th>Canción</th>
            <th class="col-hide-low">Álbum (Año)</th>
            <th class="col-hide-mid">
              Reproducciones en
              <span class="keyword-trigger" onclick="spawnContextNode('${node.id}', 'Spotify')" title="Haz clic para ver qué es Spotify">
                Spotify
              </span>
            </th>
          </tr>
        </thead>
        <tbody>
          ${data.topSongs.map(row => `
            <tr>
              <td><strong>${row.rank}</strong></td>
              <td><button type="button" class="row-play" title="Buscar y escuchar en YouTube" data-title="${escapeHtml(row.song)}" data-artist="${escapeHtml(data.topic)}" onclick="openListen(this.dataset.title, this.dataset.artist, 'youtube')">▶</button><strong>${row.song}</strong></td>
              <td class="col-hide-low">${row.album}</td>
              <td class="col-hide-mid">${row.streams}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  } else if (node.subtype === 'albums') {
    bodyHTML = `
      <ul class="bullet-list" style="padding-left: 18px; display: flex; flex-direction: column; gap: 8px; text-align: left; font-size: 13px; color: var(--ink-secondary);">
        <li><strong>Álbum debut esencial:</strong> Marcó el sonido característico de ${data.topic} con producción de alto impacto.</li>
        <li><strong>Segundo álbum de estudio:</strong> Consolidó su gira internacional y amplió su paleta sonora.</li>
        <li><strong>Edición conmemorativa:</strong> Incluye maquetas inéditas y grabaciones en directo.</li>
      </ul>
    `;
  } else {
    bodyHTML = `
      <p class="body-text">En su etapa reciente, <strong>${data.topic}</strong> mantiene actividad en festivales internacionales, reediciones remasterizadas y nuevas composiciones que conectan con distintas generaciones.</p>
    `;
  }

  const chipsHTML = `
    <div class="followup-row">
      ${data.followups.map(f => `
        <button type="button" class="followup-chip" onclick="handleUserQuery('${f.replace(/'/g, "\\'")}', '${node.id}')">
          ${f}
        </button>
      `).join('')}
    </div>
  `;

  return `
    <div class="node-header">
      <h3 class="node-title">${escapeHtml(node.title)}</h3>
      <div class="node-controls">
        <button type="button" class="mini-btn" onclick="toggleCollapseNode('${node.id}')" title="${node.collapsed ? 'Expandir nodo' : 'Minimizar nodo'}">
          ${node.collapsed ? '↗' : '−'}
        </button>
      </div>
    </div>
    <div class="node-body">
      ${bodyHTML}
      ${chipsHTML}
    </div>
  `;
}

function buildContextNodeHTML(node) {
  return `
    <div class="node-header">
      <h3 class="node-title">${escapeHtml(node.title)}</h3>
      <button type="button" class="mini-btn" onclick="toggleCollapseNode('${node.id}')">${node.collapsed ? '↗' : '−'}</button>
    </div>
    <div class="node-body" style="display: flex; align-items: center; gap: 14px;">
      <div style="flex: 1; text-align: left;">
        <p class="body-text" style="margin-bottom: 8px;">Servicio digital multiplataforma de transmisión de música y pódcast con catálogo global bajo modelo freemium.</p>
        <ul class="bullet-list" style="padding-left: 16px; font-size: 12px; color: var(--ink-secondary); display: flex; flex-direction: column; gap: 4px;">
          <li>Elimina interrupciones en plan de pago.</li>
          <li>Mejora la calidad de audio.</li>
          <li>Habilita descarga sin conexión.</li>
        </ul>
      </div>
      <div style="flex-shrink: 0;">${SPOTIFY_SVG}</div>
    </div>
  `;
}

function buildMemberNodeHTML(node) {
  const m = node.memberData;
  return `
    <div class="node-header">
      <h3 class="node-title" style="font-size: 14px;">${escapeHtml(m.name)}</h3>
      <button type="button" class="mini-btn" onclick="toggleCollapseNode('${node.id}')">${node.collapsed ? '↗' : '−'}</button>
    </div>
    <div class="node-body" style="display: flex; flex-direction: column; gap: 8px;">
      <div style="border-radius: 8px; overflow: hidden; border: 1.5px solid var(--border-strong); align-self: flex-start;">
        ${svgThumb(m.color, m.name.split(' ')[0], 'Integrante')}
      </div>
      <p class="body-text">${m.role}</p>
    </div>
  `;
}

function markLine(text, ranges) {
  if (!ranges.length) return escapeHtml(text);
  const sorted = ranges.slice().sort((a, b) => a.s - b.s);
  let out = '', pos = 0;
  sorted.forEach(r => {
    const st = Math.max(r.s, pos), en = Math.min(r.e, text.length);
    if (en <= st) return;
    out += escapeHtml(text.slice(pos, st)) + `<mark class="frag-mark${r.focus ? ' focus' : ''}">` + escapeHtml(text.slice(st, en)) + '</mark>';
    pos = en;
  });
  return out + escapeHtml(text.slice(pos));
}

function renderLyricLine(node, line, i, playable) {
  const ranges = [];
  (node.fragments || []).forEach(f => (f.segs || []).forEach(sg => {
    if (sg.line === i) ranges.push({ s: sg.s, e: sg.e, focus: f.nodeId === state.selectedNodeId });
  }));
  const play = playable ? '<button type="button" class="line-play" title="Reproducir desde este verso" aria-label="Reproducir desde este verso">▶</button>' : '';
  return `<div class="lyric-line" data-verse="${i}">${play}<span class="lyric-text">${markLine(line, ranges)}</span></div>`;
}

function buildFragmentAnswer(node, q) {
  const question = q.toLowerCase();
  if (node.songId === 'amazing grace') {
    if (/context|origen|autor|escrib|compuso/.test(question)) return 'Amazing Grace fue publicada en 1779. La letra de John Newton expresa una transformación espiritual y un sentimiento de gratitud.';
    if (/metáfor|metafor|figurad|símbol/.test(question)) return 'El contraste entre estar perdido y ser encontrado representa un cambio personal; la ceguera y la visión funcionan como imágenes de la comprensión espiritual.';
    return 'El fragmento transmite gratitud y esperanza. Puede entenderse como el paso de una situación de incertidumbre a una nueva forma de ver la vida.';
  }
  return buildTextAnswer(node,q);
}

function entityDb(node) {
  const k = String(node.entityName || '').toLowerCase();
  return ARTIST_DB[k] && ARTIST_DB[k].timeline && ARTIST_DB[k].timeline.length ? ARTIST_DB[k] : null;
}

function entityInfo(node) {
  const name = node.entityName, kind = node.entityKind;
  const known = ENTITY_INFO[kind + ':' + String(name).toLowerCase()];
  if (known) return known;
  if (kind === 'artist') {
    const db = entityDb(node);
    if (db) {
      const facts = [];
      if (db.members && db.members.length) facts.push(['Integrantes', db.members.map(m => m.name).join(', ')]);
      facts.push(['Etapas', db.timeline.map(t => t.era).join(' · ')]);
      return { summary: db.timeline[0].text, facts };
    }
    return { summary: `La propuesta musical de ${name} combina melodías expresivas con contrastes de intensidad.`, facts: [] };
  }
  const song = SONG_CATALOG[node.songId] || { title: name };
  const facts = [['Título', song.title]];
  if (authorOf(song)) facts.push(['Artista', authorOf(song)]);
  facts.push(['Letra', song.demo ? 'De demostración (inventada)' : 'Completa']);
  return { summary: `«${song.title}» presenta una melodía expresiva, con variaciones de intensidad y un motivo que se repite en el estribillo.`, facts };
}

function entityQuickQuestions(node) {
  return node.entityKind === 'artist'
    ? [`¿Quién es ${node.entityName}?`, 'Su historia', 'Sus canciones más conocidas']
    : ['¿Cuándo se lanzó?', '¿Quién la escribió?', '¿De qué trata?', 'Contexto de creación'];
}

function buildEntityAnswer(node, q) {
  const s = q.toLowerCase(), name = node.entityName, kind = node.entityKind;
  const generic = buildTextAnswer({...node, quote:name},q);
  if (kind === 'artist') {
    const db = entityDb(node);
    const known = ENTITY_INFO['artist:' + name.toLowerCase()];
    if (/qui[eé]n|integrante|miembro/.test(s)) {
      if (db && db.members && db.members.length) return `${name}: ${db.members.map(m => m.name + ' (' + m.role.replace(/\.$/, '') + ')').join('; ')}.`;
      return known ? known.summary : generic;
    }
    if (/historia|origen|trayectoria|etapa|cu[aá]ndo|fund/.test(s)) {
      if (db) return db.timeline.map(t => `${t.era}: ${t.heading}`).join('. ') + '.';
      return known ? known.facts.map(f => `${f[0]}: ${f[1]}`).join('. ') + '.' : generic;
    }
    if (/canci|top|[eé]xito|conocid/.test(s)) {
      if (db && db.topSongs && db.topSongs.length) return 'Entre las más conocidas: ' + db.topSongs.slice(0, 3).map(t => t.song).join(', ') + '.';
      if (known) return 'Su obra más conocida es «Amazing Grace»; también se le atribuyen himnos como «Glorious Things of Thee Are Spoken».';
      return generic;
    }
    if (/estilo|sonido|g[eé]nero/.test(s)) return generic;
    return generic;
  }
  const ag = node.songId === 'amazing grace';
  if (/cu[aá]ndo|lanz|public|fecha|a[nñ]o/.test(s)) return ag ? 'Se publicó en 1779 en los Olney Hymns, de John Newton y William Cowper.' : generic;
  if (/escrib|compuso|autor|qui[eé]n/.test(s)) return ag ? 'La letra es de John Newton; la melodía con la que hoy se canta es posterior y de tradición popular.' : generic;
  if (/trata|significa|tema|sentido/.test(s)) return ag ? 'Habla de gracia, perdón y transformación personal: estar perdido y ser encontrado, estar ciego y ahora ver.' : generic;
  if (/context|creaci|origen|por qu[eé]/.test(s)) return ag ? 'Newton la escribió como clérigo en Olney, tras su pasado como marino vinculado al comercio de esclavos. Muchos leen la letra como reflejo de esa transformación; conviene separar los datos documentados de las lecturas posteriores.' : generic;
  return generic;
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}



// Local, illustrative responses. No external search or AI is required.
function buildTextAnswer(node,q) {
  const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const quote=String(node.quote||'').replace(/\s+/g,' ').trim();
  const text=normalize(quote+' '+q);
  const track=node.track;
  const topic=track?.title||SONG_CATALOG[node.songId]?.title||'la canción';
  if(/rock|punk|alternativo/.test(text))return 'El rock alternativo suele combinar guitarras, bajo y batería con cambios de intensidad. Un ritmo marcado y los contrastes entre estrofas y estribillos pueden explicar por qué dos canciones transmiten una energía parecida.';
  if(/k-pop|dance|bailable|pop/.test(text))return 'Una base rítmica regular y acentos repetidos ayudan a que la música resulte bailable. La producción combina texturas electrónicas y melodías pegadizas con momentos de mayor intensidad.';
  if(/ritmo|tempo|pulso|bateria|rapido|lento|intenso|medio/.test(text))return 'El ritmo organiza los sonidos y silencios en el tiempo. Un pulso medio puede sentirse intenso cuando hay acentos fuertes o percusión constante; dos canciones con tempos distintos también pueden compartir una sensación rítmica.';
  if(/nostalg|melancol|sensacion|emocion|reflexiv|energetic|sensual/.test(text))return 'La sensación de una canción surge de la combinación entre armonía, timbre, velocidad e intensidad. Una melodía suave con pausas y acordes prolongados puede transmitir nostalgia, incluso si el ritmo se mantiene constante.';
  if(/genero|estilo|similar|parecid|compar|diferent/.test(text))return 'Dos canciones pueden compartir género y, aun así, tener arreglos distintos. Los instrumentos, el pulso y la estructura permiten encontrar similitudes sin que sus melodías sean iguales.';
  if(/metafor|simbol|figurad/.test(text))return 'Una metáfora expresa una emoción a través de una imagen: una luz puede representar esperanza y un camino puede sugerir una transformación. El sentido depende de cómo se relaciona con el resto de la letra.';
  if(/context|origen|autor|lanzamiento|album|historia/.test(text))return 'El contexto creativo puede cambiar la lectura de una letra: los contrastes de sonido y las imágenes que aparecen en los versos sirven para expresar emociones, recuerdos o cambios personales.';
  if(/ejemplo/.test(text))return 'Por ejemplo, una estrofa tranquila que desemboca en un estribillo más intenso puede representar un cambio de ánimo. Dos canciones con ese contraste pueden sentirse cercanas aunque sus melodías sean diferentes.';
  return 'En '+topic+', una lectura posible es la búsqueda de cambio y conexión emocional. El mensaje se refuerza mediante la repetición de ideas, el contraste musical y la expresión de recuerdos. Es una interpretación de muestra que puede ampliarse desde otros fragmentos.';
}
