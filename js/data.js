/* Shared data and screen helpers for the tabs (classic script, runs after app.js and before the tab scripts).
   TL.data holds live copies of each Firestore collection once the owner is signed in:
     TL.data.drills (Library), .practices (Plan), .notes (Notes), .boards (Board), .templates (saved practices, in the Library),
   .settings (one doc, "main": {season}, the current season, shared by both devices).
   After any change, a "tl:data" event fires on document with detail = the collection name.
   TL.save(col, obj) writes one item (obj.id, or a new id); TL.remove(col, item, label) deletes with an Undo toast.
   A later Games tab adds "games" to COLS and gets the same treatment. */
(()=>{
  const COLS=["drills","practices","notes","boards","templates","settings"];
  const data=TL.data={loaded:{}};
  COLS.forEach(c=>{data[c]=[]});
  let started=false;

  TL.signedIn=cloud=>{
    if(started)return;started=true;
    COLS.forEach(c=>cloud.watch(c,list=>{
      list=renameCats(c,list);
      data[c]=list;data.loaded[c]=true;
      document.dispatchEvent(new CustomEvent("tl:data",{detail:c}));
    }));
  };
  /* The Big 4 category "Mental" became "Psychological" (Kyle, 2026-12-02). Older items, practice blocks and saved
     practices are shown with the new name straight away and rewritten once in the cloud (updatedAt left alone). */
  const OLD_CATS={Mental:"Psychological"};
  function renameCats(col,list){
    if(!["drills","practices","templates"].includes(col))return list;
    const fix=cats=>Array.isArray(cats)&&cats.some(c=>OLD_CATS[c])?[...new Set(cats.map(c=>OLD_CATS[c]||c))]:null;
    return list.map(doc=>{
      let changed=false;const out={...doc};
      const c=fix(doc.cats);if(c){out.cats=c;changed=true}
      if(Array.isArray(doc.blocks))out.blocks=doc.blocks.map(b=>{const bc=fix(b&&b.cats);if(!bc)return b;changed=true;return {...b,cats:bc}});
      if(!changed)return doc;
      if(window.Cloud&&Cloud.user){const copy=JSON.parse(JSON.stringify(out));delete copy.id;Cloud.put(col,doc.id,copy)}
      return out;
    });
  }
  TL.isLoaded=(...cols)=>cols.every(c=>data.loaded[c]);
  TL.byId=(col,id)=>data[col].find(x=>x.id===id);

  const ALPHA="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  TL.newId=()=>{const a=new Uint8Array(20);crypto.getRandomValues(a);return [...a].map(n=>ALPHA[n%62]).join("")};

  /* Save one item. Adds createdAt/updatedAt (milliseconds) and drops empty values Firestore can't store. */
  TL.save=(col,obj)=>{
    const id=obj.id||TL.newId(),now=Date.now();
    const clean=JSON.parse(JSON.stringify({...obj,createdAt:obj.createdAt||now,updatedAt:now}));
    delete clean.id;
    if(window.Cloud&&Cloud.user)Cloud.put(col,id,clean);
    return id;
  };
  /* Delete straight away, with a few seconds to Undo (no "are you sure" step at the field). */
  TL.remove=(col,item,label)=>{
    if(!window.Cloud||!Cloud.user)return;
    const copy={...item};
    Cloud.del(col,item.id);
    TL.toast((label||"Item")+" deleted.",{action:"Undo",onAction:()=>{const id=copy.id;delete copy.id;Cloud.put(col,id,JSON.parse(JSON.stringify(copy)))}});
  };

  /* ---- Building screens ---- */
  /* h("div",{class:"x",onclick:fn},child,"text",...) */
  const h=TL.h=(tag,attrs,...kids)=>{
    const el=document.createElement(tag);
    for(const [k,v] of Object.entries(attrs||{})){
      if(v==null||v===false)continue;
      if(k.startsWith("on"))el.addEventListener(k.slice(2),v);
      else if(k==="class")el.className=v;
      else if(k==="text")el.textContent=v;
      else if(k==="html")el.innerHTML=v;
      else if(k==="value")el.value=v;
      else if(k in el&&typeof v!=="string")el[k]=v;
      else el.setAttribute(k,v===true?"":v);
    }
    for(const kid of kids.flat(Infinity)){if(kid==null||kid===false)continue;el.append(kid.nodeType?kid:String(kid))}
    return el;
  };
  /* Replace an element's contents, skipping empty (null/false) parts. */
  TL.fill=(el,...kids)=>{el.replaceChildren(...kids.flat().filter(k=>k!=null&&k!==false));return el};
  TL.icon=(paths,cls)=>{const s=document.createElementNS("http://www.w3.org/2000/svg","svg");
    s.setAttribute("viewBox","0 0 24 24");s.setAttribute("aria-hidden","true");if(cls)s.setAttribute("class",cls);s.innerHTML=paths;return s};
  TL.ICONS={
    plus:'<path d="M12 5v14M5 12h14"/>',
    search:'<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
    close:'<path d="M6 6l12 12M18 6L6 18"/>',
    up:'<path d="M6 15l6-6 6 6"/>', down:'<path d="M6 9l6 6 6-6"/>',
    back:'<path d="M15 5l-7 7 7 7"/>',
    trash:'<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
    copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>',
    clock:'<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
    people:'<circle cx="9" cy="8" r="3"/><path d="M3 20c.8-3.5 3-5 6-5s5.2 1.5 6 5"/><circle cx="17" cy="9" r="2.4"/><path d="M16 15c2.6 0 4.3 1.4 5 4"/>',
    pin:'<path d="M9 4h6l-1 6 3 3H7l3-3z"/><path d="M12 13v7"/>',
    board:'<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M12 4v16"/><circle cx="12" cy="12" r="3"/>',
    link:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    note:'<path d="M6 3h9l4 4v14H6z"/><path d="M9 11h7M9 15h7"/>',
  };

  /* A sheet (modal dialog). Returns {dlg, close}. onClose runs however it closes. */
  TL.sheet=({title,body,actions,wide,onClose,cls})=>{
    const dlg=h("dialog",{class:"sheet-dlg"+(wide?" wide":"")+(cls?" "+cls:""),"aria-label":title});
    const x=h("button",{type:"button",class:"icon-btn sheet-x","aria-label":"Close",onclick:()=>dlg.close()},TL.icon(TL.ICONS.close));
    dlg.append(h("div",{class:"sheet"},
      h("div",{class:"sheet-head"},h("h2",{text:title}),x),
      body,
      actions&&actions.length?h("div",{class:"sheet-actions"},actions):null));
    dlg.addEventListener("click",e=>{if(e.target===dlg)dlg.close()});
    dlg.addEventListener("close",()=>{onClose&&onClose();dlg.remove()});
    document.body.append(dlg);dlg.showModal();
    return {dlg,close:()=>dlg.close()};
  };

  /* Short message at the bottom, with an optional action such as Undo. */
  let toastEl=null,toastTimer=0;
  TL.toast=(msg,{action,onAction,ms=6000}={})=>{
    toastEl?.remove();clearTimeout(toastTimer);
    toastEl=h("div",{class:"toast",role:"status"},h("span",{text:msg}),
      action?h("button",{type:"button",class:"toast-btn",text:action,onclick:()=>{onAction();toastEl?.remove();toastEl=null}}):null);
    document.body.append(toastEl);
    const mine=toastEl;toastTimer=setTimeout(()=>{mine.remove();if(toastEl===mine)toastEl=null},ms);
  };

  /* Field with a label above it. */
  TL.field=(label,input,hint)=>{
    const id=input.id||(input.id="f"+TL.newId().slice(0,8));
    return h("div",{class:"field"},h("label",{class:"label",for:id,text:label}),input,hint?h("p",{class:"hint",text:hint}):null);
  };
  /* Row of toggle buttons; returns {el, value(), set(v)}. multi=true for several at once. */
  TL.chips=(options,{value,multi=false,onChange,name}={})=>{
    let cur=multi?new Set(value||[]):value;
    const el=h("div",{class:"chips",role:multi?"group":"radiogroup","aria-label":name||""});
    const paint=()=>[...el.children].forEach(b=>{const on=multi?cur.has(b.dataset.v):cur===b.dataset.v;b.setAttribute("aria-pressed",on?"true":"false")});
    for(const o of options){
      const [v,label]=Array.isArray(o)?o:[o,o];
      el.append(h("button",{type:"button",class:"chip","data-v":v,text:label,onclick:()=>{
        if(multi){cur.has(v)?cur.delete(v):cur.add(v)}else cur=v;
        paint();onChange&&onChange(api.value());
      }}));
    }
    const api={el,value:()=>multi?[...cur]:cur,set:v=>{cur=multi?new Set(v):v;paint()},add:(v)=>{
      if(!el.querySelector(`[data-v="${CSS.escape(v)}"]`)){el.append(h("button",{type:"button",class:"chip","data-v":v,text:v,onclick:()=>{cur.has(v)?cur.delete(v):cur.add(v);paint();onChange&&onChange(api.value())}}))}
      if(multi)cur.add(v);paint();onChange&&onChange(api.value());
    }};
    paint();return api;
  };
  /* Number box with − and + buttons. */
  TL.stepper=({value,min=0,max=999,step=5,label,onChange})=>{
    const input=h("input",{type:"number",inputmode:"numeric",min,max,value:value??"",class:"num","aria-label":label||""});
    const fire=()=>onChange&&onChange(api.value());
    const bump=d=>{let n=parseInt(input.value,10);if(isNaN(n))n=0;
      n=d>0?Math.floor(n/step)*step+step:Math.ceil(n/step)*step-step;
      input.value=String(Math.max(min,Math.min(max,n)));fire()};
    input.addEventListener("input",fire);
    const el=h("div",{class:"stepper"},
      h("button",{type:"button",class:"icon-btn","aria-label":"Less",onclick:()=>bump(-1)},h("span",{text:"−"})),
      input,
      h("button",{type:"button",class:"icon-btn","aria-label":"More",onclick:()=>bump(1)},h("span",{text:"+"})));
    const api={el,input,value:()=>{const n=parseInt(input.value,10);return isNaN(n)?null:Math.max(min,Math.min(max,n))}};
    return api;
  };

  /* ---- Words and numbers ---- */
  TL.plural=(n,one,many)=>n+" "+(n===1?one:(many||one+"s"));
  TL.mins=n=>n==null?"":n+" min";
  TL.players=(a,b)=>{
    if(a&&b)return a===b?TL.plural(a,"player"):a+"–"+b+" players";
    if(a)return a+"+ players";
    if(b)return "Up to "+b+" players";
    return "";
  };
  /* Dates are stored as "YYYY-MM-DD" (the day of practice, no time zone). */
  TL.today=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
  TL.dateLabel=(s,{long=false}={})=>{
    if(!s)return "No date";
    const [y,m,d]=s.split("-").map(Number),dt=new Date(y,m-1,d);
    const opts=long?{weekday:"long",month:"long",day:"numeric"}:{weekday:"short",month:"short",day:"numeric"};
    if(y!==new Date().getFullYear())opts.year="numeric";
    return dt.toLocaleDateString(undefined,opts);
  };
  TL.timeLabel=s=>{if(!s)return "";const [hh,mm]=s.split(":").map(Number);const d=new Date(2000,0,1,hh,mm);
    return d.toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"})};
  TL.addMinutes=(s,n)=>{const [hh,mm]=s.split(":").map(Number);const t=(hh*60+mm+n)%1440;return String(Math.floor(t/60)).padStart(2,"0")+":"+String(t%60).padStart(2,"0")};
  TL.when=ms=>{if(!ms)return "";const d=new Date(ms);
    return d.toLocaleDateString(undefined,{month:"short",day:"numeric"})+", "+d.toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"})};
  TL.norm=s=>(s||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"");
  TL.byName=(a,b)=>(a.name||"").localeCompare(b.name||"",undefined,{sensitivity:"base"});

  /* ---- Categories (fixed) ---- */
  TL.CATS=["Physical","Technical","Tactical","Psychological"];   // "Mental" until 2026-12-02 (see renameCats)

  /* ---- Seasons: stored as "fall-2026", shown as "Fall 26". A season year runs Spring, Summer, Fall, Winter:
     winter carries the year of the fall before it, so Fall 26 → Winter 26 → Spring 27 (Kyle, 2026-12-01). ---- */
  const TERMS=["spring","summer","fall","winter"];
  TL.TERMS=TERMS;
  TL.FIRST_SEASON="winter-2026";   // no season choices before this one
  TL.seasonKey=(term,year)=>term+"-"+year;
  TL.seasonParts=k=>{const m=/^(winter|spring|summer|fall)-(\d{4})$/.exec(k||"");return m?{term:m[1],year:+m[2]}:null};
  TL.seasonLabel=k=>{const s=TL.seasonParts(k);return s?s.term[0].toUpperCase()+s.term.slice(1)+" "+String(s.year).slice(2):"No season"};
  TL.seasonOrder=k=>{const s=TL.seasonParts(k);return s?s.year*4+TERMS.indexOf(s.term):-1};
  /* Best guess from a date, for practices saved without a season and before a current season is picked:
     Apr–May spring, Jun–Aug summer, Sep–Nov fall, December to March winter (named for the year it starts:
     Dec 2026 – Mar 2027 is Winter 26). */
  TL.seasonFromDate=d=>{if(!d)return null;const [y,m]=d.split("-").map(Number);
    if(m<=3)return TL.seasonKey("winter",y-1);
    if(m===12)return TL.seasonKey("winter",y);
    return TL.seasonKey(m<=5?"spring":m<=8?"summer":"fall",y)};
  TL.currentSeason=()=>TL.byId("settings","main")?.season||TL.seasonFromDate(TL.today());
  TL.setSeason=k=>{const cur=TL.byId("settings","main")||{id:"main"};TL.save("settings",{...cur,season:k})};
  TL.practiceSeason=p=>p.season||TL.seasonFromDate(p.date);
  /* Season choices: from Winter 26 up to four years ahead, plus any season passed in (e.g. the one already
     set on a practice), so an older value still shows truthfully. Oldest first. */
  TL.seasonOptions=(...extra)=>{
    const y=new Date().getFullYear(),keys=new Set(),first=TL.seasonOrder(TL.FIRST_SEASON);
    for(let yr=2026;yr<=y+4;yr++)TERMS.forEach(t=>{const k=TL.seasonKey(t,yr);if(TL.seasonOrder(k)>=first)keys.add(k)});
    extra.filter(Boolean).forEach(k=>keys.add(k));
    return [...keys].sort((a,b)=>TL.seasonOrder(a)-TL.seasonOrder(b));
  };
  TL.seasonSelect=(value,{id,label="Season",onChange}={})=>{
    const sel=h("select",{id,"aria-label":label,class:"season-select",onchange:e=>onChange&&onChange(e.target.value)},
      TL.seasonOptions(value).map(k=>h("option",{value:k,text:TL.seasonLabel(k),selected:k===value})));
    return sel;
  };
  /* The tags a block counts toward: its Library item's tags if the item still exists, else the copy kept in the block. */
  TL.blockTags=b=>{const d=b.drillId&&TL.byId("drills",b.drillId);
    return {cats:(d?d.cats:b.cats)||[],skills:(d?d.skills:b.skills)||[]}};

  /* Minutes of a practice by category. A block with several categories shares its minutes evenly among them;
     a block with none counts as "Not tagged". Returns {Physical, Technical, Tactical, Psychological, none}. */
  /* Minutes a block counts for: the real time once the practice has been run with the timer (a block it never
     reached counts 0), otherwise the planned minutes. */
  /* Completed (2026-12-02 6:44 PM): run to the end with the timer, or marked Complete As Planned (completedAt).
     Only completed practices count in Insights and sit in the Plan list's Completed section. */
  TL.isDone=p=>!!(p&&((p.run&&p.run.status==="done")||p.completedAt));
  TL.ranMinutes=(p,b)=>b.actualSec!=null?b.actualSec/60:p.run&&p.run.status==="done"?0:(b.minutes||0);
  TL.practiceMinutes=p=>(p.blocks||[]).reduce((s,b)=>s+TL.ranMinutes(p,b),0);
  TL.catMinutes=p=>{const out={none:0};TL.CATS.forEach(c=>out[c]=0);
    (p.blocks||[]).forEach(b=>{const m=TL.ranMinutes(p,b);if(!m)return;const cs=TL.blockTags(b).cats.filter(c=>TL.CATS.includes(c));
      if(!cs.length)out.none+=m;else cs.forEach(c=>out[c]+=m/cs.length)});
    return out};

  /* "Loading…" until the data has arrived; returns true while still waiting. */
  TL.waiting=(root,...cols)=>{
    if(TL.isLoaded(...cols))return false;
    root.replaceChildren(h("p",{class:"loading",text:"Loading…"}));return true;
  };
})();
