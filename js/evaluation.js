/* Evaluación: muestras temporales, mapa de densidad y recorridos entre zonas. */
const EvaluationModel = (()=>{
  'use strict';
  const COLS=8, ROWS=5, GAP=750, MIN_DWELL=180;
  const cell=p=>Math.min(ROWS-1,Math.floor(p.y*ROWS))*COLS+Math.min(COLS-1,Math.floor(p.x*COLS));
  const center=i=>({x:(i%COLS+.5)/COLS,y:(Math.floor(i/COLS)+.5)/ROWS});
  function analyze(samples,kind='mouse'){
    const gap=kind==='gaze'?1500:GAP, maxInterval=kind==='gaze'?750:150;
    const points=samples.filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.t)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1).sort((a,b)=>a.t-b.t);
    const counts=Array(COLS*ROWS).fill(0), dwell=counts.slice(), labels=counts.map(()=>new Map());
    const runs=[];let run=null;
    points.forEach((p,i)=>{const c=cell(p),next=points[i+1],dt=next&&next.segment===p.segment&&next.t-p.t<=gap?Math.max(0,Math.min(maxInterval,next.t-p.t)):0;
      counts[c]++;dwell[c]+=dt;if(p.label)labels[c].set(p.label,(labels[c].get(p.label)||0)+1);
      if(!run||run.cell!==c||p.t-run.end>gap||p.segment!==run.segment){run={cell:c,start:p.t,end:p.t,ms:0,segment:p.segment,points:[]};runs.push(run);}
      run.end=p.t;run.ms+=dt;run.points.push(p);
    });
    // Una zona de interés es una celda con permanencia acumulada relevante. Los IDs son espaciales.
    const stableDwell=counts.map(()=>0);
    for(const r of runs)if(r.ms>=MIN_DWELL)stableDwell[r.cell]+=r.ms;
    const max=Math.max(0,...stableDwell),threshold=Math.max(MIN_DWELL,max*.18);
    let selected=stableDwell.map((ms,i)=>({i,ms})).filter(a=>a.ms>=threshold).sort((a,b)=>b.ms-a.ms||a.i-b.i).slice(0,12).sort((a,b)=>a.i-b.i);
    const sparse=selected.length===0&&points.length>0;
    if(sparse)selected=counts.map((count,i)=>({i,ms:0,count})).filter(a=>a.count>0).sort((a,b)=>b.count-a.count||a.i-b.i).slice(0,12).sort((a,b)=>a.i-b.i);
    const nodes=selected.map((a,i)=>({id:i+1,cell:a.i,...center(a.i),ms:a.ms,count:counts[a.i],label:[...labels[a.i]].sort((a,b)=>b[1]-a[1])[0]?.[0]||'Lienzo'}));
    const lookup=new Map(nodes.map(n=>[n.cell,n]));const edges=new Map();let last=null,path=[],prev=null;
    for(const r of runs){
      if(prev&&(r.start-prev.end>gap||r.segment!==prev.segment)){last=null;path=[];}
      prev=r;
      const node=lookup.get(r.cell);if(!last){if(node&&r.ms>=MIN_DWELL){last=node;path=[r.cell];}continue;}
      if(path[path.length-1]!==r.cell)path.push(r.cell);
      if(!node||r.ms<MIN_DWELL)continue;
      if(node.id===last.id){path=[r.cell];continue;}
      const key=last.id+'>'+node.id,signature=path.join(',');
      const edge=edges.get(key)||{from:last.id,to:node.id,count:0,variants:new Map()};edge.count++;edge.variants.set(signature,(edge.variants.get(signature)||0)+1);edges.set(key,edge);
      last=node;path=[r.cell];
    }
    const routes=[...edges.values()].map(r=>{const variants=[...r.variants].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));return {from:r.from,to:r.to,count:r.count,pathCount:variants[0][1],path:variants[0][0].split(',').map(Number),variants:variants.map(([p,count])=>({path:p.split(',').map(Number),count}))};}).sort((a,b)=>b.count-a.count||a.from-b.from||a.to-b.to);
    return {points,counts,dwell,stableDwell,nodes,routes,threshold,sparse,cols:COLS,rows:ROWS};
  }
  // Densidad de predicciones válidas, sin inferir duración entre muestras aisladas.
  function heatBins(points,w,h){const bins=new Float32Array(w*h);for(const p of points){bins[Math.min(h-1,Math.floor(p.y*h))*w+Math.min(w-1,Math.floor(p.x*w))]++;}return bins;}
  return {analyze,center,heatBins,COLS,ROWS};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=EvaluationModel;

