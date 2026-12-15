/* Tarea 2: exploración musical por nodos. Catálogo editorial de demostración, no IA. */
const Discovery = (() => {
  'use strict';
  const tracks = [
    ['numb','Numb','Linkin Park','Rock alternativo','Intenso, medio','Melancólico','Warner Records','kXYiU_JCYtU'],
    ['end','In the End','Linkin Park','Rock alternativo','Intenso, medio','Melancólico','Warner Records','eVTXPUF4Oz4'],
    ['crawling','Crawling','Linkin Park','Rock alternativo','Intenso, medio','Melancólico','Warner Records','Gd9OhYroLN0'],
    ['bring','Bring Me to Life','Evanescence','Rock alternativo','Intenso, medio','Melancólico','Wind-up Records','3YxaaGgTQYM'],
    ['immortal','My Immortal','Evanescence','Rock alternativo','Suave, lento','Melancólico','Wind-up Records','5anLPw0Efmo'],
    ['misery','Misery Business','Paramore','Pop punk / rock alternativo','Intenso, rápido','Enérgico','Fueled by Ramen','aCyGvGEtOwc'],
    ['still','Still Into You','Paramore','Pop punk / rock alternativo','Intenso, rápido','Enérgico','Fueled by Ramen','OblL026SvD4'],
    ['love','Love Shot','EXO','K-pop / dance pop','Bailable, medio','Sensual','SM Entertainment','pSudEWBAYRE'],
    ['tempo','Tempo','EXO','K-pop / dance pop','Bailable, medio','Enérgico','SM Entertainment','iwd8N6K-sLk'],
    ['eve','The Eve','EXO','K-pop / dance pop','Bailable, medio','Sensual','SM Entertainment',''],
    ['move','MOVE','TAEMIN','K-pop / dance pop','Bailable, medio','Sensual','SM Entertainment','rcEyUNeZqmY'],
    ['monster','Monster','EXO','K-pop / dance pop','Intenso, medio','Enérgico','SM Entertainment','KSH-FVVtTf0'],
    ['zero','00:00','Siddhartha','Indie rock latino','Suave, medio','Nostálgico','',''],
    ['unicos','Únicos','Siddhartha','Indie rock latino','Suave, medio','Nostálgico','',''],
    ['labios','Labios rotos','Zoé','Indie rock latino','Suave, medio','Nostálgico','',''],
    ['luna','Luna','Zoé','Indie rock latino','Suave, lento','Melancólico','',''],
    ['amazing','Amazing Grace','Tradicional / John Newton','Himno','Suave, lento','Reflexivo','',''],
    ['abide','Abide with Me','Tradicional / Henry Francis Lyte','Himno','Suave, lento','Reflexivo','',''],
    ['how','How Great Thou Art','Himno tradicional','Himno','Suave, medio','Reflexivo','','']
  ].map(([id,title,artist,genre,rhythm,mood,label,video])=>({id,title,artist,genre,rhythm,mood,label,video}));
  const relations = {
    'Linkin Park': ['Fort Minor (proyecto de Mike Shinoda)','Dead by Sunrise (proyecto de Chester Bennington)','Jay-Z (colaboración: Collision Course)'],
    'Evanescence': ['We Are the Fallen (proyecto con exintegrantes)'],
    'Paramore': ['HalfNoise (proyecto de Zac Farro)'],
    'Siddhartha': ['Zoé (banda en la que fue baterista)'],
    'Zoé': ['Siddhartha (exintegrante)'],
    'EXO': ['EXO-CBX (subunidad)','EXO-SC (subunidad)']
  };
  const norm = s => String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const e = s => escapeHtml(String(s??''));
  const fields = {genre:'Género',rhythm:'Ritmo',mood:'Sensación',artist:'Artista',label:'Disquera'};
  const keys = Object.keys(fields);
  const find = (title,artist='') => tracks.find(t=>norm(t.title)===norm(title)&&(!artist||norm(t.artist)===norm(artist))) || (!artist?tracks.find(t=>norm(t.title)===norm(title)):null);
  const search = query => {const q=norm(query);return tracks.filter(t=>norm([t.title,t.artist,t.genre].join(' ')).includes(q));};
  const youtube = q => 'https://www.youtube.com/results?search_query='+encodeURIComponent(q);
  const spotify = q => 'https://open.spotify.com/search/'+encodeURIComponent(q);
  const query = t => [t.title,t.artist].filter(Boolean).join(' ');
  const open = url => window.open(url,'_blank','noopener,noreferrer');
  function videoId(input) {
    input=String(input||'').trim(); if(/^[\w-]{11}$/.test(input))return input;
    try {const u=new URL(input); if(u.protocol!=='https:'&&u.protocol!=='http:')return '';let id='';if(u.hostname==='youtu.be')id=u.pathname.split('/')[1];else if(['youtube.com','www.youtube.com','m.youtube.com','www.youtube-nocookie.com'].includes(u.hostname))id=u.searchParams.get('v')||u.pathname.match(/^\/(?:embed|shorts)\/([\w-]{11})/)?.[1];return /^[\w-]{11}$/.test(id||'')?id:'';}catch{return '';}
  }
  function similar(a,b,key) {
    if(a.id===b.id||!a[key]||!b[key])return false;
    if(key==='genre')return norm(a.genre).split('/').some(g=>norm(b.genre).split('/').map(h=>h.trim()).includes(g.trim()));
    if(key==='rhythm')return norm(a.rhythm).split(',').some(g=>norm(b.rhythm).split(',').some(h=>h.trim()===g.trim()));
    return norm(a[key])===norm(b[key]);
  }
  const candidates=(t,key)=>tracks.filter(c=>similar(t,c,key)).sort((a,b)=>keys.filter(k=>similar(t,b,k)).length-keys.filter(k=>similar(t,a,k)).length);
  const collectionKey='musiclovers.discovery.collection.v1';
  let collection=[];
  try {const value=JSON.parse(localStorage.getItem(collectionKey)||'[]');if(Array.isArray(value))collection=value.filter(x=>x&&x.track&&x.track.id&&typeof x.list==='string');}catch{}
  function store(){try{localStorage.setItem(collectionKey,JSON.stringify(collection));return true;}catch{showToast('Guardado solo en memoria: almacenamiento local no disponible');return false;}}
  function download(name,data){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  function rootOf(node){return state.nodes.find(n=>n.id===node.discoveryRoot)||node;}
  function focus(node){node.collapsed=false;selectNode(node.id,node.topicKey);state.scale=Math.max(.8,state.scale);applyTransform(false);renderAll(()=>focusCameraOn(node.x-30,node.y-45));}
  function add(parent,kind,props={},record=true){
    if(record)pushHistory();
    const node=createNode({type:'response',subtype:'discovery_'+kind,title:props.title||'Explorar música',topicKey:parent?.topicKey||'love shot - exo',parentId:parent?.id||null,treeIndex:parent?parent.treeIndex:state.treeCount++,discoveryRoot:kind==='root'?null:(parent?(parent.discoveryRoot||parent.id):null),...props});
    if(parent)state.edges.push({from:parent.id,to:node.id,style:'vertical'});
    focus(node);return node;
  }
  // An arbitrary search still offers a useful set of predefined suggestions.
  const suggestions = q => {
    const hits = search(q);
    return hits.length ? hits : tracks.slice(0, 7);
  };
  function trackFor(node) {
    const visited = new Set();
    while (node && !visited.has(node.id)) {
      visited.add(node.id);
      if (node.track) return node.track;
      const song = node.songId && SONG_CATALOG[node.songId];
      if (song) return find(song.title,song.author||song.artist) ||
        tracks.find(t=>norm(t.title)===norm(song.title)) ||
        {...tracks[0],id:'demo:'+node.songId,title:song.title,artist:song.author||song.artist||'Artista de muestra',label:'',video:''};
      node=state.nodes.find(n=>n.id===node.parentId);
    }
    return null;
  }
  function start(parentId=null,initial=null,record=true){
    const parent=state.nodes.find(n=>n.id===parentId);
    const song=initial||trackFor(parent);
    return add(parent,'root',{title:'Descubrir canciones similares',track:song?{...song}:null,searchText:'',origin:true},record);
  }
  function fromQuery(q,parentId,record=true){
    const parent=state.nodes.find(n=>n.id===parentId);
    const normal=norm(q);
    const found=tracks.find(t=>normal.includes(norm(t.title))&&normal.includes(norm(t.artist)))||
      tracks.find(t=>norm(t.title).length>=4&&normal.includes(norm(t.title)))||
      tracks.find(t=>normal.includes(norm(t.artist))||normal.includes(norm(t.genre)));
    const input=q.replace(/^.*?(?:similares?|parecidas?|semejantes?)\s+(?:a\s+)?/i,'').trim();
    return start(parentId,found||trackFor(parent)||(input!==q&&input?suggestions(input)[0]:null),record);
  }
  function isQuery(q){return /(?:canciones?|m[uú]sica|temas?)\s+(?:m[aá]s\s+)?(?:similares?|parecidas?|semejantes?)|(?:descubrir|explorar|recomendar|recomi[eé]nda\w*|buscar)\s+(?:m[aá]s\s+)?(?:canciones|m[uú]sica|temas)|(?:canciones|temas|m[uú]sica)\s+(?:con|del|de ese|de este)\s+(?:el\s+)?(?:mismo\s+)?(?:ritmo|g[eé]nero)/i.test(q);}
  const btn=(label,action,value='')=>`<button type="button" class="d-btn" data-d="${action}" data-v="${e(value)}">${e(label)}</button>`;
  const trackTitle=t=>`<strong>${e(t.title)}</strong><small>${e(t.artist)}</small>`;
  const facts=t=>`<p class="d-factline"><b>${e(t.genre)}</b> · ${e(t.rhythm)}<br>${e(t.mood)}${t.label?' · '+e(t.label):''}</p>`;
  const links=()=>`<div class="d-actions">${btn('▶ Escuchar canción','listen')}${btn('YouTube','youtube')}${btn('Spotify','spotify')}</div>`;
  function comparison(origin,t){
    return ['genre','rhythm','mood'].map(k=>{
      const same=similar(origin,t,k);
      return `<div class="d-comparison-row"><b>${fields[k]}</b><span>${e(origin[k]||'—')}</span><span>${e(t[k]||'—')}</span><small class="${same?'d-similar':''}">${same?'En común':'Contraste'}</small></div>`;
    }).join('');
  }
  function html(n){
    const root=rootOf(n),t=n.track||root.track;let body='';
    if(n.subtype==='discovery_root'){
      if(t)body=`<section class="d-track">${trackTitle(t)}${facts(t)}${links()}</section>
        <h4>Más música como esta</h4><div class="d-aspects">${keys.filter(k=>t[k]).map(k=>btn(t[k],'branch',k)).join('')}${btn('Colaboraciones y proyectos','branch','connections')}</div>
        <div class="d-actions d-secondary">${btn('Cambiar canción','change')}${btn('Mi colección','collection')}</div>`;
      if(!t||n.choosing)body+=`<form class="d-search"><input data-field="search" aria-label="Buscar canción o artista" placeholder="Buscar canción o artista" autocomplete="off" value="${e(n.searchText||'')}"><button type="submit" class="d-btn">Buscar</button></form><div class="d-search-results" aria-live="polite"></div>`;
    }else if(n.subtype==='discovery_branch'){
      const k=n.criterion,value=k==='connections'?t.artist:t[k];
      const matched=k==='connections'?tracks.filter(c=>c.id!==t.id&&c.artist===t.artist):candidates(t,k);
      const found=matched.length?matched:tracks.filter(c=>c.id!==t.id).slice(0,4);
      body=`<p class="d-context">Desde <b>${e(t.title)}</b> · ${e(value||t.genre)}</p>`;
      if(k==='connections'&&relations[t.artist]?.length)body+=`<p>${e(relations[t.artist].join(' · '))}</p>`;
      body+=`<div class="d-list">${found.map(c=>`<div class="d-item d-result"><div>${trackTitle(c)}<small>${e(k==='rhythm'?c.genre:c[k]||c.genre)} · ${e(c.rhythm)}</small></div>${btn('Explorar','candidate',c.id)}</div>`).join('')}</div>
        <div class="d-actions d-secondary">${btn('Volver a la canción','root')}${btn('YouTube','researchYT',value||query(t))}${btn('Spotify','researchSP',value||query(t))}</div>`;
    }else if(n.subtype==='discovery_candidate'){
      const origin=n.original||root.track||t;
      const same=['genre','rhythm','mood'].filter(k=>similar(origin,t,k)).map(k=>fields[k].toLowerCase());
      const saved=collection.some(x=>x.track.id===t.id);
      body=`<div class="d-track"><small>${e(t.artist)}</small>${facts(t)}${links()}</div>
        <section class="d-comparison"><h4>En relación con ${e(origin.title)}</h4>
        <p>${same.length?'Comparten '+e(same.join(', '))+'.':'Ofrece un contraste de estilo y sensación.'}</p>
        <div class="d-comparison-row d-comparison-header"><span></span><b>${e(origin.title)}</b><b>${e(t.title)}</b><span></span></div>
        ${comparison(origin,t)}
        <div class="d-actions">${btn('▶ Escuchar '+origin.title,'listen-original')}</div></section>
        <div class="d-actions">${btn(saved?'✓ En mi colección':'♡ Guardar canción','save')}${btn('Descubrir desde aquí','newroot')}${btn('Mi colección','collection')}</div>
        ${n.notes?'<p class="d-note">'+e(n.notes)+'</p>':''}
        ${n.editingNote?`<form class="d-note-form"><textarea data-field="notes" rows="2" aria-label="Nota" placeholder="Tu impresión de la canción…">${e(n.notes||'')}</textarea><button class="d-btn" type="submit">Guardar nota</button></form>`:btn(n.notes?'Editar nota':'Añadir nota','note')}`;
    }else if(n.subtype==='discovery_collection'){
      body=`${collection.length?Object.entries(collection.reduce((a,x)=>{(a[x.list]??=[]).push(x);return a;},Object.create(null))).map(([name,items])=>`<h4>${e(name)}</h4>${items.map(x=>`<div class="d-item">${trackTitle(x.track)}${x.notes?'<small>'+e(x.notes)+'</small>':''}<div class="d-actions">${btn('▶ Escuchar','savedListen',x.uid)}${btn('YouTube','savedYT',x.uid)}${btn('Spotify','savedSP',x.uid)}${btn('Explorar','savedRoot',x.uid)}${btn('Quitar','remove',x.uid)}</div></div>`).join('')}`).join(''):'<p>Aún no hay canciones guardadas.</p>'}<div class="d-actions">${btn('Exportar colección JSON','export')}${btn('Volver','root')}</div>`;
    }
    return `<div class="node-header"><h3 class="node-title">${e(n.title)}</h3><div class="node-controls"><button type="button" class="mini-btn" onclick="toggleCollapseNode('${n.id}')">${n.collapsed?'↗':'−'}</button></div></div><div class="node-body d-body">${body}</div>`;
  }
  // Reuse normal lyric nodes, audio engine and verse highlighting.
  function listen(parent,track,autoplay=true){
    if(!track)return;
    const songId=resolveSong(track.title,track.artist||'');
    let node=state.nodes.find(x=>x.parentId===parent.id&&x.subtype==='song_lyrics'&&x.songId===songId);
    if(!node){
      pushHistory();
      node=createNode({type:'response',subtype:'song_lyrics',songId,topicKey:parent.topicKey,treeIndex:parent.treeIndex,parentId:parent.id,title:track.title,selectedVerse:-1,track:{...track}});
      state.edges.push({from:parent.id,to:node.id,style:'vertical'});
    }
    node.collapsed=false;node.queryFlipped=false;
    focus(node);
    if(autoplay){
      if(songPlayer.nodeId!==node.id||!songPlayer.started)startSong(node.id);
      else if(!songPlayer.playing)toggleSong(node.id);
    }
    return node;
  }
  function bind(el,n){
    const box=el.querySelector('.d-body');if(!box)return;const root=rootOf(n),t=n.track||root.track;
    box.addEventListener('wheel',ev=>{if(!ev.ctrlKey&&!ev.metaKey)ev.stopPropagation();},{passive:true});
    const sr=box.querySelector('.d-search-results'),searchForm=box.querySelector('.d-search');
    const setOriginal=song=>{
      if(!song)return;
      if(n.track&&n.track.id!==song.id&&state.nodes.some(x=>x.parentId===n.id)){
        add(n,'root',{title:'Descubrir canciones similares',track:{...song},origin:true,searchText:'',discoveryRoot:null});return;
      }
      pushHistory();n.track={...song};n.choosing=false;n.searchText='';focus(n);
    };
    if(sr){
      const input=searchForm.querySelector('input');
      const results=()=>{sr.innerHTML=suggestions(input.value).slice(0,7).map(x=>`<div class="d-result d-item"><div>${trackTitle(x)}</div>${btn('Elegir','choose',x.id)}</div>`).join('');};
      results();
      input.addEventListener('input',()=>{n.searchText=input.value;results();});
      searchForm.addEventListener('submit',ev=>{ev.preventDefault();ev.stopPropagation();if(!state.tool)setOriginal(suggestions(input.value)[0]);});
    }
    const noteForm=box.querySelector('.d-note-form');
    if(noteForm){
      const ta=noteForm.querySelector('textarea');
      ta.addEventListener('input',()=>{n.noteDraft=ta.value;});
      if(n.noteDraft!==undefined)ta.value=n.noteDraft;
      noteForm.addEventListener('submit',ev=>{
        ev.preventDefault();ev.stopPropagation();if(state.tool)return;
        pushHistory();n.notes=ta.value.trim();n.editingNote=false;delete n.noteDraft;
        const item=collection.find(x=>x.track.id===t.id);if(item){item.notes=n.notes;store();}
        focus(n);
      });
    }
    box.addEventListener('click',ev=>{
      const b=ev.target.closest('button[data-d]');if(!b||state.tool)return;ev.stopPropagation();const v=b.dataset.v;
      switch(b.dataset.d){
        case 'choose':setOriginal(tracks.find(x=>x.id===v));break;
        case 'change':n.choosing=!n.choosing;focus(n);break;
        case 'branch':{const existing=state.nodes.find(x=>x.parentId===n.id&&x.criterion===v&&x.track?.id===t.id);if(existing)focus(existing);else add(n,'branch',{title:v==='connections'?'Conexiones musicales':t[v],criterion:v,track:{...t}});break;}
        case 'candidate':{const song=tracks.find(x=>x.id===v);if(!song)return;const old=state.nodes.find(x=>x.parentId===n.id&&x.track?.id===song.id&&x.subtype==='discovery_candidate');if(old)focus(old);else add(n,'candidate',{title:song.title,track:{...song},original:{...t},notes:''});break;}
        case 'listen':listen(n,t);break;
        case 'listen-original':listen(n,n.original||root.track);break;
        case 'youtube':open(youtube(query(t)));break;case 'spotify':open(spotify(query(t)));break;
        case 'researchYT':open(youtube(v));break;case 'researchSP':open(spotify(v));break;
        case 'root':focus(root);break;
        case 'collection':{const old=state.nodes.find(x=>x.parentId===n.id&&x.subtype==='discovery_collection');if(old)focus(old);else add(n,'collection',{title:'Mi colección musical'});break;}
        case 'newroot':start(n.id,t);break;
        case 'note':n.editingNote=!n.editingNote;focus(n);break;
        case 'save':{
          if(collection.some(x=>x.track.id===t.id)){showToast('La canción ya está en tu colección');break;}
          const list='Mis descubrimientos',uid=list+'|'+t.id;
          collection.push({uid,list,track:{...t},original:n.original,notes:n.notes||'',youtube:youtube(query(t)),spotify:spotify(query(t))});
          const persisted=store();renderAll();showToast(persisted?'Canción guardada':'Canción guardada durante esta sesión');break;
        }
        case 'export':download('coleccion-musical.json',collection);break;
        case 'remove':collection=collection.filter(x=>x.uid!==v);store();focus(n);break;
        case 'savedYT':case 'savedSP':case 'savedRoot':case 'savedListen':{
          const item=collection.find(x=>x.uid===v);if(!item)return;
          if(b.dataset.d==='savedRoot')start(n.id,item.track);
          else if(b.dataset.d==='savedListen')listen(n,item.track);
          else open((b.dataset.d==='savedYT'?youtube:spotify)(query(item.track)));break;
        }
      }
    });
  }
  return {html,bind,start,fromQuery,isQuery,search,candidates,videoId,find,suggestions,trackFor,listen,comparison};
})();
