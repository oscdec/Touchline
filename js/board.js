/* Board tab: a pitch from above for drawing runs and passes and placing players, the ball and cones.
   #board lists boards; #board/<id> opens one to draw on.
   Firestore coaches/{uid}/boards, one document per board:
   {name, pitch: "full"|"half", drillId (Library item it goes with, or none),
    items: [{id, k: "a"|"b"|"ball"|"cone"|"goal"|"text", x, y, n (player number), r (goal: degrees it faces; 0 = opening to the right),
             t (text: the words, shown in a small box that always reads upright), w, h (text: box size set by dragging its corner;
             the words wrap and their size fits the box; missing = sized to the words on one line)}],
    lines: false hides the field markings except the touchlines, goal lines and full-size goals (missing = shown),
    marks: [{id, k: "pass"|"run"|"dribble"|"draw"|"line", pts: [x1,y1,x2,y2,...]}], createdAt, updatedAt}
   ("line" is a plain straight line, e.g. the edge of a smaller pitch; it snaps straight across or along when nearly so.)
   Coordinates are pitch units: the full pitch is 100 × 64 (goal to goal along x); the half pitch shows x 0–50.
   The pitch is made as big as the screen allows: it fills the space down to the tab bar, and is drawn standing up
   (same coordinates, turned 90°) whenever that makes it bigger, e.g. on a phone or iPad held upright.
   Big Screen fills the whole screen with the pitch and a tool strip, for showing the kids.
   Zoom: pinch with two fingers to zoom in and out (and move around while zoomed); with Move picked, one finger on an
   empty spot also moves the view while zoomed. The + / − / Fit buttons and the mouse wheel do the same. Zoom changes the
   view only (everything drawn scales with it); it isn't saved with the board. */
