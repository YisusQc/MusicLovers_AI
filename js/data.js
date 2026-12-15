/* ==========================================================================
   1. BASE DE DATOS SIMULADA
   ========================================================================== */
const svgThumb = (bg, label, sub) => `
  <svg width="92" height="68" viewBox="0 0 92 68" xmlns="http://www.w3.org/2000/svg">
    <rect width="92" height="68" fill="${bg}"/>
    <circle cx="46" cy="26" r="12" fill="rgba(255,255,255,0.22)"/>
    <text x="46" y="48" font-family="Segoe UI, sans-serif" font-size="9.5" font-weight="700" fill="#ffffff" text-anchor="middle">${label}</text>
    <text x="46" y="59" font-family="Segoe UI, sans-serif" font-size="7.5" fill="rgba(255,255,255,0.85)" text-anchor="middle">${sub}</text>
  </svg>
`;

const SPOTIFY_SVG = `
  <svg width="64" height="64" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
    <circle cx="32" cy="32" r="28" fill="#1ed760"/>
    <path d="M20 25c8-2.3 18.5-1.9 25.5 2.3" stroke="#111827" stroke-width="3.6" stroke-linecap="round" fill="none"/>
    <path d="M21.5 32.5c6.8-1.9 15.2-1.5 21 2" stroke="#111827" stroke-width="3.2" stroke-linecap="round" fill="none"/>
    <path d="M23 39.5c5.4-1.4 12-1.1 16.8 1.7" stroke="#111827" stroke-width="2.8" stroke-linecap="round" fill="none"/>
  </svg>
`;

