/* Plan → Calendar: a month view of practices (List | Calendar switch beside the season filter in Plan).
   Tap a practice to see what you did (TL.showPractice): its blocks, minutes, categories and notes,
   with Open In Plan, Load Into Plan and Save To Library. Tap an empty day to plan a practice on it.
   The List/Calendar choice is kept on the device (localStorage tl.planView). The calendar shows every season. */
(()=>{
  const {h,icon,ICONS}=TL;
  let view=localStorage.getItem("tl.planView")==="calendar"?"calendar":"list";
  let month=null;   // "YYYY-MM" shown; starts on this month
  const ym=d=>d.slice(0,7);
  const pad=n=>String(n).padStart(2,"0");

  TL.planCalendarShown=()=>view==="calendar";
  TL.planViewSwitch=()=>h("div",{class:"seg view-switch",role:"group","aria-label":"Show as"},
    [["list","List"],["calendar","Calendar"]].map(([k,l])=>h("button",{type:"button","data-view":k,"aria-pressed":view===k?"true":"false",
      onclick:()=>{view=k;localStorage.setItem("tl.planView",k);TL.planRenderList()}},l)));

  function shift(m,by){const [y,mo]=m.split("-").map(Number);const d=new Date(y,mo-1+by,1);return d.getFullYear()+"-"+pad(d.getMonth()+1)}
  const monthLabel=m=>{const [y,mo]=m.split("-").map(Number);return new Date(y,mo-1,1).toLocaleDateString(undefined,{month:"long",year:"numeric"})};

  TL.planCalendar=practices=>{
    const today=TL.today();
    if(!month)month=ym(today);
    const byDay={};practices.forEach(p=>{if(p.date)(byDay[p.date]=byDay[p.date]||[]).push(p)});
    Object.values(byDay).forEach(a=>a.sort((x,y)=>(x.start||"").localeCompare(y.start||"")));
    const [y,mo]=month.split("-").map(Number);
    const first=new Date(y,mo-1,1),days=new Date(y,mo,0).getDate(),lead=first.getDay();
    const cells=[];
    for(let i=0;i<lead;i++)cells.push(h("div",{class:"cal-cell blank","aria-hidden":"true"}));
    for(let d=1;d<=days;d++){
      const key=month+"-"+pad(d),list=byDay[key]||[],past=key<today;
      cells.push(h("div",{class:"cal-cell"+(key===today?" today":"")+(list.length?" has":""),"data-date":key},
        h("button",{type:"button",class:"cal-day","aria-label":TL.dateLabel(key,{long:true})+(list.length?", "+TL.plural(list.length,"practice"):", plan a practice"),
          onclick:()=>list.length===1?TL.showPractice(list[0]):list.length?pickOne(key,list):planOn(key)},String(d)),
        list.map(p=>h("span",{class:"cal-p as-written"+(TL.isDone(p)?" past done":past?" past missed":" up"),"data-id":p.id},
          p.start?TL.timeLabel(p.start).replace(/:00/,"")+" ":"",p.theme||"Practice"))));
    }
    const inMonth=practices.filter(p=>p.date&&ym(p.date)===month).sort((a,b)=>a.date.localeCompare(b.date));
    const mins=inMonth.filter(TL.isDone).reduce((s,p)=>s+Math.round(TL.practiceMinutes(p)),0),held=inMonth.filter(TL.isDone).length,upN=inMonth.filter(p=>!TL.isDone(p)&&p.date>=today).length;
    return h("div",{class:"calendar",id:"planCalendar"},
      h("div",{class:"cal-head"},
        h("button",{type:"button",class:"icon-btn","aria-label":"Previous month",id:"calPrev",onclick:()=>{month=shift(month,-1);TL.planRenderList()}},icon('<path d="M15 5l-7 7 7 7"/>')),
        h("h3",{class:"cal-title",id:"calTitle",text:monthLabel(month)}),
        h("button",{type:"button",class:"icon-btn","aria-label":"Next month",id:"calNext",onclick:()=>{month=shift(month,1);TL.planRenderList()}},icon('<path d="M9 5l7 7-7 7"/>')),
        month!==ym(today)?h("button",{type:"button",class:"ghost",id:"calToday",onclick:()=>{month=ym(today);TL.planRenderList()}},"This Month"):null),
      h("div",{class:"cal-grid cal-dow","aria-hidden":"true"},["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d=>h("span",{text:d}))),
      h("div",{class:"cal-grid",id:"calGrid"},cells),
      h("p",{class:"hint cal-sum",id:"calSum",text:held?`${monthLabel(month)}: ${TL.plural(held,"practice")} held, ${mins} min of practice.`+
        (upN?` ${upN} coming up.`:""):upN?`${TL.plural(upN,"practice")} coming up this month.`:inMonth.length?"No completed practices this month.":"No practices this month. Tap a day to plan one."}),
      inMonth.length?h("ul",{class:"cards one-col cal-list",id:"calList"},inMonth.map(p=>h("li",{},
        h("button",{type:"button",class:"card","data-id":p.id,onclick:()=>TL.showPractice(p)},
          h("div",{class:"card-top"},h("span",{class:"card-title"+(TL.practiceTitle(p)?" as-written":""),text:TL.practiceTitle(p)||TL.dateLabel(p.date,{long:true})}),
            h("span",{class:"pill"+(p.date<today?" pill-past":""),text:p.date<today?"Done":p.date===today?"Today":"Coming up"})),
          TL.practiceTitle(p)?h("div",{class:"card-date",text:TL.dateLabel(p.date,{long:true})}):null,
          h("div",{class:"card-meta",text:[TL.plural((p.blocks||[]).length,"block"),Math.round(TL.practiceMinutes(p))+" min",TL.seasonLabel(TL.practiceSeason(p))].join(" · ")}))))):null);
  };
  function pickOne(day,list){
    const s=TL.sheet({title:TL.dateLabel(day,{long:true}),body:h("ul",{class:"mini-list"},list.map(p=>h("li",{},
      h("button",{type:"button",class:"ghost as-written",onclick:()=>{s.close();TL.showPractice(p)}},(p.start?TL.timeLabel(p.start)+" · ":"")+(p.theme||"Practice"))))),
      actions:[h("button",{type:"button",class:"ghost",onclick:()=>{s.close();planOn(day)}},"Plan Another"),h("span",{class:"grow"}),h("button",{type:"button",class:"ghost",onclick:()=>s.close()},"Close")]});
  }
  function planOn(day){
    const s=TL.sheet({title:"Plan A Practice?",cls:"planon-sheet",body:h("p",{text:"Start a new practice on "+TL.dateLabel(day,{long:true})+"."}),
      actions:[h("button",{type:"button",class:"ghost",onclick:()=>s.close()},"Cancel"),h("span",{class:"grow"}),
        h("button",{type:"button",class:"primary",id:"planOnGo",onclick:()=>{s.close();TL.newPracticeOn(day)}},"Plan It")]});
  }

  /* What we did: a read-only look at one practice. */
  TL.showPractice=p0=>{
    const p=TL.byId("practices",p0.id)||p0;
    const today=TL.today(),done=TL.isDone(p);
    let t=p.start||null;
    const blocks=(p.blocks||[]).map((b,i)=>{
      const tags=TL.blockTags(b),from=t;if(t)t=TL.addMinutes(t,b.minutes||0);
      const d=b.drillId&&TL.byId("drills",b.drillId);
      return h("li",{class:"sum-block"},
        h("div",{class:"sum-top"},h("span",{class:"block-num",text:i+1}),
          h("span",{class:"sum-title as-written",text:b.title||"Untitled block"}),
          h("span",{class:"sum-min",text:b.actualSec!=null?Math.round(b.actualSec/60)+" min"+(Math.round(b.actualSec/60)!==(b.minutes||0)?` (planned ${b.minutes||0})`:""):p.run&&p.run.status==="done"?"skipped":(b.minutes||0)+" min"})),
        from?h("div",{class:"hint",text:TL.timeLabel(from)+"–"+TL.timeLabel(t)}):null,
        tags.cats.length||tags.skills.length?h("div",{class:"tags"},tags.cats.map(c=>h("span",{class:"tag cat cat-"+c.toLowerCase(),text:c})),
          tags.skills.map(s=>h("span",{class:"tag as-written",text:s}))):null,
        b.notes?h("p",{class:"as-written sum-notes",text:b.notes}):null,
        d?h("button",{type:"button",class:"link-btn as-written",onclick:()=>TL.openDrill(d.id)},"Open “"+d.name+"” in the Library"):null);
    });
    const cm=TL.catMinutes(p),total=Math.round(TL.practiceMinutes(p));
    const mix=total?h("div",{class:"mix"},
      h("div",{class:"mix-bar","aria-hidden":"true"},[...TL.CATS,"none"].filter(c=>cm[c]>0).map(c=>h("i",{class:"mix-"+(c==="none"?"none":c.toLowerCase()),style:`width:${cm[c]/total*100}%`}))),
      h("div",{class:"mix-legend"},[...TL.CATS,"none"].filter(c=>cm[c]>0).map(c=>h("span",{},h("i",{class:"mix-"+(c==="none"?"none":c.toLowerCase())}),
        (c==="none"?"Not tagged":c)+" "+Math.round(cm[c])+" min")))):null;
    const notes=(p.notes||"").trim();
    const saved=p.savedAs&&TL.byId("templates",p.savedAs);
    const s=TL.sheet({title:TL.practiceTitle(p)||TL.dateLabel(p.date,{long:true}),wide:true,cls:"practice-sum"+(TL.practiceTitle(p)?" titled":""),body:h("div",{class:"form sum"},
      h("p",{class:"sum-meta as-written"},[TL.practiceTitle(p)?TL.dateLabel(p.date,{long:true}):null,TL.seasonLabel(TL.practiceSeason(p)),p.start?TL.timeLabel(p.start):null,p.length?`${total} of ${p.length} min`:total+" min",
        p.players?TL.plural(p.players,"player"):null].filter(Boolean).join(" · ")),
      !done&&(p.date||"")<today?h("p",{class:"hint",id:"sumOut",text:"Not completed, so it doesn't count in Insights. Open it in Plan to Complete As Planned."}):null,
      mix,
      blocks.length?h("ol",{class:"sum-blocks"},blocks):h("p",{class:"hint",text:"No blocks were planned for this practice."}),
      notes?h("section",{id:"sumNotes"},h("h3",{class:"side-title",text:"Practice Notes"}),h("p",{class:"as-written prev-notes",text:notes})):null,
      saved?h("p",{class:"hint as-written",text:"In your Library as “"+TL.templateName(saved)+"”."}):null),
      actions:[
        h("button",{type:"button",class:"ghost",id:"sumOpen",onclick:()=>{s.close();location.hash="plan/"+p.id}},done?"Open In Plan":"Edit In Plan"),
        (p.blocks||[]).length?h("button",{type:"button",class:"ghost",id:"sumLoad",onclick:()=>{s.close();TL.loadIntoPlan("practice",p)}},"Load Into Plan"):null,
        h("span",{class:"grow"}),
        done&&(p.blocks||[]).length?h("button",{type:"button",class:"primary",id:"sumSave",onclick:()=>{s.close();TL.saveToLibrary(p)}},saved?"Save To Library Again":"Save To Library"):null]});
    return s;
  };
})();