(()=>{
  const {h,icon,ICONS}=TL;
  const NS="http://www.w3.org/2000/svg";
  const W=100,H=64,M=4;
  const root=document.getElementById("boardBody"),addBtn=document.getElementById("boardAdd");
  const head=document.querySelector('.view[data-tab="board"] .view-head');  // hidden while drawing, to give the pitch room
  let cur=null,saveTimer=0,tool="move",team="a",sel=null,history=[],future=[],svg=null,world=null,layer=null,drag=null;

  /* Tool button order: press and hold a tool button, then slide it to a new place. Saved on this device
     (localStorage tl.boardTools, a list of tool keys); Board Options → Reset Button Order goes back to this order. */
  const ORDER_KEY="tl.boardTools";
  function toolOrder(){let saved=[];try{saved=JSON.parse(localStorage.getItem(ORDER_KEY))||[]}catch(_){}
    const keys=TOOLS.map(t=>t[0]),known=saved.filter(k=>keys.includes(k));
    keys.forEach((k,i)=>{if(!known.includes(k))known.splice(Math.min(i,known.length),0,k)});   // new tools go near their usual place
    return known.map(k=>TOOLS.find(t=>t[0]===k))}
  const TOOLS=[
    ["move","Move",'<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>'],
    ["a","Coral",'<circle cx="12" cy="12" r="7" class="ti-a"/>'],
    ["b","Cream",'<circle cx="12" cy="12" r="7" class="ti-b"/>'],
    ["ball","Ball",'<circle cx="12" cy="12" r="6"/><path d="M12 8l3 2-1 4h-4l-1-4z"/>'],
    ["cone","Cone",'<path d="M12 4l6 15H6z"/><path d="M4 19h16"/>'],
    ["goal","Goal",'<path d="M19 6H6v12h13"/><path d="M6 10h13M6 14h13M10 6v12M14 6v12" stroke-width="1" opacity=".55"/>'],
    ["pass","Pass",'<path d="M4 18L19 6"/><path d="M13 6h6v6"/>'],
    ["run","Run",'<path d="M4 18L19 6" stroke-dasharray="3 3"/><path d="M13 6h6v6"/>'],
    ["dribble","Dribble",'<path d="M3 17c1.5-3 3.5 1 5-2s3.5 1 5-2 3-1 4-3"/><path d="M14 7h5v5"/>'],
    ["draw","Draw",'<path d="M4 17c3-6 5 2 8-4s5-6 8-3"/>'],
    ["line","Line",'<path d="M5 19L19 5"/><circle cx="5" cy="19" r="1.6"/><circle cx="19" cy="5" r="1.6"/>'],
    ["text","Text",'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M8 9h8M12 9v7"/>'],
    ["erase","Erase",'<path d="M5 15l8-9 6 6-7 8H8z"/><path d="M9 20h11"/>'],
  ];

  const el=(tag,attrs={},...kids)=>{const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))if(v!=null)e.setAttribute(k,v);kids.forEach(c=>c&&e.append(c));return e};
  const r1=n=>Math.round(n*10)/10;
  /* Turn the pitch upright when that makes it bigger in the space it has (fit = {w, h} in screen pixels). */
  let fit=null;
  const upright=b=>{if(!fit)return false;const w=(b.pitch==="half"?W/2:W)+2*M,hh=H+2*M;
    return Math.min(fit.w/hh,fit.h/w)>Math.min(fit.w/w,fit.h/hh)*1.04};

  /* ---- Drawing (also used for the small pictures in the list) ---- */
  /* lines=false: just the touchlines and goal lines (the outline) and the full-size goals; no other markings. */
  function pitch(g,half,lines=true){
    const L={fill:"none",stroke:"rgba(255,255,255,.85)","stroke-width":.35};
    const w=half?W/2:W;
    for(let i=0;i<(half?5:10);i++)g.append(el("rect",{x:i*10,y:0,width:10,height:H,fill:i%2?"#3F8A52":"#45935A"}));
    g.append(el("rect",{x:0,y:0,width:w,height:H,...L}));
    /* full-size goal: net behind the goal line and a bold white frame (posts, sides and back) */
    const bigGoal=(x0,dir)=>{const back=x0-dir*2;
      g.append(el("rect",{x:Math.min(x0,back),y:H/2-3.6,width:2,height:7.2,fill:`url(#${netId})`}));
      g.append(el("path",{d:`M${x0} ${H/2-3.6}H${back}V${H/2+3.6}H${x0}`,fill:"none",stroke:"#fff","stroke-width":.7,"stroke-linejoin":"round","stroke-linecap":"round"}));};
    if(!lines){bigGoal(0,1);if(!half)bigGoal(W,-1);return}
    const end=(x0,dir)=>{
      g.append(el("rect",{x:dir>0?x0:x0-16,y:H/2-18,width:16,height:36,...L}));
      g.append(el("rect",{x:dir>0?x0:x0-6,y:H/2-8,width:6,height:16,...L}));
      g.append(el("circle",{cx:x0+dir*11,cy:H/2,r:.45,fill:"rgba(255,255,255,.85)"}));
      g.append(el("path",{d:`M${x0+dir*16} ${H/2-7.5}A9 9 0 0 ${dir>0?1:0} ${x0+dir*16} ${H/2+7.5}`,...L}));
      bigGoal(x0,dir);
      [[0,0],[0,H]].forEach(([,y])=>g.append(el("path",{d:`M${x0} ${y?y-1.5:1.5}A1.5 1.5 0 0 ${(y?1:0)^(dir>0?0:1)} ${x0+dir*1.5} ${y}`,...L})));
    };
    end(0,1);
    if(half){g.append(el("path",{d:`M${w} ${H/2-8}A8 8 0 0 0 ${w} ${H/2+8}`,...L}));g.append(el("circle",{cx:w,cy:H/2,r:.45,fill:"#fff"}))}
    else{g.append(el("path",{d:`M${W/2} 0V${H}`,...L}));g.append(el("circle",{cx:W/2,cy:H/2,r:8,...L}));g.append(el("circle",{cx:W/2,cy:H/2,r:.45,fill:"#fff"}));end(W,-1)}
  }
  const COLORS={pass:"#FFFFFF",run:"#F7B6D2",dribble:"#FFFFFF",draw:"#FFE27A",line:"#FFFFFF"};
  const NO_HEAD={draw:1,line:1};
  /* A dribble is drawn as a wavy line from start to end, with a short straight bit before the arrowhead. */
  function wavy(x1,y1,x2,y2){
    const L=Math.hypot(x2-x1,y2-y1);if(L<.01)return `M${x1} ${y1}`;
    const ux=(x2-x1)/L,uy=(y2-y1)/L,nx=-uy,ny=ux,tail=Math.min(2,L*.25),wl=3,amp=.8;
    let d=`M${x1} ${y1}`;
    for(let s=.25;s<=L-tail;s+=.25){const a=Math.sin(s/wl*2*Math.PI)*amp*Math.min(1,s/1.2,(L-tail-s)/1.2+.0001);d+=`L${(x1+ux*s+nx*a).toFixed(2)} ${(y1+uy*s+ny*a).toFixed(2)}`}
    return d+`L${x2} ${y2}`;
  }
  let netId="goal-net",netSeq=0;   // each drawing gets its own net pattern (pictures in the list and the editor can share the page)
  function defs(svgEl){
    const d=el("defs");
    netId="goal-net-"+(++netSeq);
    const net=el("pattern",{id:netId,width:.7,height:.7,patternUnits:"userSpaceOnUse"},
      el("rect",{width:.7,height:.7,fill:"rgba(255,255,255,.12)"}),el("path",{d:"M0 0H.7M0 0V.7",stroke:"rgba(255,255,255,.55)","stroke-width":.08}));
    d.append(net);
    for(const [k,c] of Object.entries(COLORS))
      d.append(el("marker",{id:"ah-"+k,viewBox:"0 0 10 10",refX:7,refY:5,markerWidth:4,markerHeight:4,orient:"auto-start-reverse"},el("path",{d:"M0 0L10 5L0 10z",fill:c})));
    svgEl.append(d);
  }
  function drawMarks(g,marks,{hit=false,selected=null}={}){
    for(const m of marks){
      const p=m.pts||[];if(p.length<4)continue;
      let d="M"+p[0]+" "+p[1];for(let i=2;i<p.length;i+=2)d+="L"+p[i]+" "+p[i+1];
      const line=m.k==="dribble"?wavy(p[0],p[1],p[p.length-2],p[p.length-1]):d;
      const grp=el("g",{"data-id":m.id,class:"mark"+(selected===m.id?" sel":"")});
      if(hit)grp.append(el("path",{d,fill:"none",stroke:"transparent","stroke-width":4,"stroke-linecap":"round",class:"hit"}));
      if(selected===m.id)grp.append(el("path",{d,fill:"none",stroke:"rgba(36,18,74,.55)","stroke-width":1.6,"stroke-linecap":"round","stroke-linejoin":"round"}));
      grp.append(el("path",{d:line,fill:"none",stroke:COLORS[m.k]||"#fff","stroke-width":m.k==="line"?.7:m.k==="draw"?.6:.55,"stroke-linecap":"round","stroke-linejoin":"round",
        "stroke-dasharray":m.k==="run"?"1.6 1.2":null,"marker-end":NO_HEAD[m.k]?null:`url(#ah-${m.k})`}));
      g.append(grp);
    }
  }
  /* Mini goal, 5 ft wide by 3 ft deep (5:3). Sized as if the full pitch were an 8U field about 40 yards long, then
     taken to 75% (Kyle, 2026-12-01). Drawn with its opening to the right; it.r turns it. */
  const GW=3.15,GD=1.875;
  const itemTf=it=>`translate(${it.x} ${it.y})`+(it.r?` rotate(${it.r})`:"");
  /* Text box layout, in pitch units. Without it.w/h: one line at the normal size, box fitted round it.
     With them: that box, the words wrapped and set as big as fits (canvas measures the words, so pictures in the list match). */
  let measureCtx=null;
  const TFONT="600 100px system-ui,-apple-system,Segoe UI,Roboto,sans-serif";
  function textWidth(s,fs){if(!measureCtx){measureCtx=document.createElement("canvas").getContext("2d");measureCtx.font=TFONT}
    return measureCtx.measureText(s).width*fs/100}
  const TPAD=.8,TFS=2.2,LH=1.2;
  function textLayout(it){
    const s=String(it.t||"");
    if(!(it.w>0&&it.h>0)){const tw=Math.max(1.5,textWidth(s,TFS));return {w:tw+2*TPAD,h:TFS+2*TPAD,fs:TFS,lines:[s]}}
    const iw=Math.max(.5,it.w-2*TPAD),ih=Math.max(.5,it.h-2*TPAD),words=s.split(" ");
    const wrap=fs=>{const lines=[];let line="";
      for(const wd of words){const tryL=line?line+" "+wd:wd;if(line&&textWidth(tryL,fs)>iw){lines.push(line);line=wd}else line=tryL}
      lines.push(line);return lines};
    for(let fs=8;fs>=.8;fs=Math.round((fs-.1)*10)/10){
      const lines=wrap(fs);
      if(lines.length*fs*LH<=ih+.01&&lines.every(l=>textWidth(l,fs)<=iw+.01))return {w:it.w,h:it.h,fs,lines};
    }
    return {w:it.w,h:it.h,fs:.8,lines:wrap(.8)};
  }
  function drawItems(g,items,{hit=false,selected=null,turn=0}={}){
    for(const it of items){
      const grp=el("g",{"data-id":it.id,class:"item"+(it.k==="text"?" text-item":"")+(selected===it.id?" sel":""),transform:itemTf(it)});
      if(it.k==="text"){
        /* a violet box with cream words, centred on (x, y), always upright */
        const L=textLayout(it),bw=L.w,bh=L.h,on=selected===it.id;
        const inner=el("g",{transform:turn?`rotate(${-turn})`:null});
        if(hit)inner.append(el("rect",{x:-Math.max(bw,8)/2-1,y:-bh/2-1.2,width:Math.max(bw,8)+2,height:bh+2.4,fill:"transparent",class:"hit"}));
        inner.append(el("rect",{x:-bw/2,y:-bh/2,width:bw,height:bh,rx:.7,fill:"rgba(36,18,74,.86)",
          stroke:on?"#FFE27A":"rgba(255,244,236,.55)","stroke-width":on?.45:.18}));
        const tx=el("text",{"text-anchor":"middle","dominant-baseline":"central","font-size":L.fs,"font-weight":600,fill:"#FFF4EC","font-family":"system-ui,-apple-system,Segoe UI,Roboto,sans-serif"});
        const y0=-(L.lines.length-1)*L.fs*LH/2;
        L.lines.forEach((ln,i)=>{const sp=el("tspan",{x:0,y:(y0+i*L.fs*LH).toFixed(2)});sp.textContent=ln;tx.append(sp)});
        inner.append(tx);
        /* selected: a corner handle to drag for the box size (big invisible ring to grab, small dot to see) */
        if(hit&&on){const hd=el("g",{class:"text-handle","data-handle":"1",transform:`translate(${bw/2} ${bh/2})`},
          el("circle",{r:2.6,fill:"transparent"}),el("circle",{r:.85,fill:"#FFE27A",stroke:"#24124A","stroke-width":.25}));inner.append(hd)}
        grp.append(inner);g.append(grp);
        continue;
      }
      if(hit)grp.append(el("circle",{r:4,fill:"transparent",class:"hit"}));
      if(selected===it.id)grp.append(el("circle",{r:3.2,fill:"none",stroke:"#FFE27A","stroke-width":.5}));
      if(it.k==="a"||it.k==="b"){
        grp.append(el("circle",{r:2.3,fill:it.k==="a"?"#EF8A5F":"#FFF4EC",stroke:"#24124A","stroke-width":.35}));
        if(it.n!=null){const t=el("text",{"text-anchor":"middle","dominant-baseline":"central","font-size":2.4,"font-weight":700,fill:"#24124A",
          transform:turn?`rotate(${-turn})`:null,"font-family":"system-ui,sans-serif"});t.textContent=it.n;grp.append(t)}
      }else if(it.k==="ball"){
        grp.append(el("circle",{r:1.3,fill:"#fff",stroke:"#1b1b1b","stroke-width":.3}));
        grp.append(el("circle",{r:.45,fill:"#1b1b1b"}));
      }else if(it.k==="cone"){
        grp.append(el("path",{d:"M0 -1.7L1.5 1.2H-1.5Z",fill:"#F5B83D",stroke:"#7A4A00","stroke-width":.2}));
      }else if(it.k==="goal"){
        grp.append(el("rect",{x:-GD/2,y:-GW/2,width:GD,height:GW,fill:`url(#${netId})`}));
        grp.append(el("path",{d:`M${GD/2} ${-GW/2}H${-GD/2}V${GW/2}H${GD/2}`,fill:"none",stroke:"#fff","stroke-width":.45,"stroke-linejoin":"round","stroke-linecap":"round"}));
        grp.append(el("circle",{cx:GD/2,cy:-GW/2,r:.3,fill:"#fff"}));grp.append(el("circle",{cx:GD/2,cy:GW/2,r:.3,fill:"#fff"}));
      }
      g.append(grp);
    }
  }
  /* Draw a whole board into an <svg>; returns the inner group that uses pitch coordinates. */
  function render(svgEl,b,{hit=false,selected=null,thumb=false}={}){
    const half=b.pitch==="half",w=half?W/2:W,turn=!thumb&&upright(b)?90:0;
    svgEl.replaceChildren();defs(svgEl);
    svgEl.__base=turn?[-M,-M,H+2*M,w+2*M]:[-M,-M,w+2*M,H+2*M];
    svgEl.setAttribute("viewBox",svgEl.__base.join(" "));
    svgEl.append(el("rect",{x:-M,y:-M,width:"200",height:"200",fill:"#367848"}));
    const g=el("g",{transform:turn?`translate(${H} 0) rotate(90)`:null});
    svgEl.append(g);pitch(g,half,b.lines!==false);
    const content=el("g",{class:"content"});g.append(content);
    drawMarks(content,b.marks||[],{hit,selected});drawItems(content,b.items||[],{hit,selected,turn});
    return {world:g,layer:content,turn};
  }

  /* A still picture of a board (for the practice timer). */
  TL.boardPicture=b=>{const pic=document.createElementNS(NS,"svg");pic.setAttribute("class","thumb"+(b.pitch==="half"?" half":""));
    pic.setAttribute("role","img");pic.setAttribute("aria-label",b.name||"Board");render(pic,b,{thumb:true});return pic};

  /* ---- List ---- */
  function bcard(b){
    const pic=document.createElementNS(NS,"svg");pic.setAttribute("class","thumb");pic.setAttribute("aria-hidden","true");
    render(pic,b,{thumb:true});
    const d=b.drillId&&TL.byId("drills",b.drillId);
    return h("li",{},h("button",{type:"button",class:"card board-card","data-id":b.id,onclick:()=>{location.hash="board/"+b.id}},
      pic,h("span",{class:"card-title as-written",text:b.name||"Untitled board"}),
      h("span",{class:"card-meta as-written"},[b.pitch==="half"?"Half pitch":"Full pitch",d?"Goes with "+d.name:null].filter(Boolean).join(" · "))));
  }
  function renderList(){
    addBtn.hidden=true;head.hidden=false;
    if(TL.waiting(root,"boards","drills"))return;
    const all=TL.data.boards.slice().sort((a,b)=>(b.updatedAt||0)-(a.updatedAt||0));
    addBtn.hidden=!all.length;
    if(!all.length){
      TL.fill(root,h("div",{class:"empty"},icon(ICONS.board),h("h3",{text:"No Boards Yet"}),
        h("p",{text:"A full or half pitch from above. Place players, the ball and cones, draw passes and runs, and attach a board to an item in your Library."}),
        h("button",{type:"button",class:"primary",id:"boardAddFirst",onclick:()=>TL.openBoard(null)},"Draw Your First Board")));
      return;
    }
    TL.fill(root,h("ul",{class:"cards boards",id:"boardList"},all.map(bcard)));
  }

  /* ---- One board ---- */
  /* back: the hash to return to (e.g. the practice the board was opened from); its back button goes there. */
  let returnTo=null;
  TL.openBoard=(id,{drillId,name,back}={})=>{
    document.querySelectorAll("dialog[open]").forEach(x=>x.close());   // e.g. Add From Library under the item sheet
    if(id){returnTo=back&&!back.startsWith("board")?{id,hash:back}:null;location.hash="board/"+id;return}
    const d=drillId&&TL.byId("drills",drillId);
    const b={id:TL.newId(),name:name||(d?d.name:""),pitch:"full",drillId:drillId||null,items:[],marks:[],createdAt:Date.now()};
    returnTo=back&&!back.startsWith("board")?{id:b.id,hash:back}:null;
    TL.save("boards",b);cur=JSON.parse(JSON.stringify(b));history=[];future=[];sel=null;tool="move";
    location.hash="board/"+b.id;
  };
  function saveSoon(){clearTimeout(saveTimer);saveTimer=setTimeout(flush,500)}
  function flush(){clearTimeout(saveTimer);saveTimer=0;if(cur)TL.save("boards",cur)}
  addEventListener("pagehide",flush);
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden"&&saveTimer)flush()});

  const snapshot=()=>JSON.stringify({pitch:cur.pitch,items:cur.items,marks:cur.marks,lines:cur.lines!==false});
  function remember(){history.push(snapshot());if(history.length>60)history.shift();future=[];paintTools()}
  function restore(s){const o=JSON.parse(s);if(o.lines===false)cur.lines=false;else delete cur.lines;delete o.lines;Object.assign(cur,o);sel=null;fit=null;draw();paintTools();saveSoon();layout()}
  function undo(){if(!history.length)return;future.push(snapshot());restore(history.pop())}
  function redo(){if(!future.length)return;history.push(snapshot());restore(future.pop())}
  function clearBoard(){
    if(!cur||!cur.items.length&&!cur.marks.length){TL.toast("The board is already empty.",{ms:2000});return}
    remember();cur.items=[];cur.marks=[];sel=null;changed();
    TL.toast("Board cleared.",{action:"Undo",onAction:undo});
  }
  /* Undo arrow: tap to undo; press and hold (0.8 s) to clear the whole board. */
  function holdToClear(btn){
    let timer=0,fired=false;
    const stop=()=>{clearTimeout(timer);btn.classList.remove("holding")};
    btn.addEventListener("pointerdown",()=>{fired=false;btn.classList.add("holding");timer=setTimeout(()=>{fired=true;stop();clearBoard();navigator.vibrate?.(30)},800)});
    ["pointerup","pointerleave","pointercancel"].forEach(ev=>btn.addEventListener(ev,stop));
    btn.addEventListener("click",e=>{if(fired){e.preventDefault();fired=false;return}undo()});
    btn.addEventListener("contextmenu",e=>e.preventDefault());
  }
  function changed(){draw();paintTools();saveSoon()}

  let curTurn=0;
  function draw(){if(!svg||!cur)return;({world,layer,turn:curTurn}=render(svg,cur,{hit:true,selected:sel}));
    const key=svg.__base.join();if(key!==baseKey){baseKey=key;resetView(false)}applyView()}

  /* ---- Zoom (view only). view.x/y: top-left of what's shown, in the svg's unzoomed coordinates. ---- */
  const MAXZ=6;
  let view={z:1,x:0,y:0},baseKey="",zoomCtl=null;
  function resetView(apply=true){if(!svg||!svg.__base)return;view={z:1,x:svg.__base[0],y:svg.__base[1]};if(apply)applyView()}
  function applyView(){
    if(!svg||!svg.__base)return;
    const [bx,by,bw,bh]=svg.__base;
    view.z=Math.max(1,Math.min(MAXZ,view.z));
    const vw=bw/view.z,vh=bh/view.z;
    view.x=Math.max(bx,Math.min(bx+bw-vw,view.x));view.y=Math.max(by,Math.min(by+bh-vh,view.y));
    svg.setAttribute("viewBox",`${view.x} ${view.y} ${vw} ${vh}`);
    svg.dataset.zoom=view.z.toFixed(2);
    paintZoom();
  }
  /* screen point <-> unzoomed svg coordinates (the svg letterboxes its picture in the middle) */
  function geom(){const r=svg.getBoundingClientRect(),[,,bw,bh]=svg.__base,k1=Math.min(r.width/bw,r.height/bh);
    return {r,k1,k:k1*view.z,ox:(r.width-bw*k1)/2,oy:(r.height-bh*k1)/2}}
  function toBase(sx,sy){const g=geom();return {u:view.x+(sx-g.r.left-g.ox)/g.k,v:view.y+(sy-g.r.top-g.oy)/g.k}}
  /* keep the pitch point A under the screen point (sx, sy) at zoom z */
  function place(A,sx,sy,z){view.z=Math.max(1,Math.min(MAXZ,z));const g=geom();view.x=A.u-(sx-g.r.left-g.ox)/g.k;view.y=A.v-(sy-g.r.top-g.oy)/g.k;applyView()}
  function zoomAt(sx,sy,z){place(toBase(sx,sy),sx,sy,z)}
  function zoomBy(f){const r=svg.getBoundingClientRect();zoomAt(r.left+r.width/2,r.top+r.height/2,view.z*f)}
  function paintZoom(){
    if(!zoomCtl)return;
    zoomCtl.querySelector("[data-z=out]").disabled=view.z<=1.001;
    zoomCtl.querySelector("[data-z=in]").disabled=view.z>=MAXZ-.001;
    const fitB=zoomCtl.querySelector("[data-z=fit]");fitB.hidden=view.z<=1.001;
    fitB.querySelector("span").textContent=view.z.toFixed(1).replace(/\.0$/,"")+"× · Fit";
  }

  /* Pointers: one finger draws with the tool; two fingers pinch to zoom and move the view. */
  const fingers=new Map();let pinch=null,panning=null;
  function scrap(){
    /* a second finger arrived: undo what the first one started */
    if(!drag)return;const d=drag;drag=null;
    if(d.kind==="item"&&d.placed){cur.items=cur.items.filter(i=>i!==d.it);history.pop()}
    else if(d.kind==="item"&&d.moved){Object.assign(cur,JSON.parse(history.pop()))}
    else if(d.kind==="mark"){cur.marks=cur.marks.filter(m=>m!==d.m)}
    sel=null;draw();paintTools();saveSoon();
  }
  function startPinch(){
    const [a,b]=[...fingers.values()];
    const mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
    pinch={d0:Math.max(10,Math.hypot(a.x-b.x,a.y-b.y)),z0:view.z,A:toBase(mid.x,mid.y)};
  }
  function pdown(e){
    if(!cur||e.pointerType==="mouse"&&e.button>0)return;
    e.preventDefault();try{svg.setPointerCapture(e.pointerId)}catch(_){}
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(fingers.size===2){panning=null;scrap();startPinch();return}
    if(fingers.size>2||pinch)return;
    if(tool==="move"&&view.z>1.001&&!hitId(e)){panning={sx:e.clientX,sy:e.clientY,x:view.x,y:view.y};if(sel){sel=null;draw();paintTools()}return}
    down(e);
  }
  function pmove(e){
    if(!fingers.has(e.pointerId))return;
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pinch){if(fingers.size<2)return;
      const [a,b]=[...fingers.values()];
      place(pinch.A,(a.x+b.x)/2,(a.y+b.y)/2,pinch.z0*Math.hypot(a.x-b.x,a.y-b.y)/pinch.d0);return}
    if(panning){const g=geom();view.x=panning.x-(e.clientX-panning.sx)/g.k;view.y=panning.y-(e.clientY-panning.sy)/g.k;applyView();return}
    move(e);
  }
  function pup(e){
    if(!fingers.delete(e.pointerId))return;
    if(pinch){if(!fingers.size)pinch=null;return}
    if(panning){panning=null;return}
    up(e);
  }
  function pt(e){const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(world.getScreenCTM().inverse());
    const w=cur.pitch==="half"?W/2:W;return {x:r1(Math.max(-M+1,Math.min(w+M-1,p.x))),y:r1(Math.max(-M+1,Math.min(H+M-1,p.y)))}}
  const hitId=e=>e.target.closest?.("[data-id]")?.dataset.id||null;
  const nextNum=k=>{const used=new Set(cur.items.filter(i=>i.k===k).map(i=>i.n));let n=1;while(used.has(n))n++;return n};

  function down(e){
    if(!cur)return;
    if(e.button>0)return;
    const p=pt(e),id=hitId(e);
    if(tool==="move"&&e.target.closest?.("[data-handle]")){
      const it=cur.items.find(i=>i.id===sel&&i.k==="text");
      if(it){const L=textLayout(it);drag={kind:"resize",it,x0:it.x,y0:it.y,left:-L.w/2,top:-L.h/2,moved:false};return}
    }
    if(tool==="move"){
      const it=id&&cur.items.find(i=>i.id===id);
      sel=id;
      if(it)drag={kind:"item",it,dx:it.x-p.x,dy:it.y-p.y,moved:false};
      draw();paintTools();return;
    }
    if(tool==="erase"){
      if(!id)return;remember();
      cur.items=cur.items.filter(i=>i.id!==id);cur.marks=cur.marks.filter(m=>m.id!==id);
      drag={kind:"erase"};changed();return;
    }
    if(["a","b","ball","cone","goal"].includes(tool)){
      remember();
      const it={id:TL.newId().slice(0,8),k:tool,x:p.x,y:p.y};
      if(tool==="a"||tool==="b")it.n=nextNum(tool);
      if(tool==="goal")it.r=cur.pitch==="half"||p.x<W/2?180:0;   // opening faces the nearest end goal (the half pitch has one, on the left)
      cur.items.push(it);sel=null;drag={kind:"item",it,dx:0,dy:0,moved:true,placed:true};changed();return;
    }
    if(tool==="text"){
      /* tap an existing text to change it, or an empty spot to add one; the box opens when the finger lifts */
      const ex=id&&cur.items.find(i=>i.id===id&&i.k==="text");
      drag={kind:"text",p,it:ex||null};return;
    }
    /* pass, run, dribble, draw, line */
    const m={id:TL.newId().slice(0,8),k:tool,pts:[p.x,p.y,p.x,p.y]};
    drag={kind:"mark",m};cur.marks.push(m);draw();
  }
  function move(e){
    if(!drag||!cur)return;
    const p=pt(e);
    if(drag.kind==="item"){
      if(!drag.moved){remember();drag.moved=true}
      drag.it.x=r1(p.x+drag.dx);drag.it.y=r1(p.y+drag.dy);
      const g=layer.querySelector(`[data-id="${drag.it.id}"]`);if(g)g.setAttribute("transform",itemTf(drag.it));
    }else if(drag.kind==="mark"){
      const a=drag.m.pts;
      if(drag.m.k==="draw"){const lx=a[a.length-2],ly=a[a.length-1];
        if(Math.hypot(p.x-lx,p.y-ly)>=.8&&a.length<600)a.push(p.x,p.y)}
      else if(drag.m.k==="line"){
        /* snap straight across or straight along the pitch when within about 6° */
        let x=p.x,y=p.y;const dx=x-a[0],dy=y-a[1],ang=Math.abs(Math.atan2(dy,dx)*180/Math.PI);
        if(ang<6||ang>174)y=a[1];else if(Math.abs(ang-90)<6)x=a[0];
        a[2]=x;a[3]=y}
      else{a[2]=p.x;a[3]=p.y}
      draw();
    }else if(drag.kind==="resize"){
      /* keep the top-left corner where it is; the dragged corner sets the size (in the box's own upright frame) */
      if(!drag.moved){remember();drag.moved=true}
      const ox=p.x-drag.x0,oy=p.y-drag.y0,vx=curTurn?-oy:ox,vy=curTurn?ox:oy;
      const w=Math.max(3,Math.min(100,vx-drag.left)),hh=Math.max(2,Math.min(64,vy-drag.top));
      const cx=drag.left+w/2,cy=drag.top+hh/2;
      drag.it.w=r1(w);drag.it.h=r1(hh);drag.it.x=r1(drag.x0+(curTurn?cy:cx));drag.it.y=r1(drag.y0+(curTurn?-cx:cy));
      draw();
    }else if(drag.kind==="erase"){
      const id=hitId({target:document.elementFromPoint(e.clientX,e.clientY)});
      if(id&&(cur.items.some(i=>i.id===id)||cur.marks.some(m=>m.id===id))){
        remember();cur.items=cur.items.filter(i=>i.id!==id);cur.marks=cur.marks.filter(m=>m.id!==id);changed()}
    }
  }
  function up(){
    if(!drag||!cur){drag=null;return}
    const d=drag;drag=null;
    if(d.kind==="text"){editText(d.it,d.p);return}
    if((d.kind==="item"||d.kind==="resize")&&d.moved)changed();
    if(d.kind==="mark"){
      const a=d.m.pts,len=Math.hypot(a[a.length-2]-a[0],a[a.length-1]-a[1]);
      if(d.m.k==="draw"?a.length<6:len<2){cur.marks=cur.marks.filter(m=>m!==d.m);draw();return}
      if(d.m.k==="draw"&&a.length===4)a.splice(2,0,a[0],a[1]);
      cur.marks=cur.marks.filter(m=>m!==d.m);remember();cur.marks.push(d.m);changed();
    }
  }

  /* Press and hold (0.45 s) a tool button to pick it up, slide over the others to move it, let go to drop. */
  function reorderable(strip){
    let hold=null,moving=null,swallow=false;
    const btnOf=e=>e.target.closest?.(".tool[data-tool]");
    strip.addEventListener("pointerdown",e=>{
      swallow=false;   // the click left over from a drop comes before any new press
      const b=btnOf(e);if(!b||e.button>0)return;
      hold={b,x:e.clientX,y:e.clientY,id:e.pointerId,timer:setTimeout(()=>{
        moving=hold&&hold.b;hold=null;if(!moving)return;
        try{moving.setPointerCapture(e.pointerId)}catch(_){}
        moving.classList.add("lifting");strip.classList.add("reordering");navigator.vibrate?.(20);
        /* follow the finger anywhere on the page until it lifts (moving the button in the page drops its capture) */
        addEventListener("pointermove",slide,{passive:false});addEventListener("pointerup",drop);addEventListener("pointercancel",drop)},450)};
    });
    const cancelHold=()=>{if(hold){clearTimeout(hold.timer);hold=null}};
    strip.addEventListener("pointermove",e=>{if(hold&&Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>8)cancelHold()});
    function slide(e){
      if(!moving)return;
      e.preventDefault();
      const over=document.elementsFromPoint(e.clientX,e.clientY).map(x=>x.closest?.(".tool[data-tool]")).find(x=>x&&x!==moving&&strip.contains(x));
      if(over){const all=[...strip.querySelectorAll(".tool[data-tool]")];
        if(all.indexOf(moving)<all.indexOf(over))over.after(moving);else over.before(moving)}
      /* on a phone the row scrolls: nudge it when the finger is near either end */
      const r=strip.getBoundingClientRect();
      if(strip.scrollWidth>strip.clientWidth){if(e.clientX<r.left+30)strip.scrollLeft-=10;else if(e.clientX>r.right-30)strip.scrollLeft+=10}
    }
    function drop(){cancelHold();
      removeEventListener("pointermove",slide);removeEventListener("pointerup",drop);removeEventListener("pointercancel",drop);
      if(!moving)return;
      moving.classList.remove("lifting");strip.classList.remove("reordering");moving=null;swallow=true;setTimeout(()=>swallow=false,400);
      const order=[...strip.querySelectorAll(".tool[data-tool]")].map(x=>x.dataset.tool);
      try{localStorage.setItem(ORDER_KEY,JSON.stringify(order))}catch(_){}
    }
    strip.addEventListener("pointerup",cancelHold);strip.addEventListener("pointercancel",cancelHold);
    strip.addEventListener("click",e=>{if(swallow&&btnOf(e)){e.preventDefault();e.stopPropagation();swallow=false}},true);
    strip.addEventListener("contextmenu",e=>{if(btnOf(e))e.preventDefault()});
    /* stop the row scrolling while a button is being moved (touch) */
    strip.addEventListener("touchmove",e=>{if(moving)e.preventDefault()},{passive:false});
  }

  /* Add a text box at p, or change an existing one (it). Emptying an existing one removes it. */
  function editText(it,p){
    const input=h("input",{type:"text",class:"as-written",id:"boardTextInput",maxlength:60,autocomplete:"off",value:it?it.t||"":"",
      placeholder:"e.g. Small-sided 4v4","aria-label":"Text"});
    const ok=()=>{
      const v=input.value.trim().replace(/\s+/g," ");s.close();if(!cur)return;
      if(it){const live=cur.items.find(i=>i.id===it.id);if(!live||v===live.t)return;
        remember();if(v)live.t=v;else{cur.items=cur.items.filter(i=>i!==live);sel=null}changed();return}
      if(!v)return;
      remember();const n={id:TL.newId().slice(0,8),k:"text",x:p.x,y:p.y,t:v};cur.items.push(n);sel=null;changed();
    };
    input.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();ok()}});
    const s=TL.sheet({title:it?"Change Text":"Add Text",cls:"text-sheet",
      body:h("div",{class:"form"},TL.field("Text",input),
        h("p",{class:"hint",text:it?"Clear it to remove the text from the board. With Move picked you can drag it, and drag the yellow corner dot to change the box size.":"Shows in a small box where you tapped. With Move picked you can drag it; tap it with Text picked to change it."})),
      actions:[it&&it.w?h("button",{type:"button",class:"ghost",id:"boardTextFit",onclick:()=>{
          s.close();const live=cur&&cur.items.find(i=>i.id===it.id);if(!live)return;remember();delete live.w;delete live.h;changed()}},"Fit Box To Words"):null,
        h("span",{class:"grow"}),h("button",{type:"button",class:"ghost",onclick:()=>s.close()},"Cancel"),
        h("button",{type:"button",class:"primary",id:"boardTextOk",onclick:ok},it?"Save":"Add")]});
    setTimeout(()=>{input.focus();if(it)input.select()},50);
  }

  let toolBtns={},undoBtn=null,redoBtn=null,delSelBtn=null,turnBtn=null,linesBtn=null,editBtn=null;
  function paintTools(){
    Object.entries(toolBtns).forEach(([k,b])=>b.setAttribute("aria-pressed",k===tool?"true":"false"));
    if(undoBtn)undoBtn.classList.toggle("dim",!history.length);
    if(redoBtn)redoBtn.disabled=!future.length;
    if(delSelBtn)delSelBtn.hidden=!(tool==="move"&&sel&&(cur.items.some(i=>i.id===sel)||cur.marks.some(m=>m.id===sel)));
    if(turnBtn)turnBtn.hidden=!(tool==="move"&&sel&&cur.items.some(i=>i.id===sel&&i.k==="goal"));
    if(editBtn)editBtn.hidden=!(tool==="move"&&sel&&cur.items.some(i=>i.id===sel&&i.k==="text"));
    if(linesBtn)linesBtn.setAttribute("aria-pressed",cur&&cur.lines===false?"false":"true");
    if(svg)svg.dataset.tool=tool;
  }

  function renderEditor(id){
    addBtn.hidden=true;
    if(TL.waiting(root,"boards","drills"))return;
    if(!cur||cur.id!==id){
      const b=TL.byId("boards",id);
      if(!b){cur=null;TL.fill(root,h("div",{class:"empty"},h("h3",{text:"Board Not Found"}),h("p",{text:"It may have been deleted."}),
        h("a",{class:"primary btn-link",href:"#board"},"All Boards")));return}
      cur=JSON.parse(JSON.stringify(b));cur.items=cur.items||[];cur.marks=cur.marks||[];cur.pitch=cur.pitch||"full";history=[];future=[];sel=null;tool="move";
    }
    const b=cur;
    const name=h("input",{type:"text",class:"as-written board-name",id:"boardName",value:b.name||"",placeholder:"Name this board","aria-label":"Board name",
      autocomplete:"off",oninput:e=>{b.name=e.target.value;saveSoon()}});
    toolBtns={};
    const tools=h("div",{class:"board-tools",role:"toolbar","aria-label":"Drawing tools"},toolOrder().map(([k,label,paths])=>
      toolBtns[k]=h("button",{type:"button",class:"tool","data-tool":k,"aria-label":label==="Coral"||label==="Cream"?label+" player":label,
        onclick:()=>{tool=k;sel=null;draw();paintTools()}},icon(paths),h("span",{text:label}))));
    /* small undo/redo arrows first, so they're always in view (on a phone the tool row scrolls) */
    undoBtn=h("button",{type:"button",class:"tool tool-sm",id:"boardUndo","aria-label":"Undo (press and hold to clear the board)"},icon('<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>'));
    redoBtn=h("button",{type:"button",class:"tool tool-sm",id:"boardRedo","aria-label":"Redo",onclick:redo},icon('<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>'));
    holdToClear(undoBtn);
    delSelBtn=h("button",{type:"button",class:"tool",id:"boardDelSel",hidden:true,"aria-label":"Remove selected",onclick:()=>{
      if(!sel)return;remember();cur.items=cur.items.filter(i=>i.id!==sel);cur.marks=cur.marks.filter(m=>m.id!==sel);sel=null;changed()}},icon(ICONS.trash),h("span",{text:"Remove"}));
    /* Turn a selected goal by 45° */
    turnBtn=h("button",{type:"button",class:"tool",id:"boardTurn",hidden:true,"aria-label":"Turn the goal",onclick:()=>{
      const g=cur.items.find(i=>i.id===sel&&i.k==="goal");if(!g)return;remember();g.r=((g.r||0)+45)%360;changed()}},
      icon('<path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v5h-5"/>'),h("span",{text:"Turn"}));
    /* Change a selected text box */
    editBtn=h("button",{type:"button",class:"tool",id:"boardEditText",hidden:true,"aria-label":"Change the text",onclick:()=>{
      const t=cur.items.find(i=>i.id===sel&&i.k==="text");if(t)editText(t)}},
      icon('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>'),h("span",{text:"Edit"}));
    /* Field markings on/off (touchlines and goal lines always stay) */
    linesBtn=h("button",{type:"button",class:"tool tool-toggle",id:"boardLines","aria-label":"Field lines (touchlines, goal lines and goals always show)",onclick:()=>{
      remember();if(cur.lines===false)delete cur.lines;else cur.lines=false;changed()}},
      icon('<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M12 5v14"/><circle cx="12" cy="12" r="3"/><path d="M3 9h3v6H3M21 9h-3v6h3"/>'),h("span",{text:"Lines"}));
    tools.prepend(h("button",{type:"button",class:"tool big-only",id:"bigClose","aria-label":"Close big screen",onclick:()=>setBig(false)},icon(ICONS.close),h("span",{text:"Close"})),
      undoBtn,redoBtn,linesBtn,h("span",{class:"tool-gap","aria-hidden":"true"}));
    tools.append(turnBtn,editBtn,delSelBtn);
    reorderable(tools);
    svg=document.createElementNS(NS,"svg");svg.setAttribute("class","pitch");svg.setAttribute("id","boardSvg");
    svg.setAttribute("role","img");svg.setAttribute("aria-label","Pitch");
    svg.addEventListener("pointerdown",pdown);svg.addEventListener("pointermove",pmove);
    svg.addEventListener("pointerup",pup);svg.addEventListener("pointercancel",pup);
    svg.addEventListener("wheel",e=>{e.preventDefault();zoomAt(e.clientX,e.clientY,view.z*Math.exp(-e.deltaY*(e.ctrlKey?.01:.0025)))},{passive:false});
    ["gesturestart","gesturechange"].forEach(ev=>svg.addEventListener(ev,e=>e.preventDefault()));   /* Safari: keep the page itself from zooming */
    fingers.clear();pinch=panning=null;baseKey="";
    zoomCtl=h("div",{class:"zoom-ctl",role:"group","aria-label":"Zoom"},
      h("button",{type:"button","data-z":"fit",id:"zoomFit","aria-label":"Zoom to fit",onclick:()=>resetView()},icon('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),h("span",{text:"Fit"})),
      h("button",{type:"button","data-z":"out",id:"zoomOut","aria-label":"Zoom out",onclick:()=>zoomBy(1/1.5)},icon('<path d="M6 12h12"/>')),
      h("button",{type:"button","data-z":"in",id:"zoomIn","aria-label":"Zoom in",onclick:()=>zoomBy(1.5)},icon(ICONS.plus)));
    const del=()=>{const gone=TL.byId("boards",cur.id)||cur;clearTimeout(saveTimer);saveTimer=0;cur=null;TL.remove("boards",gone,"Board");location.hash="board"};

    head.hidden=true;
    TL.fill(root,
      h("div",{class:"editor-bar board-bar"},
        (()=>{const r=returnTo&&returnTo.id===b.id?returnTo.hash:null,lbl=!r?"All Boards":r.startsWith("plan")?"Back To Practice":r.startsWith("library/saved")?"Back To Saved Practice":r.startsWith("library")?"Back To Library":"Back";
          return h("a",{class:"ghost btn-link",href:"#"+(r||"board"),id:"boardBack","aria-label":lbl,onclick:()=>{flush();returnTo=null}},icon(ICONS.back),h("span",{class:"lbl",text:lbl}))})(),
        name,
        h("button",{type:"button",class:"ghost",id:"boardOpts","aria-label":"Board options",onclick:options},icon('<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>'),h("span",{class:"lbl",text:"Options"})),
        h("button",{type:"button",class:"ghost",id:"boardBig","aria-label":"Big screen",onclick:()=>setBig(true)},icon('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),h("span",{class:"lbl",text:"Big Screen"})),
        h("button",{type:"button",class:"ghost danger",id:"boardDelete","aria-label":"Delete board",onclick:del},icon(ICONS.trash),h("span",{class:"lbl",text:"Delete"}))),
      h("div",{class:"board-stage",id:"boardStage"},tools,h("div",{class:"pitch-wrap",id:"pitchWrap"},svg,zoomCtl)));
    setBig(big,true);paintTools();
  }

  /* Board Options: pitch size, the Library item it goes with, and Clear Board. */
  function options(){
    const b=cur;if(!b)return;
    const pitchChips=TL.chips([["full","Full Pitch"],["half","Half Pitch"]],{value:b.pitch,name:"Pitch",onChange:v=>{if(v===b.pitch)return;remember();b.pitch=v;sel=null;fit=null;changed();layout()}});
    const drillSel=h("select",{id:"boardDrill","aria-label":"Goes with",onchange:e=>{b.drillId=e.target.value||null;saveSoon()}},
      h("option",{value:"",text:"Nothing in the Library"}),
      TL.data.drills.slice().sort(TL.byName).map(d=>h("option",{value:d.id,text:d.name,selected:d.id===b.drillId})));
    if(b.drillId&&!TL.byId("drills",b.drillId))drillSel.append(h("option",{value:b.drillId,text:"Deleted Library item",selected:true}));
    const s=TL.sheet({title:"Board Options",cls:"board-opts",body:h("div",{class:"form"},
      h("div",{class:"field"},h("span",{class:"label",text:"Pitch"}),pitchChips.el),
      TL.field("Goes With",drillSel,"Pick a Library item and this board shows up when you open that item."),
      h("div",{class:"field"},h("span",{class:"label",text:"Clear"}),
        h("button",{type:"button",class:"ghost danger",id:"boardClear",onclick:()=>{s.close();clearBoard()}},"Clear Board"),
        h("p",{class:"hint",text:"Shortcut: press and hold the undo arrow. Undo brings a cleared board back."})),
      h("div",{class:"field"},h("span",{class:"label",text:"Tool Buttons"}),
        h("p",{class:"hint",text:"To move a tool button, press and hold it until it lifts, then slide it to where you want it. The order is kept on this device."}),
        h("button",{type:"button",class:"ghost",id:"boardToolsReset",onclick:()=>{try{localStorage.removeItem(ORDER_KEY)}catch(_){}
          s.close();renderEditor(cur.id);TL.toast("Tool buttons back in the usual order.",{ms:2000})}},"Reset Button Order"))),
      actions:[h("button",{type:"button",class:"primary",onclick:()=>s.close()},"Done")]});
  }

  /* ---- Size: the pitch fills the screen down to the tab bar (or the whole screen in Big Screen) ---- */
  let big=false;
  function layout(){
    const wrap=document.getElementById("pitchWrap");
    if(!wrap||!svg||!cur)return;
    if(!big){
      const nav=document.querySelector(".tabs").getBoundingClientRect().height||64;
      const top=wrap.getBoundingClientRect().top+scrollY;
      wrap.style.height=Math.max(260,innerHeight-top-nav-10)+"px";
    }else wrap.style.height="";
    const was=fit?upright(cur):null;
    fit={w:wrap.clientWidth,h:wrap.clientHeight};
    if(was!==upright(cur)||!svg.firstChild)draw();
  }
  function setBig(on,quiet){
    big=!!on;document.body.classList.toggle("board-big",big);
    fit=null;draw();requestAnimationFrame(layout);layout();
    if(!quiet&&big)TL.toast("Big Screen. Tap Close to go back.",{ms:2500});
  }
  TL.boardLayout=layout;

  function renderTab(){
    const [tab,id]=location.hash.slice(1).split("/");
    if(tab!=="board"){if(big)setBig(false);leave();return}
    if(id){renderEditor(id);return}
    if(big)setBig(false);
    leave();
    svg=null;renderList();
  }
  /* Leaving a board: save it, or drop it if nothing was ever put on it. */
  function leave(){
    if(!cur)return;
    const blank=!cur.name&&!cur.drillId&&!cur.items.length&&!cur.marks.length;
    if(blank){clearTimeout(saveTimer);saveTimer=0;if(window.Cloud&&Cloud.user)Cloud.del("boards",cur.id)}else flush();
    cur=null;
  }
  addBtn.addEventListener("click",()=>TL.openBoard(null));
  window.addEventListener("hashchange",renderTab);
  let rz=0;
  addEventListener("resize",()=>{clearTimeout(rz);rz=setTimeout(layout,80)});
  document.addEventListener("tl:data",e=>{
    const [tab,id]=location.hash.slice(1).split("/");
    if(tab!=="board")return;
    if(!id){if(e.detail==="boards"||e.detail==="drills")renderList();return}
    /* deleted on the other device */
    if(e.detail==="boards"&&cur&&!TL.byId("boards",id)&&!saveTimer&&Date.now()-(cur.createdAt||0)>3000){cur=null;renderEditor(id);return}
    if(!cur)renderEditor(id);
  });
  renderTab();
})();