const ARTIST_DB = {
  'linkin park': {
    topic: 'Linkin Park',
    title: 'Historia de Linkin Park',
    timeline: [
      {
        era: '1996 - 1999',
        heading: 'Fundación y primeros años (Xero)',
        text: 'Mike Shinoda, Rob Bourdon, Brad Delson, Joe Hahn y Dave Farrell formaron la banda en California. Tras la llegada de Chester Bennington en 1999, adoptaron el nombre Linkin Park.',
        thumb: svgThumb('#1e293b', 'Xero / LP', '1996 - 1999')
      },
      {
        era: '2000 - 2002',
        heading: 'Fenómeno global con Hybrid Theory',
        text: 'En octubre de 2000 lanzaron Hybrid Theory. Con sencillos como "In the End" y "Crawling", se convirtió en el álbum debut de rock más vendido del siglo XXI.',
        thumb: svgThumb('#7f1d1d', 'Hybrid Theory', '2000')
      }
    ],
    followups: [
      'Quiero sus top canciones',
      'Quienes son sus integrantes',
      'Álbumes más exitosos',
      'Su época actual'
    ],
    topSongs: [
      { rank: '🥇 1', song: 'In the End', album: 'Hybrid Theory (2000)', streams: '+3.4 mil millones' },
      { rank: '🥈 2', song: 'Numb', album: 'Meteora (2003)', streams: '+2.9 mil millones' },
      { rank: '🥉 3', song: "What I've Done", album: 'Minutes to Midnight (2007)', streams: '+1.5 mil millones' }
    ],
    members: [
      { name: 'Mike Shinoda', role: 'Vocalista, rapero, guitarrista y tecladista. Miembro fundador.', color: '#1d4ed8' },
      { name: 'Chester Bennington', role: 'Vocalista principal (1999–2017). Reconocido por su rango vocal.', color: '#374151' },
      { name: 'Brad Delson', role: 'Guitarrista principal y miembro fundador de la agrupación.', color: '#15803d' }
    ]
  },
  'evanescence': {
    topic: 'Evanescence',
    title: 'Historia de Evanescence',
    timeline: [
      {
        era: '1995 - 2002',
        heading: 'Orígenes en Little Rock, Arkansas',
        text: 'Amy Lee y Ben Moody fundaron la banda en 1995 combinando piano clásico, arreglos sinfónicos y guitarras de rock alternativo.',
        thumb: svgThumb('#111827', 'Evanescence', '1995 - 2002')
      },
      {
        era: '2003 - 2006',
        heading: 'Éxito mundial con Fallen',
        text: 'El álbum Fallen (2003) impulsado por "Bring Me to Life" y "My Immortal" vendió más de 17 millones de copias y obtuvo dos premios Grammy.',
        thumb: svgThumb('#1e3a8a', 'Fallen', '2003')
      }
    ],
    followups: [
      'Quiero sus top canciones',
      'Quienes son sus integrantes',
      'Álbumes más exitosos',
      'Su época actual'
    ],
    topSongs: [
      { rank: '🥇 1', song: 'Bring Me to Life', album: 'Fallen (2003)', streams: '+1.4 mil millones' },
      { rank: '🥈 2', song: 'My Immortal', album: 'Fallen (2003)', streams: '+980 millones' },
      { rank: '🥉 3', song: 'Going Under', album: 'Fallen (2003)', streams: '+410 millones' }
    ],
    members: [
      { name: 'Amy Lee', role: 'Vocalista principal, pianista y cofundadora de la banda.', color: '#1e3a8a' },
      { name: 'Tim McCord', role: 'Guitarrista y bajista de larga trayectoria en el grupo.', color: '#374151' },
      { name: 'Will Hunt', role: 'Baterista principal desde 2007 en giras y estudio.', color: '#15803d' }
    ]
  },
  'paramore': {
    topic: 'Paramore',
    title: 'Historia de Paramore',
    timeline: [
      {
        era: '2004 - 2006',
        heading: 'Fundación en Franklin, Tennessee',
        text: 'Hayley Williams junto a Josh y Zac Farro formaron la banda en 2004. Debutaron en 2005 con All We Know Is Falling dentro del pop punk y rock alternativo.',
        thumb: svgThumb('#b45309', 'Paramore', '2004 - 2006')
      },
      {
        era: '2007 - 2013',
        heading: 'Consolidación con Riot! y Brand New Eyes',
        text: 'En 2007 lanzaron Riot! con el éxito "Misery Business", posicionando la voz de Hayley Williams como referente del rock alternativo de los 2000.',
        thumb: svgThumb('#991b1b', 'Riot!', '2007')
      }
    ],
    followups: [
      'Quiero sus top canciones',
      'Quienes son sus integrantes',
      'Álbumes más exitosos',
      'Su época actual'
    ],
    topSongs: [
      { rank: '🥇 1', song: 'Still Into You', album: 'Paramore (2013)', streams: '+920 millones' },
      { rank: '🥈 2', song: 'Misery Business', album: 'Riot! (2007)', streams: '+890 millones' },
      { rank: '🥉 3', song: "Ain't It Fun", album: 'Paramore (2013)', streams: '+740 millones' }
    ],
    members: [
      { name: 'Hayley Williams', role: 'Vocalista principal y letrista fundadora.', color: '#b45309' },
      { name: 'Taylor York', role: 'Guitarrista principal y productor de estudio.', color: '#1d4ed8' },
      { name: 'Zac Farro', role: 'Baterista fundador y multiinstrumentista.', color: '#15803d' }
    ]
  },
  'siddhartha': {
    topic: 'Siddhartha',
    title: 'Historia de Siddhartha',
    timeline: [
      {
        era: '2005 - 2008',
        heading: 'Etapa en Zoé e inicio solista',
        text: 'Jorge Siddhartha González fue baterista de Zoé antes de lanzar su álbum debut solista Why You? en 2008 en Guadalajara, México.',
        thumb: svgThumb('#0f766e', 'Why You?', '2008')
      },
      {
        era: '2014 - 2022',
        heading: 'Consolidación en el indie rock latino',
        text: 'Con discos como El Vuelo del Pez, Únicos y 00:00, se consolidó como una de las figuras principales del rock alternativo en español.',
        thumb: svgThumb('#1d4ed8', '00:00', '2022')
      }
    ],
    followups: [
      'Quiero sus top canciones',
      'Quienes son sus integrantes',
      'Álbumes más exitosos',
      'Su época actual'
    ],
    topSongs: [
      { rank: '🥇 1', song: '00:00', album: '00:00 (2022)', streams: '+260 millones' },
      { rank: '🥈 2', song: 'Únicos', album: 'Únicos (2016)', streams: '+195 millones' },
      { rank: '🥉 3', song: 'Náufrago', album: 'Náufrago (2011)', streams: '+150 millones' }
    ],
    members: [
      { name: 'Siddhartha', role: 'Voz, guitarra, composición y producción general.', color: '#0f766e' },
      { name: 'Rul Velázquez', role: 'Guitarra eléctrica en presentaciones en vivo.', color: '#374151' },
      { name: 'Alejandro Chaurand', role: 'Teclados y sintetizadores en gira.', color: '#1d4ed8' }
    ]
  }
};

