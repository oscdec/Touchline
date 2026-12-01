/* App shell: tabs, crest splash, settings sheet, offline support, install. Runs before cloud.js. */
(()=>{
  const TABS=["plan","library","board","notes","insights"];
  const KEY_TAB="tl.tab",KEY_LAST="tl.lastActive",KEY_SET="tl.settings";
  const $=id=>document.getElementById(id);

  const settings=(()=>{try{return JSON.parse(localStorage.getItem(KEY_SET)||"{}")}catch(e){return {}}})();
  const saveSettings=()=>localStorage.setItem(KEY_SET,JSON.stringify(settings));
  const splashHours=()=>settings.splashHours||3;

  /* ---- Tabs: opens on the last tab used; a fresh install starts on Plan ---- */
  const views=[...document.querySelectorAll(".view")],links=[...document.querySelectorAll(".tab")];
  function show(){
    const want=location.hash.slice(1).split("/")[0];
    const tab=TABS.includes(want)?want:"plan";
    views.forEach(v=>{v.hidden=v.dataset.tab!==tab});
    links.forEach(a=>{if(a.dataset.tab===tab)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")});
    document.body.dataset.tab=tab;
    localStorage.setItem(KEY_TAB,tab);
    window.scrollTo(0,0);
  }
  if(!TABS.includes(location.hash.slice(1).split("/")[0])){
    const last=localStorage.getItem(KEY_TAB);
    history.replaceState(null,"","#"+(TABS.includes(last)?last:"plan"));
  }
  window.addEventListener("hashchange",show);
  show();

  /* ---- Crest splash ---- */
  const splash=$("splash");let splashTimer=0;
  function due(){
    const last=+localStorage.getItem(KEY_LAST)||0,now=Date.now();
    return !last||new Date(last).toDateString()!==new Date(now).toDateString()||now-last>=splashHours()*3600000;
  }
  function hideSplash(){
    if(!document.documentElement.classList.contains("splash-on"))return;
    clearTimeout(splashTimer);splash.classList.add("out");
    setTimeout(()=>{document.documentElement.classList.remove("splash-on");splash.classList.remove("out")},460);
  }
  function showSplash(){
    splash.classList.remove("out");document.documentElement.classList.add("splash-on");
    clearTimeout(splashTimer);splashTimer=setTimeout(hideSplash,1700);
  }
  splash.addEventListener("click",hideSplash);
  if(document.documentElement.classList.contains("splash-on"))splashTimer=setTimeout(hideSplash,1700);

  const touch=()=>localStorage.setItem(KEY_LAST,String(Date.now()));
  touch();
  setInterval(()=>{if(document.visibilityState==="visible")touch()},60000);
  document.addEventListener("visibilitychange",()=>{
    if(document.visibilityState==="hidden")touch();
    else{if(due())showSplash();touch()}
  });
  window.addEventListener("pagehide",touch);

  /* ---- Settings sheet ---- */
  const dlg=$("acct"),sel=$("splashHours");
  sel.value=String(splashHours());
  sel.addEventListener("change",()=>{settings.splashHours=+sel.value;saveSettings()});
  $("acctBtn").addEventListener("click",()=>{dlg.showModal()});
  dlg.addEventListener("click",e=>{if(e.target===dlg)dlg.close()});

  /* ---- Home screen install ---- */
  const standalone=matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
  const isIOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
  let prompt=null;
  if(!standalone&&isIOS){$("installRow").hidden=false;$("installHint").textContent="In Safari, tap Share, then Add to Home Screen."}
  window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();prompt=e;$("installRow").hidden=false;
    $("installHint").textContent="Add Touchline to your home screen.";$("installBtn").hidden=false});
  $("installBtn").addEventListener("click",async()=>{if(!prompt)return;prompt.prompt();try{await prompt.userChoice}catch(e){}prompt=null;$("installRow").hidden=true});
  window.addEventListener("appinstalled",()=>{$("installRow").hidden=true});

  /* ---- Offline support. Bump VERSION in sw.js on every release. ---- */
  if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));
  try{navigator.storage?.persist?.()}catch(e){}

  /* ---- Hooks for cloud.js (sign-in gate and sync status) ---- */
  const gate=$("gate"),gateMsg=$("gateMsg"),signInBtn=$("signIn"),signOutGate=$("signOutGate");
  let cloudSeen=false;
  window.TL={
    showGate(msg,{busy=false,wrongAccount=false}={}){
      cloudSeen=true;gate.hidden=false;if(msg)gateMsg.textContent=msg;
      signInBtn.hidden=wrongAccount;signInBtn.disabled=busy;signOutGate.hidden=!wrongAccount;
    },
    hideGate(){cloudSeen=true;gate.hidden=true},
    setUser(email){$("acctEmail").textContent=email||"Not signed in";$("signOut").hidden=!email},
    setSync(state,text){$("syncDot").dataset.s=state;$("acctSync").textContent=text},
    cloudFailed(){
      if(cloudSeen)return;
      TL.showGate("Can't reach Google sign-in right now. Check the connection, then close and reopen Touchline.",{busy:true});
      TL.setSync("offline","Can't reach the cloud");
    }
  };
  /* If sign-in hasn't loaded after 12 s (no signal on a first open), say so instead of a blank screen. */
  setTimeout(()=>{if(!cloudSeen)TL.cloudFailed()},12000);
})();
