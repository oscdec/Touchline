/* Plan tab: practices. #plan lists them; #plan/<id> opens one to edit.
   Firestore coaches/{uid}/practices, one document per practice:
   {date: "YYYY-MM-DD", season: "fall-2026", start: "HH:MM" or "", length: minutes, theme, players,
    blocks: [{id, drillId (Library item, or none), title, minutes, notes, cats, skills (copies of the item's tags)}],
    savedAs (saved-practice id, once saved to the Library), from ({kind:"template"|"practice", id}), createdAt, updatedAt}
   The current season (TL.currentSeason) is picked at the top of the tab; the list shows that season, or all.
   Changes save as you type. The Notes tab fills the side panel through TL.planNotesPanel(practice, el). */
(()=>{
  const {h,icon,ICONS}=TL;
  const root=document.getElementById("planBody"),addBtn=document.getElementById("planAdd");
  let cur=null,saveTimer=0,blocksEl=null,totalsEl=null,allSeasons=false;
  const seasonBar=document.getElementById("seasonBar"),seasonPick=document.getElementById("seasonPick");
  function paintSeason(){
    const k=TL.currentSeason();
    TL.fill(seasonPick,TL.seasonOptions(k).map(s=>h("option",{value:s,text:TL.seasonLabel(s),selected:s===k})));
    seasonBar.hidden=!TL.isLoaded("settings","practices");
  }
  seasonPick.addEventListener("change",()=>{TL.setSeason(seasonPick.value);TL.toast("Current season: "+TL.seasonLabel(seasonPick.value)+".")});

  const used=p=>(p.blocks||[]).reduce((s,b)=>s+(b.minutes||0),0);
  TL.practiceLabel=p=>TL.dateLabel(p.date)+(p.theme?" · "+p.theme:"");
  TL.sortedPractices=()=>TL.data.practices.slice().sort((a,b)=>(b.date||"").localeCompare(a.date||"")||(b.start||"").localeCompare(a.start||"")||(b.createdAt||0)-(a.createdAt||0));
  const routeId=()=>{const [tab,id]=location.hash.slice(1).split("/");return tab==="plan"?id||null:undefined};

  /* ---- List ---- */
  function summary(p){
    const u=used(p);
    return [p.start?TL.timeLabel(p.start):null,p.length?`${u} of ${p.length} min`:(u?u+" min":null),
      p.players?TL.plural(p.players,"player"):null,TL.plural((p.blocks||[]).length,"block")].filter(Boolean).join(" · ");
  }
  function pcard(p){
    const u=used(p),over=p.length&&u>p.length;
    return h("li",{},h("button",{type:"button",class:"card practice-card","data-id":p.id,onclick:()=>{location.hash="plan/"+p.id}},
      h("div",{class:"card-top"},h("span",{class:"card-title",text:TL.dateLabel(p.date,{long:true})}),
        p.date===TL.today()?h("span",{class:"pill",text:"Today"}):null),
      p.theme?h("div",{class:"as-written theme",text:p.theme}):null,
      h("div",{class:"card-meta"},allSeasons?h("span",{class:"season-tag",text:TL.seasonLabel(TL.practiceSeason(p))}):null,h("span",{class:over?"over":"",text:summary(p)})),
      p.length?h("div",{class:"bar small"},h("i",{style:`width:${Math.min(100,u/p.length*100)}%`,class:over?"over":""})):null));
  }
  function renderList(){
    addBtn.hidden=true;
    if(TL.waiting(root,"practices"))return;
    const every=TL.sortedPractices(),today=TL.today(),season=TL.currentSeason();
    const all=allSeasons?every:every.filter(p=>TL.practiceSeason(p)===season);
    addBtn.hidden=!every.length;
    const filterRow=every.length?h("div",{class:"list-tools"},
      TL.chips([["season",TL.seasonLabel(season)],["all","All Seasons"]],{value:allSeasons?"all":"season",name:"Show",onChange:v=>{allSeasons=v==="all";renderList()}}).el):null;
    if(every.length&&!all.length){
      TL.fill(root,filterRow,h("p",{class:"none",text:`No practices in ${TL.seasonLabel(season)} yet.`}),
        h("button",{type:"button",class:"primary",id:"planAddSeason",onclick:newPractice},"Plan A Practice"));
      return;
    }
    if(!all.length){
      root.replaceChildren(h("div",{class:"empty"},
        icon('<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M9 3v4M15 3v4M8 14h4M8 17h7"/>'),
        h("h3",{text:"No Practices Yet"}),
        h("p",{text:"Set the date, length, theme and players expected, then fill time blocks from your Library. The minutes add up as you go."}),
        h("button",{type:"button",class:"primary",id:"planAddFirst",onclick:newPractice},"Plan A Practice")));
      return;
    }
    const up=all.filter(p=>(p.date||"")>=today).reverse(),past=all.filter(p=>(p.date||"")<today);
    TL.fill(root,filterRow,
      up.length?h("section",{},h("h3",{class:"section-title",text:"Coming Up"}),h("ul",{class:"cards one-col",id:"planUpcoming"},up.map(pcard))):null,
      past.length?h("section",{},h("h3",{class:"section-title",text:"Past"}),h("ul",{class:"cards one-col",id:"planPast"},past.map(pcard))):null);
  }

  function newPractice(){
    const last=TL.sortedPractices()[0];
    open({id:TL.newId(),date:TL.today(),season:TL.currentSeason(),start:last?.start||"",length:last?.length||60,theme:"",players:last?.players||null,blocks:[]});
  }
  /* Show a practice that was just made here (before the database has handed it back). */
  function open(p){p.createdAt=Date.now();TL.save("practices",p);cur=JSON.parse(JSON.stringify(p));location.hash="plan/"+p.id}
  addBtn.addEventListener("click",newPractice);

  /* ---- One practice ---- */
  function saveSoon(){clearTimeout(saveTimer);saveTimer=setTimeout(flush,500);paintTotals()}
  function flush(){clearTimeout(saveTimer);saveTimer=0;if(cur)TL.save("practices",cur)}
  addEventListener("pagehide",flush);
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden"&&saveTimer)flush()});

  function paintTotals(){
    if(!totalsEl||!cur)return;
    const u=used(cur),L=cur.length||0,left=L-u;
    const msg=!L?`${u} min planned`:left>0?`${left} min left to fill`:left<0?`${-left} min over`:"Right on time";
    TL.fill(totalsEl,
      h("div",{class:"totals-top"},h("strong",{text:L?`${u} of ${L} min`:`${u} min`}),h("span",{class:left<0?"over":"",text:msg})),
      L?h("div",{class:"bar"},h("i",{style:`width:${Math.min(100,u/L*100)}%`,class:left<0?"over":""})):null);
    totalsEl.dataset.used=u;
    /* clock times beside each block */
    if(blocksEl)[...blocksEl.querySelectorAll(".block")].forEach((el,i)=>{
      const t=el.querySelector(".block-time");if(!t)return;
      if(!cur.start){t.textContent="";return}
      const before=cur.blocks.slice(0,i).reduce((s,b)=>s+(b.minutes||0),0);
      t.textContent=TL.timeLabel(TL.addMinutes(cur.start,before))+"–"+TL.timeLabel(TL.addMinutes(cur.start,before+(cur.blocks[i].minutes||0)));
    });
  }

  function blockEl(b,i){
    const d=b.drillId?TL.byId("drills",b.drillId):null;
    const title=h("input",{type:"text",class:"block-title as-written",value:b.title||"",placeholder:"Block name","aria-label":"Block "+(i+1)+" name",
      oninput:e=>{b.title=e.target.value;saveSoon()}});
    const mins=TL.stepper({value:b.minutes,min:0,max:180,step:5,label:"Block "+(i+1)+" minutes",onChange:v=>{b.minutes=v||0;saveSoon()}});
    const notes=h("textarea",{rows:1,class:"block-notes as-written",value:b.notes||"",placeholder:"Notes for this block","aria-label":"Block "+(i+1)+" notes",
      oninput:e=>{b.notes=e.target.value;saveSoon()}});
    const move=(dir)=>{const j=i+dir;if(j<0||j>=cur.blocks.length)return;[cur.blocks[i],cur.blocks[j]]=[cur.blocks[j],cur.blocks[i]];renderBlocks();saveSoon()};
    const removeB=()=>{const gone=cur.blocks.splice(i,1)[0];renderBlocks();saveSoon();
      TL.toast("Block removed.",{action:"Undo",onAction:()=>{if(!cur)return;cur.blocks.splice(Math.min(i,cur.blocks.length),0,gone);renderBlocks();saveSoon()}})};
    return h("li",{class:"block","data-id":b.id},
      h("div",{class:"block-head"},h("span",{class:"block-num",text:i+1}),h("span",{class:"block-time"}),
        h("span",{class:"grow"}),
        h("button",{type:"button",class:"icon-btn","aria-label":"Move up",disabled:i===0,onclick:()=>move(-1)},icon(ICONS.up)),
        h("button",{type:"button",class:"icon-btn","aria-label":"Move down",disabled:i===cur.blocks.length-1,onclick:()=>move(1)},icon(ICONS.down)),
        h("button",{type:"button",class:"icon-btn","aria-label":"Remove block",onclick:removeB},icon(ICONS.trash))),
      h("div",{class:"block-main"},title,mins.el),
      b.drillId?h("div",{class:"block-drill"},
        d?h("button",{type:"button",class:"link-btn as-written",onclick:()=>TL.openDrill(d.id)},"From Library: "+d.name):h("span",{class:"hint",text:"The Library item was deleted."}),
        d&&TL.drillMeta(d)?h("span",{class:"hint",text:TL.drillMeta(d)}):null,
        TL.blockTags(b).cats.map(c=>h("span",{class:"tag cat cat-"+c.toLowerCase(),text:c}))):null,
      notes);
  }
  function renderBlocks(){
    if(!blocksEl)return;
    blocksEl.replaceChildren(...cur.blocks.map(blockEl));
    if(!cur.blocks.length)blocksEl.append(h("li",{class:"none",text:"No blocks yet. Add from your Library, or add a block of your own (a water break, a scrimmage)."}));
    paintTotals();
  }
  const fromDrill=d=>({drillId:d.id,title:d.name||"",minutes:d.minutes||10,cats:d.cats||[],skills:d.skills||[]});
  TL.blockFromDrill=fromDrill;
  function addBlock(b){cur.blocks.push({id:TL.newId().slice(0,10),title:"",minutes:10,notes:"",...b});renderBlocks();saveSoon()}

  function picker(){
    let q="",type="",added=0;
    const list=h("ul",{class:"pick-list",id:"pickList"});
    const status=h("p",{class:"hint pick-status",role:"status"});
    const paint=()=>{
      const all=TL.data.drills.slice().sort(TL.byName);
      if(!all.length){list.replaceChildren(h("li",{class:"none",text:"Your Library is empty. Add an item and it goes straight into this practice."}));return}
      const shown=all.filter(d=>TL.drillMatches(d,{q,type}));
      list.replaceChildren(...shown.map(d=>{
        const fits=!cur.players||((!d.playersMin||cur.players>=d.playersMin)&&(!d.playersMax||cur.players<=d.playersMax));
        return h("li",{},h("button",{type:"button",class:"pick as-written","data-id":d.id,onclick:e=>{
          addBlock(fromDrill(d));added++;
          e.currentTarget.classList.add("added");status.textContent=`Added ${TL.plural(added,"block")}. Tap Done when finished.`}},
          h("span",{class:"pick-name",text:d.name}),
          h("span",{class:"hint",text:TL.drillMeta(d)+(fits?"":" · not for "+cur.players)})));
      }));
      if(!shown.length)list.append(h("li",{class:"none",text:"Nothing matches."}));
    };
    const search=h("input",{type:"search",placeholder:"Search the Library","aria-label":"Search the Library",oninput:e=>{q=e.target.value;paint()}});
    const types=TL.chips([["","All"],"Drill","Exercise","Game"],{value:"",name:"Type",onChange:v=>{type=v;paint()}});
    const onData=e=>{if(e.detail==="drills")paint()};
    document.addEventListener("tl:data",onData);
    const s=TL.sheet({title:"Add From Library",wide:true,cls:"pick-sheet",onClose:()=>document.removeEventListener("tl:data",onData),
      body:h("div",{class:"form"},h("div",{class:"search"},icon(ICONS.search),search),types.el,list,status),
      actions:[h("button",{type:"button",class:"ghost",id:"pickNew",onclick:()=>TL.openDrill(null,{onSaved:(id,d)=>{
          addBlock(fromDrill({...d,id}));added++;
          status.textContent=`Added ${TL.plural(added,"block")}. Tap Done when finished.`;paint()}})},"New Library Item"),
        h("span",{class:"grow"}),h("button",{type:"button",class:"primary",onclick:()=>s.close()},"Done")]});
    paint();
  }

  function renderEditor(id){
    addBtn.hidden=true;
    if(TL.waiting(root,"practices","drills"))return;
    if(!cur||cur.id!==id){
      const p=TL.byId("practices",id);
      if(!p){cur=null;root.replaceChildren(h("div",{class:"empty"},h("h3",{text:"Practice Not Found"}),
        h("p",{text:"It may have been deleted."}),h("a",{class:"primary btn-link",href:"#plan"},"All Practices")));return}
      cur=JSON.parse(JSON.stringify(p));cur.blocks=cur.blocks||[];
    }
    const p=cur;
    const date=h("input",{type:"date",value:p.date||"",id:"pDate",onchange:e=>{p.date=e.target.value;titleEl.textContent=TL.dateLabel(p.date,{long:true});saveSoon()}});
    const start=h("input",{type:"time",value:p.start||"",id:"pStart",onchange:e=>{p.start=e.target.value;saveSoon()}});
    if(!p.season)p.season=TL.practiceSeason(p);
    const season=TL.seasonSelect(p.season,{id:"pSeason",onChange:v=>{p.season=v;saveSoon()}});
    const length=TL.stepper({value:p.length,min:0,max:240,step:5,label:"Length in minutes",onChange:v=>{p.length=v;saveSoon()}});
    const players=TL.stepper({value:p.players,min:0,max:40,step:1,label:"Players expected",onChange:v=>{p.players=v||null;saveSoon()}});
    const theme=h("input",{type:"text",class:"as-written",value:p.theme||"",id:"pTheme",placeholder:"What this practice works on",autocomplete:"off",oninput:e=>{p.theme=e.target.value;saveSoon()}});
    const titleEl=h("h3",{class:"editor-title",text:TL.dateLabel(p.date,{long:true})});
    totalsEl=h("div",{class:"totals",id:"planTotals",role:"status"});
    blocksEl=h("ol",{class:"blocks",id:"planBlocks"});
    const side=h("aside",{class:"plan-side",id:"planSide"});
    const copy=()=>{flush();const c=JSON.parse(JSON.stringify(cur));
      c.id=TL.newId();c.date=TL.today();c.blocks=c.blocks.map(b=>({...b,id:TL.newId().slice(0,10)}));
      open(c);TL.toast("Copied. You're now in the new practice.")};
    const del=()=>{const gone=TL.byId("practices",cur.id)||cur;clearTimeout(saveTimer);saveTimer=0;cur=null;
      TL.remove("practices",gone,"Practice");location.hash="plan"};

    root.replaceChildren(
      h("div",{class:"editor-bar"},
        h("a",{class:"ghost btn-link",href:"#plan",id:"planBack",onclick:flush},icon(ICONS.back),"All Practices"),
        h("span",{class:"grow"}),
        h("button",{type:"button",class:"ghost",id:"planCopy","aria-label":"Copy as a new practice",onclick:copy},icon(ICONS.copy),h("span",{class:"lbl",text:"Copy"})),
        h("button",{type:"button",class:"ghost danger",id:"planDelete","aria-label":"Delete practice",onclick:del},icon(ICONS.trash),h("span",{class:"lbl",text:"Delete"}))),
      h("div",{class:"plan-grid"},
        h("div",{class:"plan-main"},
          titleEl,
          h("div",{class:"panel form"},
            h("div",{class:"field-row three"},TL.field("Date",date),TL.field("Start Time",start),TL.field("Season",season)),
            h("div",{class:"field-row"},
              h("div",{class:"field"},h("span",{class:"label",text:"Length (Min)"}),length.el),
              h("div",{class:"field"},h("span",{class:"label",text:"Players Expected"}),players.el)),
            TL.field("Theme",theme)),
          totalsEl,
          blocksEl,
          h("div",{class:"add-row"},
            h("button",{type:"button",class:"primary",id:"planPick",onclick:picker},icon(ICONS.plus),"Add From Library"),
            h("button",{type:"button",class:"ghost",id:"planOwn",onclick:()=>{addBlock({});const t=blocksEl.querySelectorAll(".block-title");t[t.length-1]?.focus()}},"Add Your Own Block"))),
        side));
    renderBlocks();
    if(TL.planNotesPanel)TL.planNotesPanel(cur,side);else side.remove();
  }

  function render(){
    paintSeason();
    const id=routeId();
    if(id===undefined){flush();return}           // another tab
    if(id){renderEditor(id);return}
    if(cur){flush();cur=null}
    blocksEl=totalsEl=null;renderList();
  }
  window.addEventListener("hashchange",render);
  document.addEventListener("tl:data",e=>{
    const id=routeId();
    if(id===undefined)return;
    if(e.detail==="settings"||e.detail==="practices")paintSeason();
    if(!id){if(e.detail==="practices"||e.detail==="settings")renderList();return}
    if(e.detail==="practices"&&!TL.byId("practices",id)&&!saveTimer){
      /* deleted on the other device */
      cur=null;renderEditor(id);return}
    if(!cur){renderEditor(id);return}
    if(e.detail==="drills"&&!root.contains(document.activeElement))renderBlocks();
  });
  TL.planRefresh=()=>{if(cur&&TL.planNotesPanel){const side=document.getElementById("planSide");if(side)TL.planNotesPanel(cur,side)}};
  render();
})();