/* ==========================================================================
   FLUJO DE INVESTIGACIÓN DE UNA CANCIÓN (mockup basado en la Tarea 1)
   ========================================================================== */
const SONG_TOPIC_KEY = 'love shot - exo';
const SONG_WORKFLOW = [
  {
    id: 'lyrics', number: '01', title: 'Obtener la letra de la canción',
    intro: 'Localizar la letra y comprobar que corresponde a la versión interpretada por EXO.',
    steps: ['Buscar “Love Shot EXO” en Google o en una plataforma musical.', 'Abrir una fuente que muestre la letra y verificar título y artista.', 'Comparar la letra con la grabación; escucharla y leer sus estrofas y estribillo.'],
    actions: ['Buscar letra original', 'Comprobar canción', 'Escuchar y leer']
  },
  {
    id: 'fragments', number: '02', title: 'Identificar fragmentos de interés',
    intro: 'Detectar versos, expresiones y posibles metáforas que despierten preguntas.',
    steps: ['Examinar estrofas y estribillo.', 'Marcar versos importantes o expresiones ambiguas.', 'Copiar los fragmentos y anotar qué desea comprender.'],
    actions: ['Seleccionar un verso', 'Detectar metáforas', 'Anotar una duda']
  },
  {
    id: 'origin', number: '03', title: 'Investigar el origen de la canción',
    intro: 'Reconstruir el contexto de creación para comprender mejor el contenido.',
    steps: ['Buscar la canción en wikis, entrevistas y fuentes musicales.', 'Identificar lanzamiento, álbum y compositores.', 'Localizar declaraciones o acontecimientos vinculados con su creación.'],
    actions: ['Fecha y lanzamiento', 'Álbum y autores', 'Contexto de creación']
  },
  {
    id: 'interpretations', number: '04', title: 'Investigar el significado de los fragmentos',
    intro: 'Contrastar explicaciones publicadas sobre cada verso seleccionado.',
    steps: ['Buscar el fragmento junto al título de la canción.', 'Revisar artículos, blogs, foros y comentarios.', 'Identificar metáforas, referencias culturales y posibles experiencias del artista.', 'Consultar más de una fuente.'],
    actions: ['Buscar interpretaciones', 'Revisar Reddit y blogs', 'Contrastar fuentes']
  },
  {
    id: 'notes', number: '05', title: 'Registrar la información recopilada',
    intro: 'Organizar las evidencias para no perder la relación entre letra, interpretación y fuente.',
    steps: ['Asociar cada explicación con su fragmento original.', 'Registrar autor o sitio, enlace y fecha de consulta.', 'Separar citas, paráfrasis y observaciones propias.'],
    actions: ['Crear ficha del fragmento', 'Guardar enlace', 'Organizar notas']
  },
  {
    id: 'compare', number: '06', title: 'Comparar las interpretaciones',
    intro: 'Reconocer acuerdos, diferencias y argumentos de las distintas fuentes.',
    steps: ['Agrupar explicaciones similares y diferentes.', 'Revisar qué argumentos respaldan cada lectura.', 'Relacionar las interpretaciones con el contexto de creación.'],
    actions: ['Comparar dos fuentes', 'Relacionar con el contexto', 'Evaluar argumentos']
  },
  {
    id: 'personal', number: '07', title: 'Elaborar una interpretación personal',
    intro: 'Construir una conclusión propia a partir de la letra y de la información contrastada.',
    steps: ['Identificar el tema principal y el mensaje que transmite.', 'Relacionar el mensaje con los fragmentos analizados.', 'Elegir la interpretación mejor fundamentada y redactar una conclusión propia.'],
    actions: ['Definir tema principal', 'Formular el mensaje', 'Redactar conclusión']
  }
];

