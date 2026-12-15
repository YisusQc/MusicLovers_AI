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
  const make = (title,artist='') => ({id:'custom:'+norm(title)+'|'+norm(artist),title,artist,genre:'',rhythm:'',mood:'',label:'',video:''});
  const youtube = q => 'https://www.youtube.com/results?search_query='+encodeURIComponent(q);
  const spotify = q => 'https://open.spotify.com/search/'+encodeURIComponent(q);
  const web = q => 'https://www.google.com/search?q='+encodeURIComponent(q);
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
  function focus(node){selectNode(node.id,node.topicKey);state.scale=Math.max(.8,state.scale);applyTransform(false);renderAll(()=>focusCameraOn(node.x-30,node.y-45));}
  function add(parent,kind,props={},record=true){
    if(record)pushHistory();
    const node=createNode({type:'response',subtype:'discovery_'+kind,title:props.title||'Explorar música',topicKey:parent?.topicKey||'exploración musical',parentId:parent?.id||null,treeIndex:parent?parent.treeIndex:state.treeCount++,discoveryRoot:kind==='root'?null:(parent?(parent.discoveryRoot||parent.id):null),...props});
    if(parent)state.edges.push({from:parent.id,to:node.id,style:'vertical'});
    focus(node);return node;
  }
  function start(parentId=null,initial=null,record=true){
    const parent=state.nodes.find(n=>n.id===parentId);
    const source=initial|| (parent?.songId?SONG_CATALOG[parent.songId]:null);
    const song=source?(find(source.title,source.artist)||make(source.title,source.artist)):null;
    return add(parent,'root',{title:'Descubrir canciones similares',track:song?{...song}:null,searchText:'',origin:true},record);
  }
  function fromQuery(q,parentId,record=true){
    const parent=state.nodes.find(n=>n.id===parentId);
    const input=q.replace(/^.*?(?:similares?|parecidas?|semejantes?)\s+(?:a\s+)?/i,'').replace(/^(?:canciones?\s+)?(?:de\s+)?/i,'').trim();
    const found=tracks.find(t=>norm(input).includes(norm(t.title))&&norm(input).includes(norm(t.artist)))||tracks.find(t=>norm(input)===norm(t.title));
    const split=input.match(/^(.+?)\s+(?:de|[-—])\s+(.+)$/i);
    const node=start(parentId,found||(parent?.songId?null:split?make(split[1],split[2]):null),record);if(!node.track&&input&&input!==q){node.searchText=input;renderAll();}return node;
  }
  function isQuery(q){return /(?:canciones?|m[uú]sica|temas?)\s+(?:m[aá]s\s+)?(?:similares?|parecidas?|semejantes?)|descubrir canciones|explorar canciones/i.test(q);}
  const btn=(label,action,value='')=>`<button type="button" class="d-btn" data-d="${action}" data-v="${e(value)}">${e(label)}</button>`;
  const input=(key,label,value='',placeholder='')=>`<label>${e(label)}<input data-field="${key}" value="${e(value)}" placeholder="${e(placeholder)}" autocomplete="off"></label>`;
  const trackTitle=t=>`<strong>${e(t.title)}</strong><small>${e(t.artist||'Artista por identificar')}</small>`;
  const facts=t=>`<dl class="d-facts">${keys.filter(k=>k!=='artist').map(k=>`<dt>${fields[k]}</dt><dd>${e(t[k]||'Por investigar')}</dd>`).join('')}</dl>`;
  const links=(t,compare=false)=>`<div class="d-actions">${btn(compare?'Comparar grabaciones':'Escuchar grabación','listen')}${btn('YouTube','youtube')}${btn('Spotify','spotify')}</div>`;
  function html(n){
    const root=rootOf(n), t=n.track||root.track;let body='';
    if(n.subtype==='discovery_root'){
      body=`<p>Elige una canción que te guste. Explora las características que te interesen sin seguir un orden obligatorio.</p>${input('search','Buscar por título o artista',n.searchText,'Ej. Numb, EXO, Siddhartha')}
      <div class="d-search-results" aria-live="polite"></div><details ${n.track?'':'open'}><summary>¿No aparece? Registrar otra canción</summary>${input('title','Título',n.track?'':n.searchText)}${input('artist','Artista')}${btn('Usar canción','custom')}</details>`;
      if(t)body+=`<section class="d-track">${trackTitle(t)}${facts(t)}${links(t)}<details><summary>Editar características investigadas</summary>${keys.filter(k=>k!=='artist').map(k=>input(k,fields[k],t[k])).join('')}${input('video','Enlace de YouTube',t.video)}${btn('Actualizar ficha','metadata')}</details><h4>¿Qué te gustó?</h4><div class="d-actions">${keys.map(k=>btn(fields[k],'branch',k)).join('')}${btn('Colaboraciones / proyectos','branch','connections')}</div><p class="d-muted">Las características son etiquetas orientativas del catálogo de prueba, no resultados de análisis acústico.</p>${btn('Mi colección','collection')}</section>`;
    }else if(n.subtype==='discovery_branch'){
      const k=n.criterion;const value=k==='connections'?t.artist:t[k];const found=k==='connections'?[]:candidates(t,k);
      body=`<p>Partimos de <b>${e(t.title)}</b>. ${e(value||'Completa este dato en la ficha original o busca candidatos manualmente.')}</p>`;
      if(k==='connections')body+=`<div class="d-list">${(relations[t.artist]||[]).map(x=>`<div class="d-item">${e(x)} ${btn('Investigar','research',x)}</div>`).join('')||'<p>No hay conexiones en el catálogo de prueba.</p>'}</div>`;
      else body+=`<div class="d-list">${found.map(c=>`<div class="d-item">${trackTitle(c)}<small>${e(c[k])}</small>${btn('Explorar candidato','candidate',c.id)}</div>`).join('')||'<p>No hay coincidencias en el catálogo. Puedes buscar fuera o registrar un candidato.</p>'}</div>`;
      body+=`<div class="d-actions">${btn('Buscar en YouTube','researchYT',value||query(t))}${btn('Buscar en Spotify','researchSP',value||query(t))}${btn('Investigar en web','research',value||query(t))}</div><details><summary>Añadir candidato encontrado</summary>${input('title','Título')}${input('artist','Artista')}${input('genre','Género')}${input('rhythm','Ritmo')}${input('mood','Sensación')}${input('label','Disquera')}${input('video','Enlace de YouTube (opcional)')}${btn('Crear nodo candidato','manual')}</details>${btn('Volver a la original','root')}`;
    }else if(n.subtype==='discovery_candidate'){
      const origin=n.original||root.track;
      body=`<div class="d-track">${trackTitle(t)}${facts(t)}${links(t,true)}</div><h4>Comparar con ${e(origin.title)}</h4><div class="d-compare">${['genre','rhythm','mood'].map(k=>`<div><b>${fields[k]}</b><span>${e(origin[k]||'Sin dato')} ↔ ${e(t[k]||'Sin dato')}</span><label><select data-field="judge-${k}"><option value="">Sin evaluar</option>${['Se parece','Es diferente','No estoy seguro'].map(v=>`<option ${n.judgment?.[k]===v?'selected':''}>${v}</option>`).join('')}</select></label></div>`).join('')}</div><label>¿Qué escuchaste?<textarea data-field="notes" rows="2" placeholder="Ej. La batería tiene una intensidad parecida…">${e(n.notes||'')}</textarea></label>${input('list','Nombre de tu lista',n.list||'Mis descubrimientos')}${btn('Guardar en colección','save')}${btn('Explorar desde esta canción','newroot')}${btn('Volver a la original','root')}`;
    }else if(n.subtype==='discovery_collection'){
      body=`<p>Tu colección se conserva en este navegador. Puedes agrupar tus descubrimientos por lista y exportar sus datos y enlaces.</p>${collection.length?Object.entries(collection.reduce((a,x)=>{(a[x.list]??=[]).push(x);return a;},Object.create(null))).map(([name,items])=>`<h4>${e(name)}</h4>${items.map(x=>`<div class="d-item">${trackTitle(x.track)}<small>${e(x.notes||'Sin notas')}</small>${btn('YouTube','savedYT',x.uid)}${btn('Spotify','savedSP',x.uid)}${btn('Explorar','savedRoot',x.uid)}${btn('Quitar','remove',x.uid)}</div>`).join('')}`).join(''):'<p>No has guardado canciones todavía.</p>'}<div class="d-actions">${btn('Exportar colección JSON','export')}${btn('Volver a la original','root')}</div>`;
    }
    return `<div class="node-header"><div><div class="d-kicker">EXPLORACIÓN MUSICAL · TAREA 2</div><h3 class="node-title">${e(n.title)}</h3></div><div class="node-controls"><button type="button" class="mini-btn" onclick="toggleCollapseNode('${n.id}')">${n.collapsed?'↗':'−'}</button></div></div><div class="node-body d-body">${body}</div>`;
  }
  function bind(el,n){
    const box=el.querySelector('.d-body');if(!box)return;const root=rootOf(n),t=n.track||root.track;
    const val=k=>box.querySelector(`[data-field="${k}"]`)?.value.trim()||'';
    box.addEventListener('wheel',ev=>{if(!ev.ctrlKey&&!ev.metaKey)ev.stopPropagation();},{passive:true});
    box.addEventListener('toggle',()=>requestAnimationFrame(()=>{reflowLayout();renderConnections();renderMinimap();}),true);
    box.addEventListener('mousedown',ev=>{if(ev.target.closest('input,select,textarea,summary,button,a'))ev.stopPropagation();});
    box.addEventListener('keydown',ev=>{if(ev.target.closest('input,select,textarea,button,summary'))ev.stopPropagation();});
    box.addEventListener('click',ev=>{if(ev.target.closest('input,select,textarea,summary,a,label'))ev.stopPropagation();});
    const sr=box.querySelector('.d-search-results');
    function results(){if(sr)sr.innerHTML=search(n.searchText||'').slice(0,7).map(x=>btn(`${x.title} · ${x.artist}`,'choose',x.id)).join('')||'<p>Sin coincidencias. Registra la canción debajo.</p>';}
    if(sr){results();box.querySelector('[data-field="search"]').addEventListener('input',ev=>{n.searchText=ev.target.value;results();});}
    box.addEventListener('input',ev=>{const k=ev.target.dataset.field;if(k==='notes')n.notes=ev.target.value;if(k==='list')n.list=ev.target.value;if(k?.startsWith('judge-')){n.judgment??={};n.judgment[k.slice(6)]=ev.target.value;}});
    const readTrack=()=>{const title=val('title'),artist=val('artist');if(!title||!artist){showToast('Escribe título y artista');return null;}const song={...(find(title,artist)||make(title,artist))};for(const k of ['genre','rhythm','mood','label'])if(val(k))song[k]=val(k);if(val('video')){song.video=videoId(val('video'));if(!song.video){showToast('Enlace de YouTube no válido');return null;}}return song;};
    function setOriginal(song){if(!song)return; if(n.track&&n.track.id!==song.id&&state.nodes.some(x=>x.discoveryRoot===n.id)){add(n,'root',{title:'Nueva canción de referencia',track:song,origin:true,searchText:'',discoveryRoot:null});return;}pushHistory();n.track={...song};focus(n);}
    box.addEventListener('click',ev=>{const b=ev.target.closest('button[data-d]');if(!b||state.tool)return;ev.stopPropagation();const v=b.dataset.v;switch(b.dataset.d){
      case 'choose':setOriginal(tracks.find(x=>x.id===v));break;
      case 'custom':setOriginal(readTrack());break;
      case 'metadata':{const raw=val('video'),id=videoId(raw);if(raw&&!id)return showToast('Enlace de YouTube no válido');pushHistory();for(const k of ['genre','rhythm','mood','label'])n.track[k]=val(k);n.track.video=id;focus(n);break;}
      case 'branch':{const existing=state.nodes.find(x=>x.parentId===n.id&&x.criterion===v&&JSON.stringify(x.track)===JSON.stringify(t));if(existing)focus(existing);else add(n,'branch',{title:v==='connections'?'Conexiones musicales':'Explorar por '+fields[v].toLowerCase(),criterion:v,track:{...t}});break;}
      case 'candidate':case 'manual':{const song=b.dataset.d==='candidate'?tracks.find(x=>x.id===v):readTrack();if(!song)return;const old=state.nodes.find(x=>x.parentId===n.id&&x.track?.id===song.id&&x.subtype==='discovery_candidate');if(old)focus(old);else add(n,'candidate',{title:song.title,track:{...song},original:{...t},judgment:{},notes:''});break;}
      case 'listen':player(t,n.subtype==='discovery_candidate'?n.original:null);break;
      case 'youtube':open(youtube(query(t)));break;case 'spotify':open(spotify(query(t)));break;
      case 'research':open(web(v));break;case 'researchYT':open(youtube(v));break;case 'researchSP':open(spotify(v));break;
      case 'root':focus(root);break;
      case 'collection':{const old=state.nodes.find(x=>x.parentId===n.id&&x.subtype==='discovery_collection');if(old)focus(old);else add(n,'collection',{title:'Mi colección musical'});break;}
      case 'newroot':add(n,'root',{title:'Descubrir canciones desde '+t.title,track:{...t},origin:true,discoveryRoot:null});break;
      case 'save':{const list=val('list')||'Mis descubrimientos',uid=list+'|'+t.id;const item={uid,list,track:{...t},original:n.original,judgment:n.judgment||{},notes:val('notes'),youtube:youtube(query(t)),spotify:spotify(query(t))};collection=collection.filter(x=>x.uid!==uid);collection.push(item);const persisted=store();renderAll();showToast(persisted?'Canción guardada en '+list:'Canción guardada durante esta sesión');break;}
      case 'export':download('coleccion-musical.json',collection);break;
      case 'remove':collection=collection.filter(x=>x.uid!==v);store();focus(n);break;
      case 'savedYT':case 'savedSP':case 'savedRoot':{const item=collection.find(x=>x.uid===v);if(!item)return;if(b.dataset.d==='savedRoot')add(n,'root',{title:'Descubrir canciones desde '+item.track.title,track:{...item.track},origin:true,discoveryRoot:null});else open((b.dataset.d==='savedYT'?youtube:spotify)(query(item.track)));break;}
    }});
  }
  function player(candidate,original){
    const d=document.createElement('dialog');d.className='discovery-player';const list=original?[original,candidate]:[candidate];let active=0;
    d.innerHTML=`<header><h2>${original?'Comparar grabaciones':'Escuchar canción'}</h2><button type="button" data-close> Cerrar × </button></header><p>Escucha, pausa o adelanta la grabación con sus controles. Alterna canciones para comparar ritmo y sensación. Si el video no permite incrustación, abre el recurso original.</p><div class="d-actions">${list.map((t,i)=>`<button type="button" class="d-btn" data-slot="${i}">${e(t.title)}</button>`).join('')}</div><div class="d-player-content"></div>`;
    const panel=d.querySelector('.d-player-content');
    function render(){const t=list[active];d.querySelectorAll('[data-slot]').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===active)));panel.innerHTML=`<h3>${e(query(t))}</h3><div class="d-player-video"></div><div class="d-actions">${btn('Buscar en YouTube','yt')}${btn('Abrir Spotify','sp')}</div>${input('embed','Pegar enlace de video de YouTube',t.video)}${btn('Cargar video','load')}<small>Al alternar, se detiene el video anterior. La plataforma puede exigir conexión o restringir la reproducción.</small>`;if(t.video)embed(t.video);}
    function embed(id){const area=panel.querySelector('.d-player-video');area.replaceChildren();const frame=document.createElement('iframe');frame.src='https://www.youtube-nocookie.com/embed/'+id;frame.title='Grabación de '+list[active].title;frame.allow='encrypted-media; picture-in-picture; fullscreen';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';area.append(frame);}
    d.addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;if(b.hasAttribute('data-close'))d.close();if(b.hasAttribute('data-slot')){active=Number(b.dataset.slot);render();}if(b.dataset.d==='yt')open(youtube(query(list[active])));if(b.dataset.d==='sp')open(spotify(query(list[active])));if(b.dataset.d==='load'){const id=videoId(panel.querySelector('[data-field="embed"]').value);if(id)embed(id);else showToast('Enlace de YouTube no válido');}});
    d.addEventListener('close',()=>d.remove());document.body.append(d);stopSong();render();d.showModal();
  }
  return {html,bind,start,fromQuery,isQuery,search,candidates,videoId,find};
})();
