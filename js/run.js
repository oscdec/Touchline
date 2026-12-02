/* Run a practice: a full-screen timer that steps through the practice's blocks (#plan/<id>/run).
   Each block counts down from its minutes. End it early with Next, or let it run over (the clock keeps counting, in coral)
   until you tap Next; +1 / +5 / −1 change the current block's time. Pause, Back (to the block before), End Practice.
   A chime plays when a block's time is up (scheduled on the audio clock so it's on time) and the screen stays awake.
   State lives in the practice document, so closing the app or the timer doesn't stop it:
     run: {status: "running"|"paused"|"done", i (current block), blockAt (ms the current block started, moved on by pauses),
           pausedAt, startedAt, finishedAt}
     blocks[k].actualSec (how long it really ran, once finished), blocks[k].extraSec (time added or taken off).
     prevRun: {run, times:[{actualSec, extraSec}]}, the finished run that "Start Again" replaced, so Discard Run can bring it back.
   Discard Run (TL.discardRun, 2026-12-02): throws away a run started by accident. The practice goes back to how it was
   before (its earlier run, or just the plan). p.noInsights = true leaves a practice out of Insights altogether.
   The timer shows each block's notes and, for a Library item, its setup, points, equipment, link and boards.
   Insights and the calendar use the real times once a practice has been run (TL.ranMinutes in data.js). */
