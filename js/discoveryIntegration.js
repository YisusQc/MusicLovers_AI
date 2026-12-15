/* Une el motor local, los nodos existentes y los resultados de descubrimiento. */
(function integrateDiscovery() {
  'use strict';
  const isDiscoveryNode=node=>String(node.subtype||'').startsWith('discovery_');
  const originalBuildResponse=buildResponseNodeHTML;
  buildResponseNodeHTML=function(node){
    return isDiscoveryNode(node)?Discovery.html(node):originalBuildResponse(node);
  };
  handleUserQuery=function(rawQuery,forcedParentId=null){
    return submitMusicalQuery(rawQuery,forcedParentId);
  };
  submitNodeQuery=function(composerId,rawQuery){
    const composer=state.nodes.find(n=>n.id===composerId&&n.type==='composer');
    if(composer)return submitMusicalQuery(rawQuery,composer.parentId,composerId);
  };
  // A free-form question from a selected verse or text becomes an editable child.
  askFragment=function(id,rawQuery){
    const parent=state.nodes.find(n=>n.id===id);
    if(!parent)return;
    if(!String(rawQuery||'').trim())return showToast('Escribe una consulta');
    parent.askDraft='';
    return submitMusicalQuery(rawQuery,id);
  };
  const originalRender=renderAll;
  renderAll=function(onComplete=null){
    originalRender(onComplete);
    for(const node of state.nodes){
      const el=document.getElementById(node.id);
      if(!el||!isDiscoveryNode(node))continue;
      el.classList.add('discovery-node',node.subtype.replace('_','-'));
      if(!node.queryFlipped&&el.querySelector('.d-body'))Discovery.bind(el,node);
    }
  };
})();
