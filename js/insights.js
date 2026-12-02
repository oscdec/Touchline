/* Insights tab (fifth tab), modeled on Resonant Golf's Insights: what the team has worked on, over a chosen time frame.
   Counts only practices whose date has come. Time frame (one row at the top, scoping everything below):
   a season (current by default, or any season in use), the last 4 weeks, 3 months, 12 months, or all time.
   Two views, switched at the top like Resonant's Course/Practice: **Big 4** (time by category, category mix over time as
   stacked bars per week or month) and **Your Tags** (time by tag, one tag over time, tags not used). Both show totals
   and the most-used Library items. Category minutes are shared evenly by a block's categories (TL.catMinutes),
   so they add up to the practice time; a skill gets the full minutes of every block that has it.
   Charts are hand-built SVG with tap tooltips and a "Show numbers" table, like Resonant. The time frame is kept on the device (tl.insights). */
(()=>{
  const {h,icon}=TL;
  const root=document.getElementById("insightsBody");
  const KEY="tl.insights";
  let st={frame:"season",season:null,view:"big4",tag:null};
  try{Object.assign(st,JSON.parse(localStorage.getItem(KEY)||"{}"))}catch(e){}
  const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}};
  const FRAMES=[["season","Season"],["4w","4 Weeks"],["3m","3 Months"],["12m","12 Months"],["all","All Time"]];
  const CATS=()=>[...TL.CATS,"none"];
  const catName=c=>c==="none"?"Not tagged":c;
  const catVar=c=>"var(--c-"+(c==="none"?"none":c.toLowerCase())+")";
  const NS="http://www.w3.org/2000/svg";
  const svgEl=(tag,a={})=>{const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(a))if(v!=null)e.setAttribute(k,v);return e};
  const hm=m=>{m=Math.round(m);return m<60?m+" min":Math.floor(m/60)+" h"+(m%60?" "+m%60+" min":"")};
  const pct=(v,all)=>all?Math.round(v/all*100):0;
  const iso=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
  const showing=()=>location.hash.slice(1).split("/")[0]==="insights";

  function practicesInFrame(){
    const today=TL.today();
    let list=TL.data.practices.filter(p=>p.date&&TL.isDone(p));   // completed only: timer run or Complete As Planned (2026-12-02)
    if(st.frame==="season"){const s=st.season||TL.currentSeason();list=list.filter(p=>TL.practiceSeason(p)===s)}
    else if(st.frame!=="all"){const d=new Date();const days={"4w":28,"3m":91,"12m":365}[st.frame];d.setDate(d.getDate()-days+1);const from=iso(d);list=list.filter(p=>p.date>=from)}
    return list.sort((a,b)=>a.date.localeCompare(b.date));
  }
  const frameLabel=()=>st.frame==="season"?TL.seasonLabel(st.season||TL.currentSeason()):{"4w":"the last 4 weeks","3m":"the last 3 months","12m":"the last 12 months","all":"all time"}[st.frame];

  /* ---- Tooltips: tap to show, stays until you tap elsewhere (like Resonant) ---- */
  const hides=new Set();
  document.addEventListener("pointerdown",e=>hides.forEach(f=>f(e)),{capture:true});
  function tipFor(box){
    const tip=h("div",{class:"i-tip",hidden:true});box.append(tip);
    const hide=e=>{if(e&&box.contains(e.target))return;tip.hidden=true;box.querySelectorAll(".hot").forEach(x=>x.classList.remove("hot"))};
    hides.add(hide);
    return {show:(rows,x,mark)=>{
      box.querySelectorAll(".hot").forEach(x=>x.classList.remove("hot"));if(mark)mark.classList.add("hot");
      TL.fill(tip,rows.map(([k,v,col],i)=>h(i?"span":"b",{},col?h("i",{style:"background:"+col}):null,k,v!=null?h("em",{text:v}):null)));
      tip.hidden=false;const w=tip.offsetWidth,bw=box.clientWidth;tip.style.left=Math.max(0,Math.min(bw-w,x-w/2))+"px"},hide};
  }
  function table(head,rows){
    return h("details",{class:"i-table"},h("summary",{text:"Show numbers"}),h("div",{class:"i-scroll"},h("table",{},
      h("thead",{},h("tr",{},head.map(c=>h("th",{text:c})))),h("tbody",{},rows.map(r=>h("tr",{},r.map(c=>h("td",{class:"as-written",text:c}))))))));
  }
  const empty=msg=>h("p",{class:"hint i-empty",text:msg});
  const legend=cats=>h("div",{class:"i-legend"},cats.map(c=>h("span",{},h("i",{style:"background:"+catVar(c)}),catName(c))));

  /* Horizontal bars with the value written at the end: [{label, value, color?, note?}] */
  function hbars(rows,{fmt=hm,max}={}){
    const top=max||Math.max(1,...rows.map(r=>r.value));
    return h("div",{class:"i-bars"},rows.map(r=>h("div",{class:"i-bar"},
      h("span",{class:"i-bl as-written",text:r.label}),
      h("span",{class:"i-track"},h("i",{style:`width:${Math.max(r.value?1.5:0,r.value/top*100)}%;background:${r.color||"var(--c-technical)"}`})),
      h("span",{class:"i-bv",text:fmt(r.value)+(r.note?" · "+r.note:"")}))));
  }

  /* Stacked bars over time, one bar per week or month, segments by category. */
  /* series: [{key, label, color}]; each bucket has by[key] minutes */
  const CAT_SERIES=()=>CATS().map(c=>({key:c,label:catName(c),color:catVar(c)}));
  function stacked(id,buckets,series=CAT_SERIES(),what="by category"){
    const box=h("div",{class:"i-chart",id,role:"img","aria-label":"Minutes "+what+" per "+buckets.unit});
    const draw=()=>{
      [...box.querySelectorAll("svg,.i-tip")].forEach(s=>s.remove());
      const W=Math.max(280,box.clientWidth||600),H=220,L=44,R=8,T=12,B=28,n=buckets.list.length;
      const tot=b=>series.reduce((s,x)=>s+(b.by[x.key]||0),0);
      const max=Math.max(30,...buckets.list.map(tot));
      const step=max<=60?15:max<=180?30:max<=480?60:120,top=Math.ceil(max/step)*step;
      const Y=v=>T+(H-T-B)*(1-v/top),slot=(W-L-R)/n,bw=Math.max(4,Math.min(40,slot*.64)),X=i=>L+slot*i+slot/2;
      const svg=svgEl("svg",{width:W,height:H,viewBox:`0 0 ${W} ${H}`});
      for(let v=0;v<=top;v+=step){svg.append(svgEl("line",{x1:L,x2:W-R,y1:Y(v),y2:Y(v),class:"i-grid"}));
        const tx=svgEl("text",{x:L-6,y:Y(v)+4,class:"i-ax","text-anchor":"end"});tx.textContent=v>=60&&v%60===0?v/60+"h":v+"m";svg.append(tx)}
      const every=Math.ceil(n/Math.max(1,Math.floor((W-L-R)/64)));
      buckets.list.forEach((b,i)=>{
        if((n-1-i)%every===0){const tx=svgEl("text",{x:X(i),y:H-8,class:"i-ax","text-anchor":"middle"});tx.textContent=b.short;svg.append(tx)}
        const g=svgEl("g",{class:"i-stack"});let y=Y(0);
        const segs=series.map(x=>[x.color,b.by[x.key]||0]).filter(s=>s[1]>0);
        segs.forEach(([col,v],j)=>{const hgt=Y(0)-Y(v),gap=j?2:0,hh=Math.max(1,hgt-gap),yy=y-hgt,x=X(i)-bw/2,last=j===segs.length-1,r=last?Math.min(4,hh):0;
          g.append(svgEl("path",{d:`M${x} ${y-gap}V${yy+r}${r?`Q${x} ${yy} ${x+r} ${yy}`:""}H${x+bw-r}${r?`Q${x+bw} ${yy} ${x+bw} ${yy+r}`:""}V${y-gap}Z`,fill:col}));y=yy});
        g.append(svgEl("rect",{x:L+slot*i,y:T,width:slot,height:H-T-B,fill:"transparent",class:"i-hit","data-i":i}));
        svg.append(g);
      });
      box.prepend(svg);
      const tip=tipFor(box);
      const show=e=>{const r=svg.getBoundingClientRect(),i=Math.max(0,Math.min(n-1,Math.floor((e.clientX-r.left-L)/slot))),b=buckets.list[i];
        tip.show([[b.long,null],...series.filter(x=>b.by[x.key]||series.length===1).map(x=>[x.label,hm(b.by[x.key]||0),x.color]),
          ...(series.length>1?[["Total",hm(b.total)]]:[["Practice time",hm(b.total)]])],X(i),svg.querySelectorAll(".i-stack")[i])};
      svg.addEventListener("pointerdown",show);svg.addEventListener("pointermove",e=>{if(e.pointerType==="mouse")show(e)});
      svg.addEventListener("pointerleave",e=>{if(e.pointerType==="mouse")tip.hide()});
    };
    box.__draw=draw;return box;
  }
  /* minutesOf(p) -> {key: minutes} for the series being charted (Big 4 by default) */
  function bucketize(list,minutesOf=TL.catMinutes){
    const span=list.length?(new Date(list[list.length-1].date)-new Date(list[0].date))/864e5:0;
    const monthly=st.frame==="12m"||st.frame==="all"&&span>100||st.frame==="season"&&span>120;
    const keyOf=d=>{if(monthly)return d.slice(0,7);const x=new Date(d+"T12:00");x.setDate(x.getDate()-x.getDay());return iso(x)};  // weeks start Sunday
    const map=new Map();
    /* every bucket from the first to the last practice (or the frame's start), so quiet weeks show as gaps */
    let start=list.length?list[0].date:TL.today();
    if(st.frame==="4w"||st.frame==="3m"||st.frame==="12m"){const d=new Date();d.setDate(d.getDate()-({"4w":27,"3m":90,"12m":364}[st.frame]));start=iso(d)}
    const cur=new Date(keyOf(start)+(monthly?"-01":"")+"T12:00"),end=keyOf(TL.today());
    for(let guard=0;guard<400;guard++){
      const k=monthly?iso(cur).slice(0,7):iso(cur);if(k>end)break;
      map.set(k,{key:k,by:{},total:0,
        short:monthly?cur.toLocaleDateString(undefined,{month:"short"}):cur.toLocaleDateString(undefined,{month:"short",day:"numeric"}),
        long:monthly?cur.toLocaleDateString(undefined,{month:"long",year:"numeric"}):"Week of "+cur.toLocaleDateString(undefined,{month:"short",day:"numeric"})});
      if(monthly)cur.setMonth(cur.getMonth()+1);else cur.setDate(cur.getDate()+7);
    }
    list.forEach(p=>{const b=map.get(keyOf(p.date));if(!b)return;const cm=minutesOf(p);Object.keys(cm).forEach(c=>{b.by[c]=(b.by[c]||0)+cm[c]});b.total+=TL.practiceMinutes(p)});
    return {unit:monthly?"month":"week",list:[...map.values()]};
  }

  function render(){
    if(!showing())return;
    if(TL.waiting(root,"practices","drills","settings"))return;
    const seasons=[...new Set([TL.currentSeason(),...TL.data.practices.map(TL.practiceSeason).filter(Boolean)])].sort((a,b)=>TL.seasonOrder(b)-TL.seasonOrder(a));
    if(st.season&&!seasons.includes(st.season))st.season=null;
    const frames=TL.chips(FRAMES,{value:st.frame,name:"Time frame",onChange:v=>{st.frame=v;keep();render()}});
    const seasonSel=h("select",{id:"insSeason","aria-label":"Season",onchange:e=>{st.season=e.target.value===TL.currentSeason()?null:e.target.value;keep();render()}},
      seasons.map(s=>h("option",{value:s,selected:s===(st.season||TL.currentSeason()),text:TL.seasonLabel(s)+(s===TL.currentSeason()?" (current)":"")})));
    const filters=h("div",{class:"i-top"},
      h("div",{class:"seg i-view",role:"group","aria-label":"Insights for"},[["big4","Big 4"],["tags","Your Tags"]].map(([k,l])=>
        h("button",{type:"button","data-view":k,"aria-pressed":st.view===k?"true":"false",onclick:()=>{st.view=k;keep();render()}},l))),
      h("div",{class:"i-filters",id:"insFilters"},frames.el,st.frame==="season"?seasonSel:null));

    const list=practicesInFrame();
    if(!list.length){
      TL.fill(root,filters,h("div",{class:"empty"},icon('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),h("h3",{text:"Nothing To Show Yet"}),
        h("p",{text:TL.data.practices.some(p=>p.date&&TL.isDone(p))?
          `No completed practices in ${frameLabel()}. Try another time frame.`:
          "Once practices are completed (with the timer, or Complete As Planned), this shows what you've worked on: time by the Big 4 (physical, technical, tactical, psychological), by your own tags, over time, and your most-used drills. Tag your Library items to fill it in."})));
      return;
    }
    const total=list.reduce((s,p)=>s+TL.practiceMinutes(p),0);
    const withPlayers=list.filter(p=>p.players);
    const cm={};CATS().forEach(c=>cm[c]=0);list.forEach(p=>{const m=TL.catMinutes(p);CATS().forEach(c=>cm[c]+=m[c])});

    /* totals */
    const tiles=h("div",{class:"i-tiles",id:"insTotals"},
      [["Practices",String(list.length)],["Practice Time",hm(total)],["Average Length",hm(total/list.length)],
       ["Average Players",withPlayers.length?(withPlayers.reduce((s,p)=>s+p.players,0)/withPlayers.length).toFixed(1).replace(/\.0$/,""):"–"]]
        .map(([k,v])=>h("div",{class:"i-tile"},h("span",{class:"label",text:k}),h("strong",{text:v}))));

    /* by category */
    const catRows=CATS().filter(c=>c!=="none"||cm.none>0).map(c=>({label:catName(c),value:cm[c],color:catVar(c),note:pct(cm[c],total)+"%"}));
    const catCard=h("section",{class:"panel i-card",id:"insCats"},h("h3",{text:"Time By Big 4"}),
      h("p",{class:"hint",text:"Minutes in "+frameLabel()+". A block with several categories shares its minutes between them, so these add up to the total."}),
      hbars(catRows,{max:Math.max(...catRows.map(r=>r.value))}),
      cm.none>0?h("p",{class:"hint",text:`${pct(cm.none,total)}% isn't tagged: your own blocks, or Library items without a category.`}):null,
      table(["Category","Minutes","Share"],catRows.map(r=>[r.label,String(Math.round(r.value)),r.note])));

    /* over time */
    const buckets=bucketize(list);
    const chart=stacked("insTimeChart",buckets);
    const timeCard=h("section",{class:"panel i-card",id:"insTime"},h("h3",{text:"Big 4 Over Time"}),
      h("p",{class:"hint",text:"Practice minutes per "+buckets.unit+", by category. Tap a bar for its numbers."}),
      legend(CATS().filter(c=>cm[c]>0)),chart,
      table([buckets.unit==="week"?"Week of":"Month",...CATS().filter(c=>cm[c]>0).map(catName),"Total"],
        buckets.list.filter(b=>b.total).slice().reverse().map(b=>[b.short,...CATS().filter(c=>cm[c]>0).map(c=>String(Math.round(b.by[c]||0))),String(Math.round(b.total))])));

    /* Your Tags */
    const tagMin=p=>{const o={};(p.blocks||[]).forEach(b=>TL.blockTags(b).skills.forEach(s=>{o[s]=(o[s]||0)+TL.ranMinutes(p,b)}));return o};
    const sk={};list.forEach(p=>{const m=tagMin(p);Object.entries(m).forEach(([s,v])=>sk[s]=(sk[s]||0)+v)});
    const skRows=Object.entries(sk).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]).map(([s,v])=>({label:s,value:v,color:"var(--c-tag)",note:pct(v,total)+"%"}));
    const tagCard=h("section",{class:"panel i-card",id:"insSkills"},h("h3",{text:"Time By Tag"}),
      h("p",{class:"hint",text:"Minutes of blocks with each of your tags in "+frameLabel()+", as a share of all practice time. A block with two tags counts for both, so these can add up to more than 100%."}),
      skRows.length?hbars(skRows.slice(0,15)):empty("None of the blocks in this time frame have your tags yet. Add tags to your Library items."),
      skRows.length>15?h("p",{class:"hint",text:`Top 15 of ${skRows.length} tags shown; all are in the numbers below.`}):null,
      skRows.length?table(["Tag","Minutes","Share of time"],skRows.map(r=>[r.label,String(r.value),r.note])):null);
    const unused=(TL.allTags?TL.allTags():[]).filter(s=>!sk[s]);
    const unusedCard=unused.length?h("section",{class:"panel i-card",id:"insUnused"},h("h3",{text:"Not Worked On"}),
      h("p",{class:"hint",text:"Tags in your Library that no practice used in "+frameLabel()+"."}),
      h("div",{class:"tags"},unused.map(s=>h("span",{class:"tag as-written",text:s})))):null;
    let tagChart=null,tagTime=null;
    if(skRows.length){
      if(!st.tag||!sk[st.tag])st.tag=skRows[0].label;
      const tb=bucketize(list,p=>({t:tagMin(p)[st.tag]||0}));
      tagChart=stacked("insTagChart",tb,[{key:"t",label:st.tag,color:"var(--c-tag)"}],"with this tag");
      const pick=h("select",{id:"insTag","aria-label":"Tag",onchange:e=>{st.tag=e.target.value;keep();render()}},
        skRows.map(r=>h("option",{value:r.label,text:r.label,selected:r.label===st.tag})));
      tagTime=h("section",{class:"panel i-card",id:"insTagTime"},h("h3",{text:"A Tag Over Time"}),
        h("p",{class:"hint",text:"Minutes per "+tb.unit+" with the tag you pick. Tap a bar for its numbers."}),pick,tagChart,
        table([tb.unit==="week"?"Week of":"Month",st.tag,"All practice"],tb.list.filter(b=>b.total).slice().reverse().map(b=>[b.short,String(Math.round(b.by.t||0)),String(Math.round(b.total))])));
    }

    /* most used */
    const use={};list.forEach(p=>{const seen=new Set();(p.blocks||[]).forEach(b=>{if(!b.drillId)return;
      const u=use[b.drillId]=use[b.drillId]||{id:b.drillId,name:b.title,times:0,minutes:0};u.minutes+=Math.round(TL.ranMinutes(p,b));if(!seen.has(b.drillId)){u.times++;seen.add(b.drillId)}})});
    const useRows=Object.values(use).map(u=>({...u,name:TL.byId("drills",u.id)?.name||u.name||"Deleted item"})).sort((a,b)=>b.times-a.times||b.minutes-a.minutes);
    const usedCard=h("section",{class:"panel i-card",id:"insUsed"},h("h3",{text:"Most Used From The Library"}),
      useRows.length?hbars(useRows.slice(0,10).map(u=>({label:u.name,value:u.times,color:"var(--c-technical)",note:hm(u.minutes)})),{fmt:v=>TL.plural(v,"practice")}):
        empty("No Library items used in this time frame yet."),
      useRows.length?table(["Item","Practices","Minutes"],useRows.map(u=>[u.name,String(u.times),String(u.minutes)])):null);

    hides.clear();
    TL.fill(root,filters,
      h("p",{class:"hint i-scope",id:"insScope",text:`${TL.plural(list.length,"practice")} in ${frameLabel()} (completed practices only).`}),
      tiles,...(st.view==="tags"?[tagCard,tagTime,unusedCard]:[catCard,timeCard]),usedCard);
    (st.view==="tags"?tagChart:chart)?.__draw();lastW=root.clientWidth;
  }
  let lastW=0,rt=0;
  addEventListener("resize",()=>{clearTimeout(rt);rt=setTimeout(()=>{if(showing()&&root.clientWidth!==lastW){lastW=root.clientWidth;document.querySelectorAll(".i-chart").forEach(c=>c.__draw?.())}},150)});
  addEventListener("hashchange",render);
  document.addEventListener("tl:data",e=>{if(showing()&&["practices","drills","settings"].includes(e.detail))render()});
  render();
})();