(()=>{
  const {h,icon,ICONS}=TL;
  let p=null,tick=0,wake=null,buzzed=-1;
  const view=h("div",{id:"runView",class:"run-view",hidden:true,role:"dialog","aria-label":"Practice timer"});
  document.body.append(view);

  const target=b=>Math.max(0,(b.minutes||0)*60+(b.extraSec||0));
  const now=()=>Date.now();
  const elapsed=()=>p&&p.run?Math.max(0,((p.run.pausedAt||now())-p.run.blockAt)/1000):0;
  const fmt=s=>{const neg=s<0;s=Math.abs(Math.round(s));const m=Math.floor(s/60),x=s%60;return (neg?"+":"")+m+":"+String(x).padStart(2,"0")};
  const clock=ms=>new Date(ms).toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"});
  const routeId=()=>{const [tab,id,sub]=location.hash.slice(1).split("/");return tab==="plan"&&sub==="run"?id:null};
  const save=()=>{if(p){p.updatedAt=Date.now();TL.save("practices",p)}};

  /* ---- Sound: a short chime when time is up. Browsers allow sound only after a tap, so Start unlocks it. ---- */
  let ctx=null,nodes=[];
  const soundOn=()=>localStorage.getItem("tl.runSound")!=="off";
  function ac(){const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;if(!ctx)ctx=new C();if(ctx.state==="suspended")ctx.resume().catch(()=>{});return ctx}
  function cancelChime(){nodes.forEach(o=>{try{o.stop()}catch(e){}});nodes=[]}
  function scheduleChime(){
    cancelChime();
    if(!p||!p.run||p.run.status!=="running"||!soundOn())return;
    const b=p.blocks[p.run.i];if(!b)return;
    const left=target(b)-elapsed();if(left<-1)return;
    const c=ac();if(!c)return;
    const t0=c.currentTime+Math.max(0,left);
    for(let r=0;r<3;r++)[[880,0],[1320,.18]].forEach(([f,d])=>{const t=t0+r*1.2+d,o=c.createOscillator(),g=c.createGain();
      o.type="triangle";o.frequency.value=f;g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.8,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+.28);
      o.connect(g);g.connect(c.destination);o.start(t);o.stop(t+.3);nodes.push(o)});
  }
  document.addEventListener("pointerdown",()=>{if(ctx&&ctx.state==="suspended")ctx.resume().catch(()=>{})},{capture:true});

  /* ---- Keep the screen on while the timer is showing ---- */
  async function keepAwake(on){
    try{if(on&&!wake&&navigator.wakeLock){wake=await navigator.wakeLock.request("screen");wake.addEventListener?.("release",()=>{wake=null})}
      else if(!on&&wake){await wake.release();wake=null}}catch(e){wake=null}
  }
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&!view.hidden){keepAwake(true);scheduleChime();paint()}});

  /* ---- Actions ---- */
  function start(practice,{fresh=false}={}){
    p=JSON.parse(JSON.stringify(practice));
    if(fresh||!p.run){
      const t=now();
      if(p.run&&p.run.status==="done")p.prevRun={run:p.run,times:(p.blocks||[]).map(b=>({actualSec:b.actualSec??null,extraSec:b.extraSec??null}))};
      else if(!p.run)delete p.prevRun;
      p.blocks=(p.blocks||[]).map(b=>{const c={...b};delete c.actualSec;delete c.extraSec;return c});
      p.run={status:"running",i:0,blockAt:t,startedAt:t,pausedAt:null};
      save();
    }
    ac();buzzed=-1;
    if(routeId()!==p.id)location.hash="plan/"+p.id+"/run";else show();
  }
  TL.runPractice=start;
  function next(){
    if(!p.run||p.run.status==="done")return;
    const r=p.run,b=p.blocks[r.i];b.actualSec=Math.round(elapsed());
    if(r.i>=p.blocks.length-1){finish();return}
    r.i++;r.blockAt=now();r.pausedAt=r.status==="paused"?now():null;buzzed=-1;
    save();scheduleChime();paint(true);
  }
  function back(){
    const r=p.run;if(!r||r.i===0)return;
    r.i--;const b=p.blocks[r.i];r.blockAt=now()-(b.actualSec||0)*1000;delete b.actualSec;
    if(r.status==="paused")r.pausedAt=now();
    buzzed=-1;save();scheduleChime();paint(true);
  }
  function pauseResume(){
    const r=p.run;
    if(r.status==="running"){r.status="paused";r.pausedAt=now();cancelChime()}
    else if(r.status==="paused"){r.blockAt+=now()-r.pausedAt;r.pausedAt=null;r.status="running";scheduleChime()}
    save();paint(true);
  }
  function adjust(sec){
    const b=p.blocks[p.run.i];
    const t=Math.max(60,target(b)+sec);b.extraSec=t-(b.minutes||0)*60;
    if(target(b)>elapsed())buzzed=-1;
    save();scheduleChime();paint(true);
  }
  function finish(){
    const r=p.run;const b=p.blocks[r.i];if(b&&b.actualSec==null)b.actualSec=Math.round(elapsed());
    r.status="done";r.finishedAt=now();r.pausedAt=null;cancelChime();save();paint(true);
  }
  function endEarly(){
    const s=TL.sheet({title:"End Practice Now?",cls:"run-end",body:[h("p",{text:"The block you're on ends now. Blocks you didn't get to count as skipped (0 minutes) in Insights."}),
        h("p",{class:"hint",text:"Started it by accident? Discard Run throws this run away instead."})],
      actions:[h("button",{type:"button",class:"ghost",id:"runEndDiscard",onclick:()=>{s.close();askDiscard()}},"Discard Run"),h("span",{class:"grow"}),
        h("button",{type:"button",class:"ghost",onclick:()=>s.close()},"Keep Going"),
        h("button",{type:"button",class:"primary",id:"runEndYes",onclick:()=>{s.close();finish()}},"End Practice")]});
  }
  /* ---- Discard a run (started by accident) ---- */
  TL.discardRun=(q,{noInsights=false}={})=>{
    const prev=q.prevRun;
    q.blocks=(q.blocks||[]).map((b,k)=>{const c={...b};delete c.actualSec;delete c.extraSec;
      const t=prev&&prev.times&&prev.times[k];if(t){if(t.actualSec!=null)c.actualSec=t.actualSec;if(t.extraSec!=null)c.extraSec=t.extraSec}return c});
    if(prev&&prev.run)q.run=prev.run;else delete q.run;
    delete q.prevRun;
    if(noInsights)q.noInsights=true;
    q.updatedAt=Date.now();
    return q;
  };
  /* The question before discarding; onDone(practice) gets the practice as it is afterwards. */
  TL.askDiscardRun=(q,onDone)=>{
    const prev=q.prevRun&&q.prevRun.run;
    const leaveOut=h("input",{type:"checkbox",id:"discardLeaveOut"});
    const s=TL.sheet({title:"Discard This Run?",cls:"discard-run",
      body:[h("p",{text:prev?`The times from this run are thrown away and the run from ${TL.dateLabel(new Date(prev.startedAt).toISOString().slice(0,10))} comes back.`:
          "The times from this run are thrown away. The practice goes back to just the plan, ready to start again, and nothing from this run counts in Insights."}),
        h("label",{class:"check-row"},leaveOut,h("span",{},h("strong",{text:"Leave this practice out of Insights too"}),h("br"),
          h("span",{class:"hint",text:"For a practice that didn't happen. Otherwise, once its date has passed, Insights counts its planned times."})))],
      actions:[h("button",{type:"button",class:"ghost",onclick:()=>s.close()},"Keep It"),h("span",{class:"grow"}),
        h("button",{type:"button",class:"primary",id:"runDiscardYes",onclick:()=>{s.close();onDone(TL.discardRun(q,{noInsights:leaveOut.checked}))}},"Discard Run")]});
  };
  function askDiscard(){
    TL.askDiscardRun(JSON.parse(JSON.stringify(p)),q=>{
      cancelChime();p=q;
      /* leave the timer first, so it doesn't start a new run for a practice that no longer has one */
      if(TL.planShow)TL.planShow(JSON.parse(JSON.stringify(q)));else location.hash="plan/"+q.id;
      TL.save("practices",q);TL.toast(q.run?"Run discarded. The earlier run is back.":"Run discarded.",{ms:2500});
    });
  }
  function close(){
    cancelChime();
    const fresh=JSON.parse(JSON.stringify(p));
    if(TL.planShow)TL.planShow(fresh);else location.hash="plan/"+p.id;
  }

  /* ---- Drawing ---- */
  let els=null;
  function build(){
    const r=p.run;
    if(r.status==="done"){buildSummary();return}
    els={};
    const ctl=(label,sec,id)=>h("button",{type:"button",class:"run-adj",id,onclick:()=>adjust(sec)},label);
    view.replaceChildren(
      h("div",{class:"run-top"},
        h("button",{type:"button",class:"run-icon",id:"runClose","aria-label":"Close timer (it keeps running)",onclick:close},icon(ICONS.close)),
        h("div",{class:"run-head as-written"},h("strong",{text:TL.practiceTitle(p)||TL.dateLabel(p.date)}),TL.practiceTitle(p)?h("span",{text:TL.dateLabel(p.date)}):null),
        els.sound=h("button",{type:"button",class:"run-icon",id:"runSound",onclick:()=>{localStorage.setItem("tl.runSound",soundOn()?"off":"on");scheduleChime();paintSound()}})),
      h("div",{class:"run-main"},
        h("div",{class:"run-now"},
          els.count=h("div",{class:"run-of"}),
          els.title=h("h2",{class:"run-title as-written"}),
          els.clock=h("div",{class:"run-clock",id:"runClock",role:"timer","aria-live":"off"}),
          els.state=h("div",{class:"run-state",id:"runState"}),
          h("div",{class:"run-bar"},els.bar=h("i")),
          h("div",{class:"run-adjs"},ctl("−1 Min",-60,"runMinus"),ctl("+1 Min",60,"runPlus1"),ctl("+5 Min",300,"runPlus5")),
          h("div",{class:"run-go"},
            els.pause=h("button",{type:"button",class:"run-pause",id:"runPause",onclick:pauseResume}),
            els.next=h("button",{type:"button",class:"run-next",id:"runNext",onclick:next})),
          h("div",{class:"run-minor"},
            els.back=h("button",{type:"button",class:"run-link",id:"runBack",onclick:back},"◀ Back A Block"),
            h("button",{type:"button",class:"run-link",id:"runEnd",onclick:endEarly},"End Practice"))),
        h("div",{class:"run-side"},
          els.info=h("div",{class:"run-info",id:"runInfo"}),
          h("h3",{class:"run-sub",text:"Up Next"}),
          els.list=h("ol",{class:"run-list",id:"runList"}),
          els.total=h("p",{class:"run-total",id:"runTotal"}))));
    paintSound();paint(true);
  }
  function paintSound(){if(!els||!els.sound)return;const on=soundOn();
    els.sound.replaceChildren(icon(on?'<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>':'<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/>'));
    els.sound.setAttribute("aria-label",on?"Chime on (tap to mute)":"Chime off (tap to turn on)");els.sound.setAttribute("aria-pressed",on?"true":"false")}
  function paint(full){
    if(!p||view.hidden)return;
    const r=p.run;
    if(!r){view.hidden=true;return}
    if(r.status==="done"){if(full||!view.querySelector(".run-done"))buildSummary();return}
    if(!els||!view.contains(els.clock)){build();return}
    const b=p.blocks[r.i]||{},left=target(b)-elapsed(),over=left<0;
    els.clock.textContent=fmt(over?left:Math.ceil(left));
    els.clock.classList.toggle("over",over);
    els.state.textContent=r.status==="paused"?"Paused":over?"Over time. Tap Next when you're ready.":"left of "+Math.round(target(b)/60)+" min"+(b.extraSec?` (planned ${b.minutes||0})`:"");
    view.classList.toggle("is-over",over);view.classList.toggle("is-paused",r.status==="paused");
    els.bar.style.width=Math.min(100,target(b)?elapsed()/target(b)*100:100)+"%";
    if(over&&r.status==="running"&&buzzed!==r.i){buzzed=r.i;try{navigator.vibrate?.([300,150,300])}catch(e){}}
    if(!full)return;
    els.count.textContent=`Block ${r.i+1} of ${p.blocks.length}`;
    els.title.textContent=b.title||"Untitled block";
    els.pause.textContent=r.status==="paused"?"Resume":"Pause";
    const nb=p.blocks[r.i+1];
    TL.fill(els.next,nb?[h("span",{class:"run-next-l",text:"Next"}),h("span",{class:"as-written run-next-t",text:nb.title||"Block "+(r.i+2)})]:h("span",{text:"Finish Practice"}));
    els.back.disabled=r.i===0;
    /* what to do in this block */
    const d=b.drillId&&TL.byId("drills",b.drillId);
    const sec=(label,text)=>text?h("div",{class:"run-note"},h("span",{class:"label",text:label}),h("p",{class:"as-written",text})):null;
    const link=d&&d.link&&/^https?:\/\//i.test(d.link)?h("a",{class:"run-open",id:"runLink",href:d.link,target:"_blank",rel:"noopener"},icon(ICONS.link),
      h("span",{},"Open Link",h("small",{class:"as-written",text:(()=>{try{return new URL(d.link).hostname.replace(/^www\./,"")}catch(e){return ""}})()}))):null;
    const boards=d&&TL.boardPicture?TL.data.boards.filter(x=>x.drillId===d.id).sort((a,c)=>(a.createdAt||0)-(c.createdAt||0)):[];
    TL.fill(els.info,
      boards.length?h("div",{class:"run-boards",id:"runBoards"},boards.map(bd=>h("button",{type:"button",class:"run-board",onclick:()=>bigBoard(bd)},
        TL.boardPicture(bd),h("span",{class:"as-written",text:bd.name||"Board"})))):null,
      link,
      sec("Notes",b.notes),d?sec("Setup",d.setup):null,d?sec("Coaching Points",d.points):null,d?sec("Equipment",d.equipment):null);
    els.info.hidden=!els.info.childNodes.length;
    paintList();
  }
  /* A board, big, over the timer (the timer keeps going). Open On The Board edits it and comes back here. */
  function bigBoard(bd){
    const s=TL.sheet({title:bd.name||"Board",wide:true,cls:"run-board-sheet",
      body:h("div",{class:"run-board-big"},TL.boardPicture(bd)),
      actions:[h("button",{type:"button",class:"ghost",id:"runBoardEdit",onclick:()=>{s.close();TL.openBoard(bd.id,{back:"plan/"+p.id+"/run"})}},icon(ICONS.board),"Open On The Board"),
        h("span",{class:"grow"}),h("button",{type:"button",class:"primary",onclick:()=>s.close()},"Close")]});
  }
  function paintList(){
    const r=p.run,b=p.blocks[r.i];
    let t=(r.pausedAt||now())+Math.max(0,target(b)-elapsed())*1000;
    const rest=p.blocks.slice(r.i+1).map((x,k)=>{const at=t;t+=target(x)*1000;
      return h("li",{},h("span",{class:"as-written",text:x.title||"Block "+(r.i+k+2)}),h("span",{class:"run-list-m",text:Math.round(target(x)/60)+" min · "+clock(at)}))});
    TL.fill(els.list,rest.length?rest:h("li",{class:"run-last",text:"This is the last block."}));
    const done=p.blocks.slice(0,r.i).reduce((s,x)=>s+(x.actualSec||0),0)+elapsed();
    const plan=p.blocks.reduce((s,x)=>s+(x.minutes||0)*60,0);
    els.total.textContent=`${Math.floor(done/60)} min in, of ${Math.round(plan/60)} planned · finish about ${clock(t)}`+(p.start?` (planned ${TL.timeLabel(TL.addMinutes(p.start,Math.round(plan/60)))})`:"");
  }
  function buildSummary(){
    els=null;cancelChime();keepAwake(false);
    const rows=p.blocks.map((b,k)=>{const ran=b.actualSec!=null?Math.round(b.actualSec/60):null;
      return h("li",{class:ran==null?"skipped":""},h("span",{class:"as-written",text:(k+1)+". "+(b.title||"Untitled block")}),
        h("span",{class:"run-list-m",text:ran==null?"skipped":`${ran} min`+(ran!==(b.minutes||0)?` (planned ${b.minutes||0})`:"")}))});
    const ran=Math.round(p.blocks.reduce((s,b)=>s+(b.actualSec||0),0)/60),plan=p.blocks.reduce((s,b)=>s+(b.minutes||0),0);
    /* Practice Notes, the same ones beside the plan: saved as you type */
    let nt=0;
    const note=h("textarea",{id:"runNote",rows:4,class:"as-written",value:p.notes||"",placeholder:"How did it go? What to change next time…","aria-label":"Practice notes",
      oninput:e=>{p.notes=e.target.value;clearTimeout(nt);nt=setTimeout(save,500)}});
    const saved=p.savedAs&&TL.byId("templates",p.savedAs);
    view.classList.remove("is-over","is-paused");
    view.replaceChildren(h("div",{class:"run-done"},
      h("div",{class:"run-top"},h("span"),h("div",{class:"run-head as-written"},h("strong",{text:TL.practiceTitle(p)||TL.dateLabel(p.date)}),TL.practiceTitle(p)?h("span",{text:TL.dateLabel(p.date)}):null),h("span")),
      h("h2",{class:"run-title",text:"Practice Done"}),
      h("p",{class:"run-state",id:"runSummaryTotal",text:`${ran} min, planned ${plan}.`}),
      h("ol",{class:"run-list",id:"runSummary"},rows),
      h("div",{class:"run-notebox"},h("label",{class:"label",for:"runNote",text:"Practice Notes"}),note,h("p",{class:"run-state",text:"Saved as you type, with this practice."})),
      h("div",{class:"run-go"},
        saved?null:h("button",{type:"button",class:"run-pause",id:"runSaveLib",onclick:()=>{clearTimeout(nt);save();TL.saveToLibrary(p)}},"Save To Library"),
        h("button",{type:"button",class:"run-next",id:"runDone",onclick:()=>{clearTimeout(nt);save();close()}},"Back To Practice")),
      h("button",{type:"button",class:"run-link run-discard",id:"runDiscard",onclick:()=>{clearTimeout(nt);save();askDiscard()}},"Started By Accident? Discard This Run")));
  }
  function show(){
    const id=routeId();
    if(!id){if(!view.hidden){view.hidden=true;document.body.classList.remove("running");cancelChime();keepAwake(false);clearInterval(tick)}return}
    if(!p||p.id!==id){const q=TL.byId("practices",id);if(!q){if(TL.isLoaded("practices")){location.hash="plan"}return}p=JSON.parse(JSON.stringify(q))}
    if(!p.run){start(p,{fresh:true});return}
    view.hidden=false;document.body.classList.add("running");els=null;
    if(p.run.status!=="done"){keepAwake(true);scheduleChime()}
    let slot=0;
    clearInterval(tick);tick=setInterval(()=>{if(p&&p.run&&p.run.status!=="done"){paint(false);
      const s=Math.floor(Date.now()/5000);if(els&&s!==slot){slot=s;paintList()}}},250);   /* totals and times every 5 s */
    paint(true);
  }
  window.addEventListener("hashchange",show);
  document.addEventListener("tl:data",e=>{
    if((e.detail==="boards"||e.detail==="drills")&&p&&!view.hidden&&els){paint(true);return}
    if(e.detail!=="practices"||!routeId())return;
    if(!p){show();return}
    /* changes made on the other device win if they're newer than ours */
    const q=TL.byId("practices",p.id);
    if(q&&(q.updatedAt||0)>(p.updatedAt||0)+500){p=JSON.parse(JSON.stringify(q));els=null;scheduleChime();paint(true)}
  });
  TL.runShowing=()=>!view.hidden;
  show();
})();
