/* Library → Saved Practices: whole practices kept to use again (Firestore coaches/{uid}/templates).
   #library/saved lists them; #library/saved/<id> edits one with the plan editor (js/plan.js).
   Each can be loaded into Plan (TL.loadIntoPlan) as a new practice or into one coming up.
   This file also switches the Library between its two sections. */
(()=>{
  const {h,icon,ICONS}=TL;
  const view=document.querySelector('.view[data-tab="library"]');
  const libBody=document.getElementById("libBody"),savedBody=document.getElementById("savedBody"),addBtn=document.getElementById("savedAdd");
  const sub=()=>{const [tab,a,b]=location.hash.slice(1).split("/");return tab!=="library"?null:a==="saved"?(b?"edit":"list"):"drills"};

  function card(t){
    const u=TL.usedMinutes(t);
    const cats=new Set();(t.blocks||[]).forEach(b=>TL.blockTags(b).cats.forEach(c=>cats.add(c)));
    return h("li",{},h("div",{class:"card saved-card","data-id":t.id},
      h("button",{type:"button",class:"card-main",onclick:()=>{location.hash="library/saved/"+t.id}},
        h("span",{class:"card-title as-written",text:TL.templateName(t)}),
        t.theme&&t.name?h("span",{class:"as-written theme",text:t.theme}):null,
        h("span",{class:"card-meta",text:[TL.plural((t.blocks||[]).length,"block"),t.length?`${u} of ${t.length} min`:u+" min",t.players?TL.plural(t.players,"player"):null].filter(Boolean).join(" · ")}),
        cats.size?h("span",{class:"tags"},TL.CATS.filter(c=>cats.has(c)).map(c=>h("span",{class:"tag cat cat-"+c.toLowerCase(),text:c}))):null),
      h("div",{class:"card-actions"},
        h("button",{type:"button",class:"ghost load-btn",onclick:()=>TL.loadIntoPlan("template",t)},"Load Into Plan"))));
  }
  function newTemplate(){TL.openNewTemplate({id:TL.newId(),name:"",length:60,theme:"",players:null,blocks:[]})}
  addBtn.addEventListener("click",newTemplate);

  function renderList(){
    addBtn.hidden=true;
    if(TL.waiting(savedBody,"templates","drills"))return;
    const all=TL.data.templates.slice().sort((a,b)=>TL.templateName(a).localeCompare(TL.templateName(b),undefined,{sensitivity:"base"}));
    addBtn.hidden=!all.length;
    if(!all.length){
      TL.fill(savedBody,h("div",{class:"empty"},icon('<path d="M6 4h12v17l-6-4-6 4z"/>'),
        h("h3",{text:"No Saved Practices Yet"}),
        h("p",{text:"Keep whole practices here to use again. After a practice, open it in Plan and tap Save To Library, or build one here from your drills."}),
        h("button",{type:"button",class:"primary",id:"savedAddFirst",onclick:newTemplate},"Build A Practice")));
      return;
    }
    TL.fill(savedBody,h("ul",{class:"cards",id:"savedList"},all.map(card)));
  }

  function show(){
    const s=sub();if(!s)return;
    const saved=s!=="drills";
    view.classList.toggle("saved-mode",saved);
    libBody.hidden=saved;savedBody.hidden=!saved;
    view.querySelectorAll(".lib-switch a").forEach(a=>{if((a.dataset.sub==="saved")===saved)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")});
    view.querySelector(".lib-switch").hidden=s==="edit";
    if(s==="list")renderList();
    if(s!=="list")addBtn.hidden=true;
  }
  window.addEventListener("hashchange",show);
  document.addEventListener("tl:data",e=>{if((e.detail==="templates"||e.detail==="drills")&&sub()==="list")renderList()});
  show();
})();