/* ==========================================================================
   2. ESTADO DEL LIENZO
   ========================================================================== */
/* ==========================================================================
   CANCIONES: catálogo, reproductor y letra sincronizada
   - Una entrada con `lineData` se sintetiza en el navegador (demo con Amazing Grace, dominio público).
   - Una entrada con `audioSrc` y `lines:[{text,start,end}]` + `total` reproduce un archivo de audio propio.
   - El resto de canciones se abren en YouTube/Spotify y el usuario pega su propia copia de la letra.
   ========================================================================== */
const NOTE_HZ = { G4: 392.00, A4: 440.00, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99 };
const SONG_CATALOG = {
  'amazing grace': {
    title: 'Amazing Grace',
    artist: 'Canción tradicional · letra de John Newton (1779) · dominio público',
    author: 'John Newton', captionExtra: 'Canción tradicional · 1779 · dominio público', synth: true, bpm: 76,
    lineData: [
      { text: 'Amazing grace! How sweet the sound', notes: [['G4',1],['C5',2],['E5',.5],['C5',.5],['E5',2],['D5',1],['C5',2],['A4',1],['G4',3]] },
      { text: 'That saved a wretch like me!',       notes: [['G4',1],['C5',2],['E5',.5],['C5',.5],['E5',2],['G5',1],['E5',3]] },
      { text: 'I once was lost, but now am found;', notes: [['E5',1],['G5',2],['E5',.5],['G5',.5],['E5',2],['C5',1],['D5',3]] },
      { text: 'Was blind, but now I see.',          notes: [['G4',1],['C5',2],['E5',.5],['C5',.5],['E5',2],['D5',1],['C5',3]] }
    ]
  }
};

function prepareSong(song) {
  if (!song.lineData) return song;
  const beat = 60 / song.bpm;
  let t = 0;
  song.events = [];
  song.lines = song.lineData.map(l => {
    const start = t;
    l.notes.forEach(([n, b]) => { song.events.push({ f: NOTE_HZ[n], t, d: b * beat }); t += b * beat; });
    return { text: l.text, start, end: t };
  });
  song.total = t;
  return song;
}
prepareSong(SONG_CATALOG['amazing grace']);

