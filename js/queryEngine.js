/* Motor local de consultas en lenguaje natural. Reglas de intención y catálogo,
 * sin red ni modelo externo. El mismo plan se usa al crear o regenerar un nodo. */
const MusicalQuery = (() => {
  'use strict';
  const normalize = value => String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const contains = (q, phrase) => !!normalize(phrase) && (' '+q+' ').includes(' '+normalize(phrase)+' ');
  const byId = id => state.nodes.find(n=>n.id===id);
  const copy = value => value ? JSON.parse(JSON.stringify(value)) : null;
  function catalog() {
    const tracks=Discovery.catalog();
    // Include additional titles already available in the artist cards.
    for(const db of Object.values(ARTIST_DB)){
      const template=tracks.find(t=>normalize(t.artist)===normalize(db.topic));
      if(!template)continue;
      for(const row of db.topSongs||[]){
        if(!tracks.some(t=>normalize(t.title)===normalize(row.song)&&normalize(t.artist)===normalize(db.topic)))
          tracks.push({...template,id:'extra:'+normalize(db.topic)+'|'+normalize(row.song),title:row.song,artist:db.topic,video:''});
      }
    }
    return tracks;
  }
  function mentionedTracks(q, tracks) {
    return tracks.filter(t=>{
      if(!contains(q,t.title))return false;
      // Ambiguous words also used as musical features: do not treat them as titles accidentally.
      if(normalize(t.title)==='tempo' && q!=='tempo' && !contains(q,t.artist) &&
        !/\b(?:letra|cancion|tema|significado|escuchar|reproducir) (?:de |la |de la )?tempo\b/.test(q))return false;
      return true;
    }).sort((a,b)=>q.indexOf(normalize(a.title))-q.indexOf(normalize(b.title))||b.title.length-a.title.length);
  }
  function artistNames(tracks){
    return [...new Set([...Object.values(ARTIST_DB).map(d=>d.topic),...tracks.map(t=>t.artist)])]
      .filter(Boolean).sort((a,b)=>b.length-a.length);
  }
  function contextOf(parent){
    const visited=new Set();
    let node=parent,artist='',track=null,quote=null,entity=null;
    while(node&&!visited.has(node.id)){
      visited.add(node.id);
      if(!quote&&node.subtype==='song_fragment')quote=node;
      if(!entity&&node.subtype==='song_entity')entity=node;
      if(!artist&&node.artistContext)artist=node.artistContext;
      if(!artist&&node.type==='member')artist=ARTIST_DB[node.topicKey]?.topic||'';
      if(!track&&node.track)track=node.track;
      if(!track&&node.songId)track=Discovery.trackFor(node);
      if(!artist&&track)artist=track.artist;
      if(!artist&&node.topicKey!==SONG_TOPIC_KEY)artist=ARTIST_DB[node.topicKey]?.topic||'';
      // An explicit artist result supersedes an older song in its ancestors.
      if(node.artistContext&&node.subtype!=='song_detail'&&!node.track&&!node.songId)break;
      node=byId(node.parentId);
    }
    return {track,artist,quote,entity};
  }
  function topicFor(artist){
    const known=Object.keys(ARTIST_DB).find(k=>normalize(ARTIST_DB[k].topic)===normalize(artist));
    if(known)return known;
    const key=buildCustomArtistEntry(artist||'Linkin Park');
    const tracks=Discovery.catalog().filter(t=>normalize(t.artist)===normalize(artist));
    if(tracks.length)ARTIST_DB[key].topSongs=tracks.map((t,i)=>({rank:String(i+1),song:t.title,album:'Catálogo de muestra',streams:'—'}));
    return key;
  }
  function lyricPlan(track,autoplay=false,extra={}){
    const songId=resolveSong(track.title,track.artist||'');
    return {props:{type:'response',subtype:'song_lyrics',topicKey:SONG_TOPIC_KEY,songId,track:copy(track),title:track.title+(track.artist?' — '+track.artist:''),selectedVerse:-1,...extra},autoplay};
  }
  function artistPlan(artist,subtype){
    const topicKey=topicFor(artist), db=ARTIST_DB[topicKey];
    const names={history:'Historia de ',top:'Canciones destacadas de ',albums:'Álbumes de ',members:'Integrantes de ',current:'Etapa reciente de '};
    return {props:{type:'response',subtype,topicKey,artistContext:db.topic,title:names[subtype]+db.topic}};
  }
  const genreWords=['rock alternativo','rock','pop punk','indie rock latino','indie','k pop','dance pop','pop','himno','himnos'];
  const rhythmWords=['intenso','intensa','intensas','intensos','rapido','rapida','rapidas','rapidos','lento','lenta','lentas','lentos','suave','suaves','tranquilo','tranquila','bailable','bailables','medio'];
  const moodWords=['melancolico','melancolica','melancolicas','nostalgico','nostalgica','nostalgicas','energetico','energetica','energeticas','reflexivo','reflexiva','sensual','triste','tristes','alegre'];
  const aliases={intensas:'intenso',intensos:'intenso',rapidas:'rapido',rapidos:'rapido',lentas:'lento',lentos:'lento',suaves:'suave',tranquilo:'suave',tranquila:'suave',bailables:'bailable',melancolicas:'melancolico',nostalgicas:'nostalgico',energeticas:'energetico',tristes:'melancolico',intensa:'intenso',rapida:'rapido',lenta:'lento',melancolica:'melancolico',nostalgica:'nostalgico',energetica:'energetico',reflexiva:'reflexivo',triste:'melancolico',alegre:'energetico',himnos:'himno'};
  function explicitTerms(q,words){
    const matches=words.filter(w=>contains(q,w));
    return [...new Set(matches.filter(w=>!matches.some(other=>other!==w&&contains(other,w))).map(w=>aliases[w]||w))];
  }
  function features(q){
    const genre=explicitTerms(q,genreWords),rhythm=explicitTerms(q,rhythmWords),mood=explicitTerms(q,moodWords);
    const connections=/\b(?:colaboracion\w*|proyectos? (?:musicales|paralelos)|subunidades|bandas? relacionadas)\b/.test(q);
    const criterion=connections?'connections':/\b(?:disquera|sello discografico)\b/.test(q)?'label':
      /\b(?:mismo artista|misma banda|mismo grupo|este artista|ese artista|esta banda|ese grupo)\b/.test(q)?'artist':
      /\b(?:ritmo|tempo|pulso|velocidad)\b/.test(q)||rhythm.length?'rhythm':
      /\b(?:sensacion|emocion|estado de animo|ambiente)\b/.test(q)||mood.length?'mood':'genre';
    return {genre,rhythm,mood,criterion};
  }
  function isExploration(q,ctx){
    const list=/\b(?:canciones|temas|musica|otras canciones|mas canciones|musica nueva)\b/.test(q);
    const relative=/\b(?:similares?|parecid[oa]s?|parecen|semejantes?|mismo genero|mismo ritmo|misma sensacion)\b/.test(q);
    const recommend=/\b(?:recomiend\w*|recomend\w*|suger\w*)\b/.test(q);
    const seek=/\b(?:descubr\w*|explor\w*|buscar|encuentr\w*|conocer|escuchar|genero|ritmo|tempo|rock|pop|indie|himnos?|bailable|rapidas?|lentas?|intensas?|suaves?|nostalgicas?|melancolicas?|sensacion)\b/.test(q);
    const interpretation=/\b(?:verso|fragmento|interpretacion|metafora|explicacion|significado)\b/.test(q);
    return list&&(relative||recommend||seek||/\b(?:otras|mas)\b/.test(q))
      || !!ctx.track&&!interpretation&&(relative||recommend)
      || !!ctx.track&&/^(?:por |del mismo |con el mismo )?(?:ritmo|genero|sensacion|disquera)(?: parecido| similar)?$/.test(q);
  }
  function recommend(q,ctx,refs,artist,tracks){
    const f=features(q);
    const ref=refs[0]||ctx.track||null;
    const constrained=f.genre.length||f.rhythm.length||f.mood.length;
    if(artist&&!ref&&!constrained&&f.criterion==='genre')f.criterion='artist';
    const matchTerms=(t,k)=>!f[k].length||f[k].some(v=>contains(normalize(t[k]),v));
    let results=tracks.filter(t=>t.id!==ref?.id&&matchTerms(t,'genre')&&matchTerms(t,'rhythm')&&matchTerms(t,'mood'));
    if(ref&&/\b(?:mismo genero|genero similar|genero parecido)\b/.test(q)&&!f.genre.length)results=results.filter(t=>Discovery.similar(ref,t,'genre'));
    if(ref&&/\b(?:mismo ritmo|ritmo similar|ritmo parecido)\b/.test(q)&&!f.rhythm.length)results=results.filter(t=>Discovery.similar(ref,t,'rhythm'));
    let connectionText='';
    if(f.criterion==='connections'){
      const name=artist||ref?.artist||ctx.artist;
      connectionText=Discovery.connections(name).join(' · ');
      results=results.filter(t=>normalize(t.artist)===normalize(name));
    }else if(artist&&!refs.length&&!/\b(?:similares?|parecid[oa]s?|parecen|semejantes?)\b/.test(q)){
      results=results.filter(t=>normalize(t.artist)===normalize(artist));
    }else if(ref&&!constrained){
      results=results.filter(t=>Discovery.similar(ref,t,f.criterion));
    }
    const score=t=>ref?['genre','rhythm','mood','label','artist'].filter(k=>Discovery.similar(ref,t,k)).length:0;
    results.sort((a,b)=>score(b)-score(a));
    const fallback=!results.length;
    if(fallback)results=tracks.filter(t=>t.id!==ref?.id).sort((a,b)=>score(b)-score(a));
    const fieldNames={genre:'género',rhythm:'ritmo',mood:'sensación',artist:'artista',label:'disquera',connections:'conexiones musicales'};
    const terms=[...f.genre,...f.rhythm,...f.mood];
    const filterText=terms.length?'Características: '+terms.join(', '):ref?'Referencia: '+ref.title+' · '+fieldNames[f.criterion]:artist?'Artista: '+artist:'Selección del catálogo musical';
    return {props:{type:'response',subtype:'discovery_branch',topicKey:SONG_TOPIC_KEY,title:f.criterion==='connections'?'Conexiones musicales':'Canciones por '+fieldNames[f.criterion],track:copy(ref),results:results.slice(0,8),criterion:f.criterion,filterText,connectionText,fallback,artistContext:artist||ref?.artist||ctx.artist}};
  }
  function plan(raw,parent=null,old=null){
    const q=normalize(raw),tracks=catalog(),ctx=contextOf(parent||old);
    const refs=mentionedTracks(q,tracks), selected=refs[0]||null;
    const artist=artistNames(tracks).find(name=>contains(q,name))||'';
    const targetArtist=artist||selected?.artist||ctx.artist||'Linkin Park';
    const track=selected||ctx.track;
    const explicitTarget=!!(selected||artist);
    const top=/\b(?:top|exitos|exitosas|exitosos|famosas|populares|conocidas|escuchadas|destacadas|mejores canciones|ranking)\b/.test(q);
    const albums=/\b(?:albumes|discos|discografia|album mas exitoso|album debut)\b/.test(q);
    const members=/\b(?:integrantes?|miembros?|vocalista|guitarrista|baterista|quienes son|componentes)\b/.test(q);
    const current=/\b(?:actual|actualidad|reciente|recientes|hoy|ultimos anos|ahora)\b/.test(q);
    const history=/\b(?:historia|trayectoria|biografia|fundacion|origen del grupo|origen de la banda)\b/.test(q);
    const listening=/\b(?:escuchar|escucha|reproducir|reproduce|oir|ponme|pon)\b/.test(q);
    const lyrics=/\b(?:letra|lyrics|versos|estrofas)\b/.test(q);
    const meaning=/\b(?:significado|significa|interpretacion|sentido|de que trata|mensaje)\b/.test(q);
    const compare=/\b(?:compar\w*|diferencias?|se parece|similitudes?|en comun)\b/.test(q);
    const explain=/\b(?:que es|que significa|como funciona|que genero|que ritmo|cual es el ritmo|por que|explica\w*|significado)\b/.test(q);
    if(/\b(?:mi coleccion|canciones guardadas|mis descubrimientos)\b/.test(q))
      return {props:{type:'response',subtype:'discovery_collection',title:'Mi colección musical',topicKey:SONG_TOPIC_KEY,returnId:parent?.id||null}};
    if(/\bspotify\b/.test(q)&&explain&&!selected)
      return {props:{type:'context',title:'Spotify',topicKey:parent?.topicKey||SONG_TOPIC_KEY}};
    for(const [key,db] of Object.entries(ARTIST_DB)){
      const member=(db.members||[]).find(m=>contains(q,m.name)&&normalize(m.name)!==normalize(db.topic));
      if(member)return {props:{type:'member',topicKey:key,title:member.name,memberData:copy(member),artistContext:db.topic}};
    }
    // Explicit artist questions and references to "sus" use artist data, not the song parser.
    const songQuestion=!!ctx.track&&!artist&&(!!ctx.quote||lyrics||meaning||/\b(?:cancion|tema|verso|fragmento|genero|ritmo)\b/.test(q));
    if(!selected&&(top||albums||members||!songQuestion&&(current||history))){
      return artistPlan(targetArtist,albums?'albums':members?'members':top?'top':current?'current':'history');
    }
    // A specific entity from the catalogue can be investigated by name.
    if(!selected&&contains(q,'john newton'))return {props:{type:'response',subtype:'song_entity',topicKey:SONG_TOPIC_KEY,title:'John Newton',entityKind:'artist',entityName:'John Newton',songId:'amazing grace',thread:[],askDraft:''}};
    // Comparing titles is different from requesting a list of similar songs.
    const pair=refs.length>=2?[refs[0],refs[1]]:selected&&ctx.track&&selected.id!==ctx.track.id?[ctx.track,selected]:
      compare&&parent?.original&&parent.track?[parent.original,parent.track]:null;
    if(compare&&pair&&!listening&&!lyrics)return {props:{type:'response',subtype:'discovery_candidate',topicKey:SONG_TOPIC_KEY,title:pair[1].title,track:copy(pair[1]),original:copy(pair[0]),returnId:parent?.id||null,notes:''}};
    const explicitListRequest=/\b(?:canciones|musica|temas|similares?|parecid[oa]s?|parecen|semejantes?|recomend\w*|recomiend\w*)\b/.test(q);
    const explore=(isExploration(q,ctx)&&(!selected||explicitListRequest))||!!artist&&/\b(?:canciones|musica|temas)\b/.test(q)&&!lyrics&&!meaning;
    if(!selected&&!track&&ctx.artist&&/\b(?:sus canciones|sus temas|sus exitos)\b/.test(q))return artistPlan(targetArtist,'top');
    const connections=features(q).criterion==='connections';
    if((explore||connections)&&!(explain&&!/\b(?:canciones|temas|musica|recomend\w*)\b/.test(q)&&!connections))
      return recommend(q,ctx,refs,artist,tracks);
    // Accept explicitly supplied new song names, using the existing demo synthesizer.
    if(!selected&&(lyrics||listening||meaning)){
      const m=raw.match(/(?:letra|significado|interpretaci[oó]n|escuchar|reproducir)\s+(?:de\s+)?(?:la\s+)?(?:canci[oó]n\s+)?(.+?)\s*$/i);
      const name=m?.[1]?.replace(/[¿?¡!]/g,'').trim();
      if(name&&normalize(name).length>1&&!/^(?:esta|esa|este|ese|la|una|de esta|de la|del|su|el|otra|fragmento|verso|estrofa|cancion|canciones|musica|letra)\b/.test(normalize(name))){
        const sp=name.match(/^(.+?)\s+(?:de|by|—|-)\s+(.+)$/i);
        const title=(sp?sp[1]:name).trim(),a=sp?sp[2].trim():'';
        const template=tracks.find(t=>normalize(t.artist)===normalize(a))||tracks[0]||{};
        if(lyrics||listening||sp&&!ctx.quote)return lyricPlan({...template,video:'',label:'',id:'demo:'+normalize(title)+'|'+normalize(a),title,artist:a},listening);
      }
    }
    if(track&&(listening||lyrics&&!ctx.quote||selected&&meaning&&!ctx.quote))return lyricPlan(track,listening);
    if(selected&&!compare&&!explain&&!history&&!/\b(?:genero|ritmo|tempo|autor|album|contexto|origen|sensacion|estilo|lanzamiento)\b/.test(q)){
      if(parent&&(/^(?:discovery_)/.test(parent.subtype||'')||pair))
        return {props:{type:'response',subtype:'discovery_candidate',topicKey:SONG_TOPIC_KEY,title:selected.title,track:copy(selected),original:pair?copy(pair[0]):null,returnId:parent.id,notes:''}};
      return lyricPlan(selected,false);
    }
    if(!selected&&artist&&!explain&&!lyrics&&!listening)return artistPlan(artist,'history');
    const quote=ctx.quote;
    let detail;
    if(quote&&!explicitTarget)detail=quote.selectionKind==='text'?buildTextAnswer(quote,raw):buildFragmentAnswer(quote,raw);
    else if(ctx.entity&&!explicitTarget)detail=buildEntityAnswer(ctx.entity,raw);
    else if(track&&/\b(?:genero|estilo)\b/.test(q)&&track.genre)detail=track.title+' se ubica en '+track.genre+'. '+buildTextAnswer({quote:track.genre,track},raw);
    else if(track&&/\b(?:ritmo|tempo|pulso)\b/.test(q)&&track.rhythm)detail='El ritmo de '+track.title+' es '+track.rhythm.toLowerCase()+'. '+buildTextAnswer({quote:'ritmo '+track.rhythm,track},raw);
    else if(track&&/\b(?:sensacion|emocion|ambiente)\b/.test(q)&&track.mood)detail='La sensación asociada a '+track.title+' es '+track.mood.toLowerCase()+'. '+buildTextAnswer({quote:track.mood,track},raw);
    else detail=buildTextAnswer({quote:raw,track},raw);
    return {props:{type:'response',subtype:'song_detail',topicKey:SONG_TOPIC_KEY,title:track?'Sobre '+track.title:'Sobre la música',track:copy(track),songId:quote?.songId||ctx.entity?.songId,detailText:detail,artistContext:targetArtist},explicitTarget};
  }
  return {plan,normalize,catalog,contextOf};
})();

