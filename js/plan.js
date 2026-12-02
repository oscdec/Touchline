/* Plan tab: practices. #plan lists them; #plan/<id> opens one to edit.
   The same editor also edits saved practices in the Library (#library/saved/<id>), which have a name but no date.
   Firestore coaches/{uid}/practices, one document per practice:
   {date: "YYYY-MM-DD", season: "winter-2026", start: "HH:MM" or "", length: minutes, theme (shown as the practice's Title, its main name), players,
    blocks: [{id, drillId (Library item, or none), title, minutes, notes, cats, skills (copies of the item's tags)}],
    locked (true: the plan can't be changed until unlocked), savedAs (saved-practice id, once saved to the Library), from ({kind:"template"|"practice", id}), createdAt, updatedAt}
   Firestore coaches/{uid}/templates (saved practices): {name, length, theme, players, blocks, fromPractice, createdAt, updatedAt}
   The current season (TL.currentSeason) is picked at the top of the tab; the list shows that season, or all.
   Changes save as you type. Beside the plan: Practice Notes (practice.notes, kept with this practice; still editable
   when locked) and the notes from the last practice before it. The Notes tab is a separate notepad (js/notes.js).
   TL.loadIntoPlan(kind, item) puts a saved or past practice into a new or upcoming practice. */