const Evaluation = typeof document==='undefined'?null:(()=>{
  'use strict';
  let cursor=null,active=false,started=0,segment=0,lastGaze=-Infinity,lastMouse=-Infinity,session=null,report=null,tracking=false,lastPrediction=-Infinity;
  const VERSION='gaze-v3'; // API compatible con eyeTracking.js v3
  const BUILD='gaze-v4-overlay1';
  let lastDirect=-Infinity,lastMarker=-Infinity,gazeSource=null;
  let markerPositions=new WeakMap();
  const markerSelector='#gazeIndicator, .gaze-indicator, #webgazerGazeDot';
  const controls=document.createElement('div');controls.className='eval-controls';
  controls.innerHTML='<button type="button" class="btn-undo" data-eval="start">Iniciar evaluación</button><button type="button" class="btn-undo" data-eval="end" disabled>Finalizar</button><button type="button" class="btn-undo" data-eval="report" disabled>Ver mapas</button><span class="eval-status" role="status"></span>';
  document.body.append(controls);const status=controls.querySelector('.eval-status');
  const get=key=>controls.querySelector(`[data-eval="${key}"]`);
  const CAP=60000; // Por modalidad. 20 Hz máximo; 50 minutos aproximadamente.
  function label(x,y){const el=document.elementFromPoint(x,y);const node=el?.closest('.node');if(node){const title=node.querySelector('.node-title,.composer-label,.node-prompt-text')?.textContent?.trim()||'Nodo';const control=el.closest('button,input,textarea,select,summary');return title.slice(0,90)+(control?' · '+(control.getAttribute('aria-label')||control.title||(control.matches('button,summary')?control.textContent:'')||control.placeholder||control.tagName).trim().slice(0,60):'');}return el?.closest('.top-bar')?'Barra superior':el?.closest('.sidebar')?'Barra lateral':el?.closest('.board-toolbar')?'Herramientas':el?.closest('.minimap-panel')?'Minimapa':el?.closest('dialog')?'Reproductor / diálogo':'Lienzo';}
  function refreshStatus(){
    if(!active)return;
    const d=session.diagnostics;
    status.textContent=`Mirada: ${session.gaze.length} · Cursor: ${session.mouse.length}`;
    status.title=`WebGazer: ${d.callbacks} predicciones; ${d.outside} fuera de pantalla; ${d.invalid} inválidas; ${d.hidden} ocultas; ${d.throttled} limitadas. ${tracking?'Seguimiento activo':'Seguimiento apagado'}`;
    const bridge=window.MusicLoversGaze;
    const info=bridge?.status();
    const markerLive=performance.now()-lastMarker<1500;
    if(markerLive && gazeSource==='indicator')status.textContent+=' · Indicador ocular';
    else if(!bridge || bridge.version!==VERSION)status.textContent+=' · Módulo ocular ausente o antiguo';
    else if(info.error)status.textContent+=' · Error de conexión ocular';
    else if(!tracking)status.textContent+=' · Activa mirada';
    else if(performance.now()-lastPrediction>3000)status.textContent+=' · Sin predicciones';
    status.title+=` | ${BUILD} | Callback global: ${info?.callbacks??'no disponible'} | Cambios del indicador: ${d.markerUpdates} | Muestras del indicador: ${d.markerSamples}`;
    status.textContent+=' · v4 + mapas';
  }
  function sample(kind,x,y,rawX=x,rawY=y,source='callback'){
    if(!active)return;
    const gaze=kind==='gaze', d=session.diagnostics;
    if(document.hidden){if(gaze)d.hidden++;return;}
    // Una pestaña visible puede perder el foco por un iframe. No descartar su mirada.
    if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(rawX)||!Number.isFinite(rawY)){if(gaze)d.invalid++;return;}
    if(x<0||y<0||x>=window.innerWidth||y>=window.innerHeight||rawX<0||rawY<0||rawX>=window.innerWidth||rawY>=window.innerHeight){if(gaze)d.outside++;return;}
    const now=performance.now(),last=gaze?lastGaze:lastMouse;if(now-last<50){if(gaze)d.throttled++;return;}
    const points=session[kind];if(points.length>=CAP){if(gaze)d.limit++;return;}
    if(gaze)lastGaze=now;else lastMouse=now;
    const point={t:Math.round(now-started),x:x/window.innerWidth,y:y/window.innerHeight,width:window.innerWidth,height:window.innerHeight,segment,label:label(x,y)};
    if(gaze){
      if(gazeSource && gazeSource!==source){breakSegment('cambio de fuente ocular');point.segment=segment;}
      gazeSource=source;point.source=source;
      if(source==='callback'){point.rawX=rawX;point.rawY=rawY;}
    }
    points.push(point);
    return true;
  }
  function sampleGaze(x,y,rawX=x,rawY=y){
    lastPrediction=performance.now();
    if(active)session.diagnostics.callbacks++;
    if(sample('gaze',x,y,rawX,rawY,'callback'))lastDirect=performance.now();
  }
  // Vía de respaldo: registrar únicamente cambios reales de posición del indicador
  // de mirada. Nunca se utiliza el cursor ni se repite una posición congelada.
  function markerSignature(el){return [el.style.transform,el.style.left,el.style.top,el.style.translate].join('|');}
  function seedMarkers(){
    markerPositions=new WeakMap();
    if(typeof document.querySelectorAll==='function')for(const el of document.querySelectorAll(markerSelector))markerPositions.set(el,markerSignature(el));
  }
  function observeMarkerChanges(records){
    if(!active)return;
    const targets=new Set(records.filter(r=>r.type==='attributes'&&r.attributeName==='style'&&r.target.matches?.(markerSelector)).map(r=>r.target));
    for(const el of targets){
      const signature=markerSignature(el),previous=markerPositions.get(el);
      markerPositions.set(el,signature);
      // No registrar una posición inicial ni cambios de visibilidad solamente.
      if(previous===undefined || previous===signature)continue;
      if(document.hidden||!el.isConnected)continue;
      const css=window.getComputedStyle(el);
      if(css.display==='none'||css.visibility!=='visible'||Number(css.opacity)===0)continue;
      const rect=el.getBoundingClientRect();
      if(!(rect.width>0&&rect.height>0))continue;
      session.diagnostics.markerUpdates++;lastMarker=performance.now();
      // El callback es preferente. Evitar duplicar sus predicciones o mezclar fuentes.
      if(lastMarker-lastDirect<1500)continue;
      const x=rect.left+rect.width/2,y=rect.top+rect.height/2;
      if(sample('gaze',x,y,x,y,'indicator'))session.diagnostics.markerSamples++;
    }
  }
  if(typeof MutationObserver!=='undefined'){
    const observer=new MutationObserver(observeMarkerChanges);
    observer.observe(document.body,{subtree:true,attributes:true,attributeFilter:['style']});
  }
  function setTracking(value){tracking=!!value;lastPrediction=-Infinity;lastDirect=-Infinity;lastMarker=-Infinity;breakSegment(tracking?'mirada activada':'mirada pausada');refreshStatus();}
  function start(){if(active)return;if(report&&!confirm('Iniciar otra evaluación reemplazará el informe en memoria. ¿Continuar?'))return;
    if(!confirm('La evaluación registra coordenadas estimadas de mirada y del cursor, tiempos y etiquetas de la interfaz. No guarda imágenes de cámara. Los datos quedan en esta pestaña hasta exportarlos. ¿La persona evaluada acepta?'))return;
    session={version:2,startedAt:new Date().toISOString(),gaze:[],mouse:[],events:[],diagnostics:{callbacks:0,invalid:0,outside:0,hidden:0,throttled:0,limit:0,markerUpdates:0,markerSamples:0}};report=null;started=performance.now();segment=0;lastGaze=lastMouse=lastDirect=lastMarker=-Infinity;gazeSource=null;active=true;seedMarkers();
    get('start').disabled=true;get('end').disabled=false;get('report').disabled=true;
    // WebGazer admite un solo listener. Volver a conectar el nuestro al iniciar.
    const bridge=window.MusicLoversGaze;
    if(bridge?.version===VERSION){bridge.reconnect();setTracking(bridge.status().tracking);}
    else console.warn('[MusicLovers gaze-v3] Módulo ocular ausente o versión antigua.');
    console.info('[MusicLovers gaze-v3] Evaluación iniciada',getDiagnostics());
    refreshStatus();showToast('Evaluación iniciada. Realiza las tareas. Para una medición válida, calibra la mirada antes de iniciar.');
  }
  function finish(){if(!active)return;active=false;session.endedAt=new Date().toISOString();session.durationMs=Math.round(performance.now()-started);session.gazeBridge=window.MusicLoversGaze?.status()||null;report=session;session=null;get('start').disabled=false;get('end').disabled=true;get('report').disabled=false;status.textContent=`Finalizada · Mirada: ${report.gaze.length} · Cursor: ${report.mouse.length}`;console.info('[MusicLovers gaze-v3] Evaluación finalizada',getDiagnostics());showReport();}
  function breakSegment(reason){if(!active)return;segment++;session.events.push({t:Math.round(performance.now()-started),reason,segment});}
  document.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'||e.pointerType==='pen')cursor={x:e.clientX,y:e.clientY};},{passive:true});
  document.addEventListener('pointerout',e=>{if(!e.relatedTarget)cursor=null;});
  window.addEventListener('blur',()=>{cursor=null;});
  setInterval(()=>{if(cursor&&active)sample('mouse',cursor.x,cursor.y);},60);
  setInterval(refreshStatus,300);
  document.addEventListener('visibilitychange',()=>breakSegment('visibilidad'));
  window.addEventListener('blur',()=>breakSegment('ventana sin foco'));
  window.addEventListener('focus',()=>breakSegment('ventana con foco'));
  window.addEventListener('resize',()=>breakSegment('cambio de tamaño'));
  controls.addEventListener('click',e=>{const action=e.target.dataset.eval;if(action==='start')start();if(action==='end')finish();if(action==='report')showReport();});
  function download(name,blob){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
  function base(canvas,transparent=false){const ctx=canvas.getContext('2d');ctx.clearRect(0,0,canvas.width,canvas.height);if(transparent)return ctx;ctx.fillStyle='#f7f8fa';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.strokeStyle='#d7dde2';ctx.lineWidth=1;for(let i=1;i<EvaluationModel.COLS;i++){ctx.beginPath();ctx.moveTo(i*canvas.width/EvaluationModel.COLS,0);ctx.lineTo(i*canvas.width/EvaluationModel.COLS,canvas.height);ctx.stroke();}for(let i=1;i<EvaluationModel.ROWS;i++){ctx.beginPath();ctx.moveTo(0,i*canvas.height/EvaluationModel.ROWS);ctx.lineTo(canvas.width,i*canvas.height/EvaluationModel.ROWS);ctx.stroke();}return ctx;}
  function heat(canvas,analysis,transparent=false){const ctx=base(canvas,transparent),w=canvas.width,h=canvas.height;if(!analysis.points.length)return;
    // Densidad suavizada de muestras reales, con paleta azul→rojo.
    const off=document.createElement('canvas');off.width=200;off.height=Math.max(40,Math.round(200*h/w));const ow=off.width,oh=off.height,oc=off.getContext('2d'),density=new Float32Array(ow*oh),pts=analysis.points,r=9;
    const bins=EvaluationModel.heatBins(pts,ow,oh);
    for(let y=0;y<oh;y++)for(let x=0;x<ow;x++){const weight=bins[y*ow+x];if(!weight)continue;for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){const d2=dx*dx+dy*dy,xx=x+dx,yy=y+dy;if(d2>r*r||xx<0||xx>=ow||yy<0||yy>=oh)continue;density[yy*ow+xx]+=weight*Math.exp(-d2/(r*r/5));}}
    let max=0;for(const v of density)max=Math.max(max,v);if(!max)return;
    const img=oc.createImageData(ow,oh),data=img.data,stops=[[0,45,130,255],[.35,0,200,220],[.55,50,210,70],[.75,255,215,0],[1,220,35,30]];
    for(let j=0;j<density.length;j++){if(density[j]<=max*.008)continue;const i=j*4,t=density[j]/max;let k=1;while(k<stops.length-1&&t>stops[k][0])k++;const lo=stops[k-1],hi=stops[k],f=(t-lo[0])/(hi[0]-lo[0]);for(let c=0;c<3;c++)data[i+c]=lo[c+1]+f*(hi[c+1]-lo[c+1]);data[i+3]=Math.min(235,Math.round(45+190*Math.sqrt(t)));}oc.putImageData(img,0,0);ctx.drawImage(off,0,0,w,h);
  }
  function graph(canvas,a,limit,transparent=false){const ctx=base(canvas,transparent),w=canvas.width,h=canvas.height;const nodes=new Map(a.nodes.map(n=>[n.id,n]));const max=Math.max(1,...a.routes.map(r=>r.count));
    for(const route of a.routes.slice(0,limit)){const pts=route.path.map(EvaluationModel.center).map(p=>({x:p.x*w,y:p.y*h}));if(pts.length<2)continue;
      // Desplaza aristas inversas en sentidos opuestos; muestra la ruta modal por celdas.
      const shifted=pts.map((p,i)=>{const q=pts[Math.min(i+1,pts.length-1)],prev=pts[Math.max(i-1,0)],dx=q.x-prev.x,dy=q.y-prev.y,d=Math.hypot(dx,dy)||1;return{x:p.x-dy/d*5,y:p.y+dx/d*5};});
      ctx.strokeStyle='rgba(49,91,117,.66)';ctx.lineWidth=1.5+7*route.count/max;ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath();ctx.moveTo(shifted[0].x,shifted[0].y);shifted.slice(1).forEach(p=>ctx.lineTo(p.x,p.y));ctx.stroke();
      const p=shifted.at(-1),q=shifted.at(-2),ang=Math.atan2(p.y-q.y,p.x-q.x);const x=p.x-21*Math.cos(ang),y=p.y-21*Math.sin(ang);ctx.fillStyle='#315b75';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-11*Math.cos(ang-.55),y-11*Math.sin(ang-.55));ctx.lineTo(x-11*Math.cos(ang+.55),y-11*Math.sin(ang+.55));ctx.closePath();ctx.fill();
    }
    const peak=Math.max(1,...a.nodes.map(n=>a.sparse?n.count:n.ms));for(const n of nodes.values()){const x=n.x*w,y=n.y*h,r=13+9*Math.sqrt((a.sparse?n.count:n.ms)/peak);ctx.fillStyle='#fff';ctx.strokeStyle='#315b75';ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#1f2937';ctx.font='bold 15px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(n.id,x,y);}
  }
    // Vista de inspección en coordenadas del viewport, sin modificar la pizarra.
  function showOverlay(data,initialKind,initialMap,initialLimit){
    if(active||document.querySelector('.eval-overlay'))return;
    const d=document.createElement('dialog');d.className='eval-overlay';
    d.setAttribute('aria-label','Mapas sobre la interfaz');
    d.innerHTML=`<canvas data-overlay-heat aria-hidden="true"></canvas><canvas data-overlay-graph aria-hidden="true"></canvas>
      <div class="eval-overlay-tools"><div class="eval-overlay-heading"><strong>Mapas sobre la interfaz</strong><button type="button" data-exit title="Quitar superposición">Cerrar ×</button></div>
      <div class="d-actions" role="group" aria-label="Modalidad"><button type="button" data-source="gaze">Mirada</button><button type="button" data-source="mouse">Cursor</button></div>
      <div class="d-actions" role="group" aria-label="Tipo de mapa"><button type="button" data-map="heat">Calor</button><button type="button" data-map="graph">Grafo</button><button type="button" data-map="both">Ambos</button></div>
      <div class="eval-overlay-options"><label>Opacidad <input data-opacity type="range" min="15" max="100" value="75" aria-label="Opacidad del mapa"> <output data-opacity-value>75%</output></label><label data-routes-label>Rutas <select data-overlay-limit><option>5</option><option>10</option><option>20</option><option>40</option></select></label></div>
      <p data-overlay-status role="status"></p><p class="eval-overlay-note">Posiciones de pantalla, no de nodos. Los cambios de zoom o de lienzo durante la sesión afectan la comparación.</p>
      <button type="button" data-return>Volver al informe</button></div>`;
    const h=d.querySelector('[data-overlay-heat]'),g=d.querySelector('[data-overlay-graph]');
    const range=d.querySelector('[data-opacity]'),limitSelect=d.querySelector('[data-overlay-limit]');
    let kind=initialKind,map=initialMap,limit=initialLimit,returnToReport=false;
    limitSelect.value=String(limit);
    const cache=new Map();
    function getAnalysis(){if(!cache.has(kind))cache.set(kind,EvaluationModel.analyze(data[kind],kind));return cache.get(kind);}
    function opacity(){const value=Number(range.value)/100;h.style.opacity=String(value);g.style.opacity=String(value);d.querySelector('[data-opacity-value]').textContent=range.value+'%';}
    function draw(){
      const a=getAnalysis(),w=Math.max(1,window.innerWidth),height=Math.max(1,window.innerHeight);
      for(const c of [h,g]){c.width=w;c.height=height;}
      h.hidden=map==='graph';g.hidden=map==='heat';
      if(!h.hidden)heat(h,a,true);if(!g.hidden)graph(g,a,limit,true);
      opacity();
      d.querySelectorAll('[data-source]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.source===kind)));
      d.querySelectorAll('[data-map]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.map===map)));
      d.querySelector('[data-routes-label]').hidden=map==='heat';
      const resized=a.points.some(p=>p.width&&p.height&&(p.width!==w||p.height!==height));
      d.querySelector('[data-overlay-status]').textContent=`${a.points.length} muestras · ${a.nodes.length} zonas · ${a.routes.length} recorridos`+(a.points.length?'':' · Sin muestras')+(resized?' · Tamaño de ventana distinto al de la captura; alineación aproximada.':'');
    }
    d.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.source){kind=b.dataset.source;draw();}if(b.dataset.map){map=b.dataset.map;draw();}if(b.hasAttribute('data-return')){returnToReport=true;d.close();}if(b.hasAttribute('data-exit'))d.close();});
    range.addEventListener('input',opacity);
    limitSelect.addEventListener('change',()=>{limit=Number(limitSelect.value);draw();});
    // El diálogo modal vuelve inerte el fondo; bloquear también los atajos globales del lienzo.
    d.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();d.close();}else if(e.key==='Delete'||((e.ctrlKey||e.metaKey)&&/^[zy]$/i.test(e.key)))e.preventDefault();});
    d.addEventListener('close',()=>{window.removeEventListener('resize',draw);d.remove();if(returnToReport)showReport(kind,limit);});
    document.body.append(d);d.showModal();window.addEventListener('resize',draw);draw();
  }
  function showReport(initialKind='gaze',initialLimit=10){if(!report||active||document.querySelector('.eval-report[open],.eval-overlay[open]'))return;const data=report,d=document.createElement('dialog');d.className='eval-report';
    d.innerHTML='<header><div><h2>Resultados de evaluación</h2><p>Mapa de calor y grafo de recorridos</p></div><button type="button" data-close>Cerrar ×</button></header><p class="eval-warning">Coordenadas normalizadas de pantalla (no del lienzo): al mover o ampliar la pizarra, una misma zona puede mostrar contenido distinto. El seguimiento ocular es una estimación, no una medición clínica. Las búsquedas en otras pestañas no se registran.</p><div class="d-actions"><button type="button" data-kind="gaze">Mirada (WebGazer)</button><button type="button" data-kind="mouse">Cursor (posición)</button><button type="button" data-json>Exportar sesión JSON</button><button type="button" data-overlay="both">Superponer ambos</button></div><p class="eval-summary" role="status"></p><div class="eval-map-grid"><section><h3>1. Mapa de calor</h3><canvas width="800" height="500" data-heat></canvas><div class="eval-legend"><span>Menor densidad</span><i></i><span>Mayor densidad</span></div><button type="button" data-png="heat">Descargar PNG</button> <button type="button" data-overlay="heat">Superponer calor</button></section><section><h3>2. Grafo de recorridos</h3><canvas width="800" height="500" data-graph></canvas><p>Numeración espacial, tamaño según permanencia (o número de muestras en modo exploratorio), grosor según frecuencia de transición. La línea sigue las celdas de la ruta más repetida, no una trayectoria ocular exacta.</p><label>Mostrar hasta <select data-limit><option>5</option><option selected>10</option><option>20</option><option>40</option></select> rutas</label> <button type="button" data-png="graph">Descargar PNG</button> <button type="button" data-overlay="graph">Superponer grafo</button></section></div><div class="eval-tables"></div>';
    const heatCanvas=d.querySelector('[data-heat]'),graphCanvas=d.querySelector('[data-graph]');let kind=initialKind,analysis;d.querySelector('[data-limit]').value=String(initialLimit);
    const escape=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    function draw(){analysis=EvaluationModel.analyze(data[kind],kind);const limit=Number(d.querySelector('[data-limit]').value);const first=data[kind][0];if(first){const ratio=first.width/first.height;for(const c of [heatCanvas,graphCanvas])c.height=Math.max(180,Math.min(900,Math.round(c.width/ratio)));}heat(heatCanvas,analysis);graph(graphCanvas,analysis,limit);
      d.querySelectorAll('[data-kind]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.kind===kind)));
      d.querySelector('.eval-summary').textContent=`${(data.durationMs/1000).toFixed(1)} s de sesión · ${analysis.points.length} muestras válidas · ${analysis.nodes.length} zonas · ${analysis.routes.length} pares dirigidos`+(analysis.points.length?'':' · Sin muestras válidas para esta modalidad.')+(analysis.sparse?' · Zonas exploratorias por número de muestras; sin permanencia estable demostrada.':'')+(kind==='gaze'?` · WebGazer: ${data.diagnostics.callbacks} predicciones recibidas, ${data.diagnostics.outside} fuera de pantalla, ${data.diagnostics.invalid} inválidas, ${data.diagnostics.hidden} ocultas, ${data.diagnostics.throttled} limitadas, ${data.diagnostics.limit} sobre el límite. · ${BUILD} · Cambios del indicador: ${data.diagnostics.markerUpdates} · Muestras del indicador (posición suavizada): ${data.diagnostics.markerSamples} · Callback global: ${data.gazeBridge?.callbacks??'módulo ausente'}${data.gazeBridge?.error?' · Error: '+data.gazeBridge.error:''}.`:'');
      d.querySelector('.eval-tables').innerHTML=`<h3>Zonas de interés</h3><p>Cuadrícula ${analysis.cols} × ${analysis.rows}; hasta 12 celdas con permanencia en visitas estables ≥ ${Math.round(analysis.threshold)} ms. ${analysis.sparse?'Modo exploratorio: se muestran celdas con muestras, sin atribuirles permanencia estable.':'La etiqueta corresponde al elemento más observado en esa posición.'}</p><table><thead><tr><th>Nodo</th><th>Zona / elemento predominante</th><th>Muestras</th><th>Permanencia estimada</th></tr></thead><tbody>${analysis.nodes.map(n=>`<tr><td>${n.id}</td><td>${escape(n.label)}</td><td>${n.count}</td><td>${analysis.sparse?'No estimada':(n.ms/1000).toFixed(2)+' s'}</td></tr>`).join('')||'<tr><td colspan="4">Sin zonas suficientes</td></tr>'}</tbody></table><h3>Recorridos frecuentes</h3><table><thead><tr><th>Desde → hacia</th><th>Transiciones totales</th><th>Veces de la ruta dibujada</th></tr></thead><tbody>${analysis.routes.slice(0,limit).map(r=>`<tr><td>${r.from} → ${r.to}</td><td>${r.count}</td><td>${r.pathCount}</td></tr>`).join('')||'<tr><td colspan="3">Sin transiciones suficientes</td></tr>'}</tbody></table>`;
    }
    d.addEventListener('change',e=>{if(e.target.matches('[data-limit]'))draw();});d.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-close'))d.close();if(b.dataset.overlay){const limit=Number(d.querySelector('[data-limit]').value);d.close();d.remove();showOverlay(data,kind,b.dataset.overlay,limit);return;}if(b.dataset.kind){kind=b.dataset.kind;draw();}if(b.hasAttribute('data-json')){const summarize=k=>{const {points,...a}=EvaluationModel.analyze(data[k],k);return a;};download('evaluacion-musical.json',new Blob([JSON.stringify({...data,analysis:{gaze:summarize('gaze'),mouse:summarize('mouse')}},null,2)],{type:'application/json'}));}if(b.dataset.png){const c=b.dataset.png==='heat'?heatCanvas:graphCanvas;c.toBlob(blob=>{if(blob)download(`${kind}-${b.dataset.png}.png`,blob);});}});
    d.addEventListener('close',()=>d.remove());document.body.append(d);d.showModal();draw();
  }
  function getDiagnostics(){const current=active?session:report;return {version:VERSION,build:BUILD,active,tracking,gazeSource,markerUpdates:current?.diagnostics.markerUpdates??0,markerSamples:current?.diagnostics.markerSamples??0,callbacks:current?.diagnostics.callbacks??0,gaze:current?.gaze.length??0,mouse:current?.mouse.length??0,diagnostics:current?{...current.diagnostics}:null};}
  return {version:VERSION,build:BUILD,sampleGaze,setTracking,breakSegment,finish,isActive:()=>active,getDiagnostics};
})();
if(typeof window!=='undefined'&&Evaluation){
  window.MusicLoversEvaluation=Evaluation;
  console.info('[MusicLovers gaze-v4-overlay1] evaluation.js cargado (API v3, mapas sobre la interfaz)');
}