// Canciones sin letra libre: letra y melodía de DEMOSTRACIÓN inventadas (no son las de la canción real).
const DEMO_MELODIES = [
  [['E5',1],['G5',1],['E5',1],['D5',1],['C5',2],['D5',1],['E5',1]],
  [['C5',1],['D5',1],['E5',2],['G4',1],['A4',1],['C5',2]],
  [['G5',1],['E5',1],['D5',1],['E5',1],['C5',2],['A4',1],['G4',1]],
  [['A4',1],['C5',1],['D5',2],['E5',1],['D5',1],['C5',2]]
];
const DEMO_LYRIC_SETS = [
  t => [`Se enciende la ciudad y suena «${t}»`, 'Cada paso en la calle guarda un secreto', 'Una luz que atraviesa la medianoche', 'Y no sé si es un sueño o un recuerdo', 'Dime qué escondes detrás de esa sonrisa', 'Yo sigo el ritmo aunque el mundo se apague', 'Si todo cambia, esta canción permanece', 'Y al final solo queda la melodía'],
  t => [`Bajo la lluvia repito «${t}»`, 'Las luces del barrio se vuelven espejos', 'Guardo tu voz en el bolsillo del abrigo', 'Y el tiempo se detiene en cada esquina', 'Si me preguntas, nunca me fui del todo', 'Cada acorde me lleva de regreso', 'Aunque amanezca, seguiré cantando', 'Hasta que el eco me diga tu nombre'],
  t => [`Cruzo el mar con «${t}» en los auriculares`, 'El horizonte es un pentagrama abierto', 'Cada ola trae una vieja promesa', 'Y yo la leo como quien lee un mapa', 'Si el viento cambia, cambiará la letra', 'Pero el estribillo sabe dónde volver', 'Enciende una luz y deja la puerta abierta', 'Que esta canción también es un hogar']
];
function hashStr(str) { let h = 0; for (const c of str) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
function makeDemoSong(title, artist, seed = hashStr((title + '|' + artist).toLowerCase())) {
  const lines = DEMO_LYRIC_SETS[seed % DEMO_LYRIC_SETS.length](title);
  return prepareSong({ title, artist, demo: true, synth: true, bpm: 84 + (seed % 5) * 4,
    lineData: lines.map((text, i) => ({ text, notes: DEMO_MELODIES[(i + seed) % DEMO_MELODIES.length] })) });
}
SONG_CATALOG['love shot - exo'] = makeDemoSong('Love Shot', 'EXO', 0);

function isPlayableSong(song) { return !!song && !!song.lines && (!!song.events || !!song.audioSrc); }
function getSongLines(node) {
  const song = node && SONG_CATALOG[node.songId];
  if (song && song.lines) return song.lines.map(l => l.text);
  return Array.isArray(node && node.userLyrics) ? node.userLyrics : [];
}
function fmtTime(sec) {
  const t = Math.max(0, Math.floor(sec || 0));
  return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
}

// Detecta consultas sobre una canción (no sobre un artista) y registra la canción si es nueva.
function parseSongQuery(query) {
  const q = query.trim();
  if (/amazing\s*grace/i.test(q)) return { key: 'amazing grace', title: 'Amazing Grace', artist: '' };
  if (/love\s*shot/i.test(q) && /exo/i.test(q)) return { key: 'love shot - exo', title: 'Love Shot', artist: 'EXO' };
  const m = q.match(/(?:significado|letra|sentido|interpretaci[oó]n|canci[oó]n)\s+(?:de\s+)?(?:la\s+)?(?:canci[oó]n\s+)?(.+)$/i);
  if (!m) return null;
  const name = m[1].replace(/[“”"«»¿?¡!]/g, '').trim();
  if (!name || /^(una\s+|la\s+|esta\s+)?canci[oó]n$/i.test(name)) return null;
  if (ARTIST_DB[name.toLowerCase()]) return null;
  const sp = name.match(/^(.+?)\s+(?:de|del|by|-|—)\s+(.+)$/i);
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  const title = cap(sp ? sp[1].trim() : name), artist = sp ? sp[2].trim() : '';
  const key = `song:${title.toLowerCase()}|${artist.toLowerCase()}`;
  if (!SONG_CATALOG[key]) SONG_CATALOG[key] = makeDemoSong(title, artist);
  return { key, title, artist };
}

function openListen(title, artist, service) {
  const q = encodeURIComponent([title, artist].filter(Boolean).join(' '));
  const url = service === 'spotify' ? `https://open.spotify.com/search/${q}` : `https://www.youtube.com/results?search_query=${q}`;
  window.open(url, '_blank', 'noopener');
}

const ENTITY_INFO = {
  'artist:john newton': {
    summary: 'John Newton (1725–1807) fue un marino inglés que, tras años vinculado al comercio de esclavos, se hizo clérigo anglicano y más tarde apoyó la abolición. Escribió la letra de Amazing Grace, publicada en los Olney Hymns (1779), junto con William Cowper.',
    facts: [['Vida', '1725–1807, Inglaterra'], ['Oficio', 'Marino y clérigo anglicano'], ['Obra clave', 'Olney Hymns (1779), con William Cowper']]
  },
  'song:amazing grace': {
    summary: 'Himno cuya letra escribió John Newton, publicado en 1779. Habla de perdón, de estar perdido y ser encontrado, y de recobrar la vista. Es de dominio público y tiene innumerables versiones.',
    facts: [['Autor', 'John Newton'], ['Publicación', '1779, Olney Hymns'], ['Derechos', 'Dominio público']]
  }
};

function songCaptionHTML(song) {
  const name = authorOf(song);
  const parts = [];
  if (name) parts.push(`<span class="entity-link" data-entity="artist" title="Ver información de ${escapeHtml(name)}">${escapeHtml(name)}</span>`);
  if (song.captionExtra) parts.push(escapeHtml(song.captionExtra));
  if (song.demo) parts.push('Audio y letra de muestra');
  return parts.join(' · ');
}


