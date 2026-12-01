/* Notes tab: quick notes, each tied to a practice (or to none), optionally pinned.
   Firestore coaches/{uid}/notes, one document per note: {text, practiceId (or none), pinned, createdAt, updatedAt}
   Notes also show beside the planner (TL.planNotesPanel): this practice's notes, the last practice's notes,
   and pinned notes, with a box to add a note for this practice. */
(()=>{
  const {h,icon,ICONS}=TL;
  const root=document.getElementById("notesBody");
  let filter="",q="";   // filter: "" all, "pinned", "none", or a practice id
  let chosen=null;      // practice picked by hand for new notes (otherwise the likely one)
  let sideDirty=false;  // a note was just added beside the planner: redraw that panel

  const newestFirst=(a,b)=>(b.createdAt||0)-(a.createdAt||0);
  const practiceName=id=>{const p=id&&TL.byId("practices",id);return p?TL.practiceLabel(p):id?"Deleted practice":"No practice"};
  /* Which practice a new note most likely belongs to: today's, else the latest one before today, else the next one. */
  function likelyPractice(){
    const all=TL.sortedPractices(),today=TL.today();
    return all.find(p=>p.date===today)||all.find(p=>(p.date||"")<today)||all[all.length-1]||null;
  }
  function practiceSelect(value,{id,label="For Practice"}={}){
    const sel=h("select",{id,"aria-label":label},h("option",{value:"",text:"No practice"}),
      TL.sortedPractices().map(p=>h("option",{value:p.id,text:TL.practiceLabel(p),selected:p.id===value})));
    if(value&&!TL.byId("practices",value))sel.append(h("option",{value,text:"Deleted practice",selected:true}));
    return sel;
  }
  function add(text,practiceId,pinned=false){
    text=text.trim();if(!text)return false;
    TL.save("notes",{text,practiceId:practiceId||null,pinned});return true;
  }

  function noteEl(n,{showPractice=false}={}){
    return h("li",{class:"note"+(n.pinned?" pinned":""),"data-id":n.id},
      h("button",{type:"button",class:"note-body",onclick:()=>edit(n)},
        h("span",{class:"note-text as-written",text:n.text}),
        h("span",{class:"note-meta as-written"},[TL.when(n.createdAt),showPractice?practiceName(n.practiceId):null].filter(Boolean).join(" · "))),
      h("button",{type:"button",class:"icon-btn pin-btn","aria-label":n.pinned?"Unpin":"Pin to every plan","aria-pressed":n.pinned?"true":"false",
        onclick:()=>TL.save("notes",{...n,pinned:!n.pinned})},icon(ICONS.pin)));
  }

  function edit(n){
    const text=h("textarea",{rows:5,class:"as-written",value:n.text||""});
    const sel=practiceSelect(n.practiceId);
    const pin=TL.chips([["yes","Pinned: show on every plan"]],{value:n.pinned?["yes"]:[],multi:true,name:"Pinned"});
    const s=TL.sheet({title:"Edit Note",cls:"note-sheet",body:h("div",{class:"form"},TL.field("Note",text),TL.field("For Practice",sel),pin.el),
      actions:[h("button",{type:"button",class:"ghost danger",onclick:()=>{s.close();TL.remove("notes",n,"Note")}},"Delete"),h("span",{class:"grow"}),
        h("button",{type:"button",class:"ghost",onclick:()=>s.close()},"Cancel"),
        h("button",{type:"button",class:"primary",id:"noteSave",onclick:()=>{
          if(!text.value.trim()){s.close();TL.remove("notes",n,"Empty note");return}
          TL.save("notes",{...n,text:text.value.trim(),practiceId:sel.value||null,pinned:pin.value().length>0});s.close()}},"Save")]});
  }

  /* ---- The tab ---- */
  function render(){
    if(TL.waiting(root,"notes","practices"))return;
    const typing=document.activeElement?.id;
    const keep={text:document.getElementById("noteText")?.value||""};
    const text=h("textarea",{id:"noteText",rows:3,class:"as-written",placeholder:"What happened, what to change next time…","aria-label":"New note",value:keep.text,
      oninput:()=>{save.disabled=!text.value.trim()}});
    const sel=practiceSelect(chosen!==null?chosen:likelyPractice()?.id,{id:"notePractice"});
    sel.addEventListener("change",()=>{chosen=sel.value});
    const save=h("button",{type:"button",class:"primary",id:"noteAdd",disabled:!keep.text.trim(),onclick:()=>{
      if(add(text.value,sel.value)){text.value="";save.disabled=true;TL.toast("Note saved.")}}},"Save Note");
    const composer=h("div",{class:"panel composer"},text,h("div",{class:"composer-row"},sel,save));

    const all=TL.data.notes.slice().sort(newestFirst);
    if(!all.length){
      root.replaceChildren(composer,h("div",{class:"empty"},
        icon('<path d="M6 3h9l4 4v14H6z"/><path d="M9 11h7M9 15h7M9 19h4"/>'),
        h("h3",{text:"No Notes Yet"}),
        h("p",{text:"Jot down what worked and what to change, right after practice. Notes tied to a practice show up beside the planner when you build the next one. Pin a note to keep it on every plan."})));
    }else{
      const filterSel=h("select",{id:"notesFilter","aria-label":"Show",onchange:e=>{filter=e.target.value;renderList()}},
        h("option",{value:"",text:"All Notes"}),h("option",{value:"pinned",text:"Pinned"}),h("option",{value:"none",text:"Not tied to a practice"}),
        TL.sortedPractices().filter(p=>all.some(n=>n.practiceId===p.id)).map(p=>h("option",{value:p.id,text:TL.practiceLabel(p)})));
      if(![...filterSel.options].some(o=>o.value===filter))filter="";
      filterSel.value=filter;
      const search=h("input",{type:"search",id:"notesSearch",placeholder:"Search notes",value:q,"aria-label":"Search notes",oninput:e=>{q=e.target.value;renderList()}});
      root.replaceChildren(composer,h("div",{class:"filter-row notes-filters"},h("div",{class:"search"},icon(ICONS.search),search),filterSel),
        h("div",{id:"notesList"}));
      renderList();
    }
    if(typing){const el=document.getElementById(typing);if(el&&el!==document.activeElement){el.focus();if(el.setSelectionRange&&el.value!=null)try{el.setSelectionRange(el.value.length,el.value.length)}catch(e){}}}
  }
  function renderList(){
    const box=document.getElementById("notesList");if(!box)return;
    let list=TL.data.notes.slice().sort(newestFirst);
    if(filter==="pinned")list=list.filter(n=>n.pinned);
    else if(filter==="none")list=list.filter(n=>!n.practiceId);
    else if(filter)list=list.filter(n=>n.practiceId===filter);
    if(q){const words=TL.norm(q).split(/\s+/).filter(Boolean);list=list.filter(n=>{const t=TL.norm(n.text+" "+practiceName(n.practiceId));return words.every(w=>t.includes(w))})}
    if(!list.length){box.replaceChildren(h("p",{class:"none",text:"No notes match."}));return}
    /* Group: pinned first, then by practice (latest practice first), then notes with no practice. */
    const groups=[];
    const pinned=filter===""&&!q?list.filter(n=>n.pinned):[];
    const rest=list.filter(n=>!pinned.includes(n));
    if(pinned.length)groups.push(["Pinned",pinned,true]);
    const order=TL.sortedPractices().map(p=>p.id);
    const byP=new Map();rest.forEach(n=>{const k=n.practiceId||"";if(!byP.has(k))byP.set(k,[]);byP.get(k).push(n)});
    [...byP.keys()].sort((a,b)=>{const ia=a?order.indexOf(a):1e9,ib=b?order.indexOf(b):1e9;return (ia<0?1e8:ia)-(ib<0?1e8:ib)})
      .forEach(k=>groups.push([practiceName(k),byP.get(k),false]));
    box.replaceChildren(...groups.map(([title,notes,showP])=>h("section",{class:"note-group"},
      h("h3",{class:"section-title as-written",text:title}),h("ul",{class:"notes"},notes.map(n=>noteEl(n,{showPractice:showP}))))));
  }

  /* ---- Beside the planner ---- */
  TL.planNotesPanel=(p,el)=>{
    if(!TL.isLoaded("notes")){el.replaceChildren(h("p",{class:"loading",text:"Loading notes…"}));return}
    const mine=TL.data.notes.filter(n=>n.practiceId===p.id).sort(newestFirst);
    const before=TL.sortedPractices().find(x=>x.id!==p.id&&(x.date||"")<(p.date||"")&&TL.data.notes.some(n=>n.practiceId===x.id));
    const last=before?TL.data.notes.filter(n=>n.practiceId===before.id).sort(newestFirst):[];
    const pinned=TL.data.notes.filter(n=>n.pinned&&n.practiceId!==p.id&&!last.includes(n)).sort(newestFirst);
    const text=h("textarea",{rows:2,class:"as-written",id:"planNoteText",placeholder:"Add a note for this practice","aria-label":"Note for this practice",
      value:el.querySelector("#planNoteText")?.value||""});
    const addBtn=h("button",{type:"button",class:"ghost",id:"planNoteAdd",onclick:()=>{if(add(text.value,p.id)){text.value="";sideDirty=true;TL.toast("Note saved.")}}},"Add Note");
    const sec=(title,notes,id)=>notes.length?h("section",{class:"side-sec",id},h("h4",{class:"side-title as-written",text:title}),
      h("ul",{class:"notes compact"},notes.map(n=>noteEl(n)))):null;
    TL.fill(el,
      h("div",{class:"side-head"},h("h3",{text:"Notes"}),h("a",{class:"link-btn",href:"#notes"},"All Notes")),
      sec("From "+(before?TL.practiceLabel(before):"last practice"),last,"sideLast"),
      sec("Pinned",pinned,"sidePinned"),
      sec("This Practice",mine,"sideMine"),
      !mine.length&&!last.length&&!pinned.length?h("p",{class:"hint",text:"Notes from your last practice and pinned notes show here while you plan."}):null,
      h("div",{class:"side-add"},text,addBtn));
  };

  document.addEventListener("tl:data",e=>{
    if(e.detail!=="notes"&&e.detail!=="practices")return;
    render();
    const side=document.getElementById("planSide");
    if(side&&(sideDirty||!side.contains(document.activeElement))){sideDirty=false;TL.planRefresh?.()}
  });
  render();
})();
