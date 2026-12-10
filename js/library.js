/* Library tab: drills and games; search and filter.
   Two classes of tags: the Big 4 categories (Physical, Technical, Tactical, Psychological: TL.CATS, fixed) and Your Tags,
   more specific ones Kyle makes up as he goes (stored as `skills`; start empty; rename/delete in Manage Tags).
   Firestore coaches/{uid}/drills, one document per item:
   {name, type: "Drill"|"Game" (older items may say "Exercise": shown and filtered as Drill, saved as Drill when edited), cats: [Big 4, any number], skills: [Your Tags], playersMin, playersMax, minutes,
    setup, points, equipment, link, createdAt, updatedAt}
   Boards attach themselves to an item (board.drillId), so this tab lists them but doesn't store them.
   Other tabs use TL.openDrill(id) to show an item and TL.drillMeta(item) for its one-line summary. */
(()=>{
  const {h,icon,ICONS}=TL;
  const TYPES=["Drill","Game"];   // Exercise dropped 2026-12-01 (Kyle); an old "Exercise" counts as a Drill
  /* Kyle's reminder beside the Big 4 (asked 2026-12-01, "for the next few weeks"). Set to [] to take it away. */
  const BIG4_REMINDER=[["Technical","How do I do it?"],["Tactical","What should I do and why?"]];
  const reminder=id=>BIG4_REMINDER.length?h("p",{class:"big4-reminder",id},
    BIG4_REMINDER.map(([c,q])=>h("span",{},h("span",{class:"tag cat cat-"+c.toLowerCase(),text:c}),h("span",{class:"as-written",text:"“"+q+"”"})))):null;
  const typeOf=d=>d.type==="Exercise"?"Drill":d.type;
  TL.drillType=typeOf;
  const LENGTHS=[["","Any Length"],["5","Up To 5 Min"],["10","Up To 10 Min"],["15","Up To 15 Min"],["20","Up To 20 Min"],["30","Up To 30 Min"]];

  const root=document.getElementById("libBody");
  const f={q:"",type:"",cat:"",skill:"",players:"",max:""};

  const allSkills=()=>{const s=new Set();TL.data.drills.forEach(d=>(d.skills||[]).forEach(k=>s.add(k)));return [...s].sort((a,b)=>a.localeCompare(b,undefined,{sensitivity:"base"}))};
  TL.allTags=allSkills;
  const usedSkills=()=>{const s=new Set();TL.data.drills.forEach(d=>(d.skills||[]).forEach(k=>s.add(k)));
    return [...s].sort((a,b)=>a.localeCompare(b))};

  TL.drillMeta=d=>[typeOf(d),TL.mins(d.minutes),TL.players(d.playersMin,d.playersMax)].filter(Boolean).join(" · ");

  function matches(d,{q,type,cat,skill,players,max}){
    if(type&&typeOf(d)!==type)return false;
    if(cat&&!(d.cats||[]).includes(cat))return false;
    if(skill&&!(d.skills||[]).includes(skill))return false;
    if(players){const n=+players;if((d.playersMin&&n<d.playersMin)||(d.playersMax&&n>d.playersMax))return false}
    if(max&&!(d.minutes&&d.minutes<=+max))return false;
    if(q){
      const hay=TL.norm([d.name,d.type,(d.cats||[]).join(" "),(d.skills||[]).join(" "),d.setup,d.points,d.equipment].join(" "));
      if(!TL.norm(q).split(/\s+/).filter(Boolean).every(w=>hay.includes(w)))return false;
    }
    return true;
  }
  TL.drillMatches=matches;

  function card(d){
    const boards=TL.data.boards.filter(b=>b.drillId===d.id).length;
    return h("li",{},h("button",{type:"button",class:"card item-card","data-id":d.id,onclick:()=>TL.openDrill(d.id)},
      h("div",{class:"card-top"},h("span",{class:"card-title as-written",text:d.name||"Untitled"}),
        d.type?h("span",{class:"pill",text:typeOf(d)}):null),
      h("div",{class:"card-meta"},
        d.minutes?h("span",{},icon(ICONS.clock),TL.mins(d.minutes)):null,
        TL.players(d.playersMin,d.playersMax)?h("span",{},icon(ICONS.people),TL.players(d.playersMin,d.playersMax)):null,
        boards?h("span",{},icon(ICONS.board),TL.plural(boards,"board")):null),
      (d.cats||[]).length||(d.skills||[]).length?h("div",{class:"tags"},
        (d.cats||[]).map(c=>h("span",{class:"tag cat cat-"+c.toLowerCase(),text:c})),
        (d.skills||[]).map(s=>h("span",{class:"tag as-written",text:s}))):null));
  }

  function render(){
    if(TL.waiting(root,"drills"))return;
    const all=TL.data.drills.slice().sort(TL.byName);
    document.getElementById("libAdd").hidden=!all.length;
    if(!all.length){
      root.replaceChildren(h("div",{class:"empty"},
        icon('<path d="M5 4h4v16H5zM11 4h4v16h-4z"/><path d="M17 5l3 .8-3.6 14.4-3-.8"/>'),
        h("h3",{text:"Your Library Is Empty"}),
        h("p",{text:"Add the drills and games you run. Tag each one with the Big 4 (physical, technical, tactical, psychological) and your own tags, plus players and minutes, so you can find it fast and drop it into a practice plan."}),
        h("button",{type:"button",class:"primary",id:"libAddFirst",onclick:()=>TL.openDrill(null)},"Add Your First Drill")));
      return;
    }
    const hadFocus=document.activeElement?.id==="libSearch";
    const search=h("input",{type:"search",id:"libSearch",placeholder:"Search names, tags, notes",value:f.q,autocomplete:"off",
      "aria-label":"Search the Library",oninput:e=>{f.q=e.target.value;renderList()}});
    const typeChips=TL.chips([["","All"],...TYPES],{value:f.type,name:"Type",onChange:v=>{f.type=v;renderList()}});
    const sel=(id,label,opts,key)=>h("select",{id,"aria-label":label,onchange:e=>{f[key]=e.target.value;renderList()}},
      opts.map(([v,t])=>h("option",{value:v,text:t,selected:f[key]===v})));
    const skills=usedSkills();
    if(f.skill&&!skills.includes(f.skill))f.skill="";
    const filters=h("div",{class:"filters"},
      h("div",{class:"search"},icon(ICONS.search),search),
      typeChips.el,
      h("div",{class:"filter-row"},
        sel("libCat","Big 4",[["","Any Of The Big 4"],...TL.CATS.map(c=>[c,c])],"cat"),
        sel("libSkill","Tag",[["","Any Tag"],...skills.map(s=>[s,s])],"skill"),
        sel("libPlayers","Players",[["","Any Number Of Players"],...Array.from({length:20},(_,i)=>[String(i+1),"Works For "+TL.plural(i+1,"Player")])],"players"),
        sel("libLength","Length",LENGTHS,"max")));
    TL.fill(root,reminder("big4Top"),filters,h("p",{class:"count",id:"libCount"}),h("ul",{class:"cards",id:"libList"}));
    if(hadFocus){search.focus();search.setSelectionRange(f.q.length,f.q.length)}
    renderList();
  }
  /* the "To Be Completed" tag, whatever its capitals, spaces or dashes */
  const isToDo=d=>(d.skills||[]).some(s=>String(s).toLowerCase().replace(/[^a-z]/g,"")==="tobecompleted");
  function renderList(){
    const list=document.getElementById("libList");if(!list)return;
    const all=TL.data.drills.slice().sort(TL.byName),shown=all.filter(d=>matches(d,f));
    const filtered=f.q||f.type||f.cat||f.skill||f.players||f.max;
    const count=document.getElementById("libCount");
    count.replaceChildren(filtered?`${shown.length} of ${all.length}`:TL.plural(all.length,"item"));
    if(filtered)count.append(h("button",{type:"button",class:"link-btn",id:"libClear",onclick:()=>{Object.keys(f).forEach(k=>f[k]="");render()}},"Clear Filters"));
    if(allSkills().length)count.append(h("span",{class:"grow"}),h("button",{type:"button",class:"link-btn",id:"libTags",onclick:manageTags},"Manage Tags"));
    /* Items tagged "To Be Completed" come first, then a line, then everything else; each part A to Z (Kyle, 2026-12-10). */
    const first=shown.filter(isToDo),rest=shown.filter(d=>!isToDo(d));
    list.replaceChildren(...first.map(card),...(first.length&&rest.length?[h("li",{class:"lib-divider",id:"libDivider",role:"separator","aria-hidden":"true"})]:[]),...rest.map(card));
    if(!shown.length)list.append(h("li",{class:"none",text:"Nothing matches. Try fewer filters."}));
  }

  /* ---- Add / edit sheet ---- */
  TL.openDrill=(id,{onSaved}={})=>{
    const d=id?TL.byId("drills",id):null;
    if(id&&!d){TL.toast("That item was deleted.");return}
    const name=h("input",{type:"text",value:d?.name||"",autocomplete:"off",maxlength:120,required:true,class:"as-written"});
    const type=TL.chips(TYPES,{value:(d&&typeOf(d))||"Drill",name:"Type"});
    const cats=TL.chips(TL.CATS,{value:d?.cats||[],multi:true,name:"Categories"});
    const tagHint=h("p",{class:"hint"});
    const paintHint=()=>{tagHint.textContent=skills&&skills.el.children.length?"More specific tags you make up. Tap to add or remove; type a new one below.":"More specific tags you make up as you go. None yet: type one below and tap Add."};
    const skills=TL.chips(allSkills(),{value:d?.skills||[],multi:true,name:"Your Tags",onChange:()=>paintHint()});
    paintHint();
    const newSkill=h("input",{type:"text",placeholder:"New tag",autocomplete:"off",maxlength:40,class:"as-written","aria-label":"New tag"});
    const addSkill=()=>{const v=newSkill.value.trim().replace(/\s+/g," ");if(!v)return;
      const existing=[...allSkills(),...skills.value()].find(s=>s.toLowerCase()===v.toLowerCase());skills.add(existing||v);newSkill.value=""};
    newSkill.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();addSkill()}});
    const pMin=TL.stepper({value:d?.playersMin,min:1,max:40,step:1,label:"Fewest players"});
    const pMax=TL.stepper({value:d?.playersMax,min:1,max:40,step:1,label:"Most players"});
    const minutes=TL.stepper({value:d?.minutes,min:1,max:180,step:5,label:"Minutes"});
    const setup=h("textarea",{rows:4,class:"as-written",value:d?.setup||""});
    const points=h("textarea",{rows:3,class:"as-written",value:d?.points||""});
    const equipment=h("input",{type:"text",class:"as-written",value:d?.equipment||"",autocomplete:"off"});
    const link=h("input",{type:"url",class:"as-written",value:d?.link||"",placeholder:"https://",autocomplete:"off",inputmode:"url"});
    const err=h("p",{class:"error",role:"alert"});

    /* Boards: listed for a saved item. A new item can have one too: "Save And Draw A Board" saves it first
       (bug 2026-12-01 9:37 PM: the option only appeared after saving and reopening). The board's back
       button returns to wherever this sheet was opened from (a practice, the Library). */
    const back=()=>location.hash.slice(1)||null;
    const boards=d?TL.data.boards.filter(b=>b.drillId===d.id):[];
    const boardList=TL.openBoard?h("div",{class:"field"},h("span",{class:"label",text:"Boards"}),
      boards.length?h("ul",{class:"mini-list"},boards.map(b=>h("li",{},h("button",{type:"button",class:"ghost as-written",
          onclick:()=>{const r=back();sheet.close();TL.openBoard(b.id,{back:r})}},icon(ICONS.board),b.name||"Untitled board")))):
        h("p",{class:"hint",text:d?"No boards yet. Draw one here, or on the Board tab pick this item under Goes With.":"Draw a board for it now: this saves the item first."}),
      h("button",{type:"button",class:"ghost",id:"drillBoard",onclick:()=>{const r=back();
        if(d){sheet.close();TL.openBoard(null,{drillId:d.id,name:d.name,back:r});return}
        const saved=doSave();if(saved)TL.openBoard(null,{drillId:saved.id,name:saved.item.name,back:r})}},
        d?"New Board For This":"Save And Draw A Board")):null;

    const doSave=()=>{
      const n=name.value.trim();
      if(!n){err.textContent="Give it a name first.";name.focus();return null}
      let a=pMin.value(),b=pMax.value();if(a&&b&&a>b)[a,b]=[b,a];
      const item={...(d||{}),name:n,type:type.value(),cats:TL.CATS.filter(c=>cats.value().includes(c)),skills:skills.value(),playersMin:a,playersMax:b,minutes:minutes.value(),
        setup:setup.value.trim(),points:points.value.trim(),equipment:equipment.value.trim(),link:link.value.trim()};
      if(newSkill.value.trim()){addSkill();item.skills=skills.value()}
      const newId=TL.save("drills",item);
      sheet.close();TL.toast(d?"Saved.":"Added to the Library.");
      onSaved&&onSaved(newId,item);
      return {id:newId,item};
    };
    const save=h("button",{type:"button",class:"primary",id:"drillSave",onclick:doSave},d?"Save":"Add To Library");
    const del=d?h("button",{type:"button",class:"ghost danger",onclick:()=>{sheet.close();TL.remove("drills",d,"“"+(d.name||"Item")+"”")}},"Delete"):null;
    const open=d?.link&&/^https?:\/\//i.test(d.link)?h("a",{class:"ghost btn-link",href:d.link,target:"_blank",rel:"noopener"},icon(ICONS.link),"Open Link"):null;

    const sheet=TL.sheet({title:d?"Edit Item":"Add To Library",wide:true,cls:"drill-sheet",body:h("div",{class:"form"},
      TL.field("Name",name),
      h("div",{class:"field"},h("span",{class:"label",text:"Type"}),type.el),
      h("div",{class:"field"},h("span",{class:"label",text:"Big 4"}),reminder("big4Edit"),cats.el,h("p",{class:"hint",text:"Pick all that fit. Insights adds up practice time by these."})),
      h("div",{class:"field"},h("span",{class:"label",text:"Your Tags"}),skills.el,
        tagHint,
        h("div",{class:"inline-add"},newSkill,h("button",{type:"button",class:"ghost",onclick:addSkill},"Add"))),
      h("div",{class:"field-row"},
        h("div",{class:"field"},h("span",{class:"label",text:"Players From"}),pMin.el),
        h("div",{class:"field"},h("span",{class:"label",text:"Players To"}),pMax.el),
        h("div",{class:"field"},h("span",{class:"label",text:"Minutes"}),minutes.el)),
      TL.field("Setup And How It Works",setup),
      TL.field("Coaching Points",points),
      TL.field("Equipment",equipment),
      TL.field("Video Or Web Link",link),
      open,boardList,err),
      actions:[del,h("span",{class:"grow"}),h("button",{type:"button",class:"ghost",onclick:()=>sheet.close()},"Cancel"),save]});
    if(!d)setTimeout(()=>name.focus(),50);
    return sheet;
  };

  /* Manage Tags: rename (or merge into another tag) and delete Your Tags everywhere they're used,
     including the copies kept in practices and saved practices. */
  function retag(from,to){
    const fix=list=>{const has=(list||[]).includes(from);if(!has)return null;
      const out=[];(list||[]).forEach(s=>{const v=s===from?to:s;if(v&&!out.includes(v))out.push(v)});return out};
    TL.data.drills.forEach(d=>{const n=fix(d.skills);if(n)TL.save("drills",{...d,skills:n})});
    ["practices","templates"].forEach(col=>TL.data[col].forEach(p=>{let changed=false;
      const blocks=(p.blocks||[]).map(b=>{const n=fix(b.skills);if(n){changed=true;return {...b,skills:n}}return b});
      if(changed)TL.save(col,{...p,blocks})}));
  }
  function manageTags(){
    const list=h("ul",{class:"tag-list",id:"tagList"});
    const paint=()=>{
      const tags=allSkills();
      TL.fill(list,tags.map(tag=>{
        const n=TL.data.drills.filter(d=>(d.skills||[]).includes(tag)).length;
        const input=h("input",{type:"text",class:"as-written",value:tag,"aria-label":"Rename "+tag,maxlength:40});
        return h("li",{class:"tag-row"},input,h("span",{class:"hint",text:TL.plural(n,"item")}),
          h("button",{type:"button",class:"ghost","data-act":"rename",onclick:()=>{
            const v=input.value.trim().replace(/\s+/g," ");if(!v||v===tag)return;
            const same=tags.find(s=>s!==tag&&s.toLowerCase()===v.toLowerCase());
            retag(tag,same||v);TL.toast(same?`Merged “${tag}” into “${same}”.`:`Renamed to “${v}”.`);setTimeout(paint,150)}},"Rename"),
          h("button",{type:"button",class:"icon-btn danger-icon","aria-label":"Delete tag "+tag,"data-act":"delete",onclick:()=>{
            retag(tag,null);TL.toast(`Tag “${tag}” removed from ${TL.plural(n,"item")}.`);setTimeout(paint,150)}},icon(ICONS.trash)));
      }));
      if(!tags.length)list.append(h("li",{class:"none",text:"No tags yet."}));
    };
    const s=TL.sheet({title:"Manage Tags",cls:"tags-sheet",body:h("div",{class:"form"},
      h("p",{class:"hint",text:"Renaming or deleting a tag changes it on every Library item and in past practices. Renaming to a tag that already exists merges the two."}),list),
      actions:[h("span",{class:"grow"}),h("button",{type:"button",class:"primary",onclick:()=>s.close()},"Done")]});
    paint();
  }

  document.getElementById("libAdd").addEventListener("click",()=>TL.openDrill(null));
  document.addEventListener("tl:data",e=>{if(e.detail==="drills"||e.detail==="boards")render()});
  render();
})();