function originText(node) {
  if(node.type==='relation')return node.relationText||node.title||'';
  if(node.queryTitle)return node.queryTitle;
  if(node.subtype==='song_fragment')return 'Explica el fragmento: «'+(node.quote||'')+'»';
  if(node.subtype==='song_entity')return 'Cuéntame sobre '+node.entityName;
  if(node.subtype==='song_lyrics'){
    const song=SONG_CATALOG[node.songId];
    return 'Quiero ver la letra de '+(song?.title||node.title)+(authorOf(song)?' de '+authorOf(song):'');
  }
  if(node.subtype==='discovery_collection')return 'Mostrar mi colección';
  if(node.subtype==='discovery_candidate')return 'Cuéntame sobre '+(node.track?.title||node.title)+(node.original?' y compárala con '+node.original.title:'');
  if(node.subtype==='discovery_branch')return 'Quiero canciones por '+({genre:'género',rhythm:'ritmo',mood:'sensación',connections:'colaboraciones'}[node.criterion]||'estilo')+(node.track?' similares a '+node.track.title:'');
  if(node.type==='context')return '¿Qué es '+node.title+'?';
  if(node.type==='member')return '¿Quién es '+node.title+'?';
  return node.title||'';
}
function canEditOrigin(node){return ['response','prompt','context','member','relation'].includes(node.type);}
function openOriginEditor(nodeId) {
  const node=state.nodes.find(n=>n.id===nodeId);
  if(!node||!canEditOrigin(node)||state.tool)return;
  node.queryFlipped=true;node.queryEditDraft=originText(node);node.collapsed=false;
  state.scale=Math.max(.8,state.scale);applyTransform(false);
  selectNode(node.id,node.topicKey);
  renderAll(()=>{const input=document.querySelector('#'+node.id+' .query-edit-input');if(input){input.focus({preventScroll:true});input.setSelectionRange?.(input.value.length,input.value.length);}});
}
function closeOriginEditor(nodeId) {
  const node=state.nodes.find(n=>n.id===nodeId);
  if(!node)return;
  node.queryFlipped=false;delete node.queryEditDraft;renderAll();
}
function clearDependentReferences(ids,keepFragmentId=null) {
  state.nodes.forEach(n=>{
    if(n.fragments)n.fragments=n.fragments.filter(f=>!ids.has(f.nodeId)||f.nodeId===keepFragmentId);
    if(n.entityNodes)for(const k of Object.keys(n.entityNodes))if(ids.has(n.entityNodes[k]))delete n.entityNodes[k];
  });
}
function regenerateOrigin(nodeId,raw) {
  const node=state.nodes.find(n=>n.id===nodeId),query=String(raw||'').trim();
  if(!node||!canEditOrigin(node)||!query)return showToast('Escribe un texto antes de guardar');
  const before=snapshot(),saved=before.nodes.find(n=>n.id===nodeId);
  if(saved){saved.queryFlipped=false;delete saved.queryEditDraft;}
  if(node.type==='relation'){
    pushHistory(before);node.relationText=query;node.queryFlipped=false;delete node.queryEditDraft;renderAll();return node;
  }
  const parent=state.nodes.find(n=>n.id===node.parentId)||null;
  const plan=MusicalQuery.plan(query,parent,node);
  // A question about an existing selected fragment keeps its exact quotation.
  const keepFragment=node.subtype==='song_fragment'&&plan.props.subtype==='song_detail'&&!plan.explicitTarget;
  if(keepFragment){
    const answer=node.selectionKind==='text'?buildTextAnswer(node,query):buildFragmentAnswer(node,query);
    plan.props={type:'response',subtype:'song_fragment',topicKey:node.topicKey,songId:node.songId,track:node.track,selectionKind:node.selectionKind,quote:node.quote,title:node.title,thread:[{q:query,a:answer}],askDraft:''};
  }
  const removed=collectDescendants(node.id);
  pushHistory(before);
  if(songPlayer.nodeId===node.id||removed.has(songPlayer.nodeId))stopSong();
  state.nodes=state.nodes.filter(n=>!removed.has(n.id));
  state.edges=state.edges.filter(e=>!removed.has(e.from)&&!removed.has(e.to));
  clearDependentReferences(new Set([node.id,...removed]),keepFragment?node.id:null);
  // Keep identity, parent, position and tree; wipe fields belonging to the old result.
  const structural={id:node.id,parentId:node.parentId||null,treeIndex:node.treeIndex,x:node.x,y:node.y,manualPosition:node.manualPosition,isLateral:node.isLateral,free:node.free,branchOffsetIndex:node.branchOffsetIndex};
  for(const key of Object.keys(node))delete node[key];
  Object.assign(node,structural,plan.props,{queryTitle:query,collapsed:false,queryFlipped:false});
  if(!keepFragment)state.edges.forEach(e=>{if(e.to===node.id&&e.from===node.parentId){e.style='vertical';delete e.verseIndex;}});
  cancelPendingRelation();selectNode(node.id,node.topicKey);
  renderAll(()=>focusCameraOn(node.x-40,node.y-50));
  if(plan.autoplay)startSong(node.id);
  showToast(removed.size?'Rama regenerada · Deshacer recupera los '+removed.size+' nodos retirados':'Consulta regenerada');
  return node;
}

function submitMusicalQuery(raw,parentId=null,composerId=null) {
  const query=String(raw||'').trim();
  if(!query){showToast('Escribe una consulta antes de continuar');return;}
  const parent=state.nodes.find(n=>n.id===parentId)||null;
  const composer=composerId&&state.nodes.find(n=>n.id===composerId&&n.type==='composer');
  const plan=MusicalQuery.plan(query,parent);
  pushHistory();
  if(composer){
    state.nodes=state.nodes.filter(n=>n!==composer);
    state.edges=state.edges.filter(e=>e.from!==composer.id&&e.to!==composer.id);
  }
  const node=createNode({parentId:parent?.id||null,treeIndex:parent?parent.treeIndex:state.treeCount++,queryTitle:query,...plan.props});
  if(parent)state.edges.push({from:parent.id,to:node.id,style:'vertical'});
  document.getElementById('bottomDock').style.display='none';
  document.getElementById('minimapPanel').style.display='flex';
  selectNode(node.id,node.topicKey);state.scale=Math.max(.8,state.scale);applyTransform(false);
  renderAll(()=>focusCameraOn(node.x-40,node.y-55));
  if(plan.autoplay)startSong(node.id);
  return node;
}