(()=>{
  const {h,icon,ICONS}=TL;
  const planRoot=document.getElementById("planBody"),addBtn=document.getElementById("planAdd");
  let cur=null,curCol=null,root=null,saveTimer=0,blocksEl=null,totalsEl=null,allSeasons=false;
  const seasonBar=document.getElementById("seasonBar"),seasonPick=document.getElementById("seasonPick");
  function paintSeason(){
    const k=TL.currentSeason();
    TL.fill(seasonPick,TL.seasonOptions(k).map(s=>h("option",{value:s,text:TL.seasonLabel(s),selected:s===k})));
    seasonBar.hidden=!TL.isLoaded("settings","practices");
  }
  seasonPick.addEventListener("change",()=>{TL.setSeason(seasonPick.value);TL.toast("Current season: "+TL.seasonLabel(seasonPick.value)+".")});

  const used=p=>(p.blocks||[]).reduce((s,b)=>s+(b.minutes||0),0);
  TL.usedMinutes=used;
  /* A practice is named by its Title (stored as `theme`), with the date after it; untitled ones by their date. */
  TL.practiceTitle=p=>(p.theme||"").trim();
  TL.practiceLabel=p=>TL.practiceTitle(p)?TL.practiceTitle(p)+" · "+TL.dateLabel(p.date):TL.dateLabel(p.date);
  TL.templateName=t=>t.name||t.theme||"Untitled practice";
  TL.sortedPractices=()=>TL.data.practices.slice().sort((a,b)=>(b.date||"").localeCompare(a.date||"")||(b.start||"").localeCompare(a.start||"")||(b.createdAt||0)-(a.createdAt||0));
  const blockId=()=>TL.newId().slice(0,10);
  const TICK='<path d="M5 12.5l4.5 4.5L19 7.5"/>';
  const LOCK='<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
        UNLOCK='<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/>';
  TL.ICONS.lock=LOCK;
  /* copies of blocks for a new practice or a saved one: new ids, and no times from a past run */
  const copyBlocks=bs=>(bs||[]).map(b=>{const c={...b,id:blockId()};delete c.actualSec;delete c.extraSec;return c});
  /* Which editor the address asks for: {col, id} (id null = a list), or null for something else. */
  function route(){
    const [tab,a,b]=location.hash.slice(1).split("/");
    if(tab==="plan")return b==="run"?null:{col:"practices",id:a||null};   // #plan/<id>/run is the timer (js/run.js)
    if(tab==="library"&&a==="saved"&&b)return {col:"templates",id:b};
    return null;
  }

  /* ---- List ---- */
  function summary(p){
    const u=used(p);
    return [p.start?TL.timeLabel(p.start):null,p.length?`${u} of ${p.length} min`:(u?u+" min":null),
      p.players?TL.plural(p.players,"player"):null,TL.plural((p.blocks||[]).length,"block")].filter(Boolean).join(" · ");
  }
  function pcard(p){
    const u=used(p),over=p.length&&u>p.length;
    return h("li",{},h("button",{type:"button",class:"card practice-card","data-id":p.id,onclick:()=>{location.hash="plan/"+p.id}},
      h("div",{class:"card-top"},h("span",{class:"card-title"+(TL.practiceTitle(p)?" as-written":""),text:TL.practiceTitle(p)||TL.dateLabel(p.date,{long:true})}),
        h("span",{class:"pills"},p.run&&!TL.isDone(p)?h("span",{class:"pill",text:p.run.status==="paused"?"Paused":"Running"}):null,
          p.locked?h("span",{class:"pill pill-lock",title:"Locked"},icon(LOCK),"Locked"):null,
          p.date===TL.today()?h("span",{class:"pill",text:"Today"}):null)),
      TL.practiceTitle(p)?h("div",{class:"card-date",text:TL.dateLabel(p.date,{long:true})}):null,
      h("div",{class:"card-meta"},allSeasons||TL.practiceSeason(p)!==TL.currentSeason()?h("span",{class:"season-tag",text:TL.seasonLabel(TL.practiceSeason(p))}):null,h("span",{class:over?"over":"",text:summary(p)})),
      p.length?h("div",{class:"bar small"},h("i",{style:`width:${Math.min(100,u/p.length*100)}%`,class:over?"over":""})):null));
  }
  /* The list never hides a practice you still need: everything from today on is always shown (whatever its season,
     tagged when it isn't the current one); the season switch only narrows Past. The calendar shows every season.
     A practice edited in the last 3 days that isn't otherwise in view gets a "Pick up where you left off" bar. */
  function renderList(){
    addBtn.hidden=true;
    if(TL.waiting(planRoot,"practices","settings"))return;
    const every=TL.sortedPractices(),today=TL.today(),season=TL.currentSeason();
    /* Coming Up: not completed, today on. Not Completed: earlier and never completed (don't count in Insights).
       Completed: run with the timer or marked Complete As Planned. The season switch narrows the last two. */
    const inSeason=list=>allSeasons?list:list.filter(p=>TL.practiceSeason(p)===season);
    const up=every.filter(p=>!TL.isDone(p)&&(p.date||"")>=today).reverse();
    const missedAll=every.filter(p=>!TL.isDone(p)&&(p.date||"")<today),doneAll=every.filter(p=>TL.isDone(p));
    const missed=inSeason(missedAll),past=inSeason(doneAll);
    const hiddenPast=missedAll.length+doneAll.length-missed.length-past.length;
    addBtn.hidden=!every.length;
    const cal=TL.planCalendarShown&&TL.planCalendarShown();
    const filterRow=every.length?h("div",{class:"list-tools"},
      cal?null:TL.chips([["season",TL.seasonLabel(season)],["all","All Seasons"]],{value:allSeasons?"all":"season",name:"Show",onChange:v=>{allSeasons=v==="all";renderList()}}).el,
      TL.planViewSwitch?TL.planViewSwitch():null):null;
    const live=every.find(p=>p.run&&(p.run.status==="running"||p.run.status==="paused"));
    const liveBar=live?h("div",{class:"live-banner",id:"liveBanner"},h("span",{class:"as-written",text:(live.run.status==="paused"?"Paused: ":"Practice running: ")+TL.practiceLabel(live)}),
      h("button",{type:"button",class:"primary small",onclick:()=>TL.runPractice(live)},"Open Timer")):null;
    if(cal){TL.fill(planRoot,liveBar,filterRow,TL.planCalendar(every));return}
    if(!every.length){
      TL.fill(planRoot,h("div",{class:"empty"},
        icon('<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M9 3v4M15 3v4M8 14h4M8 17h7"/>'),
        h("h3",{text:"No Practices Yet"}),
        h("p",{text:"Give it a title and set the date, length and players expected, then fill time blocks from your Library, or load a saved practice. The minutes add up as you go."}),
        h("button",{type:"button",class:"primary",id:"planAddFirst",onclick:newPractice},"Plan A Practice")));
      return;
    }
    const shown=new Set([...up,...missed,...past].map(p=>p.id));
    const recent=every.filter(p=>!shown.has(p.id)&&p.updatedAt&&Date.now()-p.updatedAt<3*864e5).sort((a,b)=>b.updatedAt-a.updatedAt)[0];
    const resume=recent?h("div",{class:"resume-banner",id:"resumeBanner"},
      h("span",{class:"as-written",text:"Pick up where you left off: "+TL.practiceLabel(recent)+" ("+TL.seasonLabel(TL.practiceSeason(recent))+")"}),
      h("button",{type:"button",class:"primary small",onclick:()=>{location.hash="plan/"+recent.id}},"Open")):null;
    const more=hiddenPast?h("p",{class:"hint more-seasons",id:"planMoreSeasons"},
      `${TL.plural(hiddenPast,"practice")} from other seasons not shown. `,
      h("button",{type:"button",class:"link-btn",onclick:()=>{allSeasons=true;renderList()}},"Show All Seasons")):null;
    TL.fill(planRoot,liveBar,resume,filterRow,
      up.length?h("section",{},h("h3",{class:"section-title",text:"Coming Up"}),h("ul",{class:"cards one-col",id:"planUpcoming"},up.map(pcard))):null,
      missed.length?h("section",{},h("h3",{class:"section-title",text:"Not Completed"}),
        h("p",{class:"hint section-hint",text:"Earlier practices that weren't run with the timer or marked complete. They don't count in Insights. Open one to Complete As Planned, or delete it if it didn't happen."}),
        h("ul",{class:"cards one-col",id:"planMissed"},missed.map(pcard))):null,
      past.length?h("section",{},h("h3",{class:"section-title",text:"Completed"}),h("ul",{class:"cards one-col",id:"planPast"},past.map(pcard))):null,
      !up.length&&!missed.length&&!past.length?h("p",{class:"none",text:`Nothing coming up, and no completed practices in ${TL.seasonLabel(season)}.`}):null,
      more,
      !up.length?h("button",{type:"button",class:"primary",id:"planAddSeason",onclick:newPractice},"Plan A Practice"):null);
  }
  TL.planRenderList=()=>{const r=route();if(r&&r.col==="practices"&&!r.id)renderList()};

  function blankPractice(date){
    const last=TL.sortedPractices()[0];
    return {id:TL.newId(),date:date||TL.today(),season:TL.currentSeason(),start:last?.start||"",length:last?.length||60,theme:"",players:last?.players||null,blocks:[]};
  }
  function newPractice(){open(blankPractice(),{fresh:true})}
  TL.newPracticeOn=date=>open(blankPractice(date),{fresh:true});
  /* Open a practice in the editor from an up-to-date copy (the timer hands its copy back this way). */
  TL.planShow=p=>{leave();cur=JSON.parse(JSON.stringify(p));cur.blocks=cur.blocks||[];curCol="practices";location.hash="plan/"+p.id};
  /* Complete As Planned (2026-12-02 6:44 PM): the practice happened without the timer. It moves to Completed and its
     planned times count in Insights. Mark Not Done undoes either kind of completion (timer or as planned). */
  function completePlanned(){
    cur.completedAt=Date.now();flush();renderEditor(cur.id,"practices");
    TL.toast("Completed. It's in Completed, and its planned times count in Insights.",{action:"Undo",ms:8000,
      onAction:()=>{const q=TL.byId("practices",cur.id)||cur;delete q.completedAt;TL.save("practices",q);if(cur&&cur.id===q.id){delete cur.completedAt;renderEditor(cur.id,"practices")}}});
  }
  function notDoneBtn(){return h("button",{type:"button",class:"ghost",id:"planNotDone",onclick:()=>{
    delete cur.completedAt;flush();renderEditor(cur.id,"practices");
    TL.toast("Marked not done. It no longer counts in Insights.",{action:"Undo",ms:8000,
      onAction:()=>{const q=TL.byId("practices",cur.id)||cur;q.completedAt=Date.now();TL.save("practices",q);if(cur&&cur.id===q.id){cur.completedAt=q.completedAt;renderEditor(cur.id,"practices")}}});
  }},"Mark Not Done")}
  /* Discard Run: for a run started by accident (run.js TL.askDiscardRun) */
  function discardBtn(){return h("button",{type:"button",class:"ghost",id:"planDiscard",onclick:()=>{flush();
    TL.askDiscardRun(JSON.parse(JSON.stringify(cur)),q=>{Object.keys(cur).forEach(k=>delete cur[k]);Object.assign(cur,q);flush();renderEditor(cur.id,"practices");
      TL.toast(cur.run?"Run discarded. The earlier run is back.":cur.completedAt?"Run discarded. Back to Completed As Planned.":"Run discarded.",{ms:2500})})}},"Discard Run")}
  function startRun(fresh){flush();const p=JSON.parse(JSON.stringify(cur));leave();TL.runPractice(p,{fresh})}
  /* Show a practice that was just made here (before the database has handed it back). */
  /* Show a practice that was just made here (before the database has handed it back). freshId: made with
     + New Practice and not touched yet; if it's left like that, it isn't kept (no stray empty practices). */
  let freshId=null,dirty=false;
  function open(p,{fresh=false}={}){p.createdAt=Date.now();TL.save("practices",p);leave();cur=JSON.parse(JSON.stringify(p));curCol="practices";
    freshId=fresh?p.id:null;dirty=false;location.hash="plan/"+p.id}
  addBtn.addEventListener("click",newPractice);

  /* ---- Loading a saved or past practice ---- */
  /* Put src's blocks into practice p. mode "replace" also fills length, and theme/players when p has none; "append" adds the blocks at the end. */
  function apply(p,kind,src,mode){
    if(mode==="append")p.blocks=(p.blocks||[]).concat(copyBlocks(src.blocks));
    else{p.blocks=copyBlocks(src.blocks);if(src.length)p.length=src.length;if(!p.theme&&(kind==="template"?TL.templateName(src):src.theme))p.theme=kind==="template"?(src.name||src.theme):src.theme;if(!p.players&&src.players)p.players=src.players}
    p.from={kind,id:src.id};
  }
  const srcName=(kind,s)=>kind==="template"?TL.templateName(s):TL.practiceLabel(s);
  const srcMeta=s=>[TL.plural((s.blocks||[]).length,"block"),used(s)+" min"].join(" · ");
  /* From the Library or the calendar: into a new practice, or into one that's coming up. */
  TL.loadIntoPlan=(kind,src)=>{
    flush();
    const today=TL.today();
    const date=h("input",{type:"date",value:today,id:"loadDate","aria-label":"Date for the new practice"});
    const upcoming=TL.sortedPractices().filter(p=>(p.date||"")>=today&&p.id!==src.id).reverse();
    const go=p=>{s.close();TL.save("practices",p);leave();cur=JSON.parse(JSON.stringify(p));curCol="practices";
      location.hash="plan/"+p.id;TL.toast("Loaded “"+srcName(kind,src)+"”.")};
    const s=TL.sheet({title:"Load Into Plan",cls:"load-sheet",body:h("div",{class:"form"},
      h("p",{class:"as-written load-what"},h("strong",{text:srcName(kind,src)}),h("span",{class:"hint",text:" · "+srcMeta(src)})),
      h("section",{class:"load-sec"},h("h3",{class:"side-title",text:"As A New Practice"}),
        h("div",{class:"inline-add"},date,h("button",{type:"button",class:"primary",id:"loadNew",onclick:()=>{
          const p=blankPractice(date.value||today);p.createdAt=Date.now();apply(p,kind,src,"replace");go(p)}},"Make Practice"))),
      upcoming.length?h("section",{class:"load-sec"},h("h3",{class:"side-title",text:"Or Into One Coming Up"}),
        h("ul",{class:"mini-list",id:"loadUpcoming"},upcoming.map(p=>h("li",{class:"load-row"},
          h("span",{class:"as-written load-name"},TL.practiceLabel(p),h("span",{class:"hint",text:" · "+((p.blocks||[]).length?TL.plural(p.blocks.length,"block"):"empty")})),
          p.locked?h("span",{class:"hint locked-note"},icon(LOCK),"Locked"):(p.blocks||[]).length?[
            h("button",{type:"button",class:"ghost","data-mode":"replace",onclick:()=>{const c=JSON.parse(JSON.stringify(p));apply(c,kind,src,"replace");go(c)}},"Replace"),
            h("button",{type:"button",class:"ghost","data-mode":"append",onclick:()=>{const c=JSON.parse(JSON.stringify(p));apply(c,kind,src,"append");go(c)}},"Add To End")]:
            h("button",{type:"button",class:"ghost","data-mode":"replace",onclick:()=>{const c=JSON.parse(JSON.stringify(p));apply(c,kind,src,"replace");go(c)}},"Fill"))))):null),
      actions:[h("button",{type:"button",class:"ghost",onclick:()=>s.close()},"Cancel")]});
  };
  /* From inside a practice: pick a saved or past practice to load into this one. */
  function loadFrom(){
    let kind=TL.data.templates.length?"template":"practice",q="";
    const list=h("ul",{class:"pick-list",id:"loadList"});
    const tabs=TL.chips([["template","Saved Practices"],["practice","Past Practices"]],{value:kind,name:"Load from",onChange:v=>{kind=v;paint()}});
    const search=h("input",{type:"search",placeholder:"Search","aria-label":"Search practices",oninput:e=>{q=e.target.value;paint()}});
    const paint=()=>{
      const items=kind==="template"?TL.data.templates.slice().sort((a,b)=>TL.templateName(a).localeCompare(TL.templateName(b))):
        TL.sortedPractices().filter(p=>p.id!==cur.id&&(p.date||"")<=TL.today()&&(p.blocks||[]).length);
      const words=TL.norm(q).split(/\s+/).filter(Boolean);
      const shown=items.filter(s=>{const t=TL.norm(srcName(kind,s)+" "+(s.theme||"")+" "+(s.blocks||[]).map(b=>b.title).join(" "));return words.every(w=>t.includes(w))});
      TL.fill(list,shown.map(s=>h("li",{},h("button",{type:"button",class:"pick as-written","data-id":s.id,onclick:()=>choose(s)},
        h("span",{class:"pick-name",text:srcName(kind,s)}),h("span",{class:"hint",text:srcMeta(s)})))),
        !shown.length?h("li",{class:"none",text:items.length?"Nothing matches.":kind==="template"?
          "No saved practices yet. Use Save To Library on a practice, or build one in the Library.":"No past practices with blocks yet."}):null);
    };
    const choose=src=>{
      const doIt=mode=>{apply(cur,kind,src,mode);sh.close();renderEditor(cur.id,"practices");saveSoon();TL.toast("Loaded “"+srcName(kind,src)+"”.")};
      if(!cur.blocks.length){doIt("replace");return}
      const c=TL.sheet({title:"This Practice Has Blocks",cls:"load-mode",body:h("p",{class:"as-written",text:`Replace its ${TL.plural(cur.blocks.length,"block")} with “${srcName(kind,src)}”, or add those blocks to the end?`}),
        actions:[h("button",{type:"button",class:"ghost",onclick:()=>c.close()},"Cancel"),h("span",{class:"grow"}),
          h("button",{type:"button",class:"ghost",id:"loadAppend",onclick:()=>{c.close();doIt("append")}},"Add To End"),
          h("button",{type:"button",class:"primary",id:"loadReplace",onclick:()=>{c.close();doIt("replace")}},"Replace")]});
    };
    const sh=TL.sheet({title:"Load A Practice",wide:true,cls:"loadfrom-sheet",body:h("div",{class:"form"},tabs.el,h("div",{class:"search"},icon(ICONS.search),search),list),
      actions:[h("span",{class:"grow"}),h("button",{type:"button",class:"ghost",onclick:()=>sh.close()},"Cancel")]});
    paint();
  }
  /* Save the open practice to the Library as a saved practice (or update the one it was saved as). */
  /* Save a practice to the Library, with a review first: the name (its title), and every block's minutes and notes can
     be changed or blocks removed; if the timer was used, start from the real times or the planned ones; a note for the
     saved practice. Changes here go into the saved copy only, never back into the practice. */
  function saveToLibrary(practice){
    const p=practice&&practice.id&&!(cur&&cur.id===practice.id)?practice:cur;
    if(p===cur)flush();
    const existing=p.savedAs&&TL.byId("templates",p.savedAs);
    const name=h("input",{type:"text",class:"as-written",id:"saveName",value:TL.practiceTitle(p)||(existing?existing.name:"Practice "+TL.dateLabel(p.date)),autocomplete:"off",maxlength:120});
    const timed=(p.blocks||[]).some(b=>b.actualSec!=null);
    const realMin=b=>b.actualSec!=null?Math.max(1,Math.round(b.actualSec/60)):(p.run&&p.run.status==="done"?0:(b.minutes||0));
    let rows=copyBlocks(p.blocks).map((b,i)=>({...b,planned:b.minutes||0,real:realMin(p.blocks[i])}));
    let useReal=timed;
    rows.forEach(r=>{r.minutes=useReal?r.real:r.planned});
    const list=h("ol",{class:"save-blocks",id:"saveBlocks"});
    const totalEl=h("p",{class:"hint",id:"saveTotal"});
    const paintTotal=()=>{totalEl.textContent=`${TL.plural(rows.length,"block")} · ${rows.reduce((s,r)=>s+(r.minutes||0),0)} min`+(p.length?` (practice length ${p.length})`:"")};
    const paintRows=()=>{
      TL.fill(list,rows.map((r,i)=>{
        const mins=TL.stepper({value:r.minutes,min:0,max:180,step:5,label:"Minutes for "+(r.title||"block "+(i+1)),onChange:v=>{r.minutes=v||0;paintTotal()}});
        const notes=h("textarea",{rows:1,class:"as-written",value:r.notes||"",placeholder:"Notes for this block","aria-label":"Notes for "+(r.title||"block "+(i+1)),
          oninput:e=>{r.notes=e.target.value}});
        const was=r.real!==r.planned&&timed?h("span",{class:"hint",text:r.real?`ran ${r.real} · planned ${r.planned}`:`skipped · planned ${r.planned}`}):null;
        return h("li",{class:"save-block"},
          h("div",{class:"save-block-top"},h("span",{class:"block-num",text:i+1}),h("span",{class:"save-block-t as-written",text:r.title||"Untitled block"}),
            h("button",{type:"button",class:"icon-btn","aria-label":"Leave out "+(r.title||"this block"),onclick:()=>{rows.splice(i,1);paintRows()}},icon(ICONS.close))),
          h("div",{class:"save-block-row"},mins.el,was),notes);
      }));
      if(!rows.length)list.append(h("li",{class:"none",text:"No blocks left to save."}));
      paintTotal();
    };
    const timeChips=timed?TL.chips([["real","Real Times"],["planned","Planned Times"]],{value:"real",name:"Times to save",
      onChange:v=>{useReal=v==="real";rows.forEach(r=>{r.minutes=useReal?r.real:r.planned});paintRows()}}):null;
    const savedNote=h("textarea",{id:"saveNote",rows:2,class:"as-written",value:existing?.notes||p.notes||"",placeholder:"How it went, what to change next time…"});
    const write=(id,keep)=>{
      const blocks=rows.map(({planned,real,...b})=>b);
      const t={...(keep||{}),id,name:name.value.trim()||TL.templateName(p),length:p.length||null,theme:p.theme||"",players:p.players||null,
        blocks,notes:savedNote.value.trim(),fromPractice:p.id};
      TL.save("templates",t);s.close();
      if(cur&&cur.id===p.id){cur.savedAs=id;saveSoon();paintSaved()}
      else TL.save("practices",{...p,savedAs:id});
      TL.toast("Saved to your Library.",{action:"Open",onAction:()=>{location.hash="library/saved/"+id}});
    };
    const s=TL.sheet({title:existing?"Update In Library":"Save To Library",wide:true,cls:"save-sheet",body:h("div",{class:"form"},
      TL.field("Name",name,"Starts as the practice's title."),
      h("p",{class:"hint",text:"Check it before it goes in your Library: change any block's minutes or notes, or leave a block out. This only changes the saved copy, not the practice itself."}),
      timeChips?h("div",{class:"field"},h("span",{class:"label",text:"Start From"}),timeChips.el,h("p",{class:"hint",text:"The timer was used: start from how long each block really ran, or from the plan."})):null,
      list,totalEl,
      TL.field("Notes",savedNote,"Kept with the saved practice."),
      existing?h("p",{class:"hint",text:"It's already saved in your Library. Update that copy, or save this as a new one."}):null),
      actions:[h("button",{type:"button",class:"ghost",onclick:()=>s.close()},"Cancel"),h("span",{class:"grow"}),
        existing?h("button",{type:"button",class:"ghost",id:"saveAsNew",onclick:()=>write(TL.newId())},"Save As New"):null,
        h("button",{type:"button",class:"primary",id:"saveConfirm",onclick:()=>write(existing?existing.id:TL.newId(),existing)},existing?"Update":"Save")]});
    paintRows();
    setTimeout(()=>name.select(),50);
  }
  TL.saveToLibrary=p=>saveToLibrary(p);
  let savedEl=null;
  function paintSaved(){
    if(!savedEl||!cur||curCol!=="practices")return;
    const t=cur.savedAs&&TL.byId("templates",cur.savedAs);
    const done=TL.isDone(cur)&&cur.blocks.length;
    TL.fill(savedEl,
      t?h("p",{class:"saved-line as-written"},"In your Library as “"+TL.templateName(t)+"”. ",h("a",{class:"link-btn",href:"#library/saved/"+t.id},"Open")):
      done?h("div",{class:"save-banner",id:"saveBanner"},h("span",{text:"Practice done? Save the whole thing to your Library to use again."}),
        h("button",{type:"button",class:"primary small",onclick:()=>saveToLibrary()},"Save To Library")):null);
  }

  /* ---- One practice (or saved practice) ---- */
  function saveSoon(){dirty=true;clearTimeout(saveTimer);saveTimer=setTimeout(flush,500);paintTotals()}
  function flush(){clearTimeout(saveTimer);saveTimer=0;if(cur&&curCol)TL.save(curCol,cur)}
  function leave(){
    if(cur){
      /* a saved practice started from scratch and left with nothing in it isn't kept */
      if(curCol==="templates"&&!cur.name&&!cur.theme&&!cur.blocks.length){clearTimeout(saveTimer);saveTimer=0;if(window.Cloud&&Cloud.user)Cloud.del("templates",cur.id)}
      else if(curCol==="practices"&&cur.id===freshId&&!dirty&&!cur.blocks.length&&!cur.theme&&!cur.savedAs&&!cur.run){clearTimeout(saveTimer);saveTimer=0;if(window.Cloud&&Cloud.user)Cloud.del("practices",cur.id)}
      else flush();
    }
    /* clear the old editor away, so only one editor is ever on the page */
    if(cur&&root&&root.contains(blocksEl))root.replaceChildren();
    cur=null;curCol=null;blocksEl=totalsEl=savedEl=null;
  }
  TL.openNewTemplate=t=>{t.createdAt=Date.now();TL.save("templates",t);leave();cur=JSON.parse(JSON.stringify(t));curCol="templates";location.hash="library/saved/"+t.id};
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
      b.actualSec!=null?h("div",{class:"hint block-ran",text:`Ran ${Math.round(b.actualSec/60)} min`+(Math.round(b.actualSec/60)!==(b.minutes||0)?` (planned ${b.minutes||0})`:"")}):null,
      b.drillId?h("div",{class:"block-drill"},
        d?h("button",{type:"button",class:"link-btn as-written",onclick:()=>TL.openDrill(d.id)},"From Library: "+d.name):h("span",{class:"hint",text:"The Library item was deleted."}),
        d&&TL.drillMeta(d)?h("span",{class:"hint",text:TL.drillMeta(d)}):null,
        TL.blockTags(b).cats.map(c=>h("span",{class:"tag cat cat-"+c.toLowerCase(),text:c}))):null,
      notes);
  }
  function renderBlocks(){
    if(!blocksEl)return;
    blocksEl.replaceChildren(...cur.blocks.map(blockEl));
    if(!cur.blocks.length)blocksEl.append(h("li",{class:"none",text:"No blocks yet. Add from your Library or add a block of your own (a water break, a scrimmage)"+(curCol==="practices"?", or load a saved or past practice.":".")}));
    paintTotals();paintSaved();applyLock();
  }
  /* A locked practice: every planning control is switched off (the timer, notes, Copy and Save To Library still work). */
  function applyLock(){
    if(!cur||curCol!=="practices"||!cur.locked||!root)return;
    const main=root.querySelector(".plan-main");if(!main)return;
    main.querySelectorAll(".panel.form input,.panel.form select,.panel.form textarea,.panel.form button,#planBlocks input,#planBlocks textarea,#planBlocks button:not(.link-btn),.add-row button")
      .forEach(e=>{e.disabled=true});
  }
  const fromDrill=d=>({drillId:d.id,title:d.name||"",minutes:d.minutes||10,cats:d.cats||[],skills:d.skills||[]});
  TL.blockFromDrill=fromDrill;
  function addBlock(b){cur.blocks.push({id:blockId(),title:"",minutes:10,notes:"",...b});renderBlocks();saveSoon()}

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
    const types=TL.chips([["","All"],"Drill","Game"],{value:"",name:"Type",onChange:v=>{type=v;paint()}});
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

  function renderEditor(id,col){
    root=col==="templates"?document.getElementById("savedBody"):planRoot;
    if(col==="practices")addBtn.hidden=true;
    if(TL.waiting(root,col,"drills","templates"))return;
    if(!cur||cur.id!==id||curCol!==col){
      leave();
      const p=TL.byId(col,id);
      const back=col==="templates"?["#library/saved","Saved Practices"]:["#plan","All Practices"];
      if(!p){TL.fill(root,h("div",{class:"empty"},h("h3",{text:col==="templates"?"Saved Practice Not Found":"Practice Not Found"}),
        h("p",{text:"It may have been deleted."}),h("a",{class:"primary btn-link",href:back[0]},back[1])));return}
      cur=JSON.parse(JSON.stringify(p));cur.blocks=cur.blocks||[];curCol=col;
    }
    const p=cur,isT=col==="templates";
    const length=TL.stepper({value:p.length,min:0,max:240,step:5,label:"Length in minutes",onChange:v=>{p.length=v;saveSoon()}});
    const players=TL.stepper({value:p.players,min:0,max:40,step:1,label:"Players expected",onChange:v=>{p.players=v||null;saveSoon()}});
    const theme=h("input",{type:"text",class:"as-written title-input",value:p.theme||"",id:"pTheme",placeholder:"Name this practice",autocomplete:"off",
      oninput:e=>{p.theme=e.target.value;if(titleEl&&!isT)paintHeading();saveSoon()}});
    totalsEl=h("div",{class:"totals",id:"planTotals",role:"status"});
    blocksEl=h("ol",{class:"blocks",id:"planBlocks"});
    savedEl=isT?null:h("div",{class:"saved-slot",id:"savedSlot"});
    let titleEl,top,bar,side=null,runEl=null,paintHeading=()=>{};
    if(isT){
      const name=h("input",{type:"text",class:"as-written",id:"tName",value:p.name||"",placeholder:"Name this practice",autocomplete:"off",oninput:e=>{p.name=e.target.value;saveSoon()}});
      const del=()=>{const gone=TL.byId("templates",cur.id)||cur;clearTimeout(saveTimer);saveTimer=0;cur=null;curCol=null;
        TL.remove("templates",gone,"Saved practice");location.hash="library/saved"};
      bar=h("div",{class:"editor-bar"},
        h("a",{class:"ghost btn-link",href:"#library/saved",id:"planBack",onclick:flush},icon(ICONS.back),"Saved Practices"),
        h("span",{class:"grow"}),
        h("button",{type:"button",class:"primary",id:"tLoad",onclick:()=>{flush();TL.loadIntoPlan("template",cur)}},"Load Into Plan"),
        h("button",{type:"button",class:"ghost danger",id:"planDelete","aria-label":"Delete saved practice",onclick:del},icon(ICONS.trash),h("span",{class:"lbl",text:"Delete"})));
      titleEl=h("p",{class:"hint",text:"A saved practice. Changes here are kept in your Library; Load Into Plan puts a copy into a practice."});
      const tNotes=h("textarea",{id:"tNotes",rows:2,class:"as-written",value:p.notes||"",placeholder:"How it went, what to change next time…",oninput:e=>{p.notes=e.target.value;saveSoon()}});
      top=h("div",{class:"panel form"},TL.field("Title",name,"Its name in the Library; it becomes the practice's title when loaded into Plan."),
        h("div",{class:"field-row"},
          h("div",{class:"field"},h("span",{class:"label",text:"Length (Min)"}),length.el),
          h("div",{class:"field"},h("span",{class:"label",text:"Players Expected"}),players.el)),
        TL.field("Notes",tNotes));
    }else{
      const date=h("input",{type:"date",value:p.date||"",id:"pDate",onchange:e=>{p.date=e.target.value;paintHeading();paintLast();saveSoon()}});
      const start=h("input",{type:"time",value:p.start||"",id:"pStart",onchange:e=>{p.start=e.target.value;saveSoon()}});
      if(!p.season)p.season=TL.practiceSeason(p);
      const season=TL.seasonSelect(p.season,{id:"pSeason",onChange:v=>{p.season=v;saveSoon()}});
      const copy=()=>{flush();const c=JSON.parse(JSON.stringify(cur));
        c.id=TL.newId();c.date=TL.today();c.season=TL.currentSeason();c.blocks=copyBlocks(c.blocks);delete c.savedAs;delete c.locked;delete c.run;delete c.notes;delete c.notesFrom;
        open(c);TL.toast("Copied. You're now in the new practice.")};
      const del=()=>{const gone=TL.byId("practices",cur.id)||cur;clearTimeout(saveTimer);saveTimer=0;cur=null;curCol=null;
        TL.remove("practices",gone,"Practice");location.hash="plan"};
      bar=h("div",{class:"editor-bar"},
        h("a",{class:"ghost btn-link",href:"#plan",id:"planBack",onclick:flush},icon(ICONS.back),"All Practices"),
        h("span",{class:"grow"}),
        h("button",{type:"button",class:"ghost",id:"planSave","aria-label":"Save to Library",onclick:()=>saveToLibrary()},icon('<path d="M6 4h12v17l-6-4-6 4z"/>'),h("span",{class:"lbl",text:"Save To Library"})),
        h("button",{type:"button",class:"ghost",id:"planCopy","aria-label":"Copy as a new practice",onclick:copy},icon(ICONS.copy),h("span",{class:"lbl",text:"Copy"})),
        h("button",{type:"button",class:"ghost lock-btn",id:"planLock","aria-pressed":p.locked?"true":"false","aria-label":p.locked?"Unlock practice":"Lock practice",
          onclick:()=>{cur.locked=!cur.locked;if(!cur.locked)delete cur.locked;flush();renderEditor(cur.id,"practices");
            TL.toast(cur.locked?"Locked. The plan can't be changed until you unlock it.":"Unlocked. You can change the plan again.")}},
          icon(p.locked?LOCK:UNLOCK),h("span",{class:"lbl",text:p.locked?"Unlock":"Lock"})),
        p.locked?null:h("button",{type:"button",class:"ghost danger",id:"planDelete","aria-label":"Delete practice",onclick:del},icon(ICONS.trash),h("span",{class:"lbl",text:"Delete"})));
      titleEl=h("div",{class:"editor-heading"});
      paintHeading=()=>TL.fill(titleEl,h("h3",{class:"editor-title"+(TL.practiceTitle(cur)?" as-written":""),id:"planHeading",text:TL.practiceTitle(cur)||TL.dateLabel(cur.date,{long:true})}),
        TL.practiceTitle(cur)?h("p",{class:"editor-date",text:TL.dateLabel(cur.date,{long:true})}):null);
      paintHeading();
      top=h("div",{class:"panel form"},
        TL.field("Title",theme),
        h("div",{class:"field-row three"},TL.field("Date",date),TL.field("Start Time",start),TL.field("Season",season)),
        h("div",{class:"field-row"},
          h("div",{class:"field"},h("span",{class:"label",text:"Length (Min)"}),length.el),
          h("div",{class:"field"},h("span",{class:"label",text:"Players Expected"}),players.el)));
      side=h("aside",{class:"plan-side",id:"planSide"});
      const r=p.run,ran=r&&r.status==="done",planned=!r&&!!p.completedAt;
      const restart=()=>{const s=TL.sheet({title:ran?"Start The Timer Again?":"Start The Timer?",body:h("p",{text:"This starts from the first block, and the new run's times replace what's recorded now. If you Discard Run, it goes back to how it is now."}),
        actions:[h("button",{type:"button",class:"ghost",onclick:()=>s.close()},"Cancel"),h("span",{class:"grow"}),
          h("button",{type:"button",class:"primary",id:"planRestart",onclick:()=>{s.close();startRun(true)}},"Start Again")]})};
      runEl=h("div",{class:"run-row",id:"runRow"},
        r&&!ran?[h("button",{type:"button",class:"primary big",id:"planStart",onclick:()=>startRun(false)},icon('<path d="M8 5v14l11-7z"/>'),r.status==="paused"?"Timer Paused · Open":"Timer Running · Open"),discardBtn()]:
        ran?[h("span",{class:"run-row-t done-line",id:"planDoneLine"},icon(TICK),`Completed with the timer on ${TL.dateLabel(new Date(r.startedAt).toISOString().slice(0,10))}: ${Math.round(TL.practiceMinutes(p))} min of ${used(p)} planned.`),
             h("button",{type:"button",class:"ghost",id:"planStart",onclick:restart},"Start Again"),discardBtn()]:
        planned?[h("span",{class:"run-row-t done-line",id:"planDoneLine"},icon(TICK),`Completed as planned: ${used(p)} min.`),
             h("button",{type:"button",class:"ghost",id:"planStart",onclick:restart},"Start Timer"),notDoneBtn()]:
        [h("button",{type:"button",class:"primary big",id:"planStart",disabled:!p.blocks.length,onclick:()=>startRun(true)},icon('<path d="M8 5v14l11-7z"/>'),"Start Practice"),
         h("button",{type:"button",class:"ghost big",id:"planComplete",disabled:!p.blocks.length,onclick:completePlanned},icon(TICK),"Complete As Planned")],
        !r&&!p.completedAt?h("span",{class:"hint",id:"planRunHint",text:p.blocks.length?"Ran it without the timer? Complete As Planned counts the planned times in Insights.":"Add blocks, then start the timer at practice, or Complete As Planned afterwards."}):null);
    }
    const lockNote=!isT&&p.locked?h("div",{class:"lock-banner",id:"lockBanner"},icon(LOCK),
      h("span",{text:"Locked. The plan can't be changed. You can still run the timer, copy it or save it to the Library."}),
      h("button",{type:"button",class:"ghost",onclick:()=>document.getElementById("planLock").click()},"Unlock")):null;
    TL.fill(root,bar,lockNote,
      h("div",{class:"plan-grid"+(isT?" solo":"")+(lockNote?" is-locked":"")},
        h("div",{class:"plan-main"},
          titleEl,runEl,savedEl,top,totalsEl,blocksEl,
          h("div",{class:"add-row"},
            h("button",{type:"button",class:"primary",id:"planPick",onclick:picker},icon(ICONS.plus),"Add From Library"),
            h("button",{type:"button",class:"ghost",id:"planOwn",onclick:()=>{addBlock({});const t=blocksEl.querySelectorAll(".block-title");t[t.length-1]?.focus()}},"Add Your Own Block"),
            isT?null:h("button",{type:"button",class:"ghost",id:"planLoad",onclick:loadFrom},"Load A Saved Or Past Practice"))),
        side));
    renderBlocks();
    if(side)paintSide(side);
  }

  /* Beside the plan: this practice's notes, and the notes from the practice before it. */
  function paintSide(side){
    const notes=h("textarea",{id:"practiceNotes",rows:6,class:"as-written",value:cur.notes||"",placeholder:"How it went, what to change next time…",
      "aria-label":"Practice notes",oninput:e=>{cur.notes=e.target.value;saveSoon()}});
    TL.fill(side,h("div",{class:"side-head"},h("h3",{text:"Practice Notes"})),notes,
      h("p",{class:"hint",text:"Kept with this practice, and shown beside the plan when you build the next one."}),
      h("div",{id:"sideLast"}));
    paintLast();
  }
  function paintLast(){
    const el=document.getElementById("sideLast");if(!el||!cur)return;
    const prev=TL.sortedPractices().find(x=>x.id!==cur.id&&(x.date||"")<(cur.date||"")&&(x.notes||"").trim());
    TL.fill(el,prev?h("section",{class:"side-sec"},h("h4",{class:"side-title as-written",text:"From "+TL.practiceLabel(prev)}),
      h("p",{class:"as-written prev-notes",text:prev.notes})):null);
  }

  function render(){
    paintSeason();
    const r=route();
    if(!r){leave();return}                      // another tab
    if(r.id){renderEditor(r.id,r.col);return}
    if(r.col==="practices"){leave();renderList()}
  }
  TL.planEditorOpen=()=>!!cur;
  window.addEventListener("hashchange",render);
  document.addEventListener("tl:data",e=>{
    const r=route();
    if(!r)return;
    if(r.col==="practices"&&(e.detail==="settings"||e.detail==="practices"))paintSeason();
    if(!r.id){if(r.col==="practices"&&["practices","settings","templates"].includes(e.detail))renderList();return}
    if(e.detail===r.col&&cur&&!TL.byId(r.col,r.id)&&!saveTimer&&Date.now()-(cur.createdAt||0)>3000){
      /* deleted on the other device */
      cur=null;curCol=null;renderEditor(r.id,r.col);return}
    if(!cur){renderEditor(r.id,r.col);return}
    if(e.detail==="templates")paintSaved();
    if(e.detail==="practices"&&curCol==="practices")paintLast();
    if(e.detail==="drills"&&!root.contains(document.activeElement))renderBlocks();
  });
  TL.planOpenId=()=>cur&&curCol==="practices"?cur.id:null;
  render();
})();
