/* Notes tab: a running notepad. Thoughts to get out of your head and keep for later; not tied to practices or anything else.
   Firestore coaches/{uid}/notes, one document per note: {text, pinned, createdAt, updatedAt}.
   Notes about a particular practice live with that practice instead (practice.notes, edited beside the plan, after the
   timer, and shown in the calendar), see js/plan.js.
   Older notes that were tied to a practice (practiceId) are moved once into that practice's notes (see migrate()). */
(()=>{
  const {h,icon,ICONS}=TL;
  const root=document.getElementById("notesBody");
  let q="";

  const order=(a,b)=>(b.pinned?1:0)-(a.pinned?1:0)||(b.createdAt||0)-(a.createdAt||0);
  const mine=()=>TL.data.notes.filter(n=>!n.practiceId||!TL.byId("practices",n.practiceId));

  function noteEl(n){
    return h("li",{class:"note"+(n.pinned?" pinned":""),"data-id":n.id},
      h("button",{type:"button",class:"note-body",onclick:()=>edit(n)},
        h("span",{class:"note-text as-written",text:n.text}),
        h("span",{class:"note-meta",text:TL.when(n.createdAt)+(n.updatedAt&&n.updatedAt-(n.createdAt||0)>60000?" · edited "+TL.when(n.updatedAt):"")})),
      h("button",{type:"button",class:"icon-btn pin-btn","aria-label":n.pinned?"Unpin":"Pin to the top","aria-pressed":n.pinned?"true":"false",
        onclick:()=>TL.save("notes",{...n,pinned:!n.pinned})},icon(ICONS.pin)));
  }

  function edit(n){
    const text=h("textarea",{rows:8,class:"as-written",value:n.text||"","aria-label":"Note"});
    const pin=TL.chips([["yes","Pinned to the top"]],{value:n.pinned?["yes"]:[],multi:true,name:"Pinned"});
    const s=TL.sheet({title:"Edit Note",cls:"note-sheet",body:h("div",{class:"form"},text,pin.el),
      actions:[h("button",{type:"button",class:"ghost danger",onclick:()=>{s.close();TL.remove("notes",n,"Note")}},"Delete"),h("span",{class:"grow"}),
        h("button",{type:"button",class:"ghost",onclick:()=>s.close()},"Cancel"),
        h("button",{type:"button",class:"primary",id:"noteSave",onclick:()=>{
          if(!text.value.trim()){s.close();TL.remove("notes",n,"Empty note");return}
          const {practiceId,...rest}=n;   // a note edited here is a notepad note
          TL.save("notes",{...rest,text:text.value.trim(),pinned:pin.value().length>0});s.close()}},"Save")]});
    setTimeout(()=>text.focus(),50);
  }

  function render(){
    if(TL.waiting(root,"notes","practices"))return;
    migrate();
    const typing=document.activeElement?.id;
    const keep=document.getElementById("noteText")?.value||"";
    const text=h("textarea",{id:"noteText",rows:4,class:"as-written",placeholder:"Get it out of your head…","aria-label":"New note",value:keep,
      oninput:()=>{save.disabled=!text.value.trim()}});
    const save=h("button",{type:"button",class:"primary",id:"noteAdd",disabled:!keep.trim(),onclick:()=>{
      const t=text.value.trim();if(!t)return;TL.save("notes",{text:t,pinned:false});text.value="";save.disabled=true;TL.toast("Note saved.")}},"Save Note");
    const composer=h("div",{class:"panel composer"},text,h("div",{class:"composer-row"},h("span",{class:"grow"}),save));
    const all=mine().sort(order);
    if(!all.length){
      TL.fill(root,composer,h("div",{class:"empty"},
        icon('<path d="M6 3h9l4 4v14H6z"/><path d="M9 11h7M9 15h7M9 19h4"/>'),
        h("h3",{text:"Your Notepad"}),
        h("p",{text:"A running notepad for anything on your mind: ideas, reminders, things to try. Newest first; pin one to keep it at the top. Notes about a particular practice go in that practice's Practice Notes."})));
    }else{
      const search=h("input",{type:"search",id:"notesSearch",placeholder:"Search notes",value:q,"aria-label":"Search notes",oninput:e=>{q=e.target.value;renderList()}});
      TL.fill(root,composer,h("div",{class:"search notes-search"},icon(ICONS.search),search),h("ul",{class:"notes",id:"notesList"}));
      renderList();
    }
    if(typing){const el=document.getElementById(typing);if(el&&el!==document.activeElement){el.focus();try{el.setSelectionRange(el.value.length,el.value.length)}catch(e){}}}
  }
  function renderList(){
    const list=document.getElementById("notesList");if(!list)return;
    const words=TL.norm(q).split(/\s+/).filter(Boolean);
    const shown=mine().sort(order).filter(n=>{const t=TL.norm(n.text);return words.every(w=>t.includes(w))});
    TL.fill(list,shown.map(noteEl),!shown.length?h("li",{class:"none",text:"No notes match."}):null);
  }

  /* One-time move: notes that were tied to a practice become part of that practice's notes (oldest first), then leave
     the notepad. A practice open in the editor is done later, so the editor can't overwrite it. notesFrom remembers
     which notes were moved, so two devices doing this at once can't add the same text twice. */
  /* Runs a moment after the data settles (several notes can arrive one after another), so each practice is
     updated once, from its latest copy. */
  let mt=0;
  function migrate(){clearTimeout(mt);mt=setTimeout(migrateNow,400)}
  function migrateNow(){
    if(!TL.isLoaded("notes","practices")||!window.Cloud||!Cloud.user)return;
    const open=TL.planOpenId?TL.planOpenId():null;
    const by={};
    TL.data.notes.forEach(n=>{if(n.practiceId&&TL.byId("practices",n.practiceId)&&n.practiceId!==open)(by[n.practiceId]=by[n.practiceId]||[]).push(n)});
    const ids=Object.keys(by);if(!ids.length)return;
    ids.forEach(pid=>{
      const p=TL.byId("practices",pid),done=new Set(p.notesFrom||[]);
      const add=by[pid].filter(n=>!done.has(n.id)).sort((a,b)=>(a.createdAt||0)-(b.createdAt||0)).map(n=>n.text.trim()).filter(Boolean);
      if(add.length)TL.save("practices",{...p,notes:[(p.notes||"").trim(),...add].filter(Boolean).join("\n\n"),notesFrom:[...done,...by[pid].map(n=>n.id)]});
      by[pid].forEach(n=>Cloud.del("notes",n.id));
    });
  }

  document.addEventListener("tl:data",e=>{if(e.detail==="notes"||e.detail==="practices"){if(location.hash.startsWith("#notes"))render();else migrate()}});
  window.addEventListener("hashchange",()=>{if(location.hash.startsWith("#notes"))render()});
  render();
})();
